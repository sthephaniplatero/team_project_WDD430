import { connection, type NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { getAvailability } from "@/lib/booking";
import { availabilityQuerySchema } from "@/lib/validations/booking";

/**
 * GET /api/professionals/:id/availability?serviceId=&date=YYYY-MM-DD — public (§10, US4)
 *
 * Optional &excludeAppointmentId=<id>: that appointment's own time counts as free (used by the
 * reschedule modal, so moving 10:00 → 10:30 works like the PATCH endpoint allows).
 *
 * 200 { data: { date, timezone, slots: ["09:00", "10:00", ...] } }
 *     Slots are "HH:mm" in the professional's timezone; an empty list means no free time
 *     (non-working day, fully booked, past date or beyond 60 days).
 * 400 invalid serviceId/date · 404 unknown professional or service not offered by them.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // Slots depend on "now" and live bookings: always compute them per request.
    await connection();

    const { id } = await params;
    const query = availabilityQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));

    const result = await getAvailability({ professionalId: id, ...query, now: new Date() });

    const response = ok(result);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
