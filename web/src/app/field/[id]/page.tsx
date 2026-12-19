"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, MessageSquare, Plus, Trash2 } from "lucide-react";
import { BrixChart, SarBackscatterChart } from "@/components/FieldCharts";
import { FieldMap } from "@/components/FieldMap";
import { PredictionIntervalBar } from "@/components/PredictionIntervalBar";
import { SmsPreview } from "@/components/SmsPreview";
import { StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { DefRow, ErrorNotice, Loading, Page, Panel, PanelHead, iconProps } from "@/components/folio";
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
      <Page>
        <ErrorNotice title={`Field ${fieldId} did not load`}>{error}. Go back to the harvest board and try again.</ErrorNotice>
      </Page>
    );
  }

  if (!detail) {
    return <Loading>Loading field {fieldId}</Loading>;
  }

  if (!detail.field) {
    return (
      <Page className="flex flex-col gap-24">
        <Link href="/" className="fo-btn fo-btn--ghost fo-btn--sm self-start">
          <ArrowLeft {...iconProps} />
          Harvest board
        </Link>
        <div className="fo-empty rounded-md bg-well">
          <p className="fo-empty-title">Field not found</p>
          <p className="fo-empty-body">
            {fieldId} is not in {detail.usingFixtures ? "the fixtures" : "/data/fields.geojson"}. Check the ID on the
            harvest board.
          </p>
        </div>
      </Page>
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
    <Page className="flex flex-col gap-32">
      <div className="flex flex-col gap-20">
        <Link href="/" className="fo-btn fo-btn--ghost fo-btn--sm -ml-12 self-start">
          <ArrowLeft {...iconProps} />
          Harvest board
        </Link>

        <header className="flex flex-col gap-20 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-8">
            <p className="meta m-0 text-ink-faint">
              Rank {prediction.rank} · {field.id}
            </p>
            <div className="flex flex-wrap items-center gap-12">
              <h1 className="display-s m-0 text-ink">{properties.name}</h1>
              <StatusBadge status={prediction.status} />
              {field.synthetic && <SyntheticBadge />}
            </div>
            <p className="m-0 text-[16px] leading-[24px] text-ink-soft">
              {properties.village}, {properties.taluka} · {properties.farmer} · {properties.area_ha} ha
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-8">
            <a
              href={googleMapsDirectionsUrl(lon, lat)}
              target="_blank"
              rel="noopener noreferrer"
              className="fo-btn fo-btn--ghost"
            >
              Get directions
              <ExternalLink {...iconProps} />
            </a>
            <button
              type="button"
              onClick={() => setShowSmsPreview((v) => !v)}
              aria-expanded={showSmsPreview}
              className="fo-btn"
            >
              <MessageSquare {...iconProps} />
              Preview farmer SMS
            </button>
            <button
              type="button"
              onClick={() => setShowAddBrix((v) => !v)}
              aria-expanded={showAddBrix}
              className="fo-btn fo-btn--primary"
            >
              <Plus {...iconProps} />
              Add Brix reading
            </button>
          </div>
        </header>

        <div className="fo-callout">
          <div className="fo-callout-text">
            <p className="fo-callout-title">Why it is ranked here</p>
            <p className="fo-callout-body">{prediction.reason}</p>
          </div>
        </div>
      </div>

      {showAddBrix && (
        <section className="rounded-md bg-paper-raised p-24 shadow-[var(--shadow-ring)]" aria-labelledby="add-brix">
          <PanelHead
            title={<span id="add-brix">Record a refractometer reading</span>}
            meta="Saved in this browser (localStorage). Export from the register page."
          />
          <form onSubmit={handleAddBrix} className="mt-20 flex flex-col gap-16 sm:flex-row sm:items-end">
            <div className="fo-field">
              <label className="fo-label" htmlFor="brix-date">
                Sample date
              </label>
              <input
                id="brix-date"
                type="date"
                value={brixDate}
                onChange={(e) => setBrixDate(e.target.value)}
                required
                className="fo-input sm:w-[176px]"
              />
            </div>
            <div className="fo-field">
              <label className="fo-label" htmlFor="brix-value">
                Brix (°) <span className="fo-label-hint">cutting level {cuttingLevel.toFixed(1)}°</span>
              </label>
              <input
                id="brix-value"
                type="number"
                step="0.1"
                min="5"
                max="28"
                value={brixValue}
                onChange={(e) => setBrixValue(e.target.value)}
                required
                aria-invalid={brixError ? true : undefined}
                className="fo-input font-mono tabular-nums sm:w-[176px]"
              />
            </div>
            <div className="flex gap-8">
              <button type="submit" className="fo-btn fo-btn--primary">
                Save reading
              </button>
              <button type="button" onClick={() => setShowAddBrix(false)} className="fo-btn fo-btn--ghost">
                Cancel
              </button>
            </div>
          </form>
          {brixError && <p className="fo-help fo-help--error mt-8">{brixError}</p>}
        </section>
      )}

      {showSmsPreview && (
        <Panel aria-labelledby="sms-preview" className="flex flex-col gap-20">
          <PanelHead
            title={<span id="sms-preview">Farmer SMS preview</span>}
            meta={`${field.id} · ${properties.farmer}`}
            end={
              <Link href={`/sms?field=${encodeURIComponent(field.id)}`} className="fo-link text-[14px] leading-[20px]">
                Open the SMS composer
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-16 md:grid-cols-2">
            <SmsPreview lang="मराठी · Marathi" meta={marMeta} text={marathiSms} marathi />
            <SmsPreview lang="English" meta={engMeta} text={englishSms} />
          </div>
          <p className="meta m-0 text-ink-faint">Preview only. Sending needs an SMS gateway, the next step.</p>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-24 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FieldMap fields={[field]} selectedId={field.id} heightClass="h-[280px]" />
        </div>

        <div className="grid grid-cols-1 gap-24 sm:grid-cols-2 lg:col-span-7">
          <Panel className="flex flex-col gap-12">
            <PanelHead title="Registration" end={field.synthetic && <SyntheticBadge />} />
            <dl className="m-0">
              <DefRow term="Season">{properties.season}</DefRow>
              <DefRow term="Planting date">{formatFullDate(properties.planting_date)}</DefRow>
              <DefRow term={`Age on ${formatFullDate(detail.asOf)}`}>{field.ageMonths} months</DefRow>
              <DefRow term="Variety">{properties.variety}</DefRow>
              <DefRow term="Area">{properties.area_ha} ha</DefRow>
              <DefRow term="Centroid (WGS84)">
                <span className="font-mono text-[12px] leading-[16px]">
                  {lat.toFixed(5)}, {lon.toFixed(5)}
                </span>
              </DefRow>
            </dl>
          </Panel>

          <Panel className="flex flex-col gap-12">
            <PanelHead title="Ripeness prediction" meta={`${Math.round(prediction.confidence * 100)}% confidence`} />
            <div className="flex flex-col gap-4">
              <span className="text-[13px] leading-[20px] text-ink-soft">Predicted ripe week</span>
              <span className="font-serif text-[36px] leading-[40px] text-spot">
                {formatFullDate(prediction.ripe_week_start)}
              </span>
            </div>
            <dl className="m-0">
              <DefRow term="p50 median">{formatFullDate(prediction.p50)}</DefRow>
              <DefRow term="Interval p10 – p90">
                {formatFullDate(prediction.p10)} – {formatFullDate(prediction.p90)}
              </DefRow>
              <DefRow term="Half-width">±{Math.round(diffDays(prediction.p10, prediction.p90) / 2)} d</DefRow>
              <DefRow term="Planting-date baseline">{formatFullDate(prediction.baseline_ripe_date)}</DefRow>
              <DefRow term="Δ vs baseline">
                <span className="font-mono">{formatDeltaDays(field.deltaDaysVsBaseline)}</span>
              </DefRow>
            </dl>
            <PredictionIntervalBar
              p10={prediction.p10}
              p50={prediction.p50}
              p90={prediction.p90}
              baselineDate={prediction.baseline_ripe_date}
              windowStart={padStart}
              windowEnd={padEnd}
            />
          </Panel>
        </div>
      </div>

      <Panel className="flex flex-col gap-20">
        <PanelHead
          title="Sentinel-1 radar backscatter"
          meta={`${detail.timeseries?.source ?? "Sentinel-1 RTC"} · ${detail.timeseries?.points.length ?? 0} passes · planted ${formatFullDate(properties.planting_date)}`}
          end={
            isTsSynthetic ? (
              <SyntheticBadge label="Synthetic fixture radar" />
            ) : (
              <span className="fo-badge fo-badge--positive">
                <span className="fo-dot" aria-hidden="true" />
                Real Sentinel-1
              </span>
            )
          }
        />
        <SarBackscatterChart points={detail.timeseries?.points ?? []} plantingDate={properties.planting_date} />
      </Panel>

      <Panel className="flex flex-col gap-20">
        <PanelHead
          title={`Brix readings against the ${cuttingLevel.toFixed(1)}° cutting level`}
          meta="Radar cannot measure sugar. Factory refractometer readings decide ripeness and correct the model."
          end={isBrixSynthetic && <SyntheticBadge label="Synthetic Brix labels" />}
        />

        <BrixChart
          readings={combinedReadings}
          cuttingLevel={cuttingLevel}
          p10={prediction.p10}
          p50={prediction.p50}
          p90={prediction.p90}
          baselineDate={prediction.baseline_ripe_date}
        />

        {combinedReadings.length > 0 && (
          <div className="fo-table-wrap">
            <table className="fo-table fo-table--compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="fo-num">Brix (°)</th>
                  <th>Source</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {combinedReadings.map((r, i) => (
                  <tr key={r.localId ?? `${r.date}-${i}`}>
                    <td className="tabular-nums">{formatFullDate(r.date)}</td>
                    <td className="fo-num fo-table-key">{r.brix.toFixed(1)}</td>
                    <td>
                      {r.local ? (
                        <span className="fo-badge">Staff entry · this browser</span>
                      ) : isBrixSynthetic ? (
                        <SyntheticBadge />
                      ) : (
                        <span>Factory record</span>
                      )}
                    </td>
                    <td className="text-right">
                      {r.local && r.localId ? (
                        <button
                          type="button"
                          onClick={() => setLocalReadings(deleteLocalBrixReading(field.id, r.localId!))}
                          aria-label={`Delete reading from ${r.date}`}
                          className="fo-btn fo-btn--ghost fo-btn--sm text-negative"
                        >
                          <Trash2 {...iconProps} />
                          Delete
                        </button>
                      ) : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </Page>
  );
}
