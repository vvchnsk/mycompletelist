import { Suspense } from "react";
import { TrackerApp } from "@/components/tracker-app";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-5 py-16 text-[var(--ink-muted)]">
          Loading Framevault…
        </div>
      }
    >
      <TrackerApp view="add" />
    </Suspense>
  );
}
