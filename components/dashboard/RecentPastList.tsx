import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowRight, CalendarCheck2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { AppointmentListItem } from "@/lib/appointments";
import type { Role } from "@/lib/constants";

type RecentPastListProps = {
  appointments: AppointmentListItem[];
  /** Total past appointments, for the "View all" link. */
  total: number;
  role: Role;
};

/** The latest past sessions, each with a shortcut to book the same professional again. */
export function RecentPastList({ appointments, total, role }: RecentPastListProps) {
  if (appointments.length === 0) return null;

  return (
    <section aria-labelledby="recent-past-heading" className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="recent-past-heading" className="text-headline-sm font-semibold text-ink">
            Recent sessions
          </h2>
          <p className="text-body-sm text-muted">Your latest finished appointments.</p>
        </div>
        <Link
          href="/dashboard/appointments?tab=past"
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        >
          View all ({total})
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {appointments.map((appointment) => {
          const start = new TZDate(appointment.startTime, appointment.timezone);
          return (
            <li
              key={appointment.id}
              className="flex flex-wrap items-center gap-4 rounded-xl bg-surface-container-low p-4"
            >
              <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <CalendarCheck2 className="size-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{appointment.serviceTitle}</span>
                  {appointment.status === "COMPLETED" && <Badge variant="completed">Completed</Badge>}
                </p>
                <p className="text-body-sm text-muted">
                  {appointment.otherPartyName} · {format(start, "MMM d, yyyy")} · {appointment.durationMinutes} min
                </p>
              </div>
              {role === "CLIENT" && (
                <Link
                  href={`/professionals/${appointment.professionalId}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-card px-3 text-sm font-semibold text-ink transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  Book again
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
