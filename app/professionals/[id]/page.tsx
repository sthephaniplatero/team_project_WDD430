import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookingPanel } from "@/components/booking/BookingPanel";
import { ProfileHeader } from "@/components/professionals/ProfileHeader";
import { ProfileAvailability } from "@/components/professionals/ProfileAvailability";
import { ServiceList } from "@/components/services/ServiceList";
import { EmptyState } from "@/components/ui/EmptyState";
import { auth } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getProfessionalProfile } from "@/lib/professionals";

type ProfessionalParams = {
  params: Promise<{ id: string }>;
};

type ProfessionalPageProps = ProfessionalParams & {
  searchParams: Promise<{ service?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: ProfessionalParams): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const professional = await getProfessionalProfile(id);

  if (!professional) {
    return { title: "Professional not found | Viable" };
  }

  return {
    title: `${professional.name} | Viable`,
    description:
      professional.profile.headline ||
      `Explore services offered by ${professional.name}.`,
  };
}

export default function ProfessionalPage({
  params,
  searchParams,
}: ProfessionalPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="h-72 animate-pulse rounded-xl bg-slate-100" />
        </div>
      }
    >
      <ProfessionalProfile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProfessionalProfile({
  params,
  searchParams,
}: ProfessionalPageProps) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [professional, session] = await Promise.all([
    getProfessionalProfile(id),
    auth(),
  ]);

  if (!professional) {
    notFound();
  }

  const viewer = session?.user?.id
    ? { id: session.user.id, role: session.user.role }
    : null;
  const canBook = viewer?.role === "CLIENT";

  const services = professional.services.map((service) => ({
    serviceId: service.serviceId,
    title: service.title,
    description: service.description,
    durationMinutes: service.durationMinutes,
    priceLabel: formatMoney(service.price, service.currency),
    isActive: true,
  }));
  const requestedServiceId = typeof query.service === "string" ? query.service : "";
  const selectedServiceId =
    services.find((service) => service.serviceId === requestedServiceId)?.serviceId ??
    services[0]?.serviceId ??
    "";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <ProfileHeader professional={professional} />
      <section className="mt-10" aria-labelledby="services-heading">
        <div className="mb-5">
          <p className="text-caption font-semibold uppercase tracking-wider text-brand">
            What I offer
          </p>
          <h2 id="services-heading" className="mt-1 text-ink">
            Services
          </h2>
        </div>
        <ServiceList
          services={services}
          mode="public"
          emptyTitle="Services coming soon"
          emptyDescription="This professional has not published any services yet."
        />
      </section>
      {services.length ? (
        <>
          {/* Visitors and professionals can look at free times (#20). Clients book
              in the BookingModal instead, so they don't see two calendars (#21). */}
          {!canBook && (
            <ProfileAvailability
              key={selectedServiceId}
              professionalId={professional.id}
              workingDays={professional.profile.workingDays}
              timezone={professional.profile.timezone}
              services={services}
              initialServiceId={selectedServiceId}
            />
          )}
          <section
            id={canBook ? "booking" : "book"}
            aria-labelledby="booking-heading"
            className={canBook ? "mt-10 scroll-mt-24" : "mt-6 scroll-mt-24"}
          >
            <BookingPanel
              professional={{
                id: professional.id,
                name: professional.name,
                workingDays: professional.profile.workingDays,
                timezone: professional.profile.timezone,
              }}
              services={services}
              viewer={viewer}
            />
          </section>
        </>
      ) : (
        <section id="booking" className="mt-10" aria-label="Booking">
          <EmptyState
            title="Booking coming soon"
            description="This professional has not published any services to book yet."
          />
        </section>
      )}
    </div>
  );
}
