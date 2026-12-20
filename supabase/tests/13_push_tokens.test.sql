-- A phone's push token moves to whoever signs in on it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, aud, role) values
  ('00000000-0000-4000-8000-0000000013a1', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000013b2', 'authenticated', 'authenticated');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000013a1', 'Asha Rao', '1994-01-01', 'married'),
  ('00000000-0000-4000-8000-0000000013b2', 'Ravi Kumar', '1993-01-01', 'married');

select ok(not has_function_privilege('anon', 'core.claim_push_token(text, core.platform)', 'execute'), 'signed-out callers cannot claim tokens');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000013a1', 'role', 'authenticated')::text, true);
select lives_ok($$ select core.claim_push_token('ExponentPushToken[phone-13]', 'android') $$, 'Asha registers the phone');
select lives_ok($$ select core.claim_push_token('ExponentPushToken[phone-13]', 'android') $$, 'registering again is harmless');

select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000013b2', 'role', 'authenticated')::text, true);
select lives_ok($$ select core.claim_push_token('ExponentPushToken[phone-13]', 'android') $$, 'Ravi signs in on the same phone');
reset role;
select is(
  (select member_id::text from core.push_tokens where token = 'ExponentPushToken[phone-13]'),
  '00000000-0000-4000-8000-0000000013b2', 'the phone now notifies Ravi only');

select * from finish();
rollback;
