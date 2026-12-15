-- Standaard huisregels/instellingen per verhuurder.
-- Worden bij het registreren van een nieuw voertuig vooraf ingevuld.

create table if not exists public.verhuurder_instellingen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  huurvoorwaarden text,
  minimaal_aantal_dagen text,
  inbegrepen_kilometers text,
  huisdieren_toegestaan boolean not null default false,
  roken_toegestaan boolean not null default false,
  buitenland_toegestaan boolean not null default false,
  wintersport_toegestaan boolean not null default false,
  festivals_toegestaan boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.verhuurder_instellingen enable row level security;

drop policy if exists "verhuurder_instellingen lezen" on public.verhuurder_instellingen;
create policy "verhuurder_instellingen lezen" on public.verhuurder_instellingen for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "verhuurder_instellingen aanmaken" on public.verhuurder_instellingen;
create policy "verhuurder_instellingen aanmaken" on public.verhuurder_instellingen for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "verhuurder_instellingen bijwerken" on public.verhuurder_instellingen;
create policy "verhuurder_instellingen bijwerken" on public.verhuurder_instellingen for update to authenticated
  using (user_id = auth.uid());