import {
  BudgetExceeded,
  coachModelFor,
  coachReply,
  detectCrisis,
  fixedResponse,
  type CoachOutcome,
} from "@sova/ai";
import { budgetedModel } from "../ai-budget";
import { z } from "zod";
import { asMember, type TransactionSql } from "../db";
import { errors, eventStream, json } from "../http";
import { limitReached } from "@sova/shared";
import { hasEntitlement } from "../entitlements";
import { loadMemberContext, loadMessages, loadProfile, type ThreadRow } from "./context";
import type { MeDeps } from "./deps";
import { RECENT_MESSAGES } from "@sova/ai";

export const coachMessageInput = z.object({
  message: z.string().trim().min(1).max(4000),
  /** Continue this conversation. Without it, a new one starts. */
  threadId: z.uuid().optional(),
});

/**
 * Whether the member is on a paid coach plan — SOVA Plus, or the couple plan
 * (their own purchase or their partner's) — which sets their limit and model.
 * Reads core.entitlements, the source of truth (issue #9).
 */
export async function hasPaidPlan(tx: TransactionSql, memberId: string): Promise<boolean> {
  return (
    (await hasEntitlement(tx, memberId, "couple")) || (await hasEntitlement(tx, memberId, "plus"))
  );
}

/** Records a flagged message by category and action, never its text. */
export async function recordSafety(
  tx: TransactionSql,
  memberId: string,
  outcome: CoachOutcome,
): Promise<void> {
  if (outcome.kind !== "fixed" || outcome.reason === "refusal") return;
  const category = outcome.safety.category;
  const action =
    category === "under_18"
      ? "ended_and_restricted"
      : outcome.stopCoaching
        ? "stopped_coaching"
        : category === "error"
          ? "holding_message"
          : "declined";
  await tx`select ops.log_safety_event(${memberId}::uuid, 'me', ${category}, ${action})`;
  if (category === "under_18") await tx`select core.flag_under_review(${memberId}::uuid)`;
}

/**
 * POST /me/coach: streams a coach reply as server-sent events (02-architecture.md, "How a
 * coach message flows"). Events: `thread` {threadId}, `delta` {text}, then `done`
 * {kind, stopped, remaining}, or `error` {error}.
 */
export async function postCoachMessage(
  deps: MeDeps,
  memberId: string,
  body: unknown,
): Promise<Response> {
  const parsed = coachMessageInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { message, threadId } = parsed.data;
  const { sql, envelope, model, log } = deps;

  const prepared = await asMember(sql, memberId, async (tx) => {
    const profile = await loadProfile(tx, memberId);
    if (!profile) return { ok: false, error: errors.conflict("no_profile") } as const;
    let thread: ThreadRow | undefined;
    if (threadId) {
      [thread] = await tx<ThreadRow[]>`
        select id, summary, stopped from private.coach_threads where id = ${threadId}`;
      if (!thread) return { ok: false, error: errors.notFound() } as const;
      if (thread.stopped) return { ok: false, error: errors.conflict("thread_stopped") } as const;
    }
    const used =
      (await tx<{ n: number }[]>`select ops.coach_messages_today(${memberId}::uuid) as n`)[0]?.n ??
      0;
    const plan = await hasPaidPlan(tx, memberId);
    const limit = plan ? (deps.planDailyLimit ?? deps.dailyLimit) : deps.dailyLimit;
    const member = await loadMemberContext(tx, envelope, profile);
    const history = thread
      ? (await loadMessages(tx, envelope, thread.id, { limit: RECENT_MESSAGES })).map(
          ({ role, content }) => ({
            role,
            content,
          }),
        )
      : [];
    return { ok: true, profile, thread, used, limit, plan, member, history } as const;
  });
  if (!prepared.ok) return prepared.error;
  const { profile, used, limit, plan, member, history } = prepared;
  const locale = profile.language;

  // Restricted pending review, or over today's limit: a fixed reply, and the
  // model is not called. A crisis message is the exception (FR-CM-3): it is
  // never paywalled, paused or counted, so it always reaches the fixed
  // helpline response below even when the day's limit is spent.
  if ((profile.under_review || used >= limit) && !detectCrisis(message)) {
    const reason = profile.under_review ? "paused" : "daily_limit";
    return json(
      {
        kind: reason,
        text: fixedResponse(reason, locale),
        remaining: 0,
        ...(reason === "daily_limit" ? limitReached("coach_messages", limit, used) : {}),
      },
      profile.under_review ? 403 : 429,
    );
  }

  const stream = eventStream();
  const run = async () => {
    const started = Date.now();
    let outcome: CoachOutcome;
    try {
      outcome = await coachReply(
        budgetedModel(model, sql, memberId, deps.aiBudget),
        {
          member,
          summary: prepared.thread?.summary ?? null,
          history,
          message,
          model: coachModelFor(plan),
        },
        (delta) => stream.send("delta", { text: delta }),
      );
    } catch (error) {
      if (error instanceof BudgetExceeded) {
        // Cap reached: a fixed, kind limit message, never a model improvisation.
        outcome = {
          kind: "fixed",
          text: fixedResponse("daily_limit", locale),
          safety: { category: "none", severity: "none" },
          reason: "daily_limit",
          stopCoaching: false,
        };
      } else {
        log(
          "coach_failed",
          {
            member: memberId,
            error: error instanceof Error ? error.name : "unknown",
          },
          error,
        );
        stream.send("error", { error: "try_again" });
        stream.close();
        return;
      }
    }
    // A fixed reply replaces anything already streamed (a refusal can come part-way), so
    // the screen shows exactly what is saved.
    if (outcome.kind === "fixed") stream.send("replace", { text: outcome.text });

    const saved = await asMember(sql, memberId, async (tx) => {
      const [thread] = prepared.thread
        ? await tx<{ id: string }[]>`
            update private.coach_threads set last_message_at = now(),
                   stopped = stopped or ${outcome.kind === "fixed" && outcome.stopCoaching}
             where id = ${prepared.thread.id} returning id`
        : await tx<{ id: string }[]>`
            insert into private.coach_threads (member_id, stopped)
            values (${memberId}, ${outcome.kind === "fixed" && outcome.stopCoaching}) returning id`;
      const id = thread?.id as string;
      const memberBody = await envelope.encrypt(message);
      const coachBody = await envelope.encrypt(outcome.text);
      await tx`
        insert into private.coach_messages (thread_id, member_id, role, body, created_at) values
          (${id}, ${memberId}, 'member', ${memberBody}, clock_timestamp()),
          (${id}, ${memberId}, 'coach', ${coachBody}, clock_timestamp() + interval '1 millisecond')`;
      const crisis =
        outcome.kind === "fixed" &&
        ["self_harm", "partner_violence", "partner_control"].includes(outcome.reason);
      const count = crisis
        ? used
        : (
            await tx<{ n: number }[]>`select ops.count_coach_message(${memberId}::uuid, 0, 0) as n`
          )[0]?.n;
      await recordSafety(tx, memberId, outcome);
      return { id, count: count ?? used + 1 };
    });

    log("coach_message", {
      member: memberId,
      outcome: outcome.kind === "reply" ? "reply" : outcome.reason,
      ms: Date.now() - started,
    });
    stream.send("thread", { threadId: saved.id });
    stream.send("done", {
      kind: outcome.kind === "reply" ? "reply" : outcome.reason,
      stopped: outcome.kind === "fixed" && outcome.stopCoaching,
      remaining: Math.max(0, limit - saved.count),
    });
    stream.close();
  };
  void run().catch((error: unknown) => {
    log("coach_save_failed", {
      member: memberId,
      error: error instanceof Error ? error.name : "unknown",
    });
    try {
      stream.send("error", { error: "try_again" });
      stream.close();
    } catch {
      // The stream was already closed.
    }
  });
  return stream.response;
}

/** GET /me/coach/threads: the member's conversations, newest first, without content. */
export async function listThreads(deps: MeDeps, memberId: string): Promise<Response> {
  const threads = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    select id, started_at as "startedAt", last_message_at as "lastMessageAt", stopped
      from private.coach_threads order by last_message_at desc limit 100`,
  );
  return json({ threads });
}

/** GET /me/coach/threads/:id: one conversation's messages, decrypted, oldest first. */
export async function getThread(
  deps: MeDeps,
  memberId: string,
  threadId: string,
): Promise<Response> {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const [thread] = await tx<{ id: string; stopped: boolean }[]>`
      select id, stopped from private.coach_threads where id = ${threadId}`;
    if (!thread) return null;
    const messages = await loadMessages(tx, deps.envelope, threadId, { limit: 200 });
    return {
      id: thread.id,
      stopped: thread.stopped,
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role === "user" ? "member" : "coach",
        text: m.content,
        createdAt: m.createdAt,
      })),
    };
  });
  return result ? json(result) : errors.notFound();
}

/** DELETE /me/coach/threads/:id: removed at once (03-data-model.md, "Deleting and leaving"). */
export async function deleteThread(
  deps: MeDeps,
  memberId: string,
  threadId: string,
): Promise<Response> {
  const rows = await asMember(
    deps.sql,
    memberId,
    (tx) => tx`
    delete from private.coach_threads where id = ${threadId} returning id`,
  );
  return rows.length ? json({ deleted: true }) : errors.notFound();
}
