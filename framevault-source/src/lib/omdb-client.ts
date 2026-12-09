import type { SearchResult } from "./types";

/**
 * Browser-safe OMDb search (CORS *). Requires NEXT_PUBLIC_OMDB_API_KEY at build time.
 * The key is visible in the static bundle — use a free personal OMDb key only.
 */
export async function searchOmdbClient(
  query: string,
  kind: "film" | "series",
): Promise<SearchResult[]> {
  const apiKey = (process.env.NEXT_PUBLIC_OMDB_API_KEY || "").trim();
  if (!apiKey) return [];

  const type = kind === "film" ? "movie" : "series";
  const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&type=${type}&s=${encodeURIComponent(query)}`;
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
    Error?: string;
  };
  if (data.Response === "False" || !data.Search?.length) return [];

  return data.Search.slice(0, 12).map((hit) => ({
    id: hit.imdbID,
    kind,
    title: hit.Title,
    year: hit.Year,
    image: hit.Poster && hit.Poster !== "N/A" ? hit.Poster : undefined,
    subtitle: hit.Type,
    url: `https://www.imdb.com/title/${hit.imdbID}/`,
  }));
}

export function hasPublicOmdbKey(): boolean {
  return Boolean((process.env.NEXT_PUBLIC_OMDB_API_KEY || "").trim());
}
