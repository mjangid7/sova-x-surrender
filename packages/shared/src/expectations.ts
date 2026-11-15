import { z } from "zod";
import { uuid } from "./ids";

/** The seven areas of the expectations profile. Must match `core.expectation_area`. */
export const expectationAreas = [
  "money",
  "career",
  "children",
  "household",
  "in_laws",
  "big_decisions",
  "emotional_needs",
] as const;
export const expectationArea = z.enum(expectationAreas);
export type ExpectationArea = z.infer<typeof expectationArea>;

/**
 * Who leads in an area. Emotional needs are described in words instead,
 * so that area always uses `described` and carries its answer in `note`.
 * Must match `core.expectation_stance`.
 */
export const expectationStances = ["i_lead", "partner_leads", "shared", "described"] as const;
export const expectationStance = z.enum(expectationStances);
export type ExpectationStance = z.infer<typeof expectationStance>;

/** One row per member per area in `core.expectation_answers`. */
export const expectationAnswer = z
  .object({
    member_id: uuid,
    area: expectationArea,
    stance: expectationStance,
    non_negotiable: z.boolean(),
    note: z.string().trim().max(1000).nullable(),
  })
  .superRefine((value, ctx) => {
    const describedArea = value.area === "emotional_needs";
    if (describedArea && (value.stance !== "described" || !value.note)) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: "Emotional needs are described in words",
      });
    }
    if (!describedArea && value.stance === "described") {
      ctx.addIssue({
        code: "custom",
        path: ["stance"],
        message: "Choose who leads in this area",
      });
    }
  });
export type ExpectationAnswer = z.infer<typeof expectationAnswer>;
