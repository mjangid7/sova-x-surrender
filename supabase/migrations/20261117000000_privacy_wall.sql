-- The privacy wall (docs/implementation/05-security-and-privacy.md, 03-data-model.md).
--
-- Layer 1, database rules: private rows belong to one member, shared rows to one space.
-- Layer 2, database roles: the coach service can reach core and private only, the
-- mediator service core and shared only. No role holds both.
--
-- Message bodies (coach messages, check-ins, reflections, topic messages) are encrypted
-- by the server functions before they are written, so their columns hold ciphertext
-- envelopes. The database never sees the key.

-- Roles ---------------------------------------------------------------------------------

-- Created without login. Each environment gives them a login and password outside the
-- repository (see supabase/README.md), and the server functions connect as them.
do $$ begin create role coach_service nologin noinherit; exception when duplicate_object then null; end $$;
do $$ begin create role mediator_service nologin noinherit; exception when duplicate_object then null; end $$;
-- The project owner (postgres) may act as either role, for tests and support tooling.
-- On Supabase it is not a superuser, so it needs the membership explicitly.
grant coach_service, mediator_service to postgres;

grant usage on schema core, private to coach_service;
grant usage on schema core, shared to mediator_service;
-- Explicitly nothing on the other side of the wall.
revoke all on schema shared from coach_service;
revoke all on schema private from mediator_service;

-- Who is acting: the member's id from the verified login token. For the app this is set
-- by Supabase; the server functions set request.jwt.claims themselves after verifying the
-- token. It reads the same setting as auth.uid(), but lives in our schema so the service
-- roles need no rights on Supabase's auth schema.
create or replace function core.acting_member()
returns uuid language sql stable set search_path = '' as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid;
$$;
grant execute on function core.acting_member() to anon, authenticated, coach_service, mediator_service;

-- Shared helpers ------------------------------------------------------------------------

create type private.memory_kind as enum ('goal', 'commitment', 'fact');
create type private.memory_status as enum ('active', 'kept');
create type private.coach_role as enum ('member', 'coach');
create type core.member_stage as enum (
  'getting_ready', 'getting_to_know', 'getting_serious', 'starting_again', 'couple'
);
create type shared.space_status as enum ('active', 'closed');
create type shared.topic_status as enum ('open', 'paused', 'agreed', 'closed');
create type shared.author_kind as enum ('member', 'mediator');
create type shared.agreement_status as enum ('draft', 'active', 'needs_change', 'ended');
create type shared.review_outcome as enum ('working', 'needs_change');
create type core.subscription_status as enum ('active', 'grace', 'expired', 'cancelled');
create type core.store as enum ('app_store', 'play_store');

alter table core.profiles
  add column stage core.member_stage not null default 'getting_ready',
  add column under_review boolean not null default false;

-- Private schema ------------------------------------------------------------------------

create table private.coach_threads (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references core.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  summary text,
  memory_processed_at timestamptz,
  stopped boolean not null default false
);
create index coach_threads_member on private.coach_threads (member_id, last_message_at desc);

create table private.coach_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references private.coach_threads (id) on delete cascade,
  member_id uuid not null references core.profiles (id) on delete cascade,
  role private.coach_role not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index coach_messages_thread on private.coach_messages (thread_id, created_at);
comment on column private.coach_messages.body is 'Encrypted envelope, written by the coach function.';

create table private.checkins (
  member_id uuid not null references core.profiles (id) on delete cascade,
  day date not null,
  mood smallint not null check (mood between 1 and 5),
  body text,
  coach_reply text,
  created_at timestamptz not null default now(),
  primary key (member_id, day)
);
comment on column private.checkins.body is 'Encrypted envelope.';

create table private.coach_memory (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references core.profiles (id) on delete cascade,
  kind private.memory_kind not null,
  content text not null check (char_length(content) between 1 and 300),
  status private.memory_status not null default 'active',
  source_thread uuid references private.coach_threads (id) on delete set null,
  created_at timestamptz not null default now()
);
create index coach_memory_member on private.coach_memory (member_id, status);
comment on table private.coach_memory is
  'Readable by the member in settings, and deleted at once when they delete it. The memory job only reads messages newer than coach_threads.memory_processed_at, so a deleted row is not learned again.';

create table private.lesson_progress (
  member_id uuid not null references core.profiles (id) on delete cascade,
  lesson_id uuid not null references core.lessons (id) on delete cascade,
  answer text,
  reflection text,
  completed_at timestamptz,
  primary key (member_id, lesson_id)
);

create table private.reflections (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references core.profiles (id) on delete cascade,
  period date not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (member_id, period)
);

-- A private note for a member, for example after an unsafe shared conversation. Holds a
-- fixed category, never message text, and is shown behind the app lock.
create table private.safety_notes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references core.profiles (id) on delete cascade,
  category text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);

-- Shared schema -------------------------------------------------------------------------

create table shared.spaces (
  id uuid primary key default gen_random_uuid(),
  status shared.space_status not null default 'active',
  created_by uuid not null references core.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table shared.space_members (
  space_id uuid not null references shared.spaces (id) on delete cascade,
  member_id uuid not null references core.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (space_id, member_id)
);
create index space_members_member on shared.space_members (member_id);

-- At most two members per space, and one active space per member.
create or replace function shared.enforce_space_members()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from shared.space_members where space_id = new.space_id) >= 2 then
    raise exception 'A space has at most two members' using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from shared.space_members m join shared.spaces s on s.id = m.space_id
     where m.member_id = new.member_id and s.status = 'active'
  ) then
    raise exception 'A member can be in one active space' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger space_members_limit before insert on shared.space_members
  for each row execute function shared.enforce_space_members();

-- Is the acting member in this space? Security definer so policies can call it without
-- recursing through space_members' own policy.
create or replace function shared.is_member(space uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from shared.space_members
     where space_id = space and member_id = core.acting_member()
  );
$$;
revoke all on function shared.is_member(uuid) from public;
grant execute on function shared.is_member(uuid) to authenticated, mediator_service;

create table shared.invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references shared.spaces (id) on delete cascade,
  token_hash text not null unique,
  message text check (message is null or char_length(message) <= 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references core.profiles (id) on delete set null,
  accepted_at timestamptz
);

create table shared.expectation_shares (
  space_id uuid not null references shared.spaces (id) on delete cascade,
  member_id uuid not null references core.profiles (id) on delete cascade,
  agreed_at timestamptz not null default now(),
  primary key (space_id, member_id)
);

create table shared.topics (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references shared.spaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  step smallint not null default 1 check (step between 1 and 5),
  status shared.topic_status not null default 'open',
  opened_by uuid not null references core.profiles (id) on delete cascade,
  suggested_from_area core.expectation_area,
  turn_member uuid references core.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index topics_space on shared.topics (space_id, created_at desc);

create table shared.topic_messages (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references shared.topics (id) on delete cascade,
  space_id uuid not null references shared.spaces (id) on delete cascade,
  author_kind shared.author_kind not null,
  author_id uuid references core.profiles (id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  check ((author_kind = 'member') = (author_id is not null))
);
create index topic_messages_topic on shared.topic_messages (topic_id, created_at);
comment on column shared.topic_messages.body is 'Encrypted envelope, written by the mediator function.';

create table shared.agreements (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references shared.spaces (id) on delete cascade,
  topic_id uuid references shared.topics (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  status shared.agreement_status not null default 'draft',
  review_on date,
  accepted_a_at timestamptz,
  accepted_b_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'active' or (accepted_a_at is not null and accepted_b_at is not null))
);
create index agreements_space on shared.agreements (space_id, status);

create table shared.agreement_reviews (
  agreement_id uuid not null references shared.agreements (id) on delete cascade,
  member_id uuid not null references core.profiles (id) on delete cascade,
  outcome shared.review_outcome not null,
  created_at timestamptz not null default now(),
  primary key (agreement_id, member_id, created_at)
);

create table shared.appreciations (
  space_id uuid not null references shared.spaces (id) on delete cascade,
  from_member uuid not null references core.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  day date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (space_id, from_member, day)
);

create table shared.weekly_checkins (
  space_id uuid not null references shared.spaces (id) on delete cascade,
  week date not null,
  scheduled_for timestamptz,
  answers jsonb not null default '{}',
  agreement_id uuid references shared.agreements (id) on delete set null,
  completed_at timestamptz,
  primary key (space_id, week)
);

-- Core tables that depend on spaces -----------------------------------------------------

create table core.subscriptions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references shared.spaces (id) on delete set null,
  purchaser_id uuid not null references core.profiles (id) on delete cascade,
  plan text not null,
  status core.subscription_status not null,
  store core.store not null,
  store_transaction_id text not null unique,
  renews_at timestamptz,
  updated_at timestamptz not null default now()
);
comment on table core.subscriptions is 'Written only by the billing webhook.';

-- Ops schema ----------------------------------------------------------------------------

create table ops.usage_daily (
  member_id uuid not null references core.profiles (id) on delete cascade,
  day date not null,
  coach_messages integer not null default 0,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  primary key (member_id, day)
);

create table ops.safety_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references core.profiles (id) on delete set null,
  context text not null check (context in ('me', 'us')),
  category text not null,
  action_taken text not null,
  created_at timestamptz not null default now()
);
comment on table ops.safety_events is 'Records that something was flagged. Never the message text.';

create table ops.audit_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target text,
  created_at timestamptz not null default now()
);

-- Row-level security --------------------------------------------------------------------

do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname in ('private', 'shared', 'ops')
           or (schemaname = 'core' and tablename = 'subscriptions')
  loop
    execute format('alter table %I.%I enable row level security', t.schemaname, t.tablename);
  end loop;
end $$;

-- Private: the member reads their own rows. The coach service reads and writes them,
-- acting for the member. Encrypted rows are written only by the coach service.
grant select, delete on private.coach_threads, private.coach_messages, private.checkins,
  private.reflections, private.safety_notes, private.coach_memory to authenticated;
grant select, insert, update, delete on private.lesson_progress to authenticated;
grant update (seen_at) on private.safety_notes to authenticated;
grant select, insert, update, delete on all tables in schema private to coach_service;

do $$
declare t text;
begin
  foreach t in array array['coach_threads', 'coach_messages', 'checkins', 'coach_memory',
                           'lesson_progress', 'reflections', 'safety_notes']
  loop
    execute format(
      'create policy "Only the owning member" on private.%I for all to authenticated, coach_service
         using (member_id = (select core.acting_member())) with check (member_id = (select core.acting_member()))', t);
  end loop;
end $$;

-- Shared: members of a space read it. Writes that change shared state go through the
-- mediator service, except appreciation notes and agreement reviews, which are simple.
grant select on shared.spaces, shared.space_members, shared.expectation_shares, shared.topics,
  shared.topic_messages, shared.agreements, shared.agreement_reviews, shared.appreciations,
  shared.weekly_checkins to authenticated;
grant insert on shared.appreciations, shared.agreement_reviews, shared.expectation_shares to authenticated;
grant delete on shared.expectation_shares to authenticated;
grant select, insert, update, delete on all tables in schema shared to mediator_service;

create policy "Space members" on shared.spaces for all to authenticated, mediator_service
  using (shared.is_member(id)) with check (shared.is_member(id));
create policy "Space members" on shared.space_members for select to authenticated, mediator_service
  using (shared.is_member(space_id));
do $$
declare t text;
begin
  foreach t in array array['expectation_shares', 'topics', 'topic_messages', 'agreements',
                           'appreciations', 'weekly_checkins']
  loop
    execute format(
      'create policy "Space members" on shared.%I for all to authenticated, mediator_service
         using (shared.is_member(space_id)) with check (shared.is_member(space_id))', t);
  end loop;
end $$;
-- A member writes only their own appreciation, share and review.
create policy "Own rows only" on shared.appreciations as restrictive for insert to authenticated
  with check (from_member = (select core.acting_member()));
create policy "Own rows only" on shared.expectation_shares as restrictive for all to authenticated
  using (member_id = (select core.acting_member())) with check (member_id = (select core.acting_member()));
create policy "Space members" on shared.agreement_reviews for all to authenticated, mediator_service
  using (exists (select 1 from shared.agreements a where a.id = agreement_id and shared.is_member(a.space_id)))
  with check (member_id = (select core.acting_member())
              and exists (select 1 from shared.agreements a where a.id = agreement_id and shared.is_member(a.space_id)));
-- The mediator service adds members (accepting an invite) and reads invites by hash.
create policy "Mediator manages membership" on shared.space_members for insert to mediator_service
  with check (member_id = (select core.acting_member()) or shared.is_member(space_id));
create policy "Mediator manages invites" on shared.invites for all to mediator_service
  using (true) with check (true);

-- Subscriptions: members read their own or their space's. Written by the billing webhook
-- with the service role only.
grant select on core.subscriptions to authenticated;
create policy "Purchaser or space" on core.subscriptions for select to authenticated
  using (purchaser_id = (select core.acting_member()) or (space_id is not null and shared.is_member(space_id)));

-- Ops: server only. No grants to the app or to either service; usage and safety logging
-- go through the narrow functions below.
create or replace function ops.count_coach_message(member uuid, tokens_in integer, tokens_out integer)
returns integer language sql security definer set search_path = '' as $$
  insert into ops.usage_daily as u (member_id, day, coach_messages, tokens_in, tokens_out)
  values (member, (now() at time zone 'Asia/Kolkata')::date, 1, tokens_in, tokens_out)
  on conflict (member_id, day) do update
    set coach_messages = u.coach_messages + 1,
        tokens_in = u.tokens_in + excluded.tokens_in,
        tokens_out = u.tokens_out + excluded.tokens_out
  returning coach_messages;
$$;

create or replace function ops.coach_messages_today(member uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select coach_messages from ops.usage_daily
                    where member_id = member and day = (now() at time zone 'Asia/Kolkata')::date), 0);
$$;

create or replace function ops.log_safety_event(member uuid, context text, category text, action_taken text)
returns void language sql security definer set search_path = '' as $$
  insert into ops.safety_events (member_id, context, category, action_taken)
  values (member, context, category, action_taken);
$$;

revoke all on function ops.count_coach_message(uuid, integer, integer), ops.coach_messages_today(uuid),
  ops.log_safety_event(uuid, text, text, text) from public, anon, authenticated;
grant usage on schema ops to coach_service, mediator_service;
grant execute on function ops.count_coach_message(uuid, integer, integer), ops.coach_messages_today(uuid)
  to coach_service;
grant execute on function ops.log_safety_event(uuid, text, text, text) to coach_service, mediator_service;

-- Crossing the wall, the only way: the mediator leaves a fixed-category safety note for a
-- member at risk (unsafe mediation, step 3). It carries no text from the shared space.
create or replace function private.leave_safety_note(member uuid, note_category text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if note_category not in ('unsafe_mediation', 'self_harm') then
    raise exception 'Unknown safety note category' using errcode = 'check_violation';
  end if;
  insert into private.safety_notes (member_id, category) values (member, note_category);
end;
$$;
revoke all on function private.leave_safety_note(uuid, text) from public, anon, authenticated, coach_service;
grant execute on function private.leave_safety_note(uuid, text) to mediator_service;
-- The mediator may call this one function in the private schema, and nothing else there.
grant usage on schema private to mediator_service;
revoke select, insert, update, delete on all tables in schema private from mediator_service;

-- Expectations are compared by the database, only when both partners agreed (rule 4).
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
  if partner is null or (select count(*) from shared.expectation_shares where space_id = space) < 2 then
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

-- Leaving a space closes it for both, and deletes topic messages (03-data-model.md).
create or replace function shared.leave_space(space uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not shared.is_member(space) then
    raise exception 'Not a member of this space' using errcode = 'insufficient_privilege';
  end if;
  update shared.spaces set status = 'closed', closed_at = now() where id = space and status = 'active';
  delete from shared.topic_messages where space_id = space;
  update shared.topics set status = 'closed' where space_id = space;
  update shared.agreements set status = 'ended' where space_id = space and status <> 'ended';
end;
$$;
revoke all on function shared.leave_space(uuid) from public, anon;
grant execute on function shared.leave_space(uuid) to authenticated;

-- A member in an active space sees their partner's display name, and nothing else of
-- their profile. The view runs as its owner, so core.profiles' own-row policy still
-- hides every other column of the partner's row.
create or replace view shared.partner with (security_barrier = true) as
  select p.id, p.display_name
    from core.profiles p
    join shared.space_members theirs on theirs.member_id = p.id
    join shared.space_members mine on mine.space_id = theirs.space_id
    join shared.spaces s on s.id = mine.space_id and s.status = 'active'
   where mine.member_id = core.acting_member() and theirs.member_id <> core.acting_member();
revoke all on shared.partner from public, anon;
grant select on shared.partner to authenticated;

-- The coach service reads core, but not other members' private details.
grant select on core.profiles, core.expectation_answers, core.lessons to coach_service;
create policy "Coach reads the member it acts for" on core.profiles for select to coach_service
  using (id = (select core.acting_member()));
create policy "Coach reads the member it acts for" on core.expectation_answers for select to coach_service
  using (member_id = (select core.acting_member()));
create policy "Coach reads published lessons" on core.lessons for select to coach_service using (published);
-- The mediator service reads the two members' names and lessons, nothing else in core.
grant select (id, display_name, language) on core.profiles to mediator_service;
create policy "Mediator reads members of its spaces" on core.profiles for select to mediator_service
  using (id = (select core.acting_member()) or exists (
    select 1 from shared.space_members m where m.member_id = core.profiles.id and shared.is_member(m.space_id)));
