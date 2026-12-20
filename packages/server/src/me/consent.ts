import {
  consentChange,
  consentGranteeForScope,
  consentScope,
  type ConsentEntry,
  type ConsentLedger,
  type ConsentScope,
  type ConsentState,
} from "@sova/shared";
import { asMember, type TransactionSql } from "../db";
import { errors, json } from "../http";
import type { MeDeps } from "./deps";

interface ConsentRow {
  id: string;
  scope: ConsentScope;
  grantee_type: ConsentEntry["granteeType"];
  grantee_id: string | null;
  action: ConsentEntry["action"];
  version: string;
  source: ConsentEntry["source"];
  created_at: Date | string;
}

const entryOf = (row: ConsentRow): ConsentEntry => ({
  id: row.id,
  scope: row.scope,
  granteeType: row.grantee_type,
  granteeId: row.grantee_id,
  action: row.action,
  version: row.version,
  source: row.source,
  createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
});

/**
 * The acting member's ledger through the narrow database functions. The `me`
 * connection (coach_service) has no direct access to the ledger table; these
 * functions are pinned to the acting member in the database.
 */
export async function loadConsentLedger(
  tx: TransactionSql,
  maxRows: number | null = 200,
): Promise<ConsentLedger> {
  const current = await tx<(ConsentRow & { granted: boolean })[]>`
    select * from core.current_consent()`;
  const history = await tx<ConsentRow[]>`
    select * from core.list_consent_ledger(${maxRows})`;
  return {
    current: current.map((row): ConsentState => ({ ...entryOf(row), granted: row.granted })),
    history: history.map(entryOf),
  };
}

/** GET /me/consent: current state (absence means off) and recent history. */
export async function getConsent(deps: MeDeps, memberId: string): Promise<Response> {
  const ledger = await asMember(deps.sql, memberId, (tx) => loadConsentLedger(tx));
  return json(ledger);
}

/**
 * POST /me/consent/:scope/grant and .../revoke. Both append a ledger row;
 * revoking never edits or deletes the grant it reverses.
 */
export async function changeConsent(
  deps: MeDeps,
  memberId: string,
  scopeInput: string,
  granted: boolean,
  input: unknown,
): Promise<Response> {
  const scope = consentScope.safeParse(scopeInput);
  const parsed = consentChange.safeParse(input ?? {});
  if (!scope.success || !parsed.success) return errors.invalid();
  // Privacy/terms acceptance is recorded at onboarding; it is not a toggle.
  // Withdrawing it means deleting the account, not flipping a switch.
  if (scope.data === "privacy_terms" && !granted) return errors.invalid();
  const granteeType = parsed.data.granteeType ?? consentGranteeForScope[scope.data];
  const entry = await asMember(deps.sql, memberId, async (tx) => {
    const [row] = await tx<ConsentRow[]>`
      select * from core.record_consent(
        ${scope.data}, ${granted ? "granted" : "revoked"}, ${parsed.data.version},
        ${parsed.data.source}, ${granteeType}, ${parsed.data.granteeId ?? null}::uuid)`;
    return row ? entryOf(row) : null;
  });
  if (!entry) return json({ error: "server_error" }, 500);
  deps.log("consent_changed", { scope: scope.data, action: entry.action, source: entry.source });
  return json({ entry, granted }, granted ? 201 : 200);
}
