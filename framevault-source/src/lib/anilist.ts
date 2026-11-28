import type { MediaKind, SearchResult } from "./types";

const ANILIST_URL = "https://graphql.anilist.co";

interface AniListMedia {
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
}

const SEARCH_QUERY = `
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
`;

export async function searchAniList(
  query: string,
  kind: Extract<MediaKind, "anime" | "manga">,
): Promise<SearchResult[]> {
  const res = await fetch(ANILIST_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: SEARCH_QUERY,
      variables: {
        search: query,
        type: kind === "anime" ? "ANIME" : "MANGA",
      },
    }),
    next: { revalidate: 1800 },
  });

  if (!res.ok) {
    throw new Error(`AniList search failed (${res.status})`);
  }

  const json = (await res.json()) as {
    data?: { Page?: { media?: AniListMedia[] } };
    errors?: Array<{ message?: string }>;
  };

  if (json.errors?.length) {
    throw new Error(json.errors[0]?.message ?? "AniList GraphQL error");
  }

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
      subtitle: item.format ?? (kind === "anime" ? "Anime" : "Manga"),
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
