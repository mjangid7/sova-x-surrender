import { z } from "zod";
import { MINIMUM_AGE } from "./profile";

export const genders = ["woman", "man", "other", "prefer_not_to_say"] as const;
export const waitlistStatuses = ["waiting", "invited", "joined", "removed"] as const;

/** What the website's waitlist form submits. The row is written by a server function. */
export const waitlistSignup = z.object({
  contact: z.union([
    z.email(),
    z.string().regex(/^\+91[6-9]\d{9}$/, "Use an Indian mobile number, like +919876543210"),
  ]),
  age: z.number().int().min(MINIMUM_AGE).max(100),
  city: z.string().trim().min(1).max(80),
  gender: z.enum(genders),
  headline_variant: z.string().min(1).max(20),
  invited_by: z.uuid().nullable(),
});
export type WaitlistSignup = z.infer<typeof waitlistSignup>;
