"use client";

import { useSyncExternalStore } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortDate } from "@/lib/dates";
import type { BrixReading, SarPoint } from "@/lib/types";

interface SarChartProps {
  points: SarPoint[];
  plantingDate: string;
}

const emptySubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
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

  // Ensure plantingDate appears as a reference point on the time series axis
  const hasPlanting = points.some((p) => p.date === plantingDate);
  const chartData: Array<{
    date: string;
    vv_db?: number;
    vh_db?: number;
    ratio_db?: number;
    orbit?: string;
    n_pixels?: number;
  }> = hasPlanting
    ? [...points].sort((a, b) => a.date.localeCompare(b.date))
    : [{ date: plantingDate }, ...points].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="h-64 w-full">
      {!mounted ? (
        <div className="h-full w-full rounded bg-[var(--surface-subtle)]" />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.14} />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              minTickGap={24}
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
              labelFormatter={(label) => `Date: ${String(label)}`}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <ReferenceLine
              x={plantingDate}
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
              dot={{ r: 2 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="vh_db"
              name="VH (dB)"
              stroke="#15803d"
              strokeWidth={2}
              dot={{ r: 2 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="ratio_db"
              name="VH/VV (dB)"
              stroke="#b45309"
              strokeWidth={1.75}
              dot={{ r: 2 }}
              connectNulls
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
}

export function BrixChart({ readings, cuttingLevel }: BrixChartProps) {
  const mounted = useIsClient();

  if (!readings || readings.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-[var(--text-muted)]">
        No refractometer readings recorded yet. Add a field reading below.
      </div>
    );
  }

  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="h-56 w-full">
      {!mounted ? (
        <div className="h-full w-full rounded bg-[var(--surface-subtle)]" />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={sorted} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.14} />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            />
            <YAxis
              domain={[12, 22]}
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
            />
            <ReferenceLine
              y={cuttingLevel}
              stroke="#15803d"
              strokeDasharray="4 4"
              label={{
                value: `Cutting level (${cuttingLevel.toFixed(1)}° Brix)`,
                position: "insideBottomRight",
                fill: "#15803d",
                fontSize: 11,
              }}
            />
            <Line
              type="monotone"
              dataKey="brix"
              name="Brix (°)"
              stroke="#b45309"
              strokeWidth={2}
              dot={{ r: 3.5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
