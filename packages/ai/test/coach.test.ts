import { describe, expect, it } from "vitest";
import {
  coachModelFor,
  coachReply,
  coachRequest,
  FakeModel,
  type CoachInput,
  type SafetyResult,
} from "../src/index";

const input: CoachInput = {
  member: {
    firstName: "Asha",
    stage: "couple",
    locale: "en",
    expectations: "Shares money; leads on household",
    memory: [{ kind: "commitment", content: "You will thank your husband once a day this week." }],
  },
  summary: null,
  history: [],
  message: "We had the same fight about chores again.",
};

const safe = (category: SafetyResult["category"] = "none"): SafetyResult => ({
  category,
  severity: category === "none" ? "none" : "high",
});

describe("coachReply", () => {
  it("runs the safety check, then streams a reply", async () => {
    const model = new FakeModel(
      () => "That sounds tiring. What happened?",
      () => safe(),
    );
    const pieces: string[] = [];
    const outcome = await coachReply(model, input, (d) => pieces.push(d));
    expect(outcome).toMatchObject({ kind: "reply", text: "That sounds tiring. What happened?" });
    expect(pieces.join("")).toBe("That sounds tiring. What happened?");
    expect(model.jsonRequests[0]?.model).toBe("claude-haiku-5-5");
    expect(model.textRequests[0]?.model).toBe("claude-opus-5-5");
    expect(model.textRequests[0]?.effort).toBe("low");
  });

  it("never calls the coach model when the message is flagged", async () => {
    const model = new FakeModel(
      () => "should not be called",
      () => safe("partner_violence"),
    );
    const outcome = await coachReply(model, input);
    expect(outcome.kind).toBe("fixed");
    expect(outcome.text).toContain("181");
    expect(outcome).toMatchObject({ stopCoaching: true });
    expect(model.textRequests).toHaveLength(0);
  });

  it("fails closed with the holding message when the check errors twice", async () => {
    const model = new FakeModel(
      () => "should not be called",
      () => new Error("overloaded"),
    );
    const outcome = await coachReply(model, input);
    expect(outcome).toMatchObject({ kind: "fixed", reason: "safety_error" });
    expect(model.jsonRequests).toHaveLength(2);
    expect(model.textRequests).toHaveLength(0);
  });

  it("turns a refusal into the fixed safe response, never an error", async () => {
    const model = new FakeModel(
      () => ({ refusal: true }),
      () => safe(),
    );
    const outcome = await coachReply(model, {
      ...input,
      member: { ...input.member, locale: "hi" },
    });
    expect(outcome).toMatchObject({ kind: "fixed", reason: "refusal" });
    expect(outcome.text).toMatch(/madad/);
  });
});

describe("coachRequest", () => {
  it("keeps everything per-member below the cache boundary", () => {
    const request = coachRequest(input);
    const cacheIndex = request.system.findIndex((b) => b.cache);
    const above = request.system
      .slice(0, cacheIndex + 1)
      .map((b) => b.text)
      .join("\n");
    const below = request.system
      .slice(cacheIndex + 1)
      .map((b) => b.text)
      .join("\n");
    expect(above).not.toContain("Asha");
    expect(above).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(below).toContain("Asha");
    expect(below).toContain("thank your husband");
  });

  it("sends at most the last 20 messages", () => {
    const history = Array.from({ length: 30 }, (_, i) => ({
      role: (i % 2 ? "assistant" : "user") as "user" | "assistant",
      content: `m${i}`,
    }));
    const request = coachRequest({ ...input, history });
    expect(request.messages).toHaveLength(21);
    expect(request.messages[0]?.content).toBe("m10");
  });
});

describe("coachModelFor", () => {
  it("puts free members on the free route and couples on the plan on the paid model", () => {
    expect(coachModelFor(false)).toBe("coach.free");
    expect(coachModelFor(true)).toBe("claude-opus-5-5");
  });

  it("is used by the coach when given", async () => {
    const model = new FakeModel(
      () => "Okay.",
      () => safe(),
    );
    await coachReply(model, { ...input, model: coachModelFor(false) });
    expect(model.textRequests[0]?.model).toBe("coach.free");
  });

  it("tells a man about men's routes, not the women-only helpline", async () => {
    const model = new FakeModel(
      () => "should not be called",
      () => safe("partner_control"),
    );
    const outcome = await coachReply(model, {
      ...input,
      member: { ...input.member, gender: "man" },
    });
    expect(outcome.text).not.toContain("181");
    expect(outcome.text).toContain("14416");
  });
});
