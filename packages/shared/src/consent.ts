import { z } from "zod";
import { uuid } from "./ids";

/**
 * The consent ledger contract (PRD Q6 / FR-CO-1). Every share is its own
 * explicit, revocable opt-in and the default state is always off: a scope with
 * no ledger row, or whose latest row is a revocation, is not granted.
 *
 * `privacy_terms` is the onboarding privacy-promise/terms acceptance. It is
 * recorded in the ledger like every other consent, but it is not a sharing
 * toggle: revoking it is an account-deletion conversation, not a switch.
 * The contextual scopes (`expectations_compare`, `photo_reveal`,
 * `family_share_link`) are granted in context, against a specific space,
 * member or link (`granteeId`); the rest are standing shares the member can
 * toggle in settings.
 */
export const consentScopes = [
  "privacy_terms",
  "checkin_visibility",
  "cycle_empathy_cues",
  "partner_coach_cues",
  "expectations_profile_share",
  "expectations_compare",
  "photo_reveal",
  "family_share_link",
] as const;
export const consentScope = z.enum(consentScopes);
export type ConsentScope = z.infer<typeof consentScope>;

/** Standing shares shown as toggles in settings. Everything else is contextual. */
export const toggleableConsentScopes = [
  "checkin_visibility",
  "cycle_empathy_cues",
  "partner_coach_cues",
  "expectations_profile_share",
] as const satisfies readonly ConsentScope[];
export type ToggleableConsentScope = (typeof toggleableConsentScopes)[number];

export const consentGranteeTypes = ["sova", "partner", "partner_coach", "match", "family"] as const;
export const consentGranteeType = z.enum(consentGranteeTypes);
export type ConsentGranteeType = z.infer<typeof consentGranteeType>;

/** Who each scope is shared with when the member does not name a specific grantee. */
export const consentGranteeForScope: Record<ConsentScope, ConsentGranteeType> = {
  privacy_terms: "sova",
  checkin_visibility: "partner",
  cycle_empathy_cues: "partner",
  partner_coach_cues: "partner_coach",
  expectations_profile_share: "partner",
  expectations_compare: "partner",
  photo_reveal: "match",
  family_share_link: "family",
};

export const consentActions = ["granted", "revoked"] as const;
export const consentAction = z.enum(consentActions);
export type ConsentAction = z.infer<typeof consentAction>;

/** Where a consent decision was made. Closed list, so history stays readable. */
export const consentSources = [
  "onboarding",
  "settings",
  "cycle",
  "us_compare",
  "match_family_link",
  "match_photo_reveal",
  "migration_profile_consent",
] as const;
export const consentSource = z.enum(consentSources);
export type ConsentSource = z.infer<typeof consentSource>;

/** Bump when the privacy promise, terms or a share's wording changes. */
export const CONSENT_VERSION = "2026-11";

const consentVersion = z.string().trim().min(1).max(20);

/** One append-only ledger row, as the API returns it. */
export const consentEntry = z.object({
  id: uuid,
  scope: consentScope,
  granteeType: consentGranteeType,
  granteeId: uuid.nullable(),
  action: consentAction,
  version: consentVersion,
  source: consentSource,
  createdAt: z.string(),
});
export type ConsentEntry = z.infer<typeof consentEntry>;

/** The latest row per scope/grantee: `granted` is the only thing enforcement reads. */
export const consentState = consentEntry.extend({ granted: z.boolean() });
export type ConsentState = z.infer<typeof consentState>;

export const consentLedger = z.object({
  current: z.array(consentState),
  history: z.array(consentEntry),
});
export type ConsentLedger = z.infer<typeof consentLedger>;

/** Body of POST /me/consent/:scope/grant and .../revoke. */
export const consentChange = z.object({
  version: consentVersion.default(CONSENT_VERSION),
  source: consentSource.default("settings"),
  granteeType: consentGranteeType.optional(),
  granteeId: uuid.nullable().optional(),
});
export type ConsentChange = z.infer<typeof consentChange>;

/**
 * Current state for a scope/grantee from a ledger response. No row means off:
 * default-off is the absence of a grant, never a stored default.
 */
export function isConsentGranted(
  current: readonly ConsentState[],
  scope: ConsentScope,
  granteeId: string | null = null,
): boolean {
  return current.some((row) => row.scope === scope && row.granteeId === granteeId && row.granted);
}
