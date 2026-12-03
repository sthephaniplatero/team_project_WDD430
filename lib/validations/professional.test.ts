import { describe, expect, it } from "vitest";
import { professionalProfileSchema } from "./professional";

const validProfile = {
  headline: "Math tutor",
  bio: "Personalized tutoring for secondary-school students.",
  category: "tutoring",
  phone: "+254712345678",
  location: "Nairobi, Kenya",
  workingDays: [1, 2, 3, 4, 5],
  workingHoursStart: "09:00",
  workingHoursEnd: "17:00",
  timezone: "Africa/Nairobi",
};

describe("professionalProfileSchema", () => {
  it("accepts a complete profile with valid working hours", () => {
    expect(professionalProfileSchema.safeParse(validProfile).success).toBe(true);
  });

  it("rejects working hours whose end is not after the start", () => {
    const result = professionalProfileSchema.safeParse({
      ...validProfile,
      workingHoursStart: "17:00",
      workingHoursEnd: "09:00",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ["workingHoursEnd"] }),
      );
    }
  });

  it("rejects invalid time zones, phone numbers, and duplicate working days", () => {
    expect(
      professionalProfileSchema.safeParse({
        ...validProfile,
        phone: "0712345678",
        workingDays: [1, 1],
        timezone: "Not/A_Timezone",
      }).success,
    ).toBe(false);
  });
});
