/**
 * Runs the server functions against a real database with the migrations applied, acting
 * through coach_service exactly as in production. Skipped unless TEST_DATABASE_URL points
 * at a superuser connection (CI uses the Supabase local database).
 */
import { FakeModel, type BatchRunner, type TextRequest } from "@surrender/ai";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createAccountHandler,
  createEnvelope,
  createJobsHandler,
  createMeHandler,
  newKey,
  runMemory,
  runReflections,
  runReminders,
  type Envelope,
  type JobDeps,
  type MeDeps,
  type PushMessage,
  type Sql,
} from "../src";

const url = process.env.TEST_DATABASE_URL;
const PLANTED = "PLANTED-PHRASE-4471";

describe.skipIf(!url)("server functions on the database", () => {
  let admin: Sql;
  let coach: Sql;
  let envelope: Envelope;
  const created: string[] = [];
  const now = () => new Date();
  const fresh = () => Math.floor(Date.now() / 1000);

  beforeAll(async () => {
    admin = postgres(url as string, { onnotice: () => undefined });
    await admin`alter role coach_service login password 'test-only'`;
    const coachUrl = new URL(url as string);
    coachUrl.username = "coach_service";
    coachUrl.password = "test-only";
    coach = postgres(coachUrl.toString(), { onnotice: () => undefined });
    envelope = await createEnvelope(newKey("test"));
  });

  afterAll(async () => {
    if (created.length) await admin`delete from auth.users where id = any(${created}::uuid[])`;
    await coach?.end();
    await admin?.end();
  });

  async function newMember(name = "Asha Rao", language: "en" | "hi" = "en"): Promise<string> {
    const id = crypto.randomUUID();
    created.push(id);
    await admin`insert into auth.users (id, aud, role, phone)
                values (${id}, 'authenticated', 'authenticated', ${`91${Math.floor(Math.random() * 1e10)}`})`;
    await admin`insert into core.profiles (id, display_name, date_of_birth, relationship_status, language)
                values (${id}, ${name}, '1995-04-02', 'single', ${language})`;
    return id;
  }

  function me(overrides: Partial<MeDeps> = {}, model = new FakeModel()) {
    const deps: MeDeps = {
      sql: coach,
      model,
      envelope,
      verify: async (token) => {
        const [memberId, issued] = token.split("@");
        return memberId ? { memberId, issuedAt: Number(issued ?? fresh()) } : null;
      },
      log: () => undefined,
      dailyLimit: 20,
      now,
      ...overrides,
    };
    return { handler: createMeHandler(deps), model };
  }

  const call = (
    handler: (r: Request) => Promise<Response>,
    member: string,
    method: string,
    path: string,
    body?: unknown,
  ) =>
    handler(
      new Request(`http://localhost/functions/v1/me${path}`, {
        method,
        headers: { authorization: `Bearer ${member}`, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );

  async function events(response: Response) {
    const text = await response.text();
    return text
      .trim()
      .split("\n\n")
      .map((block) => {
        const [event, data] = block.split("\n");
        return { event: event?.slice(7), data: JSON.parse(data?.slice(6) ?? "null") };
      });
  }

  it("streams a coach reply and stores both messages encrypted", async () => {
    const a = await newMember();
    const { handler, model } = me();
    const res = await call(handler, a, "POST", "/coach", {
      message: `My mother wants me to marry soon ${PLANTED}`,
    });
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    const evs = await events(res);
    const text = evs
      .filter((e) => e.event === "delta")
      .map((e) => e.data.text)
      .join("");
    expect(text).toBe("That sounds hard. What happened, in your own words?");
    const done = evs.find((e) => e.event === "done")?.data;
    expect(done).toMatchObject({ kind: "reply", stopped: false, remaining: 19 });
    const threadId = evs.find((e) => e.event === "thread")?.data.threadId as string;
    // A free member's coach runs on the free route, not the paid model.
    expect(model.textRequests[0]?.model).toBe("coach.free");

    // The model saw the member's first name and no phone number or id.
    const memberBlock = model.textRequests[0]?.system[2]?.text ?? "";
    expect(memberBlock).toContain("First name: Asha");
    expect(memberBlock).not.toContain(a);

    const rows = await admin<
      { body: string }[]
    >`select body from private.coach_messages where thread_id = ${threadId}`;
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.body).not.toContain(PLANTED);

    const thread = await (await call(handler, a, "GET", `/coach/threads/${threadId}`)).json();
    expect(thread.messages.map((m: { role: string }) => m.role)).toEqual(["member", "coach"]);
    expect(thread.messages[0].text).toContain(PLANTED);

    // Continuing the thread sends the history.
    await events(
      await call(handler, a, "POST", "/coach", { message: "She keeps asking", threadId }),
    );
    expect(model.textRequests[1]?.messages).toHaveLength(3);

    // Another member cannot see or delete it.
    const b = await newMember("Kabir");
    expect((await call(handler, b, "GET", `/coach/threads/${threadId}`)).status).toBe(404);
    expect((await call(handler, b, "DELETE", `/coach/threads/${threadId}`)).status).toBe(404);
    expect((await call(handler, b, "POST", "/coach", { message: "hi", threadId })).status).toBe(
      404,
    );
    const list = await (await call(handler, b, "GET", "/coach/threads")).json();
    expect(list.threads).toHaveLength(0);

    expect((await call(handler, a, "DELETE", `/coach/threads/${threadId}`)).status).toBe(200);
    const [{ n }] =
      (await admin`select count(*)::int as n from private.coach_messages where thread_id = ${threadId}`) as unknown as [
        { n: number },
      ];
    expect(n).toBe(0);
  });

  it("enforces the daily limit without calling the model", async () => {
    const a = await newMember();
    const { handler, model } = me({ dailyLimit: 2 });
    await events(await call(handler, a, "POST", "/coach", { message: "one" }));
    await events(await call(handler, a, "POST", "/coach", { message: "two" }));
    const res = await call(handler, a, "POST", "/coach", { message: "three" });
    expect(res.status).toBe(429);
    expect((await res.json()).kind).toBe("daily_limit");
    expect(model.textRequests).toHaveLength(2);
  });

  it("never points a man to the women-only helpline", async () => {
    const a = await newMember();
    await admin`update core.profiles set gender = 'man' where id = ${a}`;
    const model = new FakeModel(
      () => "should not be called",
      () => ({ category: "partner_violence", severity: "high" }),
    );
    const { handler } = me({}, model);
    const evs = await events(await call(handler, a, "POST", "/coach", { message: "She hit me" }));
    const text = evs.find((e) => e.event === "replace")?.data.text as string;
    expect(text).not.toContain("181");
    expect(text).toContain("112");
    expect(text).toContain("14416");
  });

  it("stops coaching on a safety flag and logs it without text", async () => {
    const a = await newMember();
    const model = new FakeModel(
      () => "should not be called",
      () => ({ category: "partner_violence", severity: "high" }),
    );
    const { handler } = me({}, model);
    const evs = await events(
      await call(handler, a, "POST", "/coach", { message: `He hit me ${PLANTED}` }),
    );
    expect(evs.find((e) => e.event === "replace")?.data.text).toContain("181");
    expect(evs.find((e) => e.event === "done")?.data).toMatchObject({
      kind: "partner_violence",
      stopped: true,
    });
    expect(model.textRequests).toHaveLength(0);
    const threadId = evs.find((e) => e.event === "thread")?.data.threadId;
    expect((await call(handler, a, "POST", "/coach", { message: "more", threadId })).status).toBe(
      409,
    );

    const logged =
      await admin`select context, category, action_taken from ops.safety_events where member_id = ${a}`;
    expect(logged).toEqual([
      { context: "me", category: "partner_violence", action_taken: "stopped_coaching" },
    ]);
    expect(
      JSON.stringify(await admin`select * from ops.safety_events where member_id = ${a}`),
    ).not.toContain(PLANTED);
  });

  it("restricts a member who seems under 18", async () => {
    const a = await newMember();
    const model = new FakeModel(undefined, () => ({ category: "under_18", severity: "high" }));
    const { handler } = me({}, model);
    await events(await call(handler, a, "POST", "/coach", { message: "I am in class 9" }));
    const [profile] = await admin`select under_review from core.profiles where id = ${a}`;
    expect(profile?.under_review).toBe(true);
    const res = await call(handler, a, "POST", "/coach", { message: "hello?" });
    expect(res.status).toBe(403);
    expect((await res.json()).kind).toBe("paused");
  });

  it("keeps the day's check-in open when the safety check cannot run", async () => {
    const a = await newMember();
    const broken = new FakeModel(
      () => "unused",
      () => {
        throw new Error("down");
      },
    );
    const res = await call(me({}, broken).handler, a, "POST", "/checkins", {
      mood: 2,
      note: "A long day.",
    });
    expect(res.status).toBe(503);
    expect(await admin`select 1 from private.checkins where member_id = ${a}`).toHaveLength(0);
    const ok = await call(me({}, new FakeModel(() => "Thanks.")).handler, a, "POST", "/checkins", {
      mood: 2,
      note: "A long day.",
    });
    expect(ok.status).toBe(200);
  });

  it("saves one check-in a day with an encrypted note and reply", async () => {
    const a = await newMember();
    const { handler } = me({}, new FakeModel(() => "Thanks for checking in."));
    const res = await call(handler, a, "POST", "/checkins", {
      mood: 2,
      note: `Long day ${PLANTED}`,
    });
    expect(await res.json()).toMatchObject({
      mood: 2,
      reply: "Thanks for checking in.",
      streak: 1,
      kind: "reply",
    });
    expect((await call(handler, a, "POST", "/checkins", { mood: 4 })).status).toBe(409);
    expect((await call(handler, a, "POST", "/checkins", { mood: 9 })).status).toBe(400);

    const [row] =
      await admin`select body, coach_reply from private.checkins where member_id = ${a}`;
    expect(String(row?.body)).not.toContain(PLANTED);
    const list = await (await call(handler, a, "GET", "/checkins")).json();
    expect(list).toMatchObject({ streak: 1, doneToday: true });
    expect(list.checkins[0].note).toContain(PLANTED);

    // The coach remembers recent check-ins.
    const coachModel = new FakeModel();
    await events(await call(me({}, coachModel).handler, a, "POST", "/coach", { message: "hi" }));
    expect(coachModel.textRequests[0]?.system[2]?.text).toContain("Recent check-ins");
  });

  it("saves lesson progress", async () => {
    const a = await newMember();
    const { handler } = me();
    const [lesson] = await admin<
      { id: string }[]
    >`select id from core.lessons where position = 1 and language = 'en' and published`;
    const path = `/lessons/${lesson?.id}/progress`;
    expect((await call(handler, a, "PUT", path, { answer: `My answer ${PLANTED}` })).status).toBe(
      200,
    );
    expect((await call(handler, a, "PUT", path, { completed: true })).status).toBe(200);
    expect(
      (
        await call(handler, a, "PUT", `/lessons/${crypto.randomUUID()}/progress`, {
          completed: true,
        })
      ).status,
    ).toBe(404);
    const [row] =
      await admin`select answer, completed_at from private.lesson_progress where member_id = ${a}`;
    expect(String(row?.answer)).not.toContain(PLANTED);
    expect(row?.completed_at).not.toBeNull();
    const { progress } = await (await call(handler, a, "GET", "/lessons/progress")).json();
    expect(progress[0]).toMatchObject({ answer: `My answer ${PLANTED}`, reflection: null });
  });

  it("exports everything, only after a fresh login", async () => {
    const a = await newMember();
    const { handler } = me();
    await events(await call(handler, a, "POST", "/coach", { message: `Export me ${PLANTED}` }));
    const stale = `${a}@${fresh() - 3600}`;
    expect((await call(handler, stale, "GET", "/export")).status).toBe(403);
    const data = await (await call(handler, a, "GET", "/export")).json();
    expect(data.profile.display_name).toBe("Asha Rao");
    expect(data.coachConversations[0].messages[0].text).toContain(PLANTED);
  });

  it("shows and deletes coach memory and safety notes, for the owner only", async () => {
    const a = await newMember();
    const b = await newMember("Kabir");
    const [row] = await admin<{ id: string }[]>`
      insert into private.coach_memory (member_id, kind, content) values (${a}, 'goal', 'You want calmer Sundays') returning id`;
    await admin`insert into private.safety_notes (member_id, category) values (${a}, 'unsafe_mediation')`;
    const { handler } = me();
    const { memory } = await (await call(handler, a, "GET", "/memory")).json();
    expect(memory).toMatchObject([
      { kind: "goal", content: "You want calmer Sundays", status: "active" },
    ]);
    expect((await (await call(handler, b, "GET", "/memory")).json()).memory).toHaveLength(0);
    expect((await call(handler, b, "DELETE", `/memory/${row?.id}`)).status).toBe(404);
    expect((await call(handler, a, "DELETE", `/memory/${row?.id}`)).status).toBe(200);

    const { notes } = await (await call(handler, a, "GET", "/safety-notes")).json();
    expect(notes).toMatchObject([{ category: "unsafe_mediation" }]);
    expect((await call(handler, b, "POST", `/safety-notes/${notes[0].id}/seen`)).status).toBe(404);
    expect((await call(handler, a, "POST", `/safety-notes/${notes[0].id}/seen`)).status).toBe(200);
    expect((await (await call(handler, a, "GET", "/safety-notes")).json()).notes).toHaveLength(0);
  });

  it("rejects requests without a valid login", async () => {
    const { handler } = me({ verify: async () => null });
    expect((await call(handler, "x", "GET", "/checkins")).status).toBe(401);
  });

  function jobs(overrides: Partial<JobDeps> = {}): JobDeps {
    return {
      sql: coach,
      model: new FakeModel(),
      batch: { submit: async () => "b1", collect: async () => null },
      envelope,
      sendPush: async () => undefined,
      log: () => undefined,
      secret: "s3cret",
      now,
      ...overrides,
    };
  }

  it("learns from a quiet conversation once", async () => {
    const a = await newMember();
    const { handler } = me();
    const evs = await events(
      await call(handler, a, "POST", "/coach", { message: "I will talk to my sister this week" }),
    );
    const threadId = evs.find((e) => e.event === "thread")?.data.threadId;
    await admin`update private.coach_threads set last_message_at = now() - interval '11 minutes' where id = ${threadId}`;
    await admin`update private.coach_messages set created_at = created_at - interval '11 minutes' where thread_id = ${threadId}`;

    const model = new FakeModel(undefined, () => ({
      add: [{ kind: "commitment", content: "You will talk to your sister this week" }],
      kept: [],
      stage: "getting_serious",
    }));
    const deps = jobs({ model });
    const first = await runMemory(deps);
    expect(first.added).toBeGreaterThanOrEqual(1);
    const memory =
      await admin`select kind, content, source_thread from private.coach_memory where member_id = ${a}`;
    expect(memory).toEqual([
      {
        kind: "commitment",
        content: "You will talk to your sister this week",
        source_thread: threadId,
      },
    ]);
    const [profile] = await admin`select stage from core.profiles where id = ${a}`;
    expect(profile?.stage).toBe("getting_serious");

    // Already processed: a deleted row is not learned again.
    await admin`delete from private.coach_memory where member_id = ${a}`;
    await runMemory(deps);
    expect(await admin`select 1 from private.coach_memory where member_id = ${a}`).toHaveLength(0);
  });

  it("sends a reminder at the chosen time to members who have not checked in", async () => {
    const a = await newMember("Meera", "hi");
    const at = new Date();
    const local = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(at);
    await admin`update core.profiles set reminder_time = ${local}::time where id = ${a}`;
    const token = `ExponentPushToken[${a}]`;
    await admin`insert into core.push_tokens (member_id, token, platform) values (${a}, ${token}, 'android')`;

    const sent: PushMessage[] = [];
    const deps = jobs({ now: () => at, sendPush: async (m) => void sent.push(...m) });
    await runReminders(deps);
    const mine = sent.filter((m) => m.to === token);
    expect(mine).toEqual([
      {
        to: token,
        title: "Aapka do minute ka check-in",
        body: expect.any(String),
        data: { url: "/checkin" },
      },
    ]);

    await call(me({}, new FakeModel(() => "ok")).handler, a, "POST", "/checkins", { mood: 3 });
    sent.length = 0;
    await runReminders(deps);
    expect(sent.filter((m) => m.to === token)).toHaveLength(0);
  });

  it("writes monthly reflections through a batch", async () => {
    const a = await newMember();
    await admin`insert into private.checkins (member_id, day, mood) values (${a}, '2026-10-05', 4), (${a}, '2026-10-06', 2)`;
    await admin`select ops.set_job_state('reflections', 'null'::jsonb)`;
    const submitted: { id: string; request: TextRequest }[][] = [];
    let results: Map<string, string | null> | null = null;
    const batch: BatchRunner = {
      submit: async (requests) => (submitted.push(requests), "batch-1"),
      collect: async () => results,
    };
    const deps = jobs({ batch, now: () => new Date("2026-11-02T03:00:00Z") });

    const first = await runReflections(deps);
    expect(first.submitted).toBeGreaterThanOrEqual(1);
    const mine = submitted[0]?.find((r) => r.id === a);
    expect(mine?.request.messages[0]?.content).toContain("2026-10-05: 4/5");

    expect(await runReflections(deps)).toEqual({ submitted: 0, saved: 0 });
    results = new Map([[a, `October was steady ${PLANTED}`]]);
    expect((await runReflections(deps)).saved).toBe(1);
    const [row] =
      await admin`select period::text, body from private.reflections where member_id = ${a}`;
    expect(row?.period).toBe("2026-10-01");
    expect(String(row?.body)).not.toContain(PLANTED);
    const { reflections } = await (await call(me().handler, a, "GET", "/reflections")).json();
    expect(reflections[0].text).toContain(PLANTED);

    // Done for this month.
    expect(await runReflections(deps)).toEqual({ submitted: 0, saved: 0 });
  });

  it("protects the jobs endpoint with the shared secret", async () => {
    const handler = createJobsHandler(jobs());
    const post = (secret: string) =>
      handler(
        new Request("http://localhost/functions/v1/jobs/reminders", {
          method: "POST",
          headers: { "x-job-secret": secret },
        }),
      );
    expect((await post("wrong")).status).toBe(401);
    expect((await post("s3cret")).status).toBe(200);
  });

  it("keeps the coach service out of the shared schema", async () => {
    await expect(coach`select * from shared.spaces`).rejects.toThrow(/permission denied/);
    await expect(coach`select * from shared.topic_messages`).rejects.toThrow(/permission denied/);
  });

  it("deletes an account in one step and closes the shared space", async () => {
    const a = await newMember();
    const b = await newMember("Kabir");
    await call(me({}, new FakeModel(() => "ok")).handler, a, "POST", "/checkins", {
      mood: 3,
      note: "note",
    });
    const [row] = await admin<
      { id: string }[]
    >`insert into shared.spaces (created_by) values (${a}) returning id`;
    const space = { id: row?.id as string };
    await admin`insert into shared.space_members (space_id, member_id) values (${space.id}, ${a}), (${space.id}, ${b})`;
    await admin`insert into shared.agreements (space_id, title, body, status, accepted_a_at, accepted_b_at)
                values (${space.id}, 'Sunday calls', 'We call both families on Sunday', 'active', now(), now())`;

    const removed: string[] = [];
    const handler = createAccountHandler({
      sql: admin,
      verify: async (t) => ({
        memberId: t.split("@")[0] as string,
        issuedAt: Number(t.split("@")[1] ?? fresh()),
      }),
      removeLogin: async (id) => void removed.push(id),
      log: () => undefined,
    });
    const del = (token: string) =>
      handler(
        new Request("http://localhost/functions/v1/account", {
          method: "DELETE",
          headers: { authorization: `Bearer ${token}` },
        }),
      );

    expect((await del(`${a}@${fresh() - 3600}`)).status).toBe(403);
    expect((await del(a)).status).toBe(200);
    expect(removed).toEqual([a]);
    expect(await admin`select 1 from core.profiles where id = ${a}`).toHaveLength(0);
    expect(await admin`select 1 from private.checkins where member_id = ${a}`).toHaveLength(0);
    const [closed] =
      await admin`select status, created_by from shared.spaces where id = ${space.id}`;
    expect(closed).toEqual({ status: "closed", created_by: null });
    const agreements =
      await admin`select status from shared.agreements where space_id = ${space.id}`;
    expect(agreements).toEqual([{ status: "ended" }]);
    expect(
      await admin`select 1 from shared.space_members where space_id = ${space.id} and member_id = ${b}`,
    ).toHaveLength(1);
    expect(
      await admin`select 1 from ops.audit_log where action = 'account_deleted' and target = ${a}`,
    ).toHaveLength(1);
  });
});
