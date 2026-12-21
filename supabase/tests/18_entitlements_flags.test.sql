-- Entitlements and feature flags (Phase 0 issue #9; PRD Q7 / FR-CM-1..4):
-- grants cannot be forged, a partner cannot read the other's grant (but is
-- entitled by a couple purchase), and every launch flag defaults off.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

grant usage on schema extensions to coach_service, mediator_service, match_service;

-- Tables, RLS and flag defaults ------------------------------------------------
select has_table('core', 'entitlements', 'core.entitlements exists');
select has_table('core', 'feature_flags', 'core.feature_flags exists');
select ok((select relrowsecurity from pg_class where oid = 'core.entitlements'::regclass),
  'entitlements has row-level security enabled');
select ok((select relrowsecurity from pg_class where oid = 'core.feature_flags'::regclass),
  'feature_flags has row-level security enabled');
select is((select string_agg(key || '=' || enabled::text, ',' order by key)
             from core.feature_flags),
  'match_enabled=false,paywall_enabled=false,us_enabled=false',
  'us, match and paywall flags all default off');
select is(core.feature_enabled('us_enabled'), false, 'us_enabled reads off');
select is(core.feature_enabled('no_such_flag'), false, 'an unknown flag fails closed');

-- Fixtures: A+B a couple, C a stranger. -----------------------------------------
insert into auth.users (id, aud, role, phone) values
  ('00000000-0000-4000-8000-0000000018a1', 'authenticated', 'authenticated', '919800000181'),
  ('00000000-0000-4000-8000-0000000018b2', 'authenticated', 'authenticated', '919800000182'),
  ('00000000-0000-4000-8000-0000000018c3', 'authenticated', 'authenticated', '919800000183');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000018a1', 'Asha18', '1994-02-02', 'married'),
  ('00000000-0000-4000-8000-0000000018b2', 'Ravi18', '1992-03-03', 'married'),
  ('00000000-0000-4000-8000-0000000018c3', 'Kiran18', '1990-04-04', 'single');
insert into shared.spaces (id, created_by) values
  ('18000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000018a1');
insert into shared.space_members (space_id, member_id) values
  ('18000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000018a1'),
  ('18000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000018b2');

-- A subscription recorded the way the billing webhook records it grants an
-- entitlement by trigger; expiry revokes it.
select core.record_subscription('00000000-0000-4000-8000-0000000018a1', 'couple',
  'active', 'play_store', 'tx-18-couple', now() + interval '30 days');
select is((select plan from core.entitlements
            where member_id = '00000000-0000-4000-8000-0000000018a1'),
  'couple', 'a recorded subscription grants an entitlement');
select ok(core.has_entitlement('00000000-0000-4000-8000-0000000018a1', 'couple'),
  'the purchaser holds the couple plan');
select ok(core.has_entitlement('00000000-0000-4000-8000-0000000018b2', 'couple'),
  'the partner is entitled by the couple purchase');
select ok(not core.has_entitlement('00000000-0000-4000-8000-0000000018c3', 'couple'),
  'a stranger is not entitled');
select ok(not core.has_entitlement('00000000-0000-4000-8000-0000000018b2', 'plus'),
  'a couple purchase does not grant Plus');
select ok(core.has_couple_plan('00000000-0000-4000-8000-0000000018b2'),
  'has_couple_plan follows the entitlement');

-- Plus is the purchaser's alone, even inside a couple.
select core.record_subscription('00000000-0000-4000-8000-0000000018a1', 'plus',
  'active', 'app_store', 'tx-18-plus', now() + interval '30 days');
select ok(core.has_entitlement('00000000-0000-4000-8000-0000000018a1', 'plus'),
  'the purchaser holds Plus');
select ok(not core.has_entitlement('00000000-0000-4000-8000-0000000018b2', 'plus'),
  'Plus does not leak to the partner');

-- Expiry ends the grant; cancellation runs to the period's end.
select core.record_subscription('00000000-0000-4000-8000-0000000018a1', 'plus',
  'cancelled', 'app_store', 'tx-18-plus', now() + interval '10 days');
select ok(core.has_entitlement('00000000-0000-4000-8000-0000000018a1', 'plus'),
  'a cancelled grant runs to the paid period end');
select core.record_subscription('00000000-0000-4000-8000-0000000018a1', 'plus',
  'expired', 'app_store', 'tx-18-plus', now() - interval '1 day');
select ok(not core.has_entitlement('00000000-0000-4000-8000-0000000018a1', 'plus'),
  'an expired grant no longer entitles');

-- Restore/transfer moves the grant to the other account.
select core.transfer_subscriptions(
  array['00000000-0000-4000-8000-0000000018a1']::uuid[],
  '00000000-0000-4000-8000-0000000018c3');
select ok(core.has_entitlement('00000000-0000-4000-8000-0000000018c3', 'couple'),
  'a transferred purchase entitles the new account');
select ok(not core.has_entitlement('00000000-0000-4000-8000-0000000018a1', 'couple'),
  'and no longer the old one');

-- Member access: own rows only, no forge, no transaction id, flags readable. ---
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000018c3","role":"authenticated"}';
select is((select count(*)::int from core.entitlements), 2,
  'a member reads their own entitlement rows');
select throws_ok('select store_transaction_id from core.entitlements', '42501', null,
  'members cannot read store transaction ids from entitlements');
select throws_ok($$ insert into core.entitlements
    (member_id, plan, status, store_transaction_id)
    values ('00000000-0000-4000-8000-0000000018c3', 'plus', 'active', 'tx-18-forged') $$,
  '42501', null, 'a member cannot forge an entitlement');
select throws_ok($$ update core.entitlements set status = 'active' $$,
  '42501', null, 'a member cannot extend an entitlement');
select throws_ok($$ delete from core.entitlements $$,
  '42501', null, 'a member cannot delete entitlement history');
select is((select count(*)::int from core.feature_flags where not enabled), 3,
  'members can read the flags and all are off');
select throws_ok($$ update core.feature_flags set enabled = true where key = 'us_enabled' $$,
  '42501', null, 'a member cannot flip a feature flag');

-- Partner B: entitled through A originally, but A's rows are not B's to read.
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000018b2","role":"authenticated"}';
select is((select count(*)::int from core.entitlements), 0,
  'a partner cannot read the other partner''s entitlement rows');

-- Anon and the service roles: no direct table access at all. -------------------
set local role anon;
select throws_ok('select * from core.entitlements', '42501', null,
  'anon cannot read entitlements');
select throws_ok('select * from core.feature_flags', '42501', null,
  'anon cannot read feature flags');
reset role;
select ok(not has_table_privilege('coach_service', 'core.entitlements', 'select'),
  'coach has no direct entitlement-table access');
select ok(not has_table_privilege('mediator_service', 'core.feature_flags', 'update'),
  'mediator cannot flip flags');
select ok(has_function_privilege('mediator_service', 'core.feature_enabled(text)', 'execute'),
  'mediator checks the us flag through the narrow function');
select ok(has_function_privilege('match_service', 'core.feature_enabled(text)', 'execute'),
  'match checks the match flag through the narrow function');
select ok(not has_function_privilege('authenticated', 'core.has_entitlement(uuid,text)', 'execute'),
  'the app cannot probe other members'' entitlements');
select ok(not has_function_privilege('authenticated', 'core.my_entitlements()', 'execute'),
  'my_entitlements is for the me function, not the app directly');
select ok(has_function_privilege('coach_service', 'core.my_entitlement_history()', 'execute'),
  'coach reads the acting member''s entitlement history for export');

select * from finish();
rollback;
