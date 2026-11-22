-- Meerdere reizen per gebruiker toestaan: verwijder unique constraint op user_id
-- zodat een gebruiker maximaal 3 (Free) of onbeperkt (Premium) reizen kan opslaan.
alter table public.reisplannen drop constraint if exists reisplannen_user_id_key;

-- Index op user_id blijft behouden voor snelle lookups.
create index if not exists reisplannen_user_id_idx on public.reisplannen(user_id);
