-- Release 3, Match (docs/04-product-scope-and-roadmap.md; docs/06-trust-safety-and-legal.md):
-- ID verification, a few suggested matches a week with reasons for the fit, guided first
-- conversations, view-only family sharing with consent, report and block, and city unlock.
-- Built behind the MATCH_ENABLED flag until Gate 3.
--
-- The `match` function connects as match_service. Like the mediator, it has no rights on
-- the private schema: nothing from Me is ever used for matching (rule 1).

create schema if not exists match;
revoke all on schema match from public, anon;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'match_service') then
    create role match_service nologin noinherit;
  end if;
end;
$$;
grant match_service to postgres;
grant usage on schema core, match to match_service;
grant usage on schema match to authenticated;
grant execute on function core.acting_member() to match_service;

create type match.verification_status as enum ('pending', 'verified', 'failed');
create type match.response as enum ('interested', 'pass');
create type match.conversation_status as enum ('open', 'closed', 'coupled');
create type match.message_kind as enum ('member', 'guide');
create type match.report_reason as enum ('disrespect', 'fake', 'harassment', 'married', 'underage', 'other');

-- Verification: the provider checks a government ID; we keep the result, not the document.
create table match.verifications (
  member_id uuid primary key references core.profiles (id) on delete cascade,
  status match.verification_status not null default 'pending',
  provider text not null,
  provider_ref text unique,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Cities open one by one, when they reach 300 verified single members aged 24 or over,
-- at least 40% of them women (docs/05-launch-and-validation.md, "When Match opens").
create table match.cities (
  city text primary key check (city = lower(btrim(city)) and char_length(city) between 2 and 60),
  unlocked_at timestamptz,
  min_members integer not null default 300,
  min_women_share numeric not null default 0.40
);

-- What a member shows in Match. Expectations come from core.expectation_answers.
create table match.profiles (
  member_id uuid primary key references core.profiles (id) on delete cascade,
  city text not null references match.cities (city),
  gender core.gender not null check (gender in ('woman', 'man')),
  seeking core.gender not null check (seeking in ('woman', 'man')),
  min_age smallint not null default 24 check (min_age >= 24),
  max_age smallint not null default 40 check (max_age <= 60),
  about text check (char_length(about) <= 500),
  open boolean not null default true,
  updated_at timestamptz not null default now(),
  check (min_age <= max_age)
);

-- A few chosen people a week, never open browsing (rule 6). `a` < `b` so a pair is stored
-- once; reasons are computed when the suggestion is made, from both members' expectations.
create table match.suggestions (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references core.profiles (id) on delete cascade,
  b uuid not null references core.profiles (id) on delete cascade,
  week date not null,
  score smallint not null,
  aligned_areas core.expectation_area[] not null default '{}',
  differing_areas core.expectation_area[] not null default '{}',
  a_response match.response,
  b_response match.response,
  created_at timestamptz not null default now(),
  check (a < b),
  unique (a, b)
);
create index suggestions_a on match.suggestions (a, week);
create index suggestions_b on match.suggestions (b, week);

create table match.conversations (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null unique references match.suggestions (id) on delete cascade,
  status match.conversation_status not null default 'open',
  a_wants_couple boolean not null default false,
  b_wants_couple boolean not null default false,
  created_at timestamptz not null default now()
);

create table match.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references match.conversations (id) on delete cascade,
  kind match.message_kind not null,
  author_id uuid references core.profiles (id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  check (kind = 'member' or author_id is null)
);
create index messages_conversation on match.messages (conversation_id, created_at);
comment on column match.messages.body is
  'Encrypted envelope for member messages. A guide line holds the areas to open on, as JSON.';

create table match.blocks (
  blocker uuid not null references core.profiles (id) on delete cascade,
  blocked uuid not null references core.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

create table match.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references core.profiles (id) on delete set null,
  reported uuid not null references core.profiles (id) on delete cascade,
  reason match.report_reason not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
comment on table match.reports is 'A reason category only, never free text or message content.';

-- Family sharing: a member asks to show a match's profile to their parents; the link works
-- only after that match agrees, and expires seven days later (docs/06, "Family sharing
-- needs consent"). Only a hash of the link token is stored.
create table match.family_links (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null references match.suggestions (id) on delete cascade,
  requester uuid not null references core.profiles (id) on delete cascade,
  subject uuid not null references core.profiles (id) on delete cascade,
  token_hash text not null unique,
  consented_at timestamptz,
  declined_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (requester <> subject)
);

-- Row-level security ---------------------------------------------------------------------

alter table match.verifications enable row level security;
alter table match.cities enable row level security;
alter table match.profiles enable row level security;
alter table match.suggestions enable row level security;
alter table match.conversations enable row level security;
alter table match.messages enable row level security;
alter table match.blocks enable row level security;
alter table match.reports enable row level security;
alter table match.family_links enable row level security;

-- Is the acting member one side of this suggestion? Security definer, so policies on
-- other tables can call it without recursing.
create or replace function match.in_suggestion(suggestion uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from match.suggestions s
                  where s.id = suggestion and core.acting_member() in (s.a, s.b));
$$;
create or replace function match.in_conversation(conversation uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from match.conversations c join match.suggestions s on s.id = c.suggestion_id
                  where c.id = conversation and core.acting_member() in (s.a, s.b));
$$;
-- Two members who have been suggested to each other and neither blocked the other.
create or replace function match.suggested_to_me(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from match.suggestions s
     where (s.a = core.acting_member() and s.b = member) or (s.b = core.acting_member() and s.a = member))
    and not exists (
    select 1 from match.blocks
     where (blocker = member and blocked = core.acting_member())
        or (blocker = core.acting_member() and blocked = member));
$$;
revoke all on function match.in_suggestion(uuid), match.in_conversation(uuid), match.suggested_to_me(uuid)
  from public, anon;
grant execute on function match.in_suggestion(uuid), match.in_conversation(uuid), match.suggested_to_me(uuid)
  to authenticated, match_service;

grant select, insert, update, delete on all tables in schema match to match_service;
grant select on match.cities to authenticated;
create policy "Anyone signed in sees cities" on match.cities for select to authenticated, match_service using (true);
create policy "New cities start locked" on match.cities for insert to match_service
  with check (unlocked_at is null and min_members = 300 and min_women_share = 0.40);
create policy "Own verification" on match.verifications for select to match_service
  using (member_id = (select core.acting_member()));
-- Local development only: there is no provider, so the app can complete its own check.
-- Production has no 'development' rows, because the function refuses that route there.
create policy "Development checks" on match.verifications for update to match_service
  using (member_id = (select core.acting_member()) and provider = 'development')
  with check (member_id = (select core.acting_member()) and provider = 'development');
create policy "Own or suggested profile" on match.profiles for select to match_service
  using (member_id = (select core.acting_member()) or match.suggested_to_me(member_id));
create policy "Own profile" on match.profiles for insert to match_service
  with check (member_id = (select core.acting_member()));
create policy "Own profile changes" on match.profiles for update to match_service
  using (member_id = (select core.acting_member())) with check (member_id = (select core.acting_member()));
create policy "Own profile removal" on match.profiles for delete to match_service
  using (member_id = (select core.acting_member()));
create policy "Either side" on match.suggestions for select to match_service
  using ((select core.acting_member()) in (a, b));
create policy "Either side responds" on match.suggestions for update to match_service
  using ((select core.acting_member()) in (a, b)) with check ((select core.acting_member()) in (a, b));
create policy "Either side" on match.conversations for all to match_service
  using (match.in_suggestion(suggestion_id)) with check (match.in_suggestion(suggestion_id));
create policy "Either side" on match.messages for all to match_service
  using (match.in_conversation(conversation_id)) with check (match.in_conversation(conversation_id));
create policy "Own blocks" on match.blocks for all to match_service
  using (blocker = (select core.acting_member())) with check (blocker = (select core.acting_member()));
create policy "Report someone suggested" on match.reports for insert to match_service
  with check (reporter = (select core.acting_member()) and match.suggested_to_me(reported));
create policy "Either party" on match.family_links for all to match_service
  using ((select core.acting_member()) in (requester, subject))
  with check ((select core.acting_member()) in (requester, subject) and match.in_suggestion(suggestion_id));

-- The match service reads first names, birth dates and statuses of the acting member and
-- the people suggested to them, and nothing else in core. Never private.
grant select (id, display_name, date_of_birth, relationship_status, language, under_review)
  on core.profiles to match_service;
create policy "Match reads members suggested to it" on core.profiles for select to match_service
  using (id = (select core.acting_member()) or match.suggested_to_me(id));
grant select on core.expectation_answers to match_service;
create policy "Match reads its own member's expectations" on core.expectation_answers for select to match_service
  using (member_id = (select core.acting_member()));
grant select on core.push_tokens to match_service;
grant usage on schema ops, private to match_service;
grant execute on function ops.log_safety_event(uuid, text, text, text) to match_service;
grant execute on function private.leave_safety_note(uuid, text) to match_service;
grant execute on function core.flag_under_review(uuid) to match_service;
revoke select, insert, update, delete on all tables in schema private from match_service;
alter table ops.safety_events drop constraint if exists safety_events_context_check;
alter table ops.safety_events add constraint safety_events_context_check check (context in ('me', 'us', 'match'));

-- Eligibility -----------------------------------------------------------------------------

-- Who can be suggested, and see suggestions: verified, 24 or over (rule "Under 24"),
-- single, separated or divorced, not under review, open to matching in an unlocked city,
-- not already in a two-member shared space, and with Match membership.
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
       and exists (
         select 1 from core.subscriptions sub
          where sub.purchaser_id = p.id and sub.plan = 'match'
            and ((sub.status in ('active', 'grace') and (sub.renews_at is null or sub.renews_at > now() - interval '3 days'))
                 or (sub.status = 'cancelled' and sub.renews_at > now())))
  );
$$;
revoke all on function match.is_eligible(uuid) from public, anon, authenticated;
grant execute on function match.is_eligible(uuid) to match_service, coach_service;

-- Weekly suggestions -----------------------------------------------------------------------

-- Two answers fit when both share it, when one leads where the other wants their partner
-- to lead, or, for emotional needs, when both chose the same need.
create or replace function match.answers_fit(
  x core.expectation_stance, x_note text, y core.expectation_stance, y_note text
)
returns boolean language sql immutable set search_path = '' as $$
  select (x = 'shared' and y = 'shared')
      or (x = 'i_lead' and y = 'partner_leads')
      or (x = 'partner_leads' and y = 'i_lead')
      or (x = 'described' and y = 'described' and x_note = y_note);
$$;

-- Makes this week's suggestions: up to `per_member` each, best fit first. A pair is never
-- suggested twice, never across a block, never across a non-negotiable that does not fit,
-- and only when each fits the other's gender and age preferences. Returns how many it made.
create or replace function match.make_weekly_suggestions(per_member integer default 3)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  this_week date := date_trunc('week', now() at time zone 'Asia/Kolkata')::date;
  made integer := 0;
  pair record;
begin
  -- Cities that reached their threshold open now.
  update match.cities c set unlocked_at = now()
   where c.unlocked_at is null
     and (select count(*) from match.profiles mp
            join match.verifications v on v.member_id = mp.member_id and v.status = 'verified'
            join core.profiles p on p.id = mp.member_id
           where mp.city = c.city
             and p.date_of_birth <= current_date - interval '24 years') >= c.min_members
     and (select avg((mp.gender = 'woman')::int) from match.profiles mp
            join match.verifications v on v.member_id = mp.member_id and v.status = 'verified'
           where mp.city = c.city) >= c.min_women_share;

  create temp table eligible on commit drop as
    select p.id, mp.city, mp.gender, mp.seeking, mp.min_age, mp.max_age,
           extract(year from age(now() at time zone 'Asia/Kolkata', p.date_of_birth))::int as age
      from core.profiles p join match.profiles mp on mp.member_id = p.id
     where match.is_eligible(p.id);

  create temp table candidates on commit drop as
    select least(x.id, y.id) as a, greatest(x.id, y.id) as b,
           count(*) filter (where match.answers_fit(ax.stance, ax.note, ay.stance, ay.note))::smallint as score,
           array_agg(ax.area order by ax.area) filter (where match.answers_fit(ax.stance, ax.note, ay.stance, ay.note)) as aligned,
           array_agg(ax.area order by ax.area) filter (where not match.answers_fit(ax.stance, ax.note, ay.stance, ay.note)) as differing,
           bool_or((ax.non_negotiable or ay.non_negotiable) and not match.answers_fit(ax.stance, ax.note, ay.stance, ay.note)) as conflict,
           count(*) as answered
      from eligible x
      join eligible y on y.id > x.id and y.city = x.city
       and y.gender = x.seeking and x.gender = y.seeking
       and y.age between x.min_age and x.max_age and x.age between y.min_age and y.max_age
      join core.expectation_answers ax on ax.member_id = x.id
      join core.expectation_answers ay on ay.member_id = y.id and ay.area = ax.area
     where not exists (select 1 from match.suggestions s where s.a = least(x.id, y.id) and s.b = greatest(x.id, y.id))
       and not exists (select 1 from match.blocks bl where (bl.blocker = x.id and bl.blocked = y.id)
                                                       or (bl.blocker = y.id and bl.blocked = x.id))
     group by 1, 2;

  for pair in
    select * from candidates where not conflict and answered >= 5 order by score desc, random()
  loop
    if (select count(*) from match.suggestions s where s.week = this_week and pair.a in (s.a, s.b)) < per_member
       and (select count(*) from match.suggestions s where s.week = this_week and pair.b in (s.a, s.b)) < per_member then
      insert into match.suggestions (a, b, week, score, aligned_areas, differing_areas)
      values (pair.a, pair.b, this_week, pair.score, coalesce(pair.aligned, '{}'), coalesce(pair.differing, '{}'));
      made := made + 1;
    end if;
  end loop;
  return made;
end;
$$;
revoke all on function match.make_weekly_suggestions(integer) from public, anon, authenticated, match_service;
grant execute on function match.make_weekly_suggestions(integer) to coach_service;
grant usage on schema match to coach_service;

-- Verification results arrive from the provider's webhook, through the service role.
create or replace function match.record_verification(ref text, ok boolean)
returns void language sql security definer set search_path = '' as $$
  update match.verifications
     set status = case when ok then 'verified'::match.verification_status else 'failed' end,
         verified_at = case when ok then now() end, updated_at = now()
   where provider_ref = ref;
$$;
revoke all on function match.record_verification(text, boolean) from public, anon, authenticated, match_service;
grant execute on function match.record_verification(text, boolean) to service_role;

-- A pattern of reports removes the account from Match pending review (docs/06): three
-- different members within 90 days.
create or replace function match.after_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(distinct reporter) from match.reports
       where reported = new.reported and created_at > now() - interval '90 days') >= 3 then
    update core.profiles set under_review = true where id = new.reported;
  end if;
  return new;
end;
$$;
create trigger reports_pattern after insert on match.reports
  for each row execute function match.after_report();

-- When two matched members decide to be a couple, their conversation becomes a shared space
-- in Us, with the expectations comparison already agreed (docs/04, "After a match").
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
  -- Unanswered invitations of their own close, as when accepting an invitation.
  update shared.spaces sp set status = 'closed', closed_at = now()
   where sp.status = 'active' and exists (select 1 from shared.space_members m
                                           where m.space_id = sp.id and m.member_id in (s.a, s.b));
  insert into shared.spaces (created_by) values (core.acting_member()) returning id into space;
  insert into shared.space_members (space_id, member_id) values (space, s.a), (space, s.b);
  insert into shared.expectation_shares (space_id, member_id) values (space, s.a), (space, s.b);
  update match.conversations set status = 'coupled' where id = conversation;
  update match.profiles set open = false where member_id in (s.a, s.b);
  update core.profiles set relationship_status = 'dating'
   where id in (s.a, s.b) and relationship_status in ('single', 'separated', 'divorced');
  return space;
end;
$$;
revoke all on function match.make_couple(uuid) from public, anon, authenticated;
grant execute on function match.make_couple(uuid) to match_service;

-- Starting verification creates the member's row; the provider reference comes back from
-- the provider. One row per member, retried in place.
create or replace function match.start_verification(provider_name text, ref text)
returns void language sql security definer set search_path = '' as $$
  insert into match.verifications (member_id, provider, provider_ref)
  values (core.acting_member(), provider_name, ref)
  on conflict (member_id) do update
    set provider = excluded.provider, provider_ref = excluded.provider_ref,
        status = case when match.verifications.status = 'verified' then 'verified'::match.verification_status
                      else 'pending' end,
        updated_at = now();
$$;
revoke all on function match.start_verification(text, text) from public, anon, authenticated;
grant execute on function match.start_verification(text, text) to match_service;

-- The family view: what a parent sees through a consented, unexpired link. First name,
-- age, city, about and expectations; nothing private, no contact details.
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
     and f.expires_at > now();
$$;
revoke all on function match.family_view(text) from public, anon, authenticated;
grant execute on function match.family_view(text) to match_service;

-- Push tokens of the other side of a suggestion, for generic notifications.
create or replace function match.other_push_tokens(suggestion uuid)
returns table (language core.language, token text)
language sql stable security definer set search_path = '' as $$
  select p.language, t.token
    from match.suggestions s
    join core.profiles p on p.id = case when s.a = core.acting_member() then s.b else s.a end
    join core.push_tokens t on t.member_id = p.id
   where s.id = suggestion and core.acting_member() in (s.a, s.b);
$$;
revoke all on function match.other_push_tokens(uuid) from public, anon, authenticated;
grant execute on function match.other_push_tokens(uuid) to match_service;

-- Weekly suggestion notifications, sent by the jobs function after making them.
create or replace function match.members_with_new_suggestions(since timestamptz)
returns table (member_id uuid, language core.language, token text)
language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.language, t.token
    from match.suggestions s
    join core.profiles p on p.id in (s.a, s.b)
    join core.push_tokens t on t.member_id = p.id
   where s.created_at >= since;
$$;
revoke all on function match.members_with_new_suggestions(timestamptz) from public, anon, authenticated;
grant execute on function match.members_with_new_suggestions(timestamptz) to coach_service;

-- Realtime: a change in a conversation is a signal to refetch through the function.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['suggestions', 'conversations', 'messages'] loop
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'match' and tablename = t) then
        execute format('alter publication supabase_realtime add table match.%I', t);
      end if;
    end loop;
  end if;
end;
$$;
grant select on match.suggestions, match.conversations, match.messages to authenticated;
create policy "Realtime: either side" on match.suggestions for select to authenticated
  using ((select core.acting_member()) in (a, b));
create policy "Realtime: either side" on match.conversations for select to authenticated
  using (match.in_suggestion(suggestion_id));
create policy "Realtime: either side" on match.messages for select to authenticated
  using (match.in_conversation(conversation_id));
