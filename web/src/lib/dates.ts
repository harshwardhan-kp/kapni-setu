import centroid from "@turf/centroid";
import type { FieldFeature } from "./types";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatShortDate(iso: string): string {
  if (!iso) return "—";
  const dt = parseIsoDate(iso);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]}`;
}

export function formatFullDate(iso: string): string {
  if (!iso) return "—";
  const dt = parseIsoDate(iso);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso).getTime();
  const b = parseIsoDate(toIso).getTime();
  return Math.round((b - a) / 86400000);
}

export function ageInMonths(plantingDate: string, asOfDate: string): number {
  const days = diffDays(plantingDate, asOfDate);
  return Math.max(0, +(days / 30.4375).toFixed(1));
}

export function formatDeltaDays(deltaDays: number): string {
  if (deltaDays === 0) return "On baseline";
  if (deltaDays < 0) return `${Math.abs(deltaDays)}d earlier`;
  return `${deltaDays}d later`;
}

export function getFeatureCentroid(feature: FieldFeature): [number, number] {
  try {
    const c = centroid(feature as GeoJSON.Feature<GeoJSON.Polygon>);
    const [lon, lat] = c.geometry.coordinates;
    return [lon, lat];
  } catch {
    const ring = feature.geometry?.coordinates?.[0];
    if (!ring || ring.length === 0) return [74.55, 18.15];
    let lonSum = 0;
    let latSum = 0;
    for (const pt of ring) {
      lonSum += pt[0];
      latSum += pt[1];
    }
    return [lonSum / ring.length, latSum / ring.length];
  }
}

export function googleMapsDirectionsUrl(lon: number, lat: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`;
}
