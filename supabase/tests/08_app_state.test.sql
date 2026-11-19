-- The state document, personalisation and the agent cache: who may touch them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select has_table('private', 'app_state', 'private.app_state exists');
select has_table('ops', 'ai_cache', 'ops.ai_cache exists');

-- Only the coach service reads or writes the encrypted document; the app goes through `me`.
select ok(not has_table_privilege('authenticated', 'private.app_state', 'select'), 'app cannot read the state table');
select ok(not has_table_privilege('mediator_service', 'private.app_state', 'select'), 'mediator cannot read the state table');
select ok(not has_table_privilege('match_service', 'private.app_state', 'select'), 'match cannot read the state table');
select ok(has_table_privilege('coach_service', 'private.app_state', 'update'), 'coach service writes the state table');

-- The shared cache and the counters are server-only.
select ok(not has_table_privilege('authenticated', 'ops.ai_cache', 'select'), 'app cannot read the agent cache');
select ok(not has_function_privilege('authenticated', 'ops.ai_cache_put(text, text, jsonb, text)', 'execute'), 'app cannot write the agent cache');
select ok(not has_function_privilege('authenticated', 'ops.count_agent_call(uuid)', 'execute'), 'app cannot count agent calls');
select ok(not has_function_privilege('authenticated', 'core.set_personal(uuid, text, text, boolean)', 'execute'), 'app cannot call set_personal for anyone');

-- Personalisation values are checked.
select throws_ok(
  $$insert into core.profiles (id, display_name, date_of_birth, relationship_status, situation)
    values (gen_random_uuid(), 'X', '1990-01-01', 'single', 'pirate')$$,
  '23514', null, 'an unknown situation is refused');
select col_default_is('core', 'profiles', 'has_kids', 'false', 'has_kids defaults to false');

select * from finish();
rollback;
