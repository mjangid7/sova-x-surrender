import { describe, expect, it } from "vitest";
import { assertLegalDetails, legalDetails, legalPlaceholders } from "../lib/legal";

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

  it("names every placeholder still to fill, and fails closed on them", () => {
    expect(legalPlaceholders({})).toEqual([
      "LEGAL_ENTITY_NAME",
      "LEGAL_ADDRESS",
      "GRIEVANCE_OFFICER_NAME",
      "GRIEVANCE_OFFICER_EMAIL",
    ]);
    expect(() => assertLegalDetails({})).toThrow(/still placeholders in production/);
    // A bracketed value set by hand is still a placeholder.
    expect(() =>
      assertLegalDetails({
        LEGAL_ENTITY_NAME: "[company name, once registered]",
        LEGAL_ADDRESS: "1 Example Street, Bengaluru",
        GRIEVANCE_OFFICER_NAME: "A. Officer",
        GRIEVANCE_OFFICER_EMAIL: "grievance@example.com",
      }),
    ).toThrow(/LEGAL_ENTITY_NAME/);
  });

  it("passes once every detail is real", () => {
    const env = {
      LEGAL_ENTITY_NAME: "Example Pvt Ltd",
      LEGAL_ADDRESS: "1 Example Street, Bengaluru",
      GRIEVANCE_OFFICER_NAME: "A. Officer",
      GRIEVANCE_OFFICER_EMAIL: "grievance@example.com",
    };
    expect(legalPlaceholders(env)).toEqual([]);
    expect(() => assertLegalDetails(env)).not.toThrow();
  });
});
