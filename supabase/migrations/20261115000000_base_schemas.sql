-- Base data model, milestone 1.
--
-- Data is split into four schemas by who may read it (docs/implementation/03-data-model.md).
-- This migration creates all four schemas with locked-down privileges, and the `core`
-- tables needed before the privacy-wall spike. Tables in `private`, `shared` and `ops`
-- arrive with the features that use them, each with its own access tests.

-- Schemas -----------------------------------------------------------------------------

create schema if not exists core;
create schema if not exists private;
create schema if not exists shared;
create schema if not exists ops;

comment on schema core is 'Accounts, profiles, expectations, lesson content. Readable by the owning member.';
comment on schema private is 'Coach conversations, check-ins, memory. Readable only by the owning member.';
comment on schema shared is 'Couple spaces, topics, agreements. Readable only by the two members of a space.';
comment on schema ops is 'Usage, safety events, audit log. Server functions only, never the app.';

-- Nobody gets anything by default. Each table below grants exactly what it needs.
revoke all on schema core, private, shared, ops from public, anon, authenticated;
grant usage on schema core to anon, authenticated, service_role;
grant usage on schema private, shared to authenticated, service_role;
grant usage on schema ops to service_role;

alter default privileges in schema core, private, shared, ops revoke all on tables from public, anon, authenticated;
alter default privileges in schema core, private, shared, ops revoke all on functions from public, anon, authenticated;
alter default privileges in schema core, private, shared, ops grant all on tables to service_role;

-- Shared helpers -----------------------------------------------------------------------

create or replace function core.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Types --------------------------------------------------------------------------------

create type core.relationship_status as enum ('single', 'dating', 'engaged', 'married');
create type core.language as enum ('en', 'hi');
create type core.expectation_area as enum (
  'money', 'career', 'children', 'household', 'in_laws', 'big_decisions', 'emotional_needs'
);
create type core.expectation_stance as enum ('i_lead', 'partner_leads', 'shared', 'described');
create type core.platform as enum ('android', 'ios');
create type core.gender as enum ('woman', 'man', 'other', 'prefer_not_to_say');
create type core.waitlist_status as enum ('waiting', 'invited', 'joined', 'removed');

-- core.profiles ------------------------------------------------------------------------

create table core.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  date_of_birth date not null,
  relationship_status core.relationship_status not null,
  language core.language not null default 'en',
  reminder_time time,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table core.profiles is 'One row per member. The id is the login user id.';

-- Members must be adults. A check constraint cannot use now(), so a trigger enforces it.
create or replace function core.enforce_adult()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date_of_birth > (current_date - interval '18 years') then
    raise exception 'Members must be at least 18' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_enforce_adult
  before insert or update of date_of_birth on core.profiles
  for each row execute function core.enforce_adult();

create trigger profiles_set_updated_at
  before update on core.profiles
  for each row execute function core.set_updated_at();

alter table core.profiles enable row level security;
grant select, insert, update on core.profiles to authenticated;

create policy "Members read their own profile" on core.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Members create their own profile" on core.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Members update their own profile" on core.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- core.expectation_answers -------------------------------------------------------------

create table core.expectation_answers (
  member_id uuid not null references core.profiles (id) on delete cascade,
  area core.expectation_area not null,
  stance core.expectation_stance not null,
  non_negotiable boolean not null default false,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (member_id, area),
  -- Emotional needs are described in words. Every other area has a leader.
  constraint stance_fits_area check (
    (area = 'emotional_needs' and stance = 'described' and note is not null)
    or (area <> 'emotional_needs' and stance <> 'described')
  )
);

comment on table core.expectation_answers is
  'One row per member per area. Partners never read each other''s rows; comparison goes through a database function added with Us.';

create trigger expectation_answers_set_updated_at
  before update on core.expectation_answers
  for each row execute function core.set_updated_at();

alter table core.expectation_answers enable row level security;
grant select, insert, update, delete on core.expectation_answers to authenticated;

create policy "Members manage their own answers" on core.expectation_answers
  for all to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));

-- core.lessons -------------------------------------------------------------------------

create table core.lessons (
  id uuid primary key default gen_random_uuid(),
  position integer not null check (position > 0),
  title text not null check (char_length(title) > 0),
  body text not null,
  version integer not null default 1 check (version > 0),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (position, version)
);

comment on table core.lessons is 'Lesson content as data, so text changes need no app release.';

create trigger lessons_set_updated_at
  before update on core.lessons
  for each row execute function core.set_updated_at();

alter table core.lessons enable row level security;
grant select on core.lessons to anon, authenticated;

create policy "Everyone reads published lessons" on core.lessons
  for select to anon, authenticated using (published);

-- core.push_tokens ---------------------------------------------------------------------

create table core.push_tokens (
  member_id uuid not null references core.profiles (id) on delete cascade,
  token text not null unique,
  platform core.platform not null,
  created_at timestamptz not null default now(),
  primary key (member_id, token)
);

comment on table core.push_tokens is 'One row per device. A member can have several devices.';

alter table core.push_tokens enable row level security;
grant select, insert, delete on core.push_tokens to authenticated;

create policy "Members manage their own devices" on core.push_tokens
  for all to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));

-- core.waitlist ------------------------------------------------------------------------

create table core.waitlist (
  id uuid primary key default gen_random_uuid(),
  contact text not null unique,
  age integer not null check (age between 18 and 100),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  gender core.gender not null,
  status core.waitlist_status not null default 'waiting',
  headline_variant text not null,
  invited_by uuid references core.waitlist (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table core.waitlist is
  'Written and read only by the website''s server code with the service role. No app access.';

-- Row-level security on with no policies: anon and authenticated see nothing.
alter table core.waitlist enable row level security;
