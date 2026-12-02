import type { ReactNode } from "react";

type StatCardTone = "teal" | "indigo" | "amber";

const TONES: Record<StatCardTone, string> = {
  teal: "bg-teal-50 text-brand",
  indigo: "bg-indigo-50 text-indigo-700",
  amber: "bg-amber-50 text-amber-700",
};

type StatCardProps = {
  label: string;
  /** The big number. */
  value: number | string;
  /** Small word next to the number, e.g. "Scheduled". */
  unit?: string;
  /** One line under the number, e.g. "Today at 2:30 PM with Sarah N.". */
  detail?: ReactNode;
  icon: ReactNode;
  tone?: StatCardTone;
};

/** Metric tile for the dashboard overview: round icon, large number, short subtext (§8.5). */
export function StatCard({ label, value, unit, detail, icon, tone = "teal" }: StatCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-body-sm font-medium text-muted">{label}</p>
        <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-full ${TONES[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="flex items-baseline gap-2">
        <span className="text-4xl leading-none font-bold tracking-tight text-ink tabular-nums">{value}</span>
        {unit && <span className="text-body-sm font-semibold text-muted">{unit}</span>}
      </p>
      {detail && <p className="line-clamp-2 min-h-11 text-body-sm text-muted">{detail}</p>}
    </div>
  );
}
