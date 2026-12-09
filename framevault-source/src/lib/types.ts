export type MediaKind = "film" | "series" | "anime" | "manga";

/** Episode/chapter progress (MAL-style 7/31) — not used for movies. */
export function supportsProgress(kind: MediaKind): boolean {
  return kind === "series" || kind === "anime" || kind === "manga";
}

export type WatchStatus =
  | "plan"
  | "plan_together"
  | "waiting_release"
  | "watching"
  | "completed"
  | "dropped"
  | "on_hold";

export type ProgressUnit = "episodes" | "chapters";

export type VaultTag = "only_me" | "with_liubov";

export interface SearchResult {
  id: string;
  kind: MediaKind;
  title: string;
  year?: string;
  image?: string;
  score?: number;
  url?: string;
  subtitle?: string;
  /** Known total episodes/chapters from search/sync when available. */
  progressTotal?: number;
  progressUnit?: ProgressUnit;
}

export type ItemSource = "mal" | "imdb" | "local" | "demo" | "search";

export interface LibraryItem extends SearchResult {
  status: WatchStatus;
  /** Your personal score (1–10), from MAL/IMDb sync or set manually. */
  rating?: number;
  notes?: string;
  source?: ItemSource;
  account?: string;
  tags?: VaultTag[];
  /** Episodes or chapters watched (MAL-style 7/31). */
  progressCurrent?: number;
  progressTotal?: number;
  progressUnit?: ProgressUnit;
  /** Still in the vault after it disappeared from MAL/IMDb sync. */
  removedFromSource?: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface SyncedLibraryFile {
  syncedAt: string;
  accounts: {
    malUsername: string | null;
    imdbCsv: string;
  };
  count: number;
  items: LibraryItem[];
}

export const STATUS_LABELS: Record<WatchStatus, string> = {
  plan: "Plan to watch",
  plan_together: "Plan to watch з Коханою",
  waiting_release: "Очікую виходу",
  watching: "Watching",
  completed: "Completed",
  dropped: "Dropped",
  on_hold: "On hold",
};

export const KIND_LABELS: Record<MediaKind, string> = {
  film: "Film",
  series: "TV series",
  anime: "Anime",
  manga: "Manga",
};

export const TAG_LABELS: Record<VaultTag, string> = {
  only_me: "only me",
  with_liubov: "з Коханою",
};

export const ALL_TAGS: VaultTag[] = ["only_me", "with_liubov"];

export type SortKey =
  | "updated"
  | "added"
  | "title"
  | "rating"
  | "year"
  | "status";
