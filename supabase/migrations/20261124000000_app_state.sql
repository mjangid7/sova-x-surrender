-- The backend for the rest of the app (docs/implementation/09-backend.md):
--
-- 1. Personalisation on the profile: gender, situation and children, so the server (the
--    coach agent gateway, jobs and later Match) knows who it is talking to.
-- 2. One encrypted state document per member for everything the app keeps that has no
--    table of its own yet (rituals, goals, check-ups, growth notes, saved stories…), so it
--    follows the member to a new phone and survives a reinstall.
-- 3. A shared cache for the coach agent's questions and stories. It holds no member text,
--    only answers keyed by profile pattern, so serving one member's cached answer to
--    another is safe by construction.
-- 4. A daily counter for agent calls, next to the coach message counter.

-- 1. Personalisation -------------------------------------------------------------------

alter table core.profiles
  add column gender text check (gender in ('man', 'woman')),
  add column situation text check (situation in (
    'single', 'looking', 'matchmaking', 'dating', 'relationship', 'complicated',
    'engaged', 'married', 'separated', 'divorced', 'widowed')),
  add column has_kids boolean not null default false;

comment on column core.profiles.gender is 'Man or woman, or null when the member prefers not to say.';
comment on column core.profiles.situation is 'Where the member is right now, from the 30-day stage check-in.';

-- The coach service reads profiles but cannot write them. The state document carries these
-- three fields, and the server copies them here through this one narrow function.
create or replace function core.set_personal(member uuid, new_gender text, new_situation text, kids boolean)
returns void language sql security definer set search_path = '' as $$
  update core.profiles
     set gender = new_gender, situation = new_situation, has_kids = coalesce(kids, false)
   where id = member
     and (gender is distinct from new_gender
          or situation is distinct from new_situation
          or has_kids is distinct from coalesce(kids, false));
$$;
revoke all on function core.set_personal(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function core.set_personal(uuid, text, text, boolean) to coach_service;

-- 2. The member's app state ------------------------------------------------------------

create table private.app_state (
  member_id uuid primary key references core.profiles (id) on delete cascade,
  -- Encrypted envelope of the JSON document, written only by the `me` function.
  body text not null,
  -- Goes up by one on every save. A save names the version it started from, so two phones
  -- never silently overwrite each other.
  version integer not null default 1 check (version > 0),
  -- Plaintext size in bytes, for keeping an eye on growth without reading the content.
  bytes integer not null check (bytes between 2 and 262144),
  updated_at timestamptz not null default now()
);
comment on table private.app_state is
  'One encrypted JSON document per member: app data with no table of its own yet.';

alter table private.app_state enable row level security;
grant select, insert, update, delete on private.app_state to coach_service;
create policy "Only the owning member" on private.app_state for all to coach_service
  using (member_id = (select core.acting_member()))
  with check (member_id = (select core.acting_member()));

-- 3. The coach agent's shared cache ----------------------------------------------------

create table ops.ai_cache (
  key text primary key check (char_length(key) <= 200),
  kind text not null check (kind in ('questions', 'story')),
  payload jsonb not null,
  -- Which model wrote it, so entries can be refreshed when the model changes.
  model text not null,
  hits integer not null default 0,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
comment on table ops.ai_cache is
  'Agent answers by profile pattern (gender, age band, situation, needs, topic). Never member text.';
create index ai_cache_last_used on ops.ai_cache (last_used_at);
-- No policies: only the two functions below, which run as the owner, read or write it.
alter table ops.ai_cache enable row level security;

create or replace function ops.ai_cache_get(cache_key text, max_age interval)
returns jsonb language sql security definer set search_path = '' as $$
  update ops.ai_cache set hits = hits + 1, last_used_at = now()
   where key = cache_key and created_at > now() - max_age
  returning payload;
$$;

create or replace function ops.ai_cache_put(cache_key text, cache_kind text, cache_payload jsonb, cache_model text)
returns void language sql security definer set search_path = '' as $$
  insert into ops.ai_cache (key, kind, payload, model) values (cache_key, cache_kind, cache_payload, cache_model)
  on conflict (key) do update
    set payload = excluded.payload, model = excluded.model, created_at = now(), last_used_at = now();
$$;

-- 4. Agent usage -----------------------------------------------------------------------

alter table ops.usage_daily add column agent_calls integer not null default 0;

create or replace function ops.count_agent_call(member uuid)
returns integer language sql security definer set search_path = '' as $$
  insert into ops.usage_daily as u (member_id, day, agent_calls)
  values (member, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (member_id, day) do update set agent_calls = u.agent_calls + 1
  returning agent_calls;
$$;

revoke all on function ops.ai_cache_get(text, interval), ops.ai_cache_put(text, text, jsonb, text),
  ops.count_agent_call(uuid) from public, anon, authenticated;
grant execute on function ops.ai_cache_get(text, interval), ops.ai_cache_put(text, text, jsonb, text),
  ops.count_agent_call(uuid) to coach_service;
