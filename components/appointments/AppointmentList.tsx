import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { Ban, CalendarCheck2, CalendarClock, SearchX, Search } from "lucide-react";
import Link from "next/link";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { AppointmentCard } from "@/components/appointments/AppointmentCard";
import { ShareProfileButton } from "@/components/appointments/ShareProfileButton";
import { useNow } from "@/components/appointments/useNow";
import { EmptyState } from "@/components/ui/EmptyState";
import { availableActions } from "@/lib/appointment-actions";
import type { AppointmentTab } from "@/lib/appointment-tabs";
import type { AppointmentListItem } from "@/lib/appointments";
import type { Role } from "@/lib/constants";
import { formatStartsIn } from "@/lib/countdown";

type AppointmentListProps = {
  appointments: AppointmentListItem[];
  tab: AppointmentTab;
  role: Role;
  /** Public profile path of the signed-in professional, e.g. /professionals/abc123. */
  profilePath: string;
  /** The search text. When set and nothing matches, a "no results" state replaces the tab's empty state. */
  query: string;
  onClearQuery: () => void;
  /** Server time (ms) at render: keeps hydration identical; the client then takes over. */
  serverNow: number;
  /** Called after an appointment was rescheduled, cancelled or completed, with a message to announce. */
  onChanged: (message: string) => void;
};

const EMPTY_COPY: Record<AppointmentTab, { icon: typeof CalendarClock; title: string; client: string; professional: string }> = {
  upcoming: {
    icon: CalendarClock,
    title: "No upcoming appointments",
    client: "Book a session with a professional and it will show up here.",
    professional: "Share your profile so clients can find you and book a time.",
  },
  past: {
    icon: CalendarCheck2,
    title: "No past appointments yet",
    client: "Sessions you have attended will appear here, so you can look back on them.",
    professional: "Once you have served your first client, your session history will appear here.",
  },
  cancelled: {
    icon: Ban,
    title: "No cancelled appointments",
    client: "Good news: nothing has been cancelled. Cancelled sessions are kept here for your records.",
    professional: "Good news: nothing has been cancelled. Cancelled sessions are kept here for your records.",
  },
};

const browseLinkClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none";

/** The appointments of one tab, or its empty state with a call to action (US6). */
export function AppointmentList({
  appointments,
  tab,
  role,
  profilePath,
  query,
  onClearQuery,
  serverNow,
  onChanged,
}: AppointmentListProps) {
  const now = new Date(useNow(serverNow));

  if (appointments.length === 0) {
    if (query) {
      return (
        <EmptyState
          icon={<SearchX aria-hidden="true" className="size-6" strokeWidth={1.75} />}
          title="No matching appointments"
          description={`Nothing in this tab matches “${query}”. Check the spelling or try a shorter search.`}
          action={
            <button
              type="button"
              onClick={onClearQuery}
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-300 bg-card px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              Clear search
            </button>
          }
        />
      );
    }

    const copy = EMPTY_COPY[tab];
    const Icon = copy.icon;
    const isClient = role === "CLIENT";

    return (
      <EmptyState
        icon={<Icon aria-hidden="true" className="size-6" strokeWidth={1.75} />}
        title={copy.title}
        description={isClient ? copy.client : copy.professional}
        action={
          isClient ? (
            <Link href="/professionals" className={browseLinkClass}>
              <Search aria-hidden="true" className="size-4" strokeWidth={2} />
              Browse professionals
            </Link>
          ) : (
            <ShareProfileButton profilePath={profilePath} />
          )
        }
      />
    );
  }

  const groups = groupByDay(appointments, now);
  let featuredId: string | null = null;
  if (tab === "upcoming") {
    const first = appointments[0];
    if (first && new Date(first.startTime).getTime() > now.getTime()) featuredId = first.id;
  }

  return (
    <div className="flex flex-col gap-8">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`day-${group.key}`}>
          <h3 id={`day-${group.key}`} className="flex items-center gap-3 text-body-sm font-semibold text-ink">
            <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full bg-brand ring-4 ring-teal-100" />
            {group.label}
            <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-caption font-semibold text-slate-600 tabular-nums">
              {group.items.length}
            </span>
          </h3>

          <ul className="mt-3 ml-[6px] flex flex-col gap-4 border-l-2 border-slate-200 pl-5 sm:pl-6">
            {group.items.map((appointment) => {
              const order = appointments.indexOf(appointment);
              const startTime = new Date(appointment.startTime);
              // Buttons come from the §6.2 rules, evaluated against the current time.
              const featured = appointment.id === featuredId;
              const actions = availableActions(
                { status: appointment.status, startTime, endTime: new Date(appointment.endTime) },
                role,
                now,
              );
              const isUpcoming = tab === "upcoming" && startTime.getTime() > now.getTime();

              return (
                <li key={appointment.id} className="fade-up" style={{ "--i": Math.min(order, 8) } as React.CSSProperties}>
                  <AppointmentCard
                    appointment={appointment}
                    featured={featured}
                    otherPartyRole={role === "CLIENT" ? "Your professional" : "Your client"}
                    startsInLabel={isUpcoming ? formatStartsIn(startTime, now) : undefined}
                    actions={
                      actions.length > 0 && (
                        <AppointmentActions
                          appointment={appointment}
                          role={role}
                          actions={actions}
                          onChanged={onChanged}
                          onDark={featured}
                        />
                      )
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

type DayGroup = { key: string; label: string; items: AppointmentListItem[] };

/** Groups appointments by calendar day in the professional's time zone, keeping the incoming order. */
function groupByDay(appointments: AppointmentListItem[], now: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const appointment of appointments) {
    const zone = appointment.timezone;
    const start = new TZDate(appointment.startTime, zone);
    const key = format(start, "yyyy-MM-dd");

    let group = groups.find((g) => g.key === key);
    if (!group) {
      const today = format(new TZDate(now, zone), "yyyy-MM-dd");
      const tomorrow = format(new TZDate(now.getTime() + 86_400_000, zone), "yyyy-MM-dd");
      const sameYear = format(start, "yyyy") === format(new TZDate(now, zone), "yyyy");
      const label =
        key === today
          ? "Today"
          : key === tomorrow
            ? "Tomorrow"
            : format(start, sameYear ? "EEEE, MMM d" : "EEEE, MMM d, yyyy");
      group = { key, label, items: [] };
      groups.push(group);
    }
    group.items.push(appointment);
  }
  return groups;
}
