"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronDown, Copy, Info, RotateCcw } from "lucide-react";
import { SmsPreview } from "@/components/SmsPreview";
import { StatusBadge, STATUS_META, SyntheticBadge } from "@/components/StatusBadge";
import { ErrorNotice, Loading, Page, PageHeader, Panel, PanelHead, Segmented, iconProps } from "@/components/folio";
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
    return (
      <Page>
        <ErrorNotice title="The SMS composer did not load">{error}. Reload the page to try again.</ErrorNotice>
      </Page>
    );
  }

  if (!data) {
    return <Loading>Loading SMS composer</Loading>;
  }

  return (
    <Page className="flex max-w-[1200px] flex-col gap-32">
      <PageHeader
        title="Farmer SMS alerts"
        badges={(data.usingFixtures || data.fields.some((f) => f.synthetic)) && <SyntheticBadge />}
        dek="Harvest alerts in Marathi and English, written from each field's current prediction. Preview one field or every field ready to cut."
      />

      <div className="fo-callout fo-callout--caution">
        <Info {...iconProps} />
        <div className="fo-callout-text">
          <p className="fo-callout-title">Sending is not connected yet</p>
          <p className="fo-callout-body">These are previews. Sending needs an SMS gateway, which is the next step.</p>
        </div>
      </div>

      {selectedField && (
        <Panel aria-labelledby="composer-heading" className="flex flex-col gap-20">
          <div className="flex flex-col gap-16 md:flex-row md:items-start md:justify-between">
            <div className="flex flex-col gap-4">
              <h2 id="composer-heading" className="fo-card-title">
                One field
              </h2>
              <div className="flex flex-wrap items-center gap-8 text-[13px] leading-[20px] text-ink-soft">
                <span className="text-ink">{selectedField.properties.farmer}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedField.properties.village}, {selectedField.properties.taluka}
                </span>
                <StatusBadge status={selectedField.prediction.status} />
                {selectedField.synthetic && <SyntheticBadge />}
                <Link href={`/field/${selectedField.id}`} className="fo-link">
                  View field
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-8">
              <div className="fo-control">
                <select
                  value={selectedField.id}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setCustomDraft(null);
                  }}
                  aria-label="Field"
                  className="fo-input fo-select w-full appearance-none sm:w-[288px]"
                >
                  {data.fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      #{f.prediction.rank} {f.id} · {f.properties.village} · {STATUS_META[f.prediction.status]?.label}
                    </option>
                  ))}
                </select>
                <ChevronDown {...iconProps} className="fo-icon fo-select-chevron" />
              </div>

              <Segmented
                label="Message language"
                value={language}
                onChange={(v) => {
                  setLanguage(v);
                  setCustomDraft(null);
                }}
                options={[
                  { value: "marathi", label: "मराठी" },
                  { value: "english", label: "English" },
                ]}
              />
            </div>
          </div>

          <div className="fo-field">
            <label htmlFor="sms-text" className="fo-label">
              Message
              <span className="fo-label-hint">
                {segInfo.length} chars · {segInfo.segments} {segInfo.segments === 1 ? "segment" : "segments"} ·{" "}
                {segInfo.encoding}, max {segInfo.maxPerSegment} per segment
              </span>
            </label>
            <textarea
              id="sms-text"
              rows={3}
              value={activeText}
              lang={language === "marathi" ? "mr" : "en"}
              onChange={(e) => setCustomDraft(e.target.value)}
              className="fo-input text-[16px] leading-[24px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-8">
            {customDraft !== null && (
              <button type="button" onClick={() => setCustomDraft(null)} className="fo-btn fo-btn--ghost">
                <RotateCcw {...iconProps} />
                Reset to template
              </button>
            )}
            <button type="button" onClick={() => handleCopy("single", activeText)} className="fo-btn">
              <Copy {...iconProps} />
              {copiedId === "single" ? "Copied" : "Copy text"}
            </button>
            <button
              type="button"
              disabled
              title="Sending needs an SMS gateway, the next step"
              className="fo-btn fo-btn--primary"
            >
              Send SMS
            </button>
          </div>
        </Panel>
      )}

      <Panel aria-labelledby="bulk-heading" className="flex flex-col gap-20">
        <PanelHead
          title={
            <span id="bulk-heading">
              Every field ready to cut <span className="meta text-ink-faint">{bulkFields.length}</span>
            </span>
          }
          meta="Bilingual previews from the current predictions"
          end={
            <Segmented
              label="Which fields"
              value={bulkScope}
              onChange={setBulkScope}
              options={[
                { value: "ripe", label: "Ripe only" },
                { value: "ripe_and_test", label: "Ripe and test now" },
              ]}
            />
          }
        />

        {bulkFields.length === 0 ? (
          <p className="m-0 text-[14px] leading-[20px] text-ink-soft">No fields have this status today.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {bulkFields.map((f) => {
              const mr = buildMarathiSms(f);
              const en = buildEnglishSms(f);
              return (
                <li key={f.id} className="flex flex-col gap-12 py-16 shadow-[inset_0_1px_0_var(--rule)]">
                  <div className="flex flex-wrap items-center gap-8 text-[14px] leading-[20px]">
                    <span className="meta text-ink-faint">#{f.prediction.rank}</span>
                    <Link href={`/field/${f.id}`} className="fo-link font-medium">
                      {f.id}
                    </Link>
                    <span className="text-ink-soft">
                      {f.properties.farmer} · {f.properties.village}
                    </span>
                    <StatusBadge status={f.prediction.status} />
                    {f.synthetic && <SyntheticBadge />}
                  </div>
                  <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
                    <SmsPreview lang="मराठी · Marathi" meta={countSmsSegments(mr)} text={mr} marathi />
                    <SmsPreview lang="English" meta={countSmsSegments(en)} text={en} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </Page>
  );
}

export default function SmsPage() {
  return (
    <Suspense fallback={<Loading>Loading SMS composer</Loading>}>
      <SmsComposerInner />
    </Suspense>
  );
}
