"use client";

import { useEffect, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supportsProgress, type LibraryItem, type ProgressUnit } from "@/lib/types";

function unitLabel(unit?: ProgressUnit, kind?: LibraryItem["kind"]) {
  if (unit === "pages" || kind === "book") return "pages";
  if (unit === "chapters" || kind === "manga") return "chapters";
  return "episodes";
}

export function ProgressControl({
  item,
  editing,
  canEdit,
  onChange,
  onSaved,
  onComplete,
}: {
  item: LibraryItem;
  editing: boolean;
  canEdit: boolean;
  onChange: (patch: {
    progressCurrent?: number;
    progressTotal?: number;
  }) => void;
  onSaved?: () => void;
  onComplete?: () => void;
}) {
  if (!supportsProgress(item.kind)) return null;

  const current = item.progressCurrent ?? 0;
  const total = item.progressTotal;
  const label = unitLabel(item.progressUnit, item.kind);
  const pct =
    total != null && total > 0
      ? Math.min(100, Math.round((current / total) * 100))
      : null;
  const atLimit = total != null && total > 0 && current >= total;
  const showComplete =
    canEdit && atLimit && item.status !== "completed" && Boolean(onComplete);

  const [draftCurrent, setDraftCurrent] = useState(String(current));
  const [draftTotal, setDraftTotal] = useState(
    total != null ? String(total) : "",
  );

  useEffect(() => {
    if (!editing) {
      setDraftCurrent(String(item.progressCurrent ?? 0));
      setDraftTotal(
        item.progressTotal != null ? String(item.progressTotal) : "",
      );
    }
  }, [editing, item.progressCurrent, item.progressTotal]);

  function commitDraft() {
    const nextCurrent = Math.max(0, Number.parseInt(draftCurrent || "0", 10) || 0);
    const nextTotal =
      draftTotal.trim() === ""
        ? 0
        : Math.max(0, Number.parseInt(draftTotal, 10) || 0);
    onChange({
      progressCurrent: nextCurrent,
      progressTotal: nextTotal,
    });
    onSaved?.();
  }

  return (
    <div className="w-full max-w-sm space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {editing ? (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={`Decrease ${label}`}
              className="border-[var(--line)] bg-[var(--surface)]"
              onClick={() => {
                const n = Math.max(0, (Number.parseInt(draftCurrent || "0", 10) || 0) - 1);
                setDraftCurrent(String(n));
              }}
            >
              <Minus className="size-3.5" />
            </Button>
            <Input
              type="number"
              min={0}
              value={draftCurrent}
              onChange={(e) => setDraftCurrent(e.target.value)}
              className="h-7 w-14 border-[var(--line)] bg-[var(--surface)] px-1.5 text-center text-sm"
              aria-label={`${label} watched`}
            />
            <span className="text-sm text-[var(--ink-faint)]">/</span>
            <Input
              type="number"
              min={0}
              value={draftTotal}
              placeholder="?"
              onChange={(e) => setDraftTotal(e.target.value)}
              className="h-7 w-14 border-[var(--line)] bg-[var(--surface)] px-1.5 text-center text-sm"
              aria-label={`Total ${label}`}
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={`Increase ${label}`}
              className="border-[var(--line)] bg-[var(--surface)]"
              onClick={() => {
                const n = (Number.parseInt(draftCurrent || "0", 10) || 0) + 1;
                setDraftCurrent(String(n));
              }}
            >
              <Plus className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 bg-[var(--lamp)] px-2 text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
              onClick={commitDraft}
            >
              Save
            </Button>
          </div>
        ) : (
          <span className="text-sm text-[var(--ink-muted)]">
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
        )}
        {showComplete && (
          <Button
            type="button"
            size="sm"
            className="h-7 bg-emerald-600/90 px-2 text-white hover:bg-emerald-500"
            onClick={onComplete}
          >
            <Check className="size-3.5" />
            Complete
          </Button>
        )}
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
