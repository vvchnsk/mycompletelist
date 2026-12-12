"use client";

import { useEffect, useState } from "react";
import {
  Film,
  BookOpen,
  BookMarked,
  Clapperboard,
  Gamepad2,
  Sparkles,
  Tv,
} from "lucide-react";
import type { MediaKind } from "@/lib/types";

const ICONS = {
  film: Film,
  series: Tv,
  anime: Clapperboard,
  manga: BookOpen,
  book: BookMarked,
  game: Gamepad2,
  animation: Sparkles,
} as const;

export function MediaPoster({
  title,
  image,
  kind,
  className = "",
}: {
  title: string;
  image?: string;
  kind: MediaKind;
  className?: string;
}) {
  const Icon = ICONS[kind];
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [image]);

  if (image && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        className={`object-cover bg-[var(--surface-raised)] ${className}`}
        loading="lazy"
        onError={() => setBroken(true)}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-[var(--surface-raised)] text-[var(--ink-faint)] ${className}`}
      aria-hidden
    >
      <Icon className="size-6 opacity-60" />
      <span className="sr-only">{title}</span>
    </div>
  );
}
