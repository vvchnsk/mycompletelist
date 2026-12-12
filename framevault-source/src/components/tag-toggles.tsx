"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ALL_GAME_CONSOLE_TAGS,
  ALL_GAME_STORE_TAGS,
  BOOK_TAG_LABELS,
  GAME_CONSOLE_LABELS,
  GAME_STORE_LABELS,
  MEDIA_TAG_LABELS,
  consoleTagOf,
  tagsForKind,
  type GameConsoleTag,
  type MediaKind,
  type VaultTag,
} from "@/lib/types";

function labelFor(tag: VaultTag): string {
  if (tag in BOOK_TAG_LABELS) {
    return BOOK_TAG_LABELS[tag as keyof typeof BOOK_TAG_LABELS];
  }
  if (tag in GAME_STORE_LABELS) {
    return GAME_STORE_LABELS[tag as keyof typeof GAME_STORE_LABELS];
  }
  if (tag in GAME_CONSOLE_LABELS) {
    return GAME_CONSOLE_LABELS[tag as keyof typeof GAME_CONSOLE_LABELS];
  }
  return MEDIA_TAG_LABELS[tag as keyof typeof MEDIA_TAG_LABELS];
}

export function TagToggles({
  tags,
  kind,
  onToggle,
  onConsoleChange,
}: {
  tags?: VaultTag[];
  /** Books get format tags; games get console + stores; else only me / з Коханою. */
  kind: MediaKind;
  onToggle: (tag: VaultTag) => void;
  /** Games: exclusive console dropdown. */
  onConsoleChange?: (console: GameConsoleTag | "") => void;
}) {
  if (kind === "game") {
    const active = new Set(tags ?? []);
    const consoleValue = consoleTagOf(tags) ?? "";
    return (
      <div className="flex flex-col gap-2" role="group" aria-label="Game tags">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--ink-faint)]">Console</span>
          <Select
            value={consoleValue || "none"}
            onValueChange={(v) =>
              onConsoleChange?.(
                v === "none" ? "" : (v as GameConsoleTag),
              )
            }
          >
            <SelectTrigger
              size="sm"
              className="min-w-[8.5rem] border-[var(--line)] bg-[var(--surface)]"
            >
              <SelectValue placeholder="Console" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No console</SelectItem>
              {ALL_GAME_CONSOLE_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag}>
                  {GAME_CONSOLE_LABELS[tag]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Stores">
          {ALL_GAME_STORE_TAGS.map((tag) => {
            const on = active.has(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggle(tag)}
                aria-pressed={on}
                className={`tag-chip ${on ? "tag-chip-on" : ""}`}
              >
                {GAME_STORE_LABELS[tag]}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const options = tagsForKind(kind);
  const active = new Set(tags ?? []);
  return (
    <div
      className="flex flex-wrap gap-1.5"
      role="group"
      aria-label={kind === "book" ? "Book format" : "Tags"}
    >
      {options.map((tag) => {
        const on = active.has(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            aria-pressed={on}
            className={`tag-chip ${on ? "tag-chip-on" : ""}`}
          >
            {labelFor(tag)}
          </button>
        );
      })}
    </div>
  );
}
