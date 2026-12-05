import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { CalendarCheck2, CalendarDays, CircleCheckBig, Clock3, NotebookPen, UserRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { getCurrentUser } from "@/lib/auth";
import { getBookingSummary } from "@/lib/booking-summary";
import { formatMoney } from "@/lib/money";
import { zoneOffsetLabel } from "@/lib/time-format";

export const metadata: Metadata = {
  title: "Booking confirmed | Viable",
  robots: { index: false, follow: false },
};

type SuccessPageProps = PageProps<"/professionals/[id]/book/success">;

/** Summary shown right after a client books (issue #21, US5). */
export default function BookingSuccessPage({ params, searchParams }: SuccessPageProps) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-slate-100" />}>
        <BookingSuccess params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BookingSuccess({ params, searchParams }: SuccessPageProps) {
  // Reading the session makes the page dynamic; signed-out visitors go to /login.
  const user = await getCurrentUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const appointmentId = typeof query.appointment === "string" ? query.appointment : "";

  const booking = await getBookingSummary({ appointmentId, clientId: user.id, professionalId: id });
  if (!booking) notFound();

  const start = new TZDate(booking.startTime, booking.timezone);
  const end = new TZDate(booking.endTime, booking.timezone);

  return (
    <section
      aria-labelledby="success-heading"
      className="rounded-xl border border-outline-variant bg-card p-6 shadow-sm sm:p-9"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-teal-50 text-brand">
          <CircleCheckBig aria-hidden="true" className="size-7" strokeWidth={1.75} />
        </span>
        <h1 id="success-heading" className="text-ink">
          Your booking is confirmed
        </h1>
        <p className="max-w-md text-body text-muted">
          {booking.professionalName} is expecting you. You can reschedule or cancel it from your appointments.
        </p>
        <Badge variant={booking.status === "CONFIRMED" ? "confirmed" : "neutral"}>
          {booking.status.charAt(0) + booking.status.slice(1).toLowerCase()}
        </Badge>
      </div>

      <dl className="mt-8 divide-y divide-slate-100 rounded-lg border border-slate-200">
        <SummaryRow icon={<CalendarCheck2 className="size-4" />} label="Service">
          {booking.serviceTitle}
        </SummaryRow>
        <SummaryRow icon={<UserRound className="size-4" />} label="With">
          {booking.professionalName}
        </SummaryRow>
        <SummaryRow icon={<CalendarDays className="size-4" />} label="Date">
          {format(start, "EEEE, MMMM d, yyyy")}
        </SummaryRow>
        <SummaryRow icon={<Clock3 className="size-4" />} label="Time">
          {format(start, "h:mm a")} – {format(end, "h:mm a")} {zoneOffsetLabel(booking.startTime, booking.timezone)}
          <span className="block text-caption font-normal text-muted">
            Times shown in {booking.timezone} · {booking.durationMinutes} min
          </span>
        </SummaryRow>
        <SummaryRow icon={<Wallet className="size-4" />} label="Price">
          {formatMoney(booking.price, booking.currency)}
        </SummaryRow>
        {booking.notes && (
          <SummaryRow icon={<NotebookPen className="size-4" />} label="Your notes">
            <span className="font-normal whitespace-pre-line">{booking.notes}</span>
          </SummaryRow>
        )}
      </dl>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/dashboard/appointments"
          className="inline-flex min-h-12 items-center justify-center rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          View my appointments
        </Link>
        <Link
          href={`/professionals/${id}`}
          className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-300 bg-card px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          Back to profile
        </Link>
      </div>
    </section>
  );
}

function SummaryRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
      <dt className="flex w-32 shrink-0 items-center gap-2 text-body-sm text-muted">
        <span aria-hidden="true" className="text-brand">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="text-body-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}
