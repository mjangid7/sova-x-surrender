-- Release 1, Me: lesson content, and who may call the job and deletion functions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Ten published modules in each language.
select is((select count(*)::int from core.lessons where published and language = 'en' and position <= 10), 10,
  'ten English modules');
select is((select count(*)::int from core.lessons where published and language = 'hi' and position <= 10), 10,
  'ten Hinglish modules');
select ok((select bool_and(body like '%## %') from core.lessons where position <= 10), 'every module has sections');

-- The app may call none of the server-only functions.
select ok(not has_function_privilege('authenticated', 'core.delete_member(uuid)', 'execute'), 'app cannot delete members');
select ok(not has_function_privilege('authenticated', 'core.flag_under_review(uuid)', 'execute'), 'app cannot flag reviews');
select ok(not has_function_privilege('authenticated', 'core.set_stage(uuid, core.member_stage)', 'execute'), 'app cannot set stage');
select ok(not has_function_privilege('authenticated', 'private.threads_due_for_memory(interval)', 'execute'), 'app cannot list due threads');
select ok(not has_function_privilege('authenticated', 'core.due_checkin_reminders(timestamptz, integer)', 'execute'), 'app cannot list reminders');
select ok(not has_function_privilege('authenticated', 'ops.set_job_state(text, jsonb)', 'execute'), 'app cannot write job state');

-- The coach service runs the Me jobs but cannot delete accounts.
select ok(has_function_privilege('coach_service', 'private.threads_due_for_memory(interval)', 'execute'), 'coach lists due threads');
select ok(has_function_privilege('coach_service', 'core.flag_under_review(uuid)', 'execute'), 'coach flags reviews');
select ok(not has_function_privilege('coach_service', 'core.delete_member(uuid)', 'execute'), 'coach cannot delete members');

-- The mediator service reaches none of the Me jobs (layer 2).
select ok(not has_function_privilege('mediator_service', 'private.threads_due_for_memory(interval)', 'execute'), 'mediator cannot list threads');
select ok(not has_function_privilege('mediator_service', 'private.members_due_reflection(date)', 'execute'), 'mediator cannot list reflections');
select ok(not has_function_privilege('mediator_service', 'core.set_stage(uuid, core.member_stage)', 'execute'), 'mediator cannot set stage');

-- Deletion closes the space instead of deleting it with its creator.
select is(
  (select confdeltype from pg_constraint where conname = 'spaces_created_by_fkey'), 'n',
  'a space outlives its creator');

select * from finish();
rollback;
