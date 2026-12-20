-- Waitlist website (Release 0): quiz results, partner invites, site events and the
-- Gate 1 measures. Every table here is written and read only by the website's server
-- code with the service role. Row-level security is on with no policies, and anon and
-- authenticated have no grants, so the app and the browser can never read them.

create type core.relationship as enum ('single', 'partnered');
create type core.site_event_kind as enum ('landing_view', 'quiz_start', 'quiz_complete');

alter table core.waitlist
  add column relationship core.relationship not null default 'single',
  add column consent_at timestamptz not null default now(),
  add column consent_version text not null default '2026-11',
  add column language core.language not null default 'en';

alter table core.waitlist alter column relationship drop default;
alter table core.waitlist alter column consent_at drop default;

-- A finished quiz. The share page shows only `summary`, never `answers`.
create table core.quiz_results (
  id uuid primary key default gen_random_uuid(),
  share_code text not null unique check (share_code ~ '^[A-Za-z0-9_-]{10,32}$'),
  visitor_id text not null,
  headline_variant text not null,
  answers jsonb not null,
  summary jsonb not null,
  style text not null,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  waitlist_id uuid references core.waitlist (id) on delete set null,
  created_at timestamptz not null default now()
);

create index quiz_results_waitlist_id on core.quiz_results (waitlist_id);
alter table core.quiz_results enable row level security;

-- A link a partnered sign-up sends to their partner. Only a hash of the code would be
-- needed for the app's invites (03-data-model.md); waitlist invite codes are public
-- referral links that grant nothing, so the code is stored as is.
create table core.waitlist_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Za-z0-9_-]{8,32}$'),
  from_waitlist_id uuid not null references core.waitlist (id) on delete cascade,
  created_at timestamptz not null default now(),
  first_opened_at timestamptz
);

create index waitlist_invites_from on core.waitlist_invites (from_waitlist_id);
alter table core.waitlist_invites enable row level security;

-- Who invited a sign-up now points at the invite, not straight at a person.
alter table core.waitlist drop constraint waitlist_invited_by_fkey;
alter table core.waitlist
  add constraint waitlist_invited_by_fkey
  foreign key (invited_by) references core.waitlist_invites (id) on delete set null;

-- Anonymous funnel events. No contact details, no answers.
create table core.site_events (
  id bigint generated always as identity primary key,
  kind core.site_event_kind not null,
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  headline_variant text not null,
  created_at timestamptz not null default now(),
  unique (kind, visitor_id)
);

create index site_events_kind_variant on core.site_events (kind, headline_variant);
alter table core.site_events enable row level security;

-- The five Gate 1 measures (docs/05-launch-and-validation.md), computed by the database
-- so the dashboard never loads raw rows.
create or replace function core.gate1_measures(since timestamptz default now() - interval '28 days')
returns table (
  signups integer,
  quiz_starts integer,
  quiz_completions integer,
  partnered_signups integer,
  partnered_who_invited integer,
  invites_sent integer,
  invited_signups integer,
  women integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*)::int from core.waitlist w where w.created_at >= since),
    (select count(*)::int from core.site_events e where e.kind = 'quiz_start' and e.created_at >= since),
    (select count(*)::int from core.site_events e where e.kind = 'quiz_complete' and e.created_at >= since),
    (select count(*)::int from core.waitlist w where w.relationship = 'partnered' and w.created_at >= since),
    (select count(distinct i.from_waitlist_id)::int
       from core.waitlist_invites i join core.waitlist w on w.id = i.from_waitlist_id
      where w.relationship = 'partnered' and w.created_at >= since),
    (select count(*)::int from core.waitlist_invites i where i.created_at >= since),
    (select count(*)::int from core.waitlist w where w.invited_by is not null and w.created_at >= since),
    (select count(*)::int from core.waitlist w where w.gender = 'woman' and w.created_at >= since);
$$;

create or replace function core.headline_measures(since timestamptz default now() - interval '28 days')
returns table (headline_variant text, views integer, signups integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select v.headline_variant,
         count(*)::int as views,
         (select count(*)::int from core.waitlist w
           where w.headline_variant = v.headline_variant and w.created_at >= since) as signups
    from core.site_events v
   where v.kind = 'landing_view' and v.created_at >= since
   group by v.headline_variant
   order by v.headline_variant;
$$;

revoke all on function core.gate1_measures(timestamptz), core.headline_measures(timestamptz)
  from public, anon, authenticated;
grant execute on function core.gate1_measures(timestamptz), core.headline_measures(timestamptz)
  to service_role;
