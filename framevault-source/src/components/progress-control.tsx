"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supportsProgress, type LibraryItem, type ProgressUnit } from "@/lib/types";

function unitLabel(unit?: ProgressUnit, kind?: LibraryItem["kind"]) {
  if (unit === "chapters" || kind === "manga") return "chapters";
  return "episodes";
}

export function ProgressControl({
  item,
  onChange,
}: {
  item: LibraryItem;
  onChange: (patch: {
    progressCurrent?: number;
    progressTotal?: number;
  }) => void;
}) {
  if (!supportsProgress(item.kind)) return null;

  const current = item.progressCurrent ?? 0;
  const total = item.progressTotal;
  const label = unitLabel(item.progressUnit, item.kind);
  const pct =
    total != null && total > 0
      ? Math.min(100, Math.round((current / total) * 100))
      : null;

  return (
    <div className="w-full max-w-xs space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Decrease ${label}`}
            className="border-[var(--line)] bg-[var(--surface)]"
            onClick={() =>
              onChange({ progressCurrent: Math.max(0, current - 1) })
            }
          >
            <Minus className="size-3.5" />
          </Button>
          <Input
            type="number"
            min={0}
            max={total ?? undefined}
            value={current}
            onChange={(e) =>
              onChange({
                progressCurrent: Number.parseInt(e.target.value || "0", 10) || 0,
              })
            }
            className="h-7 w-14 border-[var(--line)] bg-[var(--surface)] px-1.5 text-center text-sm"
            aria-label={`${label} watched`}
          />
          <span className="text-sm text-[var(--ink-faint)]">/</span>
          <Input
            type="number"
            min={0}
            value={total ?? ""}
            placeholder="?"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") {
                onChange({ progressTotal: 0 });
                return;
              }
              onChange({
                progressTotal: Number.parseInt(raw, 10) || 0,
              });
            }}
            className="h-7 w-14 border-[var(--line)] bg-[var(--surface)] px-1.5 text-center text-sm"
            aria-label={`Total ${label}`}
          />
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Increase ${label}`}
            className="border-[var(--line)] bg-[var(--surface)]"
            disabled={total != null && total > 0 && current >= total}
            onClick={() => onChange({ progressCurrent: current + 1 })}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          {total != null && total > 0 ? (
            <>
              <span className="font-medium text-[var(--ink)]">
                {current}/{total}
              </span>{" "}
              {label}
            </>
          ) : (
            <>
              <span className="font-medium text-[var(--ink)]">{current}</span>{" "}
              {label} watched
            </>
          )}
        </span>
      </div>
      {pct != null && (
        <div
          className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-raised)]"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${current} of ${total} ${label}`}
        >
          <div
            className="h-full rounded-full bg-[var(--lamp)] transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
