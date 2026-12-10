"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Printer } from "lucide-react";
import { StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { loadBoardData } from "@/lib/data";
import { formatFullDate, formatShortDate, googleMapsDirectionsUrl } from "@/lib/dates";
import type { BoardDataset, MergedField } from "@/lib/types";

export default function TestNextPage() {
  const [data, setData] = useState<BoardDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [topN, setTopN] = useState<number>(10);

  useEffect(() => {
    let active = true;
    loadBoardData()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load test plan");
      });
    return () => {
      active = false;
    };
  }, []);

  const testNowFields = useMemo(() => {
    if (!data) return [];
    return data.fields
      .filter((f) => f.prediction.status === "test_now")
      .slice(0, topN);
  }, [data, topN]);

  const groupedByVillage = useMemo(() => {
    const groups = new Map<string, MergedField[]>();
    for (const f of testNowFields) {
      const key = `${f.properties.village} (${f.properties.taluka})`;
      const list = groups.get(key) ?? [];
      list.push(f);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [testNowFields]);

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 text-sm text-red-700">{error}</div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6">
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          Loading today&apos;s refractometer plan...
        </div>
      </div>
    );
  }

  const totalAreaHa = testNowFields.reduce((sum, f) => sum + (f.properties.area_ha || 0), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-[var(--text)]">
                Today&apos;s refractometer plan
              </h1>
              {(data.usingFixtures || testNowFields.some((f) => f.synthetic)) && (
                <SyntheticBadge />
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Fields flagged <span className="font-medium text-[var(--text)]">test_now</span> as of{" "}
              <span className="font-mono">{formatFullDate(data.predictions.as_of)}</span> ·{" "}
              {testNowFields.length} fields ({totalAreaHa.toFixed(2)} ha) across{" "}
              {groupedByVillage.length} villages
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span>Max fields</span>
              <select
                value={topN}
                onChange={(e) => setTopN(Number(e.target.value))}
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--text)]"
              >
                <option value={3}>Top 3</option>
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={25}>Top 25</option>
                <option value={100}>All</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90"
            >
              <Printer className="h-3.5 w-3.5" />
              Print field sheet
            </button>
          </div>
        </div>
      </section>

      {groupedByVillage.length === 0 ? (
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          No fields currently have status <code>test_now</code>. Check the{" "}
          <Link href="/" className="text-[var(--accent)] hover:underline">
            Harvest board
          </Link>{" "}
          for all fields.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByVillage.map(([villageLabel, items]) => (
            <section
              key={villageLabel}
              className="print-only-break-inside rounded border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5">
                <h2 className="text-sm font-semibold text-[var(--text)]">{villageLabel}</h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {items.length} {items.length === 1 ? "field" : "fields"}
                </span>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {items.map((f) => {
                  const [lon, lat] = f.centroid;
                  return (
                    <div
                      key={f.id}
                      className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                            #{f.prediction.rank}
                          </span>
                          <Link
                            href={`/field/${f.id}`}
                            className="font-mono text-sm font-semibold text-[var(--accent)] hover:underline"
                          >
                            {f.id}
                          </Link>
                          <StatusBadge status={f.prediction.status} />
                          {f.synthetic && <SyntheticBadge />}
                          <span className="text-xs text-[var(--text)]">
                            {f.properties.farmer} · {f.properties.area_ha} ha ·{" "}
                            {f.properties.season} ({f.properties.variety})
                          </span>
                        </div>

                        <p className="text-xs text-[var(--text-muted)]">{f.prediction.reason}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[var(--text-muted)]">
                          <span>
                            Predicted ripe: {formatShortDate(f.prediction.p50)} (
                            {formatShortDate(f.prediction.p10)}–{formatShortDate(f.prediction.p90)})
                          </span>
                          <span>
                            Coords: {lat.toFixed(5)}, {lon.toFixed(5)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="hidden print:flex items-center gap-2 text-xs font-mono border border-black/40 px-2 py-1">
                          <span>Brix: ______ °</span>
                          <span>Date: ______</span>
                        </div>

                        <a
                          href={googleMapsDirectionsUrl(lon, lat)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="no-print inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:opacity-85"
                        >
                          Directions
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        <Link
                          href={`/field/${f.id}`}
                          className="no-print rounded border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface-subtle)]"
                        >
                          Log Brix
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
