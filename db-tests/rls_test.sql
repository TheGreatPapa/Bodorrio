\set ON_ERROR_STOP 0
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner@x'),
 ('00000000-0000-0000-0000-00000000000b','g1@x'),
 ('00000000-0000-0000-0000-00000000000c','g2@x'),
 ('00000000-0000-0000-0000-00000000000d','outsider@x'),
 ('00000000-0000-0000-0000-00000000000e','owner2@x');

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); execute 'set role authenticated'; end $$;

-- Owner creates wedding and data
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_wedding('Boda de prueba', '2028-09-16') as w \gset
insert into households (wedding_id,name) values (:'w','Familia Uno') returning id as h1 \gset
insert into households (wedding_id,name) values (:'w','Familia Dos') returning id as h2 \gset
insert into guests (wedding_id,household_id,first_name,email,user_id) values (:'w',:'h1','Ana','g1@x','00000000-0000-0000-0000-00000000000b') returning id as g1 \gset
insert into guests (wedding_id,household_id,first_name,is_child) values (:'w',:'h1','Nico',true) returning id as c1 \gset
insert into guests (wedding_id,household_id,first_name,email,user_id) values (:'w',:'h2','Beto','g2@x','00000000-0000-0000-0000-00000000000c') returning id as g2 \gset
insert into events (wedding_id,title,visible_to_guests) values (:'w','Ceremonia',true),(:'w','Prueba de menú (privado)',false);
insert into budget_categories (wedding_id,name,planned_cents) values (:'w','Catering',1500000) returning id as cat \gset
insert into expenses (wedding_id,category_id,description,amount_cents) values (:'w',:'cat','Menú',1200000) returning id as exp \gset
insert into payments (wedding_id,expense_id,amount_cents) values (:'w',:'exp',300000);
insert into payments (wedding_id,expense_id,amount_cents) values (:'w',:'exp',200000);
insert into tasks (wedding_id,title,status) values (:'w','Reservar finca','done');
\echo '--- OWNER: budget_summary (expect 1500000/1200000/500000)'
select name, planned_cents, committed_cents, paid_cents from budget_summary;
select '>>> task completed_at set' as t, completed_at is not null as ok from tasks;
reset role;

-- Second wedding by another owner
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select public.create_wedding('Otra boda') as w2 \gset
\echo '--- OWNER2 sees only own wedding (expect 1), 0 guests, 0 events'
select count(*) as weddings from weddings;
select count(*) as guests from guests;
select count(*) as events from events;
\echo '--- OWNER2 inserting household into wedding 1 (expect RLS error)'
insert into households (wedding_id,name) values (:'w','intruso');
\echo '--- OWNER2 attaching household of wedding1 into own wedding guest (expect mismatch error)'
insert into guests (wedding_id,household_id,first_name) values (:'w2',:'h1','x');
reset role;

-- Guest 1
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
\echo '--- G1: weddings (1), events (1 visible only), guests (2: Ana+Nico), households (1)'
select count(*) as weddings from weddings;
select title from events;
select first_name from guests order by 1;
select name from households;
\echo '--- G1: budget/expenses/payments/tasks/members all 0'
select (select count(*) from budget_categories) bc,(select count(*) from expenses) ex,(select count(*) from payments) pa,(select count(*) from tasks) ta,(select count(*) from wedding_members) wm,(select count(*) from budget_summary) bs;
\echo '--- G1: direct update of own guest row (expect 0 rows updated)'
update guests set first_name='hack' where id=:'g1';
\echo '--- G1: rsvp self and child (ok)'
select submit_rsvp(:'g1','attending','vegetariana');
select submit_rsvp(:'c1','attending',null);
\echo '--- G1: rsvp for other household (expect guest not found)'
select submit_rsvp(:'g2','declined',null);
\echo '--- G1: create wedding (expect guests cannot create)'
select create_wedding('mía');
\echo '--- G1: update wedding (expect 0)'
update weddings set name='hack';
\echo '--- G1: insert event (expect RLS error)'
insert into events (wedding_id,title,visible_to_guests) values (:'w','fake',true);
reset role;

-- Outsider
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
\echo '--- OUTSIDER: everything 0'
select (select count(*) from weddings) w,(select count(*) from guests) g,(select count(*) from events) e,(select count(*) from households) h;
reset role;

-- Anon
set role anon;
\echo '--- ANON: expect permission denied'
select count(*) from weddings;
select create_wedding('anon');
reset role;

\echo '--- final guest state (as superuser)'
select first_name, rsvp_status, dietary_notes, rsvp_responded_at is not null responded from guests order by 1;
