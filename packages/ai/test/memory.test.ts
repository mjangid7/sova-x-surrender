import { describe, expect, it } from "vitest";
import { FakeModel, updateMemory } from "../src/index";

describe("updateMemory", () => {
  it("drops anything already known or forgotten by the member", async () => {
    const model = new FakeModel(undefined, () => ({
      add: [
        { kind: "goal", content: "You want fewer fights about chores." },
        { kind: "fact", content: "You live with your in-laws." },
        { kind: "commitment", content: "You will ask for help on Sunday." },
      ],
      kept: [],
      stage: null,
    }));
    const result = await updateMemory(model, {
      conversation: [{ role: "user", content: "..." }],
      existing: [{ kind: "goal", content: "You want fewer fights about chores." }],
      forgotten: ["You live with your in-laws."],
    });
    expect(result?.add).toEqual([
      { kind: "commitment", content: "You will ask for help on Sunday." },
    ]);
  });
});
