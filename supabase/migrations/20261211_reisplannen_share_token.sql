-- Voeg share token en betaal-status toe aan reisplannen voor gedeelde reizen zonder accounts.
alter table public.reisplannen add column if not exists share_token text unique;
alter table public.reisplannen add column if not exists share_paid boolean default false;

-- Maak user_id nullable zodat gedeelde reizen zonder ingelogde account kunnen worden opgeslagen.
alter table public.reisplannen alter column user_id drop not null;

create index if not exists reisplannen_share_token_idx on public.reisplannen(share_token);

-- RLS: eigenaar via auth.uid() blijft voor ingelogde gebruikers.
-- Token-toegang loopt via service-role API (omzeilt RLS), niet via RLS-beleid.
-- Service-role kan rijen met NULL user_id schrijven.
