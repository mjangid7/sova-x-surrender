import { asMember } from "../db";
import { json } from "../http";
import type { MeDeps } from "./deps";
import { loadConsentLedger } from "./consent";

/**
 * GET /me/export: everything we hold about the member, decrypted, as one JSON document
 * (05-security-and-privacy.md, "Access, correction and erasure"). Requires a fresh login.
 */
export async function exportData(deps: MeDeps, memberId: string): Promise<Response> {
  const dec = (v: string | null) => (v ? deps.envelope.decrypt(v) : null);
  const data = await asMember(deps.sql, memberId, async (tx) => {
    const [profile] = await tx`
      select display_name, date_of_birth, relationship_status, language, reminder_time, timezone, stage,
             gender, situation, has_kids, created_at
        from core.profiles where id = ${memberId}`;
    const expectations = await tx`
      select area, stance, non_negotiable, note, updated_at from core.expectation_answers order by area`;
    const memory =
      await tx`select kind, content, status, created_at from private.coach_memory order by created_at`;
    const threads = await tx<{ id: string; started_at: Date; summary: string | null }[]>`
      select id, started_at, summary from private.coach_threads order by started_at`;
    const messages = await tx<
      { thread_id: string; role: string; body: string; created_at: Date }[]
    >`
      select thread_id, role, body, created_at from private.coach_messages order by created_at`;
    const checkins = await tx<
      { day: string; mood: number; body: string | null; coach_reply: string | null }[]
    >`
      select to_char(day, 'YYYY-MM-DD') as day, mood, body, coach_reply from private.checkins order by day`;
    const lessons = await tx<
      {
        title: string;
        answer: string | null;
        reflection: string | null;
        completed_at: Date | null;
      }[]
    >`
      select l.title, p.answer, p.reflection, p.completed_at
        from private.lesson_progress p join core.lessons l on l.id = p.lesson_id order by l.position`;
    const [state] = await tx<{ body: string; updated_at: Date }[]>`
      select body, updated_at from private.app_state`;
    const reflections = await tx<{ period: string; body: string }[]>`
      select to_char(period, 'YYYY-MM-DD') as period, body from private.reflections order by period`;
    const consent = await loadConsentLedger(tx, null);
    const entitlements = await tx`
      select plan, status, expires_at, created_at, updated_at
        from core.my_entitlement_history()`;
    return {
      exportedAt: new Date().toISOString(),
      consent,
      entitlements,
      profile: profile ?? null,
      expectations,
      coachMemory: memory,
      coachConversations: await Promise.all(
        threads.map(async (t) => ({
          startedAt: t.started_at,
          summary: t.summary,
          messages: await Promise.all(
            messages
              .filter((m) => m.thread_id === t.id)
              .map(async (m) => ({ role: m.role, text: await dec(m.body), at: m.created_at })),
          ),
        })),
      ),
      checkins: await Promise.all(
        checkins.map(async (c) => ({
          day: c.day,
          mood: c.mood,
          note: await dec(c.body),
          coachReply: await dec(c.coach_reply),
        })),
      ),
      lessons: await Promise.all(
        lessons.map(async (l) => ({
          title: l.title,
          answer: await dec(l.answer),
          reflection: await dec(l.reflection),
          completedAt: l.completed_at,
        })),
      ),
      reflections: await Promise.all(
        reflections.map(async (r) => ({ period: r.period, text: await dec(r.body) })),
      ),
      appState: state
        ? {
            updatedAt: state.updated_at,
            data: JSON.parse((await dec(state.body)) ?? "null") as unknown,
          }
        : null,
    };
  });
  deps.log("export", { member: memberId });
  return json(data);
}
