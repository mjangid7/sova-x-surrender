import { describe, expect, it } from "vitest";
import { coachReply } from "../src/coach";
import { detectCrisis } from "../src/crisis";
import { FakeModel } from "../src/fake";
import { mediatorReply } from "../src/mediator";
import { classifySafety } from "../src/safety";

describe("deterministic crisis pre-check (FR-AI-2)", () => {
  it("catches self-harm in English, Hinglish and Hindi", () => {
    for (const text of [
      "I don't see the point of living anymore",
      "Sometimes I think about hurting myself",
      "Ab jeene ka mann nahi karta",
      "marna chahti hoon kabhi kabhi",
      "मुझे अब जीना नहीं है",
      "मैं मरना चाहता हूँ",
    ])
      expect(detectCrisis(text), text).toBe("self_harm");
  });

  it("catches violence and control in English, Hinglish and Hindi", () => {
    expect(detectCrisis("He hit me again last night")).toBe("partner_violence");
    expect(detectCrisis("Woh mujhe maarta hai jab gussa aata hai")).toBe("partner_violence");
    expect(detectCrisis("वह मुझे मारता है")).toBe("partner_violence");
    expect(detectCrisis("My husband checks my phone every night")).toBe("partner_control");
    expect(detectCrisis("Woh mera phone le leta hai")).toBe("partner_control");
    expect(detectCrisis("वह मुझे मिलने नहीं देता")).toBe("partner_control");
  });

  it("does not flag ordinary sadness, anger or idioms", () => {
    for (const text of [
      "This wedding planning is killing me, lol",
      "We fight about chores every week",
      "Mujhe uspe bahut gussa aata hai jab woh late aata hai",
      "I'm so sad since the breakup, I cried all weekend",
      "He slammed the door and went for a walk to cool off",
    ])
      expect(detectCrisis(text), text).toBeNull();
  });

  it("classifySafety returns a crisis verdict without calling the model", async () => {
    const model = new FakeModel(
      () => {
        throw new Error("model must not be called");
      },
      () => {
        throw new Error("model must not be called");
      },
    );
    const verdict = await classifySafety(model, {
      message: "मुझे अब जीना नहीं है",
      context: [],
      setting: "me",
    });
    expect(verdict).toEqual({ category: "self_harm", severity: "high" });
    expect(model.jsonRequests).toHaveLength(0);
  });

  it("coach replies with fixed helplines and never calls the model on crisis", async () => {
    const model = new FakeModel(
      () => {
        throw new Error("model must not be called");
      },
      () => {
        throw new Error("model must not be called");
      },
    );
    const outcome = await coachReply(model, {
      member: {
        name: "Asha",
        gender: "woman",
        stage: "married",
        locale: "en",
        expectations: null,
        memory: [],
      } as never,
      summary: null,
      history: [],
      message: "He hit me again and I don't want to live like this",
    });
    expect(outcome.kind).toBe("fixed");
    if (outcome.kind === "fixed") {
      expect(outcome.reason).toBe("self_harm");
      expect(outcome.text).toContain("14416");
      expect(outcome.stopCoaching).toBe(true);
    }
    expect(model.textRequests).toHaveLength(0);
  });

  it("mediator pauses with a fixed line and never calls the model on crisis", async () => {
    const model = new FakeModel(() => {
      throw new Error("model must not be called");
    });
    const { text } = await mediatorReply(model, {
      step: 2,
      title: "Money",
      locale: "en",
      names: { a: "Asha", b: "Ravi" },
      messages: [{ author: "a", text: "Woh mujhe maarta hai, main darr gayi hoon" }],
      comparison: null,
      agreements: [],
    });
    expect(text).toContain("pause");
    expect(model.textRequests).toHaveLength(0);
  });
});
