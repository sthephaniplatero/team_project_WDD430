"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { CalendarCheck2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { readApiError } from "@/lib/api-client";
import type { AppointmentListItem } from "@/lib/appointments";

type CompleteModalProps = {
  appointment: AppointmentListItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the appointment was marked as completed, with a message to show the user. */
  onCompleted: (message: string) => void;
};

/**
 * Confirmation before marking a finished appointment as completed (professional only, §6.2).
 * Calls PATCH /api/appointments/:id { action: "complete" }; the API refuses it
 * while the appointment is still in progress and shows that message here.
 */
export function CompleteModal({ appointment, open, onOpenChange, onCompleted }: CompleteModalProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = new TZDate(appointment.startTime, appointment.timezone);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      });
      if (!response.ok) {
        setError((await readApiError(response)).message);
        return;
      }
      onCompleted(`“${appointment.serviceTitle}” with ${appointment.otherPartyName} was marked as completed.`);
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
      title="Mark as completed?"
      description="Confirm that this session took place. It will stay in your Past tab as Completed."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Not yet
          </Button>
          <Button onClick={confirm} loading={pending}>
            Mark as completed
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <CalendarCheck2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.75} />
          <div className="min-w-0 text-body-sm">
            <p className="font-semibold text-ink">{appointment.serviceTitle}</p>
            <p className="text-muted">
              with {appointment.otherPartyName} · {format(start, "EEE, MMM d")} · {format(start, "h:mm a")}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
