-- Idempotency keys: a write retried after a dropped connection is done once, and the retry
-- gets the first reply back.
--
-- Keys are hashes of the login token and the app's key, made by the server. A reply is
-- kept encrypted with the message keys (it can quote what the member wrote), for 24 hours.
create table ops.idempotency_keys (
  key text primary key,
  status integer,
  reply text,
  created_at timestamptz not null default now()
);
alter table ops.idempotency_keys enable row level security;

-- Claims a key. Returns 'new' for the first request (or one whose first run died),
-- 'pending' while it runs, or 'done' with its status and sealed reply.
create or replace function ops.claim_idempotency(claim_key text)
returns table (state text, status integer, reply text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if random() < 0.01 then
    delete from ops.idempotency_keys where created_at < now() - interval '24 hours';
  end if;
  insert into ops.idempotency_keys (key) values (claim_key) on conflict (key) do nothing;
  if found then
    return query select 'new'::text, null::integer, null::text;
    return;
  end if;
  -- A request that started over two minutes ago and never finished died with its instance:
  -- let the retry run it again.
  update ops.idempotency_keys set created_at = now()
    where key = claim_key and status is null and created_at < now() - interval '2 minutes';
  if found then
    return query select 'new'::text, null::integer, null::text;
  else
    return query
      select case when k.status is null then 'pending' else 'done' end, k.status, k.reply
      from ops.idempotency_keys k
      where k.key = claim_key and k.created_at > now() - interval '24 hours';
  end if;
end;
$$;

create or replace function ops.finish_idempotency(claim_key text, final_status integer, sealed_reply text)
returns void language sql security definer set search_path = '' as $$
  update ops.idempotency_keys set status = final_status, reply = sealed_reply where key = claim_key;
$$;

-- Frees a key whose request failed on our side, so the retry can run.
create or replace function ops.release_idempotency(claim_key text)
returns void language sql security definer set search_path = '' as $$
  delete from ops.idempotency_keys where key = claim_key and status is null;
$$;

revoke all on function ops.claim_idempotency(text), ops.finish_idempotency(text, integer, text),
  ops.release_idempotency(text) from public, anon, authenticated;
grant execute on function ops.claim_idempotency(text), ops.finish_idempotency(text, integer, text),
  ops.release_idempotency(text) to coach_service, mediator_service, match_service, service_role;
