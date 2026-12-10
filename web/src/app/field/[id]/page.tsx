"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, MessageSquare, Plus, Trash2 } from "lucide-react";
import { BrixChart, SarBackscatterChart } from "@/components/FieldCharts";
import { FieldMap } from "@/components/FieldMap";
import { PredictionIntervalBar } from "@/components/PredictionIntervalBar";
import { StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { loadFieldDetail } from "@/lib/data";
import {
  diffDays,
  formatDeltaDays,
  formatFullDate,
  googleMapsDirectionsUrl,
} from "@/lib/dates";
import { buildEnglishSms, buildMarathiSms, countSmsSegments } from "@/lib/sms";
import {
  addLocalBrixReading,
  deleteLocalBrixReading,
  getLocalBrixReadings,
} from "@/lib/storage";
import type { BrixReading, FieldDetailDataset } from "@/lib/types";

export default function FieldDetailPage() {
  const params = useParams<{ id: string }>();
  const fieldId = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";

  const [detail, setDetail] = useState<FieldDetailDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localReadings, setLocalReadings] = useState<BrixReading[]>([]);
  const [showAddBrix, setShowAddBrix] = useState(false);
  const [brixDate, setBrixDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [brixValue, setBrixValue] = useState("18.0");
  const [brixError, setBrixError] = useState<string | null>(null);
  const [showSmsPreview, setShowSmsPreview] = useState(false);

  useEffect(() => {
    if (!fieldId) return;
    let active = true;
    loadFieldDetail(fieldId)
      .then((res) => {
        if (active) {
          setDetail(res);
          setLocalReadings(getLocalBrixReadings(fieldId));
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load field");
      });
    return () => {
      active = false;
    };
  }, [fieldId]);

  const combinedReadings = useMemo(() => {
    const base = detail?.brix?.readings ?? [];
    return [...base, ...localReadings].sort((a, b) => a.date.localeCompare(b.date));
  }, [detail, localReadings]);

  const handleAddBrix = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(brixValue);
    if (!brixDate || Number.isNaN(num) || num < 5 || num > 28) {
      setBrixError("Enter a valid Brix reading between 5.0 and 28.0.");
      return;
    }
    setBrixError(null);
    const next = addLocalBrixReading(fieldId, brixDate, num);
    setLocalReadings(next);
    setShowAddBrix(false);
  };

  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6">
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          Loading field {fieldId}...
        </div>
      </div>
    );
  }

  if (!detail.field) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-3 py-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Harvest board
        </Link>
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">
          Field <span className="font-mono font-semibold">{fieldId}</span> was not found in{" "}
          {detail.usingFixtures ? "fixtures" : "/data/fields.geojson"}.
        </div>
      </div>
    );
  }

  const field = detail.field;
  const { prediction, properties } = field;
  const cuttingLevel = detail.brix?.cutting_level_brix ?? 18.0;
  const isBrixSynthetic = Boolean(detail.brix?.synthetic || detail.usingFixtures);
  const isTsSynthetic = Boolean(detail.timeseries?.synthetic || detail.usingFixtures);
  const [lon, lat] = field.centroid;

  const minDate = [prediction.p10, prediction.baseline_ripe_date].sort()[0];
  const maxDate = [prediction.p90, prediction.baseline_ripe_date].sort().slice(-1)[0];
  const padStart = minDate;
  const padEnd = maxDate;

  const englishSms = buildEnglishSms(field);
  const marathiSms = buildMarathiSms(field);
  const engMeta = countSmsSegments(englishSms);
  const marMeta = countSmsSegments(marathiSms);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Harvest board
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddBrix((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add refractometer reading
          </button>
          <button
            type="button"
            onClick={() => setShowSmsPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Preview farmer SMS
          </button>
        </div>
      </div>

      {/* Header summary card */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-[var(--text)]">
                <span className="font-mono">#{prediction.rank}</span> {properties.name} (
                <span className="font-mono">{field.id}</span>)
              </h1>
              <StatusBadge status={prediction.status} />
              {field.synthetic && <SyntheticBadge />}
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {properties.village}, {properties.taluka} · {properties.farmer} · {properties.area_ha} ha
            </p>
          </div>

          <a
            href={googleMapsDirectionsUrl(lon, lat)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:opacity-85"
          >
            Google Maps directions
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-3 rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text)]">
          <span className="font-medium">Why ranked here: </span>
          {prediction.reason}
        </div>
      </section>

      {/* Optional Add Brix form */}
      {showAddBrix && (
        <section className="rounded border border-[var(--accent)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-semibold text-[var(--text)]">
            Record refractometer reading (saved in browser localStorage)
          </h2>
          <form onSubmit={handleAddBrix} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                Sample date
              </label>
              <input
                type="date"
                value={brixDate}
                onChange={(e) => setBrixDate(e.target.value)}
                required
                className="mt-1 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                Brix (°) — cutting level {cuttingLevel.toFixed(1)}°
              </label>
              <input
                type="number"
                step="0.1"
                min="5"
                max="28"
                value={brixValue}
                onChange={(e) => setBrixValue(e.target.value)}
                required
                className="mt-1 w-36 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm font-mono text-[var(--text)]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)]"
              >
                Save reading
              </button>
              <button
                type="button"
                onClick={() => setShowAddBrix(false)}
                className="rounded border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text)]"
              >
                Cancel
              </button>
            </div>
          </form>
          {brixError && <p className="mt-2 text-xs text-red-600">{brixError}</p>}
        </section>
      )}

      {/* Optional SMS preview */}
      {showSmsPreview && (
        <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Farmer SMS preview ({field.id})
            </h2>
            <Link
              href={`/sms?field=${encodeURIComponent(field.id)}`}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open full SMS composer
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text)]">Marathi</span>
                <span className="font-mono">
                  {marMeta.length} chars · {marMeta.segments} seg ({marMeta.encoding})
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{marathiSms}</p>
            </div>
            <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text)]">English</span>
                <span className="font-mono">
                  {engMeta.length} chars · {engMeta.segments} seg ({engMeta.encoding})
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{englishSms}</p>
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Preview only — sending requires an SMS gateway (next step).
          </p>
        </section>
      )}

      {/* Map + Registration + Prediction interval */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FieldMap fields={[field]} selectedId={field.id} heightClass="h-[240px]" />
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text)]">Registration details</h2>
              {field.synthetic && <SyntheticBadge />}
            </div>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Season</dt>
                <dd className="font-medium text-[var(--text)]">{properties.season}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Planting date</dt>
                <dd className="font-mono text-[var(--text)]">
                  {formatFullDate(properties.planting_date)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Age (as of {detail.asOf})</dt>
                <dd className="font-mono text-[var(--text)]">{field.ageMonths} months</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Variety</dt>
                <dd className="font-medium text-[var(--text)]">{properties.variety}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Area</dt>
                <dd className="font-mono text-[var(--text)]">{properties.area_ha} ha</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Centroid (WGS84)</dt>
                <dd className="font-mono text-[var(--text)]">
                  {lat.toFixed(5)}, {lon.toFixed(5)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-sm font-semibold text-[var(--text)]">Ripeness prediction</h2>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Predicted ripe week</dt>
                <dd className="font-mono font-semibold text-[var(--text)]">
                  {formatFullDate(prediction.ripe_week_start)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">p50 median</dt>
                <dd className="font-mono text-[var(--text)]">{formatFullDate(prediction.p50)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Interval (p10 – p90)</dt>
                <dd className="font-mono text-[var(--text)]">
                  {formatFullDate(prediction.p10)} – {formatFullDate(prediction.p90)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Width / confidence</dt>
                <dd className="font-mono text-[var(--text)]">
                  ±{Math.round(diffDays(prediction.p10, prediction.p90) / 2)}d ·{" "}
                  {Math.round(prediction.confidence * 100)}%
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Planting-date baseline</dt>
                <dd className="font-mono text-[var(--text)]">
                  {formatFullDate(prediction.baseline_ripe_date)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Delta vs baseline</dt>
                <dd className="font-mono font-medium text-[var(--text)]">
                  {formatDeltaDays(field.deltaDaysVsBaseline)}
                </dd>
              </div>
            </dl>
            <div className="mt-3">
              <PredictionIntervalBar
                p10={prediction.p10}
                p50={prediction.p50}
                p90={prediction.p90}
                baselineDate={prediction.baseline_ripe_date}
                windowStart={padStart}
                windowEnd={padEnd}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sentinel-1 SAR chart */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Sentinel-1 radar backscatter (VV, VH, VH/VV)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {detail.timeseries?.source ?? "Sentinel-1 RTC"} ·{" "}
              {detail.timeseries?.points.length ?? 0} passes · Planting marker at{" "}
              {properties.planting_date}
            </p>
          </div>
          {isTsSynthetic ? (
            <SyntheticBadge label="Synthetic fixture SAR" />
          ) : (
            <span className="inline-flex items-center rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 whitespace-nowrap">
              Real Sentinel-1
            </span>
          )}
        </div>
        <SarBackscatterChart
          points={detail.timeseries?.points ?? []}
          plantingDate={properties.planting_date}
        />
      </section>

      {/* Brix chart + reading log */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Refractometer Brix readings vs cutting level ({cuttingLevel.toFixed(1)}°)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Radar cannot measure sugar directly; factory Brix readings calibrate and confirm harvest readiness.
            </p>
          </div>
          {isBrixSynthetic && <SyntheticBadge label="Synthetic Brix labels" />}
        </div>

        <BrixChart
          readings={combinedReadings}
          cuttingLevel={cuttingLevel}
          p10={prediction.p10}
          p50={prediction.p50}
          p90={prediction.p90}
          baselineDate={prediction.baseline_ripe_date}
        />

        {combinedReadings.length > 0 && (
          <div className="mt-3 overflow-x-auto border-t border-[var(--border)] pt-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[var(--text-muted)]">
                  <th className="py-1 pr-3 font-medium">Date</th>
                  <th className="py-1 pr-3 font-medium">Brix (°)</th>
                  <th className="py-1 pr-3 font-medium">Source</th>
                  <th className="py-1 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {combinedReadings.map((r, i) => (
                  <tr key={r.localId ?? `${r.date}-${i}`}>
                    <td className="py-1.5 pr-3 font-mono">{r.date}</td>
                    <td className="py-1.5 pr-3 font-mono font-semibold">
                      {r.brix.toFixed(1)}°
                    </td>
                    <td className="py-1.5 pr-3">
                      {r.local ? (
                        <span className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px]">
                          Staff entry (localStorage)
                        </span>
                      ) : isBrixSynthetic ? (
                        <SyntheticBadge />
                      ) : (
                        <span className="text-[var(--text-muted)]">Factory record</span>
                      )}
                    </td>
                    <td className="py-1.5 text-right">
                      {r.local && r.localId ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLocalReadings(deleteLocalBrixReading(field.id, r.localId!))
                          }
                          aria-label={`Delete reading from ${r.date}`}
                          className="inline-flex items-center gap-1 text-red-700 hover:underline dark:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
