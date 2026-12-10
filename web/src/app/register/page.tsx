"use client";

import area from "@turf/area";
import { polygon } from "@turf/helpers";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Download, LocateFixed, MapPin, RotateCcw, Trash2 } from "lucide-react";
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
    <div className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-lg font-semibold text-[var(--text)]">Register sugarcane field</h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Phone-first cane registration. Walk the field corners with phone GPS or tap the corners on
          satellite imagery. Saved locally in this browser until exported as GeoJSON.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Boundary capture */}
        <section className="lg:col-span-7 space-y-3 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text)]">1. Field boundary</h2>
            <div className="inline-flex rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCaptureMode("gps")}
                className={`rounded px-2.5 py-1 font-medium ${
                  captureMode === "gps"
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Walk corners (GPS)
              </button>
              <button
                type="button"
                onClick={() => setCaptureMode("map")}
                className={`rounded px-2.5 py-1 font-medium ${
                  captureMode === "map"
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Tap on map
              </button>
            </div>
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

          <div className="flex flex-wrap items-center gap-2">
            {captureMode === "gps" ? (
              <button
                type="button"
                onClick={handleAddCornerGps}
                disabled={gpsBusy}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-60"
              >
                <MapPin className="h-4 w-4" />
                {gpsBusy ? "Getting GPS..." : "Add corner here"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCenterOnMe}
                disabled={gpsBusy}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--text)]"
              >
                <LocateFixed className="h-4 w-4" />
                Center on my GPS
              </button>
            )}

            <button
              type="button"
              onClick={() => setCorners((prev) => prev.slice(0, -1))}
              disabled={corners.length === 0}
              className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text)] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo corner
            </button>

            <button
              type="button"
              onClick={() => setCorners([])}
              disabled={corners.length === 0}
              className="rounded border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)] disabled:opacity-40"
            >
              Clear
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 text-xs">
            <div>
              <div className="text-[var(--text-muted)]">Corners</div>
              <div className="font-mono font-semibold text-[var(--text)]">{corners.length}</div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Area (Turf)</div>
              <div className="font-mono font-semibold text-[var(--text)]">
                {computedAreaHa > 0
                  ? `${computedAreaHa.toFixed(2)} ha (${(computedAreaHa * 2.471).toFixed(2)} ac)`
                  : "Need 3+ corners"}
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">GPS accuracy</div>
              <div className="font-mono font-semibold text-[var(--text)]">
                {lastAccuracyM !== null ? `±${lastAccuracyM} m` : "—"}
              </div>
            </div>
          </div>

          {gpsStatus && <p className="text-xs text-[var(--text-muted)]">{gpsStatus}</p>}
        </section>

        {/* Registration details form */}
        <section className="lg:col-span-5 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-semibold text-[var(--text)]">2. Cane &amp; farmer details</h2>
          <form onSubmit={handleSave} className="mt-3 space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[var(--text-muted)]">Farmer name *</label>
              <input
                type="text"
                required
                value={farmer}
                onChange={(e) => setFarmer(e.target.value)}
                placeholder="e.g. Suresh Pawar"
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
              />
            </div>

            <div>
              <label className="block font-medium text-[var(--text-muted)]">Mobile phone (SMS)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9822012345"
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm font-mono text-[var(--text)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-[var(--text-muted)]">Village *</label>
                <input
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Malegaon Bk"
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-muted)]">Taluka</label>
                <input
                  type="text"
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-[var(--text-muted)]">Season *</label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value as FieldSeason)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
                >
                  <option value="Adsali">Adsali (16–18 mo)</option>
                  <option value="Pre-seasonal">Pre-seasonal (14–15 mo)</option>
                  <option value="Suru">Suru (12 mo)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-[var(--text-muted)]">Planting date *</label>
                <input
                  type="date"
                  required
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm font-mono text-[var(--text)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[var(--text-muted)]">Sugarcane variety</label>
              <input
                type="text"
                list="cane-varieties"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
              />
              <datalist id="cane-varieties">
                <option value="Co 86032" />
                <option value="CoM 0265" />
                <option value="CoVSI 9805" />
                <option value="Co 92005" />
                <option value="MS 10001" />
              </datalist>
            </div>

            {formMsg && (
              <div
                className={`rounded border p-2.5 text-xs ${
                  formMsg.type === "ok"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                }`}
              >
                {formMsg.text}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90"
            >
              Save registration
            </button>
          </form>
        </section>
      </div>

      {/* Pending registrations */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Pending registrations ({pending.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Stored in browser localStorage. Export GeoJSON to add into the pipeline.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportGeoJSON}
            disabled={pending.length === 0}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:opacity-85 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export GeoJSON
          </button>
        </div>

        {pending.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            No pending registrations saved on this device yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                  <th className="py-1.5 pr-3 font-medium">ID</th>
                  <th className="py-1.5 pr-3 font-medium">Farmer</th>
                  <th className="py-1.5 pr-3 font-medium">Village</th>
                  <th className="py-1.5 pr-3 font-medium">Season</th>
                  <th className="py-1.5 pr-3 font-medium">Planted</th>
                  <th className="py-1.5 pr-3 font-medium">Area</th>
                  <th className="py-1.5 pr-3 font-medium">Mode</th>
                  <th className="py-1.5 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {pending.map((reg) => (
                  <tr key={reg.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{reg.id}</td>
                    <td className="py-2 pr-3">
                      <div>{reg.farmer}</div>
                      {reg.phone && (
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {reg.phone}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {reg.village} ({reg.taluka})
                    </td>
                    <td className="py-2 pr-3">{reg.season}</td>
                    <td className="py-2 pr-3 font-mono">{reg.planting_date}</td>
                    <td className="py-2 pr-3 font-mono">{reg.area_ha} ha</td>
                    <td className="py-2 pr-3 uppercase font-mono text-[11px]">
                      {reg.capture_mode}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setPendingOverride(deletePendingRegistration(reg.id))}
                        className="inline-flex items-center gap-1 text-red-700 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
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
