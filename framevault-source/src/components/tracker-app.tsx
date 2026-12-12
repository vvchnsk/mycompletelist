"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import {
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  Library,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { StatisticsDialog } from "@/components/statistics-dialog";
import { LoginControls } from "@/components/login-dialog";
import { countActiveByKind } from "@/lib/vault-stats";
import {
  clearSession,
  fetchAuthConfig,
  hasEncryptedPushCredential,
  loadSession,
  loadSessionPushToken,
  saveSession,
  saveSessionPushToken,
  sessionMatchesConfig,
  unlockPushCredential,
  type AuthConfig,
  type AuthSession,
} from "@/lib/auth";
import { supportsProgress } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MediaPoster } from "@/components/media-poster";
import { RatingSelect, StatusSelect } from "@/components/status-controls";
import { TagToggles } from "@/components/tag-toggles";
import {
  downloadDailyBackup,
  ensureDailyBackup,
  loadDailyBackups,
  type DailyBackup,
} from "@/lib/daily-backup";
import {
  pushLibraryToGithub,
  resolveWriteToken,
} from "@/lib/github-vault-sync";
import { ManualAddDialog } from "@/components/manual-add-dialog";
import { ProgressControl } from "@/components/progress-control";
import { VaultTiles } from "@/components/vault-tiles";
import { enrichMissingCovers } from "@/lib/covers";
import {
  createManualItem,
  exportLibraryJson,
  importLibraryJson,
  loadLibrary,
  removeItem,
  saveLibrary,
  setConsoleTag,
  sortLibrary,
  toggleTag,
  updateImage,
  updateNotes,
  updateProgress,
  updateRating,
  updateStatus,
  upsertItem,
} from "@/lib/library";
import { searchMedia } from "@/lib/search-client";
import { fetchSyncedLibrary, mergeLibraries } from "@/lib/synced";
import {
  ALL_GAME_CONSOLE_TAGS,
  ALL_GAME_STORE_TAGS,
  BOOK_TAG_LABELS,
  GAME_CONSOLE_LABELS,
  GAME_STATUS_LABELS,
  GAME_STORE_LABELS,
  KIND_LABELS,
  MEDIA_TAG_LABELS,
  isCompletedLook,
  isPlatinumLook,
  statusLabel,
  type BookSearchField,
  type LibraryItem,
  type MediaKind,
  type SearchResult,
  type SortKey,
  type VaultTag,
  type WatchStatus,
} from "@/lib/types";

type KindFilter = "all" | MediaKind;
type StatusFilter = "all" | WatchStatus;
type TagFilter = "all" | VaultTag;
type AppView = "add" | "vault";
type VaultLayout = "list" | "tiles";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "added", label: "Date added" },
  { value: "title", label: "Alphabet A–Z" },
  { value: "rating", label: "My score" },
  { value: "updated", label: "Recently updated" },
  { value: "year", label: "Year" },
  { value: "status", label: "Status" },
];

function parseKindParam(raw: string | null): KindFilter {
  if (
    raw === "film" ||
    raw === "series" ||
    raw === "anime" ||
    raw === "manga" ||
    raw === "book" ||
    raw === "game" ||
    raw === "animation"
  ) {
    return raw;
  }
  return "all";
}

export function TrackerApp({ view }: { view: AppView }) {
  const searchParams = useSearchParams();
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [syncMeta, setSyncMeta] = useState<{
    syncedAt?: string;
    malUsername?: string | null;
    count?: number;
  }>({});
  const [query, setQuery] = useState("");
  const [searchKind, setSearchKind] = useState<MediaKind>("film");
  const [bookField, setBookField] = useState<BookSearchField>("any");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [githubNote, setGithubNote] = useState<string | null>(null);
  const [githubBusy, setGithubBusy] = useState(false);
  const [exportUnlockOpen, setExportUnlockOpen] = useState(false);
  const [exportUnlockPassword, setExportUnlockPassword] = useState("");
  const [exportUnlockError, setExportUnlockError] = useState<string | null>(
    null,
  );
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [tagFilter, setTagFilter] = useState<TagFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("added");
  const [vaultQuery, setVaultQuery] = useState("");
  const [pageSize, setPageSize] = useState<10 | 50 | 100>(10);
  const [page, setPage] = useState(1);
  const [vaultLayout, setVaultLayout] = useState<VaultLayout>("list");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [waitingTitle, setWaitingTitle] = useState("");
  const [waitingNotes, setWaitingNotes] = useState("");
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [reloading, setReloading] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [coverNote, setCoverNote] = useState<string | null>(null);
  const [selectedBackupDate, setSelectedBackupDate] = useState<string>("");
  const [backupTick, setBackupTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Edits always require a logged-in session (create login if none exists yet). */
  const canEdit = sessionMatchesConfig(session, authConfig);

  const dailyBackups = useMemo(() => {
    if (!hydrated) return [] as DailyBackup[];
    void backupTick;
    return loadDailyBackups();
  }, [hydrated, backupTick]);

  async function bootstrapLibrary() {
    const local = loadLibrary();
    const synced = await fetchSyncedLibrary();
    const merged = mergeLibraries(synced?.items ?? [], local);
    ensureDailyBackup(merged);
    setLibrary(merged);
    setSyncMeta({
      syncedAt: synced?.syncedAt,
      malUsername: synced?.accounts?.malUsername,
      count: synced?.count,
    });
    const backups = loadDailyBackups();
    setSelectedBackupDate(backups[0]?.date ?? "");
    setBackupTick((n) => n + 1);
    setHydrated(true);
  }

  useEffect(() => {
    queueMicrotask(() => {
      void bootstrapLibrary();
      void (async () => {
        const config = await fetchAuthConfig();
        setAuthConfig(config);
        const stored = loadSession();
        if (sessionMatchesConfig(stored, config)) {
          setSession(stored);
        } else if (stored) {
          clearSession();
        }
        setAuthReady(true);
      })();
    });
  }, []);

  useEffect(() => {
    if (view !== "vault") return;
    setKindFilter(parseKindParam(searchParams.get("kind")));
  }, [searchParams, view]);

  useEffect(() => {
    if (!hydrated) return;
    saveLibrary(library);
    ensureDailyBackup(library);
    queueMicrotask(() => {
      const backups = loadDailyBackups();
      setBackupTick((n) => n + 1);
      if (backups[0]?.date) setSelectedBackupDate(backups[0].date);
    });
  }, [library, hydrated]);

  // Progressive cover fill once after hydrate (sync also enriches on GitHub Actions).
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    const missing = library.filter((i) => !i.image);
    if (!missing.length) return;

    setCoverNote(`Fetching covers for ${missing.length} titles…`);
    void enrichMissingCovers(
      missing,
      (item, image) => {
        setLibrary((prev) =>
          updateImage(prev, item.id, item.kind as MediaKind, image),
        );
      },
      { concurrency: 3, delayMs: 100, limit: 120, signal: controller.signal },
    ).then((filled) => {
      if (controller.signal.aborted) return;
      setCoverNote(
        filled > 0
          ? `Loaded ${filled} covers this session${missing.length > 120 ? " (more on next sync)" : ""}.`
          : null,
      );
    });

    return () => controller.abort();
    // Intentionally once after hydrate — avoids re-fetch loops as covers fill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (view !== "add") return;
    let cancelled = false;
    const q = query.trim();
    const delay =
      (searchKind === "film" || searchKind === "series") && !q ? 0 : q ? 320 : 0;

    const timer = setTimeout(() => {
      void (async () => {
        if (!q && searchKind !== "film" && searchKind !== "series") {
          if (cancelled) return;
          setResults([]);
          setSearchMessage(
            searchKind === "game"
              ? "Search games via RAWG (Actions secret RAWG_API_KEY), or Add manually."
              : searchKind === "animation"
                ? "Search Анімація via OMDb/TVMaze Animation genre (not MAL). Anime tab stays for AniList/MAL."
                : "Search titles, or sync your MAL account on GitHub.",
          );
          setSearchError(null);
          setSearching(false);
          return;
        }

        setSearching(true);
        setSearchError(null);
        try {
          const data = await searchMedia(searchKind, q, {
            bookField: searchKind === "book" ? bookField : undefined,
          });
          if (cancelled) return;
          setResults(data.results ?? []);
          setSearchMessage(data.message ?? null);
          if (!data.results?.length && data.source === "error") {
            setSearchError(data.message ?? "Search failed");
          }
        } catch {
          if (cancelled) return;
          setResults([]);
          setSearchError("Could not reach the search service.");
          setSearchMessage(null);
        } finally {
          if (!cancelled) setSearching(false);
        }
      })();
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchKind, bookField, view]);

  const filtered = useMemo(() => {
    const q = vaultQuery.trim().toLowerCase();
    const list = library.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (tagFilter !== "all" && !(item.tags ?? []).includes(tagFilter)) {
        return false;
      }
      if (q) {
        const hay = [
          item.title,
          item.subtitle,
          item.year,
          item.account,
          item.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortLibrary(list, sortKey);
  }, [library, kindFilter, statusFilter, tagFilter, sortKey, vaultQuery]);

  // Reset to first page when filters / page size change.
  useEffect(() => {
    setPage(1);
  }, [kindFilter, statusFilter, tagFilter, sortKey, vaultQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  /** Header chips: completed + watching only (not plan/dropped/on-hold). */
  const counts = useMemo(() => countActiveByKind(library), [library]);

  function requireEdit(): boolean {
    if (canEdit) return true;
    setSearchError("Log in to make changes on this device.");
    return false;
  }

  function addToLibrary(result: SearchResult) {
    if (!requireEdit()) return;
    startTransition(() => {
      setLibrary((prev) => upsertItem(prev, result, "plan"));
    });
  }

  function addManualItem(item: LibraryItem) {
    if (!requireEdit()) return;
    startTransition(() => {
      setLibrary((prev) => [item, ...prev]);
    });
  }

  function itemKey(item: Pick<LibraryItem, "kind" | "id">) {
    return `${item.kind}:${item.id}`;
  }

  function addWaitingRelease() {
    if (!requireEdit()) return;
    const title = waitingTitle.trim();
    if (!title) {
      setSyncNote("Enter a title for Очікую виходу.");
      return;
    }
    const item = createManualItem({
      title,
      kind: "anime",
      status: "waiting_release",
      notes: waitingNotes,
      subtitle: "Очікую виходу",
    });
    startTransition(() => {
      setLibrary((prev) => [item, ...prev]);
    });
    setWaitingTitle("");
    setWaitingNotes("");
    setSyncNote(`Added “${title}” to Очікую виходу.`);
  }

  function beginEdit(item: LibraryItem) {
    const key = itemKey(item);
    if (editingKey === key) {
      saveNotes(item);
      setEditingKey(null);
      return;
    }
    setNoteDrafts((prev) => ({ ...prev, [key]: item.notes ?? "" }));
    setEditingKey(key);
  }

  function saveNotes(item: LibraryItem) {
    const key = itemKey(item);
    const draft = noteDrafts[key] ?? item.notes ?? "";
    setLibrary((prev) => updateNotes(prev, item.id, item.kind, draft));
  }

  function isTracked(result: SearchResult) {
    return library.some((i) => i.id === result.id && i.kind === result.kind);
  }

  function downloadLocalExportCopy() {
    const blob = new Blob([exportLibraryJson(library)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `framevault-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportVaultToGithub(tokenOverride?: string) {
    if (!requireEdit()) return;
    if (!library.length) return;

    downloadLocalExportCopy();

    const token = resolveWriteToken(tokenOverride);
    if (!token) {
      if (hasEncryptedPushCredential(authConfig)) {
        setExportUnlockError(null);
        setExportUnlockPassword("");
        setExportUnlockOpen(true);
        setGithubNote(
          "Enter your vault password once to unlock GitHub Export for this browser tab.",
        );
        return;
      }
      setGithubNote(
        "Downloaded a local JSON copy. To save to GitHub: add Actions secret BACKUP_PUSH_TOKEN (Contents: Write on this repo), re-run Sync accounts & GitHub Pages, then log in again and Export.",
      );
      return;
    }

    setGithubBusy(true);
    setGithubNote(null);
    try {
      const result = await pushLibraryToGithub(library, {
        force: true,
        token,
      });
      setGithubNote(
        result.pushed
          ? result.message
          : `${result.message} (local JSON file still downloaded.)`,
      );
    } catch (error) {
      setGithubNote(
        error instanceof Error
          ? `${error.message} — local JSON file still downloaded.`
          : "GitHub export failed — local JSON file still downloaded.",
      );
    } finally {
      setGithubBusy(false);
    }
  }

  async function confirmExportUnlock(e: FormEvent) {
    e.preventDefault();
    if (!authConfig || !session) return;
    setExportUnlockError(null);
    const unlocked = await unlockPushCredential(
      authConfig,
      session.username,
      exportUnlockPassword,
    );
    if (!unlocked) {
      setExportUnlockError("Wrong password, or Export credentials missing.");
      return;
    }
    saveSessionPushToken(unlocked);
    setExportUnlockOpen(false);
    setExportUnlockPassword("");
    await exportVaultToGithub(unlocked);
  }

  function downloadSelectedDaily() {
    const backup = dailyBackups.find((b) => b.date === selectedBackupDate);
    if (backup) downloadDailyBackup(backup);
  }

  async function onImportFile(file: File) {
    if (!requireEdit()) return;
    try {
      const text = await file.text();
      const imported = importLibraryJson(text);
      setLibrary(imported);
    } catch {
      setSearchError("Could not import that library file.");
    }
  }

  async function reloadSynced() {
    setReloading(true);
    setSyncNote(null);
    try {
      const before = library.length;
      const synced = await fetchSyncedLibrary();
      if (!synced) {
        setSyncNote("Could not load library.json from GitHub Pages.");
        setSearchError("No synced library.json found yet.");
        return;
      }
      const merged = mergeLibraries(synced.items, library);
      setLibrary(merged);
      setSyncMeta({
        syncedAt: synced.syncedAt,
        malUsername: synced.accounts?.malUsername,
        count: synced.count,
      });
      setSearchError(null);
      const when = synced.syncedAt
        ? new Date(synced.syncedAt).toLocaleString()
        : "unknown time";
      const delta = merged.length - before;
      const deltaText =
        delta > 0 ? ` · +${delta} new in vault` : delta < 0 ? ` · ${delta}` : "";
      setSyncNote(
        `Reloaded ${synced.count} synced titles (GitHub sync ${when})${deltaText}. Reload only loads the last Actions sync — it does not pull MAL live.`,
      );
    } catch {
      setSyncNote("Reload failed — check your connection and try again.");
    } finally {
      setReloading(false);
    }
  }

  const syncLabel = syncMeta.malUsername
    ? `MAL @${syncMeta.malUsername}`
    : "No MAL username set yet";

  const stats = [
    {
      label: "Active",
      value: counts.all,
      href: "/vault/",
      kind: "all" as const,
    },
    {
      label: "Films",
      value: counts.film,
      href: "/vault/?kind=film",
      kind: "film" as const,
    },
    {
      label: "Series",
      value: counts.series,
      href: "/vault/?kind=series",
      kind: "series" as const,
    },
    {
      label: "Anime",
      value: counts.anime,
      href: "/vault/?kind=anime",
      kind: "anime" as const,
    },
    {
      label: "Manga",
      value: counts.manga,
      href: "/vault/?kind=manga",
      kind: "manga" as const,
    },
    {
      label: "Books",
      value: counts.book,
      href: "/vault/?kind=book",
      kind: "book" as const,
    },
    {
      label: "Games",
      value: counts.game,
      href: "/vault/?kind=game",
      kind: "game" as const,
    },
    {
      label: "Анімація",
      value: counts.animation,
      href: "/vault/?kind=animation",
      kind: "animation" as const,
    },
  ];

  return (
    <div className="relative min-h-full">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="ambient ambient-a" />
        <div className="ambient ambient-b" />
        <div className="film-grain" />
      </div>

      <header className="relative border-b border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10">
          <div className="flex flex-col items-center gap-5 animate-rise">
            <h1 className="videoteka-mark">Моя колекція</h1>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <nav className="site-nav" aria-label="Primary">
                <Link
                  href="/"
                  className={`site-nav-link ${view === "add" ? "site-nav-link-active" : ""}`}
                >
                  <Plus className="size-3.5" />
                  Add
                </Link>
                <Link
                  href="/vault/"
                  className={`site-nav-link ${view === "vault" ? "site-nav-link-active" : ""}`}
                >
                  <Library className="size-3.5" />
                  Vault
                  {hydrated ? ` · ${library.length}` : ""}
                </Link>
              </nav>
              {authReady && (
                <LoginControls
                  config={authConfig}
                  session={session}
                  onLogin={async (next, password) => {
                    saveSession(next);
                    setSession(next);
                    setSearchError(null);
                    if (authConfig && hasEncryptedPushCredential(authConfig)) {
                      const pushToken = await unlockPushCredential(
                        authConfig,
                        next.username,
                        password,
                      );
                      if (pushToken) {
                        saveSessionPushToken(pushToken);
                        setGithubNote(
                          "Logged in — Export will save this vault to GitHub.",
                        );
                      } else {
                        setGithubNote(
                          "Logged in. Export GitHub unlock failed — re-check BACKUP_PUSH_TOKEN secret / re-run Actions.",
                        );
                      }
                    }
                  }}
                  onLogout={() => {
                    clearSession();
                    setSession(null);
                    setEditingKey(null);
                    setGithubNote(null);
                  }}
                />
              )}
            </div>
            <p className="text-center text-sm text-[var(--ink-faint)]">
              Synced account: {syncLabel}
              {syncMeta.syncedAt
                ? ` · last sync ${new Date(syncMeta.syncedAt).toLocaleString()}`
                : ""}
              {` · vault ${hydrated ? library.length : "—"} titles`}
              {dailyBackups[0]
                ? ` · latest daily copy ${dailyBackups[0].date}`
                : ""}
              {authReady && !canEdit
                ? " · view only — log in to edit"
                : authReady && canEdit
                  ? " · editing unlocked"
                  : ""}
            </p>
            {coverNote && (
              <p className="text-center text-sm text-[var(--lamp)]">{coverNote}</p>
            )}
            {syncNote && (
              <p className="max-w-2xl text-center text-sm text-[var(--lamp)]" role="status">
                {syncNote}
              </p>
            )}
            {githubNote && (
              <p className="max-w-2xl text-center text-sm text-[var(--lamp)]" role="status">
                {githubNote}
              </p>
            )}
            {view === "vault" && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void reloadSynced()}
                  disabled={reloading}
                  className="border-[var(--line)] bg-[var(--surface)]"
                >
                  <RefreshCw
                    className={`size-4 ${reloading ? "animate-spin" : ""}`}
                  />
                  {reloading ? "Reloading…" : "Reload sync"}
                </Button>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={selectedBackupDate || undefined}
                    onValueChange={setSelectedBackupDate}
                    disabled={!dailyBackups.length}
                  >
                    <SelectTrigger
                      size="sm"
                      className="min-w-[8.5rem] border-[var(--line)] bg-[var(--surface)]"
                    >
                      <CalendarDays className="size-3.5 opacity-70" />
                      <SelectValue placeholder="Daily copy" />
                    </SelectTrigger>
                    <SelectContent>
                      {dailyBackups.map((b) => (
                        <SelectItem key={b.date} value={b.date}>
                          {b.date} · {b.count}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadSelectedDaily}
                    disabled={!selectedBackupDate}
                    className="border-[var(--line)] bg-[var(--surface)]"
                  >
                    <Download className="size-4" />
                    Daily copy
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void exportVaultToGithub()}
                  disabled={!canEdit || githubBusy || !library.length}
                  className="border-[var(--line)] bg-[var(--surface)]"
                  title="Download JSON and commit this vault to GitHub (library.json + dated backup)"
                >
                  <Upload className="size-4" />
                  {githubBusy ? "Exporting…" : "Export to GitHub"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={!canEdit}
                  className="border-[var(--line)] bg-[var(--surface)]"
                >
                  <Upload className="size-4" />
                  Import
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onImportFile(file);
                    e.target.value = "";
                  }}
                />
              </div>
            )}
            {view === "vault" && canEdit && !loadSessionPushToken() && (
              <p className="mx-auto max-w-xl text-center text-xs text-[var(--ink-faint)]">
                {hasEncryptedPushCredential(authConfig)
                  ? "Tip: log in on this tab (or unlock when Export asks) so Export can write to GitHub without pasting a PAT."
                  : "One-time setup: add Actions secret BACKUP_PUSH_TOKEN (fine-grained PAT, Contents: Write on this repo), re-run the workflow, then log in and Export."}
              </p>
            )}
          </div>

            <Dialog open={exportUnlockOpen} onOpenChange={setExportUnlockOpen}>
              <DialogContent className="border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] sm:max-w-sm">
                <DialogHeader>
                  <DialogTitle className="font-heading text-xl">
                    Unlock GitHub Export
                  </DialogTitle>
                  <DialogDescription className="text-[var(--ink-muted)]">
                    Enter your vault password to decrypt Export credentials for
                    this browser tab (same password as login). A local JSON copy
                    was already downloaded.
                  </DialogDescription>
                </DialogHeader>
                <form
                  className="space-y-3"
                  onSubmit={(e) => void confirmExportUnlock(e)}
                >
                  <label className="grid gap-1.5 text-sm">
                    <span className="text-[var(--ink-muted)]">Password</span>
                    <Input
                      type="password"
                      value={exportUnlockPassword}
                      onChange={(e) => setExportUnlockPassword(e.target.value)}
                      autoComplete="current-password"
                      className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
                      required
                    />
                  </label>
                  {exportUnlockError && (
                    <p className="text-sm text-red-300" role="alert">
                      {exportUnlockError}
                    </p>
                  )}
                  <DialogFooter>
                    <Button
                      type="submit"
                      disabled={githubBusy}
                      className="bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
                    >
                      {githubBusy ? "Exporting…" : "Unlock & export"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

          <div className="space-y-2 animate-rise delay-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {stats.map((stat) => {
                const active =
                  view === "vault" &&
                  ((stat.kind === "all" && kindFilter === "all") ||
                    kindFilter === stat.kind);
                return (
                  <Link
                    key={stat.label}
                    href={stat.href}
                    className={`stat-chip ${active ? "stat-chip-active" : ""}`}
                  >
                    <span className="text-xs uppercase tracking-[0.14em] text-[var(--ink-faint)]">
                      {stat.label}
                    </span>
                    <span className="font-heading text-2xl text-[var(--ink)]">
                      {hydrated ? stat.value : "—"}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="text-xs text-[var(--ink-faint)]">
              Chip counts = completed + watching/reading
              {hydrated ? ` · vault holds ${library.length} titles total` : ""}
            </p>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {view === "add" ? (
          <section
            className="mx-auto max-w-2xl space-y-5 animate-rise delay-2"
            aria-labelledby="search-heading"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="search-heading"
                  className="font-heading text-xl text-[var(--ink)]"
                >
                  Add to your collection
                </h2>
                <p className="text-sm text-[var(--ink-muted)]">
                  Search catalogs, or{" "}
                  <span className="text-[var(--ink)]">Add manually</span>. Open{" "}
                  <Link href="/vault/" className="text-[var(--lamp)] hover:underline">
                    Vault
                  </Link>{" "}
                  to sort, rate, and tag what you already track.
                </p>
              </div>
              <ManualAddDialog onAdd={addManualItem} disabled={!canEdit} />
            </div>

            <Tabs
              value={searchKind}
              onValueChange={(v) => {
                setSearchKind(v as MediaKind);
                setQuery("");
              }}
            >
              <TabsList className="bg-[var(--surface)] border border-[var(--line)] flex-wrap h-auto">
                <TabsTrigger value="film">Films</TabsTrigger>
                <TabsTrigger value="series">TV series</TabsTrigger>
                <TabsTrigger value="anime">Anime</TabsTrigger>
                <TabsTrigger value="animation">Анімація</TabsTrigger>
                <TabsTrigger value="manga">Manga</TabsTrigger>
                <TabsTrigger value="book">Books</TabsTrigger>
                <TabsTrigger value="game">Games</TabsTrigger>
              </TabsList>
            </Tabs>

            {searchKind === "book" && (
              <Tabs
                value={bookField}
                onValueChange={(v) => setBookField(v as BookSearchField)}
              >
                <TabsList className="bg-[var(--surface)] border border-[var(--line)]">
                  <TabsTrigger value="any">Title & author</TabsTrigger>
                  <TabsTrigger value="title">Title</TabsTrigger>
                  <TabsTrigger value="author">Author</TabsTrigger>
                </TabsList>
              </Tabs>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ink-faint)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  searchKind === "film"
                    ? "Search films (e.g. Inception)"
                    : searchKind === "series"
                      ? "Search TV series (e.g. Breaking Bad)"
                      : searchKind === "anime"
                        ? "Search anime (e.g. Frieren)"
                        : searchKind === "manga"
                          ? "Search manga (e.g. Berserk)"
                          : searchKind === "game"
                            ? "Search games (e.g. Hades)"
                            : searchKind === "animation"
                              ? "Search animation (e.g. Arcane)"
                              : bookField === "author"
                                ? "Search by author (e.g. Забужко)"
                                : bookField === "title"
                                  ? "Search by title (e.g. Інтернат)"
                                  : "Search books by title or author…"
                }
                className="h-11 border-[var(--line)] bg-[var(--surface)] pl-10"
                aria-label={
                  searchKind === "book"
                    ? "Search books"
                    : searchKind === "game"
                      ? "Search games"
                      : searchKind === "animation"
                        ? "Search animation"
                        : "Search titles"
                }
              />
            </div>

            {searching && (
              <p className="text-sm text-[var(--ink-muted)]">Searching…</p>
            )}
            {searchMessage && !searchError && (
              <p className="text-sm text-[var(--ink-muted)]">{searchMessage}</p>
            )}
            {searchError && (
              <p className="text-sm text-red-300" role="alert">
                {searchError}
              </p>
            )}

            <ul className="space-y-2">
              {results.map((result) => {
                const tracked = isTracked(result);
                return (
                  <li key={`${result.kind}-${result.id}`} className="media-row">
                    <MediaPoster
                      title={result.title}
                      image={result.image}
                      kind={result.kind}
                      className="h-16 w-11 shrink-0 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium text-[var(--ink)]">
                          {result.title}
                        </p>
                        <Badge
                          variant="secondary"
                          className="bg-[var(--surface-raised)] text-[var(--ink-muted)]"
                        >
                          {KIND_LABELS[result.kind]}
                        </Badge>
                      </div>
                      <p className="truncate text-sm text-[var(--ink-muted)]">
                        {[
                          result.year,
                          result.subtitle,
                          result.score != null ? `${result.score}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={tracked || isPending || !canEdit}
                      onClick={() => addToLibrary(result)}
                      className="shrink-0 bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
                    >
                      {tracked ? (
                        "Added"
                      ) : (
                        <>
                          <Plus className="size-4" />
                          Track
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>

            {!searching && query.trim() && !results.length && !searchError && (
              <p className="text-sm text-[var(--ink-muted)]">No matches found.</p>
            )}
          </section>
        ) : (
          <section className="space-y-5 animate-rise delay-3" aria-labelledby="library-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="library-heading"
                  className="font-heading text-xl text-[var(--ink)]"
                >
                  Lifetime vault
                </h2>
                <p className="text-sm text-[var(--ink-muted)]">
                  Search by name within a category. Header counts are
                  completed + watching/reading (games: пройшов / платина).
                  Media tags: only me · з Коханою. Books: паперова ·
                  електронна · аудіо. Games: console + store tags. Анімація
                  is Western/other animation (OMDb/TVMaze), separate from Anime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] p-0.5"
                  role="group"
                  aria-label="Vault layout"
                >
                  <Button
                    type="button"
                    size="sm"
                    variant={vaultLayout === "list" ? "secondary" : "ghost"}
                    className="h-8 px-2"
                    aria-pressed={vaultLayout === "list"}
                    onClick={() => setVaultLayout("list")}
                  >
                    <List className="size-4" />
                    <span className="sr-only sm:not-sr-only sm:ml-1">List</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={vaultLayout === "tiles" ? "secondary" : "ghost"}
                    className="h-8 px-2"
                    aria-pressed={vaultLayout === "tiles"}
                    onClick={() => setVaultLayout("tiles")}
                  >
                    <LayoutGrid className="size-4" />
                    <span className="sr-only sm:not-sr-only sm:ml-1">
                      Tiles
                    </span>
                  </Button>
                </div>
                <StatisticsDialog library={library} />
                <ArrowUpDown className="size-4 text-[var(--ink-faint)]" />
                <Select
                  value={sortKey}
                  onValueChange={(v) => setSortKey(v as SortKey)}
                >
                  <SelectTrigger
                    size="sm"
                    className="min-w-[10.5rem] border-[var(--line)] bg-[var(--surface)]"
                  >
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="relative max-w-xl">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ink-faint)]" />
              <Input
                value={vaultQuery}
                onChange={(e) => setVaultQuery(e.target.value)}
                placeholder={
                  kindFilter === "all"
                    ? "Search vault by title…"
                    : `Search ${KIND_LABELS[kindFilter].toLowerCase()} by title…`
                }
                className="h-11 border-[var(--line)] bg-[var(--surface)] pl-10"
                aria-label="Search added titles by name"
              />
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
              <Tabs
                value={kindFilter}
                onValueChange={(v) => {
                  const next = v as KindFilter;
                  setKindFilter(next);
                  setTagFilter("all");
                  setStatusFilter("all");
                }}
              >
                <TabsList className="bg-[var(--surface)] border border-[var(--line)] flex-wrap h-auto">
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="film">Films</TabsTrigger>
                  <TabsTrigger value="series">Series</TabsTrigger>
                  <TabsTrigger value="anime">Anime</TabsTrigger>
                  <TabsTrigger value="animation">Анімація</TabsTrigger>
                  <TabsTrigger value="manga">Manga</TabsTrigger>
                  <TabsTrigger value="book">Books</TabsTrigger>
                  <TabsTrigger value="game">Games</TabsTrigger>
                </TabsList>
              </Tabs>
              <Tabs
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as StatusFilter)}
              >
                <TabsList className="bg-[var(--surface)] border border-[var(--line)] flex-wrap h-auto">
                  <TabsTrigger value="all">Any status</TabsTrigger>
                  {kindFilter === "game" ? (
                    <>
                      <TabsTrigger value="plan">
                        {GAME_STATUS_LABELS.plan}
                      </TabsTrigger>
                      <TabsTrigger value="completed">
                        {GAME_STATUS_LABELS.completed}
                      </TabsTrigger>
                      <TabsTrigger value="platinum">
                        {GAME_STATUS_LABELS.platinum}
                      </TabsTrigger>
                      <TabsTrigger value="dropped">
                        {GAME_STATUS_LABELS.dropped}
                      </TabsTrigger>
                    </>
                  ) : (
                    <>
                      <TabsTrigger value="watching">Watching</TabsTrigger>
                      <TabsTrigger value="completed">Done</TabsTrigger>
                      <TabsTrigger value="plan">Plan</TabsTrigger>
                      <TabsTrigger value="plan_together">
                        Plan з Коханою
                      </TabsTrigger>
                      <TabsTrigger value="waiting_release">
                        Очікую виходу
                      </TabsTrigger>
                    </>
                  )}
                </TabsList>
              </Tabs>
              <Tabs
                value={tagFilter}
                onValueChange={(v) => setTagFilter(v as TagFilter)}
              >
                <TabsList className="bg-[var(--surface)] border border-[var(--line)] flex-wrap h-auto">
                  <TabsTrigger value="all">Any tag</TabsTrigger>
                  {kindFilter === "book" ? (
                    <>
                      <TabsTrigger value="paper">
                        {BOOK_TAG_LABELS.paper}
                      </TabsTrigger>
                      <TabsTrigger value="ebook">
                        {BOOK_TAG_LABELS.ebook}
                      </TabsTrigger>
                      <TabsTrigger value="audio">
                        {BOOK_TAG_LABELS.audio}
                      </TabsTrigger>
                    </>
                  ) : kindFilter === "game" ? (
                    <>
                      {ALL_GAME_CONSOLE_TAGS.map((tag) => (
                        <TabsTrigger key={tag} value={tag}>
                          {GAME_CONSOLE_LABELS[tag]}
                        </TabsTrigger>
                      ))}
                      {ALL_GAME_STORE_TAGS.map((tag) => (
                        <TabsTrigger key={tag} value={tag}>
                          {GAME_STORE_LABELS[tag]}
                        </TabsTrigger>
                      ))}
                    </>
                  ) : (
                    <>
                      <TabsTrigger value="only_me">
                        {MEDIA_TAG_LABELS.only_me}
                      </TabsTrigger>
                      <TabsTrigger value="with_liubov">
                        {MEDIA_TAG_LABELS.with_liubov}
                      </TabsTrigger>
                    </>
                  )}
                </TabsList>
              </Tabs>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--ink-faint)]">Show</span>
                <Tabs
                  value={String(pageSize)}
                  onValueChange={(v) =>
                    setPageSize(Number(v) as 10 | 50 | 100)
                  }
                >
                  <TabsList className="bg-[var(--surface)] border border-[var(--line)]">
                    <TabsTrigger value="10">10</TabsTrigger>
                    <TabsTrigger value="50">50</TabsTrigger>
                    <TabsTrigger value="100">100</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>

            {statusFilter === "waiting_release" && canEdit && (
              <div className="waiting-add flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <Input
                    value={waitingTitle}
                    onChange={(e) => setWaitingTitle(e.target.value)}
                    placeholder="Title name…"
                    className="h-10 border-[var(--line)] bg-[var(--bg)]"
                    aria-label="Waiting for release title"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addWaitingRelease();
                      }
                    }}
                  />
                  <textarea
                    value={waitingNotes}
                    onChange={(e) => setWaitingNotes(e.target.value)}
                    placeholder="Comment (optional)…"
                    className="item-notes"
                    rows={2}
                    aria-label="Waiting for release comment"
                  />
                </div>
                <Button
                  type="button"
                  onClick={addWaitingRelease}
                  className="shrink-0 bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
                >
                  <Plus className="size-4" />
                  Add
                </Button>
              </div>
            )}

            {!hydrated ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading library…</p>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <p className="font-heading text-lg text-[var(--ink)]">
                  {statusFilter === "waiting_release"
                    ? "Nothing waiting yet"
                    : "Nothing matches these filters"}
                </p>
                <p className="mt-1 max-w-sm text-sm text-[var(--ink-muted)]">
                  {statusFilter === "waiting_release" ? (
                    canEdit ? (
                      <>Type a title above and press Add.</>
                    ) : (
                      <>Log in to add titles you’re waiting for.</>
                    )
                  ) : (
                    <>
                      Try another name, kind, or tag — or{" "}
                      <Link
                        href="/"
                        className="text-[var(--lamp)] hover:underline"
                      >
                        add a title
                      </Link>
                      .
                    </>
                  )}
                </p>
              </div>
            ) : (
              <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--ink-muted)]">
                <p>
                  Showing {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filtered.length)} of{" "}
                  {filtered.length}
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="border-[var(--line)] bg-[var(--surface)]"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="size-4" />
                      Prev
                    </Button>
                    <span className="min-w-[4.5rem] text-center text-xs text-[var(--ink-faint)]">
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="border-[var(--line)] bg-[var(--surface)]"
                      aria-label="Next page"
                    >
                      Next
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
              {vaultLayout === "tiles" ? (
                <VaultTiles items={paged} />
              ) : (
              <ul className="space-y-2">
                {paged.map((item) => (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className={`media-row library-row ${
                      isPlatinumLook(item.status)
                        ? "row-platinum"
                        : isCompletedLook(item.status)
                          ? "row-completed"
                          : ""
                    }`}
                  >
                    <div className="poster-frame">
                      <MediaPoster
                        title={item.title}
                        image={item.image}
                        kind={item.kind}
                        className="h-full w-full rounded-md"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2 pl-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium text-[var(--ink)]">
                          {item.title}
                        </p>
                        <Badge
                          variant="secondary"
                          className="bg-[var(--surface-raised)] text-[var(--ink-muted)]"
                        >
                          {KIND_LABELS[item.kind]}
                        </Badge>
                        {item.source && (
                          <Badge
                            variant="outline"
                            className="border-[var(--line)] text-[var(--ink-faint)]"
                          >
                            {item.source}
                            {item.account ? ` · ${item.account}` : ""}
                          </Badge>
                        )}
                        {item.score != null && (
                          <span className="text-xs text-[var(--ink-faint)]">
                            catalog {item.score}
                          </span>
                        )}
                        {item.removedFromSource && (
                          <Badge
                            variant="outline"
                            className="border-[var(--lamp)]/40 text-[var(--lamp)]"
                          >
                            Kept after source delete
                          </Badge>
                        )}
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[var(--lamp)] hover:text-[var(--lamp-hot)]"
                          >
                            Source
                            <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {canEdit ? (
                          <>
                            <StatusSelect
                              kind={item.kind}
                              value={item.status}
                              onChange={(status) =>
                                setLibrary((prev) =>
                                  updateStatus(
                                    prev,
                                    item.id,
                                    item.kind,
                                    status,
                                  ),
                                )
                              }
                            />
                            <RatingSelect
                              value={item.rating}
                              onChange={(rating) =>
                                setLibrary((prev) =>
                                  updateRating(
                                    prev,
                                    item.id,
                                    item.kind,
                                    rating,
                                  ),
                                )
                              }
                            />
                          </>
                        ) : (
                          <span className="text-xs text-[var(--ink-faint)]">
                            {statusLabel(item.kind, item.status)}
                            {item.rating != null
                              ? ` · my ${item.rating}/10`
                              : ""}
                          </span>
                        )}
                        {canEdit && (
                          <span className="text-xs text-[var(--ink-faint)]">
                            {statusLabel(item.kind, item.status)}
                            {item.rating != null
                              ? ` · my ${item.rating}/10`
                              : ""}
                          </span>
                        )}
                      </div>
                      <TagToggles
                        tags={item.tags}
                        kind={item.kind}
                        onToggle={(tag) => {
                          if (!requireEdit()) return;
                          setLibrary((prev) =>
                            toggleTag(prev, item.id, item.kind, tag),
                          );
                        }}
                        onConsoleChange={(console) => {
                          if (!requireEdit()) return;
                          setLibrary((prev) =>
                            setConsoleTag(prev, item.id, item.kind, console),
                          );
                        }}
                      />
                      {supportsProgress(item.kind) &&
                        item.status !== "waiting_release" && (
                        <ProgressControl
                          item={item}
                          editing={editingKey === itemKey(item)}
                          canEdit={canEdit}
                          onChange={(patch) =>
                            setLibrary((prev) =>
                              updateProgress(prev, item.id, item.kind, patch),
                            )
                          }
                          onSaved={() => {
                            saveNotes(item);
                            setEditingKey(null);
                          }}
                          onComplete={() => {
                            if (!requireEdit()) return;
                            saveNotes(item);
                            setLibrary((prev) =>
                              updateStatus(
                                prev,
                                item.id,
                                item.kind,
                                "completed",
                              ),
                            );
                            setEditingKey(null);
                          }}
                        />
                      )}
                      {editingKey === itemKey(item) ? (
                        <div className="space-y-1.5">
                          <label
                            className="text-xs text-[var(--ink-faint)]"
                            htmlFor={`notes-${itemKey(item)}`}
                          >
                            Comment
                          </label>
                          <textarea
                            id={`notes-${itemKey(item)}`}
                            className="item-notes"
                            rows={3}
                            value={
                              noteDrafts[itemKey(item)] ?? item.notes ?? ""
                            }
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [itemKey(item)]: e.target.value,
                              }))
                            }
                            placeholder="Write a note about this title…"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 bg-[var(--lamp)] px-3 text-xs text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
                              onClick={() => {
                                saveNotes(item);
                                setEditingKey(null);
                              }}
                            >
                              Save comment
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p
                          className={`item-notes-view ${item.notes ? "" : "text-[var(--ink-faint)]"}`}
                        >
                          {item.notes ||
                            (canEdit
                              ? "No comment yet — use Edit to add one."
                              : "No comment yet.")}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-1">
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${item.title} from vault`}
                          onClick={() => {
                            const ok = window.confirm(
                              `Remove “${item.title}” from your lifetime vault? This does not affect MyAnimeList or IMDb.`,
                            );
                            if (ok) {
                              setLibrary((prev) =>
                                removeItem(prev, item.id, item.kind),
                              );
                            }
                          }}
                          className="text-[var(--ink-faint)] hover:text-red-300"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)]"
                          onClick={() => beginEdit(item)}
                          aria-label={
                            editingKey === itemKey(item)
                              ? `Close editor for ${item.title}`
                              : `Edit ${item.title}`
                          }
                        >
                          {editingKey === itemKey(item) ? (
                            <>
                              <X className="size-3.5" />
                              Close
                            </>
                          ) : (
                            <>
                              <Pencil className="size-3.5" />
                              Edit
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              )}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="border-[var(--line)] bg-[var(--surface)]"
                  >
                    <ChevronLeft className="size-4" />
                    Prev
                  </Button>
                  <span className="min-w-[4.5rem] text-center text-xs text-[var(--ink-faint)]">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="border-[var(--line)] bg-[var(--surface)]"
                  >
                    Next
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
              </>
            )}
          </section>
        )}
      </main>

      <footer className="relative border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-sm text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Моя колекція · Actions daily backup · GitHub Pages</p>
          <p>
            MAL + IMDb · books ·{" "}
            <a
              href="https://rawg.io"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--lamp)] hover:underline"
            >
              game data by RAWG
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
