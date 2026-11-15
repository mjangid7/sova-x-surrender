-- Release 3, Match: the match service stays on its side of the wall, and only the jobs and
-- the provider's webhook can make suggestions or record a verification.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

select ok(not has_table_privilege('match_service', 'private.coach_memory', 'select'), 'match cannot read coach memory');
select ok(not has_table_privilege('match_service', 'private.checkins', 'select'), 'match cannot read check-ins');
select ok(not has_table_privilege('match_service', 'shared.topic_messages', 'select'), 'match cannot read shared conversations');
select ok(not has_column_privilege('match_service', 'core.profiles', 'reminder_time', 'select'), 'match reads only the profile columns it needs');
select ok(not has_function_privilege('match_service', 'match.make_weekly_suggestions(integer)', 'execute'), 'match cannot make suggestions');
select ok(has_function_privilege('coach_service', 'match.make_weekly_suggestions(integer)', 'execute'), 'the jobs make suggestions');
select ok(not has_function_privilege('authenticated', 'match.make_weekly_suggestions(integer)', 'execute'), 'the app cannot make suggestions');
select ok(not has_function_privilege('match_service', 'match.record_verification(text, boolean)', 'execute'), 'match cannot mark itself verified');
select ok(not has_function_privilege('authenticated', 'match.family_view(text)', 'execute'), 'the family view goes through the function');
select ok(not has_table_privilege('authenticated', 'match.profiles', 'select'), 'the app cannot browse profiles');
select ok(not has_table_privilege('mediator_service', 'match.messages', 'select'), 'the mediator cannot read match messages');

select ok(match.answers_fit('i_lead', null, 'partner_leads', null) and not match.answers_fit('i_lead', null, 'i_lead', null),
  'one leads where the other wants a partner to lead');

select ok(
  not has_function_privilege('authenticated', 'match.has_membership(uuid)', 'execute'),
  'Members cannot ask about anyone''s membership directly'
);
select ok(
  has_function_privilege('match_service', 'match.has_membership(uuid)', 'execute'),
  'The match function can show the membership step'
);

select * from finish();
rollback;
