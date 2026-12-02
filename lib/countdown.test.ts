import { describe, expect, it } from "vitest";
import { formatStartsIn } from "./countdown";

const NOW = new Date("2026-12-01T10:00:00.000Z");
const from = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

describe("formatStartsIn", () => {
  it("minutes under an hour", () => {
    expect(formatStartsIn(from(45), NOW)).toBe("Starts in 45m");
  });

  it("rounds a partial minute up", () => {
    expect(formatStartsIn(new Date(NOW.getTime() + 30_000), NOW)).toBe("Starts in 1m");
  });

  it("hours and minutes under a day", () => {
    expect(formatStartsIn(from(105), NOW)).toBe("Starts in 1h 45m");
    expect(formatStartsIn(from(120), NOW)).toBe("Starts in 2h");
  });

  it("days and hours from a day on", () => {
    expect(formatStartsIn(from(26 * 60), NOW)).toBe("Starts in 1d 2h");
    expect(formatStartsIn(from(48 * 60), NOW)).toBe("Starts in 2d");
  });

  it("has already started", () => {
    expect(formatStartsIn(NOW, NOW)).toBe("In progress");
    expect(formatStartsIn(from(-5), NOW)).toBe("In progress");
  });
});
