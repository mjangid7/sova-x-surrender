# Paid beta launch checklist

What the launch report (19 December 2026) listed as launch blockers, what the code now does
about each, and what is left for the founder. Items marked **Founder** create accounts, cost
money, add secrets or need a person to decide, so they are not done in code.

| Blocker | Done in code | Left to do |
| --- | --- | --- |
| No privacy policy, terms or grievance officer | Drafts at `/privacy`, `/terms` and `/grievance`, marked as drafts; the waitlist form and the app's Settings link to them | **Founder:** register the company, name a grievance officer, have a lawyer review the text, then set `LEGAL_*`, `GRIEVANCE_*` and `LEGAL_TEXT_APPROVED=true` on the site |
| No staging or production, website not deployed | Website deploy job (Vercel) after the database and functions, with a check that the legal pages answer | **Founder:** create the two Supabase projects (Mumbai) and two Vercel projects, add the secrets in [environments.md](environments.md) |
| No payment path | RevenueCat wired in the app, quarterly and yearly first, prices from the store; webhook already built | **Founder:** create the RevenueCat project and Play Console app, the `couple_*` products and the webhook, and add the public SDK keys to EAS |
| AI evaluation never run | Free members moved to the cheaper `coach.free` route at 5 messages a day | **Founder:** add `ANTHROPIC_API_KEY` and run `pnpm --filter @surrender/ai eval --option A --grade` (then B and C); have a counsellor grade the transcripts |
| Helplines unverified, men sent to 181 | Every number checked against official sources ([helplines.md](helplines.md)); men and members with no gender get 112, Tele-MANAS and NALSA | **Counsellor:** review the wording of every fixed response |
| Founder dashboard and memory-store flag | One-time codes, throttled sign-in, expiring per-sign-in sessions, sign-out; the memory-store flag is refused on a deployed site; the agent server needs its secret off this machine | **Founder:** set a 16+ character `DASHBOARD_PASSWORD` and a `DASHBOARD_TOTP_SECRET` |
| Preview features in beta builds | Always off in staging and production builds | Nothing |
| Age is self-declared | Unchanged: the 18+ gate stays, and under-18 signals restrict the account | **Founder:** choose an age-assurance approach before Match, and record it for DPDP |
