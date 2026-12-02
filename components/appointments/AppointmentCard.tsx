import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { Clock3, Globe2, Hourglass, MessageSquareQuote, Sparkles, Timer } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import type { AppointmentSummary } from "@/lib/appointments";
import type { AppointmentStatus } from "@/lib/constants";
import { formatMoney } from "@/lib/money";
import { zoneOffsetLabel } from "@/lib/time-format";

const STATUS_BADGE: Record<
  AppointmentStatus,
  { variant: "pending" | "confirmed" | "completed" | "cancelled"; label: string }
> = {
  PENDING: { variant: "pending", label: "Pending confirmation" },
  CONFIRMED: { variant: "confirmed", label: "Confirmed" },
  COMPLETED: { variant: "completed", label: "Completed" },
  CANCELLED: { variant: "cancelled", label: "Cancelled" },
};

/** The date block takes the colour of the status, so the list can be scanned at a glance. */
const TILE: Record<AppointmentStatus, string> = {
  PENDING: "bg-gradient-to-br from-amber-500 to-amber-400 text-ink",
  CONFIRMED: "bg-gradient-to-br from-brand to-brand-container text-white",
  COMPLETED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-rose-50 text-rose-600",
};

type AppointmentCardProps = {
  appointment: AppointmentSummary & { cancellationReason?: string; otherPartyImage?: string | null };
  /** Who the other person is to the viewer, e.g. "Your professional". */
  otherPartyRole?: string;
  /** Countdown chip for upcoming appointments, e.g. "Starts in 2h". */
  startsInLabel?: string;
  /** The one appointment to highlight: the next one coming up. */
  featured?: boolean;
  /** Rendered in the card footer, e.g. Reschedule / Cancel buttons. */
  actions?: React.ReactNode;
};

/**
 * Appointment summary: date block, service, other party, time with its zone, price (from the
 * booking's serviceSnapshot, so history stays correct) and a status badge (SPECIFICATION.md §11.2).
 * Times are shown in the professional's zone (§6.1).
 */
export function AppointmentCard({ appointment, otherPartyRole, startsInLabel, featured = false, actions }: AppointmentCardProps) {
  const start = new TZDate(appointment.startTime, appointment.timezone);
  const end = new TZDate(appointment.endTime, appointment.timezone);
  const status = STATUS_BADGE[appointment.status];
  const isCancelled = appointment.status === "CANCELLED";

  // Light card by default; the featured one is a dark teal gradient.
  const tone = featured
    ? {
        card: "bg-gradient-to-br from-teal-800 via-brand to-brand-container text-white shadow-[0_20px_40px_-20px_rgb(0_92_85/70%)] ring-1 ring-white/10",
        tile: "bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm",
        title: "text-white",
        meta: "text-teal-50",
        icon: "text-teal-100",
        person: "bg-white/10 ring-1 ring-white/15",
        name: "text-white",
        muted: "text-teal-100",
        chip: "bg-white/15 text-white",
      }
    : {
        card: "surface-card motion-safe:hover:-translate-y-0.5 hover:shadow-lg",
        tile: TILE[appointment.status],
        title: isCancelled ? "text-muted line-through decoration-1" : "text-ink",
        meta: "text-muted",
        icon: "text-brand",
        person: "bg-surface-container-low",
        name: "text-ink",
        muted: "text-muted",
        chip: "bg-teal-50 text-brand",
      };

  return (
    <article className={`flex flex-col gap-4 rounded-2xl p-4 transition-all duration-200 sm:flex-row sm:p-5 ${tone.card}`}>
      <time
        dateTime={appointment.startTime}
        className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl sm:size-20 ${tone.tile}`}
      >
        <span className="text-caption font-semibold tracking-wider uppercase opacity-90">{format(start, "EEE")}</span>
        <span className="text-3xl leading-none font-bold tabular-nums">{format(start, "d")}</span>
        <span className="text-caption font-semibold tracking-wider uppercase opacity-90">{format(start, "MMM")}</span>
        <span className="sr-only">{format(start, "EEEE, MMMM d, yyyy")}</span>
      </time>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {startsInLabel ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold ${tone.chip}`}>
              {featured ? (
                <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={2} />
              ) : (
                <Timer aria-hidden="true" className="size-3.5" strokeWidth={2} />
              )}
              {featured ? `Next up · ${startsInLabel.replace("Starts in ", "in ")}` : startsInLabel}
            </span>
          ) : (
            <span />
          )}
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>

        <div className="flex flex-col gap-1.5">
          <h4 className={`text-heading-3 font-semibold ${tone.title}`}>{appointment.serviceTitle}</h4>
          <dl className={`flex flex-wrap items-center gap-x-5 gap-y-1 text-body-sm ${tone.meta}`}>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Time</dt>
              <Clock3 aria-hidden="true" className={`size-4 ${tone.icon}`} strokeWidth={1.75} />
              <dd className="font-medium">
                {format(start, "h:mm a")} – {format(end, "h:mm a")}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Time zone</dt>
              <Globe2 aria-hidden="true" className={`size-4 ${tone.icon}`} strokeWidth={1.75} />
              <dd title={appointment.timezone.replaceAll("_", " ")}>{zoneOffsetLabel(start, appointment.timezone)}</dd>
            </div>
          </dl>
        </div>

        <div className={`flex flex-wrap items-center gap-3 rounded-xl p-3 ${tone.person}`}>
          <Avatar name={appointment.otherPartyName} src={appointment.otherPartyImage} size="lg" className="ring-2 ring-white/70" />
          <div className="min-w-0 flex-1">
            <p className={`truncate font-semibold ${tone.name}`}>{appointment.otherPartyName}</p>
            {otherPartyRole && <p className={`text-caption ${tone.muted}`}>{otherPartyRole}</p>}
          </div>
          <div className="text-right">
            <p className={`text-body-md font-bold ${tone.name}`}>{formatMoney(appointment.price, appointment.currency)}</p>
            <p className={`inline-flex items-center gap-1 text-caption ${tone.muted}`}>
              <Hourglass aria-hidden="true" className="size-3" strokeWidth={1.75} />
              {appointment.durationMinutes} min
            </p>
          </div>
        </div>

        {isCancelled && appointment.cancellationReason && (
          <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-body-sm text-rose-600">
            <MessageSquareQuote aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            <span>
              <span className="sr-only">Cancellation reason: </span>
              {appointment.cancellationReason}
            </span>
          </p>
        )}

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </article>
  );
}
