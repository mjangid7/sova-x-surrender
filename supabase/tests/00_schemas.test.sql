begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

select has_schema('core');
select has_schema('private');
select has_schema('shared');
select has_schema('ops');

-- The app roles never touch ops.
select ok(not has_schema_privilege('anon', 'ops', 'usage'), 'anon has no usage on ops');
select ok(not has_schema_privilege('authenticated', 'ops', 'usage'), 'authenticated has no usage on ops');
select ok(not has_schema_privilege('anon', 'private', 'usage'), 'anon has no usage on private');
select ok(not has_schema_privilege('anon', 'shared', 'usage'), 'anon has no usage on shared');

-- Every table in our schemas has row-level security switched on.
select is(
  (select count(*)::int
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('core', 'private', 'shared', 'ops')
      and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'every table has row-level security enabled'
);

select has_table('core', 'profiles', 'core.profiles exists');
select has_table('core', 'expectation_answers', 'core.expectation_answers exists');
select has_table('core', 'lessons', 'core.lessons exists');
select has_table('core', 'push_tokens', 'core.push_tokens exists');

select * from finish();
rollback;
