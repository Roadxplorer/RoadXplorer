-- Share token verbeteringen: beveiligde tokens met hash, vervaldatum, en opschoning
-- Voeg kolommen toe voor veilige share-tokens (vervangt share_token)
alter table public.reisplannen
  add column if not exists share_token_hash text,
  add column if not exists share_expires_at timestamptz;

-- Index voor snelle lookup op share_token_hash
create index if not exists reisplannen_share_token_hash_idx on public.reisplannen(share_token_hash);

-- Verwijder oude share_token kolom (vervangen door hash)
alter table public.reisplannen drop column if exists share_token;
drop index if exists reisplannen_share_token_idx;

-- Functie voor opschoning verlopen gedeelde reizen (betaald + niet-betaald)
create or replace function public.cleanup_expired_shared_trips()
returns void language plpgsql as $$
begin
  delete from public.reisplannen
  where user_id is null
    and share_expires_at is not null
    and share_expires_at < now();
end;
$$;

-- Functie voor opschoning inactieve gebruikersreizen (ouder dan 2 jaar, geen premium)
create or replace function public.cleanup_inactive_user_trips()
returns void language plpgsql as $$
begin
  delete from public.reisplannen
  where user_id is not null
    and updated_at < now() - interval '2 years'
    and not exists (
      select 1 from auth.users u
      where u.id = reisplannen.user_id
        and u.raw_user_meta_data->>'is_premium' = 'true'
    );
end;
$$;