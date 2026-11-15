begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, aud, role, phone)
values ('00000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', '919800000003');

select throws_ok(
  $$ insert into core.profiles (id, display_name, date_of_birth, relationship_status)
     values ('00000000-0000-0000-0000-00000000000c', 'Teen', current_date - interval '17 years', 'single') $$,
  '23514', 'Members must be at least 18', 'a member under 18 is refused'
);

select lives_ok(
  $$ insert into core.profiles (id, display_name, date_of_birth, relationship_status)
     values ('00000000-0000-0000-0000-00000000000c', 'Meera', '1990-05-05', 'single') $$,
  'an adult member is accepted'
);

select throws_ok(
  $$ insert into core.expectation_answers (member_id, area, stance)
     values ('00000000-0000-0000-0000-00000000000c', 'money', 'described') $$,
  '23514', null, 'a led area needs a leader, not a description'
);

select throws_ok(
  $$ insert into core.expectation_answers (member_id, area, stance)
     values ('00000000-0000-0000-0000-00000000000c', 'emotional_needs', 'shared') $$,
  '23514', null, 'emotional needs must be described in words'
);

select throws_ok(
  $$ insert into core.expectation_answers (member_id, area, stance)
     values ('00000000-0000-0000-0000-00000000000c', 'money', 'shared'),
            ('00000000-0000-0000-0000-00000000000c', 'money', 'i_lead') $$,
  '23505', null, 'one answer per member per area'
);

select * from finish();
rollback;
