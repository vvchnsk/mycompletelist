import { searchMockFilms } from "./mock-films";
import { searchMockSeries } from "./mock-series";
import {
  hasPublicGoogleBooksKey,
  searchGoogleBooks,
} from "./google-books-client";
import { searchAnimation } from "./animation-client";
import { hasPublicOmdbKey, searchOmdbClient } from "./omdb-client";
import { searchOpenLibrary } from "./openlibrary";
import { hasPublicRawgKey, searchRawgGames } from "./rawg-client";
import { assetPath } from "./synced";
import { searchTvmazeClient } from "./tvmaze-client";
import type { BookSearchField, MediaKind, SearchResult } from "./types";

interface SearchResponse {
  results: SearchResult[];
  source?: string;
  message?: string;
}

/** GitHub Pages static export — API routes are not deployed. */
function isStaticPagesHost(): boolean {
  return Boolean((process.env.NEXT_PUBLIC_BASE_PATH || "").trim());
}

function apiSearchPath(kind: MediaKind): string {
  if (kind === "film") return "films";
  if (kind === "series") return "series";
  if (kind === "book") return "books";
  if (kind === "game") return "games";
  if (kind === "animation") return "animation";
  return kind;
}

async function searchAniListClient(
  query: string,
  kind: "anime" | "manga",
): Promise<SearchResult[]> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: `
        query ($search: String, $type: MediaType) {
          Page(page: 1, perPage: 12) {
            media(search: $search, type: $type, sort: SEARCH_MATCH) {
              id
              idMal
              title { english romaji }
              seasonYear
              startDate { year }
              averageScore
              format
              episodes
              chapters
              coverImage { large medium }
              siteUrl
            }
          }
        }
      `,
      variables: {
        search: query,
        type: kind === "anime" ? "ANIME" : "MANGA",
      },
    }),
  });
  if (!res.ok) throw new Error(`AniList ${res.status}`);
  const json = (await res.json()) as {
    data?: {
      Page?: {
        media?: Array<{
          id: number;
          idMal?: number | null;
          title?: { english?: string | null; romaji?: string | null };
          seasonYear?: number | null;
          startDate?: { year?: number | null };
          averageScore?: number | null;
          format?: string | null;
          episodes?: number | null;
          chapters?: number | null;
          coverImage?: { large?: string | null; medium?: string | null };
          siteUrl?: string | null;
        }>;
      };
    };
  };

  return (json.data?.Page?.media ?? []).map((item) => {
    const malId = item.idMal;
    return {
      id: malId ? String(malId) : `anilist-${item.id}`,
      kind,
      title: item.title?.english || item.title?.romaji || "Untitled",
      year: item.seasonYear
        ? String(item.seasonYear)
        : item.startDate?.year
          ? String(item.startDate.year)
          : undefined,
      score:
        item.averageScore != null
          ? Number((item.averageScore / 10).toFixed(1))
          : undefined,
      subtitle: item.format ?? kind,
      image: item.coverImage?.large || item.coverImage?.medium || undefined,
      url: malId
        ? `https://myanimelist.net/${kind}/${malId}`
        : item.siteUrl || undefined,
      progressTotal:
        kind === "anime"
          ? item.episodes && item.episodes > 0
            ? item.episodes
            : undefined
          : item.chapters && item.chapters > 0
            ? item.chapters
            : undefined,
      progressUnit: kind === "anime" ? "episodes" : "chapters",
    };
  });
}

async function tryLocalApi(
  kind: MediaKind,
  query: string,
  bookField: BookSearchField,
): Promise<SearchResponse | null> {
  // Static Pages has no Route Handlers — skip the guaranteed 404.
  if (isStaticPagesHost()) return null;
  try {
    const qs = new URLSearchParams({ q: query });
    if (kind === "book") qs.set("field", bookField);
    const res = await fetch(
      `${assetPath(`/api/search/${apiSearchPath(kind)}`)}?${qs.toString()}`,
    );
    if (res.ok) return (await res.json()) as SearchResponse;
  } catch {
    // fall through to browser providers
  }
  return null;
}

/** Prefer local API routes; fall back to browser-side providers for GitHub Pages. */
export async function searchMedia(
  kind: MediaKind,
  query: string,
  options?: { bookField?: BookSearchField },
): Promise<SearchResponse> {
  const bookField = options?.bookField ?? "any";

  const fromApi = await tryLocalApi(kind, query, bookField);
  if (fromApi) return fromApi;

  if (kind === "book") {
    if (hasPublicGoogleBooksKey()) {
      try {
        const results = await searchGoogleBooks(query, bookField);
        if (results.length) {
          return {
            results,
            source: "googlebooks",
            message:
              bookField === "author"
                ? "Google Books · by author"
                : bookField === "title"
                  ? "Google Books · by title"
                  : "Google Books · title & author",
          };
        }
      } catch {
        // fall through to Open Library
      }
    }
    try {
      const results = await searchOpenLibrary(query, bookField);
      return {
        results,
        source: "openlibrary",
        message: results.length
          ? bookField === "author"
            ? "Open Library · by author"
            : bookField === "title"
              ? "Open Library · by title"
              : "Open Library · title & author"
          : hasPublicGoogleBooksKey()
            ? "No Google Books / Open Library matches — try a fuller title/author."
            : "No Open Library matches — try a fuller title/author (e.g. Гаррі Поттер). Add GOOGLE_BOOKS_API_KEY for Google Books.",
      };
    } catch (error) {
      return {
        results: [],
        source: "error",
        message:
          error instanceof Error
            ? error.message
            : "Book search failed",
      };
    }
  }

  if (kind === "game") {
    if (!hasPublicRawgKey()) {
      return {
        results: [],
        source: "rawg",
        message:
          "Add GitHub Actions secret RAWG_API_KEY (free at rawg.io/apidocs), re-run Sync accounts & GitHub Pages, then search games. Or Add manually.",
      };
    }
    try {
      const results = await searchRawgGames(query);
      return {
        results,
        source: "rawg",
        message: results.length
          ? "RAWG · games — data by RAWG"
          : "No RAWG matches — try another title or Add manually.",
      };
    } catch (error) {
      return {
        results: [],
        source: "error",
        message:
          error instanceof Error ? error.message : "RAWG search failed",
      };
    }
  }

  if (kind === "animation") {
    try {
      const results = await searchAnimation(query);
      return {
        results,
        source: hasPublicOmdbKey() ? "omdb+tvmaze" : "tvmaze",
        message: results.length
          ? "Анімація · OMDb/TVMaze Animation genre (not MAL anime)"
          : hasPublicOmdbKey()
            ? "No Animation-genre matches — try another title, or use Anime for MAL titles."
            : "No TVMaze Animation matches. Add OMDB_API_KEY for animated films, or Add manually.",
      };
    } catch (error) {
      return {
        results: [],
        source: "error",
        message:
          error instanceof Error
            ? error.message
            : "Animation search failed",
      };
    }
  }

  if (kind === "film") {
    if (hasPublicOmdbKey()) {
      try {
        const results = await searchOmdbClient(query, "film");
        return {
          results,
          source: "omdb",
          message: results.length
            ? "Live film search via OMDb (IMDb data)."
            : "No OMDb film matches — try another title, or Add manually.",
        };
      } catch (error) {
        return {
          results: [],
          source: "error",
          message:
            error instanceof Error ? error.message : "OMDb film search failed",
        };
      }
    }
    return {
      results: searchMockFilms(query),
      source: "demo",
      message:
        "Static mode: film search uses the demo catalog. Add GitHub secret OMDB_API_KEY (the key only, from omdbapi.com) and re-run Actions for live film search. Or Add manually / sync IMDb CSV.",
    };
  }

  if (kind === "series") {
    if (hasPublicOmdbKey()) {
      try {
        const results = await searchOmdbClient(query, "series");
        if (results.length) {
          return {
            results,
            source: "omdb",
            message: "Live TV search via OMDb (IMDb data).",
          };
        }
      } catch {
        // try TVMaze
      }
    }
    try {
      const results = await searchTvmazeClient(query);
      if (results.length) {
        return {
          results,
          source: "tvmaze",
          message: "Live TV search via TVMaze (no API key).",
        };
      }
    } catch {
      // demo fallback
    }
    return {
      results: searchMockSeries(query),
      source: "demo",
      message:
        "No live TV matches — showing demo catalog. Try another title, Add manually, or sync an IMDb CSV.",
    };
  }

  if (kind !== "anime" && kind !== "manga") {
    return {
      results: [],
      source: "error",
      message: "Unknown search kind.",
    };
  }

  try {
    const results = await searchAniListClient(query, kind);
    return {
      results,
      source: "anilist",
      message:
        "Browser search via AniList (MAL links when available). Your synced MAL account list loads from GitHub Actions.",
    };
  } catch (error) {
    return {
      results: [],
      source: "error",
      message:
        error instanceof Error ? error.message : "Client search failed",
    };
  }
}
