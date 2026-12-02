import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { BriefcaseBusiness, CalendarDays, CalendarX2, CheckCircle2, Plus, Search, UsersRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ShareProfileButton } from "@/components/appointments/ShareProfileButton";
import { NextAppointmentCard } from "@/components/dashboard/NextAppointmentCard";
import { PeoplePanel, type PersonSummary } from "@/components/dashboard/PeoplePanel";
import { RecentPastList } from "@/components/dashboard/RecentPastList";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { listAppointments, type AppointmentListItem } from "@/lib/appointments";
import { getCurrentUser } from "@/lib/auth";
import type { Role } from "@/lib/constants";

const ctaClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none";

/** Overview: greeting, key numbers, the next appointment and recent history (SPECIFICATION.md §11.1, US6). */
export default function DashboardPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

/** The other person of an appointment: the client for a professional, the professional for a client. */
const otherPartyId = (a: AppointmentListItem, role: Role) => (role === "PROFESSIONAL" ? a.clientId : a.professionalId);

/** Distinct people the user has worked with (cancelled appointments excluded), most recent first. */
function summarizePeople(appointments: AppointmentListItem[], role: Role): PersonSummary[] {
  const people = new Map<string, PersonSummary>();
  const newestFirst = [...appointments].sort((a, b) => b.startTime.localeCompare(a.startTime));
  for (const appointment of newestFirst) {
    const id = otherPartyId(appointment, role);
    const existing = people.get(id);
    if (existing) existing.sessions += 1;
    else people.set(id, { id, name: appointment.otherPartyName, image: appointment.otherPartyImage, lastService: appointment.serviceTitle, sessions: 1 });
  }
  return [...people.values()];
}

/** "Today at 2:30 PM with Sarah N." for the stat card. */
function nextSummary(appointment: AppointmentListItem, now: Date) {
  const start = new TZDate(appointment.startTime, appointment.timezone);
  const day = (date: Date) => format(new TZDate(date, appointment.timezone), "yyyy-MM-dd");
  const when =
    day(start) === day(now)
      ? "Today"
      : day(start) === day(new Date(now.getTime() + 86_400_000))
        ? "Tomorrow"
        : format(start, "EEE, MMM d");
  return `${when} at ${format(start, "h:mm a")} with ${appointment.otherPartyName}`;
}

async function Overview() {
  // Read the session first: it makes the page dynamic before we look at the clock.
  const user = await getCurrentUser();
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    listAppointments({ userId: user.id, role: user.role, tab: "upcoming", now }),
    listAppointments({ userId: user.id, role: user.role, tab: "past", now }),
  ]);

  const isClient = user.role === "CLIENT";
  const firstName = user.name?.split(" ")[0] ?? "there";
  const people = summarizePeople([...upcoming, ...past], user.role);
  const next = upcoming[0];
  const latestServices = [...new Set(past.map((a) => a.serviceTitle))].slice(0, 2).join(", ");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-headline-lg-mobile text-ink md:text-headline-lg">Welcome back, {firstName}</h1>
          <p className="text-body text-muted">
            {isClient
              ? "Manage your upcoming sessions and find professionals to book."
              : "Here's what's coming up with your clients."}
          </p>
        </div>
        {isClient ? (
          <Link href="/professionals" className={ctaClass}>
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />
            Book a new session
          </Link>
        ) : (
          <Link href="/dashboard/services" className={ctaClass}>
            <BriefcaseBusiness aria-hidden="true" className="size-4" strokeWidth={2} />
            Manage services
          </Link>
        )}
      </header>

      <section aria-label="Summary" className="grid gap-4 md:grid-cols-3">
        <StatCard
          label="Upcoming appointments"
          value={upcoming.length}
          unit="Scheduled"
          icon={<CalendarDays className="size-5" strokeWidth={1.75} />}
          detail={next ? nextSummary(next, now) : "Nothing scheduled yet"}
        />
        <StatCard
          label="Past sessions"
          value={past.length}
          unit="Finished"
          tone="indigo"
          icon={<CheckCircle2 className="size-5" strokeWidth={1.75} />}
          detail={latestServices || "Your history will show up here"}
        />
        <StatCard
          label={isClient ? "Your professionals" : "Your clients"}
          value={people.length}
          unit={isClient ? "Specialists" : "People"}
          tone="amber"
          icon={<UsersRound className="size-5" strokeWidth={1.75} />}
          detail={
            people.length > 0
              ? `${people
                  .slice(0, 2)
                  .map((person) => person.name)
                  .join(", ")}${people.length > 2 ? ` +${people.length - 2} more` : ""}`
              : isClient
                ? "Book your first session to get started"
                : "Share your profile to get your first booking"
          }
        />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {next ? (
            <NextAppointmentCard appointment={next} role={user.role} serverNow={now.getTime()} />
          ) : (
            <EmptyState
              icon={<CalendarX2 aria-hidden="true" className="size-6" strokeWidth={1.75} />}
              title="No upcoming appointments"
              description={
                isClient
                  ? "Book a session with a professional and it will show up here."
                  : "Share your profile so clients can find you and book a time."
              }
              action={
                isClient ? (
                  <Link href="/professionals" className={ctaClass}>
                    <Search aria-hidden="true" className="size-4" strokeWidth={2} />
                    Browse professionals
                  </Link>
                ) : (
                  <ShareProfileButton profilePath={`/professionals/${user.id}`} />
                )
              }
            />
          )}
          <RecentPastList appointments={past.slice(0, 3)} total={past.length} role={user.role} />
        </div>

        <aside aria-label="People" className="flex flex-col gap-6">
          <PeoplePanel people={people.slice(0, 4)} role={user.role} />
          {!isClient && (
            <section aria-labelledby="share-heading" className="rounded-2xl bg-brand p-5 text-white shadow-sm">
              <h2 id="share-heading" className="text-heading-3 font-semibold">
                Get more bookings
              </h2>
              <p className="mt-1 mb-4 text-body-sm text-teal-100">
                Send clients your public profile so they can book you directly.
              </p>
              <ShareProfileButton profilePath={`/professionals/${user.id}`} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading your dashboard">
      <Skeleton className="h-28 rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}
