-- Release 2, Us: who may call the shared-space, billing and reminder functions, and the
-- invitation and plan rules themselves.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);
grant usage on schema extensions to coach_service, mediator_service;

-- The app calls none of these directly; the us function does, as mediator_service.
select ok(not has_function_privilege('authenticated', 'shared.start_space()', 'execute'), 'app cannot start spaces');
select ok(not has_function_privilege('authenticated', 'shared.accept_invite(text)', 'execute'), 'app cannot accept invites directly');
select ok(not has_function_privilege('authenticated', 'shared.partner_push_tokens(uuid)', 'execute'), 'app cannot read partner devices');
select ok(not has_function_privilege('authenticated', 'core.record_subscription(uuid, text, core.subscription_status, core.store, text, timestamptz)', 'execute'), 'app cannot write subscriptions');
select ok(has_function_privilege('mediator_service', 'shared.accept_invite(text)', 'execute'), 'mediator accepts invites');
select ok(has_function_privilege('mediator_service', 'shared.leave_space(uuid)', 'execute'), 'mediator leaves spaces');

-- Layer 2 still holds: the mediator writes no subscriptions, runs no jobs, reads no private rows.
select ok(not has_function_privilege('mediator_service', 'core.record_subscription(uuid, text, core.subscription_status, core.store, text, timestamptz)', 'execute'), 'mediator cannot write subscriptions');
select ok(not has_function_privilege('mediator_service', 'core.due_agreement_reviews(timestamptz)', 'execute'), 'mediator cannot run reminders');
select ok(not has_function_privilege('mediator_service', 'core.has_couple_plan(uuid)', 'execute'), 'mediator uses the space check only');
select ok(not has_table_privilege('mediator_service', 'private.safety_notes', 'select'), 'mediator cannot read safety notes');
select ok(has_function_privilege('coach_service', 'core.has_couple_plan(uuid)', 'execute'), 'coach sees the plan as yes or no');
select ok(not has_function_privilege('coach_service', 'shared.start_space()', 'execute'), 'coach cannot touch spaces');

-- Fixtures: three members.
insert into auth.users (id, aud, role) values
  ('00000000-0000-4000-8000-0000000006a1', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000006b2', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000006c3', 'authenticated', 'authenticated');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000006a1', 'Asha Rao', '1994-01-01', 'married'),
  ('00000000-0000-4000-8000-0000000006b2', 'Ravi Kumar', '1993-01-01', 'married'),
  ('00000000-0000-4000-8000-0000000006c3', 'Kabir Shah', '1992-01-01', 'single');

create function pg_temp.act(member uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', member, 'role', 'authenticated')::text, true);
$$;

-- Asha starts a space and invites Ravi.
set local role mediator_service;
select pg_temp.act('00000000-0000-4000-8000-0000000006a1');
create temp table t_space on commit drop as select shared.start_space() as id;
select is(shared.start_space(), (select id from t_space), 'starting again returns the same space');
insert into shared.invites (space_id, token_hash) select id, 'hash-06' from t_space;
select is((select state from shared.invite_preview('hash-06')), 'valid', 'the invitation is valid');
select is((select inviter_name from shared.invite_preview('hash-06')), 'Asha', 'it shows the first name only');
select throws_ok($$ select shared.accept_invite('hash-06') $$, 'own_invite', 'nobody accepts their own invitation');

select pg_temp.act('00000000-0000-4000-8000-0000000006b2');
select is(shared.accept_invite('hash-06'), (select id from t_space), 'Ravi joins');
select is((select state from shared.invite_preview('hash-06')), 'used', 'the link is now used');

select pg_temp.act('00000000-0000-4000-8000-0000000006c3');
select throws_ok($$ select shared.accept_invite('hash-06') $$, 'invite_used', 'a link works once');
select ok(not shared.space_has_plan((select id from t_space)), 'an outsider learns nothing about the plan');

-- A plan bought by Ravi covers Asha.
reset role;
insert into core.subscriptions (purchaser_id, plan, status, store, store_transaction_id, renews_at)
values ('00000000-0000-4000-8000-0000000006b2', 'couple', 'active', 'app_store', 'tx-06', now() + interval '1 month');
set local role mediator_service;
select pg_temp.act('00000000-0000-4000-8000-0000000006a1');
select ok(shared.space_has_plan((select id from t_space)), 'one purchase covers both partners');
reset role;
update core.subscriptions set status = 'cancelled', renews_at = now() - interval '1 day' where store_transaction_id = 'tx-06';
set local role mediator_service;
select ok(not shared.space_has_plan((select id from t_space)), 'a lapsed plan no longer counts');

select * from finish();
rollback;
