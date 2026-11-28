"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  CalendarDays,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  downloadDailyBackup,
  ensureDailyBackup,
  loadDailyBackups,
  type DailyBackup,
} from "@/lib/daily-backup";
import { ManualAddDialog } from "@/components/manual-add-dialog";
import { ProgressControl } from "@/components/progress-control";
import {
  exportLibraryJson,
  importLibraryJson,
  loadLibrary,
  removeItem,
  saveLibrary,
  updateProgress,
  updateRating,
  updateStatus,
  upsertItem,
} from "@/lib/library";
import { searchMedia } from "@/lib/search-client";
import { fetchSyncedLibrary, mergeLibraries } from "@/lib/synced";
import {
  KIND_LABELS,
  STATUS_LABELS,
  type LibraryItem,
  type MediaKind,
  type SearchResult,
  type WatchStatus,
} from "@/lib/types";

type KindFilter = "all" | MediaKind;
type StatusFilter = "all" | WatchStatus;

export function TrackerApp() {
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [syncMeta, setSyncMeta] = useState<{
    syncedAt?: string;
    malUsername?: string | null;
    count?: number;
  }>({});
  const [query, setQuery] = useState("");
  const [searchKind, setSearchKind] = useState<MediaKind>("film");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isPending, startTransition] = useTransition();
  const [reloading, setReloading] = useState(false);
  const [selectedBackupDate, setSelectedBackupDate] = useState<string>("");
  const [backupTick, setBackupTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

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
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveLibrary(library);
    // Refresh today's daily copy whenever the library changes (imports + adds)
    ensureDailyBackup(library);
    queueMicrotask(() => {
      const backups = loadDailyBackups();
      setBackupTick((n) => n + 1);
      if (backups[0]?.date) setSelectedBackupDate(backups[0].date);
    });
  }, [library, hydrated]);

  useEffect(() => {
    let cancelled = false;
    const q = query.trim();
    const delay =
      (searchKind === "film" || searchKind === "series") && !q ? 0 : q ? 320 : 0;

    const timer = setTimeout(() => {
      void (async () => {
        if (!q && searchKind !== "film" && searchKind !== "series") {
          if (cancelled) return;
          setResults([]);
          setSearchMessage(`Search titles, or sync your MAL account on GitHub.`);
          setSearchError(null);
          setSearching(false);
          return;
        }

        setSearching(true);
        setSearchError(null);
        try {
          const data = await searchMedia(searchKind, q);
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
  }, [query, searchKind]);

  const filtered = useMemo(() => {
    return library.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      return true;
    });
  }, [library, kindFilter, statusFilter]);

  const counts = useMemo(() => {
    return {
      all: library.length,
      film: library.filter((i) => i.kind === "film").length,
      series: library.filter((i) => i.kind === "series").length,
      anime: library.filter((i) => i.kind === "anime").length,
      manga: library.filter((i) => i.kind === "manga").length,
    };
  }, [library]);

  function addToLibrary(result: SearchResult) {
    startTransition(() => {
      setLibrary((prev) => upsertItem(prev, result, "plan"));
    });
  }

  function addManualItem(item: LibraryItem) {
    startTransition(() => {
      setLibrary((prev) => [item, ...prev]);
    });
  }

  function isTracked(result: SearchResult) {
    return library.some((i) => i.id === result.id && i.kind === result.kind);
  }

  function downloadBackup() {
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

  function downloadSelectedDaily() {
    const backup = dailyBackups.find((b) => b.date === selectedBackupDate);
    if (backup) downloadDailyBackup(backup);
  }

  async function onImportFile(file: File) {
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
    try {
      const synced = await fetchSyncedLibrary();
      if (!synced) {
        setSearchError("No synced library.json found yet.");
        return;
      }
      setLibrary((prev) => mergeLibraries(synced.items, prev));
      setSyncMeta({
        syncedAt: synced.syncedAt,
        malUsername: synced.accounts?.malUsername,
        count: synced.count,
      });
      setSearchError(null);
    } finally {
      setReloading(false);
    }
  }

  const syncLabel = syncMeta.malUsername
    ? `MAL @${syncMeta.malUsername}`
    : "No MAL username set yet";

  return (
    <div className="relative min-h-full">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="ambient ambient-a" />
        <div className="ambient ambient-b" />
        <div className="film-grain" />
      </div>

      <header className="relative border-b border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3">
              <p className="brand-mark animate-rise">Framevault</p>
              <h1 className="max-w-xl text-balance text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl animate-rise delay-1">
                Lifetime vault for every show you import.
              </h1>
              <p className="max-w-lg text-[var(--ink-muted)] animate-rise delay-2">
                Titles you sync or Track stay forever — even if you later delete
                them on MyAnimeList or IMDb. Completed stays completed. Daily
                copies are dated archives of that vault, not a rolling delete window.
              </p>
              <p className="text-sm text-[var(--ink-faint)] animate-rise delay-2">
                Synced account: {syncLabel}
                {syncMeta.syncedAt
                  ? ` · last sync ${new Date(syncMeta.syncedAt).toLocaleString()}`
                  : ""}
                {` · vault ${hydrated ? library.length : "—"} titles`}
                {dailyBackups[0]
                  ? ` · latest daily copy ${dailyBackups[0].date}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 animate-rise delay-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void reloadSynced()}
                disabled={reloading}
                className="border-[var(--line)] bg-[var(--surface)]"
              >
                <RefreshCw className={`size-4 ${reloading ? "animate-spin" : ""}`} />
                Reload sync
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
                onClick={downloadBackup}
                disabled={!library.length}
                className="border-[var(--line)] bg-[var(--surface)]"
              >
                <Download className="size-4" />
                Export
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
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
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 animate-rise delay-3">
            {[
              { label: "Tracked", value: counts.all },
              { label: "Films", value: counts.film },
              { label: "Series", value: counts.series },
              { label: "Anime", value: counts.anime },
              { label: "Manga", value: counts.manga },
            ].map((stat) => (
              <div key={stat.label} className="stat-chip">
                <span className="text-xs uppercase tracking-[0.14em] text-[var(--ink-faint)]">
                  {stat.label}
                </span>
                <span className="font-heading text-2xl text-[var(--ink)]">
                  {hydrated ? stat.value : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="relative mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="space-y-5 animate-rise delay-2" aria-labelledby="search-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 id="search-heading" className="font-heading text-xl text-[var(--ink)]">
                Add to your vault
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Search synced catalogs, or{" "}
                <span className="text-[var(--ink)]">Add manually</span> for
                anything not on your MAL/IMDb lists. TV series, anime, and manga
                get episode/chapter progress like 7/31.
              </p>
            </div>
            <ManualAddDialog onAdd={addManualItem} />
          </div>

          <Tabs
            value={searchKind}
            onValueChange={(v) => {
              setSearchKind(v as MediaKind);
              setQuery("");
            }}
          >
            <TabsList className="bg-[var(--surface)] border border-[var(--line)]">
              <TabsTrigger value="film">Films</TabsTrigger>
              <TabsTrigger value="series">TV series</TabsTrigger>
              <TabsTrigger value="anime">Anime</TabsTrigger>
              <TabsTrigger value="manga">Manga</TabsTrigger>
            </TabsList>
          </Tabs>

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
                      : "Search manga (e.g. Berserk)"
              }
              className="h-11 border-[var(--line)] bg-[var(--surface)] pl-10"
              aria-label="Search titles"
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
                    disabled={tracked || isPending}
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

        <section className="space-y-5 animate-rise delay-3" aria-labelledby="library-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 id="library-heading" className="font-heading text-xl text-[var(--ink)]">
                Your lifetime vault
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Append-only from sync + Track. Removing a title on MAL/IMDb does
                not remove it here. Trash only removes if you confirm.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={kindFilter}
              onValueChange={(v) => setKindFilter(v as KindFilter)}
            >
              <TabsList className="bg-[var(--surface)] border border-[var(--line)]">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="film">Films</TabsTrigger>
                <TabsTrigger value="series">Series</TabsTrigger>
                <TabsTrigger value="anime">Anime</TabsTrigger>
                <TabsTrigger value="manga">Manga</TabsTrigger>
              </TabsList>
            </Tabs>
            <Tabs
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as StatusFilter)}
            >
              <TabsList className="bg-[var(--surface)] border border-[var(--line)]">
                <TabsTrigger value="all">Any status</TabsTrigger>
                <TabsTrigger value="watching">Watching</TabsTrigger>
                <TabsTrigger value="completed">Done</TabsTrigger>
                <TabsTrigger value="plan">Plan</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {!hydrated ? (
            <p className="text-sm text-[var(--ink-muted)]">Loading library…</p>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p className="font-heading text-lg text-[var(--ink)]">
                Nothing on the shelf yet
              </p>
              <p className="mt-1 max-w-sm text-sm text-[var(--ink-muted)]">
                Sync your MAL/IMDb accounts or Track a title — everything you
                add stays in this vault for good.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {filtered.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="media-row library-row">
                  <MediaPoster
                    title={item.title}
                    image={item.image}
                    kind={item.kind}
                    className="h-[4.5rem] w-12 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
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
                      <StatusSelect
                        value={item.status}
                        onChange={(status) =>
                          setLibrary((prev) =>
                            updateStatus(prev, item.id, item.kind, status),
                          )
                        }
                      />
                      <RatingSelect
                        value={item.rating}
                        onChange={(rating) =>
                          setLibrary((prev) =>
                            updateRating(prev, item.id, item.kind, rating),
                          )
                        }
                      />
                      <span className="text-xs text-[var(--ink-faint)]">
                        {STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <ProgressControl
                      item={item}
                      onChange={(patch) =>
                        setLibrary((prev) =>
                          updateProgress(prev, item.id, item.kind, patch),
                        )
                      }
                    />
                  </div>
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
                    className="shrink-0 text-[var(--ink-faint)] hover:text-red-300"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="relative border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-sm text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Framevault · GitHub Actions sync · GitHub Pages host</p>
          <p>MAL account via API · IMDb via your CSV export</p>
        </div>
      </footer>
    </div>
  );
}
