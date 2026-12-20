-- A phone's push token belongs to whoever is signed in on it now. The token is unique, so
-- when a second member signs in on a phone the app could not register it, and that member
-- never got reminders or their partner's nudges. This function moves the token to the
-- acting member in one step. It touches only rows holding this exact token, which only
-- this phone can know.
create or replace function core.claim_push_token(new_token text, new_platform core.platform)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if new_token is null or char_length(new_token) not between 10 and 300 then
    raise exception 'invalid_token';
  end if;
  delete from core.push_tokens where token = new_token and member_id <> me;
  insert into core.push_tokens (member_id, token, platform)
  values (me, new_token, new_platform)
  on conflict (member_id, token) do update set platform = excluded.platform;
end;
$$;
revoke all on function core.claim_push_token(text, core.platform) from public, anon;
grant execute on function core.claim_push_token(text, core.platform) to authenticated;
