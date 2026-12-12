import type { LibraryItem, MediaKind, MediaTag, WatchStatus } from "./types";

/** Titles that count toward activity stats and header chips. */
export const ACTIVE_STATUSES: WatchStatus[] = [
  "completed",
  "watching",
  "platinum",
];

export function isActiveStatus(
  status: WatchStatus,
  kind?: MediaKind,
): boolean {
  if (kind === "game") {
    return status === "completed" || status === "platinum";
  }
  return status === "completed" || status === "watching";
}

/** Episodes/chapters/pages watched: for completed, prefer total when known. */
export function progressWatched(item: LibraryItem): number {
  const current = item.progressCurrent ?? 0;
  if (
    (item.status === "completed" || item.status === "platinum") &&
    item.progressTotal != null &&
    item.progressTotal > 0
  ) {
    return Math.max(current, item.progressTotal);
  }
  return Math.max(0, current);
}

export type StatsScope = "total" | "only_me" | "with_liubov";

export interface VaultActivityStats {
  films: number;
  seriesTitles: number;
  seriesEpisodes: number;
  animeTitles: number;
  animeEpisodes: number;
  animationTitles: number;
  animationEpisodes: number;
  mangaTitles: number;
  mangaChapters: number;
  bookTitles: number;
  bookPages: number;
  gameTitles: number;
}

function filterByScope(
  items: LibraryItem[],
  scope: StatsScope,
): LibraryItem[] {
  const active = items.filter((i) => isActiveStatus(i.status, i.kind));
  if (scope === "total") return active;
  const tag: MediaTag = scope;
  return active.filter((i) => (i.tags ?? []).includes(tag));
}

export function computeActivityStats(
  items: LibraryItem[],
  scope: StatsScope = "total",
): VaultActivityStats {
  const active = filterByScope(items, scope);
  const byKind = (kind: MediaKind) => active.filter((i) => i.kind === kind);

  const films = byKind("film").length;
  const series = byKind("series");
  const anime = byKind("anime");
  const animation = byKind("animation");
  const manga = byKind("manga");
  const books = byKind("book");
  const games = byKind("game");

  return {
    films,
    seriesTitles: series.length,
    seriesEpisodes: series.reduce((sum, i) => sum + progressWatched(i), 0),
    animeTitles: anime.length,
    animeEpisodes: anime.reduce((sum, i) => sum + progressWatched(i), 0),
    animationTitles: animation.length,
    animationEpisodes: animation.reduce(
      (sum, i) => sum + progressWatched(i),
      0,
    ),
    mangaTitles: manga.length,
    mangaChapters: manga.reduce((sum, i) => sum + progressWatched(i), 0),
    bookTitles: books.length,
    bookPages: books.reduce((sum, i) => sum + progressWatched(i), 0),
    gameTitles: games.length,
  };
}

export function countActiveByKind(items: LibraryItem[]): {
  all: number;
  film: number;
  series: number;
  anime: number;
  animation: number;
  manga: number;
  book: number;
  game: number;
} {
  const active = items.filter((i) => isActiveStatus(i.status, i.kind));
  return {
    all: active.length,
    film: active.filter((i) => i.kind === "film").length,
    series: active.filter((i) => i.kind === "series").length,
    anime: active.filter((i) => i.kind === "anime").length,
    animation: active.filter((i) => i.kind === "animation").length,
    manga: active.filter((i) => i.kind === "manga").length,
    book: active.filter((i) => i.kind === "book").length,
    game: active.filter((i) => i.kind === "game").length,
  };
}

export function formatProgressLabel(item: LibraryItem): string | null {
  if (!item.progressUnit && item.progressCurrent == null) return null;
  const cur = item.progressCurrent ?? 0;
  if (item.progressTotal != null && item.progressTotal > 0) {
    return `${cur}/${item.progressTotal}`;
  }
  if (cur > 0) return String(cur);
  return null;
}
