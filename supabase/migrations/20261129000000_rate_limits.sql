-- Request rate limits for the server functions, shared by every function instance.
--
-- One row per key and time window. Keys are hashes made by the server (of a login token or
-- a client address), never the raw value. The table is unlogged: counters are worth losing
-- in a crash, and skipping the write-ahead log keeps a hit cheap at hundreds a second.
create unlogged table ops.rate_hits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);
alter table ops.rate_hits enable row level security;

-- Counts one hit and says whether the caller is still within `max_hits` for the current
-- window of `window_seconds`. About one call in a hundred also clears old windows.
create or replace function ops.hit_rate_limit(hit_key text, window_seconds integer, max_hits integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  started timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  count integer;
begin
  insert into ops.rate_hits as r (key, window_start) values (hit_key, started)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into count;
  if random() < 0.01 then
    delete from ops.rate_hits where window_start < now() - interval '1 hour';
  end if;
  return count <= max_hits;
end;
$$;

revoke all on function ops.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function ops.hit_rate_limit(text, integer, integer)
  to coach_service, mediator_service, match_service, service_role;
