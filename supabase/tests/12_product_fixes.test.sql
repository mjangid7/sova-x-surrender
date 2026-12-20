-- Product fixes (20261219000000_product_fixes.sql): monthly reflections keep coming, members
-- cannot clear their own review flag, and a proposed change to an agreement is held apart.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, aud, role) values
  ('00000000-0000-4000-8000-0000000012a1', 'authenticated', 'authenticated');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000012a1', 'Meera Iyer', '1990-01-01', 'married');

-- Reflections: a member with October's reflection is still due for November.
insert into private.checkins (member_id, day, mood) values
  ('00000000-0000-4000-8000-0000000012a1', '2026-10-05', 3),
  ('00000000-0000-4000-8000-0000000012a1', '2026-11-05', 4);
insert into private.reflections (member_id, period, body) values
  ('00000000-0000-4000-8000-0000000012a1', '2026-10-01', 'x');
select ok(
  exists (select 1 from private.members_due_reflection('2026-11-01')
           where member_id = '00000000-0000-4000-8000-0000000012a1'),
  'a member with last month''s reflection is due this month');
select ok(
  not exists (select 1 from private.members_due_reflection('2026-10-01')
               where member_id = '00000000-0000-4000-8000-0000000012a1'),
  'a month already reflected on is not due again');

-- Profiles: members write the columns the app sets, and nothing that flags or stages them.
select ok(has_column_privilege('authenticated', 'core.profiles', 'display_name', 'update'), 'members change their name');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'consent_at', 'insert'), 'consent is recorded in the ledger by the server, not written by members');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'under_review', 'update'), 'members cannot clear their flag');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'under_review', 'insert'), 'members cannot set their flag');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'stage', 'update'), 'members cannot set their stage directly');
select ok(not has_column_privilege('authenticated', 'core.profiles', 'gender', 'update'), 'gender is written by the server only');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000012a1', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ update core.profiles set under_review = false where id = '00000000-0000-4000-8000-0000000012a1' $$,
  '42501', null, 'an update of the flag is refused');
reset role;

-- Agreements: a proposal must be whole.
create temp table t_space on commit drop as
  with s as (insert into shared.spaces (created_by)
             values ('00000000-0000-4000-8000-0000000012a1') returning id) select id from s;
select throws_ok(
  $$ insert into shared.agreements (space_id, title, body, proposed_title)
     values ((select id from t_space), 'T', 'B', 'New') $$,
  null, null, 'a half proposal is refused');

select * from finish();
rollback;
