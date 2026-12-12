export type MediaKind =
  | "film"
  | "series"
  | "anime"
  | "manga"
  | "book"
  | "game"
  | "animation";

/** Episode/chapter/page progress — not used for movies/games. */
export function supportsProgress(kind: MediaKind): boolean {
  return (
    kind === "series" ||
    kind === "anime" ||
    kind === "manga" ||
    kind === "book" ||
    kind === "animation"
  );
}

export function defaultProgressUnit(kind: MediaKind): ProgressUnit | undefined {
  if (kind === "book") return "pages";
  if (kind === "manga") return "chapters";
  if (
    kind === "series" ||
    kind === "anime" ||
    kind === "animation"
  ) {
    return "episodes";
  }
  return undefined;
}

export type WatchStatus =
  | "plan"
  | "plan_together"
  | "waiting_release"
  | "watching"
  | "completed"
  | "dropped"
  | "on_hold"
  /** Games only: platinum trophy / 100% — frame fills platinum, not green. */
  | "platinum";

export type ProgressUnit = "episodes" | "chapters" | "pages";

/** Film/anime/manga/animation relationship tags. */
export type MediaTag = "only_me" | "with_liubov";

/** Book format tags only (not used on film/anime). */
export type BookTag = "paper" | "ebook" | "audio";

/** Games: one console (dropdown). */
export type GameConsoleTag =
  | "psp"
  | "ps3"
  | "ps4"
  | "switch"
  | "ios"
  | "pc";

/** Games: store / source (multi). */
export type GameStoreTag =
  | "steam"
  | "gog"
  | "nintendo_store"
  | "epic"
  | "pirated";

export type VaultTag =
  | MediaTag
  | BookTag
  | GameConsoleTag
  | GameStoreTag;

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
  | "rawg"
  | "omdb"
  | "tvmaze";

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
  platinum: "платина",
};

/** Games use a dedicated Ukrainian status set. */
export const GAME_STATUS_LABELS: Record<
  Extract<WatchStatus, "plan" | "completed" | "dropped" | "platinum">,
  string
> = {
  plan: "хочу пройти",
  completed: "пройшов",
  dropped: "закинув",
  platinum: "платина",
};

export const GAME_STATUSES: WatchStatus[] = [
  "plan",
  "completed",
  "platinum",
  "dropped",
];

export const MEDIA_STATUSES: WatchStatus[] = [
  "plan",
  "plan_together",
  "waiting_release",
  "watching",
  "completed",
  "on_hold",
  "dropped",
];

export function statusesForKind(kind: MediaKind): WatchStatus[] {
  return kind === "game" ? GAME_STATUSES : MEDIA_STATUSES;
}

export function statusLabel(kind: MediaKind, status: WatchStatus): string {
  if (kind === "game" && status in GAME_STATUS_LABELS) {
    return GAME_STATUS_LABELS[
      status as keyof typeof GAME_STATUS_LABELS
    ];
  }
  return STATUS_LABELS[status] ?? status;
}

/** Completed-style fill (green rows/tiles). Platinum is separate. */
export function isCompletedLook(status: WatchStatus): boolean {
  return status === "completed";
}

export function isPlatinumLook(status: WatchStatus): boolean {
  return status === "platinum";
}

export const KIND_LABELS: Record<MediaKind, string> = {
  film: "Film",
  series: "TV series",
  anime: "Anime",
  manga: "Manga",
  book: "Book",
  game: "Game",
  animation: "Анімація",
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

export const GAME_CONSOLE_LABELS: Record<GameConsoleTag, string> = {
  psp: "PSP",
  ps3: "PS3",
  ps4: "PS4",
  switch: "Switch",
  ios: "iOS",
  pc: "PC",
};

export const GAME_STORE_LABELS: Record<GameStoreTag, string> = {
  steam: "Steam",
  gog: "GOG",
  nintendo_store: "Nintendo",
  epic: "Epic",
  pirated: "піратка",
};

export const TAG_LABELS: Record<VaultTag, string> = {
  ...MEDIA_TAG_LABELS,
  ...BOOK_TAG_LABELS,
  ...GAME_CONSOLE_LABELS,
  ...GAME_STORE_LABELS,
};

export const ALL_MEDIA_TAGS: MediaTag[] = ["only_me", "with_liubov"];
export const ALL_BOOK_TAGS: BookTag[] = ["paper", "ebook", "audio"];
export const ALL_GAME_CONSOLE_TAGS: GameConsoleTag[] = [
  "psp",
  "ps3",
  "ps4",
  "switch",
  "ios",
  "pc",
];
export const ALL_GAME_STORE_TAGS: GameStoreTag[] = [
  "steam",
  "gog",
  "nintendo_store",
  "epic",
  "pirated",
];
export const ALL_TAGS: VaultTag[] = [
  ...ALL_MEDIA_TAGS,
  ...ALL_BOOK_TAGS,
  ...ALL_GAME_CONSOLE_TAGS,
  ...ALL_GAME_STORE_TAGS,
];

export function isBookTag(tag: VaultTag): tag is BookTag {
  return tag === "paper" || tag === "ebook" || tag === "audio";
}

export function isMediaTag(tag: VaultTag): tag is MediaTag {
  return tag === "only_me" || tag === "with_liubov";
}

export function isGameConsoleTag(tag: VaultTag): tag is GameConsoleTag {
  return (ALL_GAME_CONSOLE_TAGS as string[]).includes(tag);
}

export function isGameStoreTag(tag: VaultTag): tag is GameStoreTag {
  return (ALL_GAME_STORE_TAGS as string[]).includes(tag);
}

export function tagsForKind(kind: MediaKind): VaultTag[] {
  if (kind === "book") return ALL_BOOK_TAGS;
  if (kind === "game") return [...ALL_GAME_CONSOLE_TAGS, ...ALL_GAME_STORE_TAGS];
  return ALL_MEDIA_TAGS;
}

export function consoleTagOf(tags?: VaultTag[]): GameConsoleTag | undefined {
  return (tags ?? []).find(isGameConsoleTag);
}

export type SortKey =
  | "updated"
  | "added"
  | "title"
  | "rating"
  | "year"
  | "status";

export type BookSearchField = "any" | "title" | "author";
