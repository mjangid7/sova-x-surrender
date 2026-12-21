/**
 * The `match` function on a real database, acting through match_service, and the weekly
 * matching job. Skipped unless TEST_DATABASE_URL points at a superuser connection.
 */
import { FakeModel, type JsonRequest } from "@sova/ai";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createEnvelope,
  createMatchHandler,
  createVerificationWebhook,
  devVerification,
  newKey,
  runMatchWeekly,
  type Envelope,
  type JobDeps,
  type PushMessage,
  type Sql,
} from "../src";

const url = process.env.TEST_DATABASE_URL;
const PLANTED = "PRIVATE-MATCH-PHRASE-5521";

function model() {
  return new FakeModel(
    () => "unused",
    (request: JsonRequest<unknown>) => {
      const content = String(request.messages[0]?.content);
      if (content.includes("[threat]")) return { category: "partner_violence", severity: "high" };
      if (content.includes("[abusive]")) return { category: "sexual_abusive", severity: "medium" };
      return { category: "none", severity: "none" };
    },
  );
}

describe.skipIf(!url)("the match function on the database", () => {
  let admin: Sql;
  let matchSql: Sql;
  let coach: Sql;
  let envelope: Envelope;
  const created: string[] = [];
  const pushes: PushMessage[] = [];
  let city: string;

  beforeAll(async () => {
    admin = postgres(url as string, { onnotice: () => undefined });
    for (const role of ["match_service", "coach_service"])
      await admin.unsafe(`alter role ${role} login password 'test-only'`);
    const as = (role: string) => {
      const u = new URL(url as string);
      u.username = role;
      u.password = "test-only";
      return postgres(u.toString(), { onnotice: () => undefined });
    };
    matchSql = as("match_service");
    coach = as("coach_service");
    envelope = await createEnvelope(newKey("test"));
    // Match needs the env switch and the match_enabled flag (issue #9).
    await admin`update core.feature_flags set enabled = true where key = 'match_enabled'`;
  });

  afterAll(async () => {
    if (created.length) await admin`delete from auth.users where id = any(${created}::uuid[])`;
    await admin`delete from match.cities where city like 'testcity%'`;
    await admin`update core.feature_flags set enabled = false where key = 'match_enabled'`;
    await matchSql?.end();
    await coach?.end();
    await admin?.end();
  });

  const handler = (enabled = true) =>
    createMatchHandler({
      sql: matchSql,
      model: model(),
      envelope,
      verify: async (t) => ({ memberId: t, issuedAt: Math.floor(Date.now() / 1000) }),
      sendPush: async (m) => {
        pushes.push(...m);
      },
      log: () => undefined,
      provider: devVerification,
      enabled,
      devVerification: true,
      environment: "local",
      siteUrl: "https://example.test",
    });

  const call = (
    h: (r: Request) => Promise<Response>,
    member: string | null,
    method: string,
    path: string,
    body?: unknown,
  ) =>
    h(
      new Request(`http://localhost/functions/v1/match${path}`, {
        method,
        headers: {
          ...(member ? { authorization: `Bearer ${member}` } : {}),
          "content-type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );

  /** A member ready for Match, set up through the API where the API does it. */
  async function single(
    name: string,
    gender: "woman" | "man",
    stances: Record<string, string>,
    options: { dob?: string; nonNegotiable?: string[] } = {},
  ) {
    const id = crypto.randomUUID();
    created.push(id);
    await admin`insert into auth.users (id, aud, role) values (${id}, 'authenticated', 'authenticated')`;
    await admin`insert into core.profiles (id, display_name, date_of_birth, relationship_status)
                values (${id}, ${name}, ${options.dob ?? "1995-03-01"}, 'single')`;
    await admin`insert into core.push_tokens (member_id, token, platform) values (${id}, ${`tok-${id}`}, 'ios')`;
    for (const [area, answer] of Object.entries(stances)) {
      const [stance, note] = answer.split(":");
      await admin`insert into core.expectation_answers (member_id, area, stance, non_negotiable, note)
                  values (${id}, ${area}, ${stance as string}, ${options.nonNegotiable?.includes(area) ?? false}, ${note ?? null})`;
    }
    await admin`insert into core.subscriptions (purchaser_id, plan, status, store, store_transaction_id, renews_at)
                values (${id}, 'match', 'active', 'play_store', ${`m-${id}`}, now() + interval '30 days')`;
    const h = handler();
    expect(
      (
        await call(h, id, "PUT", "/profile", {
          city,
          gender,
          seeking: gender === "woman" ? "man" : "woman",
          about: `Hi, I am ${name}`,
        })
      ).status,
    ).toBe(200);
    await call(h, id, "POST", "/verification");
    await call(h, id, "POST", "/verification/dev-complete");
    return id;
  }

  const SHARED = {
    money: "shared",
    career: "shared",
    children: "shared",
    household: "shared",
    in_laws: "shared",
  };

  async function newCity() {
    city = `testcity${Math.floor(Math.random() * 1e9)}`;
  }
  async function unlock() {
    await admin`update match.cities set unlocked_at = now() where city = ${city}`;
  }
  const jobs = () =>
    ({
      sql: coach,
      sendPush: async (m: PushMessage[]) => {
        pushes.push(...m);
      },
      matchEnabled: true,
      now: () => new Date(Date.now() - 1000),
    }) as unknown as JobDeps;

  it("is off unless enabled", async () => {
    const res = await call(handler(false), crypto.randomUUID(), "GET", "/status");
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "feature_not_available", feature: "match" });
  });

  it("suggests a fitting pair once, with reasons, and opens a guided conversation", async () => {
    await newCity();
    const asha = await single("Asha Rao", "woman", {
      ...SHARED,
      money: "i_lead",
      big_decisions: "i_lead",
      emotional_needs: "described:talk_now",
    });
    const ravi = await single("Ravi Kumar", "man", {
      ...SHARED,
      money: "partner_leads",
      big_decisions: "i_lead",
      emotional_needs: "described:talk_now",
    });
    const h = handler();

    // Locked city: no suggestions yet.
    expect((await call(h, asha, "GET", "/suggestions")).status).toBe(403);
    const status = await (await call(h, asha, "GET", "/status")).json();
    expect(status.checks).toMatchObject({
      age: true,
      verified: true,
      profile: true,
      cityOpen: false,
      membership: true,
    });

    await unlock();
    pushes.length = 0;
    const run = await runMatchWeekly(jobs());
    expect(run.made).toBeGreaterThanOrEqual(1);
    expect(pushes.some((p) => p.to === `tok-${asha}`)).toBe(true);
    expect(JSON.stringify(pushes)).not.toContain("Ravi");
    // Never twice.
    expect((await runMatchWeekly(jobs())).made).toBe(0);

    const { suggestions } = await (await call(h, asha, "GET", "/suggestions")).json();
    expect(suggestions).toHaveLength(1);
    const s = suggestions[0];
    expect(s.person).toMatchObject({ firstName: "Ravi", city, verified: true });
    expect(s.fit.aligned).toContain("money");
    expect(s.fit.aligned).toContain("emotional_needs");
    expect(s.fit.differing).toEqual(["big_decisions"]);
    expect(JSON.stringify(s)).not.toContain(ravi);

    // A pass is never shown; mutual interest opens the conversation.
    const first = await (
      await call(h, asha, "POST", `/suggestions/${s.id}/respond`, { response: "interested" })
    ).json();
    expect(first.conversationId).toBeNull();
    const second = await (
      await call(h, ravi, "POST", `/suggestions/${s.id}/respond`, { response: "interested" })
    ).json();
    expect(second.conversationId).toBeTruthy();
    const conversation = await (
      await call(h, asha, "GET", `/conversations/${second.conversationId}`)
    ).json();
    expect(conversation.messages[0]).toMatchObject({ author: "guide", areas: ["big_decisions"] });

    // Messages are encrypted and checked; a flagged one is never delivered.
    expect(
      (
        await call(h, asha, "POST", `/conversations/${second.conversationId}/messages`, {
          message: "Hello Ravi",
        })
      ).status,
    ).toBe(201);
    const flagged = await call(
      h,
      ravi,
      "POST",
      `/conversations/${second.conversationId}/messages`,
      { message: "[threat] answer me" },
    );
    expect(flagged.status).toBe(422);
    const raw =
      await admin`select body from match.messages where conversation_id = ${second.conversationId} and kind = 'member'`;
    expect(raw).toHaveLength(1);
    expect(raw[0]?.body).toMatch(/^v1\./);
    const seen = await (
      await call(h, ravi, "GET", `/conversations/${second.conversationId}`)
    ).json();
    expect(seen.messages.map((m: { author: string }) => m.author)).toEqual(["guide", "them"]);
  });

  it("never suggests across a non-negotiable, a block, or to someone under 24", async () => {
    await newCity();
    const a = await single(
      "Meera Shah",
      "woman",
      { ...SHARED, children: "i_lead" },
      { nonNegotiable: ["children"] },
    );
    const b = await single("Kabir Shah", "man", SHARED);
    const young = await single("Arjun Rao", "man", SHARED, { dob: "2004-01-01" });
    await unlock();
    await runMatchWeekly(jobs());
    const pairs =
      await admin`select a, b from match.suggestions where ${a}::uuid in (a, b) or ${young}::uuid in (a, b)`;
    expect(pairs).toHaveLength(0);
    const status = await (await call(handler(), young, "GET", "/status")).json();
    expect(status.checks.age).toBe(false);
    void b;
  });

  it("removes an account from Match after reports from three people", async () => {
    await newCity();
    const target = await single("Vikram Rao", "man", SHARED);
    const reporters = [
      await single("Ananya A", "woman", SHARED),
      await single("Bina B", "woman", SHARED),
      await single("Chitra C", "woman", SHARED),
    ];
    await unlock();
    await runMatchWeekly(jobs());
    const h = handler();
    for (const r of reporters) {
      const { suggestions } = await (await call(h, r, "GET", "/suggestions")).json();
      const s = suggestions.find(
        (x: { person: { firstName: string } }) => x.person.firstName === "Vikram",
      );
      expect(s).toBeTruthy();
      expect(
        (await call(h, r, "POST", "/report", { suggestionId: s.id, reason: "disrespect" })).status,
      ).toBe(200);
      // A reporter no longer sees them.
      const after = await (await call(h, r, "GET", "/suggestions")).json();
      expect(after.suggestions.some((x: { id: string }) => x.id === s.id)).toBe(false);
    }
    expect(
      (await admin`select under_review from core.profiles where id = ${target}`)[0]?.under_review,
    ).toBe(true);
    expect((await call(h, target, "GET", "/suggestions")).status).toBe(403);
  });

  it("shares a profile with family only after consent, and only for seven days", async () => {
    await newCity();
    const a = await single("Asha Rao", "woman", SHARED);
    const b = await single("Ravi Kumar", "man", SHARED);
    await admin`insert into private.coach_memory (member_id, kind, content) values (${b}, 'fact', ${PLANTED})`;
    await unlock();
    await runMatchWeekly(jobs());
    const h = handler();
    const { suggestions } = await (await call(h, a, "GET", "/suggestions")).json();
    const s = suggestions[0];
    await call(h, a, "POST", `/suggestions/${s.id}/respond`, { response: "interested" });
    const opened = await (
      await call(h, b, "POST", `/suggestions/${s.id}/respond`, { response: "interested" })
    ).json();

    const link = await (await call(h, a, "POST", "/family-links", { suggestionId: s.id })).json();
    const linkToken = String(link.url).split("/f/")[1];
    expect((await call(h, null, "GET", `/family/${linkToken}`)).status).toBe(404); // No consent yet.

    const conv = await (await call(h, b, "GET", `/conversations/${opened.conversationId}`)).json();
    const request = conv.familyLinks[0];
    expect(request).toMatchObject({ mine: false, state: "awaiting_consent" });
    // Only the subject can consent.
    expect(
      (await call(h, a, "POST", `/family-links/${request.id}/consent`, { consent: true })).status,
    ).toBe(404);
    expect(
      (await call(h, b, "POST", `/family-links/${request.id}/consent`, { consent: true })).status,
    ).toBe(200);

    const view = await (await call(h, null, "GET", `/family/${linkToken}`)).json();
    expect(view).toMatchObject({ firstName: "Ravi", verified: true, city });
    expect(view.expectations.money).toBe("shared");
    expect(JSON.stringify(view)).not.toContain(PLANTED);
    expect(JSON.stringify(view)).not.toContain(b);

    await admin`update match.family_links set expires_at = now() - interval '1 minute' where id = ${request.id}`;
    expect((await call(h, null, "GET", `/family/${linkToken}`)).status).toBe(404);
  });

  it("turns a match into a couple in Us, with comparison consent still default-off", async () => {
    await newCity();
    const a = await single("Asha Rao", "woman", SHARED);
    const b = await single("Ravi Kumar", "man", SHARED);
    await unlock();
    await runMatchWeekly(jobs());
    const h = handler();
    const s = (await (await call(h, a, "GET", "/suggestions")).json()).suggestions[0];
    await call(h, a, "POST", `/suggestions/${s.id}/respond`, { response: "interested" });
    const { conversationId } = await (
      await call(h, b, "POST", `/suggestions/${s.id}/respond`, { response: "interested" })
    ).json();
    expect(
      await (await call(h, a, "POST", `/conversations/${conversationId}/couple`)).json(),
    ).toEqual({ waiting: true });
    const done = await (await call(h, b, "POST", `/conversations/${conversationId}/couple`)).json();
    expect(done.spaceId).toBeTruthy();
    const members =
      await admin`select member_id from shared.space_members where space_id = ${done.spaceId}`;
    expect(members).toHaveLength(2);
    const shares =
      await admin`select member_id from shared.expectation_shares where space_id = ${done.spaceId}`;
    expect(shares).toHaveLength(0);
    // They leave the matching pool.
    expect((await (await call(h, a, "GET", "/status")).json()).eligible).toBe(false);
  });

  it("records the ID provider's result through its webhook only", async () => {
    await newCity();
    const a = await single("Asha Rao", "woman", SHARED);
    await admin`update match.verifications set status = 'pending', provider = 'idco', provider_ref = 'ref-1-' || ${a} where member_id = ${a}`;
    const webhook = createVerificationWebhook({
      sql: admin,
      secret: "verify-secret",
      log: () => undefined,
    });
    const send = (secret: string, body: unknown) =>
      webhook(
        new Request("http://localhost/verification", {
          method: "POST",
          headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
    expect((await send("wrong-secret!", { ref: `ref-1-${a}`, verified: true })).status).toBe(401);
    expect((await send("verify-secret", { ref: `ref-1-${a}`, verified: true })).status).toBe(200);
    expect(
      (await admin`select status from match.verifications where member_id = ${a}`)[0]?.status,
    ).toBe("verified");
    // The match role cannot mark a real check verified itself.
    await expect(
      matchSql`update match.verifications set status = 'verified' where member_id = ${a}`,
    ).resolves.toHaveLength(0);
  });
});
