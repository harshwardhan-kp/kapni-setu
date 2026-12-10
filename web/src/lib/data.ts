import { ageInMonths, diffDays, getFeatureCentroid } from "./dates";
import {
  fixtureBrixById,
  fixtureFieldsGeoJSON,
  fixtureMetrics,
  fixturePredictions,
  fixtureTimeseriesById,
} from "./fixtures";
import type {
  BoardDataset,
  FieldBrix,
  FieldDetailDataset,
  FieldFeature,
  FieldsGeoJSON,
  FieldTimeseries,
  MergedField,
  MetricsDataset,
  MetricsFile,
  PredictionsFile,
} from "./types";

interface DataManifest {
  hasPredictions: boolean;
  hasFields: boolean;
  hasMetrics: boolean;
  hasTimeseries: boolean;
  hasBrix: boolean;
}

async function fetchJsonOrNull<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

let cachedBoardSource: "live" | "fixtures" | null = null;

async function checkManifest(fieldId?: string): Promise<DataManifest | null> {
  const qs = fieldId ? `?id=${encodeURIComponent(fieldId)}` : "";
  return fetchJsonOrNull<DataManifest>(`/api/data-manifest${qs}`);
}

async function resolveDataSource(fieldId?: string): Promise<{
  useLive: boolean;
  manifest: DataManifest | null;
}> {
  const manifest = await checkManifest(fieldId);
  if (manifest) {
    cachedBoardSource = manifest.hasPredictions ? "live" : "fixtures";
    return { useLive: manifest.hasPredictions, manifest };
  }

  // Fallback for static export environments without API routes: probe predictions.json once.
  if (cachedBoardSource !== null) {
    return { useLive: cachedBoardSource === "live", manifest: null };
  }
  const probe = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
  const hasLive = Boolean(probe && Array.isArray(probe.fields));
  cachedBoardSource = hasLive ? "live" : "fixtures";
  return { useLive: hasLive, manifest: null };
}

function mergeFields(
  predictions: PredictionsFile,
  geojson: FieldsGeoJSON,
  usingFixtures: boolean
): MergedField[] {
  const featureById = new Map<string, FieldFeature>();
  for (const f of geojson.features) {
    if (f?.properties?.id) {
      featureById.set(f.properties.id, f);
    }
  }

  const merged: MergedField[] = [];
  for (const pred of predictions.fields) {
    const feature = featureById.get(pred.id);
    if (!feature) continue;
    const props = feature.properties;
    const centroid = getFeatureCentroid(feature);
    const ageMonths = ageInMonths(props.planting_date, predictions.as_of);
    const deltaDaysVsBaseline = diffDays(pred.baseline_ripe_date, pred.p50);
    merged.push({
      id: pred.id,
      feature,
      properties: props,
      prediction: pred,
      centroid,
      ageMonths,
      deltaDaysVsBaseline,
      synthetic: Boolean(props.synthetic || predictions.synthetic || usingFixtures),
    });
  }

  merged.sort((a, b) => a.prediction.rank - b.prediction.rank);
  return merged;
}

export async function loadBoardData(): Promise<BoardDataset> {
  const { useLive, manifest } = await resolveDataSource();

  if (useLive) {
    const livePredictions = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
    if (livePredictions && Array.isArray(livePredictions.fields)) {
      const liveGeojson =
        manifest && !manifest.hasFields
          ? null
          : await fetchJsonOrNull<FieldsGeoJSON>("/data/fields.geojson");
      const geojson: FieldsGeoJSON = liveGeojson ?? { type: "FeatureCollection", features: [] };
      const fields = mergeFields(livePredictions, geojson, false);
      let timeseriesSource = "Sentinel-1 RTC (Microsoft Planetary Computer)";
      if (fields[0]) {
        const firstManifest = await checkManifest(fields[0].id);
        if (!firstManifest || firstManifest.hasTimeseries) {
          const sampleTs = await fetchJsonOrNull<FieldTimeseries>(
            `/data/timeseries/${encodeURIComponent(fields[0].id)}.json`
          );
          if (sampleTs?.source) {
            timeseriesSource = sampleTs.source;
          }
        }
      }
      return {
        usingFixtures: false,
        predictions: livePredictions,
        geojson,
        fields,
        timeseriesSource,
      };
    }
  }

  const fields = mergeFields(fixturePredictions, fixtureFieldsGeoJSON, true);
  const sampleTs = fields[0] ? fixtureTimeseriesById[fields[0].id] : undefined;
  return {
    usingFixtures: true,
    predictions: fixturePredictions,
    geojson: fixtureFieldsGeoJSON,
    fields,
    timeseriesSource:
      sampleTs?.source ?? "Sentinel-1 RTC (Microsoft Planetary Computer) — fixture",
  };
}

export async function loadFieldDetail(id: string): Promise<FieldDetailDataset> {
  const { useLive, manifest } = await resolveDataSource(id);

  if (useLive) {
    const livePredictions = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
    if (livePredictions && Array.isArray(livePredictions.fields)) {
      const [liveGeojson, liveTs, liveBrix] = await Promise.all([
        manifest && !manifest.hasFields
          ? Promise.resolve(null)
          : fetchJsonOrNull<FieldsGeoJSON>("/data/fields.geojson"),
        manifest && !manifest.hasTimeseries
          ? Promise.resolve(null)
          : fetchJsonOrNull<FieldTimeseries>(`/data/timeseries/${encodeURIComponent(id)}.json`),
        manifest && !manifest.hasBrix
          ? Promise.resolve(null)
          : fetchJsonOrNull<FieldBrix>(`/data/brix/${encodeURIComponent(id)}.json`),
      ]);
      const geojson: FieldsGeoJSON = liveGeojson ?? { type: "FeatureCollection", features: [] };
      const merged = mergeFields(livePredictions, geojson, false);
      const field = merged.find((f) => f.id === id) ?? null;
      return {
        usingFixtures: false,
        asOf: livePredictions.as_of,
        modelName: livePredictions.model,
        field,
        timeseries: liveTs,
        brix: liveBrix,
      };
    }
  }

  const merged = mergeFields(fixturePredictions, fixtureFieldsGeoJSON, true);
  const field = merged.find((f) => f.id === id) ?? null;
  return {
    usingFixtures: true,
    asOf: fixturePredictions.as_of,
    modelName: fixturePredictions.model,
    field,
    timeseries: fixtureTimeseriesById[id] ?? null,
    brix: fixtureBrixById[id] ?? null,
  };
}

export async function loadMetrics(): Promise<MetricsDataset> {
  const { useLive, manifest } = await resolveDataSource();

  if (useLive) {
    const liveMetrics =
      manifest && !manifest.hasMetrics
        ? null
        : await fetchJsonOrNull<MetricsFile>("/data/metrics.json");
    return {
      usingFixtures: false,
      metrics: liveMetrics ?? {},
    };
  }

  return {
    usingFixtures: true,
    metrics: fixtureMetrics,
  };
}
