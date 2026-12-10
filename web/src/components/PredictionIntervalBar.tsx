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
    <div className="min-w-[110px]">
      <div
        className="relative h-3 w-full rounded bg-[var(--surface-subtle)] border border-[var(--border)]"
        title={`p10: ${p10} | p50: ${p50} | p90: ${p90} | Baseline: ${baselineDate}`}
      >
        <div
          className="absolute top-0.5 bottom-0.5 rounded-sm bg-emerald-600/35 dark:bg-emerald-400/35"
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-emerald-800 dark:bg-emerald-300"
          style={{ left: `${p50Pct}%` }}
        />
        <div
          className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-stone-500 dark:bg-stone-300"
          style={{ left: `${basePct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-mono text-[var(--text-muted)]">
        <span>{formatShortDate(p10)}</span>
        <span>{formatShortDate(p90)}</span>
      </div>
    </div>
  );
}
