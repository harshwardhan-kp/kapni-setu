"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { StatusBadge, SyntheticBadge } from "@/components/StatusBadge";
import { loadBoardData } from "@/lib/data";
import { buildEnglishSms, buildMarathiSms, countSmsSegments } from "@/lib/sms";
import type { BoardDataset, MergedField } from "@/lib/types";

function SmsComposerInner() {
  const searchParams = useSearchParams();
  const initialFieldId = searchParams.get("field");

  const [data, setData] = useState<BoardDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [language, setLanguage] = useState<"marathi" | "english">("marathi");
  const [customDraft, setCustomDraft] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bulkScope, setBulkScope] = useState<"ripe" | "ripe_and_test">("ripe");

  useEffect(() => {
    let active = true;
    loadBoardData()
      .then((res) => {
        if (!active) return;
        setData(res);
        const match =
          (initialFieldId && res.fields.find((f) => f.id === initialFieldId)?.id) ||
          res.fields[0]?.id ||
          "";
        setSelectedId(match);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load fields");
      });
    return () => {
      active = false;
    };
  }, [initialFieldId]);

  const selectedField: MergedField | null = useMemo(() => {
    if (!data) return null;
    return data.fields.find((f) => f.id === selectedId) ?? data.fields[0] ?? null;
  }, [data, selectedId]);

  const templateText = useMemo(() => {
    if (!selectedField) return "";
    return language === "marathi"
      ? buildMarathiSms(selectedField)
      : buildEnglishSms(selectedField);
  }, [selectedField, language]);

  const activeText = customDraft ?? templateText;
  const segInfo = useMemo(() => countSmsSegments(activeText), [activeText]);

  const bulkFields = useMemo(() => {
    if (!data) return [];
    return data.fields.filter((f) =>
      bulkScope === "ripe"
        ? f.prediction.status === "ripe"
        : f.prediction.status === "ripe" || f.prediction.status === "test_now"
    );
  }, [data, bulkScope]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  if (error) {
    return <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-red-700">{error}</div>;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6">
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          Loading SMS composer...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-[var(--text)]">Farmer SMS alerts</h1>
              {(data.usingFixtures || data.fields.some((f) => f.synthetic)) && <SyntheticBadge />}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Marathi and English harvest alert previews per field and bulk preview for ripe fields.
            </p>
          </div>
          <div className="rounded border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
            Sending requires an SMS gateway (next step)
          </div>
        </div>
      </section>

      {/* Per-field composer */}
      {selectedField && (
        <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-[var(--text)]">Per-field composer</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedField.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setCustomDraft(null);
                }}
                aria-label="Select field"
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] sm:text-sm"
              >
                {data.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    #{f.prediction.rank} {f.id} — {f.properties.village} ({f.prediction.status})
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLanguage("marathi");
                    setCustomDraft(null);
                  }}
                  className={`rounded px-2.5 py-1 font-medium ${
                    language === "marathi"
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  Marathi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanguage("english");
                    setCustomDraft(null);
                  }}
                  className={`rounded px-2.5 py-1 font-medium ${
                    language === "english"
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text)]">{selectedField.properties.farmer}</span>
            <span>·</span>
            <span>
              {selectedField.properties.village}, {selectedField.properties.taluka}
            </span>
            <StatusBadge status={selectedField.prediction.status} />
            {selectedField.synthetic && <SyntheticBadge />}
            <Link
              href={`/field/${selectedField.id}`}
              className="text-[var(--accent)] hover:underline"
            >
              View field
            </Link>
          </div>

          <div>
            <textarea
              rows={3}
              value={activeText}
              onChange={(e) => setCustomDraft(e.target.value)}
              aria-label="SMS message text"
              className="w-full rounded border border-[var(--border)] bg-[var(--bg)] p-3 text-sm leading-relaxed text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-mono text-[var(--text-muted)]">
                <span>{segInfo.length} chars</span>
                <span> · </span>
                <span>
                  {segInfo.segments} {segInfo.segments === 1 ? "segment" : "segments"}
                </span>
                <span> · </span>
                <span>
                  {segInfo.encoding} (max {segInfo.maxPerSegment}/seg)
                </span>
              </div>

              <div className="flex items-center gap-2">
                {customDraft !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomDraft(null)}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset template
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy("single", activeText)}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)]"
                >
                  <Copy className="h-3 w-3" />
                  {copiedId === "single" ? "Copied" : "Copy text"}
                </button>
                <button
                  type="button"
                  disabled
                  title="Sending requires an SMS gateway (next step)"
                  className="rounded bg-[var(--accent)] px-3 py-1 text-xs font-medium text-[var(--accent-fg)] opacity-50 cursor-not-allowed"
                >
                  Send SMS (gateway pending)
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Bulk preview for ripe fields */}
      <section className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Bulk preview — ready for harvest ({bulkFields.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Bilingual preview generated from current predictions. Sending requires an SMS gateway
              (next step).
            </p>
          </div>
          <div className="inline-flex rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5 text-xs self-start">
            <button
              type="button"
              onClick={() => setBulkScope("ripe")}
              className={`rounded px-2.5 py-1 font-medium ${
                bulkScope === "ripe"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Ripe only
            </button>
            <button
              type="button"
              onClick={() => setBulkScope("ripe_and_test")}
              className={`rounded px-2.5 py-1 font-medium ${
                bulkScope === "ripe_and_test"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Ripe + Test now
            </button>
          </div>
        </div>

        {bulkFields.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No fields match the selected harvest alert status.
          </p>
        ) : (
          <div className="space-y-3">
            {bulkFields.map((f) => {
              const mr = buildMarathiSms(f);
              const en = buildEnglishSms(f);
              const mrInfo = countSmsSegments(mr);
              const enInfo = countSmsSegments(en);
              return (
                <div
                  key={f.id}
                  className="rounded border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[var(--text)]">
                        #{f.prediction.rank} {f.id}
                      </span>
                      <span className="text-[var(--text)]">
                        {f.properties.farmer} · {f.properties.village}
                      </span>
                      <StatusBadge status={f.prediction.status} />
                      {f.synthetic && <SyntheticBadge />}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 text-xs">
                    <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text)]">Marathi</span>
                        <span className="font-mono">
                          {mrInfo.length} chars · {mrInfo.segments} seg
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text)]">{mr}</p>
                    </div>
                    <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text)]">English</span>
                        <span className="font-mono">
                          {enInfo.length} chars · {enInfo.segments} seg
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text)]">{en}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function SmsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 text-sm text-[var(--text-muted)]">
          Loading SMS composer...
        </div>
      }
    >
      <SmsComposerInner />
    </Suspense>
  );
}
