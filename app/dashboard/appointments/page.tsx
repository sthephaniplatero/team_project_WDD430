import { CalendarCheck2 } from "lucide-react";
import { Suspense } from "react";
import { AppointmentsTabs } from "@/components/appointments/AppointmentsTabs";
import { PageHero } from "@/components/layout/PageHero";
import { Skeleton } from "@/components/ui/Skeleton";
import { APPOINTMENT_TABS, type AppointmentTab } from "@/lib/appointment-tabs";
import { listAppointments } from "@/lib/appointments";
import { getCurrentUser } from "@/lib/auth";

/** Upcoming / Past / Cancelled appointments of the signed-in user (SPECIFICATION.md §11.1, US6). */
export default function AppointmentsPage({ searchParams }: PageProps<"/dashboard/appointments">) {
  return (
    <div className="flex flex-col">
      <PageHero
        crumbs={[{ label: "Workspace", href: "/dashboard" }, { label: "Appointments" }]}
        title="My appointments"
        description="What is coming up, what you have finished and what was cancelled, all in one place."
        icon={<CalendarCheck2 className="size-9" strokeWidth={1.5} />}
      />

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
