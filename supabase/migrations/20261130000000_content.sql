-- Content as data: stories, guides, questions, sources, year profiles and growth lessons.
--
-- The website's admin page edits it (with the service role); the app downloads what changed
-- since its last visit. Every edit keeps the previous version in content.revisions.
--
-- Each change takes the next number from content.rev, and every write takes one lock first,
-- so numbers are given out in commit order: an app that has seen number N has seen every
-- change up to N, and asks only for what came after.
create schema content;
revoke all on schema content from public;

create sequence content.rev;

create table content.items (
  kind text not null check (kind in ('story', 'guide', 'question', 'source', 'year', 'growth')),
  id text not null check (id ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  published boolean not null default false,
  version integer not null default 1,
  rev bigint not null default nextval('content.rev'),
  updated_at timestamptz not null default now(),
  updated_by text not null,
  primary key (kind, id)
);
create index items_rev on content.items (rev);
alter table content.items enable row level security;

comment on table content.items is
  'Live app content. Data is checked against the shared schemas by the admin page before saving.';

create table content.revisions (
  kind text not null,
  id text not null,
  version integer not null,
  data jsonb not null,
  published boolean not null,
  updated_at timestamptz not null,
  updated_by text not null,
  primary key (kind, id, version),
  foreign key (kind, id) references content.items (kind, id) on delete cascade
);
alter table content.revisions enable row level security;

-- Keeps the old version and gives the row a new version and change number.
create or replace function content.track_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.data = old.data and new.published = old.published then
    return old;
  end if;
  insert into content.revisions (kind, id, version, data, published, updated_at, updated_by)
    values (old.kind, old.id, old.version, old.data, old.published, old.updated_at, old.updated_by);
  new.version := old.version + 1;
  new.rev := nextval('content.rev');
  new.updated_at := now();
  return new;
end;
$$;

create trigger items_track_edit before update on content.items
  for each row execute function content.track_edit();

-- For the app -----------------------------------------------------------------------------

-- What changed after change number `after`, oldest first, at most 1,000 at a time (ask again
-- with the last number while a full page comes back). Data is null for an item that is no
-- longer published. With after = 0 (a first download) only published items come back.
create or replace function core.content_changes(after bigint default 0)
returns table (kind text, id text, data jsonb, rev bigint)
language sql stable security definer set search_path = '' as $$
  select i.kind, i.id, case when i.published then i.data end, i.rev
  from content.items i
  where i.rev > after and (after > 0 or i.published)
  order by i.rev
  limit 1000;
$$;

-- For the admin page (service role only) ----------------------------------------------------

create or replace function core.content_list(list_kind text)
returns table (id text, label text, published boolean, version integer, updated_at timestamptz, updated_by text)
language sql stable security definer set search_path = '' as $$
  select i.id,
         coalesce(i.data->>'title', i.data->>'text', i.data->>'ask', i.data->>'headline', ''),
         i.published, i.version, i.updated_at, i.updated_by
  from content.items i where i.kind = list_kind order by i.id;
$$;

create or replace function core.content_counts()
returns table (kind text, total bigint, published bigint)
language sql stable security definer set search_path = '' as $$
  select i.kind, count(*), count(*) filter (where i.published) from content.items i group by i.kind;
$$;

create or replace function core.content_get(item_kind text, item_id text)
returns table (data jsonb, published boolean, version integer, updated_at timestamptz, updated_by text)
language sql stable security definer set search_path = '' as $$
  select i.data, i.published, i.version, i.updated_at, i.updated_by
  from content.items i where i.kind = item_kind and i.id = item_id;
$$;

create or replace function core.content_history(item_kind text, item_id text)
returns table (version integer, data jsonb, published boolean, updated_at timestamptz, updated_by text)
language sql stable security definer set search_path = '' as $$
  select r.version, r.data, r.published, r.updated_at, r.updated_by
  from content.revisions r where r.kind = item_kind and r.id = item_id
  order by r.version desc limit 50;
$$;

-- Saves one item. `expected_version` is the version the editor opened (null for a new item):
-- if someone saved in between, nothing is written and the call fails with 'content_conflict'.
-- Returns the new version.
create or replace function core.content_save(
  item_kind text, item_id text, item_data jsonb, item_published boolean, editor text,
  expected_version integer
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  current_version integer;
  saved integer;
begin
  perform pg_advisory_xact_lock(hashtext('content.items'));
  select i.version into current_version from content.items i
    where i.kind = item_kind and i.id = item_id for update;
  if current_version is distinct from expected_version then
    raise exception 'content_conflict' using errcode = 'P0001';
  end if;
  if current_version is null then
    insert into content.items (kind, id, data, published, updated_by)
      values (item_kind, item_id, item_data, item_published, editor)
      returning version into saved;
  else
    update content.items set data = item_data, published = item_published, updated_by = editor
      where kind = item_kind and id = item_id
      returning version into saved;
  end if;
  return saved;
end;
$$;

-- Adds the app's shipped content, published, skipping anything already in the database, so
-- it never overwrites an edit. `items` is a JSON array of {kind, id, data}. Returns how many
-- were added.
create or replace function core.content_import(items jsonb, editor text)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  added integer;
begin
  perform pg_advisory_xact_lock(hashtext('content.items'));
  insert into content.items (kind, id, data, published, updated_by)
    select x->>'kind', x->>'id', x->'data', true, editor
    from jsonb_array_elements(items) x
    order by x->>'kind', x->>'id'
  on conflict (kind, id) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

revoke all on function core.content_changes(bigint), core.content_list(text),
  core.content_counts(), core.content_get(text, text), core.content_history(text, text),
  core.content_save(text, text, jsonb, boolean, text, integer), core.content_import(jsonb, text)
  from public, anon, authenticated;
grant execute on function core.content_changes(bigint) to anon, authenticated, service_role;
grant execute on function core.content_list(text), core.content_counts(),
  core.content_get(text, text), core.content_history(text, text),
  core.content_save(text, text, jsonb, boolean, text, integer), core.content_import(jsonb, text)
  to service_role;
