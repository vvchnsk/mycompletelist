"use client";

import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  computeActivityStats,
  type VaultActivityStats,
} from "@/lib/vault-stats";
import type { LibraryItem } from "@/lib/types";

function formatCount(n: number): string {
  return n.toLocaleString();
}

function StatRow({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--line)] py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm text-[var(--ink)]">{label}</p>
        {hint ? (
          <p className="text-xs text-[var(--ink-faint)]">{hint}</p>
        ) : null}
      </div>
      <p className="font-heading text-2xl tabular-nums text-[var(--ink)]">
        {formatCount(value)}
      </p>
    </div>
  );
}

export function StatisticsDialog({
  library,
  open,
  onOpenChange,
}: {
  library: LibraryItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const stats: VaultActivityStats = computeActivityStats(library);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-[var(--line)] bg-[var(--surface)]"
        >
          <BarChart3 className="size-4" />
          Statistics
        </Button>
      </DialogTrigger>
      <DialogContent className="border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Activity statistics
          </DialogTitle>
          <DialogDescription className="text-[var(--ink-muted)]">
            Completed + watching/reading only. Plan, dropped, and on-hold are
            excluded.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2">
          <StatRow label="Movies" value={stats.films} hint="Completed + watching" />
          <StatRow
            label="Series titles"
            value={stats.seriesTitles}
            hint="Completed + watching"
          />
          <StatRow
            label="Series episodes watched"
            value={stats.seriesEpisodes}
          />
          <StatRow
            label="Anime titles"
            value={stats.animeTitles}
            hint="Completed + watching"
          />
          <StatRow
            label="Anime episodes watched"
            value={stats.animeEpisodes}
          />
          <StatRow
            label="Manga titles"
            value={stats.mangaTitles}
            hint="Completed + reading"
          />
          <StatRow
            label="Manga chapters read"
            value={stats.mangaChapters}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
