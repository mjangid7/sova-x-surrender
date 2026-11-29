-- Rate limits: shared counters the server functions use, out of the app's reach.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select has_table('ops', 'rate_hits', 'ops.rate_hits exists');
select ok(not has_table_privilege('authenticated', 'ops.rate_hits', 'select'), 'app cannot read rate counters');
select ok(not has_function_privilege('authenticated', 'ops.hit_rate_limit(text, integer, integer)', 'execute'), 'app cannot spend anyone''s limit');
select ok(has_function_privilege('coach_service', 'ops.hit_rate_limit(text, integer, integer)', 'execute'), 'coach service checks limits');
select ok(has_function_privilege('mediator_service', 'ops.hit_rate_limit(text, integer, integer)', 'execute'), 'mediator service checks limits');

select ok(ops.hit_rate_limit('test:a', 60, 2) and ops.hit_rate_limit('test:a', 60, 2), 'the first two hits pass');
select ok(not ops.hit_rate_limit('test:a', 60, 2), 'the third hit in the window is refused');

select * from finish();
rollback;
