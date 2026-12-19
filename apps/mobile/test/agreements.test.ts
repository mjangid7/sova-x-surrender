import { describe, expect, it } from "vitest";
import { agreementAsk, isDueForReview, reviewDaysFrom } from "../src/lib/agreements";
import type { Agreement } from "../src/lib/api/us-types";

const base: Agreement = {
  id: "a",
  topicId: null,
  title: "Phones away",
  body: "No phones at dinner.",
  status: "active",
  reviewOn: "2026-12-20",
  acceptedByMe: true,
  acceptedByPartner: true,
  createdAt: "2026-12-01T00:00:00Z",
  proposal: null,
  myReview: null,
  partnerReview: null,
};

describe("what an agreement asks of me", () => {
  it("asks for a review from the review date until I answer", () => {
    expect(agreementAsk(base, "2026-12-19")).toBeNull();
    expect(agreementAsk(base, "2026-12-20")).toBe("review");
    expect(agreementAsk({ ...base, myReview: "working" }, "2026-12-21")).toBeNull();
    expect(isDueForReview({ ...base, status: "needs_change" }, "2026-12-21")).toBe(true);
  });

  it("asks me to accept a draft or my partner's change, never my own", () => {
    expect(agreementAsk({ ...base, status: "draft", acceptedByMe: false })).toBe("accept");
    expect(agreementAsk({ ...base, status: "draft" })).toBeNull();
    const proposal = { title: "T", body: "B", reviewOn: null, byMe: false };
    expect(agreementAsk({ ...base, proposal }, "2026-12-01")).toBe("proposal");
    expect(
      agreementAsk({ ...base, proposal: { ...proposal, byMe: true } }, "2026-12-01"),
    ).toBeNull();
    expect(agreementAsk({ ...base, status: "ended" })).toBeNull();
  });

  it("keeps the review date when a change is proposed, within 7 to 90 days", () => {
    expect(reviewDaysFrom("2026-12-30", "2026-12-10")).toBe(20);
    expect(reviewDaysFrom("2026-12-11", "2026-12-10")).toBe(7);
    expect(reviewDaysFrom(null)).toBe(21);
  });
});
