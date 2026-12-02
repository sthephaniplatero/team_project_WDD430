import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { History, Scale } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { AppointmentListItem } from "@/lib/appointments";

/** The cancellation rule (§6.2) and the latest finished sessions, side by side under the list. */
export function AppointmentsPolicies({ recentPast }: { recentPast: AppointmentListItem[] }) {
  return (
    <section aria-label="Policies and history" className="grid gap-4 md:grid-cols-2">
      <div className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-heading-3 font-semibold text-ink">
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-teal-50 text-brand">
            <Scale className="size-4" strokeWidth={1.75} />
          </span>
          Cancel &amp; reschedule
        </h2>
        <p className="mt-3 text-body-sm text-muted">
          You can <strong className="font-semibold text-ink">reschedule or cancel</strong> any upcoming appointment
          until it starts. A cancelled appointment frees its time slot and stays in your history, with the reason if
          you gave one.
        </p>
      </div>

      <div className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-heading-3 font-semibold text-ink">
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <History className="size-4" strokeWidth={1.75} />
          </span>
          Recent past sessions
        </h2>
        {recentPast.length === 0 ? (
          <p className="mt-3 text-body-sm text-muted">Finished sessions will appear here.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {recentPast.map((appointment) => (
              <li
                key={appointment.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-body-sm font-semibold text-ink">{appointment.serviceTitle}</p>
                  <p className="truncate text-caption text-muted">
                    {format(new TZDate(appointment.startTime, appointment.timezone), "MMM d")} · {appointment.otherPartyName}
                  </p>
                </div>
                {appointment.status === "COMPLETED" && <Badge variant="completed">Completed</Badge>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
