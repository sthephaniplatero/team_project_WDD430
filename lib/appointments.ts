import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PROFESSIONAL_PROFILE_DEFAULTS, type AppointmentStatus, type Currency, type Role } from "@/lib/constants";
import { ownerField, tabFilter, tabSortDirection, type AppointmentTab } from "@/lib/appointment-tabs";
import { Appointment } from "@/models/Appointment";
// Registers the User model so populate() works even if nothing else imported it yet.
import "@/models/User";

/** Statuses that count as "upcoming" when startTime ≥ now (SPECIFICATION.md §6.2). */
const UPCOMING_STATUSES: AppointmentStatus[] = ["PENDING", "CONFIRMED"];

/** Plain, serializable appointment for the dashboard (safe to pass to Client Components). */
export type AppointmentSummary = {
  id: string;
  serviceTitle: string;
  durationMinutes: number;
  price: number;
  currency: Currency;
  startTime: string; // ISO, UTC
  endTime: string; // ISO, UTC
  status: AppointmentStatus;
  /** The other party: the client for a professional, the professional for a client. */
  otherPartyName: string;
  /** Times are shown in the professional's time zone (SPECIFICATION.md §6.1). */
  timezone: string;
};

type PopulatedParty = {
  _id: Types.ObjectId;
  name: string;
  image?: string;
  professionalProfile?: { timezone?: string; workingDays?: number[] };
};

type PopulatedAppointment = {
  _id: Types.ObjectId;
  serviceSnapshot: { title: string; durationMinutes: number; price: number; currency: Currency };
  startTime: Date;
  endTime: Date;
  status: AppointmentStatus;
  professionalId: PopulatedParty | null;
  clientId: PopulatedParty | null;
};

/**
 * The signed-in user's next upcoming appointments, soonest first.
 * The user always comes from the session, never from an argument, so a caller
 * can't read someone else's appointments.
 */
export async function getUpcomingAppointments(limit = 3): Promise<AppointmentSummary[]> {
  const user = await getCurrentUser();
  const isProfessional = user.role === "PROFESSIONAL";
  const ownerField = isProfessional ? "professionalId" : "clientId";

  await connectDB();
  const docs = await Appointment.find({
    [ownerField]: new Types.ObjectId(user.id),
    status: { $in: UPCOMING_STATUSES },
    startTime: { $gte: new Date() },
  })
    .sort({ startTime: 1 })
    .limit(limit)
    .populate("professionalId", "name professionalProfile.timezone")
    .populate("clientId", "name")
    .lean<PopulatedAppointment[]>();

  return docs.map((doc) => {
    const otherParty = isProfessional ? doc.clientId : doc.professionalId;
    return {
      id: doc._id.toString(),
      serviceTitle: doc.serviceSnapshot.title,
      durationMinutes: doc.serviceSnapshot.durationMinutes,
      price: doc.serviceSnapshot.price,
      currency: doc.serviceSnapshot.currency,
      startTime: doc.startTime.toISOString(),
      endTime: doc.endTime.toISOString(),
      status: doc.status,
      otherPartyName: otherParty?.name ?? "Deleted user",
      timezone:
        doc.professionalId?.professionalProfile?.timezone ?? PROFESSIONAL_PROFILE_DEFAULTS.timezone,
    };
  });
}

/** How many upcoming appointments the user has: the badge next to "Appointments" in the sidebar. */
export async function countUpcomingAppointments(params: { userId: string; role: Role; now: Date }): Promise<number> {
  await connectDB();
  return Appointment.countDocuments({
    [ownerField(params.role)]: new Types.ObjectId(params.userId),
    ...tabFilter("upcoming", params.now),
  });
}

/** An appointment as returned by GET /api/appointments (JSON-safe). */
export type AppointmentListItem = AppointmentSummary & {
  professionalId: string;
  clientId: string;
  serviceId: string;
  /** Photo of the other party, or null (the UI then shows their initials). */
  otherPartyImage: string | null;
  /** 0–6 (Sun–Sat): the professional's working days, for the reschedule calendar. */
  workingDays: number[];
  notes?: string;
  cancelledAt?: string; // ISO, UTC
  cancellationReason?: string;
};

type ListedAppointment = Omit<PopulatedAppointment, "professionalId" | "clientId"> & {
  professionalId: PopulatedParty | null;
  clientId: PopulatedParty | null;
  serviceId: Types.ObjectId;
  notes?: string;
  cancelledAt?: Date;
  cancellationReason?: string;
};

/** Upper bound so one user can never pull an unbounded list (no pagination in the MVP). */
const LIST_LIMIT = 200;

/**
 * The user's appointments for one dashboard tab (SPECIFICATION.md §6.2).
 * Professionals are matched on professionalId, clients on clientId; the id
 * comes from the session (the caller passes it), never from the request.
 */
export async function listAppointments(params: {
  userId: string;
  role: Role;
  tab: AppointmentTab;
  now: Date;
}): Promise<AppointmentListItem[]> {
  const { userId, role, tab, now } = params;
  const isProfessional = role === "PROFESSIONAL";

  await connectDB();
  const docs = await Appointment.find({
    [ownerField(role)]: new Types.ObjectId(userId),
    ...tabFilter(tab, now),
  })
    .sort({ startTime: tabSortDirection(tab) })
    .limit(LIST_LIMIT)
    .populate("professionalId", "name image professionalProfile.timezone professionalProfile.workingDays")
    .populate("clientId", "name image")
    .lean<ListedAppointment[]>();

  return docs.map((doc) => {
    const otherParty = isProfessional ? doc.clientId : doc.professionalId;
    return {
      id: doc._id.toString(),
      professionalId: (doc.professionalId?._id ?? "").toString(),
      clientId: (doc.clientId?._id ?? "").toString(),
      serviceId: doc.serviceId.toString(),
      workingDays: [
        ...(doc.professionalId?.professionalProfile?.workingDays ?? PROFESSIONAL_PROFILE_DEFAULTS.workingDays),
      ],
      serviceTitle: doc.serviceSnapshot.title,
      durationMinutes: doc.serviceSnapshot.durationMinutes,
      price: doc.serviceSnapshot.price,
      currency: doc.serviceSnapshot.currency,
      startTime: doc.startTime.toISOString(),
      endTime: doc.endTime.toISOString(),
      status: doc.status,
      otherPartyName: otherParty?.name ?? "Deleted user",
      otherPartyImage: otherParty?.image ?? null,
      timezone:
        doc.professionalId?.professionalProfile?.timezone ?? PROFESSIONAL_PROFILE_DEFAULTS.timezone,
      ...(doc.notes ? { notes: doc.notes } : {}),
      ...(doc.cancelledAt ? { cancelledAt: doc.cancelledAt.toISOString() } : {}),
      ...(doc.cancellationReason ? { cancellationReason: doc.cancellationReason } : {}),
    };
  });
}
