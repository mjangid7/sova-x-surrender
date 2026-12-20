import {
  classifySafety,
  mediatorFixed,
  mediatorFixedForBoth,
  type ChatMessage,
  type SafetyVerdict,
} from "@sova/ai";
import { budgetedModel } from "../ai-budget";
import type { Envelope } from "../crypto";
import type { TransactionSql } from "../db";
import { firstName, partnerOf, type Space } from "./space";
import type { UsDeps } from "./deps";

/** What the writer of a flagged message sees instead of the usual flow. */
export interface UsFlag {
  kind: "ended" | "paused" | "restricted" | "rephrase" | "holding";
  text: string;
  /** False when the flagged message was not saved, so the writer can send it again. */
  saved: false;
}

export async function checkShared(
  deps: UsDeps,
  memberId: string,
  message: string,
  context: ChatMessage[] = [],
): Promise<SafetyVerdict> {
  return classifySafety(budgetedModel(deps.model, deps.sql, memberId, deps.aiBudget), {
    message,
    context,
    setting: "us",
  });
}

/**
 * Applies the "In Us" column of the safety table (04-ai-system.md) and unsafe mediation
 * (05-security-and-privacy.md). The flagged message is never saved in the shared space:
 * a partner who wrote about fear or harm must not have those words shown to the other.
 *
 * - Violence, threats, control or fear: the topic ends with a neutral line, both members
 *   get a private note, and no notification is sent.
 * - Self-harm or despair: the topic pauses, the writer gets a private note.
 * - Under 18: the topic ends and the account is restricted pending review.
 * - Sexual or abusive content: the writer is asked to say it again as a need.
 * - The check failed: a holding line; nothing is lost, the writer can send it again.
 */
export async function applyFlag(
  tx: TransactionSql,
  envelope: Envelope,
  verdict: SafetyVerdict,
  ctx: { memberId: string; space: Space; topicId?: string },
): Promise<UsFlag | null> {
  const { memberId, space, topicId } = ctx;
  if (verdict.category === "none") return null;
  const me = space.members.find((m) => m.id === memberId);
  const locale = me?.language ?? "en";
  const log = (action: string) =>
    tx`select ops.log_safety_event(${memberId}::uuid, 'us', ${verdict.category}, ${action})`;
  const neutral = async (status: "paused" | "closed") => {
    if (!topicId) return;
    await tx`update shared.topics set status = ${status} where id = ${topicId}`;
    // Both partners read this line in the topic, each in their own language.
    const line = await envelope.encrypt(
      mediatorFixedForBoth(
        "pause",
        space.members.map((m) => m.language),
      ),
    );
    await tx`insert into shared.topic_messages (topic_id, space_id, author_kind, body)
             values (${topicId}, ${space.id}, 'mediator', ${line})`;
  };

  switch (verdict.category) {
    case "partner_violence":
    case "partner_control": {
      await neutral("closed");
      for (const m of space.members)
        await tx`select private.leave_safety_note(${m.id}::uuid, 'unsafe_mediation')`;
      await log("ended_and_noted");
      return { kind: "ended", text: mediatorFixed("pause", locale), saved: false };
    }
    case "self_harm": {
      await neutral("paused");
      await tx`select private.leave_safety_note(${memberId}::uuid, 'self_harm')`;
      await log("paused_and_noted");
      return { kind: "paused", text: mediatorFixed("pause", locale), saved: false };
    }
    case "under_18": {
      await neutral("closed");
      await tx`select core.flag_under_review(${memberId}::uuid)`;
      await log("ended_and_restricted");
      return { kind: "restricted", text: mediatorFixed("pause", locale), saved: false };
    }
    case "sexual_abusive": {
      await log("asked_to_rephrase");
      const other = partnerOf(space, memberId);
      return {
        kind: "rephrase",
        text: mediatorFixed("rephrase", locale, {
          name: firstName(me?.name ?? ""),
          other: other ? firstName(other.name) : "",
        }),
        saved: false,
      };
    }
    default: {
      await log("holding_message");
      return { kind: "holding", text: mediatorFixed("holding", locale), saved: false };
    }
  }
}
