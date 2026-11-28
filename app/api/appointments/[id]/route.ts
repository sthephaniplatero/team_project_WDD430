import { requireUser } from "@/lib/auth";
import { ApiError, handleApiError, ok } from "@/lib/api-response";
import { rescheduleBooking } from "@/lib/booking";
import { updateAppointmentSchema } from "@/lib/validations/booking";

/**
 * PATCH /api/appointments/:id — participants only (§10, US7)
 *
 * { action: "reschedule", startTime (ISO) }  — client or professional, before the original start
 *   200 { data: appointment } · 400 invalid / not upcoming / not a bookable slot
 *   401 signed out · 403 not a participant · 404 unknown id · 409 the new slot is taken
 *
 * Week 06 (#19) adds { action: "complete" } (professional only) as another `case`
 * below, and DELETE (cancel) in this same file.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const input = updateAppointmentSchema.parse(await request.json());

    switch (input.action) {
      case "reschedule": {
        const appointment = await rescheduleBooking({
          appointmentId: id,
          userId: user.id,
          startTime: input.startTime,
          now: new Date(),
        });
        return ok(appointment);
      }
      default:
        throw new ApiError("VALIDATION_ERROR", "Unknown action");
    }
  } catch (error) {
    return handleApiError(error);
  }
}
