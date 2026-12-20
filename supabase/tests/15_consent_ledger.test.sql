-- Consent ledger (Phase 0 issue #6): default-off, append-only, owner-readable,
-- service roles have no direct access, recording is pinned to the acting member.
begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

grant usage on schema extensions to coach_service, mediator_service, match_service;

-- Static access pins ---------------------------------------------------------------
select has_table('core', 'consent_ledger', 'core.consent_ledger exists');
select ok((select relrowsecurity from pg_class
            where oid = 'core.consent_ledger'::regclass),
  'consent ledger has row-level security enabled');
select ok(has_table_privilege('authenticated', 'core.consent_ledger', 'select'),
  'members read their own consent history');
select ok(not has_table_privilege('authenticated', 'core.consent_ledger', 'insert'),
  'members cannot insert consent rows directly');
select ok(not has_table_privilege('authenticated', 'core.consent_ledger', 'update'),
  'members cannot rewrite consent history');
select ok(not has_table_privilege('authenticated', 'core.consent_ledger', 'delete'),
  'members cannot delete consent history');
select ok(not has_table_privilege('coach_service', 'core.consent_ledger', 'select'),
  'coach has no direct ledger access');
select ok(not has_table_privilege('mediator_service', 'core.consent_ledger', 'select'),
  'mediator has no direct ledger access');
select ok(not has_table_privilege('match_service', 'core.consent_ledger', 'select'),
  'match has no direct ledger access');
select ok(not has_table_privilege('coach_service', 'core.consent_current', 'select'),
  'coach cannot read the current-consent view');
select ok(not has_table_privilege('mediator_service', 'core.consent_current', 'select'),
  'mediator cannot read the current-consent view');
select ok(not has_table_privilege('match_service', 'core.consent_current', 'select'),
  'match cannot read the current-consent view');
select ok(not has_function_privilege('authenticated',
    'core.record_consent(text,text,text,text,text,uuid)', 'execute'),
  'the app records consent through the server, not directly');
select ok(has_function_privilege('coach_service',
    'core.record_consent(text,text,text,text,text,uuid)', 'execute'),
  'me function records consent');
select ok(has_function_privilege('mediator_service',
    'core.record_consent(text,text,text,text,text,uuid)', 'execute'),
  'us function records compare consent');
select ok(has_function_privilege('match_service',
    'core.record_consent(text,text,text,text,text,uuid)', 'execute'),
  'match function records family-link consent');
select ok(has_function_privilege('coach_service', 'core.list_consent_ledger(integer)', 'execute'),
  'me function lists the acting member''s history');
select ok(not has_function_privilege('mediator_service', 'core.list_consent_ledger(integer)', 'execute'),
  'mediator cannot list consent history');
select ok(not has_function_privilege('match_service', 'core.list_consent_ledger(integer)', 'execute'),
  'match cannot list consent history');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'consent_at', 'insert'),
  'members cannot fabricate profile consent timestamps');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'consent_version', 'update'),
  'members cannot fabricate profile consent versions');

-- Fixtures: A and partner B, stranger C. -------------------------------------------
insert into auth.users (id, aud, role, phone) values
  ('00000000-0000-4000-8000-0000000015a1', 'authenticated', 'authenticated', '919800000151'),
  ('00000000-0000-4000-8000-0000000015b2', 'authenticated', 'authenticated', '919800000152'),
  ('00000000-0000-4000-8000-0000000015c3', 'authenticated', 'authenticated', '919800000153');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000015a1', 'Asha15', '1994-02-02', 'married'),
  ('00000000-0000-4000-8000-0000000015b2', 'Ravi15', '1992-03-03', 'married'),
  ('00000000-0000-4000-8000-0000000015c3', 'Kiran15', '1990-04-04', 'single');

-- Default-off: no rows, nothing granted. -------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015a1","role":"authenticated"}';
select is((select count(*)::int from core.consent_current), 0,
  'a new member has no current consent rows: everything is off');
select is((select count(*)::int from core.consent_ledger), 0,
  'a new member has empty consent history');
select throws_ok($$ insert into core.consent_ledger
    (member_id, scope, grantee_type, action, version, source)
    values ('00000000-0000-4000-8000-0000000015a1', 'checkin_visibility',
            'partner', 'granted', '2026-11', 'settings') $$,
  '42501', null, 'direct consent insert is refused');
select throws_ok($$ update core.consent_ledger set action = 'granted' $$,
  '42501', null, 'consent history cannot be updated');
select throws_ok($$ delete from core.consent_ledger $$,
  '42501', null, 'consent history cannot be deleted');

-- Grant then revoke through the me function (coach_service, acting for A). ----------
set local role coach_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015a1"}';
select is((select action from core.record_consent(
    'checkin_visibility', 'granted', '2026-11', 'settings')), 'granted',
  'grant appends a granted row');
select ok(core.has_consent('00000000-0000-4000-8000-0000000015a1', 'checkin_visibility'),
  'has_consent is true after grant');
select ok((select granted from core.current_consent() where scope = 'checkin_visibility'),
  'current state is granted after grant');
select is((select action from core.record_consent(
    'checkin_visibility', 'revoked', '2026-11', 'settings')), 'revoked',
  'revoke appends a revoked row, it does not edit the grant');
select ok(not core.has_consent('00000000-0000-4000-8000-0000000015a1', 'checkin_visibility'),
  'has_consent is false after revoke');
select is((select count(*)::int from core.list_consent_ledger(200)), 2,
  'history keeps both the grant and the revocation');
select throws_ok('select * from core.consent_ledger', '42501', null,
  'coach cannot read the ledger table directly');
select throws_ok('select * from core.consent_current', '42501', null,
  'coach cannot read the current-consent view directly');

-- Owner sees history; partner sees none of it. -------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015a1","role":"authenticated"}';
select is((select count(*)::int from core.consent_ledger), 2,
  'owner reads their own consent history');
select ok(not (select granted from core.consent_current where scope = 'checkin_visibility'),
  'owner current state shows the revocation');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015b2","role":"authenticated"}';
select is((select count(*)::int from core.consent_ledger), 0,
  'partner cannot read the member''s consent history');
select is((select count(*)::int from core.consent_current), 0,
  'partner cannot read the member''s current consent');

-- Mediator records compare consent for the acting member only. ---------------------
set local role mediator_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015b2"}';
select throws_ok('select * from core.consent_ledger', '42501', null,
  'mediator cannot read the ledger table');
select throws_ok('select * from core.list_consent_ledger(200)', '42501', null,
  'mediator cannot list consent history');
select lives_ok($$ select core.record_consent(
    'expectations_compare', 'granted', '2026-11', 'us_compare', 'partner',
    '15000000-0000-4000-8000-0000000000a1') $$,
  'mediator records the acting member''s compare consent');

-- Match records family-link consent for the acting member only. --------------------
set local role match_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015c3"}';
select throws_ok('select * from core.consent_ledger', '42501', null,
  'match cannot read the ledger table');
select throws_ok('select * from core.current_consent()', '42501', null,
  'match cannot read current consent');
select lives_ok($$ select core.record_consent(
    'family_share_link', 'granted', '2026-11', 'match_family_link', 'family',
    '15000000-0000-4000-8000-0000000000e1') $$,
  'match records the acting member''s family-link consent');

-- Anon gets nothing, even with a forged sub. ---------------------------------------
set local role anon;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000015a1","role":"anon"}';
select throws_ok('select * from core.consent_ledger', '42501', null,
  'anon with a forged sub cannot read the ledger');

-- Forgery pin: recording is pinned to the acting member, whoever calls. ------------
reset role;
select is((select member_id from core.consent_ledger where scope = 'expectations_compare'),
  '00000000-0000-4000-8000-0000000015b2'::uuid,
  'compare consent was recorded for the acting member, not their partner');
select is((select member_id from core.consent_ledger where scope = 'family_share_link'),
  '00000000-0000-4000-8000-0000000015c3'::uuid,
  'family-link consent was recorded for the acting member');
select is((select string_agg(action, ',' order by seq) from core.consent_ledger
            where member_id = '00000000-0000-4000-8000-0000000015a1'),
  'granted,revoked', 'append-only order is preserved');

select * from finish();
rollback;
