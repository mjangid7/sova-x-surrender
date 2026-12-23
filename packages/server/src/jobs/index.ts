import {
  reflectionRequest,
  summariseConversation,
  updateMemory,
  RECENT_MESSAGES,
  type BatchRunner,
  type LanguageModel,
  type Stage,
} from "@sova/ai";
import { messages as translations } from "@sova/shared";
import type { Envelope } from "../crypto";
import { asMember, type Sql } from "../db";
import { featureEnabled } from "../entitlements";
import { corsHeaders, errors, json, routePath } from "../http";
import type { Logger } from "../log";
import { loadMessages, loadProfile } from "../me/context";
import type { PushMessage, SendPush } from "../push";

export { expoPush, type PushMessage, type SendPush } from "../push";

export interface JobDeps {
  /** Connected as coach_service, like the me function. */
  sql: Sql;
  model: LanguageModel;
  batch: BatchRunner;
  envelope: Envelope;
  sendPush: SendPush;
  log: Logger;
  /** Match suggestions run only once Match is turned on. */
  matchEnabled?: boolean;
  /** Shared secret that the scheduler sends in the x-job-secret header. */
  secret: string;
  now?: () => Date;
}

const QUIET = "10 minutes";

/**
 * Memory job, every ten minutes: for each conversation quiet for ten minutes, learn new
 * goals, commitments and facts from the messages it has not read yet, and fold messages
 * that left the recent window into the running summary.
 */
export async function runMemory(deps: JobDeps): Promise<{ threads: number; added: number }> {
  const due = await deps.sql<{ thread_id: string; member_id: string }[]>`
    select thread_id, member_id from private.threads_due_for_memory(${QUIET}::interval)`;
  let added = 0;
  for (const { thread_id: threadId, member_id: memberId } of due) {
    try {
      added += await asMember(deps.sql, memberId, async (tx) => {
        const [thread] = await tx<
          {
            memory_processed_at: Date | null;
            summarised_through: Date | null;
            summary: string | null;
          }[]
        >`
          select memory_processed_at, summarised_through, summary from private.coach_threads where id = ${threadId}`;
        if (!thread) return 0;
        const all = await loadMessages(tx, deps.envelope, threadId);
        const unread = all.filter(
          (m) => !thread.memory_processed_at || m.createdAt > thread.memory_processed_at,
        );
        const last = all.at(-1)?.createdAt ?? new Date();
        const existing = await tx<{ kind: "goal" | "commitment" | "fact"; content: string }[]>`
          select kind, content from private.coach_memory where status = 'active'`;

        let count = 0;
        const update = unread.length
          ? await updateMemory(deps.model, {
              conversation: unread.map(({ role, content }) => ({ role, content })),
              existing,
              forgotten: [],
            })
          : null;
        if (update) {
          for (const item of update.add) {
            await tx`insert into private.coach_memory (member_id, kind, content, source_thread)
                     values (${memberId}, ${item.kind}, ${item.content}, ${threadId})`;
            count += 1;
          }
          if (update.kept.length)
            await tx`update private.coach_memory set status = 'kept'
                      where kind = 'commitment' and status = 'active' and content = any(${update.kept})`;
          if (update.stage)
            await tx`select core.set_stage(${memberId}::uuid, ${update.stage as Stage})`;
        }

        // Messages older than the recent window, not yet in the summary.
        const older = all
          .slice(0, Math.max(0, all.length - RECENT_MESSAGES))
          .filter((m) => !thread.summarised_through || m.createdAt > thread.summarised_through);
        const summary = older.length
          ? await summariseConversation(deps.model, {
              previous: thread.summary,
              older: older.map(({ role, content }) => ({ role, content })),
            })
          : thread.summary;

        await tx`update private.coach_threads
                    set memory_processed_at = ${last},
                        summary = ${summary},
                        summarised_through = ${older.at(-1)?.createdAt ?? thread.summarised_through}
                  where id = ${threadId}`;
        return count;
      });
    } catch (error) {
      deps.log(
        "memory_failed",
        {
          thread: threadId,
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
    }
  }
  return { threads: due.length, added };
}

type Due = { member_id: string; language: "en" | "hi"; token: string };

const OPENS = { checkin: "/checkin", review: "/us", weekly: "/us/weekly" } as const;

function pushes(due: Due[], title: "checkin" | "review" | "weekly"): PushMessage[] {
  return due.map((d) => {
    const n = translations[d.language].notifications;
    return {
      to: d.token,
      title: n[`${title}Title`],
      body: n[`${title}Body`],
      data: { url: OPENS[title] },
    };
  });
}

/**
 * Reminder job, every fifteen minutes (02-architecture.md, "How reminders flow"): members
 * whose reminder time falls in this window and who have not checked in today; agreement
 * reviews on their due date; and weekly check-ins at the time the couple chose.
 * Notifications never carry message content.
 */
export async function runReminders(
  deps: JobDeps,
): Promise<{ sent: number; reviews: number; weekly: number }> {
  const now = (deps.now ?? (() => new Date()))();
  const checkins = pushes(
    await deps.sql<
      Due[]
    >`select member_id, language, token from core.due_checkin_reminders(${now}, 15)`,
    "checkin",
  );
  // The Us reminders deep-link into Us, so they stay off until Us launches
  // (us_enabled), like runMatchWeekly. The gate sits before the queries:
  // due_agreement_reviews marks agreements reminded as it selects them, and a
  // gated run must not consume that.
  const usEnabled = await featureEnabled(deps.sql, "us_enabled");
  const reviews = usEnabled
    ? pushes(
        await deps.sql<
          Due[]
        >`select member_id, language, token from core.due_agreement_reviews(${now})`,
        "review",
      )
    : [];
  const weekly = usEnabled
    ? pushes(
        await deps.sql<
          Due[]
        >`select member_id, language, token from core.due_weekly_checkins(${now}, 15)`,
        "weekly",
      )
    : [];
  const all = [...checkins, ...reviews, ...weekly];
  if (all.length) await deps.sendPush(all);
  return { sent: checkins.length, reviews: reviews.length, weekly: weekly.length };
}

/**
 * Match job, weekly (Monday morning India time): opens cities that reached their threshold,
 * makes this week's few suggestions per member, and tells those members, in generic words.
 */
export async function runMatchWeekly(deps: JobDeps): Promise<{ made: number; told: number }> {
  // Both switches, as in the match function: env kill-switch and DB flag.
  if (!deps.matchEnabled || !(await featureEnabled(deps.sql, "match_enabled")))
    return { made: 0, told: 0 };
  const since = (deps.now ?? (() => new Date()))();
  const [row] = await deps.sql<{ made: number }[]>`select match.make_weekly_suggestions(3) as made`;
  const due = await deps.sql<Due[]>`
    select member_id, language, token from match.members_with_new_suggestions(${since})`;
  const messages = due.map((d) => {
    const n = translations[d.language].notifications;
    return { to: d.token, title: n.matchesTitle, body: n.matchesBody };
  });
  if (messages.length) await deps.sendPush(messages);
  return { made: row?.made ?? 0, told: messages.length };
}

/** The first day of the month before `now`, e.g. 2026-10-01 on any day of November. */
export function previousMonth(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 10);
}

interface ReflectionState {
  period: string;
  batchId?: string;
  done?: boolean;
}

/**
 * Reflection job, daily: early each month, submit one batch with a reflection request per
 * member who checked in last month; on later runs, collect the results and save them.
 */
export async function runReflections(deps: JobDeps): Promise<{ submitted: number; saved: number }> {
  const now = (deps.now ?? (() => new Date()))();
  const period = previousMonth(now);
  const [row] = await deps.sql<
    { state: ReflectionState | null }[]
  >`select ops.get_job_state('reflections') as state`;
  const state = row?.state ?? null;

  if (state?.batchId) {
    const results = await deps.batch.collect(state.batchId);
    if (!results) return { submitted: 0, saved: 0 };
    let saved = 0;
    for (const [memberId, text] of results) {
      if (!text) continue;
      const body = await deps.envelope.encrypt(text);
      await asMember(
        deps.sql,
        memberId,
        (tx) => tx`
        insert into private.reflections (member_id, period, body) values (${memberId}, ${state.period}, ${body})
        on conflict (member_id, period) do nothing`,
      );
      saved += 1;
    }
    await deps.sql`select ops.set_job_state('reflections', ${deps.sql.json({ period: state.period, done: true })})`;
    deps.log("reflections_saved", { saved });
    return { submitted: 0, saved };
  }
  if (state?.period === period && state.done) return { submitted: 0, saved: 0 };

  const due = await deps.sql<
    { member_id: string }[]
  >`select member_id from private.members_due_reflection(${period})`;
  const month = period.slice(0, 7);
  const requests = [];
  for (const { member_id: memberId } of due) {
    const input = await asMember(deps.sql, memberId, async (tx) => {
      const profile = await loadProfile(tx, memberId);
      if (!profile) return null;
      const moods = await tx<{ day: string; mood: number }[]>`
        select to_char(day, 'YYYY-MM-DD') as day, mood from private.checkins
         where day >= ${period}::date and day < (${period}::date + interval '1 month') order by day`;
      const memory = await tx<
        { kind: "goal" | "commitment" | "fact"; content: string; status: "active" | "kept" }[]
      >`
        select kind, content, status from private.coach_memory order by created_at`;
      return {
        member: {
          firstName: profile.display_name.split(/\s+/)[0] ?? "",
          stage: profile.stage,
          locale: profile.language,
        },
        month,
        moods,
        memory,
      };
    });
    if (input) requests.push({ id: memberId, request: reflectionRequest(input) });
  }
  if (!requests.length) {
    await deps.sql`select ops.set_job_state('reflections', ${deps.sql.json({ period, done: true })})`;
    return { submitted: 0, saved: 0 };
  }
  const batchId = await deps.batch.submit(requests);
  await deps.sql`select ops.set_job_state('reflections', ${deps.sql.json({ period, batchId })})`;
  deps.log("reflections_submitted", { members: requests.length });
  return { submitted: requests.length, saved: 0 };
}

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The `jobs` server function, called by the database scheduler with a shared secret. */
export function createJobsHandler(deps: JobDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (!deps.secret || !sameSecret(request.headers.get("x-job-secret") ?? "", deps.secret))
      return errors.unauthorised();
    const path = routePath(new URL(request.url), "jobs");
    try {
      if (request.method === "POST" && path === "/memory") return json(await runMemory(deps));
      if (request.method === "POST" && path === "/reminders") return json(await runReminders(deps));
      if (request.method === "POST" && path === "/match-weekly")
        return json(await runMatchWeekly(deps));
      if (request.method === "POST" && path === "/reflections")
        return json(await runReflections(deps));
      return errors.notFound();
    } catch (error) {
      deps.log(
        "job_failed",
        { path, error: error instanceof Error ? error.name : "unknown" },
        error,
      );
      return json({ error: "server_error" }, 500);
    }
  };
}
