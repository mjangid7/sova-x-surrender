-- Consent ledger (Phase 0 issue #6; PRD Q6 / FR-CO-1..5).
--
-- Default-off, explicit opt-in per share, revocable, first-class ledger. The
-- ledger is append-only: granting and revoking both insert a row, and the
-- current state of a share is its latest row. No row means off.
--
-- Access model, following the privacy wall:
--   * The member (authenticated) reads their own rows and the current-state
--     view, and nothing else. No direct insert/update/delete, so a client
--     cannot fabricate or rewrite consent history or timestamps.
--   * coach_service / mediator_service / match_service have NO direct table
--     or view access. They may only call narrow security-definer functions
--     pinned to core.acting_member(): record a decision for the acting
--     member, and (coach only, for settings/export) list that member's rows.
--     has_consent() returns one boolean for enforcement checks.
--   * Onboarding consent moves off core.profiles.consent_at/consent_version:
--     existing values are seeded into the ledger below, and the columns are
--     removed from the authenticated grant (rls-role-audit follow-up 4), so
--     members can no longer fabricate consent timestamps. The columns stay
--     for now as the migration source; drop them in a later migration once
--     no deployed client writes them.

create table core.consent_ledger (
  id uuid primary key default gen_random_uuid(),
  -- Monotonic order for "latest row wins", even within one timestamp.
  seq bigint generated always as identity unique,
  member_id uuid not null references core.profiles (id) on delete cascade,
  scope text not null check (scope in (
    'privacy_terms', 'checkin_visibility', 'cycle_empathy_cues',
    'partner_coach_cues', 'expectations_profile_share', 'expectations_compare',
    'photo_reveal', 'family_share_link')),
  grantee_type text not null check (grantee_type in (
    'sova', 'partner', 'partner_coach', 'match', 'family')),
  -- Specific space/member/link for contextual shares; null for standing shares.
  grantee_id uuid,
  action text not null check (action in ('granted', 'revoked')),
  version text not null check (char_length(btrim(version)) between 1 and 20),
  source text not null check (source in (
    'onboarding', 'settings', 'cycle', 'us_compare', 'match_family_link',
    'match_photo_reveal', 'migration_profile_consent')),
  created_at timestamptz not null default now(),
  -- A scope can only be shared with its own kind of grantee.
  constraint consent_scope_grantee check (
    (scope = 'privacy_terms' and grantee_type = 'sova' and grantee_id is null)
    or (scope in ('checkin_visibility', 'cycle_empathy_cues', 'expectations_compare')
        and grantee_type = 'partner')
    or (scope = 'partner_coach_cues' and grantee_type = 'partner_coach')
    or (scope = 'expectations_profile_share' and grantee_type in ('partner', 'family'))
    or (scope = 'photo_reveal' and grantee_type = 'match')
    or (scope = 'family_share_link' and grantee_type = 'family')),
  -- Contextual shares name their context; standing shares may name a partner.
  constraint consent_contextual_grantee check (
    scope not in ('expectations_compare', 'photo_reveal', 'family_share_link')
    or grantee_id is not null)
);

comment on table core.consent_ledger is
  'Append-only consent history. Latest row per member/scope/grantee is the current state; no row means off. Members read their own rows; writes go through core.record_consent.';

create index consent_ledger_member_scope_seq_idx
  on core.consent_ledger (member_id, scope, grantee_type, grantee_id, seq desc);

alter table core.consent_ledger enable row level security;
revoke all on core.consent_ledger
  from public, anon, authenticated, coach_service, mediator_service, match_service, service_role;
grant select on core.consent_ledger to authenticated;
create policy "Members read their own consent history" on core.consent_ledger
  for select to authenticated using (member_id = (select auth.uid()));

-- Current state: latest row per member/scope/grantee. Owner-run view, so the
-- member filter is in the view itself; only authenticated may select it.
create view core.consent_current with (security_barrier = true) as
  select distinct on (member_id, scope, grantee_type,
                      coalesce(grantee_id, '00000000-0000-0000-0000-000000000000'::uuid))
         id, member_id, scope, grantee_type, grantee_id, action,
         action = 'granted' as granted, version, source, created_at
    from core.consent_ledger
   where member_id = (select auth.uid())
   order by member_id, scope, grantee_type,
            coalesce(grantee_id, '00000000-0000-0000-0000-000000000000'::uuid), seq desc;

comment on view core.consent_current is
  'The acting member''s current consent state, one row per scope/grantee. Absence of a row means off.';

revoke all on core.consent_current
  from public, anon, authenticated, coach_service, mediator_service, match_service, service_role;
grant select on core.consent_current to authenticated;

-- Record a decision for the acting member. The member is never a parameter,
-- so no caller can record consent for someone else.
create or replace function core.record_consent(
  consent_scope text,
  consent_action text,
  consent_version text,
  consent_source text,
  consent_grantee_type text default null,
  consent_grantee_id uuid default null)
returns table (
  id uuid, scope text, grantee_type text, grantee_id uuid, action text,
  version text, source text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := core.acting_member();
  grantee text := coalesce(consent_grantee_type, case consent_scope
    when 'privacy_terms' then 'sova'
    when 'partner_coach_cues' then 'partner_coach'
    when 'photo_reveal' then 'match'
    when 'family_share_link' then 'family'
    else 'partner' end);
begin
  if me is null then
    raise exception 'consent requires an acting member' using errcode = '42501';
  end if;
  if not exists (select 1 from core.profiles p where p.id = me) then
    raise exception 'consent requires a profile' using errcode = '42501';
  end if;
  return query
    insert into core.consent_ledger
      (member_id, scope, grantee_type, grantee_id, action, version, source)
    values (me, consent_scope, grantee, consent_grantee_id,
            consent_action, consent_version, consent_source)
    returning consent_ledger.id, consent_ledger.scope, consent_ledger.grantee_type,
              consent_ledger.grantee_id, consent_ledger.action, consent_ledger.version,
              consent_ledger.source, consent_ledger.created_at;
end;
$$;

-- The acting member's history, newest first. max_rows null means all of it
-- (export); settings asks for a bounded page.
create or replace function core.list_consent_ledger(max_rows integer default 200)
returns table (
  id uuid, scope text, grantee_type text, grantee_id uuid, action text,
  version text, source text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id, l.scope, l.grantee_type, l.grantee_id, l.action,
         l.version, l.source, l.created_at
    from core.consent_ledger l
   where l.member_id = core.acting_member()
   order by l.seq desc
   limit max_rows;
$$;

-- The acting member's current state, for settings and enforcement in `me`.
create or replace function core.current_consent()
returns table (
  id uuid, scope text, grantee_type text, grantee_id uuid, action text,
  granted boolean, version text, source text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct on (l.scope, l.grantee_type,
                      coalesce(l.grantee_id, '00000000-0000-0000-0000-000000000000'::uuid))
         l.id, l.scope, l.grantee_type, l.grantee_id, l.action,
         l.action = 'granted', l.version, l.source, l.created_at
    from core.consent_ledger l
   where l.member_id = core.acting_member()
   order by l.scope, l.grantee_type,
            coalesce(l.grantee_id, '00000000-0000-0000-0000-000000000000'::uuid), l.seq desc;
$$;

-- One boolean for enforcement checks (coach context, empathy cues, photo
-- reveal, family links). Reveals nothing else about the ledger.
create or replace function core.has_consent(
  member uuid, consent_scope text, consent_grantee_id uuid default null)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select l.action = 'granted'
      from core.consent_ledger l
     where l.member_id = member and l.scope = consent_scope
       and l.grantee_id is not distinct from consent_grantee_id
     order by l.seq desc
     limit 1), false);
$$;

revoke all on function
  core.record_consent(text, text, text, text, text, uuid),
  core.list_consent_ledger(integer),
  core.current_consent(),
  core.has_consent(uuid, text, uuid)
  from public, anon, authenticated, service_role;
-- Recording happens where the decision is made: settings/onboarding (`me`,
-- coach_service), compare (`us`, mediator_service), family link (`match`).
grant execute on function core.record_consent(text, text, text, text, text, uuid)
  to coach_service, mediator_service, match_service;
-- History/current are owner-facing through `me` only.
grant execute on function core.list_consent_ledger(integer), core.current_consent()
  to coach_service;
grant execute on function core.has_consent(uuid, text, uuid)
  to coach_service, mediator_service, match_service;

-- Seed existing onboarding consent. The recorded timestamp/version carry over;
-- every other share starts off, including for existing members (FR-CO-2).
insert into core.consent_ledger
  (member_id, scope, grantee_type, grantee_id, action, version, source, created_at)
select id, 'privacy_terms', 'sova', null, 'granted',
       coalesce(nullif(btrim(consent_version), ''), '2026-11'),
       'migration_profile_consent', consent_at
  from core.profiles
 where consent_at is not null;

-- Members no longer write consent columns directly; onboarding records
-- through the server into the ledger.
revoke insert (consent_at, consent_version), update (consent_at, consent_version)
  on core.profiles from authenticated;
comment on column core.profiles.consent_at is
  'Deprecated: superseded by core.consent_ledger (issue #6). Kept as the seed source; not client-writable.';
comment on column core.profiles.consent_version is
  'Deprecated: superseded by core.consent_ledger (issue #6). Kept as the seed source; not client-writable.';

-- Default-off also binds the system: becoming a couple used to pre-agree the
-- expectations comparison for both members. Each member now opts in
-- themselves (POST /us/compare/agree, mirrored into the ledger).
create or replace function match.make_couple(conversation uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c match.conversations;
  s match.suggestions;
  space uuid;
begin
  if not match.in_conversation(conversation) then
    raise exception 'Not in this conversation' using errcode = 'insufficient_privilege';
  end if;
  select * into c from match.conversations where id = conversation for update;
  select * into s from match.suggestions where id = c.suggestion_id;
  if c.status <> 'open' or not (c.a_wants_couple and c.b_wants_couple) then
    raise exception 'not_ready' using errcode = 'check_violation';
  end if;
  if exists (select 1 from shared.space_members m join shared.spaces sp on sp.id = m.space_id
              where m.member_id in (s.a, s.b) and sp.status = 'active'
                and (select count(*) from shared.space_members x where x.space_id = sp.id) = 2) then
    raise exception 'already_paired' using errcode = 'check_violation';
  end if;
  update shared.spaces sp set status = 'closed', closed_at = now()
   where sp.status = 'active' and exists (select 1 from shared.space_members m
                                           where m.space_id = sp.id and m.member_id in (s.a, s.b));
  insert into shared.spaces (created_by) values (core.acting_member()) returning id into space;
  insert into shared.space_members (space_id, member_id) values (space, s.a), (space, s.b);
  -- No expectation_shares rows: comparison consent is each member's own opt-in.
  update match.conversations set status = 'coupled' where id = conversation;
  update match.profiles set open = false where member_id in (s.a, s.b);
  update core.profiles set relationship_status = 'dating'
   where id in (s.a, s.b) and relationship_status in ('single', 'separated', 'divorced');
  return space;
end;
$$;
revoke all on function match.make_couple(uuid) from public, anon, authenticated;
grant execute on function match.make_couple(uuid) to match_service;

-- Existing explicit contextual grants carry into the ledger, so enforcement
-- below does not silently switch off a share the member already agreed to.
insert into core.consent_ledger
  (member_id, scope, grantee_type, grantee_id, action, version, source, created_at)
select member_id, 'expectations_compare', 'partner', space_id, 'granted',
       '2026-11', 'us_compare', agreed_at
  from shared.expectation_shares;

insert into core.consent_ledger
  (member_id, scope, grantee_type, grantee_id, action, version, source, created_at)
select subject, 'family_share_link', 'family', suggestion_id, 'granted',
       '2026-11', 'match_family_link', consented_at
  from match.family_links
 where consented_at is not null and declined_at is null;

-- Revoking in settings must stop the share, not just record the wish: the
-- comparison and family view now require the ledger grant as well as their
-- enforcement rows.
create or replace function shared.compare_expectations(space uuid)
returns table (
  area core.expectation_area,
  my_stance core.expectation_stance,
  partner_stance core.expectation_stance,
  my_non_negotiable boolean,
  partner_non_negotiable boolean,
  aligned boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := core.acting_member();
  partner uuid;
begin
  if not shared.is_member(space) then
    raise exception 'Not a member of this space' using errcode = 'insufficient_privilege';
  end if;
  select member_id into partner from shared.space_members where space_id = space and member_id <> me;
  if partner is null
     or (select count(*) from shared.expectation_shares where space_id = space) < 2
     or not core.has_consent(me, 'expectations_compare', space)
     or not core.has_consent(partner, 'expectations_compare', space) then
    return;
  end if;
  return query
    select a.area, a.stance, b.stance, a.non_negotiable, b.non_negotiable,
           (a.stance = 'shared' and b.stance = 'shared')
           or (a.stance = 'i_lead' and b.stance = 'partner_leads')
           or (a.stance = 'partner_leads' and b.stance = 'i_lead')
           or (a.stance = 'described' and b.stance = 'described')
      from core.expectation_answers a
      join core.expectation_answers b on b.area = a.area and b.member_id = partner
     where a.member_id = me
     order by a.area;
end;
$$;
revoke all on function shared.compare_expectations(uuid) from public, anon;
grant execute on function shared.compare_expectations(uuid) to authenticated, mediator_service;

create or replace function match.family_view(hash text)
returns table (first_name text, age integer, city text, about text, verified boolean,
               expectations jsonb)
language sql stable security definer set search_path = '' as $$
  select split_part(p.display_name, ' ', 1),
         extract(year from age(now() at time zone 'Asia/Kolkata', p.date_of_birth))::int,
         mp.city, mp.about,
         coalesce((select v.status = 'verified' from match.verifications v where v.member_id = p.id), false),
         coalesce((select jsonb_object_agg(e.area, e.stance) from core.expectation_answers e where e.member_id = p.id), '{}')
    from match.family_links f
    join core.profiles p on p.id = f.subject
    left join match.profiles mp on mp.member_id = p.id
   where f.token_hash = hash and f.consented_at is not null and f.declined_at is null
     and f.expires_at > now()
     and core.has_consent(f.subject, 'family_share_link', f.suggestion_id);
$$;
revoke all on function match.family_view(text) from public, anon, authenticated;
grant execute on function match.family_view(text) to match_service;
