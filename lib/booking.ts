import "server-only";
import { Types, type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import { ApiError } from "@/lib/api-response";
import { PROFESSIONAL_PROFILE_DEFAULTS, type AppointmentStatus, type Currency } from "@/lib/constants";
import {
  addDaysToDateKey,
  BLOCKING_APPOINTMENT_STATUSES,
  getAvailableSlots,
  slotToDate,
} from "@/lib/availability";
import {
  canCancel,
  canComplete,
  COMPLETE_ERROR_MESSAGES,
  canReschedule,
  CANCEL_ERROR_MESSAGES,
  checkSlotStart,
  conflictFilter,
  RESCHEDULE_ERROR_MESSAGES,
  SLOT_ERROR_MESSAGES,
  SLOT_TAKEN_MESSAGE,
  type Schedule,
} from "@/lib/booking-rules";
import { Appointment } from "@/models/Appointment";
import { Service } from "@/models/Service";
import { User } from "@/models/User";

/**
 * Booking engine — issue #18 (SPECIFICATION.md §6.1, §9.5, §10).
 * Server only: availability, booking and rescheduling against MongoDB.
 * Route Handlers stay thin and call these functions.
 *
 * ── How double-booking is prevented ─────────────────────────────────────────
 * Checking for an overlap and then inserting, even inside a transaction, is not
 * enough on its own: two transactions that each insert a *different* document
 * never conflict, so both could pass the check and both commit.
 *
 * So every booking/reschedule transaction first writes to one small "lock"
 * document per professional (collection `bookinglocks`). Two concurrent
 * transactions for the same professional now write the same document: MongoDB
 * aborts one with a WriteConflict, `withTransaction` retries it, and on the retry
 * it sees the first booking and returns 409. Bookings with different professionals
 * never wait for each other.
 */

const LOCK_COLLECTION = "bookinglocks";

type BookingLock = { _id: Types.ObjectId; version: number };

/** Plain, JSON-safe appointment returned by the booking API. */
export interface BookingDTO {
  id: string;
  professionalId: string;
  clientId: string;
  serviceId: string;
  serviceSnapshot: { title: string; durationMinutes: number; price: number; currency: Currency };
  startTime: string; // ISO, UTC
  endTime: string; // ISO, UTC
  status: AppointmentStatus;
  notes?: string;
  cancelledAt?: string; // ISO, UTC
  cancelledBy?: string;
  cancellationReason?: string;
}

export interface AvailabilityResult {
  date: string;
  timezone: string;
  slots: string[];
}

// ---------- Reads ----------

/** The working schedule of a professional, or `null` if the id is unknown or a client. */
async function findSchedule(professionalId: Types.ObjectId): Promise<Schedule | null> {
  const user = await User.findOne({ _id: professionalId, role: "PROFESSIONAL" })
    .select("professionalProfile")
    .lean();
  if (!user) return null;

  // Every professional gets a profile at sign-up (§9.1); fall back to the defaults just in case.
  const profile = user.professionalProfile;
  const d = PROFESSIONAL_PROFILE_DEFAULTS;
  return {
    workingDays: profile?.workingDays ?? [...d.workingDays],
    workingHoursStart: profile?.workingHoursStart ?? d.workingHoursStart,
    workingHoursEnd: profile?.workingHoursEnd ?? d.workingHoursEnd,
    timezone: profile?.timezone ?? d.timezone,
  };
}

/**
 * GET /api/professionals/:id/availability — free "HH:mm" slots for one service and day,
 * in the professional's timezone (§6.1). Past, non-working and out-of-window days
 * return an empty list (the UI shows a friendly empty state).
 */
export async function getAvailability(params: {
  professionalId: string;
  serviceId: string;
  date: string;
  /** Rescheduling: an appointment whose own time must not block its new slot. */
  excludeAppointmentId?: string;
  now: Date;
}): Promise<AvailabilityResult> {
  const professionalId = toObjectId(params.professionalId, "Professional not found");
  await connectDB();

  const [schedule, service] = await Promise.all([
    findSchedule(professionalId),
    Service.findOne({ _id: params.serviceId, professionalId, isActive: true })
      .select("durationMinutes")
      .lean(),
  ]);
  if (!schedule) throw new ApiError("NOT_FOUND", "Professional not found");
  if (!service) throw new ApiError("NOT_FOUND", "This service is not offered by this professional");

  // Only appointments that touch this calendar day (in the professional's timezone).
  const dayStart = slotToDate(params.date, "00:00", schedule.timezone);
  const dayEnd = slotToDate(addDaysToDateKey(params.date, 1), "00:00", schedule.timezone);
  const appointments = await Appointment.find({
    professionalId,
    ...(params.excludeAppointmentId && { _id: { $ne: new Types.ObjectId(params.excludeAppointmentId) } }),
    status: { $in: [...BLOCKING_APPOINTMENT_STATUSES] },
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  })
    .select("startTime endTime status")
    .lean();

  const slots = getAvailableSlots({
    ...schedule,
    durationMinutes: service.durationMinutes,
    date: params.date,
    appointments,
    now: params.now,
  });

  return { date: params.date, timezone: schedule.timezone, slots };
}

// ---------- Writes ----------

/**
 * POST /api/appointments — books `startTime` for a client (US5).
 * 404 unknown/archived service · 400 not a valid slot · 409 slot already taken.
 */
export async function createBooking(params: {
  clientId: string;
  serviceId: string;
  professionalId?: string;
  startTime: Date;
  notes?: string;
  now: Date;
}): Promise<BookingDTO> {
  await connectDB();

  const service = await Service.findOne({ _id: params.serviceId, isActive: true }).lean();
  if (!service) {
    throw new ApiError("NOT_FOUND", "This service is not available", {
      serviceId: "This service is not available",
    });
  }
  if (params.professionalId && service.professionalId.toString() !== params.professionalId) {
    throw new ApiError("VALIDATION_ERROR", "This service does not belong to this professional", {
      serviceId: "This service does not belong to this professional",
    });
  }

  const schedule = await findSchedule(service.professionalId);
  if (!schedule) throw new ApiError("NOT_FOUND", "Professional not found");

  // §6.1 rules 1–3: cheap checks before opening a transaction.
  const slot = checkSlotStart(params.startTime, service.durationMinutes, schedule, params.now);
  if (!slot.ok) {
    const message = SLOT_ERROR_MESSAGES[slot.reason];
    throw new ApiError("VALIDATION_ERROR", message, { startTime: message });
  }
  const candidate = { startTime: params.startTime, endTime: slot.endTime };

  return inProfessionalTransaction(service.professionalId, async (session) => {
    // The service may have been archived since we read it.
    const stillActive = await Service.exists({ _id: service._id, isActive: true }).session(session);
    if (!stillActive) throw new ApiError("NOT_FOUND", "This service is no longer available");

    // §6.1 rule 4, inside the transaction.
    const clash = await Appointment.exists(conflictFilter(service.professionalId, candidate)).session(session);
    if (clash) throw new ApiError("CONFLICT", SLOT_TAKEN_MESSAGE, { startTime: SLOT_TAKEN_MESSAGE });

    const [appointment] = await Appointment.create(
      [
        {
          professionalId: service.professionalId,
          clientId: new Types.ObjectId(params.clientId),
          serviceId: service._id,
          serviceSnapshot: {
            title: service.title,
            durationMinutes: service.durationMinutes,
            price: service.price,
            currency: service.currency,
          },
          startTime: candidate.startTime,
          endTime: candidate.endTime,
          status: "CONFIRMED", // the MVP auto-confirms (§3)
          notes: params.notes,
        },
      ],
      { session },
    );
    return toBookingDTO(appointment);
  });
}

/**
 * PATCH /api/appointments/:id { action: "reschedule" } — moves an upcoming appointment
 * to a new free slot (US7). Either participant may do it, before the original start.
 * The appointment's own current time never counts as a conflict.
 * 404 unknown · 403 not a participant · 400 not upcoming / not a valid slot · 409 slot taken.
 */
export async function rescheduleBooking(params: {
  appointmentId: string;
  userId: string;
  startTime: Date;
  now: Date;
}): Promise<BookingDTO> {
  const appointmentId = toObjectId(params.appointmentId, "Appointment not found");
  await connectDB();

  const existing = await Appointment.findById(appointmentId).lean();
  if (!existing) throw new ApiError("NOT_FOUND", "Appointment not found");

  const isParticipant =
    existing.professionalId.toString() === params.userId || existing.clientId.toString() === params.userId;
  if (!isParticipant) throw new ApiError("FORBIDDEN", "You can only reschedule your own appointments");

  assertCanReschedule(existing, params.now);

  const schedule = await findSchedule(existing.professionalId);
  if (!schedule) throw new ApiError("NOT_FOUND", "Professional not found");

  // Keep the duration that was booked (serviceSnapshot), even if the service changed since.
  const durationMinutes = existing.serviceSnapshot.durationMinutes;
  const slot = checkSlotStart(params.startTime, durationMinutes, schedule, params.now);
  if (!slot.ok) {
    const message = SLOT_ERROR_MESSAGES[slot.reason];
    throw new ApiError("VALIDATION_ERROR", message, { startTime: message });
  }
  const candidate = { startTime: params.startTime, endTime: slot.endTime };

  return inProfessionalTransaction(existing.professionalId, async (session) => {
    // Re-read inside the transaction: it may have been cancelled or moved meanwhile.
    const appointment = await Appointment.findById(appointmentId).session(session);
    if (!appointment) throw new ApiError("NOT_FOUND", "Appointment not found");
    assertCanReschedule(appointment, params.now);

    const clash = await Appointment.exists(
      conflictFilter(appointment.professionalId, candidate, appointment._id),
    ).session(session);
    if (clash) throw new ApiError("CONFLICT", SLOT_TAKEN_MESSAGE, { startTime: SLOT_TAKEN_MESSAGE });

    appointment.startTime = candidate.startTime;
    appointment.endTime = candidate.endTime;
    await appointment.save({ session });
    return toBookingDTO(appointment);
  });
}

/**
 * DELETE /api/appointments/:id — soft cancel (US7): the record is kept with status CANCELLED,
 * `cancelledAt`, `cancelledBy` and the optional reason; its slot is free again because
 * CANCELLED no longer blocks availability. Either participant, before the start.
 * 404 unknown · 403 not a participant · 400 not upcoming / already started.
 *
 * No booking lock needed: freeing a slot can't cause a double booking, and the single
 * conditional update below is atomic (it only matches while still upcoming).
 */
export async function cancelBooking(params: {
  appointmentId: string;
  userId: string;
  reason?: string;
  now: Date;
}): Promise<BookingDTO> {
  const appointmentId = toObjectId(params.appointmentId, "Appointment not found");
  await connectDB();

  const existing = await Appointment.findById(appointmentId).lean();
  if (!existing) throw new ApiError("NOT_FOUND", "Appointment not found");

  const isParticipant =
    existing.professionalId.toString() === params.userId || existing.clientId.toString() === params.userId;
  if (!isParticipant) throw new ApiError("FORBIDDEN", "You can only cancel your own appointments");

  const check = canCancel(existing, params.now);
  if (!check.ok) throw new ApiError("VALIDATION_ERROR", CANCEL_ERROR_MESSAGES[check.reason]);

  const cancelled = await Appointment.findOneAndUpdate(
    {
      _id: appointmentId,
      status: { $in: [...BLOCKING_APPOINTMENT_STATUSES] },
      startTime: { $gt: params.now },
    },
    {
      $set: {
        status: "CANCELLED",
        cancelledAt: params.now,
        cancelledBy: new Types.ObjectId(params.userId),
        ...(params.reason ? { cancellationReason: params.reason } : {}),
      },
    },
    { new: true },
  );
  // Cancelled or started between the read above and this update.
  if (!cancelled) throw new ApiError("VALIDATION_ERROR", CANCEL_ERROR_MESSAGES.NOT_UPCOMING);
  return toBookingDTO(cancelled);
}

/**
 * PATCH /api/appointments/:id { action: "complete" } — marks a finished appointment as
 * COMPLETED (§6.2). Only the appointment's own professional, and only after its endTime.
 * 404 unknown · 403 not the professional of this appointment · 400 not confirmed / not ended yet.
 *
 * One conditional update (status CONFIRMED and endTime <= now), so a concurrent
 * cancellation can't be overwritten.
 */
export async function completeBooking(params: {
  appointmentId: string;
  userId: string;
  now: Date;
}): Promise<BookingDTO> {
  const appointmentId = toObjectId(params.appointmentId, "Appointment not found");
  await connectDB();

  const existing = await Appointment.findById(appointmentId).lean();
  if (!existing) throw new ApiError("NOT_FOUND", "Appointment not found");

  if (existing.professionalId.toString() !== params.userId) {
    throw new ApiError("FORBIDDEN", "Only the professional of this appointment can mark it as completed");
  }

  const check = canComplete(existing, params.now);
  if (!check.ok) throw new ApiError("VALIDATION_ERROR", COMPLETE_ERROR_MESSAGES[check.reason]);

  const completed = await Appointment.findOneAndUpdate(
    { _id: appointmentId, status: "CONFIRMED", endTime: { $lte: params.now } },
    { $set: { status: "COMPLETED" } },
    { new: true },
  );
  // Cancelled or completed between the read above and this update.
  if (!completed) throw new ApiError("VALIDATION_ERROR", COMPLETE_ERROR_MESSAGES.NOT_CONFIRMED);
  return toBookingDTO(completed);
}

// ---------- Helpers ----------

/**
 * Runs `work` in a MongoDB transaction that first writes the professional's lock
 * document (see the note at the top of this file). `withTransaction` retries the
 * whole callback on transient errors such as a WriteConflict, so `work` must only
 * use `session` for its reads and writes.
 */
async function inProfessionalTransaction<T>(
  professionalId: Types.ObjectId,
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const mongoose = await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection is not ready");
  const locks = db.collection<BookingLock>(LOCK_COLLECTION);

  // Create the lock document once, outside the transaction.
  await locks.updateOne({ _id: professionalId }, { $setOnInsert: { version: 0 } }, { upsert: true });

  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(
      async () => {
        // Written first, so concurrent bookings for this professional conflict right away.
        await locks.updateOne({ _id: professionalId }, { $inc: { version: 1 } }, { session });
        result = await work(session);
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
    );
    return result as T;
  } finally {
    await session.endSession();
  }
}

function assertCanReschedule(appointment: { status: string; startTime: Date }, now: Date) {
  const check = canReschedule(appointment, now);
  if (!check.ok) {
    const message = RESCHEDULE_ERROR_MESSAGES[check.reason];
    throw new ApiError("VALIDATION_ERROR", message);
  }
}

/** A malformed id can't match anything: answer 404 instead of a database cast error. */
function toObjectId(id: string, notFoundMessage: string): Types.ObjectId {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new ApiError("NOT_FOUND", notFoundMessage);
  return new Types.ObjectId(id);
}

function toBookingDTO(doc: {
  _id: Types.ObjectId;
  professionalId: Types.ObjectId;
  clientId: Types.ObjectId;
  serviceId: Types.ObjectId;
  serviceSnapshot: { title: string; durationMinutes: number; price: number; currency: string };
  startTime: Date;
  endTime: Date;
  status: string;
  notes?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: Types.ObjectId | null;
  cancellationReason?: string | null;
}): BookingDTO {
  return {
    id: doc._id.toString(),
    professionalId: doc.professionalId.toString(),
    clientId: doc.clientId.toString(),
    serviceId: doc.serviceId.toString(),
    serviceSnapshot: {
      title: doc.serviceSnapshot.title,
      durationMinutes: doc.serviceSnapshot.durationMinutes,
      price: doc.serviceSnapshot.price,
      currency: doc.serviceSnapshot.currency as Currency,
    },
    startTime: doc.startTime.toISOString(),
    endTime: doc.endTime.toISOString(),
    status: doc.status as AppointmentStatus,
    ...(doc.notes ? { notes: doc.notes } : {}),
    ...(doc.cancelledAt ? { cancelledAt: doc.cancelledAt.toISOString() } : {}),
    ...(doc.cancelledBy ? { cancelledBy: doc.cancelledBy.toString() } : {}),
    ...(doc.cancellationReason ? { cancellationReason: doc.cancellationReason } : {}),
  };
}
