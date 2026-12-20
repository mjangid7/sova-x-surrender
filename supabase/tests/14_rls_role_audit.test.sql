-- RLS/role audit (Phase 0 issue #5, docs/rls-role-audit.md): every schema in
-- the RLS sweep, live match_service, extended leak scan across all roles,
-- coach/mediator/match wall edges the earlier files never exercised, and the
-- fixes in 20261221000000_rls_role_audit.sql pinned down.
begin;
create extension if not exists pgtap with schema extensions;
select plan(70);

grant usage on schema extensions to coach_service, mediator_service, match_service;

-- Static pins -------------------------------------------------------------------
-- The sweep in 00_schemas misses match and content; cover all six schemas.
select is(
  (select count(*)::int
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('core', 'private', 'shared', 'ops', 'match', 'content')
      and c.relkind = 'r' and not c.relrowsecurity),
  0, 'every table in all six schemas has row-level security enabled');
-- Tables with no policy are the intentional deny-alls, and only those.
select is(
  (select string_agg(n.nspname || '.' || c.relname, ',' order by n.nspname, c.relname)
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('core', 'private', 'shared', 'ops', 'match', 'content')
      and c.relkind = 'r'
      and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  'content.items,content.revisions,core.quiz_results,core.site_events,core.waitlist,'
    || 'core.waitlist_invites,ops.ai_cache,ops.ai_spend_daily,ops.audit_log,'
    || 'ops.idempotency_keys,'
    || 'ops.job_state,ops.otp_attempts,ops.rate_hits,ops.safety_events,ops.usage_daily',
  'only the intentional deny-all tables have no policy');
select ok(not has_table_privilege('service_role', 'private.coach_messages', 'truncate'),
  'service_role cannot truncate private tables');
select ok(has_table_privilege('service_role', 'private.coach_messages', 'select'),
  'service_role keeps CRUD on private tables');
select ok(has_schema_privilege('service_role', 'match', 'usage'),
  'service_role can reach match.record_verification');
select ok(not has_function_privilege('public',
    'match.answers_fit(core.expectation_stance,text,core.expectation_stance,text)', 'execute'),
  'answers_fit is not public-executable');
select ok(not has_function_privilege('authenticated',
    'match.answers_fit(core.expectation_stance,text,core.expectation_stance,text)', 'execute'),
  'the app cannot execute answers_fit');
select ok(not has_table_privilege('match_service', 'core.push_tokens', 'select'),
  'match_service has no dead grant on push tokens');
select ok(not has_column_privilege('authenticated', 'core.subscriptions',
    'store_transaction_id', 'select'),
  'members cannot read store transaction ids');
select ok(has_column_privilege('authenticated', 'core.subscriptions', 'plan', 'select'),
  'members can still read their plan');
select ok(not has_schema_privilege('anon', 'match', 'usage'), 'anon has no usage on match');
select ok(not has_schema_privilege('anon', 'content', 'usage'), 'anon has no usage on content');
select ok(not has_schema_privilege('coach_service', 'shared', 'usage'),
  'coach service has no usage on shared');
select ok(not has_table_privilege('coach_service', 'ops.safety_events', 'select'),
  'coach service cannot read ops tables directly');
select ok(not has_table_privilege('mediator_service', 'ops.audit_log', 'select'),
  'mediator service cannot read ops tables directly');
select ok(not has_table_privilege('match_service', 'shared.topics', 'select'),
  'match service cannot read shared tables');
select ok(not has_table_privilege('authenticated', 'ops.safety_events', 'select'),
  'the app cannot read safety events');

-- Fixtures: A+B a couple, C a stranger, D in another space alone. ---------------
insert into auth.users (id, aud, role, phone) values
  ('00000000-0000-4000-8000-0000000014a1', 'authenticated', 'authenticated', '919800000141'),
  ('00000000-0000-4000-8000-0000000014b2', 'authenticated', 'authenticated', '919800000142'),
  ('00000000-0000-4000-8000-0000000014c3', 'authenticated', 'authenticated', '919800000143'),
  ('00000000-0000-4000-8000-0000000014d4', 'authenticated', 'authenticated', '919800000144');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000014a1', 'Asha14', '1994-02-02', 'married'),
  ('00000000-0000-4000-8000-0000000014b2', 'Ravi14', '1992-03-03', 'married'),
  ('00000000-0000-4000-8000-0000000014c3', 'Kiran14', '1990-04-04', 'single'),
  ('00000000-0000-4000-8000-0000000014d4', 'Dev14', '1991-05-05', 'single');
insert into core.lessons (id, position, title, body, published) values
  ('14000000-0000-4000-8000-000000000001', 1401, 'Audit lesson', 'body', true);
-- A's private canaries in the tables 04 never seeded.
insert into private.lesson_progress (member_id, lesson_id, answer) values
  ('00000000-0000-4000-8000-0000000014a1', '14000000-0000-4000-8000-000000000001',
   'answer ZEBRA-LEAK-1414');
insert into private.safety_notes (member_id, category) values
  ('00000000-0000-4000-8000-0000000014a1', 'ZEBRA-LEAK-1414');
insert into private.app_state (member_id, body, bytes) values
  ('00000000-0000-4000-8000-0000000014a1', 'enc ZEBRA-LEAK-1414', 20);
insert into shared.spaces (id, created_by) values
  ('14000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000014a1'),
  ('14000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000014d4');
insert into shared.space_members (space_id, member_id) values
  ('14000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000014a1'),
  ('14000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000014b2'),
  ('14000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000014d4');
insert into shared.topics (id, space_id, title, opened_by) values
  ('14000000-0000-4000-8000-0000000000b1', '14000000-0000-4000-8000-0000000000a1',
   'Weekends14', '00000000-0000-4000-8000-0000000014a1');
insert into shared.agreements (id, space_id, title, body) values
  ('14000000-0000-4000-8000-0000000000c1', '14000000-0000-4000-8000-0000000000a1',
   'Sundays14', 'We keep Sunday mornings for us.');
insert into shared.appreciations (space_id, from_member, body) values
  ('14000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000014a1',
   'Thanks for tea');
insert into shared.weekly_checkins (space_id, week, answers) values
  ('14000000-0000-4000-8000-0000000000a1', current_date, '{"mood":"calm"}');
insert into shared.invites (space_id, token_hash) values
  ('14000000-0000-4000-8000-0000000000d4', 'hash-14-other-space');
insert into core.subscriptions (space_id, purchaser_id, plan, status, store, store_transaction_id)
  values ('14000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000014a1',
          'couple', 'active', 'play_store', 'tx-14-secret');
-- Match fixtures: C suggested to D, with conversation, message, family link.
insert into match.cities (city, unlocked_at) values ('pune14', now());
insert into match.profiles (member_id, city, gender, seeking, about) values
  ('00000000-0000-4000-8000-0000000014c3', 'pune14', 'woman', 'man', 'about C14'),
  ('00000000-0000-4000-8000-0000000014d4', 'pune14', 'man', 'woman', 'about D14');
insert into match.verifications (member_id, status, provider) values
  ('00000000-0000-4000-8000-0000000014c3', 'verified', 'development');
insert into match.suggestions (id, a, b, week, score) values
  ('14000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000014c3',
   '00000000-0000-4000-8000-0000000014d4', current_date, 80);
insert into match.conversations (id, suggestion_id) values
  ('14000000-0000-4000-8000-0000000000f1', '14000000-0000-4000-8000-0000000000e1');
insert into match.messages (conversation_id, kind, author_id, body) values
  ('14000000-0000-4000-8000-0000000000f1', 'member',
   '00000000-0000-4000-8000-0000000014c3', 'enc match hello');
insert into match.family_links (suggestion_id, requester, subject, token_hash) values
  ('14000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000014c3',
   '00000000-0000-4000-8000-0000000014d4', 'hash-14-family');

-- Leak scan over every schema, as in 04 but including match and content.
create function pg_temp.leaks(phrase text) returns text[] language plpgsql as $$
declare t record; n integer; found text[] := '{}';
begin
  for t in select table_schema, table_name from information_schema.tables
            where table_schema in ('core', 'shared', 'private', 'ops', 'match', 'content')
              and has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'select')
  loop
    begin
      execute format('select count(*) from %I.%I x where x::text like %L',
                     t.table_schema, t.table_name, '%' || phrase || '%') into n;
      if n > 0 then found := found || format('%I.%I', t.table_schema, t.table_name); end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  return coalesce((select array_agg(x order by x) from unnest(found) x), '{}');
end $$;

-- Partner B: none of A's private canaries, shared rows visible, plan visible. -----
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014b2","role":"authenticated"}';
select is((select count(*)::int from private.lesson_progress), 0,
  'partner sees none of A''s lesson progress');
select is((select count(*)::int from private.safety_notes), 0,
  'partner sees none of A''s safety notes');
select throws_ok('select * from private.app_state', '42501', null,
  'the app cannot read app_state directly');
select is(pg_temp.leaks('ZEBRA-LEAK-1414'), '{}'::text[],
  'leak scan as partner finds no private canary anywhere');
select is((select count(*)::int from shared.appreciations), 1,
  'partner reads appreciations in their space');
select is((select count(*)::int from shared.weekly_checkins), 1,
  'partner reads weekly checkins in their space');
select is((select plan from core.subscriptions), 'couple',
  'partner reads the couple plan without the transaction id');
select throws_ok('select store_transaction_id from core.subscriptions', '42501', null,
  'partner cannot read the store transaction id');
select lives_ok($$ insert into shared.agreement_reviews (agreement_id, member_id, outcome)
  values ('14000000-0000-4000-8000-0000000000c1',
          '00000000-0000-4000-8000-0000000014b2', 'working') $$,
  'partner records their own agreement review');
select throws_ok($$ insert into shared.appreciations (space_id, from_member, body, day)
  values ('14000000-0000-4000-8000-0000000000a1',
          '00000000-0000-4000-8000-0000000014a1', 'forged', current_date + 1) $$,
  '42501', null, 'a member cannot forge an appreciation from their partner');

-- Other-space member D: nothing of A+B's space. -----------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014d4","role":"authenticated"}';
select is((select count(*)::int from shared.topics), 0,
  'a member of another space sees no topics from A+B''s space');
select is((select count(*)::int from shared.appreciations), 0,
  'a member of another space sees no appreciations from A+B''s space');
select is((select count(*)::int from shared.agreement_reviews), 0,
  'a member of another space sees no agreement reviews from A+B''s space');
select is((select count(*)::int from shared.partner), 0,
  'a member alone in a space has no partner row');
-- Authenticated realtime policies on match: D is a side, A is not.
select is((select count(*)::int from match.suggestions), 1,
  'a suggested member reads their suggestion for realtime');
select is((select count(*)::int from match.messages), 1,
  'a conversation side reads messages for realtime');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014a1","role":"authenticated"}';
select is((select count(*)::int from match.suggestions), 0,
  'a third party reads no match suggestions');
select is((select count(*)::int from match.messages), 0,
  'a third party reads no match messages');
select is((select count(*)::int from match.cities where city = 'pune14'), 1,
  'signed-in members see match cities');

-- Anon, including with a forged sub claim. -----------------------------------------
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok('select * from private.checkins', '42501', null, 'anon cannot read private');
select throws_ok('select * from shared.topics', '42501', null, 'anon cannot read shared');
select throws_ok('select * from match.profiles', '42501', null, 'anon cannot read match');
select throws_ok('select * from content.items', '42501', null, 'anon cannot read content tables');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014a1","role":"anon"}';
select throws_ok('select * from private.checkins', '42501', null,
  'anon with a forged sub still cannot read private');

-- Coach acting for A: private yes, every shared table no. ---------------------------
set local role coach_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014a1"}';
select is((select count(*)::int from private.lesson_progress), 1,
  'coach reads the acting member''s lesson progress');
select throws_ok('select * from shared.topics', '42501', null, 'coach cannot read topics');
select throws_ok('select * from shared.space_members', '42501', null,
  'coach cannot read space members');
select throws_ok('select * from shared.expectation_shares', '42501', null,
  'coach cannot read expectation shares');
select throws_ok('select * from shared.invites', '42501', null, 'coach cannot read invites');
select throws_ok('select * from shared.appreciations', '42501', null,
  'coach cannot read appreciations');
select throws_ok('select * from shared.weekly_checkins', '42501', null,
  'coach cannot read weekly checkins');
select throws_ok('select * from shared.partner', '42501', null, 'coach cannot read the partner view');
select is(pg_temp.leaks('ZEBRA-LEAK-1414'), array['private.app_state', 'private.lesson_progress',
    'private.safety_notes'],
  'leak scan as coach finds canaries only in private, where they belong');

-- Mediator acting for B: shared yes, private no, no forgery, invites scoped. -------
set local role mediator_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014b2"}';
select throws_ok('select * from private.lesson_progress', '42501', null,
  'mediator cannot read lesson progress');
select throws_ok('select * from private.safety_notes', '42501', null,
  'mediator cannot read safety notes');
select throws_ok('select * from private.app_state', '42501', null,
  'mediator cannot read app_state');
select is(pg_temp.leaks('ZEBRA-LEAK-1414'), '{}'::text[],
  'leak scan as mediator finds no private canary anywhere');
select is((select count(*)::int from shared.invites), 0,
  'mediator sees no invites from other spaces');
select throws_ok($$ insert into shared.topic_messages (topic_id, space_id, author_kind, author_id, body)
  values ('14000000-0000-4000-8000-0000000000b1', '14000000-0000-4000-8000-0000000000a1',
          'member', '00000000-0000-4000-8000-0000000014a1', 'enc forged') $$,
  '42501', null, 'mediator cannot forge a topic message as the partner');
select throws_ok($$ insert into shared.expectation_shares (space_id, member_id)
  values ('14000000-0000-4000-8000-0000000000a1',
          '00000000-0000-4000-8000-0000000014a1') $$,
  '42501', null, 'mediator cannot record the partner''s compare consent');
select lives_ok($$ insert into shared.expectation_shares (space_id, member_id)
  values ('14000000-0000-4000-8000-0000000000a1',
          '00000000-0000-4000-8000-0000000014b2') $$,
  'mediator records the acting member''s own compare consent');

-- Match service acting for C: match yes, private/shared no, no forgery. ------------
set local role match_service;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-0000000014c3"}';
select is((select count(*)::int from match.profiles), 2,
  'match service reads own and suggested profiles');
select is((select count(*)::int from match.verifications), 1,
  'match service reads the acting member''s verification');
select is((select count(*)::int from match.messages), 1,
  'match service reads conversation messages');
select is((select count(*)::int from match.family_links), 1,
  'match service reads family links for its suggestion');
select throws_ok('select * from private.checkins', '42501', null,
  'match service cannot read private');
select throws_ok('select * from shared.topics', '42501', null,
  'match service cannot read shared');
select is(pg_temp.leaks('ZEBRA-LEAK-1414'), '{}'::text[],
  'leak scan as match service finds no private canary anywhere');
select throws_ok($$ insert into match.messages (conversation_id, kind, author_id, body)
  values ('14000000-0000-4000-8000-0000000000f1', 'member',
          '00000000-0000-4000-8000-0000000014d4', 'enc forged') $$,
  '42501', null, 'match service cannot forge a message as the other side');
select throws_ok($$ insert into match.family_links (suggestion_id, requester, subject, token_hash)
  values ('14000000-0000-4000-8000-0000000000e1',
          '00000000-0000-4000-8000-0000000014d4',
          '00000000-0000-4000-8000-0000000014c3', 'hash-14-forged') $$,
  '42501', null, 'match service cannot forge a family link from the other side');
select is((select count(*)::int from match.blocks), 0, 'match service reads own blocks only');
select lives_ok($$ insert into match.blocks (blocker, blocked)
  values ('00000000-0000-4000-8000-0000000014c3',
          '00000000-0000-4000-8000-0000000014d4') $$,
  'match service records the acting member''s block');
select throws_ok($$ insert into match.reports (reporter, reported, reason)
  values ('00000000-0000-4000-8000-0000000014c3',
          '00000000-0000-4000-8000-0000000014a1', 'fake') $$,
  '42501', null, 'match service cannot report someone not suggested to the acting member');

reset role;
select * from finish();
rollback;
