"use client";

import { useState } from "react";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  computeActivityStats,
  type StatsScope,
  type VaultActivityStats,
} from "@/lib/vault-stats";
import { MEDIA_TAG_LABELS, type LibraryItem } from "@/lib/types";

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

function StatsBlock({ stats }: { stats: VaultActivityStats }) {
  return (
    <div>
      <StatRow label="Movies" value={stats.films} />
      <StatRow label="Series titles" value={stats.seriesTitles} />
      <StatRow label="Series episodes watched" value={stats.seriesEpisodes} />
      <StatRow label="Anime titles" value={stats.animeTitles} />
      <StatRow label="Anime episodes watched" value={stats.animeEpisodes} />
      <StatRow label="Анімація titles" value={stats.animationTitles} />
      <StatRow
        label="Анімація episodes watched"
        value={stats.animationEpisodes}
      />
      <StatRow label="Manga titles" value={stats.mangaTitles} />
      <StatRow label="Manga chapters read" value={stats.mangaChapters} />
      <StatRow label="Books" value={stats.bookTitles} />
      <StatRow label="Book pages read" value={stats.bookPages} />
      <StatRow label="Games" value={stats.gameTitles} />
    </div>
  );
}

const SCOPES: { value: StatsScope; label: string }[] = [
  { value: "total", label: "Total" },
  { value: "only_me", label: MEDIA_TAG_LABELS.only_me },
  { value: "with_liubov", label: MEDIA_TAG_LABELS.with_liubov },
];

export function StatisticsDialog({
  library,
  open,
  onOpenChange,
}: {
  library: LibraryItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [scope, setScope] = useState<StatsScope>("total");
  const stats = computeActivityStats(library, scope);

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
            Completed + watching/reading only. Switch between total, only me,
            and з Коханою.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={scope}
          onValueChange={(v) => setScope(v as StatsScope)}
          className="mt-1"
        >
          <TabsList className="bg-[var(--surface-raised)] border border-[var(--line)]">
            {SCOPES.map((s) => (
              <TabsTrigger key={s.value} value={s.value}>
                {s.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <StatsBlock stats={stats} />
      </DialogContent>
    </Dialog>
  );
}
