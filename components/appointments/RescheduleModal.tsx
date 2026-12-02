"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowRight, CalendarCheck2, CalendarClock, CalendarSearch, Info, Receipt, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BookingCalendar } from "@/components/booking/BookingCalendar";
import { TimeSlotPicker } from "@/components/booking/TimeSlotPicker";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { readApiError } from "@/lib/api-client";
import type { AppointmentListItem } from "@/lib/appointments";
import { slotToDate } from "@/lib/availability";
import { cityOfZone, to12Hour, zoneOffsetLabel } from "@/lib/time-format";

type RescheduleModalProps = {
  appointment: AppointmentListItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the appointment was moved, with a message to show the user. */
  onRescheduled: (message: string) => void;
};

const NETWORK_ERROR = "We couldn't reach the server. Check your connection and try again.";

const dayHeading = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Move an upcoming appointment to another free slot (US7).
 * Reuses BookingCalendar + TimeSlotPicker, reads free times from
 * GET /api/professionals/:id/availability (excluding the appointment's own time) and saves with
 * PATCH /api/appointments/:id { action: "reschedule" }.
 * Mount it only while it is open, so every opening starts from a clean state.
 */
export function RescheduleModal({ appointment, open, onOpenChange, onRescheduled }: RescheduleModalProps) {
  const { timezone } = appointment;
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  // Drop any pending availability request when the modal goes away.
  useEffect(() => () => inFlight.current?.abort(), []);

  const currentStart = new TZDate(appointment.startTime, timezone);
  const currentDate = format(currentStart, "yyyy-MM-dd"); // the "held" day, in the professional's zone
  const newStart = date && time ? slotToDate(date, time, timezone) : null;
  const isSameTime = newStart?.getTime() === new Date(appointment.startTime).getTime();
  const step = date ? "Step 2 of 2 · Pick a time" : "Step 1 of 2 · Pick a date";

  async function loadSlots(day: string) {
    inFlight.current?.abort(); // a slower, older answer must never overwrite a newer one
    const controller = new AbortController();
    inFlight.current = controller;

    setDate(day);
    setTime(null);
    setSlots([]);
    setSlotsError(null);
    setLoadingSlots(true);
    try {
      const query = new URLSearchParams({
        serviceId: appointment.serviceId,
        date: day,
        // The appointment's own time must not block its new slot.
        excludeAppointmentId: appointment.id,
      });
      const response = await fetch(`/api/professionals/${appointment.professionalId}/availability?${query}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        setSlotsError((await readApiError(response)).message);
        return;
      }
      const { data } = (await response.json()) as { data: { slots: string[] } };
      setSlots(data.slots);
    } catch {
      if (!controller.signal.aborted) setSlotsError(NETWORK_ERROR);
    } finally {
      if (!controller.signal.aborted) setLoadingSlots(false);
    }
  }

  async function save() {
    if (!newStart || !date) return;
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reschedule", startTime: newStart.toISOString() }),
      });
      if (!response.ok) {
        const error = await readApiError(response);
        setSaveError(error.message);
        // Someone took the slot meanwhile: show the day's fresh availability.
        if (response.status === 409) void loadSlots(date);
        return;
      }
      onRescheduled(
        `“${appointment.serviceTitle}” moved to ${format(new TZDate(newStart, timezone), "EEE, MMM d 'at' h:mm a")}.`,
      );
    } catch {
      setSaveError(NETWORK_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      size="lg"
      eyebrow={<span className="text-brand">{step}</span>}
      icon={
        <span className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-brand">
          <CalendarClock className="size-5" strokeWidth={1.75} />
        </span>
      }
      title="Reschedule appointment"
      description={`Choose a new date and time with ${appointment.otherPartyName}. Your current slot stays booked until you confirm.`}
      footer={
        <div className="flex flex-col gap-3">
          {newStart && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-body-sm font-medium text-brand"
            >
              <CalendarCheck2 aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
              {isSameTime
                ? "That is the current time. Pick a different one."
                : `New time: ${format(new TZDate(newStart, timezone), "EEEE, MMM d · h:mm a")} ${zoneOffsetLabel(newStart, timezone)}`}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Keep original slot
            </Button>
            <Button variant="accent" onClick={save} loading={saving} disabled={!newStart || isSameTime}>
              Confirm reschedule
              {!saving && <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2} />}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {saveError && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {saveError}
          </p>
        )}

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-surface-container-low px-4 py-3 text-body-sm">
          <span className="inline-flex items-center gap-2 text-caption font-semibold tracking-wider text-brand uppercase">
            <Receipt aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Current booking
          </span>
          <span className="font-semibold text-ink">{format(currentStart, "EEE, MMM d 'at' h:mm a")}</span>
          <span className="text-muted">({appointment.serviceTitle})</span>
        </p>

        <div className="grid gap-5 md:grid-cols-[22rem_minmax(0,1fr)]">
          <section aria-labelledby="reschedule-date" className="flex flex-col gap-3">
            <h3 id="reschedule-date" className="sr-only">
              Pick a date
            </h3>
            <BookingCalendar
              workingDays={appointment.workingDays}
              selectedDate={date}
              heldDate={currentDate}
              onSelect={(day) => void loadSlots(day)}
              timezone={timezone}
              className="max-w-none"
            />
          </section>

          <section aria-labelledby="reschedule-time" className="flex flex-col gap-3">
            <div>
              <h3 id="reschedule-time" className="text-body font-semibold text-ink">
                {date ? `Available slots for ${dayHeading.format(new Date(`${date}T00:00:00Z`))}` : "Available slots"}
              </h3>
              <p className="text-caption text-muted">
                {zoneOffsetLabel(currentStart, timezone)} ({cityOfZone(timezone)} time)
              </p>
            </div>

            {slotsError ? (
              <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-medium text-red-700">{slotsError}</p>
                {date && (
                  <Button variant="outline" className="min-h-10" onClick={() => void loadSlots(date)}>
                    Try again
                  </Button>
                )}
              </div>
            ) : date ? (
              <TimeSlotPicker
                slots={slots}
                loading={loadingSlots}
                selected={time}
                onSelect={setTime}
                formatTime={to12Hour}
                columns={2}
                hideTimezone
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                <CalendarSearch aria-hidden="true" className="size-6 text-muted" strokeWidth={1.75} />
                <p className="text-body-sm text-muted">Choose a date to see the available times.</p>
              </div>
            )}

            <p className="mt-auto flex items-start gap-2 rounded-lg bg-surface-container-low px-3 py-2.5 text-caption text-muted">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={1.75} />
              <span>The old slot is freed only when your new time is confirmed.</span>
            </p>
          </section>
        </div>
      </div>
    </Modal>
  );
}
