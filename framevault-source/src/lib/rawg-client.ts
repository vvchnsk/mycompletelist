import type { SearchResult } from "./types";

/**
 * Browser-safe RAWG search. Requires NEXT_PUBLIC_RAWG_API_KEY at build time
 * (from Actions secret RAWG_API_KEY). Key is visible in the static bundle —
 * use a free personal key; attribute RAWG on pages that show their data.
 * @see https://rawg.io/apidocs
 */
export function hasPublicRawgKey(): boolean {
  return Boolean((process.env.NEXT_PUBLIC_RAWG_API_KEY || "").trim());
}

function publicKey(): string {
  return (
    process.env.NEXT_PUBLIC_RAWG_API_KEY ||
    process.env.RAWG_API_KEY ||
    ""
  ).trim();
}

interface RawgGameHit {
  id: number;
  slug?: string;
  name?: string;
  released?: string | null;
  background_image?: string | null;
  rating?: number | null;
  metacritic?: number | null;
  platforms?: Array<{ platform?: { name?: string | null } | null } | null> | null;
}

function platformsSubtitle(hit: RawgGameHit): string | undefined {
  const names = (hit.platforms ?? [])
    .map((p) => p?.platform?.name?.trim())
    .filter(Boolean) as string[];
  if (!names.length) return "Game";
  const unique = [...new Set(names)].slice(0, 3);
  return unique.join(", ");
}

function scoreOf(hit: RawgGameHit): number | undefined {
  if (typeof hit.rating === "number" && hit.rating > 0) {
    return Number((hit.rating * 2).toFixed(1));
  }
  if (typeof hit.metacritic === "number" && hit.metacritic > 0) {
    return Number((hit.metacritic / 10).toFixed(1));
  }
  return undefined;
}

export async function searchRawgGames(query: string): Promise<SearchResult[]> {
  const apiKey = publicKey();
  if (!apiKey) return [];

  const q = query.trim();
  if (!q) return [];

  const url = new URL("https://api.rawg.io/api/games");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("search", q);
  url.searchParams.set("page_size", "12");
  url.searchParams.set("search_precise", "false");

  const res = await fetch(url.toString(), {
    mode: "cors",
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`RAWG ${res.status}`);

  const data = (await res.json()) as { results?: RawgGameHit[] };
  const hits = data.results ?? [];

  return hits.map((hit) => {
    const year = hit.released?.slice(0, 4) || undefined;
    const slug = hit.slug?.trim();
    return {
      id: String(hit.id),
      kind: "game" as const,
      title: hit.name?.trim() || "Untitled",
      year,
      image: hit.background_image || undefined,
      score: scoreOf(hit),
      subtitle: platformsSubtitle(hit),
      url: slug
        ? `https://rawg.io/games/${encodeURIComponent(slug)}`
        : `https://rawg.io/games/${hit.id}`,
    };
  });
}
