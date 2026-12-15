-- Reserveringen tussen reiziger en verhuurder, inclusief berichten-thread.
-- Toepassen in Supabase (SQL editor) of via `supabase db push`.

create extension if not exists "pgcrypto";

create table if not exists public.reserveringen (
  id uuid primary key default gen_random_uuid(),
  reiziger_id uuid not null references auth.users(id) on delete cascade,
  verhuurder_id uuid null references auth.users(id) on delete set null,
  voertuig_id bigint null,
  reis_id text null,
  voertuig_titel text,
  verhuurder_naam text,
  bestemming text,
  vertrek_locatie text,
  ophaal_datum date,
  retour_datum date,
  reis_dagen integer,
  huursom numeric,
  borg numeric,
  boekingskosten numeric,
  bericht text,
  samenvatting jsonb,
  betaling_schema jsonb,
  status text not null default 'aanvraag', -- aanvraag | geaccepteerd | afgewezen | geboekt | verlopen
  eerste_betaling_deadline timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reserveringen_reiziger_idx on public.reserveringen (reiziger_id);
create index if not exists reserveringen_verhuurder_idx on public.reserveringen (verhuurder_id);
create index if not exists reserveringen_reis_idx on public.reserveringen (reis_id);

create table if not exists public.reservering_berichten (
  id uuid primary key default gen_random_uuid(),
  reservering_id uuid not null references public.reserveringen(id) on delete cascade,
  afzender text not null, -- reiziger | verhuurder | systeem
  afzender_id uuid null,
  tekst text not null,
  created_at timestamptz not null default now()
);

create index if not exists reservering_berichten_reservering_idx on public.reservering_berichten (reservering_id);

alter table public.reserveringen enable row level security;
alter table public.reservering_berichten enable row level security;

-- De reiziger ziet zijn eigen reserveringen; de verhuurder ziet die van eigen voertuigen.
drop policy if exists "reserveringen lezen" on public.reserveringen;
create policy "reserveringen lezen" on public.reserveringen for select to authenticated
  using (reiziger_id = auth.uid() or verhuurder_id = auth.uid());

drop policy if exists "reserveringen aanmaken" on public.reserveringen;
create policy "reserveringen aanmaken" on public.reserveringen for insert to authenticated
  with check (reiziger_id = auth.uid());

drop policy if exists "reserveringen bijwerken" on public.reserveringen;
create policy "reserveringen bijwerken" on public.reserveringen for update to authenticated
  using (reiziger_id = auth.uid() or verhuurder_id = auth.uid());

drop policy if exists "reserveringen verwijderen" on public.reserveringen;
create policy "reserveringen verwijderen" on public.reserveringen for delete to authenticated
  using (reiziger_id = auth.uid() or verhuurder_id = auth.uid());

-- Berichten zijn ALLEEN zichtbaar voor de reiziger en de verhuurder van die reservering.
drop policy if exists "berichten lezen" on public.reservering_berichten;
create policy "berichten lezen" on public.reservering_berichten for select to authenticated
  using (
    exists (
      select 1 from public.reserveringen r
      where r.id = reservering_id
        and (r.reiziger_id = auth.uid() or r.verhuurder_id = auth.uid())
    )
  );

drop policy if exists "berichten aanmaken" on public.reservering_berichten;
create policy "berichten aanmaken" on public.reservering_berichten for insert to authenticated
  with check (
    exists (
      select 1 from public.reserveringen r
      where r.id = reservering_id
        and (r.reiziger_id = auth.uid() or r.verhuurder_id = auth.uid())
    )
  );

-- Koppel bestaande reserveringen aan de verhuurder van het voertuig.
update public.reserveringen r
set verhuurder_id = v.verhuurder_id
from public.voertuigen v
where r.voertuig_id = v.id
  and r.verhuurder_id is null
  and v.verhuurder_id is not null;

-- Koppel voertuigen optioneel aan een verhuurder-account (voor RLS/boeking).
alter table public.voertuigen add column if not exists verhuurder_id uuid null;
