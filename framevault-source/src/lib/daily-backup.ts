import type { LibraryItem } from "./types";

const BACKUPS_KEY = "framevault-daily-backups-v1";

export interface DailyBackup {
  date: string; // YYYY-MM-DD (local)
  savedAt: string;
  count: number;
  items: LibraryItem[];
}

function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function loadDailyBackups(): DailyBackup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DailyBackup[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveDailyBackups(backups: DailyBackup[]): void {
  window.localStorage.setItem(BACKUPS_KEY, JSON.stringify(backups));
}

/**
 * One snapshot per calendar day of the lifetime vault.
 * Older days are kept forever (not pruned). Today's copy is refreshed
 * as titles are added so the daily file stays complete.
 */
export function ensureDailyBackup(items: LibraryItem[]): DailyBackup | null {
  if (typeof window === "undefined") return null;
  if (!items.length) return null;

  const date = todayKey();
  const existing = loadDailyBackups();
  const backup: DailyBackup = {
    date,
    savedAt: new Date().toISOString(),
    count: items.length,
    items: structuredClone(items),
  };
  const next = [backup, ...existing.filter((b) => b.date !== date)];
  saveDailyBackups(next);
  return backup;
}

export function downloadDailyBackup(backup: DailyBackup): void {
  const payload = {
    type: "framevault-daily-backup",
    date: backup.date,
    savedAt: backup.savedAt,
    count: backup.count,
    items: backup.items,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `framevault-daily-${backup.date}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
