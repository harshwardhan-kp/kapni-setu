"use client";

import { useEffect, useState } from "react";
import { SyntheticBadge } from "@/components/StatusBadge";
import { ErrorNotice, Page, Panel, PanelHead } from "@/components/folio";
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

const SOURCES = [
  {
    n: 1,
    title: "Sentinel-1 RTC, Microsoft Planetary Computer",
    domain: "planetarycomputer.microsoft.com",
    href: "https://planetarycomputer.microsoft.com/dataset/sentinel-1-rtc",
  },
  { n: 2, title: "NISAR mission, NASA JPL and ISRO", domain: "nisar.jpl.nasa.gov", href: "https://nisar.jpl.nasa.gov/" },
  { n: 3, title: "ESA WorldCover land cover", domain: "esa-worldcover.org", href: "https://esa-worldcover.org/" },
  {
    n: 4,
    title: "OpenStreetMap Nominatim geocoder",
    domain: "nominatim.openstreetmap.org",
    href: "https://nominatim.openstreetmap.org/",
  },
  {
    n: 5,
    title: "Esri World Imagery basemap",
    domain: "arcgis.com",
    href: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
  },
];

function Fn({ n }: { n: number }) {
  return (
    <a href={`#source-${n}`} className="fo-fn" aria-label={`Source ${n}`}>
      {n}
    </a>
  );
}

const STEPS = [
  {
    title: "Radar sees through clouds",
    body: "Monsoon cloud hides fields from optical satellites for months. Synthetic aperture radar passes through it every few days and tracks cane structure and moisture.",
  },
  {
    title: "A growth curve per season",
    body: "Cane grows differently by planting window: Adsali (16–18 months), Pre-seasonal (14–15) and Suru (12). The model learns a backscatter trajectory for each.",
  },
  {
    title: "Ripe when Brix reaches cutting level",
    body: "Radar cannot measure sugar. A field counts as ripe when the factory refractometer reading reaches the cutting level. Those readings train and correct the model.",
  },
  {
    title: "A ranked list with intervals",
    body: "Every field gets a predicted ripe week with a p10–p90 interval, compared with the planting-date schedule, for cutting orders and farmer SMS alerts.",
  },
];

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
    <Page className="flex max-w-[1200px] flex-col gap-48">
      <header className="flex flex-col gap-20">
        <p className="meta m-0 text-ink-faint">Method, data and evaluation</p>
        <h1 className="fo-display display-m m-0 max-w-[20ch] text-ink">
          Cut the <em>ripest</em> cane first
        </h1>
        <p className="lead m-0 max-w-[34em] text-ink-soft">
          KapniSetu ranks sugarcane fields in Pune district by how close they are to harvest, so cooperative sugar
          factories send cutting crews to the ripest fields first instead of going by planting date alone.
        </p>
      </header>

      <section aria-labelledby="how-heading" className="flex flex-col gap-24">
        <h2 id="how-heading" className="display-xs m-0 text-ink">
          How it works
        </h2>
        <ol className="m-0 grid list-none grid-cols-1 gap-24 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-8 pt-16 shadow-[inset_0_1px_0_var(--rule-strong)]">
              <span className="meta text-spot">Step {i + 1}</span>
              <h3 className="title m-0 text-ink">{step.title}</h3>
              <p className="m-0 text-[14px] leading-[20px] text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="sources-heading" className="flex flex-col gap-24">
        <h2 id="sources-heading" className="display-xs m-0 text-ink">
          Data sources
        </h2>
        <div className="grid grid-cols-1 gap-24 md:grid-cols-2">
          <Panel as="article" className="flex flex-col gap-12">
            <PanelHead
              title="Sentinel-1 C-band radar"
              end={
                <span className="fo-badge fo-badge--positive">
                  <span className="fo-dot" aria-hidden="true" />
                  In use
                </span>
              }
            />
            <p className="m-0 text-[14px] leading-[20px] text-ink-soft">
              Radiometrically terrain-corrected VV and VH backscatter, relative orbit 136 descending, archived since
              2015.
              <Fn n={1} /> The pipeline turns it into per-field VV, VH and VH/VV time series.
            </p>
          </Panel>
          <Panel as="article" className="flex flex-col gap-12">
            <PanelHead title="NISAR L- and S-band radar" end={<span className="fo-badge fo-badge--outline">Next</span>} />
            <p className="m-0 text-[14px] leading-[20px] text-ink-soft">
              12-day repeat, L-band on NASA ASF and S-band on ISRO Bhoonidhi.
              <Fn n={2} /> Longer L-band waves reach further into dense 3 m cane than C-band. Not ingested in this
              milestone.
            </p>
          </Panel>
        </div>
      </section>

      <section aria-labelledby="backtest-heading" className="flex flex-col gap-24">
        <div className="flex flex-wrap items-end justify-between gap-12">
          <div className="flex flex-col gap-8">
            <h2 id="backtest-heading" className="display-xs m-0 text-ink">
              Backtest against the planting-date schedule
            </h2>
            <p className="m-0 max-w-[68ch] text-[14px] leading-[20px] text-ink-soft">
              Target: ripe week correct within ±1 week for 70% of 100+ fields, and better than the planting-date
              schedule.{m?.evaluation ? ` Evaluation: ${m.evaluation}.` : ""}
            </p>
          </div>
          {isSyntheticLabels && <SyntheticBadge label="Synthetic labels" />}
        </div>

        {error ? (
          <ErrorNotice title="Metrics did not load">{error}</ErrorNotice>
        ) : !data ? (
          <div className="flex items-center gap-8 text-[14px] leading-[20px] text-ink-soft" role="status">
            <span className="fo-spinner" aria-hidden="true" />
            Loading metrics
          </div>
        ) : (
          <div className="flex flex-col gap-32">
            <div className="fo-stats">
              <div className="fo-stat">
                <span className="fo-stat-label">Within ±1 week, model{isSyntheticLabels ? " (synthetic labels)" : ""}</span>
                <span className="fo-stat-figure text-spot tabular-nums">{formatPct(modelWithin1Wk)}</span>
                <span className="fo-stat-delta">vs {formatPct(baseWithin1Wk)} for the schedule</span>
              </div>
              <div className="fo-stat">
                <span className="fo-stat-label">Mean absolute error, model{isSyntheticLabels ? " (synthetic labels)" : ""}</span>
                <span className="fo-stat-figure tabular-nums">{modelMae !== null ? `${modelMae.toFixed(1)} d` : "—"}</span>
                <span className="fo-stat-delta">vs {baseMae !== null ? `${baseMae.toFixed(1)} d` : "—"} for the schedule</span>
              </div>
              <div className="fo-stat">
                <span className="fo-stat-label">80% interval coverage</span>
                <span className="fo-stat-figure tabular-nums">{formatPct(intervalCoverage)}</span>
                <span className="fo-stat-delta">target 80%</span>
              </div>
              <div className="fo-stat">
                <span className="fo-stat-label">Fields evaluated</span>
                <span className="fo-stat-figure tabular-nums">{m?.n_fields ?? "—"}</span>
                <span className="fo-stat-delta">target 100+</span>
              </div>
            </div>

            <div className="fo-table-wrap">
              <table className="fo-table">
                <caption>Model against baseline, all fields</caption>
                <thead>
                  <tr>
                    <th>Method</th>
                    <th className="fo-num">Within ±1 week</th>
                    <th className="fo-num">MAE</th>
                    <th className="fo-num">80% interval coverage</th>
                    <th className="fo-num">Fields</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="fo-table-key">{m?.model_name ?? m?.model?.name ?? "KapniSetu SAR model"}</td>
                    <td className="fo-num text-ink">{formatPct(modelWithin1Wk)}</td>
                    <td className="fo-num">{modelMae !== null ? `${modelMae.toFixed(2)} d` : "—"}</td>
                    <td className="fo-num">{formatPct(intervalCoverage)}</td>
                    <td className="fo-num">{m?.n_fields ?? "—"}</td>
                  </tr>
                  <tr>
                    <td>{m?.baseline_name ?? m?.baseline?.name ?? "Planting-date schedule"}</td>
                    <td className="fo-num">{formatPct(baseWithin1Wk)}</td>
                    <td className="fo-num">{baseMae !== null ? `${baseMae.toFixed(2)} d` : "—"}</td>
                    <td className="fo-num fo-cell-empty">—</td>
                    <td className="fo-num">{m?.n_fields ?? "—"}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {seasonEntries.length > 0 && (
              <div className="fo-table-wrap">
                <table className="fo-table">
                  <caption>By planting season</caption>
                  <thead>
                    <tr>
                      <th>Season</th>
                      <th className="fo-num">Fields</th>
                      <th className="fo-num">Model ±1 wk</th>
                      <th className="fo-num">Model MAE</th>
                      <th className="fo-num">Baseline ±1 wk</th>
                      <th className="fo-num">Baseline MAE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seasonEntries.map(([season, sm]) => (
                      <tr key={season}>
                        <td className="fo-table-key">{season}</td>
                        <td className="fo-num">{sm.n}</td>
                        <td className="fo-num text-ink">{formatPct(sm.model_within_1_week_rate)}</td>
                        <td className="fo-num">{sm.model_mae_days.toFixed(2)} d</td>
                        <td className="fo-num">{formatPct(sm.baseline_within_1_week_rate)}</td>
                        <td className="fo-num">{sm.baseline_mae_days.toFixed(2)} d</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {m?.notes && <p className="meta m-0 text-ink-faint">{m.notes}</p>}
          </div>
        )}
      </section>

      <section aria-labelledby="honesty-heading" className="flex flex-col gap-24 rounded-md bg-spot-wash p-24 sm:p-32">
        <div className="flex flex-wrap items-center gap-12">
          <h2 id="honesty-heading" className="display-xs m-0 text-ink">
            What is real and what is synthetic
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-32 md:grid-cols-2">
          <div className="flex flex-col gap-12">
            <h3 className="title m-0 text-ink">Real in this prototype</h3>
            <ul className="m-0 flex list-disc flex-col gap-8 pl-20 text-[14px] leading-[20px] text-ink-soft marker:text-ink-faint">
              <li>
                Sentinel-1 C-band RTC backscatter (VV, VH, VH/VV, relative orbit 136 descending) for all 120 fields,
                65 passes each.
                <Fn n={1} />
              </li>
              <li>
                Field locations chosen from ESA WorldCover cropland that stays green in dry-season Sentinel-2 imagery,
                named with OpenStreetMap village and taluka names.
                <Fn n={3} />
                <Fn n={4} />
              </li>
              <li>
                Esri World Imagery basemap and Turf polygon areas.
                <Fn n={5} />
              </li>
              <li>Browser GPS boundary capture and local Brix entry, stored in localStorage.</li>
            </ul>
          </div>
          <div className="flex flex-col gap-12">
            <h3 className="title m-0 flex items-center gap-8 text-ink">
              Synthetic in this milestone <SyntheticBadge />
            </h3>
            <ul className="m-0 flex list-disc flex-col gap-8 pl-20 text-[14px] leading-[20px] text-ink-soft marker:text-ink-faint">
              <li>
                Partner factory refractometer (Brix) readings and ground-truth ripe dates are not collected yet. They
                are marked <code className="code">synthetic: true</code> and{" "}
                <code className="code">synthetic_labels: true</code>.
              </li>
              <li>
                Field boundaries are approximate rectangles inside real cropland. Farmer, planting date, season and
                variety are marked <code className="code">synthetic: true</code>.
              </li>
              <li>NISAR data is not ingested yet. SMS sending needs a gateway integration.</li>
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="refs-heading" className="flex flex-col gap-12">
        <h2 id="refs-heading" className="title m-0 text-ink">
          Sources
        </h2>
        <ol className="fo-sources">
          {SOURCES.map((src) => (
            <li key={src.n} id={`source-${src.n}`} className="fo-source">
              <span className="fo-source-n">{src.n}</span>
              <a href={src.href} target="_blank" rel="noopener noreferrer" className="fo-source-title">
                {src.title}
              </a>
              <span className="fo-source-domain">{src.domain}</span>
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}
