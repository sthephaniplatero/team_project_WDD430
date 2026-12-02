import { CalendarCheck2, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AppointmentsTabs } from "@/components/appointments/AppointmentsTabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { APPOINTMENT_TABS, type AppointmentTab } from "@/lib/appointment-tabs";
import { listAppointments } from "@/lib/appointments";
import { getCurrentUser } from "@/lib/auth";

/** Upcoming / Past / Cancelled appointments of the signed-in user (SPECIFICATION.md §11.1, US6). */
export default function AppointmentsPage({ searchParams }: PageProps<"/dashboard/appointments">) {
  return (
    <div className="flex flex-col">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-brand to-brand-container px-6 pt-6 pb-20 text-white shadow-[0_24px_48px_-24px_rgb(0_92_85/60%)] sm:px-8 sm:pt-8 sm:pb-24">
        <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-amber-400/25 blur-3xl" />
        <div className="relative flex items-start justify-between gap-6">
          <div className="flex flex-col gap-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-caption text-teal-100">
              <Link href="/dashboard" className="hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-white">
                Workspace
              </Link>
              <ChevronRight aria-hidden="true" className="size-3.5" />
              <span aria-current="page" className="font-semibold text-white">
                Appointments
              </span>
            </nav>
            <h1 className="text-headline-lg-mobile text-white md:text-headline-lg">My appointments</h1>
            <p className="max-w-xl text-body text-teal-50">
              What is coming up, what you have finished and what was cancelled, all in one place.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="hidden size-20 shrink-0 items-center justify-center rounded-3xl bg-white/10 ring-1 ring-white/25 backdrop-blur-sm sm:flex"
          >
            <CalendarCheck2 className="size-9" strokeWidth={1.5} />
          </span>
        </div>
      </header>

      {/* Pulled up so the key numbers overlap the bottom edge of the hero. */}
      <div className="relative z-10 -mt-14 sm:-mt-16">
        <Suspense fallback={<AppointmentsSkeleton />}>
          <AppointmentsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function AppointmentsContent({ searchParams }: { searchParams: PageProps<"/dashboard/appointments">["searchParams"] }) {
  // Read the session first: it makes the page dynamic before we look at the clock.
  const user = await getCurrentUser();
  const now = new Date();

  const [upcoming, past, cancelled] = await Promise.all(
    APPOINTMENT_TABS.map((tab) => listAppointments({ userId: user.id, role: user.role, tab, now })),
  );

  const requested = (await searchParams).tab;
  const initialTab = APPOINTMENT_TABS.find((tab) => tab === requested) ?? ("upcoming" satisfies AppointmentTab);

  return (
    <AppointmentsTabs
      appointments={{ upcoming, past, cancelled }}
      initialTab={initialTab}
      role={user.role}
      profilePath={`/professionals/${user.id}`}
      serverNow={now.getTime()}
    />
  );
}

function AppointmentsSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Loading appointments">
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-12 w-full sm:w-72" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full sm:w-96" />
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}
