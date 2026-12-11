export type MediaKind =
  | "film"
  | "series"
  | "anime"
  | "manga"
  | "book"
  | "game";

/** Episode/chapter/page progress — not used for movies. */
export function supportsProgress(kind: MediaKind): boolean {
  return (
    kind === "series" ||
    kind === "anime" ||
    kind === "manga" ||
    kind === "book"
  );
}

export function defaultProgressUnit(kind: MediaKind): ProgressUnit | undefined {
  if (kind === "book") return "pages";
  if (kind === "manga") return "chapters";
  if (kind === "series" || kind === "anime") return "episodes";
  return undefined;
}

export type WatchStatus =
  | "plan"
  | "plan_together"
  | "waiting_release"
  | "watching"
  | "completed"
  | "dropped"
  | "on_hold";

export type ProgressUnit = "episodes" | "chapters" | "pages";

/** Film/anime/manga relationship tags. */
export type MediaTag = "only_me" | "with_liubov";

/** Book format tags only (not used on film/anime). */
export type BookTag = "paper" | "ebook" | "audio";

export type VaultTag = MediaTag | BookTag;

export interface SearchResult {
  id: string;
  kind: MediaKind;
  title: string;
  year?: string;
  image?: string;
  score?: number;
  url?: string;
  subtitle?: string;
  /** Known total episodes/chapters/pages from search/sync when available. */
  progressTotal?: number;
  progressUnit?: ProgressUnit;
}

export type ItemSource =
  | "mal"
  | "imdb"
  | "local"
  | "demo"
  | "search"
  | "openlibrary"
  | "googlebooks"
  | "rawg";

export interface LibraryItem extends SearchResult {
  status: WatchStatus;
  /** Your personal score (1–10), from MAL/IMDb sync or set manually. */
  rating?: number;
  notes?: string;
  source?: ItemSource;
  account?: string;
  tags?: VaultTag[];
  /** Episodes, chapters, or pages progressed. */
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
  book: "Book",
  game: "Game",
};

export const MEDIA_TAG_LABELS: Record<MediaTag, string> = {
  only_me: "only me",
  with_liubov: "з Коханою",
};

export const BOOK_TAG_LABELS: Record<BookTag, string> = {
  paper: "паперова",
  ebook: "електронна",
  audio: "аудіо",
};

/** @deprecated use MEDIA_TAG_LABELS / BOOK_TAG_LABELS */
export const TAG_LABELS: Record<VaultTag, string> = {
  ...MEDIA_TAG_LABELS,
  ...BOOK_TAG_LABELS,
};

export const ALL_MEDIA_TAGS: MediaTag[] = ["only_me", "with_liubov"];
export const ALL_BOOK_TAGS: BookTag[] = ["paper", "ebook", "audio"];
export const ALL_TAGS: VaultTag[] = [...ALL_MEDIA_TAGS, ...ALL_BOOK_TAGS];

export function isBookTag(tag: VaultTag): tag is BookTag {
  return tag === "paper" || tag === "ebook" || tag === "audio";
}

export function isMediaTag(tag: VaultTag): tag is MediaTag {
  return tag === "only_me" || tag === "with_liubov";
}

export function tagsForKind(kind: MediaKind): VaultTag[] {
  return kind === "book" ? ALL_BOOK_TAGS : ALL_MEDIA_TAGS;
}

export type SortKey =
  | "updated"
  | "added"
  | "title"
  | "rating"
  | "year"
  | "status";

export type BookSearchField = "any" | "title" | "author";
