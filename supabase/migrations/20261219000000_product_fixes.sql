-- Product fixes for the beta (December 2026).
--
-- 1. Monthly reflections: the due list compared r.period with itself, because the bare
--    name resolved to the column, so a member with any earlier reflection was never due
--    again. The argument is now qualified with the function's name.
-- 2. Members could write any column of their own profile, including under_review, so a
--    flagged member could clear the flag. They now write only the columns the app sets.
-- 3. A change to an agreement that is in force is held as a proposal beside it, so the
--    agreement stays in force until the partner accepts the change, and declining the
--    change leaves the agreement as it was.

-- 1. Monthly reflections -----------------------------------------------------------------

create or replace function private.members_due_reflection(period date)
returns table (member_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct c.member_id from private.checkins c
   where c.day >= members_due_reflection.period
     and c.day < (members_due_reflection.period + interval '1 month')::date
     and not exists (
       select 1 from private.reflections r
        where r.member_id = c.member_id and r.period = members_due_reflection.period);
$$;

-- 2. Profile columns members may write -----------------------------------------------------

revoke insert, update on core.profiles from authenticated;
grant insert (id, display_name, date_of_birth, relationship_status, language, reminder_time,
              timezone, consent_at, consent_version)
  on core.profiles to authenticated;
grant update (id, display_name, date_of_birth, relationship_status, language, reminder_time,
              timezone, consent_at, consent_version)
  on core.profiles to authenticated;

-- 3. Proposed changes to agreements ----------------------------------------------------------

alter table shared.agreements
  add column proposed_title text check (proposed_title is null or char_length(proposed_title) between 1 and 120),
  add column proposed_body text check (proposed_body is null or char_length(proposed_body) between 1 and 2000),
  add column proposed_review_on date,
  add column proposed_by uuid references core.profiles (id) on delete set null,
  add column proposed_at timestamptz,
  add constraint agreements_proposal_whole check (
    (proposed_title is null) = (proposed_body is null)
    and (proposed_title is null) = (proposed_at is null));

comment on column shared.agreements.proposed_title is
  'A change one partner proposed to an agreement in force. The agreement keeps its current words until the other partner accepts.';
