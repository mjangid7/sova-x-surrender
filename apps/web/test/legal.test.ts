import { describe, expect, it } from "vitest";
import { legalDetails } from "../lib/legal";

describe("legal details", () => {
  it("shows plain placeholders and a draft notice until the details are set", () => {
    const d = legalDetails({});
    expect(d.officerName).toMatch(/^\[.*\]$/);
    expect(d.officerEmail).toMatch(/^\[.*\]$/);
    expect(d.draft).toBe(true);
  });

  it("uses the configured details and drops the notice only once approved", () => {
    const d = legalDetails({
      LEGAL_ENTITY_NAME: "Example Pvt Ltd",
      GRIEVANCE_OFFICER_NAME: "A. Officer",
      GRIEVANCE_OFFICER_EMAIL: "grievance@example.com",
      LEGAL_TEXT_APPROVED: "true",
    });
    expect(d).toMatchObject({ entity: "Example Pvt Ltd", officerName: "A. Officer", draft: false });
  });
});
