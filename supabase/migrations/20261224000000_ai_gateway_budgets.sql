-- AI gateway budgets (Phase 0 issue #8; PRD Q3 / FR-AI-4).
--
-- Per-member daily token + spend caps and a service-wide daily spend cap,
-- DB-backed so they hold across function instances. Counters carry counts and
-- cost only, never prompt or response content (FR-AI-4 no-prompt logging).
--
-- Access model, following the ops privacy wall: no direct table access for
-- the app or any service role. coach/mediator/match services may only call
-- the two narrow security-definer functions below: check the budget before a
-- model call, and record actual usage after it.

alter table ops.usage_daily
  add column ai_calls integer not null default 0,
  add column ai_tokens bigint not null default 0,
  add column ai_cost_microusd bigint not null default 0;

create table ops.ai_spend_daily (
  day date primary key,
  ai_calls bigint not null default 0,
  ai_tokens bigint not null default 0,
  ai_cost_microusd bigint not null default 0
);
comment on table ops.ai_spend_daily is
  'Service-wide AI usage per day (Asia/Kolkata): calls, tokens, cost. Never content.';
alter table ops.ai_spend_daily enable row level security;
-- Explicit, not relying on default privileges (which differ between a bare
-- Postgres and Supabase): no direct access for the app or any service role;
-- only the security-definer functions below touch spend counters.
revoke all on table ops.ai_spend_daily
  from public, anon, authenticated, coach_service, mediator_service, match_service;
grant select, insert, update, delete on table ops.ai_spend_daily to service_role;

-- 'ok', 'member' or 'global'. A cap of 0 or less means that cap is off.
-- Member may be null for member-less jobs (grader, batch): global cap only.
create or replace function ops.ai_budget_status(
  member uuid,
  member_token_cap bigint,
  member_cost_cap_microusd bigint,
  global_cost_cap_microusd bigint
) returns text language sql stable security definer set search_path = '' as $$
  select case
    when global_cost_cap_microusd > 0 and coalesce((
           select ai_cost_microusd from ops.ai_spend_daily
            where day = (now() at time zone 'Asia/Kolkata')::date), 0)
         >= global_cost_cap_microusd
      then 'global'
    when member is not null and (
           (member_token_cap > 0 and coalesce((
              select ai_tokens from ops.usage_daily
               where member_id = member
                 and day = (now() at time zone 'Asia/Kolkata')::date), 0)
            >= member_token_cap)
           or (member_cost_cap_microusd > 0 and coalesce((
              select ai_cost_microusd from ops.usage_daily
               where member_id = member
                 and day = (now() at time zone 'Asia/Kolkata')::date), 0)
            >= member_cost_cap_microusd))
      then 'member'
    else 'ok'
  end;
$$;

create or replace function ops.ai_record_usage(
  member uuid,
  tokens bigint,
  cost_microusd bigint
) returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if member is not null then
    insert into ops.usage_daily as u (member_id, day, ai_calls, ai_tokens, ai_cost_microusd)
    values (member, today, 1, greatest(tokens, 0), greatest(cost_microusd, 0))
    on conflict (member_id, day) do update
      set ai_calls = u.ai_calls + 1,
          ai_tokens = u.ai_tokens + excluded.ai_tokens,
          ai_cost_microusd = u.ai_cost_microusd + excluded.ai_cost_microusd;
  end if;
  insert into ops.ai_spend_daily as g (day, ai_calls, ai_tokens, ai_cost_microusd)
  values (today, 1, greatest(tokens, 0), greatest(cost_microusd, 0))
  on conflict (day) do update
    set ai_calls = g.ai_calls + 1,
        ai_tokens = g.ai_tokens + excluded.ai_tokens,
        ai_cost_microusd = g.ai_cost_microusd + excluded.ai_cost_microusd;
end;
$$;

revoke all on function ops.ai_budget_status(uuid, bigint, bigint, bigint),
  ops.ai_record_usage(uuid, bigint, bigint) from public, anon, authenticated;
grant usage on schema ops to coach_service, mediator_service, match_service;
grant execute on function ops.ai_budget_status(uuid, bigint, bigint, bigint),
  ops.ai_record_usage(uuid, bigint, bigint)
  to coach_service, mediator_service, match_service;
