-- The wedding is in Mexico: budgets default to Mexican pesos.
alter table public.weddings alter column currency set default 'MXN';

-- Weddings created before this change still in the old default move too
-- (none exist at the time of writing; amounts are not converted).
update public.weddings set currency = 'MXN' where currency = 'EUR';
