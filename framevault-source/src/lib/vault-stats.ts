import type { LibraryItem, MediaKind, WatchStatus } from "./types";

/** Titles that count toward activity stats and header chips. */
export const ACTIVE_STATUSES: WatchStatus[] = ["completed", "watching"];

export function isActiveStatus(status: WatchStatus): boolean {
  return status === "completed" || status === "watching";
}

/** Episodes/chapters watched: for completed, prefer total when known. */
export function progressWatched(item: LibraryItem): number {
  const current = item.progressCurrent ?? 0;
  if (
    item.status === "completed" &&
    item.progressTotal != null &&
    item.progressTotal > 0
  ) {
    return Math.max(current, item.progressTotal);
  }
  return Math.max(0, current);
}

export interface VaultActivityStats {
  films: number;
  seriesTitles: number;
  seriesEpisodes: number;
  animeTitles: number;
  animeEpisodes: number;
  mangaTitles: number;
  mangaChapters: number;
}

export function computeActivityStats(
  items: LibraryItem[],
): VaultActivityStats {
  const active = items.filter((i) => isActiveStatus(i.status));
  const byKind = (kind: MediaKind) => active.filter((i) => i.kind === kind);

  const films = byKind("film").length;
  const series = byKind("series");
  const anime = byKind("anime");
  const manga = byKind("manga");

  return {
    films,
    seriesTitles: series.length,
    seriesEpisodes: series.reduce((sum, i) => sum + progressWatched(i), 0),
    animeTitles: anime.length,
    animeEpisodes: anime.reduce((sum, i) => sum + progressWatched(i), 0),
    mangaTitles: manga.length,
    mangaChapters: manga.reduce((sum, i) => sum + progressWatched(i), 0),
  };
}

export function countActiveByKind(items: LibraryItem[]): {
  all: number;
  film: number;
  series: number;
  anime: number;
  manga: number;
} {
  const active = items.filter((i) => isActiveStatus(i.status));
  return {
    all: active.length,
    film: active.filter((i) => i.kind === "film").length,
    series: active.filter((i) => i.kind === "series").length,
    anime: active.filter((i) => i.kind === "anime").length,
    manga: active.filter((i) => i.kind === "manga").length,
  };
}
