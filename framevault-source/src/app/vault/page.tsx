import { Suspense } from "react";
import { TrackerApp } from "@/components/tracker-app";

export default function VaultPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-5 py-16 text-[var(--ink-muted)]">
          Loading Моя колекція…
        </div>
      }
    >
      <TrackerApp view="vault" />
    </Suspense>
  );
}
