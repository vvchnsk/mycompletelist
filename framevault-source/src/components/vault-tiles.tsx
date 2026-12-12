"use client";

import { MediaPoster } from "@/components/media-poster";
import { formatProgressLabel } from "@/lib/vault-stats";
import {
  isCompletedLook,
  isPlatinumLook,
  type LibraryItem,
} from "@/lib/types";

export function VaultTiles({
  items,
  onSelect,
}: {
  items: LibraryItem[];
  onSelect?: (item: LibraryItem) => void;
}) {
  return (
    <ul className="vault-tile-grid">
      {items.map((item) => {
        const progress = formatProgressLabel(item);
        const fillClass = isPlatinumLook(item.status)
          ? "row-platinum"
          : isCompletedLook(item.status)
            ? "row-completed"
            : "";
        return (
          <li key={`${item.kind}-${item.id}`}>
            <button
              type="button"
              className={`vault-tile ${fillClass}`}
              onClick={() => onSelect?.(item)}
              aria-label={item.title}
            >
              <div className="vault-tile-poster">
                <MediaPoster
                  title={item.title}
                  image={item.image}
                  kind={item.kind}
                  className="vault-tile-media"
                />
              </div>
              <div className="vault-tile-meta">
                <span className="vault-tile-title">{item.title}</span>
                <span className="vault-tile-progress">{progress ?? "\u00a0"}</span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
