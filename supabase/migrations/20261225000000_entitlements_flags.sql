-- Entitlements, feature flags and free limits (Phase 0 issue #9;
-- PRD Q7 / FR-CM-1..4, phasing gates §4.2-4.4).
--
-- Free beta now, charging when Us opens (Phase 2): the entitlement model and
-- the flags are built and enforced today so no surface can open by accident.
--
--   * core.entitlements is the server-side source of truth for who is on
--     which paid plan (plus / couple / match; free is the absence of a live
--     grant). Rows are synced from core.subscriptions by trigger, so the
--     RevenueCat webhook — the only writer of subscriptions, through
--     core.record_subscription — is the only way a grant appears, changes or
--     expires. Members cannot insert, update or delete grants (no forge),
--     and read only their own rows, without the store transaction id.
--   * The couple plan still follows the purchaser into their active space:
--     the partner is entitled through core.my_entitlements() /
--     core.has_entitlement(), which reveal the plan and its end date only —
--     never who paid or any payment detail (FR-CM-4). The partner cannot
--     read the purchaser's entitlement row.
--   * core.feature_flags gates the unlaunched surfaces: us_enabled,
--     match_enabled and paywall_enabled all default OFF and are enforced
--     server-side in the `us` and `match` functions. Members may read the
--     flags (the app hides gated surfaces honestly); only the service role
--     (operations) may flip one. MATCH_ENABLED stays as an additional
--     environment kill-switch for Match: both must be on.
--   * Free-limit numbers live in @sova/shared (FREE_LIMITS); enforcement
--     reuses the existing counters (ops.usage_daily coach messages, Us topic
--     and agreement counts). Crisis replies are never counted or refused.

-- Feature flags ---------------------------------------------------------------------------

create table core.feature_flags (
  key text primary key check (key in ('us_enabled', 'match_enabled', 'paywall_enabled')),
  enabled boolean not null default false,
  description text not null,
  updated_at timestamptz not null default now()
);
comment on table core.feature_flags is
  'Server-enforced launch flags, default off. Members read; only operations (service role) flips one.';

insert into core.feature_flags (key, enabled, description) values
  ('us_enabled', false, 'Us shared space (Phase 2 gate: leak tests + paywall ready)'),
  ('match_enabled', false, 'Match (Phase 3 gate: layered verification + safety review)'),
  ('paywall_enabled', false, 'Showing any purchase surface (Phase 2, with Us)')
on conflict (key) do nothing;

alter table core.feature_flags enable row level security;
revoke all on core.feature_flags
  from public, anon, authenticated, coach_service, mediator_service, match_service, service_role;
-- Readable by the client so gated surfaces hide honestly; never writable by it.
grant select on core.feature_flags to authenticated;
create policy "Signed-in members read feature flags" on core.feature_flags
  for select to authenticated using (true);
-- Operations flips flags with the service role; nothing else may.
grant select, update on core.feature_flags to service_role;

-- One boolean for enforcement. Unknown keys are off: a typo fails closed.
create or replace function core.feature_enabled(flag_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from core.feature_flags where key = flag_key), false);
$$;
revoke all on function core.feature_enabled(text)
  from public, anon, authenticated, service_role;
grant execute on function core.feature_enabled(text)
  to coach_service, mediator_service, match_service;

-- All flags at once, for the entitlement check API (`me` function).
create or replace function core.all_feature_flags()
returns table (key text, enabled boolean)
language sql stable security definer set search_path = '' as $$
  select f.key, f.enabled from core.feature_flags f order by f.key;
$$;
revoke all on function core.all_feature_flags()
  from public, anon, authenticated, service_role;
grant execute on function core.all_feature_flags() to coach_service;

-- Entitlements ----------------------------------------------------------------------------

create table core.entitlements (
  member_id uuid not null references core.profiles (id) on delete cascade,
  plan text not null check (plan in ('plus', 'couple', 'match')),
  status core.subscription_status not null,
  -- The billing record this grant came from. Never exposed to members:
  -- the column grant below excludes it, as with core.subscriptions.
  store_transaction_id text not null
    references core.subscriptions (store_transaction_id)
    on delete cascade on update cascade,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (member_id, plan, store_transaction_id)
);
comment on table core.entitlements is
  'Paid-plan grants, synced from core.subscriptions by trigger. Written only via the billing webhook path; members read their own rows only.';

create index entitlements_member_plan_idx on core.entitlements (member_id, plan);

alter table core.entitlements enable row level security;
revoke all on core.entitlements
  from public, anon, authenticated, coach_service, mediator_service, match_service, service_role;
-- Own rows only, and no store transaction id. No insert/update/delete grant
-- at all: a member (or their partner) cannot forge or extend a grant.
grant select (member_id, plan, status, expires_at, created_at, updated_at)
  on core.entitlements to authenticated;
create policy "Members read their own entitlements" on core.entitlements
  for select to authenticated
  using (member_id = (select core.acting_member()));
grant select on core.entitlements to service_role;

-- Sync: every subscription write (the RevenueCat webhook's
-- core.record_subscription, restore's core.transfer_subscriptions, or an
-- operations fix) is mirrored into entitlements in the same transaction.
-- Grant, revoke and expire are therefore just subscription status changes:
-- active/grace grant, cancelled runs to the paid period's end, expired ends.
create or replace function core.sync_entitlement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and (old.purchaser_id, old.plan, old.store_transaction_id)
         is distinct from (new.purchaser_id, new.plan, new.store_transaction_id) then
    delete from core.entitlements
     where member_id = old.purchaser_id
       and plan = old.plan
       and store_transaction_id = old.store_transaction_id;
  end if;
  if new.plan in ('plus', 'couple', 'match') then
    insert into core.entitlements
      (member_id, plan, status, store_transaction_id, expires_at)
    values (new.purchaser_id, new.plan, new.status, new.store_transaction_id, new.renews_at)
    on conflict (member_id, plan, store_transaction_id) do update
      set status = excluded.status,
          expires_at = excluded.expires_at,
          updated_at = now();
  end if;
  return new;
end;
$$;
revoke all on function core.sync_entitlement()
  from public, anon, authenticated, coach_service, mediator_service, match_service, service_role;

create trigger subscriptions_sync_entitlement
  after insert or update on core.subscriptions
  for each row execute function core.sync_entitlement();

-- Backfill grants for subscriptions recorded before this migration.
insert into core.entitlements (member_id, plan, status, store_transaction_id, expires_at)
select purchaser_id, plan, status, store_transaction_id, renews_at
  from core.subscriptions
 where plan in ('plus', 'couple', 'match')
on conflict (member_id, plan, store_transaction_id) do nothing;

-- Is a grant live? Same rule the couple plan always had (core.plan_is_live):
-- active/grace honoured three days past renewal in case the store event is
-- late; cancelled runs to the end of the period already paid for.
create or replace function core.entitlement_is_live(
  grant_status core.subscription_status, grant_expires_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select (grant_status in ('active', 'grace')
            and (grant_expires_at is null or grant_expires_at > now() - interval '3 days'))
      or (grant_status = 'cancelled' and grant_expires_at > now());
$$;
revoke all on function core.entitlement_is_live(core.subscription_status, timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function core.entitlement_is_live(core.subscription_status, timestamptz)
  to coach_service, mediator_service, match_service;

-- Does this member hold a live grant for the plan? For the couple plan the
-- partner's purchase counts (one subscription unlocks both partners); for
-- plus and match only the member's own grant does. Returns one boolean and
-- nothing about who paid.
create or replace function core.has_entitlement(member uuid, wanted_plan text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from core.entitlements e
     where e.plan = wanted_plan
       and core.entitlement_is_live(e.status, e.expires_at)
       and (e.member_id = member
            or (wanted_plan = 'couple' and exists (
                  select 1
                    from shared.space_members mine
                    join shared.spaces sp on sp.id = mine.space_id and sp.status = 'active'
                    join shared.space_members anyone on anyone.space_id = mine.space_id
                   where mine.member_id = member and anyone.member_id = e.member_id)))
  );
$$;
revoke all on function core.has_entitlement(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function core.has_entitlement(uuid, text)
  to coach_service, mediator_service, match_service;

-- The acting member's live grants, for the entitlement check API. A couple
-- grant bought by the partner appears with source 'partner' and no hint of
-- who paid; the purchaser's own row stays unreadable to them.
create or replace function core.my_entitlements()
returns table (plan text, source text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.plan, 'own' as source, e.expires_at
    from core.entitlements e
   where e.member_id = core.acting_member()
     and core.entitlement_is_live(e.status, e.expires_at)
  union all
  select e.plan, 'partner' as source, e.expires_at
    from core.entitlements e
    join shared.space_members anyone on anyone.member_id = e.member_id
    join shared.spaces sp on sp.id = anyone.space_id and sp.status = 'active'
    join shared.space_members mine on mine.space_id = anyone.space_id
   where e.plan = 'couple'
     and mine.member_id = core.acting_member()
     and e.member_id <> core.acting_member()
     and core.entitlement_is_live(e.status, e.expires_at);
$$;
revoke all on function core.my_entitlements()
  from public, anon, authenticated, service_role;
grant execute on function core.my_entitlements() to coach_service;

-- The acting member's own grant history, for export. No transaction id.
create or replace function core.my_entitlement_history()
returns table (plan text, status core.subscription_status,
               expires_at timestamptz, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.plan, e.status, e.expires_at, e.created_at, e.updated_at
    from core.entitlements e
   where e.member_id = core.acting_member()
   order by e.created_at;
$$;
revoke all on function core.my_entitlement_history()
  from public, anon, authenticated, service_role;
grant execute on function core.my_entitlement_history() to coach_service;

-- Existing checks now read entitlements, the source of truth, instead of
-- subscriptions directly. Signatures and grants are unchanged.

-- The coach's higher daily limit (plus or couple, own or partner-bought).
create or replace function core.has_couple_plan(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select core.has_entitlement(member, 'couple');
$$;

-- Whether a space is covered by the couple plan, whoever bought it.
create or replace function shared.space_has_plan(space uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select shared.is_member(space) and exists (
    select 1 from shared.space_members m
     where m.space_id = space and core.has_entitlement(m.member_id, 'couple')
  );
$$;

-- Match membership and eligibility read the match grant.
create or replace function match.has_membership(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select core.has_entitlement(member, 'match');
$$;

create or replace function match.is_eligible(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from core.profiles p
      join match.profiles mp on mp.member_id = p.id and mp.open
      join match.verifications v on v.member_id = p.id and v.status = 'verified'
      join match.cities c on c.city = mp.city and c.unlocked_at is not null
     where p.id = member
       and not p.under_review
       and p.relationship_status in ('single', 'separated', 'divorced')
       and p.date_of_birth <= (now() at time zone 'Asia/Kolkata')::date - interval '24 years'
       and not exists (
         select 1 from shared.space_members m join shared.spaces s on s.id = m.space_id and s.status = 'active'
          where m.member_id = p.id and (select count(*) from shared.space_members x where x.space_id = s.id) = 2)
       and core.has_entitlement(p.id, 'match')
  );
$$;
