import type { LibraryItem, SyncedLibraryFile } from "./types";
import { mergeLifetimeLibraries } from "./vault";

export function assetPath(path: string): string {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export async function fetchSyncedLibrary(): Promise<SyncedLibraryFile | null> {
  try {
    // Bust GitHub Pages / CDN cache (library.json is often cached ~10 minutes).
    const url = `${assetPath("/data/library.json")}?t=${Date.now()}`;
    const res = await fetch(url, {
      cache: "no-store",
      headers: { Pragma: "no-cache", "Cache-Control": "no-cache" },
    });
    if (!res.ok) return null;
    return (await res.json()) as SyncedLibraryFile;
  } catch {
    return null;
  }
}

/** @deprecated use mergeLifetimeLibraries — kept name for call sites */
export function mergeLibraries(
  synced: LibraryItem[],
  local: LibraryItem[],
): LibraryItem[] {
  return mergeLifetimeLibraries(synced, local);
}
