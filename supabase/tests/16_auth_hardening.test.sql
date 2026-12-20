-- Auth hardening (Phase 0 issue #7): locked DOB, server-side 18+ gate, OTP counters.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- Fixtures ---------------------------------------------------------------------------
insert into auth.users (id, aud, role, phone) values
  ('00000000-0000-4000-8000-0000000016a1', 'authenticated', 'authenticated', '919800000161'),
  ('00000000-0000-4000-8000-0000000016b2', 'authenticated', 'authenticated', '919800000162');
insert into core.profiles (id, display_name, date_of_birth, relationship_status) values
  ('00000000-0000-4000-8000-0000000016a1', 'Asha16', '1994-02-02', 'single');

-- Under-18 refusal is server-side, not just client copy.
select throws_ok($$ insert into core.profiles (id, display_name, date_of_birth, relationship_status)
    values ('00000000-0000-4000-8000-0000000016b2', 'Young16',
            ((now() at time zone 'Asia/Kolkata')::date - interval '17 years')::date, 'single') $$,
  '23514', null, 'under-18 profile insert is refused by the database');
select throws_ok($$ insert into core.profiles (id, display_name, date_of_birth, relationship_status)
    values ('00000000-0000-4000-8000-0000000016b2', 'Old16', '1850-01-01', 'single') $$,
  '23514', null, 'implausible date of birth is refused');

-- DOB lock: privilege gone and trigger refuses even a privileged-looking update.
select ok(not has_column_privilege('authenticated', 'core.profiles', 'date_of_birth', 'update'),
  'members cannot update date_of_birth');
select ok(has_column_privilege('authenticated', 'core.profiles', 'date_of_birth', 'insert'),
  'members still set date_of_birth once at onboarding');
select throws_ok($$ update core.profiles set date_of_birth = '1990-01-01'
    where id = '00000000-0000-4000-8000-0000000016a1' $$,
  '23514', null, 'date of birth change is refused by the lock trigger');
select is((select date_of_birth from core.profiles
            where id = '00000000-0000-4000-8000-0000000016a1'),
  '1994-02-02'::date, 'date of birth unchanged after refused update');

-- Support correction: service_role only, reason required, audited, still 18+-bound.
select ok(not has_function_privilege('authenticated',
    'core.correct_date_of_birth(uuid,date,text)', 'execute'),
  'members cannot call the DOB correction function');
select ok(not has_function_privilege('coach_service',
    'core.correct_date_of_birth(uuid,date,text)', 'execute'),
  'coach service cannot call the DOB correction function');
select throws_ok($$ select core.correct_date_of_birth(
    '00000000-0000-4000-8000-0000000016a1', '1994-02-03', '') $$,
  '23514', null, 'correction without a reason is refused');
select throws_ok($$ select core.correct_date_of_birth(
    '00000000-0000-4000-8000-0000000016a1',
    ((now() at time zone 'Asia/Kolkata')::date - interval '16 years')::date,
    'support ticket 1') $$,
  '23514', null, 'support cannot correct a member to under 18');
select lives_ok($$ select core.correct_date_of_birth(
    '00000000-0000-4000-8000-0000000016a1', '1994-02-03', 'support ticket 2') $$,
  'support correction with a reason succeeds');
select is((select date_of_birth from core.profiles
            where id = '00000000-0000-4000-8000-0000000016a1'),
  '1994-02-03'::date, 'corrected date of birth is stored');
select is((select count(*)::int from ops.audit_log
            where action = 'dob_corrected'
              and target = '00000000-0000-4000-8000-0000000016a1'),
  1, 'correction is audited');

-- Match age eligibility derives from locked DOB (24+ pool rule).
select ok(core.match_age_eligible('1994-02-03'::date), 'adult over 24 is match-age-eligible');
select ok(not core.match_age_eligible(
    ((now() at time zone 'Asia/Kolkata')::date - interval '20 years')::date),
  'under-24 is not match-age-eligible');

-- OTP counters -----------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'ops.otp_attempts'::regclass),
  'otp attempts table has row-level security');
select ok(not has_table_privilege('authenticated', 'ops.otp_attempts', 'select'),
  'members cannot read OTP attempt counters');
select ok(not has_function_privilege('authenticated', 'ops.otp_claim_send(text,text)', 'execute'),
  'members cannot claim OTP sends directly');
select ok(has_function_privilege('service_role', 'ops.otp_claim_send(text,text)', 'execute'),
  'auth function can claim OTP sends');

select is((select allowed from ops.otp_claim_send('phonehash16aaaaaaaa', 'devicehash16aaaaaa')),
  true, 'first OTP send is allowed');
select is((select reason from ops.otp_claim_send('phonehash16aaaaaaaa', 'devicehash16aaaaaa')),
  'cooldown', 'immediate resend hits the 60s cooldown');
select ok((select retry_after from ops.otp_claim_send('phonehash16aaaaaaaa', 'devicehash16aaaaaa'))
    between 1 and 60, 'cooldown reports a retry delay within a minute');

-- Five wrong codes lock verification; the sixth attempt never reaches Auth.
select lives_ok($$ select ops.otp_record_verify('phonehash16bbbbbbbb', null, false),
                     ops.otp_record_verify('phonehash16bbbbbbbb', null, false),
                     ops.otp_record_verify('phonehash16bbbbbbbb', null, false),
                     ops.otp_record_verify('phonehash16bbbbbbbb', null, false),
                     ops.otp_record_verify('phonehash16bbbbbbbb', null, false) $$,
  'wrong-code attempts are recorded');
select is((select reason from ops.otp_claim_verify('phonehash16bbbbbbbb')),
  'lockout', 'verification locks after 5 wrong codes in 15 minutes');
select is((select allowed from ops.otp_claim_verify('phonehash16cccccccc')),
  true, 'a different number is not locked by another number''s failures');

select * from finish();
rollback;
