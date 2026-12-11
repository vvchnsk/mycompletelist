"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MediaPoster } from "@/components/media-poster";
import { createManualItem } from "@/lib/library";
import { searchMedia } from "@/lib/search-client";
import {
  supportsProgress,
  type LibraryItem,
  type MediaKind,
  type SearchResult,
  type WatchStatus,
} from "@/lib/types";

export function ManualAddDialog({
  onAdd,
  disabled = false,
}: {
  onAdd: (item: LibraryItem) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<MediaKind>("series");
  const [total, setTotal] = useState("");
  const [current, setCurrent] = useState("0");
  const [status, setStatus] = useState<WatchStatus>("watching");
  const [matches, setMatches] = useState<SearchResult[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupNote, setLookupNote] = useState<string | null>(null);
  const [selected, setSelected] = useState<SearchResult | null>(null);

  function reset() {
    setTitle("");
    setKind("series");
    setTotal("");
    setCurrent("0");
    setStatus("watching");
    setMatches([]);
    setLookingUp(false);
    setLookupNote(null);
    setSelected(null);
  }

  useEffect(() => {
    if (!open) return;
    const q = title.trim();
    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        if (q.length < 2) {
          if (cancelled) return;
          setMatches([]);
          setLookingUp(false);
          setLookupNote(null);
          return;
        }

        setLookingUp(true);
        try {
          const data = await searchMedia(kind, q);
          if (cancelled) return;
          setMatches((data.results ?? []).slice(0, 5));
          setLookupNote(
            data.results?.length
              ? "Pick a match to auto-fill cover and details — or keep typing a custom title."
              : "No catalog match — you can still add this title without a cover.",
          );
        } catch {
          if (cancelled) return;
          setMatches([]);
          setLookupNote("Lookup failed — you can still add the title manually.");
        } finally {
          if (!cancelled) setLookingUp(false);
        }
      })();
    }, q.length < 2 ? 0 : 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title, kind, open]);

  function applyMatch(match: SearchResult) {
    setSelected(match);
    setTitle(match.title);
    setMatches([]);
    if (match.progressTotal) setTotal(String(match.progressTotal));
    setLookupNote("Cover and details filled from catalog match.");
  }

  function clearMatch() {
    setSelected(null);
    setLookupNote("Custom title — cover will be blank unless a catalog match is chosen.");
  }

  function submit() {
    const trimmed = title.trim();
    if (!trimmed) return;
    const item = createManualItem({
      title: trimmed,
      kind: selected?.kind ?? kind,
      id: selected?.id,
      image: selected?.image,
      year: selected?.year,
      url: selected?.url,
      score: selected?.score,
      subtitle: selected?.subtitle,
      progressTotal: total
        ? Number.parseInt(total, 10)
        : selected?.progressTotal,
      progressCurrent: current ? Number.parseInt(current, 10) : 0,
      status,
    });
    onAdd(item);
    reset();
    setOpen(false);
  }

  const unit =
    kind === "book" ? "pages" : kind === "manga" ? "chapters" : "episodes";
  const showProgress = supportsProgress(kind);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          disabled={disabled}
          className="bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
        >
          <Plus className="size-4" />
          Add manually
        </Button>
      </DialogTrigger>
      <DialogContent className="border-[var(--line)] bg-[var(--surface)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">
            Add to your collection
          </DialogTitle>
          <DialogDescription>
            Type a title and pick a catalog match to pull the cover
            automatically. Games use RAWG when the API key is set. If nothing
            matches, you can still save a custom title without a cover.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 py-1">
          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--ink-muted)]">Type</span>
            <Select
              value={kind}
              onValueChange={(v) => {
                setKind(v as MediaKind);
                setSelected(null);
              }}
            >
              <SelectTrigger className="w-full border-[var(--line)] bg-[var(--vault-ink,#071014)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="series">TV series</SelectItem>
                <SelectItem value="anime">Anime</SelectItem>
                <SelectItem value="manga">Manga</SelectItem>
                <SelectItem value="book">Book</SelectItem>
                <SelectItem value="game">Game</SelectItem>
                <SelectItem value="film">Film</SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--ink-muted)]">Title</span>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (selected && e.target.value !== selected.title) {
                  setSelected(null);
                }
              }}
              placeholder="e.g. Breaking Bad"
              className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
              autoFocus
            />
          </label>

          {lookingUp && (
            <p className="text-xs text-[var(--ink-faint)]">Looking up cover…</p>
          )}
          {lookupNote && !lookingUp && (
            <p className="text-xs text-[var(--ink-muted)]">{lookupNote}</p>
          )}

          {matches.length > 0 && (
            <ul className="max-h-48 space-y-1.5 overflow-y-auto">
              {matches.map((match) => (
                <li key={`${match.kind}-${match.id}`}>
                  <button
                    type="button"
                    onClick={() => applyMatch(match)}
                    className="flex w-full items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--vault-ink,#071014)] px-2 py-1.5 text-left transition-colors hover:border-[var(--lamp)]/40"
                  >
                    <MediaPoster
                      title={match.title}
                      image={match.image}
                      kind={match.kind}
                      className="h-12 w-8 shrink-0 rounded"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-[var(--ink)]">
                        {match.title}
                      </span>
                      <span className="block truncate text-xs text-[var(--ink-faint)]">
                        {[match.year, match.subtitle, match.progressTotal
                          ? `${match.progressTotal} ${match.kind === "manga" ? "ch" : "ep"}`
                          : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected && (
            <div className="flex items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--vault-ink,#071014)] p-2">
              <MediaPoster
                title={selected.title}
                image={selected.image}
                kind={selected.kind}
                className="h-16 w-11 shrink-0 rounded"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ink)]">
                  {selected.title}
                </p>
                <p className="text-xs text-[var(--ink-faint)]">
                  {selected.image
                    ? "Cover will be saved automatically"
                    : "Match found, but no cover image available"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearMatch}
                className="shrink-0 text-[var(--ink-faint)]"
              >
                Clear
              </Button>
            </div>
          )}

          {showProgress && (
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-sm">
                <span className="text-[var(--ink-muted)]">Watched</span>
                <Input
                  type="number"
                  min={0}
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
                />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="text-[var(--ink-muted)]">Total {unit}</span>
                <Input
                  type="number"
                  min={0}
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                  placeholder="e.g. 31"
                  className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
                />
              </label>
            </div>
          )}

          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--ink-muted)]">Status</span>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as WatchStatus)}
            >
              <SelectTrigger className="w-full border-[var(--line)] bg-[var(--vault-ink,#071014)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="watching">Watching</SelectItem>
                <SelectItem value="plan">Plan to watch</SelectItem>
                <SelectItem value="plan_together">
                  Plan to watch з Коханою
                </SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="on_hold">On hold</SelectItem>
                <SelectItem value="dropped">Dropped</SelectItem>
              </SelectContent>
            </Select>
          </label>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            className="border-[var(--line)]"
          >
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={!title.trim()}
            className="bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
          >
            Add to vault
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
