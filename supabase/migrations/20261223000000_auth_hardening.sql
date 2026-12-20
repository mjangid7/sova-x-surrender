-- Auth hardening (Phase 0 issue #7; PRD FR-ID-1/FR-ID-2).
--
-- 1. Date of birth is captured once at onboarding and locked. Members lose the column
--    privilege, and a trigger refuses any change unless the support correction function
--    below (service_role only, audited) is the caller. The 18+ rule now uses the
--    Asia/Kolkata date, so a member who turns 18 today in India is not refused by a
--    UTC server clock, and implausible ages are refused too.
-- 2. OTP send/verify attempts are counted server-side in ops.otp_attempts, keyed by
--    peppered hashes of the phone number and device id (never the raw values). The
--    claim functions are atomic under an advisory lock, so parallel requests cannot
--    slip past the caps. Policy numbers mirror OTP_POLICY in @sova/shared.
--    Supabase Auth still owns the code itself; the `auth` edge function is the only
--    caller and refuses before asking Auth to send or verify.

-- 1. Locked date of birth -------------------------------------------------------------

create or replace function core.enforce_adult()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if new.date_of_birth > (today - interval '18 years') then
    raise exception 'Members must be at least 18' using errcode = 'check_violation';
  end if;
  if new.date_of_birth < (today - interval '120 years') then
    raise exception 'Date of birth is not plausible' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function core.lock_date_of_birth()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date_of_birth is distinct from old.date_of_birth
     and coalesce(current_setting('sova.dob_correction', true), '') <> 'support' then
    raise exception 'Date of birth is locked; correction is via support only'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_lock_date_of_birth
  before update of date_of_birth on core.profiles
  for each row execute function core.lock_date_of_birth();

-- Members set DOB once, at profile creation; after that the column is not theirs.
revoke update (date_of_birth) on core.profiles from authenticated;

comment on column core.profiles.date_of_birth is
  'Locked at onboarding. Correction only via core.correct_date_of_birth (support, audited).';

-- The support path: service_role only, reason required, every correction audited.
-- Still bound by the 18+ trigger, so support cannot make a member under-age.
create or replace function core.correct_date_of_birth(
  member uuid,
  corrected date,
  reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if reason is null or char_length(btrim(reason)) < 4 then
    raise exception 'A correction reason is required' using errcode = 'check_violation';
  end if;
  perform set_config('sova.dob_correction', 'support', true);
  update core.profiles set date_of_birth = corrected where id = member;
  if not found then
    raise exception 'No such member' using errcode = 'no_data_found';
  end if;
  insert into ops.audit_log (actor, action, target)
  values ('support', 'dob_corrected', member::text);
end;
$$;

revoke all on function core.correct_date_of_birth(uuid, date, text)
  from public, anon, authenticated, coach_service, mediator_service, match_service;
grant execute on function core.correct_date_of_birth(uuid, date, text) to service_role;
revoke all on function core.enforce_adult(), core.lock_date_of_birth()
  from public, anon, authenticated, coach_service, mediator_service, match_service;

-- Match age eligibility, derived server-side from the locked DOB. The pool requires
-- 24+ (stricter than the PRD's 21+ floor; the match functions already enforce 24).
create or replace function core.match_age_eligible(dob date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select dob <= ((now() at time zone 'Asia/Kolkata')::date - interval '24 years');
$$;
revoke all on function core.match_age_eligible(date)
  from public, anon, authenticated, coach_service, mediator_service;
grant execute on function core.match_age_eligible(date) to service_role, match_service;

-- 2. OTP attempt counting -------------------------------------------------------------

create table ops.otp_attempts (
  id bigint generated always as identity primary key,
  phone_hash text not null check (char_length(phone_hash) between 16 and 128),
  device_hash text check (device_hash is null or char_length(device_hash) between 16 and 128),
  kind text not null check (kind in ('send', 'verify_fail', 'verify_ok')),
  created_at timestamptz not null default now()
);
create index otp_attempts_phone_idx on ops.otp_attempts (phone_hash, kind, created_at desc);
create index otp_attempts_device_idx on ops.otp_attempts (device_hash, kind, created_at desc)
  where device_hash is not null;
alter table ops.otp_attempts enable row level security;
comment on table ops.otp_attempts is
  'OTP send/verify counting by peppered phone/device hash. Never raw numbers or codes.';
-- Explicit, not relying on default privileges (which differ between a bare
-- Postgres and Supabase): only the auth function, as service_role, touches counters.
revoke all on table ops.otp_attempts
  from public, anon, authenticated, coach_service, mediator_service, match_service;
grant select, insert, delete on table ops.otp_attempts to service_role;

-- Start of the current IST day, as a timestamptz.
create or replace function ops.ist_day_start()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select ((now() at time zone 'Asia/Kolkata')::date)::timestamp at time zone 'Asia/Kolkata';
$$;

-- Atomically decide whether a code may be sent, and record the send if so.
-- Returns (allowed, retry_after_seconds, reason).
create or replace function ops.otp_claim_send(p_phone_hash text, p_device_hash text)
returns table (allowed boolean, retry_after integer, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  last_send timestamptz;
  sends_today integer;
  device_sends_today integer;
  day_start timestamptz := ops.ist_day_start();
begin
  perform pg_advisory_xact_lock(hashtext('otp-send:' || p_phone_hash));

  select max(created_at) into last_send
    from ops.otp_attempts where phone_hash = p_phone_hash and kind = 'send';
  if last_send is not null and last_send > now() - interval '60 seconds' then
    return query select false,
      greatest(1, ceil(extract(epoch from (last_send + interval '60 seconds' - now())))::integer),
      'cooldown';
    return;
  end if;

  select count(*) into sends_today
    from ops.otp_attempts
   where phone_hash = p_phone_hash and kind = 'send' and created_at >= day_start;
  if sends_today >= 5 then
    return query select false,
      greatest(60, ceil(extract(epoch from (day_start + interval '1 day' - now())))::integer),
      'daily_cap';
    return;
  end if;

  if p_device_hash is not null then
    select count(*) into device_sends_today
      from ops.otp_attempts
     where device_hash = p_device_hash and kind = 'send' and created_at >= day_start;
    if device_sends_today >= 10 then
      return query select false,
        greatest(60, ceil(extract(epoch from (day_start + interval '1 day' - now())))::integer),
        'device_cap';
      return;
    end if;
  end if;

  insert into ops.otp_attempts (phone_hash, device_hash, kind)
  values (p_phone_hash, p_device_hash, 'send');
  -- Opportunistic purge: attempt history older than 7 days has no policy use.
  if random() < 0.01 then
    delete from ops.otp_attempts where created_at < now() - interval '7 days';
  end if;
  return query select true, 0, 'ok';
end;
$$;

-- Decide whether a verify attempt may proceed (lockout after repeated wrong codes).
-- Recording the outcome is ops.otp_record_verify, called by the auth function.
create or replace function ops.otp_claim_verify(p_phone_hash text)
returns table (allowed boolean, retry_after integer, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  fails_window integer;
  oldest_in_window timestamptz;
  fails_today integer;
  day_start timestamptz := ops.ist_day_start();
begin
  perform pg_advisory_xact_lock(hashtext('otp-verify:' || p_phone_hash));

  select count(*) into fails_today
    from ops.otp_attempts
   where phone_hash = p_phone_hash and kind = 'verify_fail' and created_at >= day_start;
  if fails_today >= 15 then
    return query select false,
      greatest(60, ceil(extract(epoch from (day_start + interval '1 day' - now())))::integer),
      'daily_lockout';
    return;
  end if;

  select count(*), min(created_at) into fails_window, oldest_in_window
    from ops.otp_attempts
   where phone_hash = p_phone_hash and kind = 'verify_fail'
     and created_at > now() - interval '15 minutes';
  if fails_window >= 5 then
    return query select false,
      greatest(1, ceil(extract(epoch from (oldest_in_window + interval '15 minutes' - now())))::integer),
      'lockout';
    return;
  end if;

  return query select true, 0, 'ok';
end;
$$;

create or replace function ops.otp_record_verify(
  p_phone_hash text,
  p_device_hash text,
  p_success boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into ops.otp_attempts (phone_hash, device_hash, kind)
  values (p_phone_hash, p_device_hash, case when p_success then 'verify_ok' else 'verify_fail' end);
end;
$$;

revoke all on function ops.otp_claim_send(text, text) from public, anon, authenticated;
revoke all on function ops.otp_claim_verify(text) from public, anon, authenticated;
revoke all on function ops.otp_record_verify(text, text, boolean) from public, anon, authenticated;
revoke all on function ops.ist_day_start() from public, anon, authenticated;
grant execute on function ops.otp_claim_send(text, text) to service_role;
grant execute on function ops.otp_claim_verify(text) to service_role;
grant execute on function ops.otp_record_verify(text, text, boolean) to service_role;
grant execute on function ops.ist_day_start() to service_role;
