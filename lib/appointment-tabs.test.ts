import { describe, expect, it } from "vitest";
import { ownerField, tabFilter, tabSortDirection } from "./appointment-tabs";
import { listAppointmentsQuerySchema } from "./validations/booking";

const NOW = new Date("2026-12-01T10:00:00.000Z");

describe("tabFilter (SPECIFICATION.md §6.2)", () => {
  it("upcoming: PENDING or CONFIRMED that start now or later", () => {
    expect(tabFilter("upcoming", NOW)).toEqual({
      status: { $in: ["PENDING", "CONFIRMED"] },
      startTime: { $gte: NOW },
    });
  });

  it("past: COMPLETED, or CONFIRMED that already started", () => {
    expect(tabFilter("past", NOW)).toEqual({
      $or: [{ status: "COMPLETED" }, { status: "CONFIRMED", startTime: { $lt: NOW } }],
    });
  });

  it("cancelled: only CANCELLED, whatever the date", () => {
    expect(tabFilter("cancelled", NOW)).toEqual({ status: "CANCELLED" });
  });
});

describe("tab ordering and owner field", () => {
  it("upcoming is soonest first; past and cancelled are most recent first", () => {
    expect(tabSortDirection("upcoming")).toBe(1);
    expect(tabSortDirection("past")).toBe(-1);
    expect(tabSortDirection("cancelled")).toBe(-1);
  });

  it("professional → professionalId, client → clientId", () => {
    expect(ownerField("PROFESSIONAL")).toBe("professionalId");
    expect(ownerField("CLIENT")).toBe("clientId");
  });
});

describe("listAppointmentsQuerySchema", () => {
  it("accepts the three tabs", () => {
    for (const tab of ["upcoming", "past", "cancelled"]) {
      expect(listAppointmentsQuerySchema.parse({ tab }).tab).toBe(tab);
    }
  });

  it("defaults to upcoming when tab is missing", () => {
    expect(listAppointmentsQuerySchema.parse({}).tab).toBe("upcoming");
  });

  it("rejects an unknown tab", () => {
    expect(listAppointmentsQuerySchema.safeParse({ tab: "all" }).success).toBe(false);
  });
});
