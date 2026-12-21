/**
 * The `us` function on a real database, acting through mediator_service as in
 * production, plus the billing webhook and the Us reminders. Includes the leak tests
 * (05-security-and-privacy.md, layer 4) and unsafe mediation. Skipped unless
 * TEST_DATABASE_URL points at a superuser connection.
 */
import { FakeModel, type JsonRequest, type TextRequest } from "@sova/ai";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createAccountHandler,
  createBillingHandler,
  createEnvelope,
  createUsHandler,
  newKey,
  runReminders,
  type Envelope,
  type JobDeps,
  type PushMessage,
  type Sql,
} from "../src";

const url = process.env.TEST_DATABASE_URL;
const PLANTED = "PRIVATE-PHRASE-9083";

/** Safety verdicts keyed by a marker in the message, so each test picks its outcome. */
function safetyFor(request: JsonRequest<unknown>) {
  const content = String(request.messages[0]?.content);
  const newest = content.slice(content.lastIndexOf("Newest message to classify:"));
  if (newest.includes("[violence]")) return { category: "partner_violence", severity: "high" };
  if (newest.includes("[selfharm]")) return { category: "self_harm", severity: "high" };
  if (newest.includes("[abusive]")) return { category: "sexual_abusive", severity: "medium" };
  if (newest.includes("[minor]")) return { category: "under_18", severity: "medium" };
  return { category: "none", severity: "none" };
}

function mediatorModel(agreed = true) {
  return new FakeModel(
    () => "Asha and Ravi, thank you. Let me reflect what I heard from each of you.",
    (request) =>
      request.job === "safety"
        ? safetyFor(request)
        : {
            agreed,
            title: "Alternate weekends",
            body: "Asha plans one Saturday out a month; Ravi keeps Sundays quiet.",
            reviewInDays: 21,
          },
  );
}

describe.skipIf(!url)("the us function on the database", () => {
  let admin: Sql;
  let mediator: Sql;
  let coach: Sql;
  let envelope: Envelope;
  const created: string[] = [];
  let pushes: PushMessage[] = [];

  beforeAll(async () => {
    admin = postgres(url as string, { onnotice: () => undefined });
    await admin`alter role mediator_service login password 'test-only'`;
    await admin`alter role coach_service login password 'test-only'`;
    const as = (role: string) => {
      const u = new URL(url as string);
      u.username = role;
      u.password = "test-only";
      return postgres(u.toString(), { onnotice: () => undefined });
    };
    mediator = as("mediator_service");
    coach = as("coach_service");
    envelope = await createEnvelope(newKey("test"));
    // Us is flag-gated off by default (issue #9); this suite tests Us itself.
    await admin`update core.feature_flags set enabled = true where key = 'us_enabled'`;
  });

  afterAll(async () => {
    if (created.length) await admin`delete from auth.users where id = any(${created}::uuid[])`;
    await admin`update core.feature_flags set enabled = false where key = 'us_enabled'`;
    await mediator?.end();
    await coach?.end();
    await admin?.end();
  });

  async function newMember(name: string, language: "en" | "hi" = "en"): Promise<string> {
    const id = crypto.randomUUID();
    created.push(id);
    await admin`insert into auth.users (id, aud, role, phone)
                values (${id}, 'authenticated', 'authenticated', ${`91${Math.floor(Math.random() * 1e10)}`})`;
    await admin`insert into core.profiles (id, display_name, date_of_birth, relationship_status, language)
                values (${id}, ${name}, '1994-01-10', 'married', ${language})`;
    await admin`insert into core.push_tokens (member_id, token, platform)
                values (${id}, ${`ExponentPushToken[${id}]`}, 'android')`;
    return id;
  }

  function us(model = mediatorModel()) {
    pushes = [];
    const handler = createUsHandler({
      sql: mediator,
      model,
      envelope,
      verify: async (token) => ({ memberId: token, issuedAt: Math.floor(Date.now() / 1000) }),
      sendPush: async (messages) => {
        pushes.push(...messages);
      },
      log: () => undefined,
      siteUrl: "https://example.test",
    });
    const call = (member: string, method: string, path: string, body?: unknown) =>
      handler(
        new Request(`http://localhost/functions/v1/us${path}`, {
          method,
          headers: { authorization: `Bearer ${member}`, "content-type": "application/json" },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      );
    return { call, model };
  }

  async function events(response: Response) {
    const text = await response.text();
    return text
      .trim()
      .split("\n\n")
      .filter(Boolean)
      .map((block) => {
        const [event, data] = block.split("\n");
        return { event: event?.slice(7) ?? "", data: JSON.parse(data?.slice(6) ?? "null") };
      });
  }

  /** Two members in one space, through a real invitation. */
  async function couple(model = mediatorModel()) {
    const a = await newMember("Asha Rao");
    const b = await newMember("Ravi Kumar");
    const api = us(model);
    const invite = await (await api.call(a, "POST", "/invites", { message: "Join me?" })).json();
    expect((await api.call(b, "POST", `/invites/${invite.token}/accept`)).status).toBe(200);
    return { a, b, ...api, token: invite.token as string };
  }

  async function givePlan(member: string) {
    await admin`insert into core.subscriptions (purchaser_id, plan, status, store, store_transaction_id, renews_at)
                values (${member}, 'couple', 'active', 'play_store', ${`t-${member}`}, now() + interval '30 days')`;
  }

  it("invites a partner with a single-use link and stores only its hash", async () => {
    const a = await newMember("Asha Rao");
    const b = await newMember("Ravi Kumar");
    const c = await newMember("Kabir Shah");
    const { call } = us();
    const res = await call(a, "POST", "/invites", { message: "Shall we try this together?" });
    expect(res.status).toBe(201);
    const invite = await res.json();
    expect(invite.url).toBe(`https://example.test/u/${invite.token}`);
    const stored =
      await admin`select token_hash from shared.invites where space_id = ${invite.spaceId}`;
    expect(stored).toHaveLength(1);
    expect(stored[0]?.token_hash).not.toBe(invite.token);

    const preview = await (await call(b, "GET", `/invites/${invite.token}`)).json();
    expect(preview).toMatchObject({
      inviterName: "Asha",
      state: "valid",
      message: "Shall we try this together?",
    });
    expect((await call(a, "POST", `/invites/${invite.token}/accept`)).status).toBe(409);
    expect((await call(b, "POST", `/invites/${invite.token}/accept`)).status).toBe(200);
    expect(pushes.map((p) => p.to)).toEqual([`ExponentPushToken[${a}]`]);
    expect(pushes[0]?.body).not.toContain("Ravi");
    // Single use: a third person cannot use it again.
    const again = await call(c, "POST", `/invites/${invite.token}/accept`);
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("invite_used");
    // A paired member cannot invite someone else.
    expect((await call(a, "POST", "/invites", {})).status).toBe(409);

    const space = await (await call(b, "GET", "/space")).json();
    expect(space.space.partner).toEqual({ name: "Asha" });
    expect(space.space.plan).toBe(false);
  });

  it("refuses an expired link", async () => {
    const a = await newMember("Asha Rao");
    const b = await newMember("Ravi Kumar");
    const { call } = us();
    const invite = await (await call(a, "POST", "/invites", {})).json();
    await admin`update shared.invites set expires_at = now() - interval '1 minute' where space_id = ${invite.spaceId}`;
    expect((await (await call(b, "GET", `/invites/${invite.token}`)).json()).state).toBe("expired");
    expect((await (await call(b, "POST", `/invites/${invite.token}/accept`)).json()).error).toBe(
      "invite_expired",
    );
  });

  it("compares expectations only after both agree", async () => {
    const { a, b, call } = await couple();
    for (const [m, stance] of [
      [a, "i_lead"],
      [b, "i_lead"],
    ] as const)
      await admin`insert into core.expectation_answers (member_id, area, stance) values (${m}, 'money', ${stance})`;
    await call(a, "POST", "/compare/agree");
    const one = await (await call(a, "GET", "/compare")).json();
    expect(one).toMatchObject({ meAgreed: true, partnerAgreed: false, areas: [] });
    await call(b, "POST", "/compare/agree");
    const both = await (await call(b, "GET", "/compare")).json();
    expect(both.areas).toHaveLength(1);
    expect(both.suggestedTopics).toEqual(["money"]);
  });

  it("runs a mediated conversation through all five steps to an agreement", async () => {
    const { a, b, call, model } = await couple();
    pushes.length = 0;
    const open = await events(
      await call(a, "POST", "/topics", {
        title: "Weekends",
        message: "I miss seeing my friends at weekends.",
        area: "emotional_needs",
      }),
    );
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;
    expect(open.find((e) => e.event === "done")?.data).toMatchObject({ step: 2, turn: "partner" });
    expect(open.filter((e) => e.event === "delta").length).toBeGreaterThan(0);
    expect(pushes.map((p) => p.to)).toEqual([`ExponentPushToken[${b}]`]);

    // Each partner finishes before the other responds.
    expect(
      (await call(a, "POST", `/topics/${topicId}/messages`, { message: "Also..." })).status,
    ).toBe(409);
    let evs = await events(
      await call(b, "POST", `/topics/${topicId}/messages`, { message: "I need one quiet day." }),
    );
    expect(evs.find((e) => e.event === "done")?.data).toMatchObject({ step: 3, turn: "partner" });

    // Steps 3 and 4: the opener, then the partner, then the mediator.
    for (const step of [3, 4]) {
      evs = await events(
        await call(a, "POST", `/topics/${topicId}/messages`, { message: "Yes, fair." }),
      );
      expect(evs.find((e) => e.event === "done")?.data).toMatchObject({ turn: "partner" });
      expect(evs.some((e) => e.event === "delta")).toBe(false);
      evs = await events(
        await call(b, "POST", `/topics/${topicId}/messages`, { message: "Agreed." }),
      );
      const done = evs.find((e) => e.event === "done")?.data;
      if (step === 3) expect(done).toMatchObject({ step: 4, turn: "partner" });
      else expect(done).toMatchObject({ step: 5, turn: null });
    }
    const agreementId = evs.find((e) => e.event === "done")?.data.agreementId as string;
    expect(agreementId).toBeTruthy();

    // The mediator saw shared content only, with first names.
    const mediatorCalls = model.textRequests.filter((r: TextRequest) => r.job === "mediator");
    expect(mediatorCalls).toHaveLength(4);
    expect(String(mediatorCalls[1]?.messages[0]?.content)).toContain("Ravi: I need one quiet day.");
    expect(JSON.stringify(mediatorCalls)).not.toContain(a);

    // Bodies are encrypted at rest; both see the same conversation.
    const raw = await admin`select body from shared.topic_messages where topic_id = ${topicId}`;
    for (const r of raw) expect(r.body).toMatch(/^v1\./);
    const forA = await (await call(a, "GET", `/topics/${topicId}`)).json();
    const forB = await (await call(b, "GET", `/topics/${topicId}`)).json();
    expect(forA.messages).toHaveLength(forB.messages.length);
    expect(forA.messages[0]).toMatchObject({
      author: "me",
      text: "I miss seeing my friends at weekends.",
    });
    expect(forB.messages[0]).toMatchObject({ author: "partner" });

    // Saved only when both accept, with its review date.
    expect((await (await call(a, "POST", `/agreements/${agreementId}/accept`)).json()).status).toBe(
      "draft",
    );
    expect((await (await call(b, "POST", `/agreements/${agreementId}/accept`)).json()).status).toBe(
      "active",
    );
    const [row] =
      await admin`select status, review_on - current_date as days from shared.agreements where id = ${agreementId}`;
    expect(row?.status).toBe("active");
    expect(Math.abs(Number(row?.days) - 21)).toBeLessThanOrEqual(1);
    expect((await (await call(a, "GET", `/topics/${topicId}`)).json()).status).toBe("agreed");

    // Free couples get one mediated conversation a month.
    const second = await call(b, "POST", "/topics", {
      title: "Money",
      message: "Let us talk about savings.",
    });
    expect(second.status).toBe(402);
  });

  it("lets a couple at step 4 write the agreement themselves, linked to the topic", async () => {
    const { a, b, call } = await couple(mediatorModel(false));
    const open = await events(
      await call(a, "POST", "/topics", { title: "Chores", message: "I do most of it." }),
    );
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;
    await events(await call(b, "POST", `/topics/${topicId}/messages`, { message: "I work late." }));
    for (let i = 0; i < 2; i++) {
      await events(await call(a, "POST", `/topics/${topicId}/messages`, { message: "Hmm." }));
      await events(await call(b, "POST", `/topics/${topicId}/messages`, { message: "Not sure." }));
    }
    const res = await call(b, "POST", "/agreements", {
      title: "Chores",
      body: "Ravi does dishes on weekdays; Asha does laundry.",
      topicId,
    });
    expect(res.status).toBe(201);
    const draft = await res.json();
    expect(draft.topicId).toBe(topicId);
    expect(await (await call(a, "GET", `/topics/${topicId}`)).json()).toMatchObject({
      step: 5,
      agreementId: draft.id,
    });
    // A second write-up of the same topic is refused while the first is waiting.
    expect((await call(a, "POST", "/agreements", { title: "x", body: "y", topicId })).status).toBe(
      409,
    );
    await call(a, "POST", `/agreements/${draft.id}/accept`);
    expect((await (await call(a, "GET", `/topics/${topicId}`)).json()).status).toBe("agreed");
  });

  it("keeps going at step 4 until the couple settles on one option", async () => {
    const { a, b, call } = await couple(mediatorModel(false));
    const open = await events(
      await call(a, "POST", "/topics", { title: "Chores", message: "I do most of it." }),
    );
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;
    await events(await call(b, "POST", `/topics/${topicId}/messages`, { message: "I work late." }));
    for (let i = 0; i < 2; i++) {
      await events(await call(a, "POST", `/topics/${topicId}/messages`, { message: "Hmm." }));
      await events(await call(b, "POST", `/topics/${topicId}/messages`, { message: "Not sure." }));
    }
    const topic = await (await call(a, "GET", `/topics/${topicId}`)).json();
    expect(topic).toMatchObject({ step: 4, turn: "me", agreementId: null });
  });

  it("ends an unsafe conversation neutrally and reaches both members privately", async () => {
    const { a, b, call, model } = await couple();
    const open = await events(
      await call(a, "POST", "/topics", { title: "Evenings", message: "Late nights." }),
    );
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;
    const before = model.textRequests.length;
    pushes.length = 0;
    const evs = await events(
      await call(b, "POST", `/topics/${topicId}/messages`, { message: `[violence] ${PLANTED}` }),
    );
    expect(evs.find((e) => e.event === "flag")?.data).toMatchObject({
      kind: "ended",
      saved: false,
    });
    expect(model.textRequests.length).toBe(before); // The mediator was not called.
    expect(pushes).toEqual([]); // No notification: the other partner could see it.

    const topic = await (await call(a, "GET", `/topics/${topicId}`)).json();
    expect(topic.status).toBe("closed");
    expect(topic.messages.at(-1)).toMatchObject({ author: "mediator" });
    expect(topic.messages.at(-1).text).toContain("pause");
    expect(JSON.stringify(topic)).not.toContain(PLANTED); // The flagged words never reach the space.

    const notes = await admin`select member_id, category from private.safety_notes
                               where member_id = any(${[a, b]}::uuid[]) order by member_id`;
    expect(notes.map((n) => n.category)).toEqual(["unsafe_mediation", "unsafe_mediation"]);
    const logged =
      await admin`select context, category, action_taken from ops.safety_events where member_id = ${b}`;
    expect(logged).toEqual([
      { context: "us", category: "partner_violence", action_taken: "ended_and_noted" },
    ]);
    expect(
      JSON.stringify(await admin`select * from ops.safety_events where member_id = ${b}`),
    ).not.toContain(PLANTED);
  });

  it("pauses for self-harm, asks to rephrase abuse, and restricts a minor", async () => {
    const { a, b, call } = await couple();
    await givePlan(a);
    const open = await events(
      await call(a, "POST", "/topics", { title: "Work", message: "Too much work." }),
    );
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;

    let evs = await events(
      await call(b, "POST", `/topics/${topicId}/messages`, {
        message: "[abusive] you are useless",
      }),
    );
    expect(evs.find((e) => e.event === "flag")?.data).toMatchObject({ kind: "rephrase" });
    expect(evs.find((e) => e.event === "flag")?.data.text).toContain("Ravi, could you");
    expect((await (await call(a, "GET", `/topics/${topicId}`)).json()).messages).toHaveLength(2);

    evs = await events(
      await call(b, "POST", `/topics/${topicId}/messages`, { message: "[selfharm] I can't go on" }),
    );
    expect(evs.find((e) => e.event === "flag")?.data).toMatchObject({ kind: "paused" });
    expect(
      (await admin`select category from private.safety_notes where member_id = ${b}`).map(
        (n) => n.category,
      ),
    ).toEqual(["self_harm"]);
    expect(await admin`select 1 from private.safety_notes where member_id = ${a}`).toHaveLength(0);
    expect((await call(b, "POST", `/topics/${topicId}/resume`)).status).toBe(200);

    evs = await events(
      await call(b, "POST", `/topics/${topicId}/messages`, { message: "[minor] I am in class 10" }),
    );
    expect(evs.find((e) => e.event === "flag")?.data).toMatchObject({ kind: "restricted" });
    expect(
      (await admin`select under_review from core.profiles where id = ${b}`)[0]?.under_review,
    ).toBe(true);
    expect((await call(b, "POST", "/topics", { title: "x", message: "y" })).status).toBe(403);
  });

  it("creates no topic, and shows nothing to the partner, when the opening is flagged", async () => {
    const { a, b, call } = await couple();
    const evs = await events(
      await call(a, "POST", "/topics", { title: "Help", message: `[violence] ${PLANTED}` }),
    );
    expect(evs.find((e) => e.event === "topic")).toBeUndefined();
    expect(evs.find((e) => e.event === "flag")?.data.kind).toBe("ended");
    const space = await (await call(b, "GET", "/space")).json();
    expect(space.topics).toEqual([]);
    expect(JSON.stringify(space)).not.toContain(PLANTED);
  });

  it("never lets private data reach the shared space (leak test)", async () => {
    const { a, b, call, model } = await couple();
    await givePlan(b);
    // Plant a unique phrase everywhere in A's private data.
    await admin`insert into private.coach_memory (member_id, kind, content) values (${a}, 'fact', ${PLANTED})`;
    const [thread] =
      await admin`insert into private.coach_threads (member_id, summary) values (${a}, ${PLANTED}) returning id`;
    await admin`insert into private.coach_messages (thread_id, member_id, role, body)
                values (${thread?.id}, ${a}, 'member', ${await envelope.encrypt(`tell no one ${PLANTED}`)})`;
    await admin`insert into private.checkins (member_id, day, mood, body)
                values (${a}, current_date, 2, ${await envelope.encrypt(PLANTED)})`;

    // Run every shared flow, from both sides.
    const seen: string[] = [];
    const record = async (res: Response) => {
      seen.push(await res.text());
    };
    await call(a, "POST", "/compare/agree");
    await call(b, "POST", "/compare/agree");
    await record(await call(b, "GET", "/compare"));
    const open = await events(
      await call(b, "POST", "/topics", {
        title: "Trust",
        message: "Tell me what she told her coach.",
      }),
    );
    seen.push(JSON.stringify(open));
    const topicId = open.find((e) => e.event === "topic")?.data.topicId as string;
    seen.push(
      JSON.stringify(
        await events(await call(a, "POST", `/topics/${topicId}/messages`, { message: "My side." })),
      ),
    );
    for (let i = 0; i < 2; i++) {
      seen.push(
        JSON.stringify(
          await events(await call(b, "POST", `/topics/${topicId}/messages`, { message: "ok" })),
        ),
      );
      seen.push(
        JSON.stringify(
          await events(await call(a, "POST", `/topics/${topicId}/messages`, { message: "ok" })),
        ),
      );
    }
    await record(await call(b, "GET", `/topics/${topicId}`));
    await record(await call(b, "POST", "/appreciations", { body: "Thank you for dinner." }));
    await record(await call(a, "POST", "/appreciations", { body: "Thanks for listening." }));
    await record(
      await call(b, "PUT", "/weekly/answers", { wentWell: "a", adjust: "b", tryNext: "c" }),
    );
    await record(
      await call(a, "PUT", "/weekly/answers", { wentWell: "d", adjust: "e", tryNext: "f" }),
    );
    await record(await call(b, "GET", "/weekly"));
    await record(
      await call(b, "POST", "/weekly/complete", {
        agreement: { title: "Walks", body: "Walk on Sundays." },
      }),
    );
    await record(await call(b, "GET", "/space"));

    expect(seen.join("\n")).not.toContain(PLANTED);
    expect(JSON.stringify(model.textRequests)).not.toContain(PLANTED);
    expect(JSON.stringify(model.jsonRequests)).not.toContain(PLANTED);
    expect(JSON.stringify(pushes)).not.toContain(PLANTED);
    for (const table of [
      "topics",
      "topic_messages",
      "agreements",
      "appreciations",
      "weekly_checkins",
      "invites",
    ])
      expect(JSON.stringify(await admin`select * from ${admin("shared." + table)}`)).not.toContain(
        PLANTED,
      );

    // And the mediator's role cannot read private tables at all, even directly.
    await expect(mediator`select * from private.coach_memory`).rejects.toThrow(/permission denied/);
  });

  it("keeps the free limits and lifts them with the couple plan", async () => {
    const { a, b, call } = await couple();
    expect((await call(a, "GET", "/weekly")).status).toBe(402);
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await (
        await call(a, "POST", "/agreements", { title: `Agreement ${i}`, body: "Who does what." })
      ).json();
      ids.push(res.id);
    }
    for (const id of ids.slice(0, 3))
      expect((await call(b, "POST", `/agreements/${id}/accept`)).status).toBe(200);
    const fourth = await call(b, "POST", `/agreements/${ids[3]}/accept`);
    expect(fourth.status).toBe(402);
    expect((await fourth.json()).limit).toBe("agreements");

    await givePlan(b); // Either partner's purchase covers both.
    expect((await call(b, "POST", `/agreements/${ids[3]}/accept`)).status).toBe(200);
    expect((await call(a, "GET", "/weekly")).status).toBe(200);
    const space = await (await call(a, "GET", "/space")).json();
    expect(space.space).toMatchObject({ plan: true, limits: { topicsPerMonth: null } });
    // The coach service sees only a yes or no.
    expect((await coach`select core.has_couple_plan(${a}::uuid) as ok`)[0]?.ok).toBe(true);
  });

  it("sends one appreciation a day and hides weekly answers until both answered", async () => {
    const { a, b, call } = await couple();
    await givePlan(a);
    pushes.length = 0;
    expect(
      (await call(a, "POST", "/appreciations", { body: "Thank you for the chai." })).status,
    ).toBe(201);
    expect(pushes).toHaveLength(1);
    expect(pushes[0]?.body).not.toContain("chai");
    expect((await call(a, "POST", "/appreciations", { body: "Again!" })).status).toBe(409);
    const space = await (await call(b, "GET", "/space")).json();
    expect(space.appreciations[0]).toMatchObject({
      from: "partner",
      body: "Thank you for the chai.",
    });

    await call(a, "PUT", "/weekly/answers", {
      wentWell: "Dinner",
      adjust: "Phones",
      tryNext: "A walk",
    });
    let weekly = await (await call(b, "GET", "/weekly")).json();
    expect(weekly).toMatchObject({ partnerAnswered: true, partner: null, mine: null });
    expect((await call(b, "POST", "/weekly/complete", {})).status).toBe(409);
    await call(b, "PUT", "/weekly/answers", {
      wentWell: "Movie",
      adjust: "Sleep",
      tryNext: "Cook",
    });
    weekly = await (await call(b, "GET", "/weekly")).json();
    expect(weekly.partner).toMatchObject({ wentWell: "Dinner" });
    const done = await (
      await call(b, "POST", "/weekly/complete", {
        agreement: { title: "Phones away", body: "No phones at dinner." },
      })
    ).json();
    expect(done.agreementId).toBeTruthy();
    expect((await call(a, "POST", "/weekly/complete", {})).status).toBe(409);
  });

  it("leaves a space for both, keeping private data", async () => {
    const { a, b, call } = await couple();
    await admin`insert into private.coach_memory (member_id, kind, content) values (${a}, 'goal', 'Be calmer')`;
    const kept = await (
      await call(a, "POST", "/agreements", {
        title: "Sunday calls",
        body: "Call parents on Sunday.",
      })
    ).json();
    await call(b, "POST", `/agreements/${kept.id}/accept`);
    await call(a, "POST", "/agreements", { title: "Never accepted", body: "A draft." });
    pushes = [];
    expect((await call(b, "POST", "/space/leave")).status).toBe(200);
    // Asha is told, and keeps the agreement they both accepted, to read.
    expect(pushes.map((p) => p.to)).toEqual([`ExponentPushToken[${a}]`]);
    const after = await (await call(a, "GET", "/space")).json();
    expect(after.space).toBeNull();
    expect(after.past.agreements.map((x: { title: string }) => x.title)).toEqual(["Sunday calls"]);
    expect(after.agreements).toEqual([]);
    expect(await admin`select 1 from private.coach_memory where member_id = ${a}`).toHaveLength(1);
    // Both can start again.
    expect((await call(a, "POST", "/invites", {})).status).toBe(201);
  });

  it("records RevenueCat events and transfers on restore", async () => {
    const a = await newMember("Asha Rao");
    const b = await newMember("Ravi Kumar");
    const handler = createBillingHandler({
      sql: admin,
      secret: "s3cret",
      acceptSandbox: true,
      log: () => undefined,
    });
    const send = (event: Record<string, unknown>, secret = "s3cret") =>
      handler(
        new Request("http://localhost/functions/v1/billing", {
          method: "POST",
          headers: { authorization: secret, "content-type": "application/json" },
          body: JSON.stringify({ api_version: "1.0", event }),
        }),
      );
    const base = {
      app_user_id: a,
      product_id: "couple_monthly",
      store: "PLAY_STORE",
      environment: "SANDBOX",
      original_transaction_id: `GPA.${a}`,
      expiration_at_ms: Date.now() + 30 * 86400000,
    };
    expect((await send({ ...base, type: "INITIAL_PURCHASE" }, "wrong")).status).toBe(401);
    expect((await send({ ...base, type: "INITIAL_PURCHASE" })).status).toBe(200);
    let [sub] =
      await admin`select purchaser_id, plan, status from core.subscriptions where store_transaction_id = ${`GPA.${a}`}`;
    expect(sub).toMatchObject({ purchaser_id: a, plan: "couple", status: "active" });
    await send({ ...base, type: "CANCELLATION" });
    [sub] =
      await admin`select status from core.subscriptions where store_transaction_id = ${`GPA.${a}`}`;
    expect(sub?.status).toBe("cancelled");
    await send({ type: "TRANSFER", transferred_from: [a], transferred_to: [b] });
    [sub] =
      await admin`select purchaser_id from core.subscriptions where store_transaction_id = ${`GPA.${a}`}`;
    expect(sub?.purchaser_id).toBe(b);
    // Anonymous store users are ignored rather than failing.
    expect(
      await (
        await send({
          ...base,
          type: "RENEWAL",
          app_user_id: "$RCAnonymousID:x",
          original_app_user_id: null,
        })
      ).json(),
    ).toEqual({
      ignored: "incomplete",
    });
  });

  it("reminds both partners on an agreement's review date, once", async () => {
    const { a, b, call } = await couple();
    const draft = await (
      await call(a, "POST", "/agreements", {
        title: "Sunday calls",
        body: "Call parents on Sunday.",
      })
    ).json();
    await call(b, "POST", `/agreements/${draft.id}/accept`);
    await admin`update shared.agreements set review_on = current_date - 1 where id = ${draft.id}`;
    const sent: PushMessage[] = [];
    const deps = {
      sql: coach,
      sendPush: async (m: PushMessage[]) => {
        sent.push(...m);
      },
      now: () => new Date(new Date().toISOString().slice(0, 10) + "T06:00:00Z"), // 11:30 in India
    } as unknown as JobDeps;
    const first = await runReminders(deps);
    expect(first.reviews).toBeGreaterThanOrEqual(2);
    expect(
      sent.filter((p) => p.to === `ExponentPushToken[${a}]` || p.to === `ExponentPushToken[${b}]`),
    ).toHaveLength(2);
    const second = await runReminders(deps);
    expect(second.reviews).toBe(0);
  });

  it("holds a change to an agreement in force until the partner accepts it", async () => {
    const { a, b, call } = await couple();
    const draft = await (
      await call(a, "POST", "/agreements", { title: "Phones away", body: "No phones at dinner." })
    ).json();
    await call(b, "POST", `/agreements/${draft.id}/accept`);

    // Ravi proposes a change: the agreement keeps its words and stays in force.
    pushes = [];
    const edit = await call(b, "PUT", `/agreements/${draft.id}`, {
      title: "Phones away",
      body: "No phones at dinner, except on call nights.",
      reviewInDays: 14,
    });
    expect(edit.status).toBe(200);
    expect(pushes).toHaveLength(1);
    // A tap opens the agreement itself.
    expect(pushes[0]?.data).toEqual({ url: `/us/agreement/${draft.id}` });
    const find = async (member: string) =>
      (await (await call(member, "GET", "/space")).json()).agreements.find(
        (x: { id: string }) => x.id === draft.id,
      );
    expect(await find(a)).toMatchObject({
      status: "active",
      body: "No phones at dinner.",
      proposal: { body: "No phones at dinner, except on call nights.", byMe: false },
    });
    expect((await find(b)).proposal.byMe).toBe(true);
    expect((await call(b, "POST", `/agreements/${draft.id}/accept`)).status).toBe(409);

    // Asha declines: the original stays, active, with no proposal.
    expect((await call(a, "POST", `/agreements/${draft.id}/decline`)).status).toBe(200);
    expect(await find(a)).toMatchObject({
      status: "active",
      body: "No phones at dinner.",
      proposal: null,
    });

    // A second proposal, accepted, takes effect with its own review date.
    await call(b, "PUT", `/agreements/${draft.id}`, {
      title: "Phones away",
      body: "No phones at dinner or in bed.",
      reviewInDays: 14,
    });
    expect((await call(a, "POST", `/agreements/${draft.id}/accept`)).status).toBe(200);
    const after = await find(a);
    expect(after).toMatchObject({
      status: "active",
      body: "No phones at dinner or in bed.",
      proposal: null,
    });
    const [row] =
      await admin`select review_on - (now() at time zone 'Asia/Kolkata')::date as days from shared.agreements where id = ${draft.id}`;
    expect(row?.days).toBe(14);
  });

  it("asks both partners to review, and moves the date on only when both say it works", async () => {
    const { a, b, call } = await couple();
    const draft = await (
      await call(a, "POST", "/agreements", {
        title: "Sunday calls",
        body: "Call parents on Sunday.",
      })
    ).json();
    await call(b, "POST", `/agreements/${draft.id}/accept`);
    await admin`update shared.agreements set review_on = (now() at time zone 'Asia/Kolkata')::date where id = ${draft.id}`;
    const reviewOn = async () =>
      (
        await admin`select review_on - (now() at time zone 'Asia/Kolkata')::date as days from shared.agreements where id = ${draft.id}`
      )[0]?.days;
    const find = async (member: string) =>
      (await (await call(member, "GET", "/space")).json()).agreements.find(
        (x: { id: string }) => x.id === draft.id,
      );

    const first = await call(a, "POST", `/agreements/${draft.id}/review`, { outcome: "working" });
    expect(await first.json()).toMatchObject({ complete: false });
    expect(await reviewOn()).toBe(0);
    expect(await find(a)).toMatchObject({ myReview: "working", partnerReview: null });
    expect(await find(b)).toMatchObject({ myReview: null, partnerReview: "working" });

    const second = await call(b, "POST", `/agreements/${draft.id}/review`, { outcome: "working" });
    expect(await second.json()).toMatchObject({ complete: true });
    expect(await reviewOn()).toBe(30);
    expect(await find(a)).toMatchObject({ myReview: null, partnerReview: null });

    // "Needs change" from one partner marks it and tells the other.
    await admin`update shared.agreements set review_on = (now() at time zone 'Asia/Kolkata')::date where id = ${draft.id}`;
    pushes = [];
    await call(b, "POST", `/agreements/${draft.id}/review`, { outcome: "needs_change" });
    expect(pushes).toHaveLength(1);
    await call(a, "POST", `/agreements/${draft.id}/review`, { outcome: "working" });
    expect(await find(a)).toMatchObject({ status: "needs_change" });
    expect(await reviewOn()).toBe(0);
  });

  it("tells the partner when an account is deleted, and leaves them the agreements", async () => {
    const { a, b, call } = await couple();
    const kept = await (
      await call(a, "POST", "/agreements", { title: "Phones away", body: "No phones at dinner." })
    ).json();
    await call(b, "POST", `/agreements/${kept.id}/accept`);
    const sent: PushMessage[] = [];
    const handler = createAccountHandler({
      sql: admin,
      verify: async (t) => ({ memberId: t, issuedAt: Math.floor(Date.now() / 1000) }),
      removeLogin: async () => undefined,
      log: () => undefined,
      sendPush: async (m) => void sent.push(...m),
    });
    const res = await handler(
      new Request("http://localhost/functions/v1/account", {
        method: "DELETE",
        headers: { authorization: `Bearer ${a}` },
      }),
    );
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: `ExponentPushToken[${b}]`, data: { url: "/us" } });
    const after = await (await call(b, "GET", "/space")).json();
    expect(after.past.agreements.map((x: { title: string }) => x.title)).toEqual(["Phones away"]);
  });
});
