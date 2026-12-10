-- Self-checking access-rule tests. Runs anywhere SQL runs (psql, the
-- Supabase SQL editor, the Management API) and leaves nothing behind: it is
-- one transaction that always rolls back. Fails loudly with the first broken
-- rule; on success the last statement returns 'ALL ACCESS TESTS PASSED'.
-- Requires the real Supabase auth schema (auth.users, auth.uid()).
begin;

create temp table t (k text primary key, v uuid);
grant all on t to authenticated, anon;

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin execute 'reset role'; end $$;
create or replace function pg_temp.id(k text) returns uuid language sql as $$ select v from t where t.k = $1 $$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'ACCESS TEST FAILED: %', what; end if; end $$;
-- Runs a statement that must fail with an error containing `expected`.
create or replace function pg_temp.must_fail(stmt text, expected text, what text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm ilike '%' || expected || '%' then return; end if;
    raise exception 'ACCESS TEST FAILED: % (wrong error: %)', what, sqlerrm;
  end;
  raise exception 'ACCESS TEST FAILED: % (no error)', what;
end $$;

insert into t values
  ('owner', gen_random_uuid()), ('ana', gen_random_uuid()), ('carla', gen_random_uuid()),
  ('beto', gen_random_uuid()), ('outsider', gen_random_uuid()), ('owner2', gen_random_uuid());
insert into auth.users (id, email, aud, role)
  select v, k || '@access-test.invalid', 'authenticated', 'authenticated' from t;

-- Owner sets up a wedding.
select pg_temp.as_user(pg_temp.id('owner'));
insert into t select 'w', public.create_wedding('Boda de prueba', '2028-09-16');
with x as (insert into households (wedding_id, name) values (pg_temp.id('w'), 'Familia Uno') returning id) insert into t select 'h1', id from x;
with x as (insert into households (wedding_id, name) values (pg_temp.id('w'), 'Familia Dos') returning id) insert into t select 'h2', id from x;
with x as (insert into guests (wedding_id, household_id, first_name, email, user_id) values (pg_temp.id('w'), pg_temp.id('h1'), 'Ana', 'ana@x', pg_temp.id('ana')) returning id) insert into t select 'g_ana', id from x;
with x as (insert into guests (wedding_id, household_id, first_name, is_child) values (pg_temp.id('w'), pg_temp.id('h1'), 'Nico', true) returning id) insert into t select 'g_nico', id from x;
with x as (insert into guests (wedding_id, household_id, first_name, email, user_id) values (pg_temp.id('w'), pg_temp.id('h1'), 'Carla', 'carla@x', pg_temp.id('carla')) returning id) insert into t select 'g_carla', id from x;
with x as (insert into guests (wedding_id, household_id, first_name, email, user_id) values (pg_temp.id('w'), pg_temp.id('h2'), 'Beto', 'beto@x', pg_temp.id('beto')) returning id) insert into t select 'g_beto', id from x;
update households set leader_guest_id = pg_temp.id('g_ana') where id = pg_temp.id('h1');
select pg_temp.must_fail(format('update households set leader_guest_id = %L where id = %L', pg_temp.id('g_beto'), pg_temp.id('h1')),
  'leader must be a member', 'leader from another party is rejected');
insert into events (wedding_id, title, visible_to_guests) values (pg_temp.id('w'), 'Ceremonia', true), (pg_temp.id('w'), 'Privado', false);
with x as (insert into budget_categories (wedding_id, name, planned_cents) values (pg_temp.id('w'), 'Catering', 1500000) returning id) insert into t select 'cat', id from x;
with x as (insert into expenses (wedding_id, category_id, description, amount_cents) values (pg_temp.id('w'), pg_temp.id('cat'), 'Menú', 1200000) returning id) insert into t select 'exp', id from x;
insert into payments (wedding_id, expense_id, amount_cents) values (pg_temp.id('w'), pg_temp.id('exp'), 300000), (pg_temp.id('w'), pg_temp.id('exp'), 200000);
insert into tasks (wedding_id, title, status) values (pg_temp.id('w'), 'Reservar finca', 'done');
select pg_temp.check((select planned_cents = 1500000 and committed_cents = 1200000 and paid_cents = 500000 from budget_summary), 'budget summary totals');
select pg_temp.check((select completed_at is not null from tasks limit 1), 'task completed_at set on done');
select pg_temp.must_fail(format('insert into events (wedding_id, title, map_url) values (%L, %L, %L)', pg_temp.id('w'), 'x', 'javascript:alert(1)'),
  'events_map_url_check', 'javascript: map links rejected');

-- A second couple is isolated from the first.
select pg_temp.as_user(pg_temp.id('owner2'));
insert into t select 'w2', public.create_wedding('Otra boda');
select pg_temp.check((select count(*) = 1 from weddings), 'owner2 sees only own wedding');
select pg_temp.check((select count(*) = 0 from guests), 'owner2 sees no guests of wedding 1');
select pg_temp.check((select count(*) = 0 from events), 'owner2 sees no events of wedding 1');
select pg_temp.must_fail(format('insert into households (wedding_id, name) values (%L, %L)', pg_temp.id('w'), 'intruso'),
  'row-level security', 'owner2 cannot add to wedding 1');
select pg_temp.must_fail(format('insert into guests (wedding_id, household_id, first_name) values (%L, %L, %L)', pg_temp.id('w2'), pg_temp.id('h1'), 'x'),
  'wedding_id mismatch', 'owner2 cannot attach a guest to wedding 1''s party');

-- Ana (leader of Familia Uno), before accepting the terms.
select pg_temp.as_user(pg_temp.id('ana'));
select pg_temp.check((select count(*) = 1 from weddings), 'guest sees wedding name before terms');
select pg_temp.check((select array_agg(first_name) = array['Ana'] from guests), 'guest sees only self before terms');
select pg_temp.check((select count(*) = 0 from events), 'no events before terms');
select pg_temp.check((select count(*) = 0 from households), 'no party before terms');
select pg_temp.must_fail(format('select public.submit_rsvp(%L, %L)', pg_temp.id('g_ana'), 'attending'),
  'guest not found', 'cannot RSVP before terms');

-- Ana after accepting.
select public.accept_terms('test');
select pg_temp.check((select array_agg(title) = array['Ceremonia'] from events), 'leader sees only visible events');
select pg_temp.check((select array_agg(first_name order by first_name) = array['Ana','Carla','Nico'] from guests), 'leader sees whole party');
select pg_temp.check((select count(*) = 1 from households), 'leader sees own party');
select pg_temp.check((select count(*) = 0 from budget_categories) and (select count(*) = 0 from expenses)
  and (select count(*) = 0 from payments) and (select count(*) = 0 from tasks)
  and (select count(*) = 0 from wedding_members) and (select count(*) = 0 from budget_summary), 'guest sees no organiser data');
update guests set first_name = 'hack' where id = pg_temp.id('g_ana');
update households set leader_guest_id = null where id = pg_temp.id('h1');
update weddings set name = 'hack';
select public.submit_rsvp(pg_temp.id('g_ana'), 'attending', 'vegetariana');
select public.submit_rsvp(pg_temp.id('g_nico'), 'attending', null);
select pg_temp.must_fail(format('select public.submit_rsvp(%L, %L)', pg_temp.id('g_beto'), 'declined'),
  'guest not found', 'leader cannot RSVP for another party');
select pg_temp.must_fail('select public.create_wedding(''mía'')', 'guests cannot create', 'guest cannot create a wedding');
select pg_temp.must_fail(format('insert into events (wedding_id, title, visible_to_guests) values (%L, %L, true)', pg_temp.id('w'), 'fake'),
  'row-level security', 'guest cannot add events');

-- Carla: same party, not the leader.
select pg_temp.as_user(pg_temp.id('carla'));
select public.accept_terms('test');
select pg_temp.check((select array_agg(first_name) = array['Carla'] from guests), 'non-leader sees only self');
select pg_temp.check((select count(*) = 1 from events), 'non-leader sees visible events');
select pg_temp.must_fail(format('select public.submit_rsvp(%L, %L)', pg_temp.id('g_nico'), 'declined'),
  'guest not found', 'non-leader cannot RSVP for others');
select public.submit_rsvp(pg_temp.id('g_carla'), 'declined', null);

-- Beto: party without a leader.
select pg_temp.as_user(pg_temp.id('beto'));
select public.accept_terms('test');
select pg_temp.check((select array_agg(first_name) = array['Beto'] from guests), 'guest in leaderless party sees only self');

-- Outsider and anonymous.
select pg_temp.as_user(pg_temp.id('outsider'));
select pg_temp.check((select count(*) = 0 from weddings) and (select count(*) = 0 from guests)
  and (select count(*) = 0 from events) and (select count(*) = 0 from households), 'outsider sees nothing');
select pg_temp.as_admin();
set local role anon;
select pg_temp.must_fail('select count(*) from public.weddings', 'permission denied', 'anon cannot read tables');
select pg_temp.must_fail('select public.create_wedding(''anon'')', 'permission denied', 'anon cannot call RPCs');
reset role;

-- Side effects, checked as admin.
select pg_temp.check((select first_name = 'Ana' from guests where id = pg_temp.id('g_ana')), 'guest direct update had no effect');
select pg_temp.check((select leader_guest_id = pg_temp.id('g_ana') from households where id = pg_temp.id('h1')), 'guest cannot change leader');
select pg_temp.check((select name = 'Boda de prueba' from weddings where id = pg_temp.id('w')), 'guest cannot rename wedding');
select pg_temp.check((select rsvp_status = 'attending' and dietary_notes = 'vegetariana' from guests where id = pg_temp.id('g_ana')), 'leader RSVP for self stored');
select pg_temp.check((select rsvp_status = 'attending' from guests where id = pg_temp.id('g_nico')), 'leader RSVP for child stored');
select pg_temp.check((select rsvp_status = 'declined' from guests where id = pg_temp.id('g_carla')), 'non-leader RSVP for self stored');
select pg_temp.check((select rsvp_status = 'pending' from guests where id = pg_temp.id('g_beto')), 'other party untouched');
update guests set household_id = pg_temp.id('h2') where id = pg_temp.id('g_ana');
select pg_temp.check((select leader_guest_id is null from households where id = pg_temp.id('h1')), 'moving the leader clears leadership');
delete from households where id = pg_temp.id('h1');
select pg_temp.check((select count(*) = 0 from guests where household_id = pg_temp.id('h1')), 'deleting a party removes its guests');

select 'ALL ACCESS TESTS PASSED' as result;
rollback;
