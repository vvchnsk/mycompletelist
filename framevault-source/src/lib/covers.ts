/**
 * Resolve missing poster art without an API key.
 * Primary: IMDb suggestion endpoint (works for tt* ids).
 * Series fallback: TVMaze by IMDb id.
 * Anime/manga fallback: AniList title search.
 */

const UA = "Framevault/1.0 (personal media vault)";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizePoster(url: string): string {
  // Prefer a mid-size crop when Amazon CDN supports it.
  if (url.includes("m.media-amazon.com") && url.includes("._V1_")) {
    return url.replace(/\._V1_[^.]+\.jpg/i, "._V1_SX300.jpg").replace(
      /\._V1_\.jpg/i,
      "._V1_SX300.jpg",
    );
  }
  return url;
}

async function imdbSuggestionCover(imdbId: string): Promise<string | undefined> {
  if (!/^tt\d+$/i.test(imdbId)) return undefined;
  const letter = imdbId[0].toLowerCase();
  const url = `https://v3.sg.media-imdb.com/suggestion/${letter}/${imdbId}.json`;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      d?: Array<{ id?: string; i?: { imageUrl?: string } | string }>;
    };
    const hit = (data.d ?? []).find((row) => row.id === imdbId);
    if (!hit?.i) return undefined;
    const imageUrl =
      typeof hit.i === "string" ? hit.i : hit.i.imageUrl;
    return imageUrl ? normalizePoster(imageUrl) : undefined;
  } catch {
    return undefined;
  }
}

async function tvmazeCover(imdbId: string): Promise<string | undefined> {
  if (!/^tt\d+$/i.test(imdbId)) return undefined;
  try {
    const res = await fetch(
      `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(imdbId)}`,
      {
        headers: { Accept: "application/json" },
        mode: "cors",
        credentials: "omit",
      },
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      image?: { medium?: string; original?: string } | null;
    };
    return data.image?.medium || data.image?.original || undefined;
  } catch {
    return undefined;
  }
}

async function anilistCover(
  title: string,
  kind: "anime" | "manga",
): Promise<string | undefined> {
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `
          query ($search: String, $type: MediaType) {
            Media(search: $search, type: $type, sort: SEARCH_MATCH) {
              coverImage { large medium }
            }
          }
        `,
        variables: {
          search: title,
          type: kind === "anime" ? "ANIME" : "MANGA",
        },
      }),
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      data?: {
        Media?: { coverImage?: { large?: string; medium?: string } };
      };
    };
    return (
      json.data?.Media?.coverImage?.large ||
      json.data?.Media?.coverImage?.medium ||
      undefined
    );
  } catch {
    return undefined;
  }
}

export async function resolveCover(input: {
  id: string;
  kind: string;
  title: string;
}): Promise<string | undefined> {
  if (input.id.startsWith("tt")) {
    const fromImdb = await imdbSuggestionCover(input.id);
    if (fromImdb) return fromImdb;
    if (input.kind === "series" || input.kind === "anime") {
      const fromTv = await tvmazeCover(input.id);
      if (fromTv) return fromTv;
    }
  }
  if (input.kind === "anime" || input.kind === "manga") {
    return anilistCover(input.title, input.kind);
  }
  if (input.kind === "book" && /^OL\d+W$/i.test(input.id)) {
    try {
      const res = await fetch(
        `https://openlibrary.org/works/${input.id}.json`,
        {
          headers: { Accept: "application/json" },
          mode: "cors",
          credentials: "omit",
        },
      );
      if (!res.ok) return undefined;
      const data = (await res.json()) as { covers?: number[] };
      const coverId = data.covers?.[0];
      if (coverId == null) return undefined;
      return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export type CoverTarget = {
  id: string;
  kind: string;
  title: string;
  image?: string;
};

/**
 * Fill missing covers in batches. Calls onCover as each image is found.
 * Stops early if signal aborts.
 */
export async function enrichMissingCovers<T extends CoverTarget>(
  items: T[],
  onCover: (item: T, image: string) => void,
  options?: { concurrency?: number; delayMs?: number; signal?: AbortSignal; limit?: number },
): Promise<number> {
  const concurrency = options?.concurrency ?? 4;
  const delayMs = options?.delayMs ?? 120;
  const limit = options?.limit ?? 80;
  const missing = items.filter((i) => !i.image).slice(0, limit);
  let filled = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < missing.length) {
      if (options?.signal?.aborted) return;
      const index = cursor++;
      const item = missing[index];
      const image = await resolveCover(item);
      if (options?.signal?.aborted) return;
      if (image) {
        onCover(item, image);
        filled += 1;
      }
      if (delayMs > 0) await sleep(delayMs);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missing.length) }, () =>
      worker(),
    ),
  );
  return filled;
}
