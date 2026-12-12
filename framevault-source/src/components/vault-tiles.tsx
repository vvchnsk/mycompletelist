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
                  className="h-full w-full"
                />
              </div>
              <div className="vault-tile-meta">
                <span className="vault-tile-title">{item.title}</span>
                {progress ? (
                  <span className="vault-tile-progress">{progress}</span>
                ) : null}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
