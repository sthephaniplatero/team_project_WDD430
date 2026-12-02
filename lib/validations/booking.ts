import { z } from "zod";
import { parseDateKey } from "../availability";
import { APPOINTMENT_TABS } from "../appointment-tabs";

/**
 * Zod schemas for the booking engine (issue #18, SPECIFICATION.md §10).
 * Shared by the Route Handlers and, later, the booking / reschedule forms (#19, #21).
 *
 * Relative imports (not "@/...") so Vitest can load this file without extra config.
 */

/** A MongoDB ObjectId as a 24-character hex string. */
export const objectIdSchema = z
  .string({ error: "Required" })
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid id");

/** "YYYY-MM-DD" that is a real calendar date (rejects 2026-02-30). */
export const dateKeySchema = z
  .string({ error: "Required" })
  .trim()
  .refine((value) => parseDateKey(value) !== null, "Use a real date in the format YYYY-MM-DD");

/**
 * An absolute instant sent by the client, e.g. "2026-11-30T06:00:00.000Z".
 * The UI builds it with `slotToDate(date, time, timezone).toISOString()`.
 */
export const startTimeSchema = z
  .iso.datetime({ offset: true, error: "Must be an ISO date-time, e.g. 2026-11-30T06:00:00.000Z" })
  .transform((value) => new Date(value));

/** GET /api/professionals/:id/availability?serviceId=&date= */
export const availabilityQuerySchema = z.object({
  serviceId: objectIdSchema,
  date: dateKeySchema,
  /**
   * Optional, used when rescheduling: this appointment's own time is not counted as taken,
   * mirroring what rescheduleBooking() allows (it never conflicts with itself).
   */
  excludeAppointmentId: objectIdSchema.optional(),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

/** GET /api/appointments?tab= — defaults to "upcoming" when omitted. */
export const listAppointmentsQuerySchema = z.object({
  tab: z
    .enum(APPOINTMENT_TABS, { error: 'tab must be "upcoming", "past" or "cancelled"' })
    .default("upcoming"),
});

export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;

/** POST /api/appointments */
export const createAppointmentSchema = z.object({
  serviceId: objectIdSchema,
  /** Optional: when sent, the service must belong to this professional. */
  professionalId: objectIdSchema.optional(),
  startTime: startTimeSchema,
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters")
    .optional()
    .transform((value) => value || undefined),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

/** DELETE /api/appointments/:id — optional body { reason? } (max 300, like the model). */
export const cancelAppointmentSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300, "Reason must be at most 300 characters")
    .optional()
    .transform((value) => value || undefined),
});

export type CancelAppointmentInput = z.infer<typeof cancelAppointmentSchema>;

/** PATCH /api/appointments/:id — { action: "reschedule", startTime } */
export const rescheduleActionSchema = z.object({
  action: z.literal("reschedule"),
  startTime: startTimeSchema,
});

/** PATCH /api/appointments/:id — { action: "complete" } (professional only, after endTime) */
export const completeActionSchema = z.object({
  action: z.literal("complete"),
});

/** Every PATCH action, keyed by `action`. */
export const updateAppointmentSchema = z.discriminatedUnion(
  "action",
  [rescheduleActionSchema, completeActionSchema],
  { error: 'Unknown action. Expected "reschedule" or "complete".' },
);

export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;
