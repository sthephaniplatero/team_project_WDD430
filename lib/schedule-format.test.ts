import { describe, expect, it } from "vitest";
import { profileCompleteness } from "./profile-completeness";
import { formatHoursRange, formatWorkingDays, minutesBetween } from "./schedule-format";
import { formatMinutes } from "./time-format";

describe("formatWorkingDays", () => {
  it("groups a run of three or more days", () => {
    expect(formatWorkingDays([1, 2, 3, 4, 5])).toBe("Mon–Fri");
    expect(formatWorkingDays([5, 3, 4])).toBe("Wed–Fri");
  });

  it("lists isolated or paired days", () => {
    expect(formatWorkingDays([1, 3, 5])).toBe("Mon, Wed, Fri");
    expect(formatWorkingDays([1, 2])).toBe("Mon, Tue");
  });

  it("reads weeks Monday to Sunday", () => {
    expect(formatWorkingDays([0, 6])).toBe("Sat, Sun");
    expect(formatWorkingDays([1, 2, 3, 4, 5, 6])).toBe("Mon–Sat");
  });

  it("handles none and all", () => {
    expect(formatWorkingDays([])).toBe("No working days");
    expect(formatWorkingDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
  });
});

describe("minutesBetween / formatHoursRange / formatMinutes", () => {
  it("measures a range", () => {
    expect(minutesBetween("09:00", "17:00")).toBe(480);
    expect(minutesBetween("08:30", "12:00")).toBe(210);
  });

  it("rejects empty, reversed or invalid ranges", () => {
    expect(minutesBetween("09:00", "09:00")).toBeNull();
    expect(minutesBetween("17:00", "09:00")).toBeNull();
    expect(minutesBetween("9:00", "17:00")).toBeNull();
  });

  it("formats a range and a duration", () => {
    expect(formatHoursRange("09:00", "17:00")).toBe("9:00 AM – 5:00 PM");
    expect(formatHoursRange("", "17:00")).toBe("—");
    expect(formatMinutes(480)).toBe("8h");
    expect(formatMinutes(210)).toBe("3h 30m");
    expect(formatMinutes(45)).toBe("45m");
  });
});

describe("profileCompleteness", () => {
  const empty = { headline: "", bio: "", location: "", phone: "", workingDays: [] as number[] };

  it("starts at 0%", () => {
    expect(profileCompleteness(empty).percent).toBe(0);
  });

  it("counts each finished item (20% each)", () => {
    expect(profileCompleteness({ ...empty, headline: "Tutor", workingDays: [1] }).percent).toBe(40);
  });

  it("needs a real bio, not a one-liner", () => {
    expect(profileCompleteness({ ...empty, bio: "Short" }).items.find((i) => i.key === "bio")?.done).toBe(false);
    expect(profileCompleteness({ ...empty, bio: "x".repeat(50) }).items.find((i) => i.key === "bio")?.done).toBe(true);
  });

  it("reaches 100% when everything is filled", () => {
    const full = { headline: "Tutor", bio: "x".repeat(60), location: "Nairobi", phone: "+254712345678", workingDays: [1, 2] };
    expect(profileCompleteness(full).percent).toBe(100);
  });
});
