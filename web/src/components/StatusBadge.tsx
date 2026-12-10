import type { FieldStatus } from "@/lib/types";

export const STATUS_META: Record<
  FieldStatus,
  {
    label: string;
    shortLabel: string;
    mapFill: string;
    mapStroke: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  ripe: {
    label: "Ripe",
    shortLabel: "Ripe",
    mapFill: "#22c55e",
    mapStroke: "#14532d",
    badgeClass:
      "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
  },
  test_now: {
    label: "Test now",
    shortLabel: "Test now",
    mapFill: "#f59e0b",
    mapStroke: "#78350f",
    badgeClass:
      "bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700",
    dotClass: "bg-amber-500 dark:bg-amber-400",
  },
  soon: {
    label: "Soon",
    shortLabel: "Soon",
    mapFill: "#0ea5e9",
    mapStroke: "#0c4a6e",
    badgeClass:
      "bg-sky-100 text-sky-950 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700",
    dotClass: "bg-sky-600 dark:bg-sky-400",
  },
  growing: {
    label: "Growing",
    shortLabel: "Growing",
    mapFill: "#94a3b8",
    mapStroke: "#334155",
    badgeClass:
      "bg-stone-200 text-stone-800 border-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-600",
    dotClass: "bg-stone-500 dark:bg-stone-400",
  },
};

export function StatusBadge({ status }: { status: FieldStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.growing;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function SyntheticBadge({ label = "Synthetic" }: { label?: string }) {
  return (
    <span
      title="Synthetic placeholder data — not measured at a partner factory"
      className="inline-flex items-center rounded border border-amber-400/80 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 whitespace-nowrap"
    >
      {label}
    </span>
  );
}
