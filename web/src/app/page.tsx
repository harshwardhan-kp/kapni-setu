"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { FieldMap } from "@/components/FieldMap";
import { PredictionIntervalBar } from "@/components/PredictionIntervalBar";
import { STATUS_META, StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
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
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          Failed to load harvest board data: {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          Loading harvest ranking...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      {/* Top status & provenance strip */}
      <section
        aria-label="Board summary"
        className="rounded border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-semibold text-[var(--text)] sm:text-lg">
              Harvest board
            </h1>
            {anySynthetic && <SyntheticBadge label="Synthetic demo data" />}
            <span className="text-xs text-[var(--text-muted)] font-mono">
              As of {formatFullDate(data.predictions.as_of)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {ALL_STATUSES.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(active ? "all" : status)}
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left text-xs transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--surface-subtle)] font-semibold"
                      : "border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                    <span
                      className={`h-2 w-2 rounded-full ${STATUS_META[status].dotClass}`}
                      aria-hidden="true"
                    />
                    {STATUS_META[status].label}
                  </span>
                  <span className="font-mono font-semibold text-[var(--text)]">
                    {statusCounts[status]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--text-muted)]">
          <span>
            Radar source: <strong className="font-medium text-[var(--text)]">{data.timeseriesSource}</strong>
          </span>
          <span>
            Model: <span className="font-mono">{data.predictions.model}</span>
          </span>
          <span>
            Dataset: {data.usingFixtures ? "Local fixtures (web/fixtures/data)" : `/data/predictions.json (${data.fields.length} fields)`}
          </span>
        </div>
      </section>

      {/* Filters */}
      <section
        aria-label="Field filters"
        className="flex flex-col gap-2.5 rounded border border-[var(--border)] bg-[var(--surface)] p-3 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search field ID, village, farmer, variety..."
            aria-label="Search fields"
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
          <select
            value={talukaFilter}
            onChange={(e) => setTalukaFilter(e.target.value)}
            aria-label="Filter by taluka"
            className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] sm:text-sm"
          >
            <option value="all">All talukas</option>
            {talukas.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            aria-label="Filter by season"
            className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] sm:text-sm"
          >
            <option value="all">All seasons</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] sm:text-sm"
          >
            <option value="all">All statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>

        {(talukaFilter !== "all" ||
          seasonFilter !== "all" ||
          statusFilter !== "all" ||
          search.trim() !== "") && (
          <button
            type="button"
            onClick={() => {
              setTalukaFilter("all");
              setSeasonFilter("all");
              setStatusFilter("all");
              setSearch("");
            }}
            className="rounded border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            Reset
          </button>
        )}
      </section>

      {/* Main split: Map + Ranked list */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Map pane */}
        <div className="lg:col-span-5 space-y-2">
          <FieldMap
            fields={filteredFields}
            selectedId={selectedField?.id ?? null}
            onSelectField={selectFieldAndScroll}
          />

          {selectedField && (
            <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[var(--text)]">
                    #{selectedField.prediction.rank} {selectedField.id}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {selectedField.properties.village}, {selectedField.properties.taluka}
                  </span>
                  {selectedField.synthetic && <SyntheticBadge />}
                </div>
                <StatusBadge status={selectedField.prediction.status} />
              </div>
              <p className="mt-1.5 text-[var(--text-muted)]">{selectedField.prediction.reason}</p>
              <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2">
                <span className="font-mono text-[var(--text-muted)]">
                  p50 {formatShortDate(selectedField.prediction.p50)} · Baseline{" "}
                  {formatShortDate(selectedField.prediction.baseline_ripe_date)}
                </span>
                <Link
                  href={`/field/${selectedField.id}`}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Open field detail
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Ranked list pane */}
        <div className="lg:col-span-7">
          <div className="rounded border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2.5 sm:px-4">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                Ranked fields ({filteredFields.length})
              </h2>
              <span className="text-[11px] text-[var(--text-muted)]">
                Green band: p10–p90 · Tick: baseline
              </span>
            </div>

            {filteredFields.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--text-muted)]">
                No fields match the current filters.
              </div>
            ) : (
              <>
                {/* Desktop / tablet table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                        <th className="px-2 py-2 font-medium">Rank</th>
                        <th className="px-2 py-2 font-medium">Field</th>
                        <th className="px-2 py-2 font-medium">Village</th>
                        <th className="px-2 py-2 font-medium">Season</th>
                        <th className="px-2 py-2 font-medium">Age</th>
                        <th className="px-2 py-2 font-medium">Predicted ripe (p10–p90)</th>
                        <th className="px-2 py-2 font-medium">Baseline</th>
                        <th className="px-2 py-2 font-medium">Delta</th>
                        <th className="px-2 py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {filteredFields.map((f) => {
                        const isSelected = selectedField?.id === f.id;
                        return (
                          <tr
                            key={f.id}
                            ref={(el) => {
                              rowRefs.current[f.id] = el;
                            }}
                            onClick={() => setSelectedId(f.id)}
                            onDoubleClick={() => router.push(`/field/${f.id}`)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[var(--surface-subtle)] ring-1 ring-inset ring-[var(--accent)]"
                                : "hover:bg-[var(--surface-subtle)]/60"
                            }`}
                          >
                            <td className="px-2 py-2.5 font-mono font-semibold text-[var(--text)]">
                              #{f.prediction.rank}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/field/${f.id}`}
                                  className="font-mono font-semibold text-[var(--accent)] hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {f.id}
                                </Link>
                                {f.synthetic && <SyntheticBadge />}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {f.properties.area_ha} ha · {f.properties.variety}
                              </div>
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="text-[var(--text)]">{f.properties.village}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {f.properties.taluka}
                              </div>
                            </td>
                            <td className="px-2 py-2.5 text-[var(--text)] whitespace-nowrap">
                              {f.properties.season}
                            </td>
                            <td className="px-2 py-2.5 font-mono text-[var(--text)] whitespace-nowrap">
                              {f.ageMonths} mo
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="mb-1 font-medium text-[var(--text)]">
                                Wk {formatShortDate(f.prediction.ripe_week_start)}
                              </div>
                              <PredictionIntervalBar
                                p10={f.prediction.p10}
                                p50={f.prediction.p50}
                                p90={f.prediction.p90}
                                baselineDate={f.prediction.baseline_ripe_date}
                                windowStart={windowStart}
                                windowEnd={windowEnd}
                              />
                            </td>
                            <td className="px-2 py-2.5 font-mono text-[var(--text-muted)] whitespace-nowrap">
                              {formatShortDate(f.prediction.baseline_ripe_date)}
                            </td>
                            <td className="px-2 py-2.5 font-mono whitespace-nowrap">
                              <span
                                className={
                                  f.deltaDaysVsBaseline < 0
                                    ? "text-emerald-700 dark:text-emerald-300 font-medium"
                                    : f.deltaDaysVsBaseline > 0
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-[var(--text-muted)]"
                                }
                              >
                                {formatDeltaDays(f.deltaDaysVsBaseline)}
                              </span>
                            </td>
                            <td className="px-2 py-2.5">
                              <StatusBadge status={f.prediction.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards (375px-friendly) */}
                <div className="divide-y divide-[var(--border)] md:hidden">
                  {filteredFields.map((f) => (
                    <div
                      key={f.id}
                      ref={(el) => {
                        rowRefs.current[`mob-${f.id}`] = el;
                      }}
                      onClick={() => setSelectedId(f.id)}
                      className={`p-3 space-y-2 ${
                        selectedField?.id === f.id
                          ? "bg-[var(--surface-subtle)] ring-1 ring-inset ring-[var(--accent)]"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                              #{f.prediction.rank}
                            </span>
                            <Link
                              href={`/field/${f.id}`}
                              className="font-mono text-sm font-semibold text-[var(--accent)] hover:underline"
                            >
                              {f.id}
                            </Link>
                            {f.synthetic && <SyntheticBadge />}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {f.properties.village} ({f.properties.taluka}) · {f.properties.season} ·{" "}
                            {f.ageMonths} mo
                          </div>
                        </div>
                        <StatusBadge status={f.prediction.status} />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span>
                          Ripe wk:{" "}
                          <strong className="font-medium">
                            {formatShortDate(f.prediction.ripe_week_start)}
                          </strong>
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">
                          Base {formatShortDate(f.prediction.baseline_ripe_date)} (
                          {formatDeltaDays(f.deltaDaysVsBaseline)})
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

                      <div className="flex justify-end">
                        <Link
                          href={`/field/${f.id}`}
                          className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          View detail &amp; Brix
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
