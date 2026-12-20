-- RLS/role audit fixes (Phase 0 issue #5; see docs/rls-role-audit.md).
--
-- The privacy wall held at the grant/policy layer. This migration closes the
-- gaps the audit found that can be closed without new infrastructure:
-- default privileges on match/content, service_role over-grant, dead grants,
-- an unscoped invites policy, author/consent forgery via service roles, and
-- the store transaction id leaking to the partner through subscriptions.

-- 1. match/content never got the locked-down default privileges the first four
--    schemas got, so new functions there were PUBLIC-executable by Postgres
--    default and new tables got no service_role grant.
alter default privileges in schema match, content
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema match, content
  revoke all on functions from public, anon, authenticated;
revoke all on function
  match.answers_fit(core.expectation_stance, text, core.expectation_stance, text),
  match.after_report(), content.track_edit()
  from public, anon, authenticated;
-- match.record_verification is granted to service_role but service_role had no
-- usage on the match schema, so the billing-style caller could never call it.
grant usage on schema match to service_role;

-- 2. service_role held ALL (truncate/references/trigger included) on every
--    core/private/shared/ops table via default privileges. CRUD is enough for
--    the website server code and webhooks that use it.
alter default privileges in schema core, private, shared, ops
  revoke all on tables from service_role;
alter default privileges in schema core, private, shared, ops
  grant select, insert, update, delete on tables to service_role;
revoke truncate, references, trigger
  on all tables in schema core, private, shared, ops from service_role;

-- 3. Dead grants: table privileges with no policy behind them (RLS deny-all).
--    Harmless but misleading; trim each role to the commands its policies allow.
revoke select on core.push_tokens from match_service;
revoke update, delete on shared.space_members from mediator_service;
revoke update, delete on match.cities from match_service;
revoke insert, delete on match.verifications from match_service;
revoke insert, delete on match.suggestions from match_service;
revoke select, update, delete on match.reports from match_service;

-- 4. The mediator could read every invite token hash in the system
--    (using (true)). Scope it to spaces the acting member belongs to;
--    preview/accept by hash already go through security-definer functions.
drop policy "Mediator manages invites" on shared.invites;
create policy "Mediator invites in own spaces" on shared.invites
  for all to mediator_service
  using (shared.is_member(space_id)) with check (shared.is_member(space_id));

-- 5. Author/consent forgery: service-role FOR ALL policies let the mediator
--    write a topic message as the partner, record the partner's compare
--    consent, and let match_service write a message as the other side.
--    Restrictive insert policies pin authorship to the acting member
--    (null author = mediator/guide line, which the server legitimately writes).
create policy "No forged authorship" on shared.topic_messages
  as restrictive for insert to mediator_service
  with check (author_id is null or author_id = (select core.acting_member()));
create policy "No forged consent" on shared.expectation_shares
  as restrictive for insert to mediator_service
  with check (member_id = (select core.acting_member()));
create policy "No forged authorship" on match.messages
  as restrictive for insert to match_service
  with check (author_id is null or author_id = (select core.acting_member()));
create policy "No forged family link" on match.family_links
  as restrictive for insert to match_service
  with check (requester = (select core.acting_member()));

-- 6. Members could read the partner's store_transaction_id through the
--    subscriptions policy. Column grant excludes it; nothing in the app
--    reads subscriptions directly today.
revoke select on core.subscriptions from authenticated;
grant select (id, space_id, purchaser_id, plan, status, store, renews_at, updated_at)
  on core.subscriptions to authenticated;
