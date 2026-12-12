"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  statusLabel,
  statusesForKind,
  type MediaKind,
  type WatchStatus,
} from "@/lib/types";

export function StatusSelect({
  value,
  onChange,
  kind = "film",
  id,
}: {
  value: WatchStatus;
  onChange: (status: WatchStatus) => void;
  kind?: MediaKind;
  id?: string;
}) {
  const options = statusesForKind(kind);
  const safeValue = options.includes(value) ? value : options[0];

  return (
    <Select
      value={safeValue}
      onValueChange={(v) => onChange(v as WatchStatus)}
    >
      <SelectTrigger
        id={id}
        size="sm"
        className="min-w-[11.5rem] bg-[var(--surface)] border-[var(--line)]"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((status) => (
          <SelectItem key={status} value={status}>
            {statusLabel(kind, status)}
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
      <SelectTrigger
        size="sm"
        className="min-w-[6.5rem] bg-[var(--surface)] border-[var(--line)]"
      >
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
