"use client";

import { useSyncExternalStore } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortDate, parseIsoDate } from "@/lib/dates";
import type { BrixReading, SarPoint } from "@/lib/types";

const emptySubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function formatMsShort(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  const iso = new Date(ms).toISOString().slice(0, 10);
  return formatShortDate(iso);
}

function formatMsFull(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toISOString().slice(0, 10);
}

interface SarChartProps {
  points: SarPoint[];
  plantingDate: string;
}

export function SarBackscatterChart({ points, plantingDate }: SarChartProps) {
  const mounted = useIsClient();

  if (!points || points.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-[var(--text-muted)]">
        No Sentinel-1 observations available for this field.
      </div>
    );
  }

  const sorted = [...points]
    .map((p) => ({
      ...p,
      ts: parseIsoDate(p.date).getTime(),
    }))
    .sort((a, b) => a.ts - b.ts);

  const plantingTs = parseIsoDate(plantingDate).getTime();
  const minTs = Math.min(plantingTs, sorted[0].ts);
  const maxTs = sorted[sorted.length - 1].ts;

  return (
    <div className="h-64 w-full">
      {!mounted ? (
        <div className="h-full w-full rounded bg-[var(--surface-subtle)]" />
      ) : (
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 256 }}>
          <LineChart data={sorted} margin={{ top: 14, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.14} />
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={[minTs, maxTs]}
              tickCount={7}
              tickFormatter={(val) => formatMsShort(Number(val))}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              domain={["auto", "auto"]}
              unit=" dB"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
                color: "var(--text)",
                fontSize: "12px",
              }}
              labelFormatter={(label) => `Date: ${formatMsFull(Number(label))}`}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <ReferenceLine
              x={plantingTs}
              stroke="#78716c"
              strokeDasharray="4 4"
              label={{
                value: "Planted",
                position: "insideTopLeft",
                fill: "var(--text-muted)",
                fontSize: 11,
              }}
            />
            <Line
              type="monotone"
              dataKey="vv_db"
              name="VV (dB)"
              stroke="#2563eb"
              strokeWidth={1.75}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="vh_db"
              name="VH (dB)"
              stroke="#15803d"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="ratio_db"
              name="VH/VV (dB)"
              stroke="#b45309"
              strokeWidth={1.75}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

interface BrixChartProps {
  readings: BrixReading[];
  cuttingLevel: number;
  p10: string;
  p50: string;
  p90: string;
  baselineDate: string;
}

export function BrixChart({
  readings,
  cuttingLevel,
  p10,
  p50,
  p90,
  baselineDate,
}: BrixChartProps) {
  const mounted = useIsClient();

  if (!readings || readings.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-[var(--text-muted)]">
        No refractometer readings recorded yet. Add a field reading below.
      </div>
    );
  }

  const sorted = [...readings]
    .map((r) => ({
      ...r,
      ts: parseIsoDate(r.date).getTime(),
    }))
    .sort((a, b) => a.ts - b.ts);

  const p10Ts = parseIsoDate(p10).getTime();
  const p50Ts = parseIsoDate(p50).getTime();
  const p90Ts = parseIsoDate(p90).getTime();
  const baselineTs = parseIsoDate(baselineDate).getTime();
  const padMs = 4 * 86400000;

  const minTs = Math.min(sorted[0].ts, p10Ts, baselineTs) - padMs;
  const maxTs = Math.max(sorted[sorted.length - 1].ts, p90Ts, baselineTs) + padMs;

  return (
    <div className="space-y-2">
      <div className="h-60 w-full">
        {!mounted ? (
          <div className="h-full w-full rounded bg-[var(--surface-subtle)]" />
        ) : (
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
            <LineChart data={sorted} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.14} />
              <XAxis
                dataKey="ts"
                type="number"
                scale="time"
                domain={[minTs, maxTs]}
                tickCount={6}
                tickFormatter={(val) => formatMsShort(Number(val))}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              />
              <YAxis
                domain={[
                  (dataMin: number) => Math.min(11, Math.floor(dataMin - 1)),
                  (dataMax: number) => Math.max(20, Math.ceil(dataMax + 1)),
                ]}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                unit="°"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--text)",
                  fontSize: "12px",
                }}
                labelFormatter={(label) => `Date: ${formatMsFull(Number(label))}`}
              />
              <ReferenceArea
                x1={p10Ts}
                x2={p90Ts}
                fill="#16a34a"
                fillOpacity={0.14}
                ifOverflow="extendDomain"
              />
              <ReferenceLine
                y={cuttingLevel}
                stroke="#15803d"
                strokeDasharray="4 4"
                label={{
                  value: `Cutting level (${cuttingLevel.toFixed(1)}°)`,
                  position: "insideBottomLeft",
                  fill: "#15803d",
                  fontSize: 11,
                }}
              />
              <ReferenceLine
                x={p50Ts}
                stroke="#15803d"
                strokeWidth={1.75}
                strokeDasharray="3 3"
                label={{
                  value: `p50 (${formatShortDate(p50)})`,
                  position: "top",
                  fill: "#15803d",
                  fontSize: 11,
                }}
              />
              <ReferenceLine
                x={baselineTs}
                stroke="#64748b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                label={{
                  value: `Baseline (${formatShortDate(baselineDate)})`,
                  position: "insideBottomRight",
                  fill: "var(--text-muted)",
                  fontSize: 11,
                }}
              />
              <Line
                type="monotone"
                dataKey="brix"
                name="Brix (°)"
                stroke="#b45309"
                strokeWidth={2}
                dot={{ r: 4, fill: "#b45309", stroke: "#ffffff", strokeWidth: 1.5 }}
                activeDot={{ r: 5.5 }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-3 rounded-sm bg-emerald-600/20 border border-emerald-600/40" />
          p10–p90 interval ({formatShortDate(p10)} – {formatShortDate(p90)})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 bg-emerald-700" />
          p50 median ({formatShortDate(p50)})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 bg-slate-500" />
          Planting-date baseline ({formatShortDate(baselineDate)})
        </span>
      </div>
    </div>
  );
}
