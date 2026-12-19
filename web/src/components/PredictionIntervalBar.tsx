import { diffDays, formatShortDate } from "@/lib/dates";

interface PredictionIntervalBarProps {
  p10: string;
  p50: string;
  p90: string;
  baselineDate: string;
  windowStart: string;
  windowEnd: string;
}

export function PredictionIntervalBar({
  p10,
  p50,
  p90,
  baselineDate,
  windowStart,
  windowEnd,
}: PredictionIntervalBarProps) {
  const totalSpan = Math.max(1, diffDays(windowStart, windowEnd));
  const clampPct = (iso: string) => {
    const raw = (diffDays(windowStart, iso) / totalSpan) * 100;
    return Math.min(100, Math.max(0, raw));
  };

  const leftPct = clampPct(p10);
  const rightPct = clampPct(p90);
  const p50Pct = clampPct(p50);
  const basePct = clampPct(baselineDate);
  const widthPct = Math.max(4, rightPct - leftPct);

  return (
    <div className="min-w-[120px]">
      <div
        className="relative h-12 w-full rounded-xs bg-well-hover"
        title={`p10 ${p10} · p50 ${p50} · p90 ${p90} · baseline ${baselineDate}`}
      >
        <div
          className="absolute top-2 bottom-2 rounded-[2px] bg-spot opacity-30"
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />
        <div
          className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-spot"
          style={{ left: `${p50Pct}%` }}
        />
        <div
          className="absolute -top-2 -bottom-2 w-2 -translate-x-1/2 bg-rule-control"
          style={{ left: `${basePct}%` }}
        />
      </div>
      <div className="meta mt-4 flex justify-between text-ink-faint tabular-nums">
        <span>{formatShortDate(p10)}</span>
        <span>{formatShortDate(p90)}</span>
      </div>
    </div>
  );
}
