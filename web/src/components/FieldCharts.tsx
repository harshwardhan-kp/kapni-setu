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

const TICK = { fontSize: 12, fill: "var(--ink-faint)", fontFamily: "var(--font-mono)" };
const TOOLTIP_STYLE = {
  backgroundColor: "var(--paper-raised)",
  border: "none",
  borderRadius: "10px",
  boxShadow: "var(--shadow-overlay)",
  color: "var(--ink)",
  fontFamily: "var(--font-sans)",
  fontSize: "13px",
  lineHeight: "20px",
  padding: "8px 12px",
};
const TOOLTIP_LABEL = { fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--ink-faint)" };

function formatMsShort(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  const iso = new Date(ms).toISOString().slice(0, 10);
  return formatShortDate(iso);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatMsMonth(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms);
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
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
      <div className="flex h-[256px] items-center justify-center rounded-sm bg-well text-[13px] leading-[20px] text-ink-soft">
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
    <div className="h-[256px] w-full">
      {!mounted ? (
        <div className="h-full w-full rounded-sm bg-well" />
      ) : (
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 256 }}>
          <LineChart data={sorted} margin={{ top: 14, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid stroke="var(--rule)" vertical={false} />
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={[minTs, maxTs]}
              tickCount={10}
              minTickGap={32}
              tickFormatter={(val) => formatMsMonth(Number(val))}
              tick={TICK}
              axisLine={{ stroke: "var(--rule-strong)" }}
              tickLine={false}
            />
            <YAxis
              tick={TICK}
              axisLine={{ stroke: "var(--rule-strong)" }}
              tickLine={false}
              domain={["auto", "auto"]}
              unit=" dB"
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL}
              labelFormatter={(label) => formatMsFull(Number(label))}
            />
            <Legend iconType="plainline" wrapperStyle={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--ink-soft)" }} />
            <ReferenceLine
              x={plantingTs}
              stroke="var(--ink-faint)"
              strokeDasharray="4 4"
              label={{
                value: "Planted",
                position: "insideTopLeft",
                fill: "var(--ink-faint)",
                fontSize: 12,
                fontFamily: "var(--font-mono)",
              }}
            />
            <Line
              type="monotone"
              dataKey="vv_db"
              name="VV (dB)"
              stroke="var(--rule-control)"
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="vh_db"
              name="VH (dB)"
              stroke="var(--spot)"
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
              stroke="var(--ink-soft)"
              strokeDasharray="5 3"
              strokeWidth={1.5}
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
      <div className="flex h-[224px] items-center justify-center rounded-sm bg-well text-[13px] leading-[20px] text-ink-soft">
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
    <div className="flex flex-col gap-12">
      <div className="h-[240px] w-full">
        {!mounted ? (
          <div className="h-full w-full rounded-sm bg-well" />
        ) : (
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
            <LineChart data={sorted} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="var(--rule)" vertical={false} />
              <XAxis
                dataKey="ts"
                type="number"
                scale="time"
                domain={[minTs, maxTs]}
                tickCount={6}
                minTickGap={32}
                tickFormatter={(val) => formatMsShort(Number(val))}
                tick={TICK}
              axisLine={{ stroke: "var(--rule-strong)" }}
              tickLine={false}
              />
              <YAxis
                domain={[
                  (dataMin: number) => Math.min(11, Math.floor(dataMin - 1)),
                  (dataMax: number) => Math.max(20, Math.ceil(dataMax + 1)),
                ]}
                tick={TICK}
              axisLine={{ stroke: "var(--rule-strong)" }}
              tickLine={false}
                unit="°"
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL}
                labelFormatter={(label) => formatMsFull(Number(label))}
              />
              <ReferenceArea
                x1={p10Ts}
                x2={p90Ts}
                fill="var(--spot)"
                fillOpacity={0.1}
                ifOverflow="extendDomain"
              />
              <ReferenceLine
                y={cuttingLevel}
                stroke="var(--positive)"
                strokeDasharray="4 4"
                label={{
                  value: `Cutting level ${cuttingLevel.toFixed(1)}°`,
                  position: "insideBottomLeft",
                  fill: "var(--positive)",
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <ReferenceLine
                x={p50Ts}
                stroke="var(--spot)"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                label={{
                  value: `p50 ${formatShortDate(p50)}`,
                  position: "top",
                  fill: "var(--spot)",
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <ReferenceLine
                x={baselineTs}
                stroke="var(--rule-control)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                label={{
                  value: `Baseline ${formatShortDate(baselineDate)}`,
                  position: "insideBottomRight",
                  fill: "var(--ink-faint)",
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                }}
              />
              <Line
                type="monotone"
                dataKey="brix"
                name="Brix (°)"
                stroke="var(--ink)"
                strokeWidth={2}
                dot={{ r: 4, fill: "var(--ink)", stroke: "var(--paper)", strokeWidth: 1.5 }}
                activeDot={{ r: 5.5 }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
      <div className="meta flex flex-wrap items-center gap-x-16 gap-y-4 text-ink-faint">
        <span className="inline-flex items-center gap-8">
          <span className="inline-block h-[10px] w-12 rounded-[2px] bg-spot opacity-30" aria-hidden="true" />
          p10–p90 interval {formatShortDate(p10)} – {formatShortDate(p90)}
        </span>
        <span className="inline-flex items-center gap-8">
          <span className="inline-block h-2 w-12 bg-spot" aria-hidden="true" />
          p50 median {formatShortDate(p50)}
        </span>
        <span className="inline-flex items-center gap-8">
          <span className="inline-block h-2 w-12 bg-rule-control" aria-hidden="true" />
          Planting-date baseline {formatShortDate(baselineDate)}
        </span>
        <span className="inline-flex items-center gap-8">
          <span className="inline-block h-2 w-12 bg-positive" aria-hidden="true" />
          Cutting level
        </span>
      </div>
    </div>
  );
}
