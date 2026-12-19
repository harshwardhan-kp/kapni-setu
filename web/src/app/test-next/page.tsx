"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ExternalLink, Printer } from "lucide-react";
import { StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { ErrorNotice, Loading, Page, PageHeader, iconProps } from "@/components/folio";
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
      <Page>
        <ErrorNotice title="The test plan did not load">{error}. Reload the page to try again.</ErrorNotice>
      </Page>
    );
  }

  if (!data) {
    return <Loading>Loading today&apos;s refractometer plan</Loading>;
  }

  const totalAreaHa = testNowFields.reduce((sum, f) => sum + (f.properties.area_ha || 0), 0);

  return (
    <Page className="flex max-w-[1200px] flex-col gap-32">
      <PageHeader
        meta={`As of ${formatFullDate(data.predictions.as_of)}`}
        title={
          <>
            Fields to <em>test</em> today
          </>
        }
        badges={(data.usingFixtures || testNowFields.some((f) => f.synthetic)) && <SyntheticBadge />}
        dek={`${testNowFields.length} fields marked “Test now”, ${totalAreaHa.toFixed(2)} ha across ${groupedByVillage.length} villages. Take a refractometer reading at each and log it on the field page.`}
        actions={
          <>
            <div className="fo-control">
              <label htmlFor="top-n" className="fo-sr">
                Fields to show
              </label>
              <select
                id="top-n"
                value={topN}
                onChange={(e) => setTopN(Number(e.target.value))}
                className="fo-input fo-select w-[128px] appearance-none"
              >
                <option value={3}>Top 3</option>
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={25}>Top 25</option>
                <option value={100}>All</option>
              </select>
              <ChevronDown {...iconProps} className="fo-icon fo-select-chevron" />
            </div>
            <button type="button" onClick={() => window.print()} className="fo-btn fo-btn--primary">
              <Printer {...iconProps} />
              Print field sheet
            </button>
          </>
        }
      />

      {groupedByVillage.length === 0 ? (
        <div className="fo-empty rounded-md bg-well">
          <p className="fo-empty-title">No fields to test today</p>
          <p className="fo-empty-body">
            No field is marked “Test now”. See every field on the{" "}
            <Link href="/" className="fo-link">
              harvest board
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-24">
          {groupedByVillage.map(([villageLabel, items]) => (
            <section key={villageLabel} className="print-only-break-inside rounded-md bg-well">
              <div className="flex items-baseline justify-between gap-12 px-24 pt-20 pb-12">
                <h2 className="fo-card-title">{villageLabel}</h2>
                <span className="meta text-ink-faint">
                  {items.length} {items.length === 1 ? "field" : "fields"}
                </span>
              </div>

              <ul className="m-0 list-none p-0">
                {items.map((f) => {
                  const [lon, lat] = f.centroid;
                  return (
                    <li
                      key={f.id}
                      className="flex flex-col gap-12 px-24 py-16 shadow-[inset_0_1px_0_var(--rule)] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-8">
                          <span className="meta text-ink-faint">#{f.prediction.rank}</span>
                          <Link href={`/field/${f.id}`} className="fo-link font-medium">
                            {f.id}
                          </Link>
                          <StatusBadge status={f.prediction.status} />
                          {f.synthetic && <SyntheticBadge />}
                        </div>
                        <p className="m-0 text-[14px] leading-[20px] text-ink">
                          {f.properties.farmer} · {f.properties.area_ha} ha · {f.properties.season},{" "}
                          {f.properties.variety}
                        </p>
                        <p className="m-0 text-[13px] leading-[20px] text-ink-soft">{f.prediction.reason}</p>
                        <p className="meta m-0 flex flex-wrap gap-x-16 gap-y-4 text-ink-faint">
                          <span>
                            p50 {formatShortDate(f.prediction.p50)} · p10–p90 {formatShortDate(f.prediction.p10)}–
                            {formatShortDate(f.prediction.p90)}
                          </span>
                          <span>
                            {lat.toFixed(5)}, {lon.toFixed(5)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-8">
                        <div className="meta hidden items-center gap-12 rounded-xs px-8 py-4 shadow-[inset_0_0_0_1px_var(--rule-control)] print:flex">
                          <span>Brix ______ °</span>
                          <span>Date ______</span>
                        </div>
                        <a
                          href={googleMapsDirectionsUrl(lon, lat)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="no-print fo-btn fo-btn--ghost fo-btn--sm"
                        >
                          Directions
                          <ExternalLink {...iconProps} />
                        </a>
                        <Link href={`/field/${f.id}`} className="no-print fo-btn fo-btn--sm">
                          Log Brix
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
