import { describe, expect, it } from "vitest";
import { availableActions } from "./appointment-actions";

const START = new Date("2026-12-01T10:00:00.000Z");
const END = new Date("2026-12-01T11:00:00.000Z");
const at = (iso: string) => new Date(iso);
const appointment = (status: string) => ({ status, startTime: START, endTime: END });

describe("availableActions (§6.2)", () => {
  it("before the start: reschedule and cancel, for both roles; never complete", () => {
    const now = at("2026-12-01T09:00:00.000Z");
    for (const role of ["CLIENT", "PROFESSIONAL"] as const) {
      expect(availableActions(appointment("CONFIRMED"), role, now)).toEqual(["reschedule", "cancel"]);
      expect(availableActions(appointment("PENDING"), role, now)).toEqual(["reschedule", "cancel"]);
    }
  });

  it("while in progress: nothing is allowed", () => {
    const now = at("2026-12-01T10:30:00.000Z");
    expect(availableActions(appointment("CONFIRMED"), "PROFESSIONAL", now)).toEqual([]);
    expect(availableActions(appointment("CONFIRMED"), "CLIENT", now)).toEqual([]);
  });

  it("exactly at the start it is no longer movable or cancellable", () => {
    expect(availableActions(appointment("CONFIRMED"), "CLIENT", START)).toEqual([]);
  });

  it("after the end: only the professional can mark it completed", () => {
    const now = at("2026-12-01T11:00:00.000Z");
    expect(availableActions(appointment("CONFIRMED"), "PROFESSIONAL", now)).toEqual(["complete"]);
    expect(availableActions(appointment("CONFIRMED"), "CLIENT", now)).toEqual([]);
  });

  it("completed and cancelled appointments are read-only", () => {
    for (const now of [at("2026-12-01T09:00:00.000Z"), at("2026-12-01T12:00:00.000Z")]) {
      for (const status of ["COMPLETED", "CANCELLED"]) {
        expect(availableActions(appointment(status), "PROFESSIONAL", now)).toEqual([]);
      }
    }
  });
});
