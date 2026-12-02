/**
 * Dashboard tab rules (SPECIFICATION.md §6.2). Pure and free of server-only
 * imports so Vitest can load it; used by GET /api/appointments.
 *
 * Relative imports (not "@/...") so Vitest can load this file without extra config.
 */
import type { Role } from "./constants";

export const APPOINTMENT_TABS = ["upcoming", "past", "cancelled"] as const;
export type AppointmentTab = (typeof APPOINTMENT_TABS)[number];

/** Mongo filter for one tab, without the owner (professionalId / clientId). */
export function tabFilter(tab: AppointmentTab, now: Date): Record<string, unknown> {
  switch (tab) {
    case "upcoming":
      return { status: { $in: ["PENDING", "CONFIRMED"] }, startTime: { $gte: now } };
    case "past":
      return {
        $or: [{ status: "COMPLETED" }, { status: "CONFIRMED", startTime: { $lt: now } }],
      };
    case "cancelled":
      return { status: "CANCELLED" };
  }
}

/** Upcoming reads soonest first; past and cancelled read most recent first. */
export function tabSortDirection(tab: AppointmentTab): 1 | -1 {
  return tab === "upcoming" ? 1 : -1;
}

/** Which appointment field holds the signed-in user's id: professional → professionalId, client → clientId. */
export function ownerField(role: Role): "professionalId" | "clientId" {
  return role === "PROFESSIONAL" ? "professionalId" : "clientId";
}
