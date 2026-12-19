import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

/** Shared Folio building blocks for KapniSetu pages. Styles come from the fo- classes and tokens. */

const ICON = { className: "fo-icon", strokeWidth: 1.5, "aria-hidden": true } as const;
export const iconProps = ICON;

/** App page frame: fluid content, 32px padding on wide screens. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`ks-enter mx-auto w-full max-w-[1440px] px-16 py-24 sm:px-32 sm:py-32 ${className}`}>
      {children}
    </div>
  );
}

/** Page header: serif title (display-s), optional meta line and actions. */
export function PageHeader({
  title,
  meta,
  dek,
  badges,
  actions,
}: {
  title: ReactNode;
  meta?: ReactNode;
  dek?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-20 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex min-w-0 flex-col gap-8">
        {meta && <p className="meta m-0 text-ink-faint">{meta}</p>}
        <div className="flex flex-wrap items-center gap-12">
          <h1 className="fo-display display-s m-0 text-ink">{title}</h1>
          {badges}
        </div>
        {dek && <p className="m-0 max-w-[68ch] text-[16px] leading-[24px] text-ink-soft">{dek}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-8">{actions}</div>}
    </header>
  );
}

/** A well: grouped content pressed into the paper. */
export function Panel({
  children,
  className = "",
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={`rounded-md bg-well p-24 ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** Panel heading row: sans title, optional meta and right-hand slot. */
export function PanelHead({
  title,
  meta,
  end,
  className = "",
}: {
  title: ReactNode;
  meta?: ReactNode;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-12 ${className}`}>
      <div className="flex min-w-0 flex-col gap-4">
        <h2 className="fo-card-title">{title}</h2>
        {meta && <p className="meta m-0 text-ink-faint">{meta}</p>}
      </div>
      {end && <div className="flex flex-wrap items-center gap-8">{end}</div>}
    </div>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <Page>
      <div className="flex items-center gap-8 text-[14px] leading-[20px] text-ink-soft" role="status">
        <span className="fo-spinner" aria-hidden="true" />
        {children}
      </div>
    </Page>
  );
}

export function ErrorNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="fo-callout fo-callout--negative" role="alert">
      <CircleAlert {...ICON} />
      <div className="fo-callout-text">
        <p className="fo-callout-title">{title}</p>
        <p className="fo-callout-body">{children}</p>
      </div>
    </div>
  );
}

/** Two-column definition row used in detail panels. */
export function DefRow({ term, children }: { term: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-12 py-8 shadow-[inset_0_-1px_0_var(--rule)] last:shadow-none">
      <dt className="text-[13px] leading-[20px] text-ink-soft">{term}</dt>
      <dd className="m-0 text-right text-[14px] leading-[20px] text-ink tabular-nums">{children}</dd>
    </div>
  );
}

/** Folio segmented control: radio semantics, selected segment raised. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="fo-segmented">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="fo-segment"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
