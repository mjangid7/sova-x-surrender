import { describe, expect, it } from "vitest";
import {
  FakeModel,
  draftAgreement,
  mediatorFixed,
  mediatorFixedForBoth,
  mediatorReply,
  type MediationInput,
} from "../src/index";

const input: MediationInput = {
  step: 2,
  title: "Weekend plans",
  locale: "en",
  names: { a: "Asha", b: "Ravi" },
  messages: [
    { author: "a", text: "We never see my friends." },
    { author: "b", text: "I just want one quiet day." },
  ],
  comparison: "Social life: Asha wants weekends out, Ravi wants them at home",
  agreements: ["Sunday mornings are phone-free"],
};

describe("mediator", () => {
  it("sends shared content only, with both names and the step task", async () => {
    const model = new FakeModel(() => "Asha, Ravi, thank you both.");
    const deltas: string[] = [];
    const { text } = await mediatorReply(model, input, (d) => deltas.push(d));
    expect(text).toBe("Asha, Ravi, thank you both.");
    expect(deltas.join("")).toBe(text);
    const request = model.textRequests[0];
    expect(request?.job).toBe("mediator");
    const system = request?.system.map((b) => b.text).join("\n") ?? "";
    expect(system).toContain("Partners: Asha (opened this topic) and Ravi");
    expect(system).toContain("Sunday mornings are phone-free");
    const prompt = String(request?.messages[0]?.content);
    expect(prompt).toContain("Asha: We never see my friends.");
    expect(prompt).toContain("Ravi: I just want one quiet day.");
    expect(prompt).not.toContain("{A}");
  });

  it("drafts a valid agreement and rejects an invalid one", async () => {
    const good = new FakeModel(undefined, () => ({
      agreed: true,
      title: "Alternate weekends",
      body: "Asha plans one Saturday out; Ravi keeps Sunday quiet.",
      reviewInDays: 21,
    }));
    expect(await draftAgreement(good, { ...input, step: 5 })).toMatchObject({ reviewInDays: 21 });
    const bad = new FakeModel(undefined, () => ({
      agreed: true,
      title: "",
      body: "x",
      reviewInDays: 400,
    }));
    expect(await draftAgreement(bad, { ...input, step: 5 })).toBeNull();
    const notYet = new FakeModel(undefined, () => ({
      agreed: false,
      title: "t",
      body: "b",
      reviewInDays: 14,
    }));
    expect(await draftAgreement(notYet, { ...input, step: 5 })).toBeNull();
  });

  it("uses fixed lines in both languages", () => {
    expect(mediatorFixed("rephrase", "en", { name: "Asha", other: "Ravi" })).toContain(
      "Asha, could you",
    );
    expect(mediatorFixed("pause", "hi")).toMatch(/rokte/);
  });

  it("speaks to each partner in their own language when they differ", async () => {
    const same = new FakeModel(() => "ok");
    await mediatorReply(same, input);
    expect(same.textRequests[0]?.system.map((b) => b.text).join("\n")).toContain(
      "Usual language: English",
    );
    const mixed = new FakeModel(() => "ok");
    await mediatorReply(mixed, { ...input, partnerLocale: "hi" });
    const system = mixed.textRequests[0]?.system.map((b) => b.text).join("\n") ?? "";
    expect(system).toContain("Asha usually writes in English and Ravi in Hinglish");
    expect(system).not.toContain("Usual language");
  });

  it("gives a shared fixed line in both languages only when they differ", () => {
    expect(mediatorFixedForBoth("draft", ["en", "en"])).toBe(mediatorFixed("draft", "en"));
    const both = mediatorFixedForBoth("draft", ["en", "hi"]);
    expect(both).toContain(mediatorFixed("draft", "en"));
    expect(both).toContain(mediatorFixed("draft", "hi"));
  });
});
