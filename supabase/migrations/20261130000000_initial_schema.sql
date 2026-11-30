-- Bodorrio: esquema inicial
-- Every table carries wedding_id so the app can become multi-tenant later
-- without a data migration. Today there is one wedding.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.member_role as enum ('owner', 'planner');
create type public.rsvp_status as enum ('pending', 'attending', 'declined');
create type public.task_status as enum ('todo', 'in_progress', 'done');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  wedding_date date,
  -- ISO 4217. Amounts are stored as integer cents in this currency.
  currency char(3) not null default 'EUR',
  created_at timestamptz not null default now()
);

-- The couple and anyone who helps organise (full access to the wedding).
create table public.wedding_members (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (wedding_id, user_id)
);
create index on public.wedding_members (user_id);

-- A household receives one invitation (a couple, a family with children...).
create table public.households (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  notes text,
  created_at timestamptz not null default now()
);
create index on public.households (wedding_id);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text,
  email text,
  phone text,
  is_child boolean not null default false,
  dietary_notes text,
  rsvp_status public.rsvp_status not null default 'pending',
  rsvp_responded_at timestamptz,
  -- Set when the guest accepts an invitation to the platform.
  user_id uuid references auth.users (id) on delete set null,
  invited_at timestamptz,
  created_at timestamptz not null default now(),
  unique (wedding_id, user_id)
);
create unique index guests_wedding_email_key on public.guests (wedding_id, lower(email));
create index on public.guests (wedding_id);
create index on public.guests (household_id);
create index on public.guests (user_id);

-- Ceremony, banquet, pre-wedding dinner... Only rows with visible_to_guests
-- are shown to guests.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  venue_name text,
  address text,
  map_url text check (map_url ~* '^https?://'),
  description text,
  visible_to_guests boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
create index on public.events (wedding_id);

create table public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  planned_cents bigint not null default 0 check (planned_cents >= 0),
  created_at timestamptz not null default now(),
  unique (wedding_id, name)
);
create index on public.budget_categories (wedding_id);

-- A committed cost (a vendor quote, a contract...).
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  category_id uuid not null references public.budget_categories (id) on delete restrict,
  description text not null check (length(trim(description)) > 0),
  vendor text,
  amount_cents bigint not null check (amount_cents >= 0),
  due_date date,
  notes text,
  created_at timestamptz not null default now()
);
create index on public.expenses (wedding_id);
create index on public.expenses (category_id);

-- Money actually paid towards an expense (deposits, instalments).
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  expense_id uuid not null references public.expenses (id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  method text,
  created_at timestamptz not null default now()
);
create index on public.payments (wedding_id);
create index on public.payments (expense_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  due_date date,
  status public.task_status not null default 'todo',
  assigned_to uuid references auth.users (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.tasks (wedding_id);

-- ---------------------------------------------------------------------------
-- Integridad entre tablas: child rows must belong to the same wedding as
-- their parent, otherwise a member of wedding A could attach rows to B.
-- ---------------------------------------------------------------------------
create or replace function public.check_same_wedding()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_wedding uuid;
begin
  if tg_table_name = 'guests' then
    select wedding_id into parent_wedding from public.households where id = new.household_id;
  elsif tg_table_name = 'expenses' then
    select wedding_id into parent_wedding from public.budget_categories where id = new.category_id;
  elsif tg_table_name = 'payments' then
    select wedding_id into parent_wedding from public.expenses where id = new.expense_id;
  end if;
  if parent_wedding is distinct from new.wedding_id then
    raise exception 'wedding_id mismatch on %', tg_table_name;
  end if;
  return new;
end;
$$;

create trigger guests_same_wedding before insert or update on public.guests
  for each row execute function public.check_same_wedding();
create trigger expenses_same_wedding before insert or update on public.expenses
  for each row execute function public.check_same_wedding();
create trigger payments_same_wedding before insert or update on public.payments
  for each row execute function public.check_same_wedding();

-- Keep completed_at consistent with status.
create or replace function public.set_task_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_completed_at before insert or update on public.tasks
  for each row execute function public.set_task_completed_at();

-- ---------------------------------------------------------------------------
-- Funciones de autorización (security definer so policies don't recurse
-- through RLS on the tables they read).
-- ---------------------------------------------------------------------------
create or replace function public.is_wedding_member(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.wedding_members
    where wedding_id = p_wedding_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.is_wedding_guest(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.guests
    where wedding_id = p_wedding_id and user_id = (select auth.uid())
  );
$$;

-- Households the current user belongs to as a guest.
create or replace function public.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.guests where user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.weddings enable row level security;
alter table public.wedding_members enable row level security;
alter table public.households enable row level security;
alter table public.guests enable row level security;
alter table public.events enable row level security;
alter table public.budget_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.payments enable row level security;
alter table public.tasks enable row level security;

-- weddings: members manage; guests can read (name and date). Creation goes
-- through create_wedding() so the creator always becomes owner.
create policy "weddings: members and guests read" on public.weddings
  for select to authenticated
  using (public.is_wedding_member(id) or public.is_wedding_guest(id));
create policy "weddings: members update" on public.weddings
  for update to authenticated
  using (public.is_wedding_member(id)) with check (public.is_wedding_member(id));

-- wedding_members: members see who else organises. Changes only via SQL /
-- future RPC, to avoid a planner promoting themselves or removing the couple.
create policy "members: members read" on public.wedding_members
  for select to authenticated
  using (public.is_wedding_member(wedding_id));

-- Organiser-only tables: full access for members, nothing for guests.
create policy "households: members all" on public.households
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));
create policy "households: guests read own" on public.households
  for select to authenticated
  using (id in (select public.my_household_ids()));

create policy "guests: members all" on public.guests
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));
-- A guest sees the people in their own household (to answer for them) and
-- nobody else. Guests cannot update rows directly: RSVP goes through
-- submit_rsvp(), which only touches the RSVP columns.
create policy "guests: guests read own household" on public.guests
  for select to authenticated
  using (household_id in (select public.my_household_ids()));

create policy "events: members all" on public.events
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));
create policy "events: guests read visible" on public.events
  for select to authenticated
  using (visible_to_guests and public.is_wedding_guest(wedding_id));

create policy "budget_categories: members all" on public.budget_categories
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));

create policy "expenses: members all" on public.expenses
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));

create policy "payments: members all" on public.payments
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));

create policy "tasks: members all" on public.tasks
  for all to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Creates a wedding and makes the caller its owner. Guests (users linked to
-- a guest row) cannot create weddings.
create or replace function public.create_wedding(p_name text, p_wedding_date date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from public.guests where user_id = (select auth.uid())) then
    raise exception 'guests cannot create weddings';
  end if;
  insert into public.weddings (name, wedding_date)
    values (p_name, p_wedding_date)
    returning id into new_id;
  insert into public.wedding_members (wedding_id, user_id, role)
    values (new_id, (select auth.uid()), 'owner');
  return new_id;
end;
$$;

-- RSVP for oneself or anyone in one's household. Only touches RSVP columns.
create or replace function public.submit_rsvp(
  p_guest_id uuid,
  p_status public.rsvp_status,
  p_dietary_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status = 'pending' then
    raise exception 'invalid status';
  end if;
  update public.guests
     set rsvp_status = p_status,
         rsvp_responded_at = now(),
         dietary_notes = p_dietary_notes
   where id = p_guest_id
     and household_id in (select public.my_household_ids());
  if not found then
    raise exception 'guest not found';
  end if;
end;
$$;

-- Budget totals per category, computed in the database so the UI never sums
-- floats.
create or replace view public.budget_summary
with (security_invoker = true)
as
select
  c.wedding_id,
  c.id as category_id,
  c.name,
  c.planned_cents,
  coalesce(sum(e.amount_cents), 0)::bigint as committed_cents,
  coalesce((
    select sum(p.amount_cents)
    from public.payments p
    join public.expenses e2 on e2.id = p.expense_id
    where e2.category_id = c.id
  ), 0)::bigint as paid_cents
from public.budget_categories c
left join public.expenses e on e.category_id = c.id
group by c.id;

-- Functions: authenticated users only.
revoke execute on function public.create_wedding(text, date) from public, anon;
revoke execute on function public.submit_rsvp(uuid, public.rsvp_status, text) from public, anon;
revoke execute on function public.is_wedding_member(uuid) from public, anon;
revoke execute on function public.is_wedding_guest(uuid) from public, anon;
revoke execute on function public.my_household_ids() from public, anon;
grant execute on function public.create_wedding(text, date) to authenticated;
grant execute on function public.submit_rsvp(uuid, public.rsvp_status, text) to authenticated;
grant execute on function public.is_wedding_member(uuid) to authenticated;
grant execute on function public.is_wedding_guest(uuid) to authenticated;
grant execute on function public.my_household_ids() to authenticated;

-- Nothing is readable by anonymous users (tables and the view).
revoke all on all tables in schema public from anon;
