# Auth hardening (issue #7)

Phone OTP login is hardened server-side. The app calls the `auth` edge function
(`POST /functions/v1/auth/send` and `/verify`), which counts attempts in
`ops.otp_attempts` (peppered phone/device hashes only) before asking Supabase
Auth to send or verify a code:

- India-only numbers; anything else is refused before counting.
- 60-second resend cooldown per number.
- Max 5 codes per number per IST day; max 10 per device per IST day.
- Verification locks for 15 minutes after 5 wrong codes, and until tomorrow
  after 15 wrong codes in a day.
- Enumeration-safe replies: send answers identically for new and existing
  numbers; wrong/expired/never-sent codes all read as `invalid_code`.

Date of birth is captured once at onboarding and locked in the database
(column privilege revoked + trigger). The 18+ gate is enforced by trigger on
the Asia/Kolkata date. Match age eligibility (24+) derives from the locked DOB.

## Hosted Supabase configuration (must mirror `supabase/config.toml`)

`supabase/config.toml` only configures local development. For each hosted
project (staging, production), set in the dashboard / Management API:

- Auth → Rate Limits: sign-ins/sign-ups 10 per 5 min per IP; OTP verifications
  10 per 5 min per IP; SMS sent 30 per hour per IP (per-number/device caps in
  `ops.otp_*` are stricter and authoritative).
- Auth → Phone: SMS OTP expiry 600 seconds where configurable; minimum
  interval between SMS sends 60 seconds.
- Auth → Email (unused for login, kept tight anyway): OTP expiry 600s,
  max frequency 60s.
- Disable email/password sign-ups if the project allows it; phone is the only
  login. Keep anonymous sign-ins off.
- Function secrets: `OTP_HASH_PEPPER` (long random value, per environment;
  rotating it resets attempt counters) plus the usual `SUPABASE_ANON_KEY`
  (provided by the platform) and `SOVA_ENV`.

Direct calls to Supabase Auth's OTP endpoints with the anon key bypass the
`auth` function's counters, which is why the hosted rate limits above matter
as a second wall. Closing that path entirely needs an Auth hook or captcha;
tracked as a follow-up, not assumed done.

## Support DOB correction

Only via SQL as `service_role`, with a reason; every correction is audited in
`ops.audit_log` and still bound by the 18+ trigger:

```sql
select core.correct_date_of_birth('<member-uuid>', '1994-02-03', 'ticket <id>: typo at onboarding');
```

Verify identity through the grievance/support channel first; never correct on
chat request alone.
