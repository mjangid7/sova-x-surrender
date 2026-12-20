-- Lessons use positions above 1000 so the tests never collide with supabase/seed.sql.
-- Every core table refuses the wrong reader (docs/implementation/03-data-model.md, conventions).
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Two members, A and B.
insert into auth.users (id, aud, role, phone)
values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', '919800000001'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', '919800000002');

insert into core.profiles (id, display_name, date_of_birth, relationship_status)
values
  ('00000000-0000-0000-0000-00000000000a', 'Asha', '1995-01-01', 'married'),
  ('00000000-0000-0000-0000-00000000000b', 'Ravi', '1993-01-01', 'married');

insert into core.expectation_answers (member_id, area, stance)
values
  ('00000000-0000-0000-0000-00000000000a', 'money', 'shared'),
  ('00000000-0000-0000-0000-00000000000b', 'money', 'i_lead');

insert into core.push_tokens (member_id, token, platform)
values
  ('00000000-0000-0000-0000-00000000000a', 'token-a', 'android'),
  ('00000000-0000-0000-0000-00000000000b', 'token-b', 'ios');

insert into core.lessons (position, title, body, published)
values (1001, 'Test lesson', 'Published lesson', true), (1002, 'Test draft', 'Not yet', false);

insert into core.waitlist (contact, age, city, gender, relationship, consent_at, headline_variant)
values ('a@example.com', 27, 'Pune', 'woman', 'single', now(), 'a');

-- Act as member A.
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select results_eq(
  'select id::text from core.profiles',
  $$ values ('00000000-0000-0000-0000-00000000000a') $$,
  'A sees only their own profile'
);
select results_eq(
  'select member_id::text from core.expectation_answers',
  $$ values ('00000000-0000-0000-0000-00000000000a') $$,
  'A sees only their own expectation answers'
);
select results_eq(
  'select token from core.push_tokens',
  $$ values ('token-a') $$,
  'A sees only their own devices'
);
select results_eq(
  'select title from core.lessons where position > 1000',
  $$ values ('Test lesson') $$,
  'A sees only published lessons'
);
select throws_ok('select * from core.waitlist', '42501', null, 'A cannot read the waitlist');

-- A cannot write as B.
select throws_ok(
  $$ insert into core.expectation_answers (member_id, area, stance)
     values ('00000000-0000-0000-0000-00000000000b', 'career', 'shared') $$,
  '42501', null, 'A cannot write an answer for B'
);
select throws_ok(
  $$ insert into core.push_tokens (member_id, token, platform)
     values ('00000000-0000-0000-0000-00000000000b', 'token-x', 'ios') $$,
  '42501', null, 'A cannot register a device for B'
);
select throws_ok(
  $$ insert into core.waitlist (contact, age, city, gender, headline_variant)
     values ('x@example.com', 30, 'Delhi', 'man', 'a') $$,
  '42501', null, 'A cannot write to the waitlist'
);
select throws_ok(
  $$ insert into core.lessons (position, title, body) values (1003, 'Mine', 'x') $$,
  '42501', null, 'A cannot write lessons'
);

-- Updates and deletes on B's rows silently match nothing.
update core.profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000b';
delete from core.expectation_answers where member_id = '00000000-0000-0000-0000-00000000000b';
delete from core.push_tokens where member_id = '00000000-0000-0000-0000-00000000000b';

-- A can manage their own rows.
select lives_ok(
  $$ insert into core.expectation_answers (member_id, area, stance, note)
     values ('00000000-0000-0000-0000-00000000000a', 'emotional_needs', 'described', 'Space first') $$,
  'A can add their own answer'
);
select lives_ok(
  $$ update core.profiles set reminder_time = '21:30' where id = '00000000-0000-0000-0000-00000000000a' $$,
  'A can update their own profile'
);

-- Anonymous visitors see published lessons and nothing else.
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select results_eq('select title from core.lessons where position > 1000', $$ values ('Test lesson') $$,
  'anon sees only published lessons');
select throws_ok('select * from core.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from core.expectation_answers', '42501', null, 'anon cannot read answers');
select throws_ok('select * from core.waitlist', '42501', null, 'anon cannot read the waitlist');

-- B's rows were untouched by A.
reset role;
select is(
  (select display_name from core.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'Ravi',
  'B''s profile was not changed by A'
);
select is(
  (select count(*)::int from core.expectation_answers where member_id = '00000000-0000-0000-0000-00000000000b'),
  1,
  'B''s answers were not deleted by A'
);
select is(
  (select count(*)::int from core.push_tokens where member_id = '00000000-0000-0000-0000-00000000000b'),
  1,
  'B''s devices were not deleted by A'
);
select is(
  (select display_name from core.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Asha',
  'A''s own profile is intact'
);

select * from finish();
rollback;
