import { searchMockFilms } from "./mock-films";
import { searchMockSeries } from "./mock-series";
import { searchOpenLibrary } from "./openlibrary";
import type { BookSearchField, MediaKind, SearchResult } from "./types";

interface SearchResponse {
  results: SearchResult[];
  source?: string;
  message?: string;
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

/** Prefer local API routes; fall back to browser-side providers for GitHub Pages. */
export async function searchMedia(
  kind: MediaKind,
  query: string,
  options?: { bookField?: BookSearchField },
): Promise<SearchResponse> {
  const bookField = options?.bookField ?? "any";
  const path =
    kind === "film" ? "films" : kind === "series" ? "series" : kind;
  try {
    const qs = new URLSearchParams({ q: query });
    if (kind === "book") qs.set("field", bookField);
    const res = await fetch(`/api/search/${path}?${qs.toString()}`);
    if (res.ok) {
      return (await res.json()) as SearchResponse;
    }
  } catch {
    // static / Pages build — no API routes
  }

  if (kind === "film") {
    return {
      results: searchMockFilms(query),
      source: "demo",
      message:
        "Static mode: film search uses the demo catalog. Sync your IMDb CSV on GitHub for your real list.",
    };
  }

  if (kind === "series") {
    return {
      results: searchMockSeries(query),
      source: "demo",
      message:
        "Static mode: TV series search uses the demo catalog. Add manually or sync an IMDb CSV with series.",
    };
  }

  if (kind === "book") {
    try {
      const results = await searchOpenLibrary(query, bookField);
      return {
        results,
        source: "openlibrary",
        message:
          bookField === "author"
            ? "Open Library · by author"
            : bookField === "title"
              ? "Open Library · by title"
              : "Open Library · title & author",
      };
    } catch (error) {
      return {
        results: [],
        source: "error",
        message:
          error instanceof Error ? error.message : "Open Library search failed",
      };
    }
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
