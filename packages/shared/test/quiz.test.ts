import { describe, expect, it } from "vitest";
import {
  en,
  format,
  hi,
  quizAnswers,
  quizQuestions,
  summariseQuiz,
  type QuizAnswers,
} from "../src/index";
import { en as enDirect } from "../src/i18n/en";

const led = (choice: "i_lead" | "partner_leads" | "shared", non_negotiable = false) => ({
  choice,
  non_negotiable,
});

const base: QuizAnswers = {
  money: led("shared"),
  career: led("shared"),
  children: led("shared"),
  household: led("shared"),
  in_laws: led("i_lead"),
  big_decisions: led("partner_leads", true),
  emotional_needs: { choice: "space_first", non_negotiable: true },
};

describe("quiz", () => {
  it("has seven questions, one per area", () => {
    expect(quizQuestions).toHaveLength(7);
  });

  it("summarises the style and counts", () => {
    expect(summariseQuiz(base)).toEqual({
      style: "partnership",
      shared_areas: 4,
      lead_areas: 1,
      partner_areas: 1,
      non_negotiables: 2,
      emotional: "space_first",
    });
  });

  it("picks steady leader, trusting partner and balanced", () => {
    const all = (c: "i_lead" | "partner_leads") => ({
      ...base,
      money: led(c),
      career: led(c),
      children: led(c),
      household: led(c),
    });
    expect(summariseQuiz(all("i_lead")).style).toBe("steady_leader");
    expect(summariseQuiz(all("partner_leads")).style).toBe("trusting_partner");
    expect(
      summariseQuiz({ ...base, money: led("i_lead"), career: led("partner_leads") }).style,
    ).toBe("balanced");
  });

  it("rejects an emotional answer in a led area", () => {
    expect(
      quizAnswers.safeParse({ ...base, money: { choice: "talk_now", non_negotiable: false } })
        .success,
    ).toBe(false);
  });
});

describe("translations", () => {
  const keys = (o: object, prefix = ""): string[] =>
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
    );

  it("Hinglish has every English key", () => {
    expect(keys(hi).sort()).toEqual(keys(enDirect).sort());
  });

  it("keeps the same placeholders in both languages", () => {
    const placeholders = (o: object): Record<string, string[]> =>
      Object.fromEntries(
        keys(o).map((k) => {
          const v = k
            .split(".")
            .reduce<unknown>((acc, p) => (acc as Record<string, unknown>)[p], o);
          return [k, (String(v).match(/\{\w+\}/g) ?? []).sort()];
        }),
      );
    expect(placeholders(hi)).toEqual(placeholders(en));
  });

  it("formats placeholders", () => {
    expect(format("{current} of {total}", { current: 2, total: 7 })).toBe("2 of 7");
    expect(format("Hi {name}", {})).toBe("Hi {name}");
  });
});
