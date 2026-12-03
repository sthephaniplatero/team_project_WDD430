import { z } from "zod";
import { CATEGORIES } from "../constants";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const professionalProfileSchema = z
  .object({
    headline: z.string().trim().max(80, "Headline must be 80 characters or fewer."),
    bio: z.string().trim().max(1000, "Bio must be 1,000 characters or fewer."),
    category: z.enum(CATEGORIES),
    phone: z
      .string()
      .trim()
      .max(16, "Phone number must be 16 characters or fewer.")
      .refine((value) => value === "" || /^\+[1-9]\d{6,14}$/.test(value), {
        message: "Enter a phone number in international format, such as +254712345678.",
      }),
    location: z.string().trim().max(120, "Location must be 120 characters or fewer."),
    workingDays: z
      .array(z.number().int().min(0).max(6))
      .refine((days) => new Set(days).size === days.length, "Choose each working day only once."),
    workingHoursStart: z.string().regex(TIME_PATTERN, "Choose a valid start time."),
    workingHoursEnd: z.string().regex(TIME_PATTERN, "Choose a valid end time."),
    timezone: z
      .string()
      .trim()
      .min(1, "Choose a time zone.")
      .max(64, "Time zone must be 64 characters or fewer.")
      .refine(isTimeZone, "Enter a valid IANA time zone, such as Africa/Nairobi."),
  })
  .superRefine((profile, context) => {
    if (
      TIME_PATTERN.test(profile.workingHoursStart) &&
      TIME_PATTERN.test(profile.workingHoursEnd) &&
      profile.workingHoursEnd <= profile.workingHoursStart
    ) {
      context.addIssue({
        code: "custom",
        path: ["workingHoursEnd"],
        message: "End time must be after start time.",
      });
    }
  });

export type ProfessionalProfileInput = z.infer<typeof professionalProfileSchema>;
