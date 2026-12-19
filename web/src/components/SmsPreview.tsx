/** One SMS rendered as it would read on a phone, with length and segment meta in mono. */
export function SmsPreview({
  lang,
  meta,
  text,
  marathi = false,
}: {
  lang: string;
  meta: { length: number; segments: number; encoding?: string };
  text: string;
  marathi?: boolean;
}) {
  return (
    <div className="flex flex-col gap-8 rounded-sm bg-paper-raised p-16 shadow-[var(--shadow-ring)]">
      <div className="flex items-baseline justify-between gap-8">
        <span className="text-[14px] font-medium leading-[20px] text-ink">{lang}</span>
        <span className="meta text-ink-faint">
          {meta.length} chars · {meta.segments} seg{meta.encoding ? ` · ${meta.encoding}` : ""}
        </span>
      </div>
      <p lang={marathi ? "mr" : "en"} className="m-0 text-[14px] leading-[22px] text-ink">
        {text}
      </p>
    </div>
  );
}
