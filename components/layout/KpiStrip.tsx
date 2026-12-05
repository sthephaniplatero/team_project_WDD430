import type { CSSProperties, ReactNode } from "react";

export type Kpi = {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  /** Tailwind colours for the icon tile, e.g. "bg-teal-50 text-brand". */
  tone: string;
};

/** A row of compact metric cards that fade in one after another. */
export function KpiStrip({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <section aria-label={label} className="grid gap-3 sm:grid-cols-3">
      {items.map((kpi, index) => (
        <div
          key={kpi.label}
          className="surface-card fade-up flex items-center gap-4 p-4"
          style={{ "--i": index } as CSSProperties}
        >
          <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${kpi.tone}`}>
            {kpi.icon}
          </span>
          <div className="min-w-0">
            <p className="text-caption font-medium text-muted">{kpi.label}</p>
            <p className="truncate text-headline-sm font-bold text-ink tabular-nums">{kpi.value}</p>
            <p className="truncate text-caption text-muted">{kpi.detail}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
