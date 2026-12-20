import { describe, expect, it } from "vitest";
import {
  checkinReply,
  FakeModel,
  reflectionRequest,
  summariseConversation,
  type MemberContext,
} from "../src";

const member: MemberContext = {
  firstName: "Asha",
  stage: "getting_to_know",
  locale: "en",
  expectations: null,
  memory: [],
  recentCheckins: [{ day: "2026-11-14", mood: 2, note: "Tired after a fight" }],
};

describe("checkinReply", () => {
  it("replies briefly with the check-in task below the cache boundary", async () => {
    const model = new FakeModel(
      () => "Thanks for checking in. What would make today a little lighter?",
    );
    const out = await checkinReply(model, { member, mood: 3, note: "Work stress" });
    expect(out.kind).toBe("reply");
    const request = model.textRequests[0];
    expect(request?.system[1]?.cache).toBe(true);
    expect(request?.system[2]?.text).toContain("daily check-in");
    expect(request?.system[2]?.text).toContain("Tired after a fight");
    expect(request?.messages[0]?.content).toContain("Today I feel okay");
  });

  it("uses the model it is given, for the free route", async () => {
    const model = new FakeModel(() => "Glad you checked in.");
    await checkinReply(model, { member, mood: 4, note: null, model: "coach.free" });
    expect(model.textRequests[0]?.model).toBe("coach.free");
  });

  it("skips the safety check when there is no note", async () => {
    const model = new FakeModel(() => "Glad to hear it.");
    await checkinReply(model, { member, mood: 5, note: null });
    expect(model.jsonRequests).toHaveLength(0);
  });

  it("returns the fixed response when the note is flagged", async () => {
    const model = new FakeModel(
      () => "should not be called",
      () => ({ category: "self_harm", severity: "high" }),
    );
    const out = await checkinReply(model, { member, mood: 1, note: "I can't go on" });
    expect(out.kind).toBe("fixed");
    expect(out.text).toContain("14416");
    expect(model.textRequests).toHaveLength(0);
  });
});

describe("summariseConversation", () => {
  it("keeps the previous summary when there is nothing to fold in", async () => {
    expect(await summariseConversation(new FakeModel(), { previous: "So far", older: [] })).toBe(
      "So far",
    );
  });

  it("returns the new summary", async () => {
    const model = new FakeModel(undefined, () => ({
      summary: "The member wants to talk to their parents.",
    }));
    const out = await summariseConversation(model, {
      previous: null,
      older: [{ role: "user", content: "My parents..." }],
    });
    expect(out).toBe("The member wants to talk to their parents.");
  });
});

describe("reflectionRequest", () => {
  it("includes moods and kept commitments but no ids", () => {
    const request = reflectionRequest({
      member,
      month: "2026-10",
      moods: [{ day: "2026-10-01", mood: 4 }],
      memory: [{ kind: "commitment", content: "You will call your sister", status: "kept" }],
    });
    const text = request.messages[0]?.content ?? "";
    expect(text).toContain("2026-10-01: 4/5");
    expect(text).toContain("Commitments kept:\n- commitment: You will call your sister");
    expect(request.job).toBe("reflection");
  });
});
