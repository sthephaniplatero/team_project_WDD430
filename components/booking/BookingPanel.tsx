"use client";

import { CalendarPlus, Clock3, Info, LogIn } from "lucide-react";
import Link from "next/link";
import { redirect, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BookingModal, type BookableService, type BookingProfessional } from "@/components/booking/BookingModal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";

type BookingPanelProps = {
  professional: BookingProfessional;
  services: BookableService[];
  /** The signed-in user, or `null` for a visitor. */
  viewer: { id: string; role: "CLIENT" | "PROFESSIONAL" } | null;
};

/**
 * The booking card in the `#booking` section of /professionals/[id] (issue #21, US4/US5).
 *
 * - The "Book" buttons on the service cards link to `?service=<id>#booking`: that service is
 *   preselected and, for a signed-in client, the BookingModal opens right away.
 * - Signed-out visitors are sent to /login?callbackUrl=… and come back to the same service.
 * - Professionals see booking disabled (only client accounts can book, §10 POST /api/appointments).
 */
export function BookingPanel({ professional, services, viewer }: BookingPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const serviceParam = searchParams.get("service");
  const requested = services.find((s) => s.serviceId === serviceParam) ?? null;

  const [serviceId, setServiceId] = useState<string>(requested?.serviceId ?? services[0]?.serviceId ?? "");
  const [open, setOpen] = useState(false);
  // The ?service= value already acted on, so a "Book" click opens the modal once.
  const [handledParam, setHandledParam] = useState<string | null>(null);

  const callbackUrl = `${pathname}${serviceId ? `?service=${encodeURIComponent(serviceId)}` : ""}#booking`;
  const loginHref = `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
  const canBook = viewer?.role === "CLIENT";

  // A signed-out visitor clicked "Book": sign in first, then come back to this service.
  if (!viewer && requested) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`${pathname}?service=${requested.serviceId}#booking`)}`);
  }

  // A client clicked "Book" on a service card: preselect it and open the modal
  // (state adjusted during render when the URL changes, as React recommends).
  if (serviceParam !== handledParam) {
    setHandledParam(serviceParam);
    if (requested) {
      setServiceId(requested.serviceId);
      if (canBook) setOpen(true);
    }
  }

  const selected = services.find((s) => s.serviceId === serviceId) ?? null;

  function closeModal(next: boolean) {
    setOpen(next);
    // Drop ?service= so the same "Book" button opens the modal again next time.
    if (!next && serviceParam) router.replace(`${pathname}#booking`, { scroll: false });
  }

  return (
    <div className="rounded-xl border border-outline-variant bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1">
        <p className="text-caption font-semibold uppercase tracking-wider text-brand">Book an appointment</p>
        <h2 id="booking-heading" className="text-ink">
          Book with {professional.name}
        </h2>
        <p className="inline-flex items-center gap-1.5 text-body-sm text-muted">
          <Clock3 aria-hidden="true" className="size-4" />
          Times shown in {professional.timezone}
        </p>
      </div>

      {services.length === 0 ? (
        <p className="mt-5 rounded-lg bg-surface-container-low px-4 py-3 text-body-sm text-muted">
          There are no services to book yet. Please check back later.
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="booking-service" className="text-sm font-semibold text-ink">
              Service
            </label>
            <Select
              id="booking-service"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              disabled={!canBook && viewer !== null}
            >
              {services.map((service) => (
                <option key={service.serviceId} value={service.serviceId}>
                  {service.title} · {service.durationMinutes} min · {service.priceLabel}
                </option>
              ))}
            </Select>
          </div>

          {canBook ? (
            <Button variant="accent" onClick={() => setOpen(true)} disabled={!selected}>
              <CalendarPlus aria-hidden="true" className="size-4" />
              Choose date &amp; time
            </Button>
          ) : viewer ? (
            <Button variant="accent" disabled aria-describedby="booking-disabled-reason">
              <CalendarPlus aria-hidden="true" className="size-4" />
              Choose date &amp; time
            </Button>
          ) : (
            <Link
              href={loginHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              <LogIn aria-hidden="true" className="size-4" />
              Sign in to book
            </Link>
          )}
        </div>
      )}

      {viewer && !canBook && (
        <p
          id="booking-disabled-reason"
          className="mt-4 flex items-start gap-2 rounded-lg bg-surface-container-low px-3 py-2.5 text-body-sm text-muted"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
          {viewer.id === professional.id
            ? "This is your public profile. Clients book your services here."
            : "Booking is only available to client accounts. Sign in with a client account to book."}
        </p>
      )}

      {canBook && open && selected && (
        <BookingModal
          professional={professional}
          service={selected}
          open={open}
          onOpenChange={closeModal}
          loginHref={loginHref}
        />
      )}
    </div>
  );
}
