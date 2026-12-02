/**
 * Booking rules — issue #18 (SPECIFICATION.md §6.1, §6.2, §9.5).
 *
 * Pure functions only (no database, no `Date.now()`), like lib/availability.ts,
 * so every rule the API enforces is unit-tested in booking-rules.test.ts.
 * lib/booking.ts applies them against MongoDB.
 *
 * Relative imports (not "@/...") so Vitest can load this file without extra config.
 */
import { TZDate } from "@date-fns/tz";
import {
  BLOCKING_APPOINTMENT_STATUSES,
  getDaySlots,
  rangesOverlap,
  slotToDate,
} from "./availability";

const MS_PER_MINUTE = 60_000;

/** The parts of a professional's profile that decide when they can be booked. */
export interface Schedule {
  workingDays: readonly number[];
  workingHoursStart: string;
  workingHoursEnd: string;
  timezone: string;
}

export interface TimeRange {
  startTime: Date;
  endTime: Date;
}

/** `endTime` = `startTime` + `durationMinutes` (§9.3). */
export function computeEndTime(startTime: Date, durationMinutes: number): Date {
  return new Date(startTime.getTime() + durationMinutes * MS_PER_MINUTE);
}

/** The calendar day ("YYYY-MM-DD") and wall-clock time ("HH:mm") of an instant in `timezone`. */
export function toZonedDateAndTime(instant: Date, timezone: string): { date: string; time: string } {
  const z = new TZDate(instant.getTime(), timezone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`,
    time: `${pad(z.getHours())}:${pad(z.getMinutes())}`,
  };
}

export type SlotCheck =
  | { ok: true; date: string; time: string; endTime: Date }
  | { ok: false; reason: "IN_PAST" | "NOT_A_SLOT" };

/**
 * Whether `startTime` is one of the professional's bookable slots for a service of
 * `durationMinutes`: a working day within the 60-day window, aligned to the slot grid,
 * ending by closing time, and in the future (§6.1 rules 1–3).
 *
 * Rule 4 (no overlap) is NOT checked here: it must be checked inside the transaction.
 */
export function checkSlotStart(
  startTime: Date,
  durationMinutes: number,
  schedule: Schedule,
  now: Date,
): SlotCheck {
  if (Number.isNaN(startTime.getTime())) return { ok: false, reason: "NOT_A_SLOT" };
  if (startTime.getTime() <= now.getTime()) return { ok: false, reason: "IN_PAST" };

  const { date, time } = toZonedDateAndTime(startTime, schedule.timezone);

  // Rejects seconds/milliseconds and times that don't exist on the grid (e.g. 09:17).
  if (slotToDate(date, time, schedule.timezone).getTime() !== startTime.getTime()) {
    return { ok: false, reason: "NOT_A_SLOT" };
  }

  const slots = getDaySlots({ ...schedule, durationMinutes, date, appointments: [], now });
  if (!slots.some((slot) => slot.time === time)) return { ok: false, reason: "NOT_A_SLOT" };

  return { ok: true, date, time, endTime: computeEndTime(startTime, durationMinutes) };
}

/** Human-readable messages for `checkSlotStart` failures (shown next to the form field). */
export const SLOT_ERROR_MESSAGES: Record<Extract<SlotCheck, { ok: false }>["reason"], string> = {
  IN_PAST: "This time has already passed. Please pick a future time.",
  NOT_A_SLOT: "This time is not an available slot for this service. Please pick one of the times shown.",
};

export interface ExistingBooking extends TimeRange {
  id: string;
  status: string;
}

/**
 * The first PENDING/CONFIRMED booking that overlaps `candidate`, or `null`.
 * `excludeId` skips one appointment: when rescheduling, the appointment being moved
 * must not conflict with its own current time (§10 PATCH).
 */
export function findConflict(
  existing: readonly ExistingBooking[],
  candidate: TimeRange,
  excludeId?: string,
): ExistingBooking | null {
  const blocking = new Set<string>(BLOCKING_APPOINTMENT_STATUSES);
  return (
    existing.find(
      (booking) =>
        booking.id !== excludeId && blocking.has(booking.status) && rangesOverlap(booking, candidate),
    ) ?? null
  );
}

/**
 * The MongoDB filter equivalent of `findConflict`, used inside the transaction.
 * Overlap rule (§6.1 rule 4): existing.startTime < new.endTime && existing.endTime > new.startTime.
 * Generic over the id type so tests can use strings and the API can use ObjectIds.
 */
export function conflictFilter<Id>(professionalId: Id, candidate: TimeRange, excludeId?: Id) {
  return {
    professionalId,
    status: { $in: [...BLOCKING_APPOINTMENT_STATUSES] },
    startTime: { $lt: candidate.endTime },
    endTime: { $gt: candidate.startTime },
    ...(excludeId !== undefined && { _id: { $ne: excludeId } }),
  };
}

export type RescheduleCheck =
  | { ok: true }
  | { ok: false; reason: "NOT_UPCOMING" | "ALREADY_STARTED" };

/**
 * Rescheduling is only allowed for PENDING/CONFIRMED appointments, before their
 * original start (§6.2). Completed and cancelled appointments can't be moved.
 */
export function canReschedule(
  appointment: { status: string; startTime: Date },
  now: Date,
): RescheduleCheck {
  if (!(BLOCKING_APPOINTMENT_STATUSES as readonly string[]).includes(appointment.status)) {
    return { ok: false, reason: "NOT_UPCOMING" };
  }
  if (appointment.startTime.getTime() <= now.getTime()) {
    return { ok: false, reason: "ALREADY_STARTED" };
  }
  return { ok: true };
}

export const RESCHEDULE_ERROR_MESSAGES: Record<
  Extract<RescheduleCheck, { ok: false }>["reason"],
  string
> = {
  NOT_UPCOMING: "Only upcoming appointments can be rescheduled.",
  ALREADY_STARTED: "This appointment has already started and can no longer be rescheduled.",
};

export type CancelCheck = RescheduleCheck;

/**
 * Cancelling follows the same rule as rescheduling (§6.2): only PENDING/CONFIRMED
 * appointments, strictly before their start. Cancelled/completed/started ones are refused.
 */
export function canCancel(appointment: { status: string; startTime: Date }, now: Date): CancelCheck {
  return canReschedule(appointment, now);
}

export const CANCEL_ERROR_MESSAGES: Record<Extract<CancelCheck, { ok: false }>["reason"], string> = {
  NOT_UPCOMING: "Only upcoming appointments can be cancelled.",
  ALREADY_STARTED: "This appointment has already started and can no longer be cancelled.",
};

export type CompleteCheck =
  | { ok: true }
  | { ok: false; reason: "NOT_CONFIRMED" | "NOT_FINISHED" };

/**
 * Completing is only allowed for CONFIRMED appointments, once their end time has
 * passed (§6.2: CONFIRMED -> COMPLETED, professional, after end).
 */
export function canComplete(appointment: { status: string; endTime: Date }, now: Date): CompleteCheck {
  if (appointment.status !== "CONFIRMED") return { ok: false, reason: "NOT_CONFIRMED" };
  if (now.getTime() < appointment.endTime.getTime()) return { ok: false, reason: "NOT_FINISHED" };
  return { ok: true };
}

export const COMPLETE_ERROR_MESSAGES: Record<Extract<CompleteCheck, { ok: false }>["reason"], string> = {
  NOT_CONFIRMED: "Only confirmed appointments can be marked as completed.",
  NOT_FINISHED: "This appointment has not ended yet, so it can't be marked as completed.",
};

/** Shown with every 409 so the UI can ask the client to pick another time (US5). */
export const SLOT_TAKEN_MESSAGE = "This time slot was just booked by someone else. Please pick another time.";
