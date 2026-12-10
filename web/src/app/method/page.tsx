"use client";

import { useEffect, useState } from "react";
import { SyntheticBadge } from "@/components/StatusBadge";
import { loadMetrics } from "@/lib/data";
import type { MetricsDataset } from "@/lib/types";

function readMetricNumber(
  value: number | undefined,
  nestedValue: number | undefined
): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof nestedValue === "number" && Number.isFinite(nestedValue)) return nestedValue;
  return null;
}

function formatPct(rate: number | null): string {
  if (rate === null) return "—";
  const pct = (rate * 100).toFixed(1).replace(/\.0$/, "");
  return `${pct}%`;
}

export default function MethodPage() {
  const [data, setData] = useState<MetricsDataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadMetrics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load metrics");
      });
    return () => {
      active = false;
    };
  }, []);

  const m = data?.metrics;
  const modelWithin1Wk = readMetricNumber(
    m?.within_1_week_rate,
    m?.model?.within_1_week_rate
  );
  const baseWithin1Wk = readMetricNumber(
    m?.baseline_within_1_week_rate,
    m?.baseline?.within_1_week_rate
  );
  const modelMae = readMetricNumber(m?.mae_days, m?.model?.mae_days);
  const baseMae = readMetricNumber(m?.baseline_mae_days, m?.baseline?.mae_days);
  const intervalCoverage = readMetricNumber(undefined, m?.model?.interval_coverage_80);
  const isSyntheticLabels = Boolean(m?.synthetic_labels || data?.usingFixtures);
  const seasonEntries = m?.by_season ? Object.entries(m.by_season) : [];

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-lg font-semibold text-[var(--text)]">
          Method, data sources &amp; evaluation
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          KapniSetu ranks sugarcane fields in Pune district by readiness for harvest so cooperative
          sugar factories cut the ripest cane first.
        </p>
      </section>

      {/* Plain-language pipeline */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text)]">How it works</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold text-[var(--accent)]">
              1. Radar sees through clouds
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Monsoon clouds block optical satellites for months. Synthetic aperture radar (SAR)
              passes through cloud cover every few days to track cane structure and moisture.
            </p>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold text-[var(--accent)]">
              2. Growth curve per season
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Sugarcane grows differently by planting window: Adsali (16–18 mo), Pre-seasonal
              (14–15 mo), and Suru (12 mo). The model learns backscatter trajectories per season.
            </p>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold text-[var(--accent)]">
              3. Ripe when Brix ≥ cutting level
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Radar cannot measure sugar directly. A field counts as ripe when factory
              refractometer readings reach cutting Brix. Those readings train and correct the model.
            </p>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold text-[var(--accent)]">
              4. Ranked list + interval
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Every field receives a predicted ripe week with an uncertainty interval (p10–p90),
              compared against the planting-date schedule, for cutting orders and farmer SMS alerts.
            </p>
          </div>
        </div>
      </section>

      {/* Data sources */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text)]">Data sources</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text)]">Sentinel-1 C-band SAR</span>
              <span className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                Active now
              </span>
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Radiometrically terrain-corrected (RTC) VV and VH backscatter from Microsoft Planetary
              Computer (relative orbit 136 descending, archived since 2015). Used to compute
              per-field VV, VH, and VH/VV ratio time series.
            </p>
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text)]">NISAR (ISRO + NASA) L/S-band</span>
              <span className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                Next
              </span>
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              12-day repeat L-band (NASA ASF) and S-band (ISRO Bhoonidhi). Longer L-band
              wavelengths penetrate dense 3 m sugarcane stalks better than C-band. Not yet ingested
              in this milestone.
            </p>
          </div>
        </div>
      </section>

      {/* Backtest metrics */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Backtest vs planting-date baseline
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Target: ripe week within ±1 week for 70% of 100+ fields, and beating the planting-date
              schedule.
              {m?.evaluation ? ` Evaluation: ${m.evaluation}.` : ""}
            </p>
          </div>
          {isSyntheticLabels && <SyntheticBadge label="Synthetic labels" />}
        </div>

        {error ? (
          <p className="text-xs text-red-700">{error}</p>
        ) : !data ? (
          <p className="text-xs text-[var(--text-muted)]">Loading metrics...</p>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                    <th className="px-3 py-2 font-medium">Method</th>
                    <th className="px-3 py-2 font-medium">Within ±1 week</th>
                    <th className="px-3 py-2 font-medium">Mean absolute error</th>
                    <th className="px-3 py-2 font-medium">80% interval coverage</th>
                    <th className="px-3 py-2 font-medium">Fields evaluated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  <tr>
                    <td className="px-3 py-2.5 font-medium text-[var(--text)]">
                      {m?.model_name ?? m?.model?.name ?? "KapniSetu SAR model"}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatPct(modelWithin1Wk)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text)]">
                      {modelMae !== null ? `${modelMae.toFixed(2)} days` : "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text)]">
                      {formatPct(intervalCoverage)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text)]">
                      {m?.n_fields ?? "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 text-[var(--text-muted)]">
                      {m?.baseline_name ?? m?.baseline?.name ?? "Planting-date schedule baseline"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-muted)]">
                      {formatPct(baseWithin1Wk)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-muted)]">
                      {baseMae !== null ? `${baseMae.toFixed(2)} days` : "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-muted)]">—</td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-muted)]">
                      {m?.n_fields ?? "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {seasonEntries.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--text)]">By planting season</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                        <th className="px-3 py-1.5 font-medium">Season</th>
                        <th className="px-3 py-1.5 font-medium">Fields</th>
                        <th className="px-3 py-1.5 font-medium">Model ±1 wk</th>
                        <th className="px-3 py-1.5 font-medium">Model MAE</th>
                        <th className="px-3 py-1.5 font-medium">Baseline ±1 wk</th>
                        <th className="px-3 py-1.5 font-medium">Baseline MAE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {seasonEntries.map(([season, sm]) => (
                        <tr key={season}>
                          <td className="px-3 py-1.5 font-medium text-[var(--text)]">{season}</td>
                          <td className="px-3 py-1.5 font-mono">{sm.n}</td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                            {formatPct(sm.model_within_1_week_rate)}
                          </td>
                          <td className="px-3 py-1.5 font-mono">{sm.model_mae_days.toFixed(2)} d</td>
                          <td className="px-3 py-1.5 font-mono text-[var(--text-muted)]">
                            {formatPct(sm.baseline_within_1_week_rate)}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-[var(--text-muted)]">
                            {sm.baseline_mae_days.toFixed(2)} d
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {m?.notes && <p className="text-xs text-[var(--text-muted)]">{m.notes}</p>}
          </div>
        )}
      </section>

      {/* Honest real vs synthetic box */}
      <section className="rounded border border-amber-400/80 bg-amber-50/70 p-4 dark:border-amber-700 dark:bg-amber-950/30 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-[var(--text)]">What is real vs synthetic</h2>
          <SyntheticBadge label="Honesty disclosure" />
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div>
            <h3 className="font-semibold text-[var(--text)]">Real in this prototype</h3>
            <ul className="mt-1 list-disc pl-4 space-y-1 text-[var(--text-muted)]">
              <li>
                Sentinel-1 C-band RTC backscatter (VV, VH, VH/VV, relative orbit 136 descending)
                pulled from Microsoft Planetary Computer for all 120 fields (65 passes per field).
              </li>
              <li>
                Field locations selected from ESA WorldCover cropland staying green in dry-season
                Sentinel-2 imagery, with OpenStreetMap Nominatim village/taluka names.
              </li>
              <li>Esri World Imagery satellite basemap and Turf polygon area geometry.</li>
              <li>Browser GPS boundary capture and local Brix entry stored in localStorage.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-[var(--text)]">Synthetic in this milestone</h3>
            <ul className="mt-1 list-disc pl-4 space-y-1 text-[var(--text-muted)]">
              <li>
                Partner sugar factory refractometer (Brix) readings and ground-truth ripe dates are
                not yet collected and are marked <code>synthetic: true</code> (
                <code>synthetic_labels: true</code>).
              </li>
              <li>
                Field boundaries are approximate rectangles placed inside real cropland, and
                registration metadata (farmer, planting date, season, variety) are marked{" "}
                <code>synthetic: true</code>.
              </li>
              <li>
                NISAR L/S-band data is not ingested yet; SMS sending requires a gateway integration.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
