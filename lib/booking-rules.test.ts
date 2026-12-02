import { describe, expect, it } from "vitest";
import {
  canCancel,
  canComplete,
  canReschedule,
  checkSlotStart,
  computeEndTime,
  conflictFilter,
  findConflict,
  toZonedDateAndTime,
  type ExistingBooking,
  type Schedule,
} from "./booking-rules";
import {
  availabilityQuerySchema,
  cancelAppointmentSchema,
  createAppointmentSchema,
  updateAppointmentSchema,
} from "./validations/booking";

const TZ = "Africa/Nairobi"; // UTC+3, no daylight saving time

// Thursday 2026-11-19, 15:00 in Nairobi.
const NOW = new Date("2026-11-19T12:00:00Z");
const MONDAY = "2026-11-23";
const SATURDAY = "2026-11-21";

/** Builds an instant from a Nairobi wall-clock time. */
const nairobi = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`);

const SCHEDULE: Schedule = {
  workingDays: [1, 2, 3, 4, 5],
  workingHoursStart: "09:00",
  workingHoursEnd: "17:00",
  timezone: TZ,
};

function booking(id: string, start: string, end: string, status = "CONFIRMED"): ExistingBooking {
  return { id, startTime: nairobi(MONDAY, start), endTime: nairobi(MONDAY, end), status };
}

describe("computeEndTime / toZonedDateAndTime", () => {
  it("adds the service duration to the start", () => {
    expect(computeEndTime(nairobi(MONDAY, "09:00"), 90)).toEqual(nairobi(MONDAY, "10:30"));
  });

  it("reads the calendar day and time in the professional's timezone", () => {
    // 22:30 UTC on the 19th is 01:30 on the 20th in Nairobi.
    expect(toZonedDateAndTime(new Date("2026-11-19T22:30:00Z"), TZ)).toEqual({
      date: "2026-11-20",
      time: "01:30",
    });
  });
});

describe("checkSlotStart (§6.1 rules 1–3)", () => {
  it("accepts a slot on the grid of a working day", () => {
    const result = checkSlotStart(nairobi(MONDAY, "10:00"), 60, SCHEDULE, NOW);
    expect(result).toEqual({
      ok: true,
      date: MONDAY,
      time: "10:00",
      endTime: nairobi(MONDAY, "11:00"),
    });
  });

  it("accepts the last slot that ends exactly at closing time", () => {
    expect(checkSlotStart(nairobi(MONDAY, "16:00"), 60, SCHEDULE, NOW).ok).toBe(true);
  });

  it("rejects a slot that would end after closing time", () => {
    // 30-minute grid allows 16:30, but a 60-minute grid does not.
    expect(checkSlotStart(nairobi(MONDAY, "16:30"), 30, SCHEDULE, NOW).ok).toBe(true);
    expect(checkSlotStart(nairobi(MONDAY, "16:30"), 60, SCHEDULE, NOW)).toEqual({
      ok: false,
      reason: "NOT_A_SLOT",
    });
  });

  it("rejects times that are not on the slot grid", () => {
    expect(checkSlotStart(nairobi(MONDAY, "09:30"), 60, SCHEDULE, NOW)).toMatchObject({ ok: false });
    expect(checkSlotStart(nairobi(MONDAY, "09:17"), 15, SCHEDULE, NOW)).toMatchObject({ ok: false });
    const withSeconds = new Date(nairobi(MONDAY, "10:00").getTime() + 5_000);
    expect(checkSlotStart(withSeconds, 60, SCHEDULE, NOW)).toMatchObject({ ok: false });
  });

  it("rejects non-working days and days beyond the 60-day window", () => {
    expect(checkSlotStart(nairobi(SATURDAY, "10:00"), 60, SCHEDULE, NOW)).toMatchObject({ ok: false });
    // 2027-01-19 (Tuesday) is 61 days after 2026-11-19.
    expect(checkSlotStart(nairobi("2027-01-19", "10:00"), 60, SCHEDULE, NOW)).toMatchObject({
      ok: false,
      reason: "NOT_A_SLOT",
    });
  });

  it("rejects past times, including today's slots that already started", () => {
    expect(checkSlotStart(nairobi("2026-11-18", "10:00"), 60, SCHEDULE, NOW)).toEqual({
      ok: false,
      reason: "IN_PAST",
    });
    // Today is Thursday 15:00 in Nairobi: 14:00 has started, 16:00 is still open.
    expect(checkSlotStart(nairobi("2026-11-19", "14:00"), 60, SCHEDULE, NOW)).toMatchObject({
      reason: "IN_PAST",
    });
    expect(checkSlotStart(nairobi("2026-11-19", "16:00"), 60, SCHEDULE, NOW).ok).toBe(true);
  });

  it("rejects an invalid date", () => {
    expect(checkSlotStart(new Date("nope"), 60, SCHEDULE, NOW)).toMatchObject({ ok: false });
  });
});

describe("findConflict — booking and rescheduling (§6.1 rule 4)", () => {
  const moving = booking("a1", "10:00", "11:00");
  const other = booking("b2", "12:00", "13:00");
  const existing = [moving, other];

  it("detects a new booking that overlaps an existing one", () => {
    const candidate = { startTime: nairobi(MONDAY, "10:30"), endTime: nairobi(MONDAY, "11:30") };
    expect(findConflict(existing, candidate)).toBe(moving);
  });

  it("ignores the appointment being rescheduled (moving it 30 minutes later is allowed)", () => {
    // 10:30–11:30 overlaps only its own old time, 10:00–11:00.
    const candidate = { startTime: nairobi(MONDAY, "10:30"), endTime: nairobi(MONDAY, "11:30") };
    expect(findConflict(existing, candidate, "a1")).toBeNull();
  });

  it("still detects another appointment when rescheduling", () => {
    // 11:30–12:30 overlaps the other booking, 12:00–13:00.
    const candidate = { startTime: nairobi(MONDAY, "11:30"), endTime: nairobi(MONDAY, "12:30") };
    expect(findConflict(existing, candidate, "a1")).toBe(other);
  });

  it("detects a rescheduled range that fully contains another appointment", () => {
    const candidate = { startTime: nairobi(MONDAY, "11:30"), endTime: nairobi(MONDAY, "13:30") };
    expect(findConflict(existing, candidate, "a1")).toBe(other);
  });

  it("allows back-to-back appointments (touching ends do not overlap)", () => {
    const candidate = { startTime: nairobi(MONDAY, "11:00"), endTime: nairobi(MONDAY, "12:00") };
    expect(findConflict(existing, candidate, "a1")).toBeNull();
    expect(findConflict(existing, candidate)).toBeNull();
  });

  it("ignores cancelled and completed appointments", () => {
    const freed = [booking("c3", "14:00", "15:00", "CANCELLED"), booking("d4", "14:00", "15:00", "COMPLETED")];
    const candidate = { startTime: nairobi(MONDAY, "14:00"), endTime: nairobi(MONDAY, "15:00") };
    expect(findConflict(freed, candidate)).toBeNull();
  });

  it("treats PENDING appointments as blocking", () => {
    const pending = [booking("e5", "15:00", "16:00", "PENDING")];
    const candidate = { startTime: nairobi(MONDAY, "15:30"), endTime: nairobi(MONDAY, "16:30") };
    expect(findConflict(pending, candidate)?.id).toBe("e5");
  });
});

describe("conflictFilter — the MongoDB query used inside the transaction", () => {
  const candidate = { startTime: nairobi(MONDAY, "10:00"), endTime: nairobi(MONDAY, "11:00") };

  it("encodes the overlap rule for blocking statuses", () => {
    expect(conflictFilter("pro1", candidate)).toEqual({
      professionalId: "pro1",
      status: { $in: ["PENDING", "CONFIRMED"] },
      startTime: { $lt: candidate.endTime },
      endTime: { $gt: candidate.startTime },
    });
  });

  it("excludes the rescheduled appointment itself", () => {
    expect(conflictFilter("pro1", candidate, "appt1")).toMatchObject({ _id: { $ne: "appt1" } });
  });
});

describe("canReschedule (§6.2)", () => {
  const future = nairobi(MONDAY, "10:00");

  it("allows upcoming PENDING and CONFIRMED appointments", () => {
    expect(canReschedule({ status: "CONFIRMED", startTime: future }, NOW)).toEqual({ ok: true });
    expect(canReschedule({ status: "PENDING", startTime: future }, NOW)).toEqual({ ok: true });
  });

  it("refuses cancelled and completed appointments", () => {
    expect(canReschedule({ status: "CANCELLED", startTime: future }, NOW)).toEqual({
      ok: false,
      reason: "NOT_UPCOMING",
    });
    expect(canReschedule({ status: "COMPLETED", startTime: future }, NOW)).toMatchObject({
      reason: "NOT_UPCOMING",
    });
  });

  it("refuses appointments that have already started", () => {
    expect(canReschedule({ status: "CONFIRMED", startTime: NOW }, NOW)).toEqual({
      ok: false,
      reason: "ALREADY_STARTED",
    });
  });
});

describe("request validation (Zod)", () => {
  const ID = "65a1b2c3d4e5f6a7b8c9d0e1";

  it("validates availability query params", () => {
    expect(availabilityQuerySchema.safeParse({ serviceId: ID, date: MONDAY }).success).toBe(true);
    expect(availabilityQuerySchema.safeParse({ serviceId: ID, date: "2026-02-30" }).success).toBe(false);
    expect(availabilityQuerySchema.safeParse({ serviceId: "abc", date: MONDAY }).success).toBe(false);
    expect(availabilityQuerySchema.safeParse({ date: MONDAY }).success).toBe(false);
  });

  it("accepts an optional excludeAppointmentId, but only a valid id", () => {
    expect(availabilityQuerySchema.parse({ serviceId: ID, date: MONDAY }).excludeAppointmentId).toBeUndefined();
    expect(availabilityQuerySchema.safeParse({ serviceId: ID, date: MONDAY, excludeAppointmentId: ID }).success).toBe(true);
    expect(availabilityQuerySchema.safeParse({ serviceId: ID, date: MONDAY, excludeAppointmentId: "nope" }).success).toBe(false);
  });

  it("parses a booking body and turns startTime into a Date", () => {
    const parsed = createAppointmentSchema.parse({
      serviceId: ID,
      startTime: "2026-11-23T07:00:00.000Z",
      notes: "  ",
    });
    expect(parsed.startTime).toEqual(new Date("2026-11-23T07:00:00.000Z"));
    expect(parsed.notes).toBeUndefined();
  });

  it("rejects a bad startTime and overly long notes", () => {
    expect(createAppointmentSchema.safeParse({ serviceId: ID, startTime: "tomorrow" }).success).toBe(false);
    expect(
      createAppointmentSchema.safeParse({
        serviceId: ID,
        startTime: "2026-11-23T07:00:00Z",
        notes: "x".repeat(501),
      }).success,
    ).toBe(false);
  });

  it("accepts the reschedule action and rejects unknown actions", () => {
    expect(
      updateAppointmentSchema.safeParse({ action: "reschedule", startTime: "2026-11-23T07:00:00Z" }).success,
    ).toBe(true);
    expect(updateAppointmentSchema.safeParse({ action: "teleport" }).success).toBe(false);
    expect(updateAppointmentSchema.safeParse({ action: "reschedule" }).success).toBe(false);
  });
});

describe("canCancel (§6.2)", () => {
  const future = nairobi(MONDAY, "10:00");

  it("allows upcoming PENDING and CONFIRMED appointments", () => {
    expect(canCancel({ status: "CONFIRMED", startTime: future }, NOW)).toEqual({ ok: true });
    expect(canCancel({ status: "PENDING", startTime: future }, NOW)).toEqual({ ok: true });
  });

  it("refuses already cancelled and completed appointments", () => {
    expect(canCancel({ status: "CANCELLED", startTime: future }, NOW)).toEqual({ ok: false, reason: "NOT_UPCOMING" });
    expect(canCancel({ status: "COMPLETED", startTime: future }, NOW)).toEqual({ ok: false, reason: "NOT_UPCOMING" });
  });

  it("refuses appointments that have already started", () => {
    expect(canCancel({ status: "CONFIRMED", startTime: NOW }, NOW)).toEqual({ ok: false, reason: "ALREADY_STARTED" });
  });
});

describe("cancelAppointmentSchema", () => {
  it("reason is optional", () => {
    expect(cancelAppointmentSchema.parse({}).reason).toBeUndefined();
  });

  it("trims the reason and drops a blank one", () => {
    expect(cancelAppointmentSchema.parse({ reason: "  Sick  " }).reason).toBe("Sick");
    expect(cancelAppointmentSchema.parse({ reason: "   " }).reason).toBeUndefined();
  });

  it("rejects a reason over 300 characters", () => {
    expect(cancelAppointmentSchema.safeParse({ reason: "x".repeat(301) }).success).toBe(false);
    expect(cancelAppointmentSchema.safeParse({ reason: "x".repeat(300) }).success).toBe(true);
  });
});

describe("canComplete (§6.2)", () => {
  const endTime = nairobi(MONDAY, "10:00");
  const before = new Date(endTime.getTime() - 60_000);
  const after = new Date(endTime.getTime() + 60_000);

  it("allows a CONFIRMED appointment once it has ended", () => {
    expect(canComplete({ status: "CONFIRMED", endTime }, after)).toEqual({ ok: true });
    expect(canComplete({ status: "CONFIRMED", endTime }, endTime)).toEqual({ ok: true });
  });

  it("refuses an appointment that has not ended yet", () => {
    expect(canComplete({ status: "CONFIRMED", endTime }, before)).toEqual({ ok: false, reason: "NOT_FINISHED" });
  });

  it("refuses anything that is not CONFIRMED", () => {
    for (const status of ["PENDING", "CANCELLED", "COMPLETED"]) {
      expect(canComplete({ status, endTime }, after)).toEqual({ ok: false, reason: "NOT_CONFIRMED" });
    }
  });

  it("the PATCH schema accepts { action: 'complete' }", () => {
    expect(updateAppointmentSchema.safeParse({ action: "complete" }).success).toBe(true);
  });
});
