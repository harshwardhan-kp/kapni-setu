export type FieldSeason = "Adsali" | "Pre-seasonal" | "Suru";
export type FieldStatus = "ripe" | "test_now" | "soon" | "growing";

export interface PolygonGeometry {
  type: "Polygon";
  coordinates: number[][][];
}

export interface FieldProperties {
  id: string;
  name: string;
  village: string;
  taluka: string;
  farmer: string;
  area_ha: number;
  season: FieldSeason | string;
  planting_date: string;
  variety: string;
  synthetic?: boolean;
}

export interface FieldFeature {
  type: "Feature";
  geometry: PolygonGeometry;
  properties: FieldProperties;
}

export interface FieldsGeoJSON {
  type: "FeatureCollection";
  name?: string;
  note?: string;
  features: FieldFeature[];
}

export interface SarPoint {
  date: string;
  vv_db: number;
  vh_db: number;
  ratio_db: number;
  orbit: string;
  n_pixels: number;
}

export interface FieldTimeseries {
  id: string;
  source: string;
  synthetic?: boolean;
  points: SarPoint[];
}

export interface BrixReading {
  date: string;
  brix: number;
  local?: boolean;
  localId?: string;
}

export interface FieldBrix {
  id: string;
  synthetic?: boolean;
  cutting_level_brix: number;
  readings: BrixReading[];
}

export interface FieldPrediction {
  id: string;
  rank: number;
  ripe_week_start: string;
  p10: string;
  p50: string;
  p90: string;
  confidence: number;
  baseline_ripe_date: string;
  status: FieldStatus;
  reason: string;
}

export interface PredictionsFile {
  generated_at: string;
  model: string;
  as_of: string;
  synthetic?: boolean;
  fields: FieldPrediction[];
}

export interface SeasonMetrics {
  n: number;
  model_within_1_week_rate: number;
  model_mae_days: number;
  baseline_within_1_week_rate: number;
  baseline_mae_days: number;
}

export interface MetricsFile {
  generated_at?: string;
  as_of?: string;
  synthetic_labels?: boolean;
  evaluation?: string;
  n_fields?: number;
  within_days_threshold?: number;
  model_name?: string;
  baseline_name?: string;
  within_1_week_rate?: number;
  baseline_within_1_week_rate?: number;
  mae_days?: number;
  baseline_mae_days?: number;
  notes?: string;
  model?: {
    name?: string;
    within_1_week_rate?: number;
    mae_days?: number;
    interval_coverage_80?: number;
  };
  baseline?: {
    name?: string;
    within_1_week_rate?: number;
    mae_days?: number;
  };
  by_season?: Record<string, SeasonMetrics>;
}

export interface MergedField {
  id: string;
  feature: FieldFeature;
  properties: FieldProperties;
  prediction: FieldPrediction;
  centroid: [number, number]; // [lon, lat]
  ageMonths: number;
  deltaDaysVsBaseline: number; // negative = predicted earlier than baseline
  synthetic: boolean;
}

export interface BoardDataset {
  usingFixtures: boolean;
  predictions: PredictionsFile;
  geojson: FieldsGeoJSON;
  fields: MergedField[];
  timeseriesSource: string;
}

export interface FieldDetailDataset {
  usingFixtures: boolean;
  asOf: string;
  modelName: string;
  field: MergedField | null;
  timeseries: FieldTimeseries | null;
  brix: FieldBrix | null;
}

export interface MetricsDataset {
  usingFixtures: boolean;
  metrics: MetricsFile;
}

export interface PendingRegistration {
  id: string;
  name: string;
  farmer: string;
  phone: string;
  village: string;
  taluka: string;
  season: FieldSeason;
  planting_date: string;
  variety: string;
  area_ha: number;
  geometry: PolygonGeometry;
  capture_mode: "gps" | "map";
  created_at: string;
  synthetic: false;
}
