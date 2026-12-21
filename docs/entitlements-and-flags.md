# Entitlements, feature flags and free limits

Phase 0 issue #9, implementing PRD Q7 / FR-CM-1..4 and the phasing gates
(§4.2–4.4). Free beta now; charging starts when Us opens (Phase 2). The
model is built and enforced today so no surface can open by accident and no
limit depends on the app behaving.

## Plans and grants

Plans are `free`, `plus` (SOVA Plus, solo), `couple` (one subscription
unlocks both partners) and `match` (Match premium, Phase 4). Free is the
absence of a live grant; it never has a row.

`core.entitlements` is the server-side source of truth. Rows are synced by
trigger from `core.subscriptions`, which only the RevenueCat webhook writes
(through `core.record_subscription` / `core.transfer_subscriptions`, service
role). So grant, revoke and expire are subscription status changes:

| RevenueCat event | Subscription status | Entitlement |
|---|---|---|
| `INITIAL_PURCHASE`, `RENEWAL`, `UNCANCELLATION`, `PRODUCT_CHANGE`, `NON_RENEWING_PURCHASE` | `active` | granted |
| `BILLING_ISSUE` | `grace` | granted (grace period) |
| `CANCELLATION` | `cancelled` | granted until the paid period ends |
| `EXPIRATION`, `SUBSCRIPTION_PAUSED`, `REFUND` | `expired` | ended |
| `TRANSFER` | purchaser changes | grant moves to the new account |

The plan comes from the event's `entitlement_ids` (`plus` / `couple` /
`match`), falling back to the product id. Replayed events are idempotent:
the store transaction id is the key. A live grant is active/grace honoured
three days past renewal (late store events) or cancelled before period end —
the rule the couple plan always had, now in `core.entitlement_is_live`.

Access rules (pgTAP `18_entitlements_flags.test.sql`):

- A member reads only their own entitlement rows, without the store
  transaction id. There is no insert/update/delete grant: grants cannot be
  forged or extended from the app.
- A partner cannot read the other partner's rows. The couple plan still
  entitles both: `core.has_entitlement(member, 'couple')` and
  `core.my_entitlements()` reveal the plan and its end date (source
  `partner`), never who paid or any payment detail (FR-CM-4). Plus and Match
  are the purchaser's alone.
- Service roles have no direct table access; they call the narrow
  security-definer functions (`core.feature_enabled`,
  `core.has_entitlement`, `core.my_entitlements`, `core.all_feature_flags`).

`GET /me/entitlements` is the check API: the member's plan (couple beats
plus beats free), live grants, the launch flags, and today's coach usage
against their limit. The app reads it to hide gated surfaces honestly;
enforcement never depends on the app.

## Feature flags

`core.feature_flags` holds `us_enabled`, `match_enabled` and
`paywall_enabled`, all **default off**. Members may read them; only the
service role (operations) may flip one:

```sql
update core.feature_flags set enabled = true, updated_at = now()
 where key = 'us_enabled';
```

Enforcement is server-side and fails closed (unknown key, missing row or a
database error all read as off):

- `us` function: every route refuses `403 {error: "feature_not_available",
  feature: "us"}` until `us_enabled` is on — invites included.
- `match` function and the weekly Match job: need both the `MATCH_ENABLED`
  environment kill-switch **and** `match_enabled`.
- The app hides the Us tab and Us routes (deep links redirect), hides Match
  unless the build switch and the server flag are both on, shows an honest
  "Us isn't open yet" on invite links, and shows no purchase buttons until
  `paywall_enabled` is on. There is no Plus purchase flow yet (Phase 2).

Flip a flag only when its phase gate is met (Us: leak tests + paywall
ready; Match: layered verification + safety review). Flipping back closes
the surface again immediately; data is untouched.

## Free-tier limits

Numbers live in `FREE_LIMITS` / `PAID_LIMITS` in `@sova/shared`
(FR-CM-3, proposed starting point — tune with beta data). Daily check-in
and core Learn are free; the coach is capped.

| Limit | Free | Plus / Couple | Enforced |
|---|---|---|---|
| Coach messages/day (Asia/Kolkata) | 5 (`COACH_DAILY_LIMIT`) | 60 (`COACH_PLAN_DAILY_LIMIT`) | `me` coach, counter `ops.usage_daily` |
| Mediated Us topics/month | 1 | unlimited | `us` topics |
| Agreements in force | 3 | unlimited | `us` agreements |
| Weekly check-in | — | included | `us` rhythm |

Refusals are clear: coach returns `429` with
`{kind: "daily_limit", error: "limit_reached", limit: "coach_messages",
limitValue, used, remaining: 0, resets}`; Us limits return `402
{error: "plan_required", limit, limitValue, used, remaining: 0}` (the app's
existing copy keys off `plan_required`).

**Crisis responses are never paywalled or counted** (FR-CM-3): a message the
deterministic crisis detector catches always reaches the fixed helpline
response, even with the day's coach limit spent or the account paused, and
does not increment the counter. AI budget caps (issue #8) sit underneath
these limits and are unchanged.

## Deferred to Phase 2

Plus/couple purchase and restore surfaces, RevenueCat production
configuration (offerings `plus`/`couple`/`match`), pricing, grace-period and
refund testing in store sandboxes, and any web payments. The entitlement
check API and webhook mapping are ready for them.
