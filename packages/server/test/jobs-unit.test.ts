/**
 * Reminder-job gating without a database (Phase 1 honesty sweep): the Us
 * reminders (agreement reviews, weekly couple check-ins) deep-link into Us,
 * so they must not fire — or even be queried, since due_agreement_reviews
 * marks agreements reminded as it selects them — while us_enabled is off.
 * The check-in reminder is a Me surface and always runs. The database
 * behaviour is in db.test.ts / us.test.ts.
 */
import { describe, expect, it } from "vitest";
import { runReminders, type JobDeps, type PushMessage, type Sql } from "../src";

function reminders(usEnabled: boolean) {
  const queries: string[] = [];
  const due = [{ member_id: "m1", language: "en", token: "ExponentPushToken[m1]" }];
  const sql = (async (strings: TemplateStringsArray) => {
    const query = strings.join("?");
    queries.push(query);
    if (query.includes("feature_enabled")) return [{ enabled: usEnabled }];
    return due;
  }) as unknown as Sql;
  const sent: PushMessage[] = [];
  const deps = {
    sql,
    sendPush: async (messages: PushMessage[]) => void sent.push(...messages),
    now: () => new Date("2026-12-23T06:00:00Z"),
  } as unknown as JobDeps;
  return { deps, queries, sent };
}

describe("runReminders Us gating", () => {
  it("sends only the check-in reminder while us_enabled is off", async () => {
    const { deps, queries, sent } = reminders(false);
    const result = await runReminders(deps);
    expect(result).toEqual({ sent: 1, reviews: 0, weekly: 0 });
    expect(sent.map((m) => m.data?.url)).toEqual(["/checkin"]);
    // The Us queries never ran, so no agreement was marked reminded.
    expect(queries.some((q) => q.includes("due_agreement_reviews"))).toBe(false);
    expect(queries.some((q) => q.includes("due_weekly_checkins"))).toBe(false);
  });

  it("sends the Us reminders once us_enabled is on", async () => {
    const { deps, sent } = reminders(true);
    const result = await runReminders(deps);
    expect(result).toEqual({ sent: 1, reviews: 1, weekly: 1 });
    expect(sent.map((m) => m.data?.url)).toEqual(["/checkin", "/us", "/us/weekly"]);
  });
});
