"use client";

import { ALL_TAGS, TAG_LABELS, type VaultTag } from "@/lib/types";

export function TagToggles({
  tags,
  onToggle,
}: {
  tags?: VaultTag[];
  onToggle: (tag: VaultTag) => void;
}) {
  const active = new Set(tags ?? []);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tags">
      {ALL_TAGS.map((tag) => {
        const on = active.has(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            aria-pressed={on}
            className={`tag-chip ${on ? "tag-chip-on" : ""}`}
          >
            {TAG_LABELS[tag]}
          </button>
        );
      })}
    </div>
  );
}
