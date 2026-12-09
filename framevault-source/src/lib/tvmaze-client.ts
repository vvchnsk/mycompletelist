import type { SearchResult } from "./types";

/** Keyless TV series search (CORS *). */
export async function searchTvmazeClient(
  query: string,
): Promise<SearchResult[]> {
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
      averageRuntime?: number | null;
    };
  }>;

  return rows.slice(0, 12).flatMap((row) => {
    const show = row.show;
    if (!show?.name) return [];
    const imdb = show.externals?.imdb;
    const id = imdb || `tvmaze-${show.id}`;
    return [
      {
        id,
        kind: "series" as const,
        title: show.name,
        year: show.premiered ? show.premiered.slice(0, 4) : undefined,
        image: show.image?.medium || show.image?.original || undefined,
        subtitle: (show.genres ?? []).slice(0, 2).join(", ") || "TV series",
        url: imdb
          ? `https://www.imdb.com/title/${imdb}/`
          : show.url || undefined,
      },
    ];
  });
}
