import type { LibraryItem, ItemSource, MediaKind } from "./types";

function keyOf(item: Pick<LibraryItem, "kind" | "id">): string {
  return `${item.kind}:${item.id}`;
}

/**
 * Lifetime vault merge: incoming titles are upserted; titles that vanish from
 * a source stay forever (marked removedFromSource).
 * Completed status is never downgraded by a sync.
 * Only kinds in okKinds are eligible to be marked removedFromSource.
 */
export function mergeVaultSource(
  existing: LibraryItem[],
  incoming: LibraryItem[],
  source: Extract<ItemSource, "mal" | "imdb">,
  okKinds: MediaKind[],
): LibraryItem[] {
  const map = new Map<string, LibraryItem>();
  for (const item of existing) {
    map.set(keyOf(item), item);
  }

  if (!okKinds.length) {
    return [...map.values()];
  }

  const okKindSet = new Set(okKinds);
  const incomingKeys = new Set<string>();
  const now = new Date().toISOString();

  for (const item of incoming) {
    const key = keyOf(item);
    incomingKeys.add(key);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...item, source, removedFromSource: false });
      continue;
    }

    const status =
      prev.status === "completed" || item.status === "completed"
        ? "completed"
        : item.status;

    const canProgress =
      prev.kind === "series" ||
      prev.kind === "anime" ||
      prev.kind === "manga" ||
      prev.kind === "book";
    const progressCurrent = Math.max(
      prev.progressCurrent ?? 0,
      item.progressCurrent ?? 0,
    );
    const progressTotal = item.progressTotal || prev.progressTotal || undefined;
    const defaultUnit =
      prev.kind === "book"
        ? "pages"
        : prev.kind === "manga"
          ? "chapters"
          : "episodes";
    map.set(key, {
      ...prev,
      title: item.title || prev.title,
      year: item.year ?? prev.year,
      image: item.image ?? prev.image,
      score: item.score ?? prev.score,
      subtitle: item.subtitle ?? prev.subtitle,
      url: item.url ?? prev.url,
      source: prev.source ?? source,
      account: item.account ?? prev.account,
      status,
      rating: item.rating ?? prev.rating,
      progressCurrent: canProgress ? progressCurrent || undefined : undefined,
      progressTotal: canProgress ? progressTotal : undefined,
      progressUnit: canProgress
        ? item.progressUnit || prev.progressUnit || defaultUnit
        : undefined,
      removedFromSource: false,
      addedAt: prev.addedAt || item.addedAt,
      updatedAt: now,
    });
  }

  for (const [key, item] of map) {
    if (
      item.source === source &&
      okKindSet.has(item.kind) &&
      !incomingKeys.has(key)
    ) {
      map.set(key, {
        ...item,
        removedFromSource: true,
      });
    }
  }

  return [...map.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

/** Union of synced vault + local edits; never drops a title from either side. */
export function mergeLifetimeLibraries(
  synced: LibraryItem[],
  local: LibraryItem[],
): LibraryItem[] {
  const map = new Map<string, LibraryItem>();

  for (const item of synced) {
    map.set(keyOf(item), item);
  }

  for (const item of local) {
    const key = keyOf(item);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...item, source: item.source ?? "local" });
      continue;
    }

    const newerLocal = item.updatedAt >= existing.updatedAt;
    const status =
      existing.status === "completed" || item.status === "completed"
        ? "completed"
        : newerLocal
          ? item.status
          : existing.status;

    map.set(key, {
      ...existing,
      ...(newerLocal ? item : {}),
      // Catalog titles from MAL/IMDb win so English MAL names refresh on sync.
      title:
        existing.source === "mal" ||
        existing.source === "imdb" ||
        existing.source === "openlibrary" ||
        existing.source === "googlebooks" ||
        existing.source === "rawg"
          ? existing.title
          : newerLocal
            ? item.title
            : existing.title,
      status,
      rating: newerLocal
        ? (item.rating ?? existing.rating)
        : (existing.rating ?? item.rating),
      // Prefer any available cover; local enrichment often fills IMDb blanks.
      image: item.image || existing.image,
      // Tags + notes are always local / user-owned.
      tags: item.tags?.length ? item.tags : existing.tags,
      notes: item.notes?.trim()
        ? item.notes
        : existing.notes,
      progressCurrent: Math.max(
        existing.progressCurrent ?? 0,
        item.progressCurrent ?? 0,
      ) || undefined,
      progressTotal: existing.progressTotal || item.progressTotal || undefined,
      progressUnit:
        existing.kind === "film"
          ? undefined
          : existing.progressUnit ||
            item.progressUnit ||
            (existing.kind === "book"
              ? "pages"
              : existing.kind === "manga"
                ? "chapters"
                : "episodes"),
      source: existing.source ?? item.source,
      account: existing.account ?? item.account,
      removedFromSource: Boolean(
        existing.removedFromSource || item.removedFromSource,
      ),
      addedAt: existing.addedAt || item.addedAt,
      updatedAt: newerLocal ? item.updatedAt : existing.updatedAt,
    });
  }

  return [...map.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}
