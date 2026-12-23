import "server-only";

/**
 * Who runs SOVA, for the privacy policy, terms and grievance page. Set these in the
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

/** The environment variables behind each legal detail, for error messages. */
const LEGAL_ENV = {
  entity: "LEGAL_ENTITY_NAME",
  address: "LEGAL_ADDRESS",
  officerName: "GRIEVANCE_OFFICER_NAME",
  officerEmail: "GRIEVANCE_OFFICER_EMAIL",
} as const;

/**
 * The legal details still showing a bracketed placeholder, as the environment
 * variables that would fill them. A value the operator set to bracketed text
 * counts too: either way the page would ship a placeholder.
 */
export function legalPlaceholders(env: Record<string, string | undefined> = process.env): string[] {
  const details = legalDetails(env);
  return (Object.keys(LEGAL_ENV) as (keyof typeof LEGAL_ENV)[])
    .filter((field) => /^\[.*\]$/.test(details[field].trim()))
    .map((field) => LEGAL_ENV[field]);
}

/**
 * Fail closed in production: a deploy must not ship privacy, terms or
 * grievance pages with bracketed placeholders where the company and the
 * grievance officer belong. Wired into `readConfig` (lib/config.ts), where
 * the other production requirements are checked; local and test runs keep
 * the visible placeholders.
 */
export function assertLegalDetails(env: Record<string, string | undefined> = process.env): void {
  const missing = legalPlaceholders(env);
  if (missing.length)
    throw new Error(
      `Legal details are still placeholders in production; set ${missing.join(", ")}`,
    );
}
