import type { MediaKind, SearchResult } from "./types";

interface JikanAnime {
  mal_id: number;
  url: string;
  title: string;
  title_english?: string | null;
  year?: number | null;
  score?: number | null;
  type?: string | null;
  images?: { jpg?: { image_url?: string } };
}

interface JikanManga {
  mal_id: number;
  url: string;
  title: string;
  title_english?: string | null;
  score?: number | null;
  type?: string | null;
  published?: { prop?: { from?: { year?: number | null } } };
  images?: { jpg?: { image_url?: string } };
}

export async function searchJikan(
  query: string,
  kind: Extract<MediaKind, "anime" | "manga">,
): Promise<SearchResult[]> {
  const url = `https://api.jikan.moe/v4/${kind}?q=${encodeURIComponent(query)}&limit=12&sfw=true`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 1800 },
    });

    if (!res.ok) {
      throw new Error(`Jikan unavailable (${res.status})`);
    }

    if (kind === "anime") {
      const data = (await res.json()) as { data?: JikanAnime[] };
      return (data.data ?? []).map((item) => ({
        id: String(item.mal_id),
        kind: "anime" as const,
        title: item.title_english || item.title,
        year: item.year ? String(item.year) : undefined,
        score: item.score ?? undefined,
        subtitle: item.type ?? "Anime",
        image: item.images?.jpg?.image_url,
        url: item.url,
      }));
    }

    const data = (await res.json()) as { data?: JikanManga[] };
    return (data.data ?? []).map((item) => ({
      id: String(item.mal_id),
      kind: "manga" as const,
      title: item.title_english || item.title,
      year: item.published?.prop?.from?.year
        ? String(item.published.prop.from.year)
        : undefined,
      score: item.score ?? undefined,
      subtitle: item.type ?? "Manga",
      image: item.images?.jpg?.image_url,
      url: item.url,
    }));
  } finally {
    clearTimeout(timer);
  }
}
