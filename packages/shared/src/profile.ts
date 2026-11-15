import { z } from "zod";
import { day, uuid } from "./ids";

export const relationshipStatuses = [
  "single",
  "dating",
  "engaged",
  "married",
  "separated",
  "divorced",
] as const;
export const relationshipStatus = z.enum(relationshipStatuses);
export type RelationshipStatus = z.infer<typeof relationshipStatus>;

export const languages = ["en", "hi"] as const;
export const language = z.enum(languages);
export type Language = z.infer<typeof language>;

/** Members must be adults. Matches the check constraint on `core.profiles`. */
export const MINIMUM_AGE = 18;

/** Age in whole years on `today`, from a YYYY-MM-DD date of birth. */
export function ageOn(dateOfBirth: string, today: Date): number {
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < dob.getUTCMonth() ||
    (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

const reminderTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM, 24-hour");

/** A row of `core.profiles`. The id is the login user's id. */
export const profile = z.object({
  id: uuid,
  display_name: z.string().trim().min(1).max(40),
  date_of_birth: day,
  relationship_status: relationshipStatus,
  language: language,
  reminder_time: reminderTime.nullable(),
  timezone: z.string().min(1),
});
export type Profile = z.infer<typeof profile>;

/** What a member submits when creating or editing their profile. */
export const profileInput = profile.omit({ id: true }).superRefine((value, ctx) => {
  if (ageOn(value.date_of_birth, new Date()) < MINIMUM_AGE) {
    ctx.addIssue({
      code: "custom",
      path: ["date_of_birth"],
      message: `Members must be at least ${MINIMUM_AGE}`,
    });
  }
});
export type ProfileInput = z.infer<typeof profileInput>;
