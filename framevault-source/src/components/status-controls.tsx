"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATUS_LABELS, type WatchStatus } from "@/lib/types";

const STATUSES: WatchStatus[] = [
  "plan",
  "plan_together",
  "waiting_release",
  "watching",
  "completed",
  "on_hold",
  "dropped",
];

export function StatusSelect({
  value,
  onChange,
  id,
}: {
  value: WatchStatus;
  onChange: (status: WatchStatus) => void;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as WatchStatus)}>
      <SelectTrigger id={id} size="sm" className="min-w-[11.5rem] bg-[var(--surface)] border-[var(--line)]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((status) => (
          <SelectItem key={status} value={status}>
            {STATUS_LABELS[status]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function RatingSelect({
  value,
  onChange,
}: {
  value?: number;
  onChange: (rating: number | undefined) => void;
}) {
  return (
    <Select
      value={value ? String(value) : "none"}
      onValueChange={(v) => onChange(v === "none" ? undefined : Number(v))}
    >
      <SelectTrigger size="sm" className="min-w-[6.5rem] bg-[var(--surface)] border-[var(--line)]">
        <SelectValue placeholder="Rate" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No rating</SelectItem>
        {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
          <SelectItem key={n} value={String(n)}>
            {n}/10
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
