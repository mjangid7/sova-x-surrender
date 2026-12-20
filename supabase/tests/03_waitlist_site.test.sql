-- The waitlist site's tables are for the website's server code only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into core.waitlist (id, contact, age, city, gender, relationship, consent_at, headline_variant)
values
  ('10000000-0000-0000-0000-000000000001', 'gate1-a@example.com', 28, 'Pune', 'woman', 'partnered', now(), 'test-a'),
  ('10000000-0000-0000-0000-000000000002', 'gate1-b@example.com', 31, 'Delhi', 'man', 'single', now(), 'test-a');

insert into core.waitlist_invites (id, code, from_waitlist_id)
values ('20000000-0000-0000-0000-000000000001', 'testinvite01', '10000000-0000-0000-0000-000000000001');

insert into core.waitlist (contact, age, city, gender, relationship, consent_at, headline_variant, invited_by)
values ('gate1-c@example.com', 29, 'Pune', 'man', 'partnered', now(), 'test-a', '20000000-0000-0000-0000-000000000001');

insert into core.site_events (kind, visitor_id, headline_variant)
values
  ('landing_view', 'visitor-0001', 'test-a'),
  ('landing_view', 'visitor-0002', 'test-a'),
  ('quiz_start', 'visitor-0001', 'test-a'),
  ('quiz_start', 'visitor-0002', 'test-a'),
  ('quiz_complete', 'visitor-0001', 'test-a');

insert into core.quiz_results (share_code, visitor_id, headline_variant, answers, summary, style)
values ('testshare0001', 'visitor-0001', 'test-a', '{}', '{"style":"balanced"}', 'balanced');

-- The measures are computed correctly (counts include only this test's rows here,
-- because the test runs in its own transaction on a database with no other sign-ups).
select results_eq(
  'select signups, quiz_starts, quiz_completions, partnered_signups, partnered_who_invited, invites_sent, invited_signups, women from core.gate1_measures()',
  $$ values (3, 2, 1, 2, 1, 1, 1, 1) $$,
  'gate 1 measures count sign-ups, quiz funnel, invites and women'
);
select results_eq(
  $$ select views, signups from core.headline_measures() where headline_variant = 'test-a' $$,
  $$ values (2, 3) $$,
  'headline measures count views and sign-ups per variant'
);

select throws_ok(
  $$ insert into core.site_events (kind, visitor_id, headline_variant) values ('quiz_start', 'visitor-0001', 'test-a') $$,
  '23505', null, 'an event is counted once per visitor'
);

-- Nobody but the server can read or write any of it.
set local role anon;
select throws_ok('select * from core.quiz_results', '42501', null, 'anon cannot read quiz results');
select throws_ok('select * from core.waitlist_invites', '42501', null, 'anon cannot read invites');
select throws_ok('select * from core.site_events', '42501', null, 'anon cannot read events');
select throws_ok('select * from core.gate1_measures()', '42501', null, 'anon cannot read the measures');
reset role;

set local role authenticated;
select throws_ok('select * from core.quiz_results', '42501', null, 'members cannot read quiz results');
select throws_ok('select * from core.waitlist_invites', '42501', null, 'members cannot read invites');
select throws_ok('select * from core.site_events', '42501', null, 'members cannot read events');
select throws_ok('select * from core.headline_measures()', '42501', null, 'members cannot read headline measures');
reset role;

select throws_ok(
  $$ insert into core.quiz_results (share_code, visitor_id, headline_variant, answers, summary, style)
     values ('bad code!', 'visitor-0003', 'test-a', '{}', '{}', 'balanced') $$,
  '23514', null, 'share codes are URL-safe'
);

select * from finish();
rollback;
