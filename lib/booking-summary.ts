import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { PROFESSIONAL_PROFILE_DEFAULTS, type AppointmentStatus, type Currency } from "@/lib/constants";
import { Appointment } from "@/models/Appointment";
import { User } from "@/models/User";

/** What /professionals/[id]/book/success shows about a booking just made (issue #21). */
export interface BookingSummary {
  id: string;
  professionalName: string;
  timezone: string;
  serviceTitle: string;
  durationMinutes: number;
  price: number;
  currency: Currency;
  startTime: Date;
  endTime: Date;
  status: AppointmentStatus;
  notes: string | null;
}

/**
 * One appointment of `clientId` with `professionalId`, or `null`.
 * Matching on both ids means a client can only ever see their own bookings,
 * and a link with another professional's id shows "not found".
 */
export async function getBookingSummary(params: {
  appointmentId: string;
  clientId: string;
  professionalId: string;
}): Promise<BookingSummary | null> {
  const isId = (id: string) => /^[a-f\d]{24}$/i.test(id);
  if (!isId(params.appointmentId) || !isId(params.clientId) || !isId(params.professionalId)) return null;

  await connectDB();
  const appointment = await Appointment.findOne({
    _id: new Types.ObjectId(params.appointmentId),
    clientId: new Types.ObjectId(params.clientId),
    professionalId: new Types.ObjectId(params.professionalId),
  }).lean();
  if (!appointment) return null;

  const professional = await User.findById(appointment.professionalId)
    .select("name professionalProfile.timezone")
    .lean();

  return {
    id: appointment._id.toString(),
    professionalName: professional?.name ?? "your professional",
    timezone: professional?.professionalProfile?.timezone ?? PROFESSIONAL_PROFILE_DEFAULTS.timezone,
    serviceTitle: appointment.serviceSnapshot.title,
    durationMinutes: appointment.serviceSnapshot.durationMinutes,
    price: appointment.serviceSnapshot.price,
    currency: appointment.serviceSnapshot.currency as Currency,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    status: appointment.status as AppointmentStatus,
    notes: appointment.notes ?? null,
  };
}
