import { requireUser } from "@/lib/auth";
import { ApiError, handleApiError, ok } from "@/lib/api-response";
import { cancelBooking, completeBooking, rescheduleBooking } from "@/lib/booking";
import { cancelAppointmentSchema, updateAppointmentSchema } from "@/lib/validations/booking";

/**
 * PATCH /api/appointments/:id — participants only (§10, US7)
 *
 * { action: "reschedule", startTime (ISO) }  — client or professional, before the original start
 *   200 { data: appointment } · 400 invalid / not upcoming / not a bookable slot
 *   401 signed out · 403 not a participant · 404 unknown id · 409 the new slot is taken
 *
 * { action: "complete" }  — the appointment's professional only, after its endTime (§6.2)
 *   200 { data: appointment } with status COMPLETED · 400 not confirmed / not ended yet
 *   401 signed out · 403 not the professional of this appointment · 404 unknown id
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
      case "complete": {
        const appointment = await completeBooking({
          appointmentId: id,
          userId: user.id,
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

/**
 * DELETE /api/appointments/:id — participants only (§10, US7). Soft cancel: the record is kept.
 * Optional JSON body { reason?: string (max 300) }; an empty body is fine.
 * Sets status CANCELLED, cancelledAt and cancelledBy (the signed-in user).
 *
 * 200 { data: appointment } · 400 invalid reason / not upcoming / already started
 * 401 signed out · 403 not a participant · 404 unknown id
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const text = await request.text();
    const { reason } = cancelAppointmentSchema.parse(text.trim() ? JSON.parse(text) : {});

    const appointment = await cancelBooking({ appointmentId: id, userId: user.id, reason, now: new Date() });
    return ok(appointment);
  } catch (error) {
    return handleApiError(error);
  }
}
