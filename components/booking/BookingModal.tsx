"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowRight, CalendarCheck2, CalendarPlus, CalendarSearch, Clock3, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookingCalendar } from "@/components/booking/BookingCalendar";
import { TimeSlotPicker } from "@/components/booking/TimeSlotPicker";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { readApiError } from "@/lib/api-client";
import { slotToDate } from "@/lib/availability";
import { to12Hour, zoneOffsetLabel } from "@/lib/time-format";

export type BookableService = {
  serviceId: string;
  title: string;
  durationMinutes: number;
  priceLabel: string;
};

export type BookingProfessional = {
  id: string;
  name: string;
  workingDays: number[];
  timezone: string;
};

type BookingModalProps = {
  professional: BookingProfessional;
  service: BookableService;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where to send the visitor if their session expired while the modal was open. */
  loginHref: string;
};

const NOTES_MAX = 500;
const NETWORK_ERROR = "We couldn't reach the server. Check your connection and try again.";
/** Wording required by issue #21 for a 409 from POST /api/appointments. */
const SLOT_TAKEN = "This time was just taken, please pick another.";

const dayHeading = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Book one service with a professional (US4, US5, issue #21):
 * date → time slot → optional notes → "Confirm Booking".
 * Reads free times from GET /api/professionals/:id/availability and books with
 * POST /api/appointments, then goes to /professionals/:id/book/success.
 * Mount it only while it is open, so every opening starts from a clean state.
 */
export function BookingModal({ professional, service, open, onOpenChange, loginHref }: BookingModalProps) {
  const router = useRouter();
  const { timezone } = professional;
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  // Drop any pending availability request when the modal goes away.
  useEffect(() => () => inFlight.current?.abort(), []);

  const start = date && time ? slotToDate(date, time, timezone) : null;
  const step = !date ? "Step 1 of 3 · Pick a date" : !time ? "Step 2 of 3 · Pick a time" : "Step 3 of 3 · Confirm";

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
      const query = new URLSearchParams({ serviceId: service.serviceId, date: day });
      const response = await fetch(`/api/professionals/${professional.id}/availability?${query}`, {
        signal: controller.signal,
        cache: "no-store",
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

  async function confirm() {
    if (!start || !date) return;
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.serviceId,
          professionalId: professional.id,
          startTime: start.toISOString(),
          notes: notes.trim() || undefined,
        }),
      });

      if (response.status === 401) {
        router.push(loginHref); // the session expired while the modal was open
        return;
      }
      if (!response.ok) {
        if (response.status === 409) {
          setSaveError(SLOT_TAKEN);
          void loadSlots(date); // show the day's fresh availability
        } else {
          setSaveError((await readApiError(response)).message);
        }
        setSaving(false);
        return;
      }

      const { data } = (await response.json()) as { data: { id: string } };
      // Keep the spinner on while the success page loads.
      router.push(`/professionals/${professional.id}/book/success?appointment=${encodeURIComponent(data.id)}`);
    } catch {
      setSaveError(NETWORK_ERROR);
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
          <CalendarPlus className="size-5" strokeWidth={1.75} />
        </span>
      }
      title={`Book ${service.title}`}
      description={`With ${professional.name} · ${service.durationMinutes} min · ${service.priceLabel}`}
      footer={
        <div className="flex flex-col gap-3">
          {start && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-body-sm font-medium text-brand"
            >
              <CalendarCheck2 aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
              {format(new TZDate(start, timezone), "EEEE, MMM d · h:mm a")} {zoneOffsetLabel(start, timezone)}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="accent" onClick={confirm} loading={saving} disabled={!start}>
              Confirm Booking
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

        <div className="grid gap-5 md:grid-cols-[22rem_minmax(0,1fr)]">
          <section aria-labelledby="booking-date" className="flex flex-col gap-3">
            <h3 id="booking-date" className="sr-only">
              Pick a date
            </h3>
            <BookingCalendar
              workingDays={professional.workingDays}
              selectedDate={date}
              onSelect={(day) => void loadSlots(day)}
              timezone={timezone}
              className="max-w-none"
            />
          </section>

          <section aria-labelledby="booking-time" className="flex flex-col gap-3">
            <div>
              <h3 id="booking-time" className="text-body font-semibold text-ink">
                {date ? `Available times for ${dayHeading.format(new Date(`${date}T00:00:00Z`))}` : "Available times"}
              </h3>
              <p className="inline-flex items-center gap-1.5 text-caption text-muted">
                <Clock3 aria-hidden="true" className="size-3.5" />
                Times shown in {timezone}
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
                onSelect={(slot) => {
                  setTime(slot);
                  setSaveError(null);
                }}
                formatTime={to12Hour}
                columns={3}
                hideTimezone
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                <CalendarSearch aria-hidden="true" className="size-6 text-muted" strokeWidth={1.75} />
                <p className="text-body-sm text-muted">Choose a date to see the available times.</p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="booking-notes" className="text-sm font-semibold text-ink">
                Notes for {professional.name} <span className="font-normal text-muted">(optional)</span>
              </label>
              <Textarea
                id="booking-notes"
                value={notes}
                maxLength={NOTES_MAX}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Anything they should know before your appointment?"
                className="min-h-20"
                aria-describedby="booking-notes-count"
              />
              <p id="booking-notes-count" className="text-right text-caption text-muted">
                {notes.length}/{NOTES_MAX}
              </p>
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
}
