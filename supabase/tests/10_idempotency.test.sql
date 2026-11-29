-- Idempotency keys: server-only, and a key is done once.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select has_table('ops', 'idempotency_keys', 'ops.idempotency_keys exists');
select ok(not has_table_privilege('authenticated', 'ops.idempotency_keys', 'select'), 'app cannot read stored replies');
select ok(not has_function_privilege('authenticated', 'ops.claim_idempotency(text)', 'execute'), 'app cannot claim keys');

select is((select state from ops.claim_idempotency('test:k1')), 'new', 'the first claim is new');
select is((select state from ops.claim_idempotency('test:k1')), 'pending', 'a second claim while it runs is pending');
select ops.finish_idempotency('test:k1', 201, 'v1.sealed');
select results_eq($$select state, status, reply from ops.claim_idempotency('test:k1')$$,
  $$values ('done'::text, 201, 'v1.sealed'::text)$$, 'after it finishes, the reply comes back');
select ops.claim_idempotency('test:k2');
select ops.release_idempotency('test:k2');
select is((select state from ops.claim_idempotency('test:k2')), 'new', 'a released key can run again');

select * from finish();
rollback;
