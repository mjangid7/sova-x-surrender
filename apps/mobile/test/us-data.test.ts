import { describe, expect, it } from "vitest";
import { LocalUsApi } from "../src/lib/api/us-local";
import { parseIndiaDateTime } from "../src/lib/dates";
import type { KeyValueStore } from "../src/lib/storage";

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("LocalUsApi", () => {
  it("takes a couple from an invitation to an agreement in force", async () => {
    const api = new LocalUsApi(memoryStore(), "member", 0);
    expect((await api.getSpace()).space).toBeNull();
    const invite = await api.createInvite();
    expect(invite.ok).toBe(true);
    const changes: number[] = [];
    api.subscribe("x", () => changes.push(1));

    let streamed = "";
    const opened = await api.openTopic(
      { title: "Weekends", message: "I miss my friends." },
      (d) => {
        streamed += d;
      },
    );
    expect(opened).toMatchObject({ ok: true, step: 3, turn: "me" });
    expect(streamed).toContain("Meera");
    const topicId = opened.ok ? opened.topicId : "";

    // Free couples: one mediated conversation a month.
    const second = await api.openTopic({ title: "Money", message: "Savings." }, () => undefined);
    expect(second).toMatchObject({ ok: false, error: { error: "plan_required", limit: "topics" } });

    await api.sendTopicMessage(topicId, "Fair.", () => undefined);
    const last = await api.sendTopicMessage(topicId, "Option 1.", () => undefined);
    expect(last).toMatchObject({ ok: true, step: 5 });
    const agreementId = last.ok ? (last.agreementId as string) : "";
    expect((await api.agreementAction(agreementId, "accept")).ok).toBe(true);
    const space = await api.getSpace();
    expect(space.agreements[0]?.status).toBe("active");
    expect(space.topics[0]?.status).toBe("agreed");
    expect(changes.length).toBeGreaterThan(0);
  });

  it("keeps the weekly check-in for the couple plan", async () => {
    const api = new LocalUsApi(memoryStore(), "member", 0);
    await api.createInvite();
    expect(await api.getWeekly()).toMatchObject({ ok: false, error: { limit: "weekly" } });
    await api.setPlan(true);
    await api.answerWeekly({ wentWell: "a", adjust: "b", tryNext: "c" });
    const weekly = await api.getWeekly();
    expect(weekly.ok && weekly.value.partner).toBeTruthy();
  });

  it("sends one appreciation a day", async () => {
    const api = new LocalUsApi(memoryStore(), "member", 0);
    await api.createInvite();
    expect(await api.sendAppreciation("Thank you")).toEqual({ ok: true });
    expect(await api.sendAppreciation("Again")).toMatchObject({ ok: false });
  });
});

describe("parseIndiaDateTime", () => {
  it("reads India time", () => {
    expect(parseIndiaDateTime("22-11-2026 20:30")?.toISOString()).toBe("2026-11-22T15:00:00.000Z");
  });
  it("rejects impossible dates", () => {
    expect(parseIndiaDateTime("31-02-2026 10:00")).toBeNull();
    expect(parseIndiaDateTime("tomorrow")).toBeNull();
  });
});
