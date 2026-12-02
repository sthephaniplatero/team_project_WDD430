import { describe, expect, it } from "vitest";
import { cityOfZone, to12Hour, zoneOffsetLabel } from "./time-format";

describe("time-format", () => {
  it("to12Hour", () => {
    expect(to12Hour("00:00")).toBe("12:00 AM");
    expect(to12Hour("09:30")).toBe("9:30 AM");
    expect(to12Hour("12:00")).toBe("12:00 PM");
    expect(to12Hour("14:05")).toBe("2:05 PM");
  });

  it("cityOfZone", () => {
    expect(cityOfZone("Africa/Nairobi")).toBe("Nairobi");
    expect(cityOfZone("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  });

  it("zoneOffsetLabel", () => {
    expect(zoneOffsetLabel(new Date("2026-12-01T10:00:00Z"), "Africa/Nairobi")).toBe("GMT+3");
  });
});
