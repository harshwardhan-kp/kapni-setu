import type { FieldStatus } from "@/lib/types";

/**
 * Status colours follow Folio: meaning only, always with a word.
 * Map fills use the Night-edition inks (lighter) so they read on satellite imagery.
 */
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
    mapFill: "#62c69a",
    mapStroke: "#151412",
    badgeClass: "fo-badge--positive",
    dotClass: "bg-positive",
  },
  test_now: {
    label: "Test now",
    shortLabel: "Test now",
    mapFill: "#e2a849",
    mapStroke: "#151412",
    badgeClass: "fo-badge--caution",
    dotClass: "bg-caution",
  },
  soon: {
    label: "Soon",
    shortLabel: "Soon",
    mapFill: "#8fa2ff",
    mapStroke: "#151412",
    badgeClass: "bg-cobalt-wash text-cobalt",
    dotClass: "bg-cobalt",
  },
  growing: {
    label: "Growing",
    shortLabel: "Growing",
    mapFill: "#bebbb5",
    mapStroke: "#151412",
    badgeClass: "",
    dotClass: "bg-ink-faint",
  },
};

export function StatusBadge({ status }: { status: FieldStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.growing;
  return (
    <span className={`fo-badge ${meta.badgeClass}`}>
      <span className="fo-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function SyntheticBadge({ label = "Synthetic" }: { label?: string }) {
  return (
    <span
      title="Synthetic placeholder data, not measured at a partner factory"
      className="fo-badge fo-badge--spot"
    >
      {label}
    </span>
  );
}
