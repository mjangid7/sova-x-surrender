import type { ChatMessage, MemberContext, MemoryRow, Stage } from "@surrender/ai";
import { expectationAreas, type Locale } from "@surrender/shared";
import type { Envelope } from "../crypto";
import type { TransactionSql } from "../db";

export interface ProfileRow {
  id: string;
  display_name: string;
  language: Locale;
  stage: Stage;
  timezone: string;
  under_review: boolean;
  /** "woman", "man" or null: chooses which helplines a safety response names. */
  gender: "woman" | "man" | null;
}

const STANCE_WORDS: Record<string, string> = {
  i_lead: "wants to lead",
  partner_leads: "wants their partner to lead",
  shared: "wants to share",
};

/** A one-line summary of the expectations profile, for the member block. */
export function expectationsSummary(
  rows: { area: string; stance: string; non_negotiable: boolean; note: string | null }[],
): string | null {
  if (!rows.length) return null;
  const order = new Map<string, number>(expectationAreas.map((a, i) => [a, i]));
  return [...rows]
    .sort((a, b) => (order.get(a.area) ?? 0) - (order.get(b.area) ?? 0))
    .map((r) => {
      const area = r.area.replace(/_/g, " ");
      const stance =
        r.stance === "described" ? `"${r.note ?? ""}"` : (STANCE_WORDS[r.stance] ?? r.stance);
      return `${area}: ${stance}${r.non_negotiable ? " (non-negotiable)" : ""}`;
    })
    .join("; ");
}

/** Reads the acting member's profile. Null when they have not finished onboarding. */
export async function loadProfile(
  tx: TransactionSql,
  memberId: string,
): Promise<ProfileRow | null> {
  const [row] = await tx<ProfileRow[]>`
    select id, display_name, language, stage, timezone, under_review, gender
      from core.profiles where id = ${memberId}`;
  return row ?? null;
}

/** Everything the coach is told about the member: first name only, never a phone number. */
export async function loadMemberContext(
  tx: TransactionSql,
  envelope: Envelope,
  profile: ProfileRow,
): Promise<MemberContext> {
  const expectations = await tx<
    { area: string; stance: string; non_negotiable: boolean; note: string | null }[]
  >`
    select area, stance, non_negotiable, note from core.expectation_answers where member_id = ${profile.id}`;
  const memory = await tx<MemoryRow[]>`
    select kind, content from private.coach_memory
     where member_id = ${profile.id} and status = 'active' order by created_at`;
  const checkins = await tx<{ day: string; mood: number; body: string | null }[]>`
    select to_char(day, 'YYYY-MM-DD') as day, mood, body from private.checkins
     where member_id = ${profile.id} order by day desc limit 3`;
  return {
    firstName: profile.display_name.split(/\s+/)[0] ?? profile.display_name,
    stage: profile.stage,
    locale: profile.language,
    gender: profile.gender ?? null,
    expectations: expectationsSummary(expectations),
    memory: memory.map((m) => ({ kind: m.kind, content: m.content })),
    recentCheckins: await Promise.all(
      checkins.map(async (c) => ({
        day: c.day,
        mood: c.mood,
        note: c.body ? await envelope.decrypt(c.body) : null,
      })),
    ),
  };
}

export interface ThreadRow {
  id: string;
  summary: string | null;
  stopped: boolean;
}

/** A thread's messages, oldest first, decrypted. */
export async function loadMessages(
  tx: TransactionSql,
  envelope: Envelope,
  threadId: string,
  options: { after?: Date | null; limit?: number } = {},
): Promise<(ChatMessage & { id: string; createdAt: Date })[]> {
  const rows = await tx<{ id: string; role: "member" | "coach"; body: string; created_at: Date }[]>`
    select id, role, body, created_at from (
      select id, role, body, created_at from private.coach_messages
       where thread_id = ${threadId}
         and created_at > ${options.after ?? new Date(0)}
       order by created_at desc
       limit ${options.limit ?? 10000}
    ) recent order by created_at`;
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      role: r.role === "member" ? ("user" as const) : ("assistant" as const),
      content: await envelope.decrypt(r.body),
      createdAt: r.created_at,
    })),
  );
}
