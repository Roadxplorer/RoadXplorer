-- Live samen plannen: realtime + share-rol voor gedeelde reizen
-- 1. share_role: bepaalt of iemand met de deelcode mag bewerken ('edit') of alleen mag kijken ('view').
alter table public.reisplannen
  add column if not exists share_role text not null default 'edit',
  add constraint reisplannen_share_role_check check (share_role in ('view', 'edit'));

-- 2. Realtime inschakelen op reisplannen, zodat wijzigingen direct naar clients
--    kunnen worden gebroadcast zodra de API een gedeelde reis bijwerkt.
alter table public.reisplannen replica identity full;
alter publication supabase_realtime add table public.reisplannen;

-- Index voor snelle lookup op shared status (via share_token_hash met user_id null).
create index if not exists reisplannen_shared_idx on public.reisplannen (share_token_hash) where user_id is null;

-- Bestaande gedeelde rijen zonder rol krijgen 'edit' (huidig gedrag blijft gelijk).
update public.reisplannen set share_role = 'edit'
where share_token_hash is not null and share_role is null;
