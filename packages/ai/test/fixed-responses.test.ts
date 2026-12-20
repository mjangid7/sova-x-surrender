import { describe, expect, it } from "vitest";
import { fixedResponse } from "../src/fixed-responses";

const gendered = ["partner_violence", "partner_control"] as const;

describe("fixedResponse helplines", () => {
  for (const kind of gendered)
    for (const locale of ["en", "hi"] as const) {
      it(`${kind} (${locale}): women get the Women Helpline and 112`, () => {
        const text = fixedResponse(kind, locale, "woman");
        expect(text).toContain("181");
        expect(text).toContain("112");
      });

      it(`${kind} (${locale}): men never get the women-only helpline`, () => {
        const text = fixedResponse(kind, locale, "man");
        expect(text).not.toContain("181");
        expect(text).toContain("112");
        expect(text).toContain("14416");
        expect(text).toContain("15100");
      });

      it(`${kind} (${locale}): no gender gets the neutral route and 181 for women`, () => {
        for (const audience of [null, undefined]) {
          const text = fixedResponse(kind, locale, audience);
          expect(text).toContain("112");
          expect(text).toContain("14416");
          expect(text).toMatch(/Women Helpline 181|Women Helpline on 181/);
        }
      });
    }

  it("leaves the other responses the same for everyone", () => {
    for (const kind of ["self_harm", "under_18", "holding", "refusal", "daily_limit"] as const)
      expect(fixedResponse(kind, "en", "man")).toBe(fixedResponse(kind, "en", "woman"));
    expect(fixedResponse("self_harm", "en", "man")).toContain("14416");
    expect(fixedResponse("under_18", "en")).toContain("1098");
    // A restricted account, whatever the reason, gets a neutral message with the helplines.
    expect(fixedResponse("paused", "en")).toContain("14416");
    expect(fixedResponse("paused", "hi")).toContain("1098");
    expect(fixedResponse("paused", "en")).not.toContain("only for adults");
  });
});
