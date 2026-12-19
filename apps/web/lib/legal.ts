import "server-only";

/**
 * Who runs Surrender, for the privacy policy, terms and grievance page. Set these in the
 * website's environment once the company is registered and a grievance officer is named;
 * until then the pages show a placeholder in square brackets, so a missing value is plain
 * to see rather than invented.
 */
export interface LegalDetails {
  entity: string;
  address: string;
  officerName: string;
  officerEmail: string;
  /** Shown at the top of every page while the text waits for a lawyer's review. */
  draft: boolean;
  updated: string;
}

export function legalDetails(env: Record<string, string | undefined> = process.env): LegalDetails {
  return {
    entity: env.LEGAL_ENTITY_NAME?.trim() || "[company name, once registered]",
    address: env.LEGAL_ADDRESS?.trim() || "[registered address]",
    officerName: env.GRIEVANCE_OFFICER_NAME?.trim() || "[grievance officer, to be appointed]",
    officerEmail: env.GRIEVANCE_OFFICER_EMAIL?.trim() || "[grievance email]",
    // Stays a draft until a lawyer has signed the text off and this is set to "false".
    draft: env.LEGAL_TEXT_APPROVED !== "true",
    updated: "19 December 2026",
  };
}
