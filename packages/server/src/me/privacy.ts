import { asMember } from "../db";
import { errors, json } from "../http";
import type { MeDeps } from "./deps";

/** GET /me/memory: everything the coach remembers, so the member can see it in settings. */
export async function listMemory(deps: MeDeps, memberId: string): Promise<Response> {
  const memory = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    select id, kind, content, status, created_at as "createdAt"
      from private.coach_memory order by created_at desc`,
  );
  return json({ memory });
}

/** DELETE /me/memory/:id: removed at once, and never learned again from the same messages. */
export async function deleteMemory(deps: MeDeps, memberId: string, id: string): Promise<Response> {
  const rows = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    delete from private.coach_memory where id = ${id} returning id`,
  );
  return rows.length ? json({ deleted: true }) : errors.notFound();
}

/**
 * GET /me/safety-notes: private notes, for example after an unsafe shared conversation.
 * Shown when the member opens Me, never by push notification.
 */
export async function listSafetyNotes(deps: MeDeps, memberId: string): Promise<Response> {
  const notes = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    select id, category, created_at as "createdAt" from private.safety_notes
     where seen_at is null order by created_at`,
  );
  return json({ notes });
}

export async function markSafetyNoteSeen(
  deps: MeDeps,
  memberId: string,
  id: string,
): Promise<Response> {
  const rows = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    update private.safety_notes set seen_at = now() where id = ${id} returning id`,
  );
  return rows.length ? json({ seen: true }) : errors.notFound();
}
