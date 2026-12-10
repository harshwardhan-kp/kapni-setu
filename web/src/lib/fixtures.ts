import fieldsGeoJson from "../../fixtures/data/fields.geojson";
import predictionsJson from "../../fixtures/data/predictions.json";
import metricsJson from "../../fixtures/data/metrics.json";

import tsF001 from "../../fixtures/data/timeseries/F001.json";
import tsF002 from "../../fixtures/data/timeseries/F002.json";
import tsF003 from "../../fixtures/data/timeseries/F003.json";
import tsF004 from "../../fixtures/data/timeseries/F004.json";
import tsF005 from "../../fixtures/data/timeseries/F005.json";
import tsF006 from "../../fixtures/data/timeseries/F006.json";
import tsF007 from "../../fixtures/data/timeseries/F007.json";
import tsF008 from "../../fixtures/data/timeseries/F008.json";

import brixF001 from "../../fixtures/data/brix/F001.json";
import brixF002 from "../../fixtures/data/brix/F002.json";
import brixF003 from "../../fixtures/data/brix/F003.json";
import brixF004 from "../../fixtures/data/brix/F004.json";
import brixF005 from "../../fixtures/data/brix/F005.json";
import brixF006 from "../../fixtures/data/brix/F006.json";
import brixF007 from "../../fixtures/data/brix/F007.json";
import brixF008 from "../../fixtures/data/brix/F008.json";

import type {
  FieldBrix,
  FieldsGeoJSON,
  FieldTimeseries,
  MetricsFile,
  PredictionsFile,
} from "./types";

export const fixtureFieldsGeoJSON = fieldsGeoJson as unknown as FieldsGeoJSON;
export const fixturePredictions = predictionsJson as unknown as PredictionsFile;
export const fixtureMetrics = metricsJson as unknown as MetricsFile;

export const fixtureTimeseriesById: Record<string, FieldTimeseries> = {
  F001: tsF001 as FieldTimeseries,
  F002: tsF002 as FieldTimeseries,
  F003: tsF003 as FieldTimeseries,
  F004: tsF004 as FieldTimeseries,
  F005: tsF005 as FieldTimeseries,
  F006: tsF006 as FieldTimeseries,
  F007: tsF007 as FieldTimeseries,
  F008: tsF008 as FieldTimeseries,
};

export const fixtureBrixById: Record<string, FieldBrix> = {
  F001: brixF001 as FieldBrix,
  F002: brixF002 as FieldBrix,
  F003: brixF003 as FieldBrix,
  F004: brixF004 as FieldBrix,
  F005: brixF005 as FieldBrix,
  F006: brixF006 as FieldBrix,
  F007: brixF007 as FieldBrix,
  F008: brixF008 as FieldBrix,
};
