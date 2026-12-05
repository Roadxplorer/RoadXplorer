-- Voorkom dubbele reisplannen: unieke reisId per gebruiker.
-- Ruim eerst bestaande duplicaten op (behoud de meest recente per user + reisId).

delete from public.reisplannen a
using public.reisplannen b
where a.user_id = b.user_id
  and a.plan_data->>'reisId' is not null
  and a.plan_data->>'reisId' = b.plan_data->>'reisId'
  and a.id <> b.id
  and a.created_at < b.created_at;

create unique index if not exists reisplannen_user_reisid_uniq
  on public.reisplannen (user_id, (plan_data->>'reisId'))
  where plan_data->>'reisId' is not null;
