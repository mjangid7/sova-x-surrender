import { z } from "zod";
import { asMember, type TransactionSql } from "../db";
import { errors, json } from "../http";
import type { MeDeps } from "./deps";

/** Largest state document accepted, in bytes of JSON. A heavy member today is ~40 KB. */
export const MAX_STATE_BYTES = 256 * 1024;

export const situations = [
  "single",
  "looking",
  "matchmaking",
  "dating",
  "relationship",
  "complicated",
  "engaged",
  "married",
  "separated",
  "divorced",
  "widowed",
] as const;
export type Situation = (typeof situations)[number];

const stateInput = z.object({
  /** The version this save started from; 0 for a member's first save. */
  baseVersion: z.number().int().min(0),
  data: z.record(z.string(), z.unknown()),
});

/** The personalisation fields inside the document that the server copies to the profile. */
export function personalFrom(data: Record<string, unknown>): {
  gender: "man" | "woman" | null;
  situation: Situation | null;
  kids: boolean;
} {
  const gender = data.gender === "man" || data.gender === "woman" ? data.gender : null;
  const life = (data.lifeStage ?? null) as { situation?: unknown; kids?: unknown } | null;
  const situation =
    life && situations.includes(life.situation as Situation) ? (life.situation as Situation) : null;
  return { gender, situation, kids: life?.kids === true };
}

async function readState(deps: MeDeps, tx: TransactionSql) {
  const [row] = await tx<{ body: string; version: number; updated_at: Date }[]>`
    select body, version, updated_at from private.app_state`;
  if (!row) return null;
  return {
    version: row.version,
    updatedAt: row.updated_at,
    data: JSON.parse(await deps.envelope.decrypt(row.body)) as Record<string, unknown>,
  };
}

/** GET /me/state: the member's state document, or version 0 and no data before the first save. */
export async function getState(deps: MeDeps, memberId: string): Promise<Response> {
  const state = await asMember(deps.sql, memberId, (tx) => readState(deps, tx));
  return json(state ?? { version: 0, updatedAt: null, data: null });
}

/**
 * PUT /me/state: replaces the document if `baseVersion` is still the latest. Otherwise
 * 409 with the newer copy, which the app merges and saves again. Encrypted like every
 * other private text, and the personalisation fields are copied to the profile.
 */
export async function putState(deps: MeDeps, memberId: string, body: unknown): Promise<Response> {
  const parsed = stateInput.safeParse(body);
  if (!parsed.success) return errors.invalid();
  const { baseVersion, data } = parsed.data;
  const text = JSON.stringify(data);
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_STATE_BYTES) return json({ error: "too_large", max: MAX_STATE_BYTES }, 413);
  const sealed = await deps.envelope.encrypt(text);
  const personal = personalFrom(data);

  const result = await asMember(deps.sql, memberId, async (tx) => {
    const saved =
      baseVersion === 0
        ? await tx<{ version: number; updated_at: Date }[]>`
            insert into private.app_state (member_id, body, bytes) values (${memberId}, ${sealed}, ${bytes})
            on conflict (member_id) do nothing
            returning version, updated_at`
        : await tx<{ version: number; updated_at: Date }[]>`
            update private.app_state
               set body = ${sealed}, bytes = ${bytes}, version = version + 1, updated_at = now()
             where member_id = ${memberId} and version = ${baseVersion}
            returning version, updated_at`;
    if (!saved[0]) return { conflict: await readState(deps, tx) } as const;
    await tx`select core.set_personal(${memberId}::uuid, ${personal.gender}, ${personal.situation}, ${personal.kids})`;
    return { saved: saved[0] } as const;
  });

  if ("conflict" in result) return json({ error: "conflict", current: result.conflict }, 409);
  return json({ version: result.saved.version, updatedAt: result.saved.updated_at });
}
