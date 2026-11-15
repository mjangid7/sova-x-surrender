import { z } from "zod";
import { uuid } from "./ids";

export const platforms = ["android", "ios"] as const;
export const platform = z.enum(platforms);

/** A row of `core.push_tokens`. A member can have several devices. */
export const pushToken = z.object({
  member_id: uuid,
  token: z.string().min(1),
  platform,
});
export type PushToken = z.infer<typeof pushToken>;
