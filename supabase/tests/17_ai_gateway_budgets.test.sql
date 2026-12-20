-- AI gateway budgets (Phase 0 issue #8): DB-backed caps, ops wall intact.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select has_table('ops', 'ai_spend_daily', 'ops.ai_spend_daily exists');
select ok((select relrowsecurity from pg_class
            where oid = 'ops.ai_spend_daily'::regclass),
  'ai_spend_daily has row-level security enabled');
select has_column('ops', 'usage_daily', 'ai_tokens', 'usage_daily counts AI tokens');
select has_column('ops', 'usage_daily', 'ai_cost_microusd', 'usage_daily counts AI cost');

select ok(not has_table_privilege('authenticated', 'ops.ai_spend_daily', 'select'),
  'members cannot read service AI spend');
select ok(not has_table_privilege('coach_service', 'ops.ai_spend_daily', 'select'),
  'coach has no direct spend-table access');
select ok(not has_table_privilege('mediator_service', 'ops.ai_spend_daily', 'insert'),
  'mediator cannot write spend directly');
select ok(not has_function_privilege('authenticated',
    'ops.ai_budget_status(uuid,bigint,bigint,bigint)', 'execute'),
  'the app cannot check budgets directly');
select ok(has_function_privilege('coach_service',
    'ops.ai_budget_status(uuid,bigint,bigint,bigint)', 'execute'),
  'coach checks budgets through the narrow function');
select ok(has_function_privilege('mediator_service',
    'ops.ai_record_usage(uuid,bigint,bigint)', 'execute'),
  'mediator records usage through the narrow function');
select ok(has_function_privilege('match_service',
    'ops.ai_record_usage(uuid,bigint,bigint)', 'execute'),
  'match records usage through the narrow function');

-- Behaviour: caps trip on recorded usage, member and global separately.
insert into auth.users (id, aud, role, phone)
values ('00000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated', '919999999901')
on conflict (id) do nothing;
insert into core.profiles (id, display_name, date_of_birth, relationship_status)
values ('00000000-0000-4000-8000-0000000000a1', 'Test', '1990-01-01', 'single')
on conflict (id) do nothing;

select is(ops.ai_budget_status('00000000-0000-4000-8000-0000000000a1', 1000, 1000000, 50000000),
  'ok', 'fresh member is within budget');
select lives_ok(
  $$select ops.ai_record_usage('00000000-0000-4000-8000-0000000000a1', 1500, 2000)$$,
  'usage records');
select is(ops.ai_budget_status('00000000-0000-4000-8000-0000000000a1', 1000, 1000000, 50000000),
  'member', 'member token cap trips');
select is(ops.ai_budget_status(null, 0, 0, 1000),
  'global', 'global spend cap trips for member-less jobs');
select is(ops.ai_budget_status('00000000-0000-4000-8000-0000000000a1', 0, 0, 0),
  'ok', 'zero caps mean off');

select * from finish();
rollback;
