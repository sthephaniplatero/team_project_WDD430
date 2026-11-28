import { requireRole } from "@/lib/auth";
import { created, handleApiError } from "@/lib/api-response";
import { createBooking } from "@/lib/booking";
import { createAppointmentSchema } from "@/lib/validations/booking";

/**
 * POST /api/appointments — clients only (§10, US5)
 * Body: { serviceId, startTime (ISO), notes?, professionalId? }
 *
 * 201 { data: appointment } with status CONFIRMED
 * 400 invalid body or not a bookable slot · 401 signed out · 403 not a client
 * 404 service not found/archived · 409 the slot was taken (pick another time)
 *
 * GET /api/appointments?tab=... is added to this file in Week 06 (#19).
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
