import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const dataDir = path.join(process.cwd(), "public", "data");
  const hasPredictions = fs.existsSync(path.join(dataDir, "predictions.json"));
  const hasFields = fs.existsSync(path.join(dataDir, "fields.geojson"));
  const hasMetrics = fs.existsSync(path.join(dataDir, "metrics.json"));

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const safeId = id && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;

  const hasTimeseries = safeId
    ? fs.existsSync(path.join(dataDir, "timeseries", `${safeId}.json`))
    : false;
  const hasBrix = safeId
    ? fs.existsSync(path.join(dataDir, "brix", `${safeId}.json`))
    : false;

  return NextResponse.json(
    {
      hasPredictions,
      hasFields,
      hasMetrics,
      hasTimeseries,
      hasBrix,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
