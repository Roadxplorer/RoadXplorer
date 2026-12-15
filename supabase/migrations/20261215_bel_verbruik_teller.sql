-- Maandelijkse bel-teller voor Daily (gratis laag: 10.000 deelnemer-minuten per maand).
-- Eén rij per maand ('YYYY-MM', UTC). De bel-endpoint telt per hartslag van een
-- deelnemer één minuut bij en weigert nieuwe tokens zodra de limiet bereikt is
-- of de teller niet leesbaar is (fail-closed = hard €0).
create table if not exists public.bel_verbruik (
  maand text primary key,
  deelnemer_minuten integer not null default 0 check (deelnemer_minuten >= 0),
  bijgewerkt_at timestamptz not null default now()
);

alter table public.bel_verbruik enable row level security;
-- Geen policies: alleen de server (service_role) leest/schrijft de teller.

-- Atomaire optelling: upsert telt in één statement op, zodat gelijktijdige
-- hartslagen van meerdere deelnemers elkaar nooit overschrijven.
create or replace function public.bel_minuten_toevoegen(p_maand text, p_minuten integer)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.bel_verbruik (maand, deelnemer_minuten, bijgewerkt_at)
  values (p_maand, greatest(p_minuten, 0), now())
  on conflict (maand) do update
    set deelnemer_minuten = public.bel_verbruik.deelnemer_minuten + greatest(p_minuten, 0),
        bijgewerkt_at = now()
  returning deelnemer_minuten;
$$;

-- Alleen de server-side service_role mag tellen; anon/authenticated nooit direct.
revoke all on table public.bel_verbruik from public, anon, authenticated;
revoke all on function public.bel_minuten_toevoegen(text, integer) from public, anon, authenticated;
grant execute on function public.bel_minuten_toevoegen(text, integer) to service_role;
