import type { BrixReading, PendingRegistration } from "./types";

const BRIX_KEY_PREFIX = "kapnisetu.brix.v1.";
const REGISTRATIONS_KEY = "kapnisetu.registrations.v1";

export function getLocalBrixReadings(fieldId: string): BrixReading[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${BRIX_KEY_PREFIX}${fieldId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BrixReading[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLocalBrixReading(
  fieldId: string,
  date: string,
  brix: number
): BrixReading[] {
  const existing = getLocalBrixReadings(fieldId);
  const entry: BrixReading = {
    date,
    brix: +brix.toFixed(1),
    local: true,
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };
  const next = [...existing, entry].sort((a, b) => a.date.localeCompare(b.date));
  if (typeof window !== "undefined") {
    window.localStorage.setItem(`${BRIX_KEY_PREFIX}${fieldId}`, JSON.stringify(next));
  }
  return next;
}

export function deleteLocalBrixReading(fieldId: string, localId: string): BrixReading[] {
  const existing = getLocalBrixReadings(fieldId);
  const next = existing.filter((r) => r.localId !== localId);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(`${BRIX_KEY_PREFIX}${fieldId}`, JSON.stringify(next));
  }
  return next;
}

export function getPendingRegistrations(): PendingRegistration[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REGISTRATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingRegistration[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingRegistration(reg: PendingRegistration): PendingRegistration[] {
  const existing = getPendingRegistrations();
  const next = [reg, ...existing];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(next));
  }
  return next;
}

export function deletePendingRegistration(id: string): PendingRegistration[] {
  const existing = getPendingRegistrations();
  const next = existing.filter((r) => r.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(next));
  }
  return next;
}

export function buildRegistrationsGeoJSON(regs: PendingRegistration[]) {
  return {
    type: "FeatureCollection",
    features: regs.map((r) => ({
      type: "Feature",
      geometry: r.geometry,
      properties: {
        id: r.id,
        name: r.name,
        village: r.village,
        taluka: r.taluka,
        farmer: r.farmer,
        phone: r.phone,
        area_ha: r.area_ha,
        season: r.season,
        planting_date: r.planting_date,
        variety: r.variety,
        capture_mode: r.capture_mode,
        created_at: r.created_at,
        synthetic: r.synthetic,
      },
    })),
  };
}
