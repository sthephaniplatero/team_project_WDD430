/**
 * Which actions the dashboard offers on an appointment (SPECIFICATION.md §6.2, §10).
 * Pure: it reuses the exact rules the API enforces (canReschedule / canCancel /
 * canComplete), so a button is shown only when the request would be accepted.
 *
 * Relative imports (not "@/...") so Vitest can load this file without extra config.
 */
import { canCancel, canComplete, canReschedule } from "./booking-rules";
import type { Role } from "./constants";

export type AppointmentAction = "reschedule" | "cancel" | "complete";

export function availableActions(
  appointment: { status: string; startTime: Date; endTime: Date },
  role: Role,
  now: Date,
): AppointmentAction[] {
  const actions: AppointmentAction[] = [];
  // Either participant, only before the start (§6.2).
  if (canReschedule(appointment, now).ok) actions.push("reschedule");
  if (canCancel(appointment, now).ok) actions.push("cancel");
  // Professional only, only after the end (§6.2).
  if (role === "PROFESSIONAL" && canComplete(appointment, now).ok) actions.push("complete");
  return actions;
}
