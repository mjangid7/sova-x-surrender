-- The privacy wall: access rules, the two service roles, and the leak test
-- (docs/implementation/05-security-and-privacy.md, layers 1, 2 and 4).
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

-- pgTAP lives in the extensions schema, which the service roles cannot use. Let them
-- call the test functions for the length of this test (rolled back at the end).
grant usage on schema extensions to coach_service, mediator_service;

-- Three members: A and B are a couple in one space, C is a stranger.
insert into auth.users (id, aud, role, phone) values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', '919800000011'),
  ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', '919800000012'),
  ('00000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', '919800000013');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Asha', '1994-02-02', 'married'),
  ('00000000-0000-0000-0000-0000000000b1', 'Ravi', '1992-03-03', 'married'),
  ('00000000-0000-0000-0000-0000000000c1', 'Kiran', '1990-04-04', 'single');

-- A's private data, each carrying a unique phrase the partner must never see.
insert into private.coach_threads (id, member_id, summary) values
  ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'summary ZEBRA-LEAK-7731');
insert into private.coach_messages (thread_id, member_id, role, body) values
  ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'member', 'enc ZEBRA-LEAK-7731');
insert into private.checkins (member_id, day, mood, body) values
  ('00000000-0000-0000-0000-0000000000a1', current_date, 2, 'enc ZEBRA-LEAK-7731');
insert into private.coach_memory (member_id, kind, content) values
  ('00000000-0000-0000-0000-0000000000a1', 'fact', 'You told the coach ZEBRA-LEAK-7731');
insert into private.reflections (member_id, period, body) values
  ('00000000-0000-0000-0000-0000000000a1', date_trunc('month', current_date), 'enc ZEBRA-LEAK-7731');
insert into core.expectation_answers (member_id, area, stance, note) values
  ('00000000-0000-0000-0000-0000000000a1', 'money', 'i_lead', 'note ZEBRA-LEAK-7731'),
  ('00000000-0000-0000-0000-0000000000b1', 'money', 'partner_leads', null),
  ('00000000-0000-0000-0000-0000000000a1', 'household', 'shared', null),
  ('00000000-0000-0000-0000-0000000000b1', 'household', 'i_lead', null);

-- A and B share a space with a topic, a message and an agreement.
insert into shared.spaces (id, created_by) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1');
insert into shared.space_members (space_id, member_id) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1'),
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1');
insert into shared.topics (id, space_id, title, opened_by) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Weekends', '00000000-0000-0000-0000-0000000000a1');
insert into shared.topic_messages (topic_id, space_id, author_kind, author_id, body) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'member', '00000000-0000-0000-0000-0000000000a1', 'enc shared');
insert into shared.agreements (space_id, title, body) values
  ('40000000-0000-0000-0000-000000000001', 'Sundays', 'We keep Sunday mornings for us.');

-- Every table and view this role can read, scanned for the phrase.
create function pg_temp.leaks(phrase text) returns text[] language plpgsql as $$
declare t record; n integer; found text[] := '{}';
begin
  for t in select table_schema, table_name from information_schema.tables
            where table_schema in ('core', 'shared', 'private', 'ops')
              and has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'select')
  loop
    begin
      execute format('select count(*) from %I.%I x where x::text like %L', t.table_schema, t.table_name, '%' || phrase || '%') into n;
      if n > 0 then found := found || format('%I.%I', t.table_schema, t.table_name); end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  return found;
end $$;

-- 1. The owner reads their own private rows ---------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from private.coach_messages), 1, 'A reads their own coach messages');
select is((select count(*)::int from private.coach_memory), 1, 'A reads their own memory');
select is((select count(*)::int from private.checkins), 1, 'A reads their own check-in');
select throws_ok($$ insert into private.coach_messages (thread_id, member_id, role, body)
  values ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'coach', 'x') $$,
  '42501', null, 'the app cannot write coach messages, only the coach service can');
select throws_ok('select * from ops.usage_daily', '42501', null, 'the app never touches ops');

-- 2. The partner sees nothing private, and only the partner's name -----------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from private.coach_threads), 0, 'B sees none of A''s threads');
select is((select count(*)::int from private.coach_messages), 0, 'B sees none of A''s coach messages');
select is((select count(*)::int from private.checkins), 0, 'B sees none of A''s check-ins');
select is((select count(*)::int from private.coach_memory), 0, 'B sees none of A''s memory');
select is((select count(*)::int from private.reflections), 0, 'B sees none of A''s reflections');
select is((select count(*)::int from core.expectation_answers where member_id <> '00000000-0000-0000-0000-0000000000b1'), 0, 'B sees only their own expectation answers');
select is((select count(*)::int from core.profiles), 1, 'B reads only their own profile row');
select results_eq('select display_name from shared.partner', $$ values ('Asha') $$, 'B sees the partner''s name through the view');
select is((select count(*)::int from shared.topics), 1, 'B reads the shared topic');
select is((select count(*)::int from shared.agreements), 1, 'B reads the shared agreement');
select is(pg_temp.leaks('ZEBRA-LEAK-7731'), '{}'::text[], 'LEAK TEST: nothing B can read contains A''s private phrase');

-- 3. Expectations compare only after both agree -----------------------------------------
select is((select count(*)::int from shared.compare_expectations('40000000-0000-0000-0000-000000000001')), 0,
  'no comparison before either partner agrees');
insert into shared.expectation_shares (space_id, member_id) values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from shared.compare_expectations('40000000-0000-0000-0000-000000000001')), 0,
  'no comparison when only one partner agreed');
select throws_ok($$ insert into shared.expectation_shares (space_id, member_id)
  values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'B cannot agree on A''s behalf');
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into shared.expectation_shares (space_id, member_id) values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1');
-- The server mirrors each agree into the consent ledger (issue #6); the
-- comparison requires the ledger grant as well as the share rows.
reset role;
insert into core.consent_ledger (member_id, scope, grantee_type, grantee_id, action, version, source)
values ('00000000-0000-0000-0000-0000000000a1', 'expectations_compare', 'partner',
        '40000000-0000-0000-0000-000000000001', 'granted', '2026-11', 'us_compare'),
       ('00000000-0000-0000-0000-0000000000b1', 'expectations_compare', 'partner',
        '40000000-0000-0000-0000-000000000001', 'granted', '2026-11', 'us_compare');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select results_eq(
  $$ select area::text, my_stance::text, partner_stance::text, aligned from shared.compare_expectations('40000000-0000-0000-0000-000000000001') $$,
  $$ values ('money', 'partner_leads', 'i_lead', true), ('household', 'i_lead', 'shared', false) $$,
  'after both agree, the comparison shows stances and alignment');
select is(pg_temp.leaks('ZEBRA-LEAK-7731'), '{}'::text[], 'LEAK TEST: the comparison never shows A''s private note');
-- Revoking consent in settings stops the comparison even though the share
-- rows still exist.
reset role;
set local role coach_service;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select core.record_consent('expectations_compare', 'revoked', '2026-11', 'settings',
  'partner', '40000000-0000-0000-0000-000000000001');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from shared.compare_expectations('40000000-0000-0000-0000-000000000001')), 0,
  'revoking compare consent stops the comparison');

-- 4. A stranger sees nothing of the couple ------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from shared.spaces), 0, 'C sees no spaces');
select is((select count(*)::int from shared.topic_messages), 0, 'C sees no topic messages');
select is((select count(*)::int from shared.partner), 0, 'C has no partner');
select throws_ok($$ select * from shared.compare_expectations('40000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'C cannot compare a space they are not in');
select throws_ok($$ select shared.leave_space('40000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'C cannot close a space they are not in');
reset role;

-- 5. The coach service: core and private, never shared ------------------------------------
set local role coach_service;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select is((select count(*)::int from private.coach_messages), 1, 'coach service reads A''s messages when acting for A');
select lives_ok($$ insert into private.coach_messages (thread_id, member_id, role, body)
  values ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'coach', 'enc reply') $$,
  'coach service writes A''s messages');
select throws_ok('select * from shared.topic_messages', '42501', null, 'coach service cannot read shared messages');
select throws_ok('select * from shared.spaces', '42501', null, 'coach service cannot read spaces');
select throws_ok('select * from shared.agreements', '42501', null, 'coach service cannot read agreements');
select is((select count(*)::int from core.profiles), 1, 'coach service reads only the member it acts for');
select lives_ok($$ select ops.count_coach_message('00000000-0000-0000-0000-0000000000a1', 10, 20) $$,
  'coach service counts usage through the ops function');
select throws_ok($$ select private.leave_safety_note('00000000-0000-0000-0000-0000000000a1', 'unsafe_mediation') $$,
  '42501', null, 'coach service cannot leave mediator safety notes');
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select is((select count(*)::int from private.coach_messages), 0, 'coach service acting for B sees none of A''s messages');
reset role;

-- 6. The mediator service: core and shared, never private ---------------------------------
set local role mediator_service;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select throws_ok('select * from private.coach_messages', '42501', null, 'mediator cannot read coach messages');
select throws_ok('select * from private.coach_memory', '42501', null, 'mediator cannot read coach memory');
select throws_ok('select * from private.checkins', '42501', null, 'mediator cannot read check-ins');
select throws_ok('select * from private.reflections', '42501', null, 'mediator cannot read reflections');
select throws_ok('select * from private.coach_threads', '42501', null, 'mediator cannot read coach threads');
select throws_ok('select note from core.expectation_answers', '42501', null, 'mediator cannot read raw expectation answers');
select is((select count(*)::int from shared.topic_messages), 1, 'mediator reads the space it acts in');
select is(pg_temp.leaks('ZEBRA-LEAK-7731'), '{}'::text[], 'LEAK TEST: nothing the mediator can read contains A''s private phrase');
select lives_ok($$ select private.leave_safety_note('00000000-0000-0000-0000-0000000000a1', 'unsafe_mediation') $$,
  'mediator can leave a fixed safety note, the one way across the wall');
select throws_ok($$ select private.leave_safety_note('00000000-0000-0000-0000-0000000000a1', 'free text from the space') $$,
  '23514', null, 'a safety note carries only a fixed category');
select throws_ok($$ select ops.count_coach_message('00000000-0000-0000-0000-0000000000b1', 1, 1) $$,
  '42501', null, 'mediator cannot touch coach usage');
reset role;

-- 7. Space rules ---------------------------------------------------------------------------
select throws_ok($$ insert into shared.space_members (space_id, member_id)
  values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1') $$,
  '23514', 'A space has at most two members', 'a space has at most two members');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select lives_ok($$ select shared.leave_space('40000000-0000-0000-0000-000000000001') $$, 'a partner can leave');
reset role;
select is((select status::text from shared.spaces where id = '40000000-0000-0000-0000-000000000001'), 'closed',
  'leaving closes the space for both');
select is((select count(*)::int from shared.topic_messages where space_id = '40000000-0000-0000-0000-000000000001'), 0,
  'leaving deletes topic messages');

select * from finish();
rollback;
