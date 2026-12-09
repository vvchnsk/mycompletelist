"use client";

import {
  BOOK_TAG_LABELS,
  MEDIA_TAG_LABELS,
  tagsForKind,
  type MediaKind,
  type VaultTag,
} from "@/lib/types";

function labelFor(tag: VaultTag): string {
  if (tag in BOOK_TAG_LABELS) {
    return BOOK_TAG_LABELS[tag as keyof typeof BOOK_TAG_LABELS];
  }
  return MEDIA_TAG_LABELS[tag as keyof typeof MEDIA_TAG_LABELS];
}

export function TagToggles({
  tags,
  kind,
  onToggle,
}: {
  tags?: VaultTag[];
  /** Books get format tags; everything else gets only me / з Коханою. */
  kind: MediaKind;
  onToggle: (tag: VaultTag) => void;
}) {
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
