import { hasPublicOmdbKey } from "./omdb-client";
import type { SearchResult } from "./types";

/**
 * Western / general animation search (not MAL anime).
 * Sources: OMDb titles whose Genre includes "Animation", plus TVMaze shows
 * tagged Animation. Requires NEXT_PUBLIC_OMDB_API_KEY for movie coverage;
 * TVMaze works without a key.
 */

function omdbKey(): string {
  return (process.env.NEXT_PUBLIC_OMDB_API_KEY || "").trim();
}

async function omdbSearch(
  query: string,
  type: "movie" | "series",
): Promise<
  Array<{ Title: string; Year: string; imdbID: string; Type: string; Poster: string }>
> {
  const key = omdbKey();
  if (!key) return [];
  const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&type=${type}&s=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    mode: "cors",
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`OMDb ${res.status}`);
  const data = (await res.json()) as {
    Response?: string;
    Search?: Array<{
      Title: string;
      Year: string;
      imdbID: string;
      Type: string;
      Poster: string;
    }>;
  };
  if (data.Response === "False" || !data.Search?.length) return [];
  return data.Search;
}

async function omdbGenre(imdbId: string): Promise<{
  genre?: string;
  score?: number;
} | null> {
  const key = omdbKey();
  if (!key) return null;
  const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(imdbId)}`;
  const res = await fetch(url, {
    mode: "cors",
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    Response?: string;
    Genre?: string;
    imdbRating?: string;
  };
  if (data.Response === "False") return null;
  const rating = Number.parseFloat(data.imdbRating || "");
  return {
    genre: data.Genre,
    score: Number.isFinite(rating) ? rating : undefined,
  };
}

function isAnimationGenre(genre?: string): boolean {
  return Boolean(genre && /\banimation\b/i.test(genre));
}

async function searchOmdbAnimation(query: string): Promise<SearchResult[]> {
  if (!hasPublicOmdbKey()) return [];
  const [movies, series] = await Promise.all([
    omdbSearch(query, "movie"),
    omdbSearch(query, "series"),
  ]);
  const hits = [...movies, ...series].slice(0, 14);
  const out: SearchResult[] = [];
  await Promise.all(
    hits.map(async (hit) => {
      const detail = await omdbGenre(hit.imdbID);
      if (!isAnimationGenre(detail?.genre)) return;
      out.push({
        id: hit.imdbID,
        kind: "animation",
        title: hit.Title,
        year: hit.Year,
        image: hit.Poster && hit.Poster !== "N/A" ? hit.Poster : undefined,
        score: detail?.score,
        subtitle: detail?.genre || hit.Type,
        url: `https://www.imdb.com/title/${hit.imdbID}/`,
        progressUnit: hit.Type === "series" ? "episodes" : undefined,
      });
    }),
  );
  return out;
}

async function searchTvmazeAnimation(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const res = await fetch(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
    {
      mode: "cors",
      credentials: "omit",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) throw new Error(`TVMaze ${res.status}`);
  const rows = (await res.json()) as Array<{
    show?: {
      id?: number;
      name?: string;
      premiered?: string;
      genres?: string[];
      externals?: { imdb?: string | null };
      image?: { medium?: string | null; original?: string | null };
      url?: string;
    };
  }>;

  return rows.slice(0, 16).flatMap((row) => {
    const show = row.show;
    if (!show?.name) return [];
    const genres = show.genres ?? [];
    if (!genres.some((g) => /\banimation\b/i.test(g))) return [];
    const imdb = show.externals?.imdb;
    return [
      {
        id: imdb || `tvmaze-anim-${show.id}`,
        kind: "animation" as const,
        title: show.name,
        year: show.premiered ? show.premiered.slice(0, 4) : undefined,
        image: show.image?.medium || show.image?.original || undefined,
        subtitle: genres.slice(0, 3).join(", ") || "Animation",
        url: imdb
          ? `https://www.imdb.com/title/${imdb}/`
          : show.url || undefined,
        progressUnit: "episodes" as const,
      },
    ];
  });
}

export async function searchAnimation(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const [omdbHits, tvHits] = await Promise.all([
    searchOmdbAnimation(q).catch(() => [] as SearchResult[]),
    searchTvmazeAnimation(q).catch(() => [] as SearchResult[]),
  ]);

  const seen = new Set<string>();
  const merged: SearchResult[] = [];
  for (const hit of [...omdbHits, ...tvHits]) {
    if (seen.has(hit.id)) continue;
    seen.add(hit.id);
    merged.push(hit);
  }
  return merged.slice(0, 12);
}
