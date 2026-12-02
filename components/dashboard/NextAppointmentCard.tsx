"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowUpRight, CalendarDays, CheckCircle2, Hourglass, StickyNote, Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { useNow } from "@/components/appointments/useNow";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { availableActions } from "@/lib/appointment-actions";
import type { AppointmentListItem } from "@/lib/appointments";
import type { Role } from "@/lib/constants";
import { formatStartsIn } from "@/lib/countdown";
import { formatMoney } from "@/lib/money";
import { zoneOffsetLabel } from "@/lib/time-format";

type NextAppointmentCardProps = {
  appointment: AppointmentListItem;
  role: Role;
  /** Server time (ms) at render, so the first client render matches the server's. */
  serverNow: number;
};


/** "Today", "Tomorrow" or "Wed, Dec 3", judged in the appointment's own time zone. */
function dayLabel(start: TZDate, now: Date, timeZone: string) {
  const day = (date: Date) => format(new TZDate(date, timeZone), "yyyy-MM-dd");
  if (day(start) === day(now)) return "Today";
  if (day(start) === day(new Date(now.getTime() + 24 * 60 * 60 * 1000))) return "Tomorrow";
  return format(start, "EEE, MMM d");
}

/**
 * The next upcoming appointment, in full: countdown, who and what, when (with its time zone),
 * and the actions §6.2 allows right now.
 */
export function NextAppointmentCard({ appointment, role, serverNow }: NextAppointmentCardProps) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const now = new Date(useNow(serverNow));

  const start = new TZDate(appointment.startTime, appointment.timezone);
  const end = new TZDate(appointment.endTime, appointment.timezone);
  const isClient = role === "CLIENT";
  const actions = availableActions(
    { status: appointment.status, startTime: new Date(appointment.startTime), endTime: new Date(appointment.endTime) },
    role,
    now,
  );

  return (
    <article
      aria-label="Next appointment"
      aria-busy={isRefreshing || undefined}
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm transition-opacity ${isRefreshing ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-brand px-5 py-3 text-white sm:px-6">
        <p className="flex items-center gap-2 text-body-sm font-semibold">
          <Timer aria-hidden="true" className="size-4" strokeWidth={2} />
          {formatStartsIn(new Date(appointment.startTime), now)}
        </p>
        <Badge variant={appointment.status === "PENDING" ? "pending" : "confirmed"}>
          {appointment.status === "PENDING" ? "Pending" : "Confirmed"}
        </Badge>
      </div>

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {notice && (
          <p role="status" className="flex items-center gap-2 rounded-lg bg-teal-50 px-4 py-3 text-sm font-medium text-brand">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
            {notice}
          </p>
        )}

        <div className="flex items-center gap-4">
          <Avatar name={appointment.otherPartyName} src={appointment.otherPartyImage} size="lg" />
          <div className="min-w-0">
            <h3 className="truncate text-headline-sm font-semibold text-ink">{appointment.otherPartyName}</h3>
            <p className="text-body-sm text-muted">{isClient ? "Your professional" : "Your client"}</p>
          </div>
        </div>

        <div className="rounded-xl bg-teal-tint p-4 ring-1 ring-teal-border">
          <p className="text-caption font-semibold tracking-wider text-brand uppercase">Service</p>
          <p className="mt-1 text-heading-3 font-semibold text-ink">{appointment.serviceTitle}</p>
          {appointment.notes && (
            <p className="mt-2 flex items-start gap-2 text-body-sm text-muted">
              <StickyNote aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>{appointment.notes}</span>
            </p>
          )}
        </div>

        <dl className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-brand">
              <CalendarDays className="size-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <dt className="text-caption text-muted">Date &amp; time</dt>
              <dd className="font-semibold text-ink">
                {dayLabel(start, now, appointment.timezone)}, {format(start, "MMM d, yyyy")}
              </dd>
              <dd className="text-body-sm text-muted">
                {format(start, "h:mm a")} – {format(end, "h:mm a")} {zoneOffsetLabel(start, appointment.timezone)}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Hourglass className="size-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <dt className="text-caption text-muted">Duration &amp; price</dt>
              <dd className="font-semibold text-ink">{appointment.durationMinutes} minutes</dd>
              <dd className="text-body-sm text-muted">{formatMoney(appointment.price, appointment.currency)}</dd>
            </div>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          {actions.length > 0 && (
            <AppointmentActions
              appointment={appointment}
              role={role}
              actions={actions}
              onChanged={(message) => {
                setNotice(message);
                startRefresh(() => router.refresh());
              }}
            />
          )}
          {isClient && (
            <Link
              href={`/professionals/${appointment.professionalId}`}
              className="ml-auto inline-flex min-h-10 items-center gap-1 rounded-md px-3 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
            >
              View profile
              <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={2} />
            </Link>
          )}
        </div>

        {actions.includes("reschedule") && (
          <p className="text-caption text-muted">You can reschedule or cancel until the session starts.</p>
        )}
      </div>
    </article>
  );
}
