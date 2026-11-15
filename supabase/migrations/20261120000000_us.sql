-- Release 2, Us: invitations, joining a space, couple plan entitlement, reminders and
-- realtime (docs/implementation/01-product-plan.md, "Release 2: Us").
--
-- The `us` server function connects as mediator_service and acts for one member at a
-- time, so row-level security on the shared schema applies to everything it reads. The
-- functions below are the few narrow steps that need more than that, such as creating a
-- space before its creator is a member of it.

-- Starting a space and inviting a partner ------------------------------------------------

-- The acting member's active space, created on first use. A member is in at most one
-- active space; a space that already has two members cannot take another invitation.
create or replace function shared.start_space()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := core.acting_member();
  existing uuid;
  space uuid;
begin
  if me is null then
    raise exception 'No acting member' using errcode = 'insufficient_privilege';
  end if;
  select m.space_id into existing from shared.space_members m
    join shared.spaces s on s.id = m.space_id
   where m.member_id = me and s.status = 'active';
  if existing is not null then
    if (select count(*) from shared.space_members where space_id = existing) >= 2 then
      raise exception 'already_paired' using errcode = 'check_violation';
    end if;
    return existing;
  end if;
  insert into shared.spaces (created_by) values (me) returning id into space;
  insert into shared.space_members (space_id, member_id) values (space, me);
  return space;
end;
$$;
revoke all on function shared.start_space() from public, anon, authenticated;
grant execute on function shared.start_space() to mediator_service;

-- What the invited partner sees before accepting: the inviter's first name, the message
-- and whether the link still works. Looked up by the hash of the token, never the token.
create or replace function shared.invite_preview(hash text)
returns table (inviter_name text, message text, expires_at timestamptz, state text)
language sql stable security definer set search_path = '' as $$
  select split_part(p.display_name, ' ', 1), i.message, i.expires_at,
         case
           when i.accepted_at is not null then 'used'
           when s.status <> 'active' then 'closed'
           when i.expires_at < now() then 'expired'
           when (select count(*) from shared.space_members m where m.space_id = s.id) >= 2 then 'used'
           else 'valid'
         end
    from shared.invites i
    join shared.spaces s on s.id = i.space_id
    left join core.profiles p on p.id = s.created_by
   where i.token_hash = hash;
$$;
revoke all on function shared.invite_preview(text) from public, anon, authenticated;
grant execute on function shared.invite_preview(text) to mediator_service;

-- Accepting an invitation: single use, within seven days, into an active space with one
-- member. A one-member space of the invitee's own (an unanswered invitation of theirs)
-- is closed, since a member is in one active space at a time.
create or replace function shared.accept_invite(hash text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := core.acting_member();
  inv shared.invites;
  own uuid;
begin
  if me is null then
    raise exception 'No acting member' using errcode = 'insufficient_privilege';
  end if;
  select * into inv from shared.invites where token_hash = hash for update;
  if inv.id is null then
    raise exception 'invite_not_found' using errcode = 'no_data_found';
  end if;
  if inv.accepted_at is not null then
    raise exception 'invite_used' using errcode = 'check_violation';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite_expired' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from shared.spaces where id = inv.space_id and status = 'active') then
    raise exception 'invite_closed' using errcode = 'check_violation';
  end if;
  if exists (select 1 from shared.space_members where space_id = inv.space_id and member_id = me) then
    raise exception 'own_invite' using errcode = 'check_violation';
  end if;
  if (select count(*) from shared.space_members where space_id = inv.space_id) >= 2 then
    raise exception 'invite_used' using errcode = 'check_violation';
  end if;

  select m.space_id into own from shared.space_members m join shared.spaces s on s.id = m.space_id
   where m.member_id = me and s.status = 'active';
  if own is not null then
    if (select count(*) from shared.space_members where space_id = own) >= 2 then
      raise exception 'already_paired' using errcode = 'check_violation';
    end if;
    update shared.spaces set status = 'closed', closed_at = now() where id = own;
  end if;

  insert into shared.space_members (space_id, member_id) values (inv.space_id, me);
  update shared.invites set accepted_by = me, accepted_at = now() where id = inv.id;
  -- Other open links to the same space stop working.
  update shared.invites set expires_at = now()
   where space_id = inv.space_id and id <> inv.id and accepted_at is null;
  return inv.space_id;
end;
$$;
revoke all on function shared.accept_invite(text) from public, anon, authenticated;
grant execute on function shared.accept_invite(text) to mediator_service;

-- The mediator may leave a space on a member's behalf, and restrict a member who seems
-- under 18, as the coach can.
grant execute on function shared.leave_space(uuid) to mediator_service;
grant execute on function core.flag_under_review(uuid) to mediator_service;
grant select (under_review) on core.profiles to mediator_service;

-- The couple plan ------------------------------------------------------------------------

-- One partner pays and both use the plan. The plan follows the purchaser: it covers
-- whatever active space the purchaser is in, so restoring on a new phone, or a space
-- created after the purchase, keeps working. A cancelled plan runs to the end of the
-- period already paid for; an active one is honoured for three days past its renewal
-- date in case the store's renewal event is late.
create or replace function core.plan_is_live(sub core.subscriptions)
returns boolean language sql stable set search_path = '' as $$
  select sub.plan = 'couple' and (
    (sub.status in ('active', 'grace') and (sub.renews_at is null or sub.renews_at > now() - interval '3 days'))
    or (sub.status = 'cancelled' and sub.renews_at > now())
  );
$$;

create or replace function shared.space_has_plan(space uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select shared.is_member(space) and exists (
    select 1 from core.subscriptions s
      join shared.space_members m on m.member_id = s.purchaser_id and m.space_id = space
     where core.plan_is_live(s)
  );
$$;
revoke all on function shared.space_has_plan(uuid) from public, anon;
grant execute on function shared.space_has_plan(uuid) to authenticated, mediator_service;

-- The coach's higher daily limit for both partners. Returns a yes or no, nothing else
-- from the shared schema.
create or replace function core.has_couple_plan(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from shared.space_members mine
      join shared.spaces sp on sp.id = mine.space_id and sp.status = 'active'
      join shared.space_members anyone on anyone.space_id = mine.space_id
      join core.subscriptions s on s.purchaser_id = anyone.member_id
     where mine.member_id = member and core.plan_is_live(s)
  );
$$;
revoke all on function core.has_couple_plan(uuid) from public, anon, authenticated;
grant execute on function core.has_couple_plan(uuid) to coach_service;

-- Notifications ----------------------------------------------------------------------------

-- The partner's devices, to tell them it is their turn or a note arrived. The text is
-- always generic: a notification could be seen by anyone holding the phone.
create or replace function shared.partner_push_tokens(space uuid)
returns table (member_id uuid, language core.language, token text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.language, t.token
    from shared.space_members m
    join core.profiles p on p.id = m.member_id
    join core.push_tokens t on t.member_id = p.id
   where m.space_id = space and m.member_id <> core.acting_member() and shared.is_member(space)
     and exists (select 1 from shared.spaces s where s.id = space and s.status = 'active');
$$;
revoke all on function shared.partner_push_tokens(uuid) from public, anon, authenticated;
grant execute on function shared.partner_push_tokens(uuid) to mediator_service;

-- Agreement review reminders arrive on the review date, from 10 AM India time, once.
alter table shared.agreements add column reminded_on date;

create or replace function core.due_agreement_reviews(at timestamptz)
returns table (member_id uuid, language core.language, token text)
language sql volatile security definer set search_path = '' as $$
  with due as (
    update shared.agreements a set reminded_on = (at at time zone 'Asia/Kolkata')::date
     where a.status = 'active'
       and a.review_on <= (at at time zone 'Asia/Kolkata')::date
       and (a.reminded_on is null or a.reminded_on < a.review_on)
       and extract(hour from at at time zone 'Asia/Kolkata') >= 10
       and exists (select 1 from shared.spaces s where s.id = a.space_id and s.status = 'active')
    returning a.space_id
  )
  select distinct p.id, p.language, t.token
    from due
    join shared.space_members m on m.space_id = due.space_id
    join core.profiles p on p.id = m.member_id
    join core.push_tokens t on t.member_id = p.id;
$$;

-- Weekly check-ins scheduled within the last window, not yet done.
create or replace function core.due_weekly_checkins(at timestamptz, window_minutes integer)
returns table (member_id uuid, language core.language, token text)
language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.language, t.token
    from shared.weekly_checkins w
    join shared.spaces s on s.id = w.space_id and s.status = 'active'
    join shared.space_members m on m.space_id = w.space_id
    join core.profiles p on p.id = m.member_id
    join core.push_tokens t on t.member_id = p.id
   where w.completed_at is null
     and w.scheduled_for > at - make_interval(mins => window_minutes)
     and w.scheduled_for <= at;
$$;
revoke all on function core.due_agreement_reviews(timestamptz), core.due_weekly_checkins(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function core.due_agreement_reviews(timestamptz), core.due_weekly_checkins(timestamptz, integer)
  to coach_service;

-- Weekly check-in answers are encrypted by the server, one entry per partner.
comment on column shared.weekly_checkins.answers is
  'Keyed "a" and "b" (by joining order); each value maps a prompt to an encrypted envelope.';

-- Realtime --------------------------------------------------------------------------------
-- Both phones subscribe to changes in their space. Realtime applies the same row-level
-- security as a read, and message bodies are encrypted, so a change is a signal to
-- refetch through the server function, never content.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['spaces', 'space_members', 'topics', 'topic_messages', 'agreements',
                             'agreement_reviews', 'appreciations', 'weekly_checkins']
    loop
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'shared' and tablename = t) then
        execute format('alter publication supabase_realtime add table shared.%I', t);
      end if;
    end loop;
  end if;
end;
$$;

-- Billing ---------------------------------------------------------------------------------
-- Written only by the billing function, from the store events RevenueCat forwards. The
-- purchaser is the member id the app gives RevenueCat; the space is recorded for
-- reference, while entitlement follows the purchaser (see shared.space_has_plan).
create or replace function core.record_subscription(
  purchaser uuid, plan_name text, new_status core.subscription_status, from_store core.store,
  transaction text, renews timestamptz
)
returns void language sql security definer set search_path = '' as $$
  insert into core.subscriptions (purchaser_id, space_id, plan, status, store, store_transaction_id, renews_at)
  select purchaser,
         (select m.space_id from shared.space_members m join shared.spaces s on s.id = m.space_id
           where m.member_id = purchaser and s.status = 'active'),
         plan_name, new_status, from_store, transaction, renews
   where exists (select 1 from core.profiles where id = purchaser)
  on conflict (store_transaction_id) do update
    set status = excluded.status, plan = excluded.plan,
        renews_at = coalesce(excluded.renews_at, core.subscriptions.renews_at),
        space_id = coalesce(excluded.space_id, core.subscriptions.space_id),
        updated_at = now();
$$;

-- "Restore purchases" on another account moves the purchase to that member.
create or replace function core.transfer_subscriptions(from_members uuid[], to_member uuid)
returns void language sql security definer set search_path = '' as $$
  update core.subscriptions set purchaser_id = to_member, updated_at = now()
   where purchaser_id = any(from_members)
     and exists (select 1 from core.profiles where id = to_member);
$$;
revoke all on function core.record_subscription(uuid, text, core.subscription_status, core.store, text, timestamptz),
  core.transfer_subscriptions(uuid[], uuid) from public, anon, authenticated, coach_service, mediator_service;
grant execute on function core.record_subscription(uuid, text, core.subscription_status, core.store, text, timestamptz),
  core.transfer_subscriptions(uuid[], uuid) to service_role;

-- A member's message outlives their account only as an anonymous line until the space
-- closes, so the author may become null; a mediator line never has an author.
alter table shared.topic_messages drop constraint topic_messages_check;
alter table shared.topic_messages add constraint topic_messages_author_check
  check (author_kind = 'member' or author_id is null);
