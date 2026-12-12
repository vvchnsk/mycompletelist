import type {
  GameConsoleTag,
  LibraryItem,
  SearchResult,
  SortKey,
  VaultTag,
  WatchStatus,
} from "./types";
import {
  defaultProgressUnit,
  isGameConsoleTag,
  supportsProgress,
} from "./types";

const STORAGE_KEY = "framevault-library-v1";

export function loadLibrary(): LibraryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LibraryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLibrary(items: LibraryItem[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function upsertItem(
  items: LibraryItem[],
  result: SearchResult,
  status: WatchStatus = "plan",
): LibraryItem[] {
  const now = new Date().toISOString();
  const existing = items.find((i) => i.id === result.id && i.kind === result.kind);
  if (existing) {
    return items.map((i) =>
      i.id === result.id && i.kind === result.kind
        ? {
            ...i,
            ...result,
            status,
            progressCurrent: i.progressCurrent,
            progressTotal: result.progressTotal || i.progressTotal,
            progressUnit: supportsProgress(i.kind)
              ? result.progressUnit ||
                i.progressUnit ||
                defaultProgressUnit(i.kind)
              : undefined,
            source:
              result.kind === "book"
                ? i.source === "openlibrary" ||
                  i.source === "googlebooks" ||
                  !i.source
                  ? result.id.startsWith("gb-")
                    ? "googlebooks"
                    : "openlibrary"
                  : i.source
                : result.kind === "game"
                  ? i.source === "rawg" || !i.source
                    ? "rawg"
                    : i.source
                  : (i.source ?? "local"),
            updatedAt: now,
          }
        : i,
    );
  }
  return [
    {
      ...result,
      status,
      source:
        result.kind === "book"
          ? result.id.startsWith("gb-")
            ? "googlebooks"
            : "openlibrary"
          : result.kind === "game"
            ? "rawg"
            : "local",
      progressCurrent: supportsProgress(result.kind) ? 0 : undefined,
      progressTotal: supportsProgress(result.kind)
        ? result.progressTotal
        : undefined,
      progressUnit: supportsProgress(result.kind)
        ? result.progressUnit || defaultProgressUnit(result.kind)
        : undefined,
      addedAt: now,
      updatedAt: now,
    },
    ...items,
  ];
}

export function updateStatus(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  status: WatchStatus,
): LibraryItem[] {
  const now = new Date().toISOString();
  return items.map((i) => {
    if (!(i.id === id && i.kind === kind)) return i;
    const tags = [...(i.tags ?? [])];
    // Planning together implies the "з Коханою" tag.
    if (status === "plan_together" && !tags.includes("with_liubov")) {
      tags.push("with_liubov");
    }
    return { ...i, status, tags, updatedAt: now };
  });
}

export function updateRating(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  rating: number | undefined,
): LibraryItem[] {
  const now = new Date().toISOString();
  return items.map((i) =>
    i.id === id && i.kind === kind ? { ...i, rating, updatedAt: now } : i,
  );
}

export function updateNotes(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  notes: string,
): LibraryItem[] {
  const now = new Date().toISOString();
  const cleaned = notes.trim();
  return items.map((i) =>
    i.id === id && i.kind === kind
      ? { ...i, notes: cleaned || undefined, updatedAt: now }
      : i,
  );
}

export function updateImage(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  image: string,
): LibraryItem[] {
  return items.map((i) =>
    i.id === id && i.kind === kind && !i.image ? { ...i, image } : i,
  );
}

export function toggleTag(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  tag: VaultTag,
): LibraryItem[] {
  const now = new Date().toISOString();
  return items.map((i) => {
    if (!(i.id === id && i.kind === kind)) return i;
    const current = i.tags ?? [];
    // Console tags are exclusive (one platform at a time).
    if (isGameConsoleTag(tag)) {
      const withoutConsoles = current.filter((t) => !isGameConsoleTag(t));
      const tags = current.includes(tag)
        ? withoutConsoles
        : [...withoutConsoles, tag];
      return { ...i, tags, updatedAt: now };
    }
    const tags = current.includes(tag)
      ? current.filter((t) => t !== tag)
      : [...current, tag];
    return { ...i, tags, updatedAt: now };
  });
}

/** Set or clear the single game console tag. */
export function setConsoleTag(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  console: GameConsoleTag | "",
): LibraryItem[] {
  const now = new Date().toISOString();
  return items.map((i) => {
    if (!(i.id === id && i.kind === kind)) return i;
    const rest = (i.tags ?? []).filter((t) => !isGameConsoleTag(t));
    const tags = console ? [...rest, console] : rest;
    return { ...i, tags, updatedAt: now };
  });
}

export function sortLibrary(
  items: LibraryItem[],
  sort: SortKey,
): LibraryItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    switch (sort) {
      case "title":
        return a.title.localeCompare(b.title, undefined, {
          sensitivity: "base",
        });
      case "rating": {
        const ar = a.rating ?? -1;
        const br = b.rating ?? -1;
        return br - ar || a.title.localeCompare(b.title);
      }
      case "year": {
        const ay = Number.parseInt(a.year || "0", 10) || 0;
        const by = Number.parseInt(b.year || "0", 10) || 0;
        return by - ay || a.title.localeCompare(b.title);
      }
      case "status":
        return a.status.localeCompare(b.status) || a.title.localeCompare(b.title);
      case "added":
        return b.addedAt.localeCompare(a.addedAt);
      case "updated":
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  });
  return copy;
}

export function updateProgress(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
  patch: {
    progressCurrent?: number;
    progressTotal?: number;
  },
): LibraryItem[] {
  const now = new Date().toISOString();
  return items.map((i) => {
    if (!(i.id === id && i.kind === kind)) return i;
    const total =
      patch.progressTotal !== undefined
        ? patch.progressTotal > 0
          ? Math.floor(patch.progressTotal)
          : undefined
        : i.progressTotal;
    let current =
      patch.progressCurrent !== undefined
        ? Math.max(0, Math.floor(patch.progressCurrent))
        : (i.progressCurrent ?? 0);
    if (total != null && total > 0) current = Math.min(current, total);
    const status =
      total != null && total > 0 && current >= total
        ? ("completed" as const)
        : i.status === "completed" && current < (total ?? Infinity)
          ? i.status
          : current > 0 && i.status === "plan"
            ? ("watching" as const)
            : i.status;
    return {
      ...i,
      progressCurrent: current,
      progressTotal: total,
      progressUnit: i.progressUnit ?? defaultProgressUnit(i.kind),
      status,
      updatedAt: now,
    };
  });
}

export function createManualItem(input: {
  title: string;
  kind: LibraryItem["kind"];
  progressTotal?: number;
  progressCurrent?: number;
  status?: WatchStatus;
  id?: string;
  image?: string;
  year?: string;
  url?: string;
  score?: number;
  subtitle?: string;
  notes?: string;
}): LibraryItem {
  const now = new Date().toISOString();
  const id =
    input.id?.trim() ||
    `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const withProgress = supportsProgress(input.kind);
  const unit = defaultProgressUnit(input.kind) ?? "episodes";
  const total =
    withProgress && input.progressTotal != null && input.progressTotal > 0
      ? Math.floor(input.progressTotal)
      : undefined;
  let current =
    withProgress && input.progressCurrent != null
      ? Math.max(0, Math.floor(input.progressCurrent))
      : withProgress
        ? 0
        : undefined;
  if (total != null && current != null) current = Math.min(current, total);
  const status =
    input.status ??
    (withProgress && (current ?? 0) > 0 ? "watching" : "plan");
  return {
    id,
    kind: input.kind,
    title: input.title.trim(),
    year: input.year,
    image: input.image,
    url: input.url,
    score: input.score,
    subtitle: input.subtitle,
    status,
    source: "local",
    notes: input.notes?.trim() || undefined,
    tags: status === "plan_together" ? ["with_liubov"] : undefined,
    progressCurrent: withProgress ? current : undefined,
    progressTotal: withProgress ? total : undefined,
    progressUnit: withProgress ? unit : undefined,
    addedAt: now,
    updatedAt: now,
  };
}

export function removeItem(
  items: LibraryItem[],
  id: string,
  kind: LibraryItem["kind"],
): LibraryItem[] {
  return items.filter((i) => !(i.id === id && i.kind === kind));
}

export function exportLibraryJson(items: LibraryItem[]): string {
  return JSON.stringify(items, null, 2);
}

export function importLibraryJson(raw: string): LibraryItem[] {
  const parsed = JSON.parse(raw) as LibraryItem[];
  if (!Array.isArray(parsed)) throw new Error("Invalid library file");
  return parsed;
}
