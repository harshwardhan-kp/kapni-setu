"use client";

import area from "@turf/area";
import { polygon } from "@turf/helpers";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, ChevronDown, Download, LocateFixed, MapPin, RotateCcw, Trash2 } from "lucide-react";
import {
  BoundaryCaptureMap,
  type CornerPoint,
} from "@/components/BoundaryCaptureMap";
import {
  buildRegistrationsGeoJSON,
  deletePendingRegistration,
  getPendingRegistrations,
  savePendingRegistration,
} from "@/lib/storage";
import type { FieldSeason, PendingRegistration } from "@/lib/types";
import { formatFullDate } from "@/lib/dates";
import { Page, PageHeader, Panel, PanelHead, Segmented, iconProps } from "@/components/folio";

export default function RegisterFieldPage() {
  const [farmer, setFarmer] = useState("");
  const [phone, setPhone] = useState("");
  const [village, setVillage] = useState("");
  const [taluka, setTaluka] = useState("Baramati");
  const [season, setSeason] = useState<FieldSeason>("Adsali");
  const [plantingDate, setPlantingDate] = useState("2026-08-01");
  const [variety, setVariety] = useState("Co 86032");

  const [captureMode, setCaptureMode] = useState<"gps" | "map">("gps");
  const [corners, setCorners] = useState<CornerPoint[]>([]);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [lastAccuracyM, setLastAccuracyM] = useState<number | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [focusCenter, setFocusCenter] = useState<[number, number] | null>(null);

  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [pendingOverride, setPendingOverride] = useState<PendingRegistration[] | null>(null);
  const pending = useMemo(
    () => (pendingOverride !== null ? pendingOverride : hydrated ? getPendingRegistrations() : []),
    [pendingOverride, hydrated]
  );
  const [formMsg, setFormMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const computedAreaHa = useMemo(() => {
    if (corners.length < 3) return 0;
    try {
      const ring = corners.map((c) => [c.lon, c.lat]);
      ring.push(ring[0]);
      const sqm = area(polygon([ring]));
      return +(sqm / 10000).toFixed(3);
    } catch {
      return 0;
    }
  }, [corners]);

  const handleAddCornerGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Geolocation is not available in this browser. Switch to Tap on map.");
      return;
    }
    setGpsBusy(true);
    setGpsStatus("Reading GPS position...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const lon = +pos.coords.longitude.toFixed(6);
        const lat = +pos.coords.latitude.toFixed(6);
        const acc = Math.round(pos.coords.accuracy);
        setLastAccuracyM(acc);
        setCorners((prev) => [...prev, { lon, lat, accuracyM: acc }]);
        setFocusCenter([lon, lat]);
        setGpsStatus(`Corner captured (accuracy ±${acc} m).`);
      },
      (err) => {
        setGpsBusy(false);
        setGpsStatus(`GPS error: ${err.message}. You can switch to Tap on map.`);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleCenterOnMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Geolocation is not available in this browser.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const lon = +pos.coords.longitude.toFixed(6);
        const lat = +pos.coords.latitude.toFixed(6);
        setLastAccuracyM(Math.round(pos.coords.accuracy));
        setFocusCenter([lon, lat]);
        setGpsStatus(`Centered map on current GPS (±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => {
        setGpsBusy(false);
        setGpsStatus(`GPS error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmer.trim() || !village.trim() || !plantingDate) {
      setFormMsg({ type: "err", text: "Farmer name, village, and planting date are required." });
      return;
    }
    if (corners.length < 3 || computedAreaHa <= 0) {
      setFormMsg({
        type: "err",
        text: "Capture at least 3 boundary corners so area can be computed.",
      });
      return;
    }

    const ring = corners.map((c) => [c.lon, c.lat]);
    ring.push(ring[0]);
    const id = `REG-${String(pending.length + 1).padStart(3, "0")}`;

    const reg: PendingRegistration = {
      id,
      name: `Field ${id}`,
      farmer: farmer.trim(),
      phone: phone.trim(),
      village: village.trim(),
      taluka: taluka.trim() || "Baramati",
      season,
      planting_date: plantingDate,
      variety: variety.trim() || "Co 86032",
      area_ha: +computedAreaHa.toFixed(2),
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
      capture_mode: captureMode,
      created_at: new Date().toISOString(),
      synthetic: false,
    };

    const next = savePendingRegistration(reg);
    setPendingOverride(next);
    setFarmer("");
    setPhone("");
    setCorners([]);
    setFormMsg({
      type: "ok",
      text: `Saved ${reg.id} (${reg.area_ha} ha) to browser storage. Export GeoJSON to pass to the pipeline.`,
    });
  };

  const handleExportGeoJSON = () => {
    const fc = buildRegistrationsGeoJSON(pending);
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kapni-setu-registrations.geojson";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Page className="flex max-w-[1200px] flex-col gap-32">
      <PageHeader
        title="Register a cane field"
        dek="Walk the field corners with phone GPS, or tap them on satellite imagery. Registrations stay in this browser until you export them as GeoJSON for the pipeline."
      />

      <div className="grid grid-cols-1 gap-24 lg:grid-cols-12">
        <Panel className="flex flex-col gap-16 lg:col-span-7" aria-labelledby="step-boundary">
          <div className="flex flex-wrap items-start justify-between gap-12">
            <div className="flex flex-col gap-4">
              <span className="meta text-ink-faint">Step 1 of 2</span>
              <h2 id="step-boundary" className="fo-card-title">
                Field boundary
              </h2>
            </div>
            <Segmented
              label="Capture method"
              value={captureMode}
              onChange={setCaptureMode}
              options={[
                { value: "gps", label: "Walk corners (GPS)" },
                { value: "map", label: "Tap on map" },
              ]}
            />
          </div>

          <BoundaryCaptureMap
            corners={corners}
            tapEnabled={captureMode === "map"}
            onAddCorner={(pt) => {
              setCorners((prev) => [...prev, pt]);
              setFormMsg(null);
            }}
            focusCenter={focusCenter}
          />

          <div className="flex flex-wrap items-center gap-8">
            {captureMode === "gps" ? (
              <button
                type="button"
                onClick={handleAddCornerGps}
                disabled={gpsBusy}
                aria-busy={gpsBusy}
                className="fo-btn fo-btn--primary fo-btn--lg"
              >
                {gpsBusy ? <span className="fo-spinner" aria-hidden="true" /> : <MapPin {...iconProps} />}
                {gpsBusy ? "Reading GPS" : "Add corner here"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCenterOnMe}
                disabled={gpsBusy}
                aria-busy={gpsBusy}
                className="fo-btn fo-btn--lg"
              >
                {gpsBusy ? <span className="fo-spinner" aria-hidden="true" /> : <LocateFixed {...iconProps} />}
                Centre on my GPS
              </button>
            )}
            <button
              type="button"
              onClick={() => setCorners((prev) => prev.slice(0, -1))}
              disabled={corners.length === 0}
              className="fo-btn fo-btn--ghost fo-btn--lg"
            >
              <RotateCcw {...iconProps} />
              Undo corner
            </button>
            <button
              type="button"
              onClick={() => setCorners([])}
              disabled={corners.length === 0}
              className="fo-btn fo-btn--ghost fo-btn--lg"
            >
              Clear corners
            </button>
          </div>

          <dl className="m-0 grid grid-cols-1 divide-y divide-rule overflow-hidden rounded-sm bg-paper-raised shadow-[var(--shadow-ring)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Readout label="Corners">{corners.length}</Readout>
            <Readout label="Area">
              {computedAreaHa > 0 ? (
                <>
                  {computedAreaHa.toFixed(2)} ha{" "}
                  <span className="meta text-ink-faint">{(computedAreaHa * 2.471).toFixed(2)} ac</span>
                </>
              ) : (
                <span className="text-[14px] leading-[20px] text-ink-faint">Needs 3 corners</span>
              )}
            </Readout>
            <Readout label="GPS accuracy">{lastAccuracyM !== null ? `±${lastAccuracyM} m` : "—"}</Readout>
          </dl>

          {gpsStatus && (
            <p className="fo-help" role="status">
              {gpsStatus}
            </p>
          )}
        </Panel>

        <Panel className="lg:col-span-5" aria-labelledby="step-details">
          <div className="flex flex-col gap-4">
            <span className="meta text-ink-faint">Step 2 of 2</span>
            <h2 id="step-details" className="fo-card-title">
              Cane and farmer details
            </h2>
          </div>
          <form onSubmit={handleSave} className="mt-20 flex flex-col gap-16">
            <Field id="reg-farmer" label="Farmer name" required>
              <input
                id="reg-farmer"
                type="text"
                required
                value={farmer}
                onChange={(e) => setFarmer(e.target.value)}
                placeholder="Suresh Pawar"
                className="fo-input fo-input--lg"
              />
            </Field>

            <Field id="reg-phone" label="Mobile for SMS" hint="10 digits">
              <input
                id="reg-phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98220 12345"
                className="fo-input fo-input--lg font-mono"
              />
            </Field>

            <div className="grid grid-cols-2 gap-12">
              <Field id="reg-village" label="Village" required>
                <input
                  id="reg-village"
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Malegaon Bk"
                  className="fo-input fo-input--lg"
                />
              </Field>
              <Field id="reg-taluka" label="Taluka">
                <input
                  id="reg-taluka"
                  type="text"
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  className="fo-input fo-input--lg"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-12">
              <Field id="reg-season" label="Season" required>
                <div className="fo-control">
                  <select
                    id="reg-season"
                    value={season}
                    onChange={(e) => setSeason(e.target.value as FieldSeason)}
                    className="fo-input fo-input--lg fo-select appearance-none"
                  >
                    <option value="Adsali">Adsali, 16–18 mo</option>
                    <option value="Pre-seasonal">Pre-seasonal, 14–15 mo</option>
                    <option value="Suru">Suru, 12 mo</option>
                  </select>
                  <ChevronDown {...iconProps} className="fo-icon fo-select-chevron" />
                </div>
              </Field>
              <Field id="reg-planted" label="Planting date" required>
                <input
                  id="reg-planted"
                  type="date"
                  required
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  className="fo-input fo-input--lg"
                />
              </Field>
            </div>

            <Field id="reg-variety" label="Variety">
              <input
                id="reg-variety"
                type="text"
                list="cane-varieties"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                className="fo-input fo-input--lg"
              />
              <datalist id="cane-varieties">
                <option value="Co 86032" />
                <option value="CoM 0265" />
                <option value="CoVSI 9805" />
                <option value="Co 92005" />
                <option value="MS 10001" />
              </datalist>
            </Field>

            {formMsg && (
              <div
                role={formMsg.type === "err" ? "alert" : "status"}
                className={`fo-callout ${formMsg.type === "ok" ? "fo-callout--positive" : "fo-callout--negative"}`}
              >
                {formMsg.type === "ok" ? <CircleCheck {...iconProps} /> : <CircleAlert {...iconProps} />}
                <div className="fo-callout-text">
                  <p className="fo-callout-body text-ink">{formMsg.text}</p>
                </div>
              </div>
            )}

            <button type="submit" className="fo-btn fo-btn--primary fo-btn--lg w-full">
              Save registration
            </button>
          </form>
        </Panel>
      </div>

      <Panel aria-labelledby="pending-heading" className="flex flex-col gap-20">
        <PanelHead
          title={
            <span id="pending-heading">
              Saved on this device <span className="meta text-ink-faint">{pending.length}</span>
            </span>
          }
          meta="Stored in this browser. Export GeoJSON to add them to the pipeline."
          end={
            <button
              type="button"
              onClick={handleExportGeoJSON}
              disabled={pending.length === 0}
              className="fo-btn"
            >
              <Download {...iconProps} />
              Export GeoJSON
            </button>
          }
        />

        {pending.length === 0 ? (
          <p className="m-0 text-[14px] leading-[20px] text-ink-soft">
            Nothing saved yet. Registrations you save appear here.
          </p>
        ) : (
          <div className="fo-table-wrap">
            <table className="fo-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Farmer</th>
                  <th>Village</th>
                  <th>Season</th>
                  <th>Planted</th>
                  <th className="fo-num">Area</th>
                  <th>Captured by</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((reg) => (
                  <tr key={reg.id}>
                    <td className="fo-table-key font-mono text-[13px]">{reg.id}</td>
                    <td className="py-12">
                      <div className="text-ink">{reg.farmer}</div>
                      {reg.phone && <div className="meta text-ink-faint">{reg.phone}</div>}
                    </td>
                    <td>
                      {reg.village}, {reg.taluka}
                    </td>
                    <td>{reg.season}</td>
                    <td className="whitespace-nowrap tabular-nums">{formatFullDate(reg.planting_date)}</td>
                    <td className="fo-num whitespace-nowrap">{reg.area_ha} ha</td>
                    <td className="meta">{reg.capture_mode === "gps" ? "GPS walk" : "Map taps"}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setPendingOverride(deletePendingRegistration(reg.id))}
                        aria-label={`Delete ${reg.id}`}
                        className="fo-btn fo-btn--ghost fo-btn--sm text-negative"
                      >
                        <Trash2 {...iconProps} />
                        Delete
                      </button>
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

function Field({
  id,
  label,
  hint,
  required = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fo-field">
      <label htmlFor={id} className="fo-label">
        <span>{label}</span>
        <span className="fo-label-hint">{required ? "Required" : hint ?? "Optional"}</span>
      </label>
      {children}
    </div>
  );
}

function Readout({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-16 py-12">
      <dt className="meta text-ink-faint">{label}</dt>
      <dd className="m-0 text-[16px] font-medium leading-[24px] text-ink tabular-nums">{children}</dd>
    </div>
  );
}
