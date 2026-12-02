import { requireRole, requireUser } from "@/lib/auth";
import { created, handleApiError, ok } from "@/lib/api-response";
import { listAppointments } from "@/lib/appointments";
import { createBooking } from "@/lib/booking";
import { createAppointmentSchema, listAppointmentsQuerySchema } from "@/lib/validations/booking";

/**
 * GET /api/appointments?tab=upcoming|past|cancelled — client or professional (§10, US6)
 * Returns the signed-in user's own appointments for one dashboard tab (§6.2):
 * professionals are matched on professionalId, clients on clientId. `tab` defaults to "upcoming".
 *
 * 200 { data: AppointmentListItem[] } — upcoming soonest first; past and cancelled most recent first
 * 400 invalid tab · 401 signed out
 */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const { tab } = listAppointmentsQuerySchema.parse({ tab: searchParams.get("tab") ?? undefined });

    return ok(await listAppointments({ userId: user.id, role: user.role, tab, now: new Date() }));
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/appointments — clients only (§10, US5)
 * Body: { serviceId, startTime (ISO), notes?, professionalId? }
 *
 * 201 { data: appointment } with status CONFIRMED
 * 400 invalid body or not a bookable slot · 401 signed out · 403 not a client
 * 404 service not found/archived · 409 the slot was taken (pick another time)
 */
export async function POST(request: Request) {
  try {
    const user = await requireRole("CLIENT");
    const input = createAppointmentSchema.parse(await request.json());

    const appointment = await createBooking({ ...input, clientId: user.id, now: new Date() });

    return created(appointment);
  } catch (error) {
    return handleApiError(error);
  }
}
