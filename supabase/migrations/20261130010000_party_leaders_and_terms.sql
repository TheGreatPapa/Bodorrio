-- Party leaders and terms acceptance.
--
-- A household is a "party" (grupo). It may have a leader: one of its guests.
--  - The leader sees everyone in the party and can RSVP for them.
--  - Other guests see only themselves and RSVP only for themselves.
-- A guest must accept the terms (which explain that the party leader sees the
-- party's answers and dietary notes) before seeing events or answering.

alter table public.households
  add column leader_guest_id uuid references public.guests (id) on delete set null;

alter table public.guests
  add column terms_version text,
  add column terms_accepted_at timestamptz;

-- The leader must belong to the party they lead.
create or replace function public.check_household_leader()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.leader_guest_id is not null and not exists (
    select 1 from public.guests where id = new.leader_guest_id and household_id = new.id
  ) then
    raise exception 'leader must be a member of the party';
  end if;
  return new;
end;
$$;

create trigger households_leader_check before insert or update of leader_guest_id on public.households
  for each row execute function public.check_household_leader();

-- Moving the leader to another party drops their leadership of the old one.
create or replace function public.clear_leader_on_move()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.household_id is distinct from old.household_id then
    update public.households set leader_guest_id = null
     where id = old.household_id and leader_guest_id = new.id;
  end if;
  return new;
end;
$$;

create trigger guests_clear_leader_on_move after update of household_id on public.guests
  for each row execute function public.clear_leader_on_move();

-- ---------------------------------------------------------------------------
-- Authorisation helpers
-- ---------------------------------------------------------------------------

-- A guest only counts as a guest once they have accepted the terms.
create or replace function public.is_wedding_guest(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.guests
    where wedding_id = p_wedding_id
      and user_id = (select auth.uid())
      and terms_accepted_at is not null
  );
$$;

-- Parties the current user leads (with terms accepted).
create or replace function public.my_led_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select h.id
  from public.households h
  join public.guests g on g.id = h.leader_guest_id
  where g.user_id = (select auth.uid())
    and g.terms_accepted_at is not null;
$$;

revoke execute on function public.my_led_household_ids() from public, anon;
grant execute on function public.my_led_household_ids() to authenticated;

-- ---------------------------------------------------------------------------
-- Policies: replace "whole household" visibility with self + led parties.
-- ---------------------------------------------------------------------------
drop policy "guests: guests read own household" on public.guests;
drop policy "households: guests read own" on public.households;

-- Own row is always visible (needed to show the terms before acceptance).
create policy "guests: guests read self" on public.guests
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "guests: leaders read party" on public.guests
  for select to authenticated
  using (household_id in (select public.my_led_household_ids()));

create policy "households: guests read own" on public.households
  for select to authenticated
  using (id in (
    select household_id from public.guests
    where user_id = (select auth.uid()) and terms_accepted_at is not null
  ));

-- my_household_ids() is no longer used by any policy.
drop function public.my_household_ids();

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Records acceptance of a terms version for the current user's guest rows.
create or replace function public.accept_terms(p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(trim(p_version), '') = '' then
    raise exception 'invalid terms version';
  end if;
  update public.guests
     set terms_version = p_version,
         terms_accepted_at = now()
   where user_id = (select auth.uid());
  if not found then
    raise exception 'not a guest';
  end if;
end;
$$;

-- RSVP for oneself, or for anyone in a party one leads. Requires accepted terms.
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
  update public.guests g
     set rsvp_status = p_status,
         rsvp_responded_at = now(),
         dietary_notes = p_dietary_notes
   where g.id = p_guest_id
     and (
       (g.user_id = (select auth.uid()) and g.terms_accepted_at is not null)
       or g.household_id in (select public.my_led_household_ids())
     );
  if not found then
    raise exception 'guest not found';
  end if;
end;
$$;

revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- The wedding's name and date are readable by any invited guest, even before
-- accepting the terms (the terms page shows them). Everything else waits.
drop policy "weddings: members and guests read" on public.weddings;
create policy "weddings: members and guests read" on public.weddings
  for select to authenticated
  using (
    public.is_wedding_member(id)
    or exists (
      select 1 from public.guests g
      where g.wedding_id = weddings.id and g.user_id = (select auth.uid())
    )
  );
