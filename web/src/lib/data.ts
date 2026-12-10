import {
  ageInMonths,
  diffDays,
  getFeatureCentroid,
} from "./dates";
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

async function fetchJsonOrNull<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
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
    // Negative means predicted p50 is earlier than baseline planting-date schedule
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
  const livePredictions = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
  if (livePredictions && Array.isArray(livePredictions.fields)) {
    const liveGeojson = await fetchJsonOrNull<FieldsGeoJSON>("/data/fields.geojson");
    const geojson: FieldsGeoJSON = liveGeojson ?? { type: "FeatureCollection", features: [] };
    const fields = mergeFields(livePredictions, geojson, false);
    let timeseriesSource = "Sentinel-1 RTC (Microsoft Planetary Computer)";
    if (fields[0]) {
      const sampleTs = await fetchJsonOrNull<FieldTimeseries>(
        `/data/timeseries/${encodeURIComponent(fields[0].id)}.json`
      );
      if (sampleTs?.source) {
        timeseriesSource = sampleTs.source;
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
  const livePredictions = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
  if (livePredictions && Array.isArray(livePredictions.fields)) {
    const [liveGeojson, liveTs, liveBrix] = await Promise.all([
      fetchJsonOrNull<FieldsGeoJSON>("/data/fields.geojson"),
      fetchJsonOrNull<FieldTimeseries>(`/data/timeseries/${encodeURIComponent(id)}.json`),
      fetchJsonOrNull<FieldBrix>(`/data/brix/${encodeURIComponent(id)}.json`),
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
  const livePredictions = await fetchJsonOrNull<PredictionsFile>("/data/predictions.json");
  if (livePredictions && Array.isArray(livePredictions.fields)) {
    const liveMetrics = await fetchJsonOrNull<MetricsFile>("/data/metrics.json");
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
