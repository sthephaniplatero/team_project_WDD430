"use client";

import { CalendarRange, Hourglass, Timer } from "lucide-react";
import { useNow } from "@/components/appointments/useNow";
import type { AppointmentListItem } from "@/lib/appointments";
import { formatStartsIn } from "@/lib/countdown";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** 90 → "1h 30m", 120 → "2h", 45 → "45m". */
function formatHours(totalMinutes: number): string {
  if (totalMinutes === 0) return "0h";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

type Kpi = { label: string; value: string; detail: string; icon: React.ReactNode; tone: string };

/** Three at-a-glance numbers about the next 7 days, from the user's real upcoming appointments. */
export function AppointmentsKpis({ upcoming, serverNow }: { upcoming: AppointmentListItem[]; serverNow: number }) {
  const now = new Date(useNow(serverNow));

  const next = upcoming.find((a) => new Date(a.startTime) > now);
  const thisWeek = upcoming.filter((a) => {
    const start = new Date(a.startTime).getTime();
    return start > now.getTime() && start <= now.getTime() + WEEK_MS;
  });
  const minutes = thisWeek.reduce((sum, a) => sum + a.durationMinutes, 0);

  const kpis: Kpi[] = [
    {
      label: "Next appointment",
      value: next ? formatStartsIn(new Date(next.startTime), now).replace("Starts in ", "In ") : "None",
      detail: next ? `${next.serviceTitle} · ${next.otherPartyName}` : "Nothing scheduled yet",
      icon: <Timer className="size-5" strokeWidth={1.75} />,
      tone: "bg-teal-50 text-brand",
    },
    {
      label: "Next 7 days",
      value: String(thisWeek.length),
      detail: thisWeek.length === 1 ? "appointment" : "appointments",
      icon: <CalendarRange className="size-5" strokeWidth={1.75} />,
      tone: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Time booked",
      value: formatHours(minutes),
      detail: "over the next 7 days",
      icon: <Hourglass className="size-5" strokeWidth={1.75} />,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <section aria-label="This week at a glance" className="grid gap-3 sm:grid-cols-3">
      {kpis.map((kpi, index) => (
        <div
          key={kpi.label}
          className="surface-card fade-up flex items-center gap-4 p-4"
          style={{ "--i": index } as React.CSSProperties}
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
