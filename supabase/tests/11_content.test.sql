-- Content: the app reads published items through one call; only the service role edits.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select has_table('content', 'items', 'content.items exists');
select ok((select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'content' and c.relkind = 'r'), 'content tables have row-level security');
select ok(not has_schema_privilege('anon', 'content', 'usage'), 'the app cannot reach the content tables');
select ok(has_function_privilege('anon', 'core.content_changes(bigint)', 'execute'), 'the app can download changes');
select ok(not has_function_privilege('authenticated', 'core.content_save(text, text, jsonb, boolean, text, integer)', 'execute'), 'members cannot edit content');
select ok(not has_function_privilege('authenticated', 'core.content_import(jsonb, text)', 'execute'), 'members cannot import content');
select ok(not has_function_privilege('anon', 'core.content_get(text, text)', 'execute'), 'drafts are not readable by the app');

-- Imports skip what exists, so an edit is never overwritten.
select is(core.content_import('[{"kind":"story","id":"t-one","data":{"id":"t-one","title":"One"}},
  {"kind":"growth","id":"t-two","data":{"id":"t-two","title":"Two"}}]', 'test'), 2, 'import adds new items');
select is(core.content_save('story', 't-one', '{"id":"t-one","title":"One, edited"}', true, 'editor', 1), 2, 'saving makes version 2');
select is(core.content_import('[{"kind":"story","id":"t-one","data":{"id":"t-one","title":"One"}}]', 'test'), 0, 'import leaves an edited item alone');
select throws_ok($$select core.content_save('story', 't-one', '{"id":"t-one"}', true, 'editor', 1)$$,
  'P0001', 'content_conflict', 'a save over someone else''s save is refused');
select is((select count(*)::int from core.content_history('story', 't-one')), 1, 'the old version is kept');

-- The app sees published items on its first download, and later only what changed.
select core.content_save('story', 't-draft', '{"id":"t-draft","title":"Draft"}', false, 'editor', null);
select ok(not exists (select 1 from core.content_changes(0) where id = 't-draft'), 'a first download leaves drafts out');
create temp table seen as select max(rev) as rev from content.items;
select core.content_save('growth', 't-two', '{"id":"t-two","title":"Two"}', false, 'editor', 1);
select results_eq(
  $$select kind, id, data from core.content_changes((select rev from seen))$$,
  $$values ('growth'::text, 't-two'::text, null::jsonb)$$,
  'an unpublished item comes back as removed, and nothing else changed');
select is((select count(*)::int from core.content_changes((select rev from seen) + 100)), 0, 'nothing after the latest change');

select throws_ok($$select core.content_save('story', 'Bad Id', '{}', true, 'editor', null)$$,
  '23514', null, 'ids are lower-case words joined by dashes');

select * from finish();
rollback;
