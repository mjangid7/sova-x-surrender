import { describe, expect, it } from "vitest";
import { summariseQuiz, type QuizAnswers } from "@surrender/shared";
import { MemoryStore } from "../lib/store/memory";

const answers: QuizAnswers = {
  money: { choice: "shared", non_negotiable: false },
  career: { choice: "shared", non_negotiable: false },
  children: { choice: "shared", non_negotiable: false },
  household: { choice: "shared", non_negotiable: false },
  in_laws: { choice: "i_lead", non_negotiable: false },
  big_decisions: { choice: "shared", non_negotiable: false },
  emotional_needs: { choice: "talk_now", non_negotiable: false },
};

const person = {
  age: 30,
  city: "Pune",
  headline_variant: "b",
  language: "en" as const,
  result_code: null,
};

describe("MemoryStore funnel", () => {
  it("tracks a partnered sign-up, their invite, and the invited partner", async () => {
    const s = new MemoryStore();
    await s.recordEvent("landing_view", "visitor-1", "b");
    await s.recordEvent("landing_view", "visitor-1", "b");
    await s.recordEvent("quiz_start", "visitor-1", "b");
    await s.saveQuizResult({
      share_code: "share-code-1",
      visitor_id: "visitor-1",
      headline_variant: "b",
      answers,
      summary: summariseQuiz(answers),
      display_name: "Asha",
    });
    await s.recordEvent("quiz_complete", "visitor-1", "b");

    const asha = await s.addSignup({
      ...person,
      contact: "asha@example.com",
      gender: "woman",
      relationship: "partnered",
      invite_code: null,
      result_code: "share-code-1",
    });
    if (!asha) throw new Error("expected a sign-up id");
    expect(
      await s.addSignup({
        ...person,
        contact: "ASHA@example.com",
        gender: "woman",
        relationship: "single",
        invite_code: null,
      }),
    ).toBeNull();

    await s.createInvite(asha, "invite-code-1");
    expect(await s.openInvite("invite-code-1")).toEqual({ exists: true, inviterName: "Asha" });
    expect(await s.openInvite("missing-code")).toEqual({ exists: false, inviterName: null });

    await s.addSignup({
      ...person,
      contact: "+919800000000",
      gender: "man",
      relationship: "partnered",
      invite_code: "invite-code-1",
    });

    const since = new Date(Date.now() - 1000);
    expect(await s.gate1(since)).toEqual({
      signups: 2,
      quiz_starts: 1,
      quiz_completions: 1,
      partnered_signups: 2,
      partnered_who_invited: 1,
      invites_sent: 1,
      invited_signups: 1,
      women: 1,
    });
    expect(await s.headlines(since)).toEqual([{ headline_variant: "b", views: 1, signups: 2 }]);
  });
});
