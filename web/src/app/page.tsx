"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { FieldMap } from "@/components/FieldMap";
import { PredictionIntervalBar } from "@/components/PredictionIntervalBar";
import { STATUS_META, StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { ErrorNotice, Loading, Page, PageHeader, iconProps } from "@/components/folio";
import { loadBoardData } from "@/lib/data";
import { formatDeltaDays, formatFullDate, formatShortDate } from "@/lib/dates";
import type { BoardDataset, FieldStatus, MergedField } from "@/lib/types";

const ALL_STATUSES: FieldStatus[] = ["ripe", "test_now", "soon", "growing"];

export default function HarvestBoardPage() {
  const router = useRouter();
  const [data, setData] = useState<BoardDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [talukaFilter, setTalukaFilter] = useState<string>("all");
  const [seasonFilter, setSeasonFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLElement | null>>({});

  const selectFieldAndScroll = (id: string) => {
    setSelectedId(id);
    const el = rowRefs.current[id] ?? rowRefs.current[`mob-${id}`];
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };

  useEffect(() => {
    let active = true;
    loadBoardData()
      .then((res) => {
        if (active) {
          setData(res);
          if (res.fields[0]) setSelectedId(res.fields[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load harvest board");
      });
    return () => {
      active = false;
    };
  }, []);

  const talukas = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.fields.map((f) => f.properties.taluka))).sort();
  }, [data]);

  const seasons = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.fields.map((f) => f.properties.season))).sort();
  }, [data]);

  const statusCounts = useMemo(() => {
    const counts: Record<FieldStatus, number> = {
      ripe: 0,
      test_now: 0,
      soon: 0,
      growing: 0,
    };
    if (!data) return counts;
    for (const f of data.fields) {
      if (f.prediction.status in counts) {
        counts[f.prediction.status] += 1;
      }
    }
    return counts;
  }, [data]);

  const filteredFields = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.fields.filter((f) => {
      if (talukaFilter !== "all" && f.properties.taluka !== talukaFilter) return false;
      if (seasonFilter !== "all" && f.properties.season !== seasonFilter) return false;
      if (statusFilter !== "all" && f.prediction.status !== statusFilter) return false;
      if (q) {
        const hay = [
          f.id,
          f.properties.name,
          f.properties.village,
          f.properties.taluka,
          f.properties.farmer,
          f.properties.variety,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, talukaFilter, seasonFilter, statusFilter, search]);

  const { windowStart, windowEnd } = useMemo(() => {
    if (!data || data.fields.length === 0) {
      return { windowStart: "2026-12-01", windowEnd: "2027-03-01" };
    }
    const dates: string[] = [];
    for (const f of data.fields) {
      dates.push(f.prediction.p10, f.prediction.p90, f.prediction.baseline_ripe_date);
    }
    dates.sort();
    return { windowStart: dates[0], windowEnd: dates[dates.length - 1] };
  }, [data]);

  const anySynthetic = useMemo(() => {
    if (!data) return false;
    return data.usingFixtures || data.fields.some((f) => f.synthetic);
  }, [data]);

  const selectedField: MergedField | null = useMemo(() => {
    if (!filteredFields.length) return null;
    return filteredFields.find((f) => f.id === selectedId) ?? filteredFields[0];
  }, [filteredFields, selectedId]);

  if (error) {
    return (
      <Page>
        <ErrorNotice title="The harvest board did not load">
          {error}. Check that the pipeline exported web/public/data, then reload.
        </ErrorNotice>
      </Page>
    );
  }

  if (!data) {
    return <Loading>Loading harvest ranking</Loading>;
  }

  const filtersActive =
    talukaFilter !== "all" || seasonFilter !== "all" || statusFilter !== "all" || search.trim() !== "";

  return (
    <Page className="flex flex-col gap-32">
      <PageHeader
        meta={`As of ${formatFullDate(data.predictions.as_of)} · ${data.fields.length} fields`}
        title="Harvest board"
        badges={anySynthetic && <SyntheticBadge label="Synthetic demo data" />}
        dek="Fields ranked by how close they are to harvest. Each row shows the predicted ripe week with its p10–p90 interval, against the planting-date schedule."
      />

      {/* Status counts double as filters */}
      <section aria-label="Fields by status" className="flex flex-col gap-12">
        <div className="grid grid-cols-2 overflow-hidden rounded-md bg-well md:grid-cols-4">
          {ALL_STATUSES.map((status, i) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(active ? "all" : status)}
                className={`flex flex-col gap-8 px-24 py-20 text-left transition-colors duration-[120ms] ${
                  active
                    ? "rounded-md bg-paper-raised shadow-[var(--shadow-ring)]"
                    : `hover:bg-well-hover ${i > 0 ? "md:shadow-[inset_1px_0_0_var(--rule)]" : ""}`
                }`}
              >
                <span className="inline-flex items-center gap-8 text-[13px] leading-[20px] text-ink-soft">
                  <span className={`h-[6px] w-[6px] rounded-full ${STATUS_META[status].dotClass}`} aria-hidden="true" />
                  {STATUS_META[status].label}
                </span>
                <span
                  className={`font-serif text-[36px] leading-[40px] tracking-[-0.005em] tabular-nums ${
                    status === "ripe" ? "text-spot" : "text-ink"
                  }`}
                >
                  {statusCounts[status]}
                </span>
                <span className="meta text-ink-faint">{active ? "Filtering · press to clear" : "fields"}</span>
              </button>
            );
          })}
        </div>
        <p className="meta m-0 flex flex-wrap gap-x-16 gap-y-4 text-ink-faint">
          <span>Radar: {data.timeseriesSource}</span>
          <span>Model: {data.predictions.model}</span>
          <span>
            Dataset:{" "}
            {data.usingFixtures ? "local fixtures (web/fixtures/data)" : `/data/predictions.json`}
          </span>
        </p>
      </section>

      {/* Filters */}
      <section aria-label="Field filters" className="flex flex-col gap-12 md:flex-row md:flex-wrap md:items-center">
        <div className="fo-control fo-control--lead min-w-[240px] flex-1">
          <Search {...iconProps} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search fields"
            aria-label="Search by field ID, village, farmer or variety"
            className="fo-input"
          />
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 md:flex md:items-center">
          <FilterSelect label="Filter by taluka" value={talukaFilter} onChange={setTalukaFilter}>
            <option value="all">All talukas</option>
            {talukas.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Filter by season" value={seasonFilter} onChange={setSeasonFilter}>
            <option value="all">All seasons</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Filter by status" value={statusFilter} onChange={setStatusFilter}>
            <option value="all">All statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </FilterSelect>
        </div>

        {filtersActive && (
          <button
            type="button"
            onClick={() => {
              setTalukaFilter("all");
              setSeasonFilter("all");
              setStatusFilter("all");
              setSearch("");
            }}
            className="fo-btn fo-btn--ghost"
          >
            Clear filters
          </button>
        )}
      </section>

      {/* Main split: map + ranked list */}
      <div className="grid grid-cols-1 gap-24 lg:grid-cols-12">
        <div className="flex flex-col gap-16 lg:col-span-5">
          <FieldMap
            fields={filteredFields}
            selectedId={selectedField?.id ?? null}
            onSelectField={selectFieldAndScroll}
          />

          {selectedField && (
            <article className="flex flex-col gap-12 rounded-md bg-well p-20" aria-label="Selected field">
              <div className="flex flex-wrap items-start justify-between gap-12">
                <div className="flex flex-col gap-4">
                  <span className="meta text-ink-faint">Rank {selectedField.prediction.rank}</span>
                  <span className="flex flex-wrap items-center gap-8">
                    <span className="text-[16px] font-medium leading-[24px] text-ink">{selectedField.id}</span>
                    <span className="text-[14px] leading-[20px] text-ink-soft">
                      {selectedField.properties.village}, {selectedField.properties.taluka}
                    </span>
                    {selectedField.synthetic && <SyntheticBadge />}
                  </span>
                </div>
                <StatusBadge status={selectedField.prediction.status} />
              </div>
              <p className="m-0 text-[14px] leading-[20px] text-ink-soft">{selectedField.prediction.reason}</p>
              <div className="flex flex-wrap items-center justify-between gap-12 pt-12 shadow-[inset_0_1px_0_var(--rule)]">
                <span className="meta text-ink-faint">
                  p50 {formatShortDate(selectedField.prediction.p50)} · baseline{" "}
                  {formatShortDate(selectedField.prediction.baseline_ripe_date)}
                </span>
                <Link href={`/field/${selectedField.id}`} className="fo-link text-[14px] leading-[20px]">
                  Open field detail
                </Link>
              </div>
            </article>
          )}
        </div>

        <section className="lg:col-span-7" aria-labelledby="ranked-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-12 pb-12">
            <h2 id="ranked-heading" className="fo-card-title">
              Ranked fields <span className="meta text-ink-faint">{filteredFields.length}</span>
            </h2>
            <span className="meta text-ink-faint">Band: p10–p90 · spot tick: p50 · grey tick: baseline</span>
          </div>

          {filteredFields.length === 0 ? (
            <div className="fo-empty rounded-md bg-well">
              <p className="fo-empty-title">No fields match</p>
              <p className="fo-empty-body">Change the search or clear the filters to see every field.</p>
            </div>
          ) : (
            <>
              {/* Desktop / tablet table */}
              <div className="fo-table-wrap hidden md:block">
                <table className="fo-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Field</th>
                      <th>Village</th>
                      <th>Season</th>
                      <th>Predicted ripe week</th>
                      <th>Baseline</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFields.map((f) => {
                      const isSelected = selectedField?.id === f.id;
                      return (
                        <tr
                          key={f.id}
                          ref={(el) => {
                            rowRefs.current[f.id] = el;
                          }}
                          aria-selected={isSelected}
                          onClick={() => setSelectedId(f.id)}
                          onDoubleClick={() => router.push(`/field/${f.id}`)}
                          className="cursor-pointer"
                        >
                          <td className="fo-num relative tabular-nums">
                            {isSelected && (
                              <span className="absolute inset-y-8 left-0 w-2 rounded-full bg-spot" aria-hidden="true" />
                            )}
                            <span className={isSelected ? "text-ink" : ""}>{f.prediction.rank}</span>
                          </td>
                          <td className="py-12">
                            <div className="flex items-center gap-8">
                              <Link
                                href={`/field/${f.id}`}
                                className="fo-link font-medium"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {f.id}
                              </Link>
                              {f.synthetic && !anySynthetic && <SyntheticBadge />}
                            </div>
                            <div className="meta whitespace-nowrap text-ink-faint">
                              {f.properties.area_ha} ha · {f.properties.variety}
                            </div>
                          </td>
                          <td className="py-12">
                            <div className="text-ink">{f.properties.village}</div>
                            <div className="meta text-ink-faint">{f.properties.taluka}</div>
                          </td>
                          <td className="py-12 whitespace-nowrap">
                            <div className="text-ink-soft">{f.properties.season}</div>
                            <div className="meta text-ink-faint">{f.ageMonths} mo old</div>
                          </td>
                          <td className="py-12">
                            <div className="mb-4 whitespace-nowrap text-ink">Week of {formatShortDate(f.prediction.ripe_week_start)}</div>
                            <PredictionIntervalBar
                              p10={f.prediction.p10}
                              p50={f.prediction.p50}
                              p90={f.prediction.p90}
                              baselineDate={f.prediction.baseline_ripe_date}
                              windowStart={windowStart}
                              windowEnd={windowEnd}
                            />
                          </td>
                          <td className="py-12 whitespace-nowrap">
                            <div className="tabular-nums">{formatShortDate(f.prediction.baseline_ripe_date)}</div>
                            <div className="meta">
                              <DeltaText days={f.deltaDaysVsBaseline} />
                            </div>
                          </td>
                          <td>
                            <StatusBadge status={f.prediction.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile list */}
              <ul className="m-0 flex list-none flex-col p-0 shadow-[inset_0_1px_0_var(--rule-strong)] md:hidden">
                {filteredFields.map((f) => {
                  const isSelected = selectedField?.id === f.id;
                  return (
                    <li
                      key={f.id}
                      ref={(el) => {
                        rowRefs.current[`mob-${f.id}`] = el;
                      }}
                      onClick={() => setSelectedId(f.id)}
                      className={`flex flex-col gap-12 px-4 py-16 shadow-[inset_0_-1px_0_var(--rule)] ${
                        isSelected ? "bg-well-hover" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-12">
                        <div className="flex flex-col gap-4">
                          <div className="flex flex-wrap items-center gap-8">
                            <span className="meta text-ink-faint">#{f.prediction.rank}</span>
                            <Link href={`/field/${f.id}`} className="fo-link font-medium">
                              {f.id}
                            </Link>
                            {f.synthetic && !anySynthetic && <SyntheticBadge />}
                          </div>
                          <div className="text-[13px] leading-[20px] text-ink-soft">
                            {f.properties.village}, {f.properties.taluka} · {f.properties.season} · {f.ageMonths} mo
                          </div>
                        </div>
                        <StatusBadge status={f.prediction.status} />
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-8 text-[13px] leading-[20px]">
                        <span className="text-ink">Week of {formatShortDate(f.prediction.ripe_week_start)}</span>
                        <span className="meta text-ink-faint">
                          Baseline {formatShortDate(f.prediction.baseline_ripe_date)} ·{" "}
                          <DeltaText days={f.deltaDaysVsBaseline} />
                        </span>
                      </div>

                      <PredictionIntervalBar
                        p10={f.prediction.p10}
                        p50={f.prediction.p50}
                        p90={f.prediction.p90}
                        baselineDate={f.prediction.baseline_ripe_date}
                        windowStart={windowStart}
                        windowEnd={windowEnd}
                      />

                      <Link href={`/field/${f.id}`} className="fo-link self-end text-[13px] leading-[20px]">
                        Open detail and Brix
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>
    </Page>
  );
}

function DeltaText({ days }: { days: number }) {
  const cls = days < 0 ? "text-positive" : days > 0 ? "text-caution" : "text-ink-faint";
  return <span className={`font-mono tabular-nums ${cls}`}>{formatDeltaDays(days)}</span>;
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fo-control">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="fo-input fo-select appearance-none md:w-[176px]"
      >
        {children}
      </select>
      <ChevronDown {...iconProps} className="fo-icon fo-select-chevron" />
    </div>
  );
}
