import {
  draftAgreement,
  mediatorFixedForBoth,
  mediatorReply,
  type ChatMessage,
  type MediationInput,
  type MediationStep,
  type SharedLine,
} from "@sova/ai";
import { z } from "zod";
import type { Envelope } from "../crypto";
import { asMember, type TransactionSql } from "../db";
import { errors, eventStream, json } from "../http";
import type { UsDeps } from "./deps";
import { budgetedModel } from "../ai-budget";
import { applyFlag, checkShared } from "./safety";
import {
  comparisonSummary,
  firstName,
  FREE_TOPICS_PER_MONTH,
  hasPlan,
  isRestricted,
  loadSpace,
  notifyPartner,
  usage,
  type Space,
} from "./space";

interface TopicRow {
  id: string;
  space_id: string;
  title: string;
  step: MediationStep;
  status: "open" | "paused" | "agreed" | "closed";
  opened_by: string | null;
  turn_member: string | null;
  suggested_from_area: string | null;
  created_at: Date;
}

interface MessageRow {
  id: string;
  author_kind: "member" | "mediator";
  author_id: string | null;
  text: string;
  created_at: Date;
}

const RECENT = 60;

async function loadTopic(tx: TransactionSql, topicId: string, lock = false) {
  const [topic] = lock
    ? await tx<TopicRow[]>`select * from shared.topics where id = ${topicId} for update`
    : await tx<TopicRow[]>`select * from shared.topics where id = ${topicId}`;
  return topic ?? null;
}

async function loadLines(tx: TransactionSql, envelope: Envelope, topicId: string) {
  const rows = await tx<(Omit<MessageRow, "text"> & { body: string })[]>`
    select * from (
      select id, author_kind, author_id, body, created_at from shared.topic_messages
       where topic_id = ${topicId} order by created_at desc limit ${RECENT}
    ) recent order by created_at`;
  const lines: MessageRow[] = [];
  for (const { body, ...r } of rows) lines.push({ ...r, text: await envelope.decrypt(body) });
  return lines;
}

/** Who speaks next: the opener first in each round, after the mediator. */
function turnLabel(topic: TopicRow, memberId: string): "me" | "partner" | "mediator" | null {
  if (topic.status !== "open" || topic.step === 5) return null;
  if (!topic.turn_member) return "mediator";
  return topic.turn_member === memberId ? "me" : "partner";
}

function view(topic: TopicRow, memberId: string) {
  return {
    id: topic.id,
    title: topic.title,
    step: topic.step,
    status: topic.status,
    turn: turnLabel(topic, memberId),
    openedByMe: topic.opened_by === memberId,
    suggestedFromArea: topic.suggested_from_area,
    createdAt: topic.created_at,
  };
}

/** The topic's opener is "a" to the mediator; the other partner is "b". */
function roles(space: Space, topic: TopicRow) {
  const opener = space.members.find((m) => m.id === topic.opened_by) ?? space.members[0];
  const other = space.members.find((m) => m.id !== opener?.id);
  return { opener, other };
}

export const newTopicInput = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(2000),
  area: z
    .enum([
      "money",
      "career",
      "children",
      "household",
      "in_laws",
      "big_decisions",
      "emotional_needs",
    ])
    .optional(),
});

export const topicMessageInput = z.object({ message: z.string().trim().min(1).max(2000) });

type Stream = ReturnType<typeof eventStream>;

/**
 * The mediator's turn when a round is complete (02-architecture.md, "How a mediated turn
 * flows"). It reads shared content only: the topic's messages, the comparison both chose
 * to share, and the couple's agreements. Streams to whoever completed the round; the
 * partner sees the saved reply through Realtime.
 */
async function mediatorTurn(
  deps: UsDeps,
  memberId: string,
  topicId: string,
  stream: Stream,
): Promise<void> {
  const input = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    const topic = await loadTopic(tx, topicId);
    if (!space || !topic || topic.status !== "open" || topic.turn_member || topic.step === 5)
      return null;
    const { opener, other } = roles(space, topic);
    if (!opener || !other) return null;
    const lines = await loadLines(tx, deps.envelope, topicId);
    const agreements = await tx<{ title: string; body: string }[]>`
      select title, body from shared.agreements
       where space_id = ${space.id} and status in ('active', 'needs_change') order by created_at`;
    const mediation: MediationInput = {
      step: topic.step,
      title: topic.title,
      locale: opener.language,
      partnerLocale: other.language,
      names: { a: firstName(opener.name), b: firstName(other.name) },
      messages: lines.map((l): SharedLine => ({
        author: l.author_kind === "mediator" ? "mediator" : l.author_id === opener.id ? "a" : "b",
        text: l.text,
      })),
      comparison: await comparisonSummary(tx, space),
      agreements: agreements.map((a) => `${a.title}: ${a.body}`),
    };
    return { space, topic, opener, other, mediation };
  });
  if (!input) {
    stream.send("error", { error: "not_ready" });
    return;
  }
  const { space, topic, opener, other, mediation } = input;

  const started = Date.now();
  const model = budgetedModel(deps.model, deps.sql, memberId, deps.aiBudget);
  const { text } = await mediatorReply(model, mediation, (delta) =>
    stream.send("delta", { text: delta }),
  );
  const draft = topic.step === 4 ? await draftAgreement(model, mediation) : null;

  const saved = await asMember(deps.sql, memberId, async (tx) => {
    const current = await loadTopic(tx, topicId, true);
    // Another request already answered this round.
    if (!current || current.status !== "open" || current.turn_member || current.step !== topic.step)
      return null;
    const body = await deps.envelope.encrypt(text);
    await tx`insert into shared.topic_messages (topic_id, space_id, author_kind, body)
             values (${topicId}, ${space.id}, 'mediator', ${body})`;
    let step: MediationStep = topic.step;
    let turn: string | null = opener.id;
    let agreementId: string | null = null;
    if (topic.step === 1) [step, turn] = [2, other.id];
    else if (topic.step === 2) [step, turn] = [3, opener.id];
    else if (topic.step === 3) [step, turn] = [4, opener.id];
    else if (draft) {
      const [row] = await tx<{ id: string }[]>`
        insert into shared.agreements (space_id, topic_id, title, body, review_on)
        values (${space.id}, ${topicId}, ${draft.title}, ${draft.body},
                (now() at time zone 'Asia/Kolkata')::date + ${draft.reviewInDays}::int)
        returning id`;
      agreementId = row?.id ?? null;
      const line = await deps.envelope.encrypt(
        mediatorFixedForBoth("draft", [opener.language, other.language]),
      );
      await tx`insert into shared.topic_messages (topic_id, space_id, author_kind, body, created_at)
               values (${topicId}, ${space.id}, 'mediator', ${line}, clock_timestamp() + interval '1 millisecond')`;
      [step, turn] = [5, null];
    }
    await tx`update shared.topics set step = ${step}, turn_member = ${turn} where id = ${topicId}`;
    return { step, turn, agreementId };
  });
  deps.log("mediator_turn", { step: topic.step, ms: Date.now() - started, saved: !!saved });
  if (!saved) {
    stream.send("error", { error: "already_answered" });
    return;
  }
  if (saved.agreementId) {
    stream.send("delta", {
      text: `\n\n${mediatorFixedForBoth("draft", [opener.language, other.language])}`,
    });
    await notifyPartner(
      deps,
      memberId,
      space.id,
      "agreement",
      `/us/agreement/${saved.agreementId}`,
    );
  } else if (saved.turn && saved.turn !== memberId) {
    await notifyPartner(deps, memberId, space.id, "turn", `/us/topic/${topicId}`);
  }
  stream.send("done", {
    step: saved.step,
    status: "open",
    turn: saved.turn === null ? null : saved.turn === memberId ? "me" : "partner",
    agreementId: saved.agreementId,
  });
}

function run(deps: UsDeps, stream: Stream, work: () => Promise<void>) {
  void work()
    .catch((error: unknown) => {
      deps.log("mediator_failed", { error: error instanceof Error ? error.name : "unknown" });
      try {
        // The round stays waiting for the mediator; POST /topics/:id/continue retries it.
        stream.send("error", { error: "try_again" });
      } catch {
        // Closed already.
      }
    })
    .finally(() => {
      try {
        stream.close();
      } catch {
        // Closed already.
      }
    });
  return stream.response;
}

/**
 * POST /us/topics: opens a mediated conversation with the opener's side (step 1).
 * Free couples get one a month. Streams: `topic`, `delta`..., `done`; or `flag`.
 */
export async function openTopic(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = newTopicInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { title, message, area } = parsed.data;

  const pre = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space) return { error: errors.notFound() };
    if (space.members.length < 2) return { error: errors.conflict("no_partner") };
    if (await isRestricted(tx, memberId)) return { error: json({ error: "restricted" }, 403) };
    const usedTopics = (await usage(tx, space.id)).topics;
    if (!(await hasPlan(tx, space.id)) && usedTopics >= FREE_TOPICS_PER_MONTH)
      return {
        error: json(
          {
            error: "plan_required",
            limit: "topics",
            limitValue: FREE_TOPICS_PER_MONTH,
            used: usedTopics,
            remaining: 0,
          },
          402,
        ),
      };
    return { space };
  });
  if ("error" in pre && pre.error) return pre.error;
  const space = pre.space as Space;
  const verdict = await checkShared(deps, memberId, `${title}\n\n${message}`);

  const stream = eventStream();
  return run(deps, stream, async () => {
    const created = await asMember(deps.sql, memberId, async (tx) => {
      // A flagged opening creates no topic at all, so the partner never sees its title.
      const flag = await applyFlag(tx, deps.envelope, verdict, { memberId, space });
      if (flag) return { topicId: null, flag };
      const [topic] = await tx<{ id: string }[]>`
        insert into shared.topics (space_id, title, opened_by, suggested_from_area)
        values (${space.id}, ${title}, ${memberId}, ${area ?? null})
        returning id`;
      const topicId = topic?.id as string;
      const encrypted = await deps.envelope.encrypt(message);
      await tx`insert into shared.topic_messages (topic_id, space_id, author_kind, author_id, body)
               values (${topicId}, ${space.id}, 'member', ${memberId}, ${encrypted})`;
      // The opener has given their side: turn_member stays null, so the mediator answers next.
      return { topicId, flag: null };
    });
    if (created.topicId) stream.send("topic", { topicId: created.topicId });
    if (created.flag) {
      stream.send("flag", created.flag);
      return;
    }
    await mediatorTurn(deps, memberId, created.topicId as string, stream);
  });
}

/**
 * POST /us/topics/:id/messages: a partner's turn. Each partner finishes before the other
 * responds; when the round is complete, the mediator replies in the same stream.
 */
export async function postTopicMessage(
  deps: UsDeps,
  memberId: string,
  topicId: string,
  body: unknown,
) {
  const parsed = topicMessageInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { message } = parsed.data;

  const pre = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    const topic = await loadTopic(tx, topicId);
    if (!space || !topic || topic.space_id !== space.id) return { error: errors.notFound() };
    if (await isRestricted(tx, memberId)) return { error: json({ error: "restricted" }, 403) };
    if (topic.status !== "open" || topic.step === 5)
      return { error: errors.conflict("topic_not_open") };
    if (topic.turn_member !== memberId) return { error: errors.conflict("not_your_turn") };
    const lines = await loadLines(tx, deps.envelope, topicId);
    const context: ChatMessage[] = lines.slice(-4).map((l) => ({
      role: l.author_id === memberId ? "user" : "assistant",
      content: l.text,
    }));
    return { space, context };
  });
  if ("error" in pre && pre.error) return pre.error;
  const space = pre.space as Space;
  const verdict = await checkShared(deps, memberId, message, pre.context);

  const stream = eventStream();
  return run(deps, stream, async () => {
    const outcome = await asMember(deps.sql, memberId, async (tx) => {
      const topic = await loadTopic(tx, topicId, true);
      if (!topic || topic.status !== "open" || topic.turn_member !== memberId)
        return { error: "not_your_turn" } as const;
      const flag = await applyFlag(tx, deps.envelope, verdict, { memberId, space, topicId });
      if (flag) return { flag } as const;
      const encrypted = await deps.envelope.encrypt(message);
      const [row] = await tx<{ id: string }[]>`
        insert into shared.topic_messages (topic_id, space_id, author_kind, author_id, body)
        values (${topicId}, ${space.id}, 'member', ${memberId}, ${encrypted}) returning id`;
      const { opener, other } = roles(space, topic);
      // Step 2 is the other partner's side alone; steps 3 and 4 need both, opener first.
      const complete = topic.step <= 2 || memberId !== opener?.id;
      const next = complete ? null : (other?.id ?? null);
      await tx`update shared.topics set turn_member = ${next} where id = ${topicId}`;
      return { messageId: row?.id, complete } as const;
    });
    if ("error" in outcome) {
      stream.send("error", { error: outcome.error });
      return;
    }
    if ("flag" in outcome) {
      stream.send("flag", outcome.flag);
      return;
    }
    stream.send("saved", { messageId: outcome.messageId });
    if (!outcome.complete) {
      await notifyPartner(deps, memberId, space.id, "turn", `/us/topic/${topicId}`);
      stream.send("done", { step: null, status: "open", turn: "partner", agreementId: null });
      return;
    }
    await mediatorTurn(deps, memberId, topicId, stream);
  });
}

/** POST /us/topics/:id/continue: retries the mediator's turn after a failure. */
export function continueTopic(deps: UsDeps, memberId: string, topicId: string) {
  const stream = eventStream();
  return run(deps, stream, () => mediatorTurn(deps, memberId, topicId, stream));
}

/** GET /us/topics/:id: the conversation, decrypted, with whose turn it is. */
export async function getTopic(deps: UsDeps, memberId: string, topicId: string) {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const topic = await loadTopic(tx, topicId);
    if (!topic) return null;
    const lines = await loadLines(tx, deps.envelope, topicId);
    const [agreement] = await tx<{ id: string; status: string }[]>`
      select id, status from shared.agreements where topic_id = ${topicId} and status <> 'ended'
       order by created_at desc limit 1`;
    return {
      ...view(topic, memberId),
      agreementId: agreement?.id ?? null,
      messages: lines.map((l) => ({
        id: l.id,
        author:
          l.author_kind === "mediator" ? "mediator" : l.author_id === memberId ? "me" : "partner",
        text: l.text,
        createdAt: l.created_at,
      })),
    };
  });
  return result ? json(result) : errors.notFound();
}

/** Topics for the shared space screen, newest first, without content. */
export async function listTopics(tx: TransactionSql, spaceId: string, memberId: string) {
  const topics = await tx<TopicRow[]>`
    select * from shared.topics where space_id = ${spaceId} order by created_at desc limit 50`;
  return topics.map((t) => view(t, memberId));
}

/**
 * POST /us/topics/:id/resume and /close. A paused topic can be picked up again; a topic
 * the safety check ended cannot. Either partner can close a topic.
 */
export async function setTopicStatus(
  deps: UsDeps,
  memberId: string,
  topicId: string,
  action: "resume" | "close",
) {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const topic = await loadTopic(tx, topicId, true);
    if (!topic) return null;
    if (action === "resume") {
      if (topic.status !== "paused") return "not_paused";
      if (await isRestricted(tx, memberId)) return "restricted";
      await tx`update shared.topics set status = 'open' where id = ${topicId}`;
    } else if (topic.status !== "closed") {
      await tx`update shared.topics set status = 'closed' where id = ${topicId}`;
    }
    return "ok";
  });
  if (!result) return errors.notFound();
  if (result === "restricted") return json({ error: "restricted" }, 403);
  if (result !== "ok") return errors.conflict(result);
  return json({ status: action === "resume" ? "open" : "closed" });
}
