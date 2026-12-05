"use client";

import { CalendarSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { BookingCalendar } from "@/components/booking/BookingCalendar";
import { TimeSlotPicker } from "@/components/booking/TimeSlotPicker";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { readApiError } from "@/lib/api-client";

type AvailabilityService = {
  serviceId: string;
  title: string;
  durationMinutes: number;
};

type AvailabilityData = {
  date: string;
  timezone: string;
  slots: string[];
};

function isAvailabilityResponse(value: unknown): value is { data: AvailabilityData } {
  if (typeof value !== "object" || value === null || !("data" in value)) {
    return false;
  }
  const data = value.data;
  return (
    typeof data === "object" &&
    data !== null &&
    "date" in data &&
    typeof data.date === "string" &&
    "timezone" in data &&
    typeof data.timezone === "string" &&
    "slots" in data &&
    Array.isArray(data.slots) &&
    data.slots.every((slot) => typeof slot === "string")
  );
}

export function ProfileAvailability({
  professionalId,
  workingDays,
  timezone,
  services,
  initialServiceId,
}: {
  professionalId: string;
  workingDays: number[];
  timezone: string;
  services: AvailabilityService[];
  initialServiceId: string;
}) {
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!date || !serviceId) return;

    const controller = new AbortController();
    const query = new URLSearchParams({ serviceId, date });

    async function loadSlots() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          `/api/professionals/${professionalId}/availability?${query.toString()}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!response.ok) {
          setError((await readApiError(response)).message);
          setSlots([]);
          return;
        }

        const body: unknown = await response.json();
        if (!isAvailabilityResponse(body)) {
          throw new Error("The availability response was invalid.");
        }
        setSlots(body.data.slots);
      } catch {
        if (controller.signal.aborted) return;
        setError("We couldn't load available times. Please try again.");
        setSlots([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSlots();
    return () => controller.abort();
  }, [date, professionalId, retryCount, serviceId]);

  return (
    <section
      id="booking"
      aria-labelledby="availability-heading"
      className="mt-10 rounded-2xl border border-outline-variant bg-card p-5 shadow-sm sm:p-7"
    >
      <div className="mb-6">
        <p className="text-caption font-semibold uppercase tracking-wider text-brand">
          Find a time
        </p>
        <h2 id="availability-heading" className="mt-1 text-heading-2 text-ink">
          Check availability
        </h2>
        <p className="mt-2 text-body text-muted">
          Choose a service and date to see this professional&apos;s available times.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="availability-service" className="text-sm font-semibold text-ink">
              Service
            </label>
            <Select
              id="availability-service"
              value={serviceId}
              onChange={(event) => {
                setServiceId(event.target.value);
                setDate(null);
                setSlots([]);
                setSelectedTime(null);
                setError("");
              }}
            >
              {services.map((service) => (
                <option key={service.serviceId} value={service.serviceId}>
                  {service.title} · {service.durationMinutes} min
                </option>
              ))}
            </Select>
          </div>
          <BookingCalendar
            workingDays={workingDays}
            selectedDate={date}
            onSelect={(nextDate) => {
              setDate(nextDate);
              setSlots([]);
              setSelectedTime(null);
              setError("");
            }}
            timezone={timezone}
            className="max-w-none"
          />
        </div>

        <section
          aria-labelledby="available-times-heading"
          className="flex min-w-0 flex-col gap-3"
        >
          <div>
            <h3 id="available-times-heading" className="text-body font-semibold text-ink">
              {date ? `Available times for ${date}` : "Available times"}
            </h3>
            <p className="text-caption text-muted">Times shown in {timezone}.</p>
          </div>

          {error ? (
            <div
              className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
              role="alert"
            >
              <p className="text-sm font-medium text-red-700">{error}</p>
              {date && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-10"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  Try again
                </Button>
              )}
            </div>
          ) : date ? (
            <TimeSlotPicker
              slots={slots}
              loading={loading}
              selected={selectedTime}
              onSelect={setSelectedTime}
              timezone={timezone}
              hideTimezone
              columns={3}
            />
          ) : (
            <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
              <CalendarSearch aria-hidden="true" className="size-6 text-muted" />
              <p className="text-body-sm text-muted">
                Choose a date to see available times.
              </p>
            </div>
          )}
          {selectedTime && date && (
            <p role="status" aria-live="polite" className="text-sm font-medium text-brand">
              Selected time: {selectedTime} ({timezone})
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
