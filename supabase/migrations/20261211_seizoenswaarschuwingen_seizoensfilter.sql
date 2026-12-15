-- Seizoensfilter aanscherpen: blokken zonder expliciete periode in de tekst krijgen
-- een standaardperiode op basis van hun label, zodat de API ze alleen toont bij
-- passende reisdatums (bijv. geen Winter-waarschuwing bij een zomerdatum).
-- Toepassen in Supabase (SQL editor). Idempotent.
--
-- Standaard: Winter = nov-mrt, Zomer = jun-aug, herfst+winter = sep-mrt.
-- Bewust NULL (= altijd tonen) blijven: CO #1 en KE #1 (twee gescheiden
-- regenseizoenen), LK #1 (twee moessons), VN #1 (gemengde regio's),
-- IS #2 (tekst zegt letterlijk "het hele jaar door" kans op windstoten).

update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'AT' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'BE' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'BE' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'CH' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'CZ' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'DE' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'DE' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'DK' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 9,  eind_maand = 3,  bijgewerkt_at = now() where land_code = 'DK' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'EG' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'ES' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 11, bijgewerkt_at = now() where land_code = 'ES' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 5,  bijgewerkt_at = now() where land_code = 'FI' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'FR' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'GR' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'HR' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'HU' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'HU' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'IE' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 9,  eind_maand = 3,  bijgewerkt_at = now() where land_code = 'IE' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'IT' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'PL' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 11, eind_maand = 3,  bijgewerkt_at = now() where land_code = 'PT' and sortering = 1;
update public.seizoenswaarschuwingen set start_maand = 9,  eind_maand = 3,  bijgewerkt_at = now() where land_code = 'SE' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'TR' and sortering = 2;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 11, bijgewerkt_at = now() where land_code = 'US' and sortering = 3;
update public.seizoenswaarschuwingen set start_maand = 6,  eind_maand = 8,  bijgewerkt_at = now() where land_code = 'US' and sortering = 4;

-- Verwacht effect: bij een zomerdatum (juli) verdwijnen alle Winter-blokken;
-- er blijven dan 5 blokken met NULL-periode over (CO, IS #2, KE, LK, VN).
-- Controle: select count(*) from public.seizoenswaarschuwingen where start_maand is null; -- verwacht 5
