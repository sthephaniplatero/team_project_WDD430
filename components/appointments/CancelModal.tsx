"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { Ban, CalendarX2, Clock3, Info, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { readApiError } from "@/lib/api-client";
import type { AppointmentListItem } from "@/lib/appointments";
import { formatStartsIn } from "@/lib/countdown";
import type { Role } from "@/lib/constants";
import { zoneOffsetLabel } from "@/lib/time-format";

const MAX_REASON = 300; // same limit as the model and the API

/** Quick reasons: one tap fills the box, and the text can still be edited. "Other" starts empty. */
const QUICK_REASONS = ["Schedule conflict", "Health / emergency", "Want to reschedule instead", "Other"] as const;

type CancelModalProps = {
  appointment: AppointmentListItem;
  /** Whose view this is: decides whether the other person is a professional or a client. */
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the appointment was cancelled, with a message to show the user. */
  onCancelled: (message: string) => void;
};

/**
 * Confirmation before cancelling, with an optional reason (US7).
 * Calls DELETE /api/appointments/:id, which keeps the record and frees the slot.
 */
export function CancelModal({ appointment, role, open, onOpenChange, onCancelled }: CancelModalProps) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const reasonId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);

  const start = new TZDate(appointment.startTime, appointment.timezone);
  const end = new TZDate(appointment.endTime, appointment.timezone);
  const remaining = MAX_REASON - reason.length;

  function pickReason(quick: (typeof QUICK_REASONS)[number]) {
    setReason(quick === "Other" ? "" : quick);
    textarea.current?.focus();
  }

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      const trimmed = reason.trim();
      const response = await fetch(`/api/appointments/${appointment.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trimmed ? { reason: trimmed } : {}),
      });
      if (!response.ok) {
        setError((await readApiError(response)).message);
        return;
      }
      onCancelled(`“${appointment.serviceTitle}” on ${format(start, "MMM d")} was cancelled.`);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      eyebrow={<span className="text-danger">Appointment cancellation</span>}
      icon={
        <span className="flex size-11 items-center justify-center rounded-xl bg-rose-50 text-danger">
          <CalendarX2 className="size-5" strokeWidth={1.75} />
        </span>
      }
      title="Cancel appointment?"
      description={`Are you sure you want to cancel this booking with ${appointment.otherPartyName}?`}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Keep appointment
          </Button>
          <Button variant="destructive" onClick={confirm} loading={pending}>
            {!pending && <Ban aria-hidden="true" className="size-4" strokeWidth={2} />}
            Confirm cancellation
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="rounded-xl bg-surface-container-low p-4">
          <div className="flex items-center gap-3">
            <Avatar name={appointment.otherPartyName} src={appointment.otherPartyImage} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{appointment.otherPartyName}</p>
              <p className="text-caption text-muted">{role === "CLIENT" ? "Your professional" : "Your client"}</p>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-slate-200 bg-card p-4">
            <p className="text-caption font-semibold tracking-wider text-muted uppercase">Session reserved</p>
            <p className="mt-1 font-semibold text-ink">{appointment.serviceTitle}</p>
            <p className="mt-1 flex items-center gap-2 text-body-sm text-muted">
              <Clock3 aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
              {format(start, "EEE, MMM d, yyyy")} · {format(start, "h:mm a")} – {format(end, "h:mm a")}{" "}
              {zoneOffsetLabel(start, appointment.timezone)}
            </p>
          </div>

          <p className="mt-3 flex items-center gap-2 text-caption font-semibold text-emerald-700">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-600" />
            Can be cancelled until it starts · {formatStartsIn(new Date(appointment.startTime), now).toLowerCase()}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={reasonId} className="text-body-sm font-medium text-ink">
            Reason for cancellation <span className="font-normal text-muted">(optional)</span>
          </label>

          <div role="group" aria-label="Quick reasons" className="flex flex-wrap gap-2">
            {QUICK_REASONS.map((quick) => {
              const selected = quick === "Other" ? false : reason === quick;
              return (
                <button
                  key={quick}
                  type="button"
                  aria-pressed={selected}
                  disabled={pending}
                  onClick={() => pickReason(quick)}
                  className={`rounded-full px-3 py-1.5 text-caption font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                    selected
                      ? "bg-brand text-white"
                      : "bg-surface-container-low text-slate-700 hover:bg-surface-container"
                  }`}
                >
                  {quick}
                </button>
              );
            })}
          </div>

          <Textarea
            ref={textarea}
            id={reasonId}
            value={reason}
            maxLength={MAX_REASON}
            disabled={pending}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Unexpected schedule clash, feeling unwell, or need to book a different topic…"
            aria-describedby={`${reasonId}-count`}
          />
          <p
            id={`${reasonId}-count`}
            className={`text-right text-caption ${remaining <= 20 ? "text-danger" : "text-muted"}`}
          >
            {remaining} characters left
          </p>
        </div>

        <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-caption text-amber-700">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          <span>
            The time slot is released right away. The appointment stays in your Cancelled tab, with your reason, for your records.
          </span>
        </p>
      </div>
    </Modal>
  );
}
