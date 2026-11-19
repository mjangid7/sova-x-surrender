/**
 * The state document and the coach agent gateway. The pure helpers always run; the rest
 * runs against a real database (TEST_DATABASE_URL, as in db.test.ts).
 */
import { FakeModel } from "@surrender/ai";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ageOn,
  cacheKey,
  createEnvelope,
  createMeHandler,
  newKey,
  personalFrom,
  type AgentMember,
  type Envelope,
  type MeDeps,
  type Sql,
} from "../src";

const member: AgentMember = {
  gender: "woman",
  age: 29,
  stage: "dating",
  situation: "complicated",
  kids: false,
  needs: ["trust", "clarity"],
};

describe("state and agent helpers", () => {
  it("reads personalisation out of the state document, ignoring anything unexpected", () => {
    expect(
      personalFrom({ gender: "man", lifeStage: { situation: "divorced", kids: true } }),
    ).toEqual({ gender: "man", situation: "divorced", kids: true });
    expect(personalFrom({ gender: "other", lifeStage: { situation: "pirate" } })).toEqual({
      gender: null,
      situation: null,
      kids: false,
    });
    expect(personalFrom({})).toEqual({ gender: null, situation: null, kids: false });
  });

  it("keys the shared cache by profile pattern only, in five-year bands", () => {
    const key = cacheKey("questions", member);
    expect(key).toBe("questions:woman:25:complicated:-:clarity+trust:any");
    expect(cacheKey("questions", { ...member, age: 27, needs: ["clarity", "trust"] })).toBe(key);
    expect(cacheKey("story", member, "trust")).toBe(
      "story:woman:25:complicated:-:clarity+trust:trust",
    );
  });

  it("works out age on a date", () => {
    expect(ageOn("1995-04-02", new Date("2026-04-01T12:00:00Z"))).toBe(30);
    expect(ageOn("1995-04-02", new Date("2026-04-02T12:00:00Z"))).toBe(31);
  });
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("state and agent gateway on the database", () => {
  let admin: Sql;
  let coach: Sql;
  let envelope: Envelope;
  const created: string[] = [];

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
    await admin`delete from ops.ai_cache where key like 'questions:%' or key like 'story:%'`;
    await coach?.end();
    await admin?.end();
  });

  async function newMember(): Promise<string> {
    const id = crypto.randomUUID();
    created.push(id);
    await admin`insert into auth.users (id, aud, role, phone)
                values (${id}, 'authenticated', 'authenticated', ${`91${Math.floor(Math.random() * 1e10)}`})`;
    await admin`insert into core.profiles (id, display_name, date_of_birth, relationship_status)
                values (${id}, 'Asha Rao', '1995-04-02', 'single')`;
    return id;
  }

  function handler(overrides: Partial<MeDeps> = {}) {
    return createMeHandler({
      sql: coach,
      model: new FakeModel(),
      envelope,
      verify: async (token) => ({ memberId: token, issuedAt: Math.floor(Date.now() / 1000) }),
      log: () => undefined,
      dailyLimit: 20,
      ...overrides,
    });
  }

  const call = (
    h: (r: Request) => Promise<Response>,
    who: string,
    method: string,
    path: string,
    body?: unknown,
  ) =>
    h(
      new Request(`http://localhost/functions/v1/me${path}`, {
        method,
        headers: { authorization: `Bearer ${who}`, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );

  it("saves the state encrypted, refuses a stale save, and copies personalisation to the profile", async () => {
    const a = await newMember();
    const h = handler();
    expect(await (await call(h, a, "GET", "/state")).json()).toMatchObject({
      version: 0,
      data: null,
    });

    const data = {
      gender: "woman",
      lifeStage: { situation: "engaged", kids: true },
      note: "SECRET-9921",
    };
    const first = await call(h, a, "PUT", "/state", { baseVersion: 0, data });
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ version: 1 });

    const [row] = await admin<
      { body: string }[]
    >`select body from private.app_state where member_id = ${a}`;
    expect(row?.body).not.toContain("SECRET-9921");
    const [profile] =
      await admin`select gender, situation, has_kids from core.profiles where id = ${a}`;
    expect(profile).toEqual({ gender: "woman", situation: "engaged", has_kids: true });

    const second = await call(h, a, "PUT", "/state", {
      baseVersion: 1,
      data: { ...data, note: "two" },
    });
    expect(await second.json()).toMatchObject({ version: 2 });
    const stale = await call(h, a, "PUT", "/state", {
      baseVersion: 1,
      data: { note: "old phone" },
    });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ current: { version: 2, data: { note: "two" } } });

    const read = await (await call(h, a, "GET", "/state")).json();
    expect(read).toMatchObject({ version: 2, data: { note: "two" } });

    // Another member can't see it.
    const b = await newMember();
    expect(await (await call(h, b, "GET", "/state")).json()).toMatchObject({
      version: 0,
      data: null,
    });
  });

  it("refuses an oversized document", async () => {
    const a = await newMember();
    const res = await call(handler(), a, "PUT", "/state", {
      baseVersion: 0,
      data: { big: "x".repeat(300 * 1024) },
    });
    expect(res.status).toBe(413);
  });

  it("calls the agent with the profile from the database, then serves the next member like them from the cache", async () => {
    const a = await newMember();
    await admin`update core.profiles set gender = 'man', situation = 'divorced', has_kids = true where id = ${a}`;
    const sent: { url: string; auth: string | null; body: Record<string, unknown> }[] = [];
    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push({
        url: String(input),
        auth: new Headers(init?.headers).get("authorization"),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      });
      return new Response(JSON.stringify({ questions: ["Q1", "Q2", "Q3"], source: "model" }), {
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
    const h = handler({
      agent: {
        url: "http://agent.test",
        secret: "s3cret",
        dailyCalls: 5,
        cacheDays: 30,
        fetch: fakeFetch,
      },
    });

    const needs = ["trust"];
    await admin`delete from ops.ai_cache where key like 'questions:man:%'`;
    const first = await (await call(h, a, "POST", "/agent/questions", { needs })).json();
    expect(first).toEqual({ questions: ["Q1", "Q2", "Q3"], source: "model" });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("http://agent.test/coach/questions");
    expect(sent[0]?.auth).toBe("Bearer s3cret");
    expect(sent[0]?.body.member).toMatchObject({
      gender: "man",
      situation: "divorced",
      kids: true,
      stage: "exploring",
      needs,
    });
    expect(JSON.stringify(sent[0]?.body)).not.toContain(a);

    const b = await newMember();
    await admin`update core.profiles set gender = 'man', situation = 'divorced', has_kids = true where id = ${b}`;
    const second = await (await call(h, b, "POST", "/agent/questions", { needs })).json();
    expect(second).toEqual({ questions: ["Q1", "Q2", "Q3"], source: "cache" });
    expect(sent).toHaveLength(1);
  });

  it("falls back when the agent is not set up, fails, or the member is over the daily limit", async () => {
    const a = await newMember();
    const none = handler();
    expect(await (await call(none, a, "POST", "/agent/reply", { message: "hi" })).json()).toEqual({
      fallback: true,
      reason: "not_configured",
    });

    const broken = handler({
      agent: {
        url: "http://agent.test",
        secret: "s",
        dailyCalls: 1,
        cacheDays: 30,
        fetch: (async () => new Response("{}", { status: 502 })) as typeof fetch,
      },
    });
    expect(
      await (await call(broken, a, "POST", "/agent/reply", { message: "hi" })).json(),
    ).toMatchObject({
      fallback: true,
      reason: "daily_limit",
    });
    const b = await newMember();
    expect(
      await (await call(broken, b, "POST", "/agent/reply", { message: "hi" })).json(),
    ).toMatchObject({
      fallback: true,
      reason: "agent_failed",
    });
    expect((await call(broken, b, "POST", "/agent/reply", {})).status).toBe(400);
  });

  it("includes the state in the export", async () => {
    const a = await newMember();
    const h = handler();
    await call(h, a, "PUT", "/state", { baseVersion: 0, data: { goal: "walk daily" } });
    const exported = await (await call(h, a, "GET", "/export")).json();
    expect(exported.appState.data).toEqual({ goal: "walk daily" });
  });
});
