-- Match membership, for the app's checklist. is_eligible already requires it; this lets
-- the status screen say which step is missing without exposing the subscription row.
create or replace function match.has_membership(member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from core.subscriptions sub
     where sub.purchaser_id = member and sub.plan = 'match'
       and ((sub.status in ('active', 'grace') and (sub.renews_at is null or sub.renews_at > now() - interval '3 days'))
            or (sub.status = 'cancelled' and sub.renews_at > now()))
  );
$$;
revoke all on function match.has_membership(uuid) from public, anon, authenticated;
grant execute on function match.has_membership(uuid) to match_service;
