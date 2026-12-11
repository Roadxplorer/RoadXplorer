# Plan: Aangeleverde seizoenswaarschuwingen opslaan in Supabase en tonen in ChatWizard

## Beslissingen (vastgelegd)

1. **Geen Gemini, geen automatische bron meer.** De teksten hieronder (appendix) zijn door de gebruiker aangeleverd en worden **letterlijk** opgeslagen. De eerdere Open-Meteo-/ERA5-seedvariant en de Gemini-route `app/api/seizoen/route.ts` vervallen voor deze feature.
2. **Waarschuwingen staan alleen in de database** (Supabase), niet hardcoded in `chatwizard.tsx`.
3. **Structuur: één rij per tekstblok** (Winter, Zomer, Regenseizoen, … zoals aangeleverd). Per blok een maandperiode `start_maand`/`eind_maand` (1–12), alleen ingevuld als het blok expliciet een periode noemt; anders `NULL` = altijd tonen. Periodes over de jaargrens heen (bijv. nov–mrt) zijn toegestaan als `start_maand > eind_maand`.
4. **Aantallen:** precies de 46 landen uit `WORLD_DESTINATIONS` (`app/reisplanner/components/chatwizard.tsx:143-201`) — de aangeleverde lijst dekt ze alle 46, geen extra. Verwacht ≈ **83 blokken** (Europa 20×2 = 40; Canada 2 + VS 4 — de drie bullets onder "Zomer & Najaar" worden aparte rijen; Zuid-Amerika 9; Oceanië 5; Afrika 11; Azië 12).
5. **Moment van tonen:** zodra land én datum beide bekend zijn. Huidige volgorde: stap `datums` (DayPicker, ~r.1531-1577) vóór `bestemming_sfeer`/`multiCountryLijst` (~r.1266-1272), dus bij een verse reis is het land bij datumkeuze nog leeg. Geen herordening; kaart verschijnt in de datums-stap zodra landen al in het profiel staan, en anders direct na het bevestigen van de bestemming.

## Stap 1 — Database (Supabase-migratie)

Nieuw bestand `supabase/migrations/<datum>_seizoenswaarschuwingen.sql`, in de stijl van `supabase/migrations/20261206_create_reserveringen.sql`. Twee tabellen:

- `landen` — `code text PK` (ISO-2), `naam text` (NL), `vlag text`, `regio text`, `actief boolean default true`. Seed: de 46 rijen uit `WORLD_DESTINATIONS`.
- `seizoenswaarschuwingen` — `id uuid PK default gen_random_uuid()`, `land_code text NOT NULL REFERENCES landen(code) ON DELETE CASCADE`, `label text NOT NULL` (letterlijk kopje uit de tekst, bijv. `Winter`, `Zomer & Wind`, `Noorden – Wet Season`), `start_maand int NULL CHECK (1..12)`, `eind_maand int NULL CHECK (1..12)`, `waarschuwing text NOT NULL` (bloktekst letterlijk, zonder het kopje), `sortering int NOT NULL` (volgorde in de aangeleverde tekst), `bron text NOT NULL default 'handmatig_aangeleverd'`, `bijgewerkt_at timestamptz default now()`. Uniek op `(land_code, sortering)` → idempotente seed. Index op `(land_code, start_maand, eind_maand)`.
- RLS: enable op beide tabellen, géén policies voor `anon`/`authenticated` (server leest met `service_role`, patroon zoals `app/api/populaire-reizen/route.ts:31-34`).
- Seed in dezelfde migratie: alle blokken uit de **appendix** hieronder letterlijk overnemen (geen samenvatting, geen herschrijving), per blok `start_maand`/`eind_maand` invullen volgens beslissing 3, `ON CONFLICT (land_code, sortering) DO UPDATE` voor her-toepasbaarheid.

## Stap 2 — API (vervangt de Gemini-route)

`app/api/seizoen/route.ts` herschrijven naar DB-lezen server-side (service_role-client):

- `GET /api/seizoen?landen=NO,SE&start=2027-01-15&eind=2027-01-22`
- Server bepaalt de maanden in de range (incl. jaaroverschrijding dec–jan) en selecteert per land de blokken waarvoor geldt: `start_maand IS NULL` (altijd) óf er een maand uit de range in `[start_maand..eind_maand]` valt (met wrap als `start_maand > eind_maand`).
- Response per land: `{ landCode, landNaam, blokken: [{ label, waarschuwing, startMaand, eindMaand }] }`, gesorteerd op `sortering`. Landen zonder matchende blokken: lege `blokken`-lijst.
- `Cache-Control: public, max-age=86400`. Bij DB-fout: `200` met lege lijst — de wizard mag nooit blokkeren. **Geen Gemini-call in dit bestand.**

## Stap 3 — UI in de ChatWizard

In `app/reisplanner/components/chatwizard.tsx`:

- State: `seizoenWaarschuwingen`, `seizoenLaden` (alleen state; alle tekst komt uit de API).
- `useEffect` met debounce (~400 ms) + `AbortController`, actief wanneer `profiel.startDatum && profiel.eindDatum && (profiel.multiCountryLijst?.length || profiel.bestemming)`: params `landen=<ISO-codes via WORLD_DESTINATIONS-mapping>&start=<startDatum>&eind=<eindDatum>`.
- Renderen: waarschuwingskaart(en) onder de DayPicker / bij de live-preview in de datums-stap (~r.1582-1591) én zichtbaar in `bestemming_sfeer` zodra landen gekozen zijn; per land één kaart met per blok vet kopje (`label`) + tekst. Bij `datumsFlexibel`: geen kaart (geen maand bekend). Fetch-fout → stilzwijgend niets tonen; "Bevestig reisperiode" blijft altijd werken.

## Stap 4 — Validatie

1. Migratie toepassen in Supabase (SQL-editor of `supabase db push`): `landen` = 46 rijen, `seizoenswaarschuwingen` = 83 rijen; telling per land steekproeven (VS 4, Australië 3, Thailand 2, Brazilië 1, elk Europees land 2).
2. Tekstintegriteit: steekproef Noorwegen, Frankrijk, VS en Australië letterlijk vergelijken met de appendix — geen afkortingen of herschrijvingen.
3. API-tests: `NO` in januari → beide blokken; `NO` in juli → geen blokken; `FR` in januari → alleen Winter; `AU` in januari → "Noorden – Wet Season" én "Zuiden – Zomer"; onbekend land → lege lijst, geen 500.
4. Handmatig in de wizard: (a) land in profiel + datum kiezen → kaart in datums-stap; (b) verse reis: datum → bevestigen → land kiezen → kaart verschijnt in `bestemming_sfeer`; (c) flexibele data → geen kaart; (d) meerdere landen → kaart per land.
5. `npm run build` en `npm run lint` slagen.

## Risico's / buiten scope

- **Inhoudsverantwoordelijkheid:** teksten zijn niet geverifieerd tegen officiële bronnen (ANWB/wegbeheerders); ze worden opgeslagen zoals aangeleverd. `bijgewerkt_at` maakt latere correctie traceerbaar.
- Blokken met `NULL`-periode worden altijd getoond — bewust, om geen periodes te verzinnen.
- Buiten scope: Open-Meteo-metingen, Gemini-teksten, herordening van wizardstappen, wijzigingen aan `app/api/rex/route.ts` of `weatherwidget.tsx`.

---

## Appendix — aangeleverde teksten (letterlijk overnemen in de migratie-seed)

### Europa

**Noorwegen (NO) 🇳🇴**
- *Winter:* Geen wettelijke datumplicht voor buitenlandse personenauto's ≤ 3.500 kg, maar winterbanden (min. 3 mm profiel) zijn noodzakelijk; voor voertuigen > 3.500 kg (zware campers) zijn winterbanden (3PMSF op aangedreven wielen) verplicht van 15 nov t/m 31 maart en sneeuwkettingen verplicht aan boord.
- *Seizoensrisico's:* Van oktober t/m mei zijn veel hoge bergpassen (fjelloverganger) gesloten of alleen in konvooi (kolonnekjøring) begaanbaar. Extreme ijzel, plotselinge sneeuwstormen en overstekend wild (elanden/rendieren) in schemering.

**Frankrijk (FR) 🇫🇷**
- *Winter:* Van 1 nov t/m 31 maart (Loi Montagne) zijn winterbanden (3PMSF) óf sneeuwkettingen/sneeuwsokken aan boord verplicht in 34 bergdepartementen (o.a. Alpen, Pyreneeën, Jura, Vogezen, Centraal Massief).
- *Zomer:* Extreme verkeersdrukte (Zwarte Zaterdagen in juli/augustus) op o.a. de A7/A9/A10, bosbrandgevaar en afsluitingen in Zuid-Frankrijk en Corsica, en mistralwind (gevaarlijk voor caravans en hoge campers).

**Italië (IT) 🇮🇹**
- *Winter:* In veel regio's, provincies en op snelwegen/bergpassen (o.a. Brennerpas, Aostadal) van 15 nov t/m 15 april winterbanden óf sneeuwkettingen verplicht aan boord.
- *Zomer:* Hittegolven en bosbranden in het zuiden, extreme drukte rond Ferragosto (half augustus), en seizoensgebonden verkeersbeperkingen op kustwegen (zoals de Amalfikust).

**Spanje (ES) 🇪🇸**
- *Winter:* Geen algemene datumplicht, maar winterbanden (3PMSF) of sneeuwkettingen zijn verplicht zodra borden of weersomstandigheden dat aangeven in berggebieden (Pyreneeën, Sierra Nevada, Picos de Europa).
- *Zomer & Najaar:* Extreme hitte en bosbranden in het binnenland en aan de kusten in de zomer; in het najaar kans op DANA (hevige stortregens met plotselinge overstromingen/modderstromen langs de Middellandse Zeekust).

**Oostenrijk (AT) 🇦🇹**
- *Winter:* Van 1 nov t/m 15 april zijn winterbanden (min. 4 mm profiel) verplicht bij winterse omstandigheden (≤ 3.500 kg). Voor campers > 3.500 kg geldt deze plicht onafhankelijk van het weer, plus verplichte sneeuwkettingen aan boord.
- *Zomer:* Lange files voor tunnels (Tauerntunnel, Karawankentunnel) en de Fernpas; hevig onweer en aardverschuivingen/modderstromen in bergdalen.

**Duitsland (DE) 🇩🇪**
- *Winter:* Situatieve winterbandenplicht (situative Winterreifenpflicht): verplicht bij ijzel, sneeuw, sneeuwmodder of rijp. Alleen banden met het sneeuwvloksymbool (3PMSF) zijn geldig.
- *Zomer:* Vakantiedrukte en vele Baustellen (wegwerkzaamheden) op noord-zuidroutes (A3, A5, A7, A8); zware zomerstormen kunnen bomen op wegen veroorzaken.

**Zwitserland (CH) 🇨🇭**
- *Winter:* Geen wettelijke datumplicht, maar je bent strafbaar en aansprakelijk als je het verkeer hindert op zomerbanden. Veel Alpenpassen (o.a. Furka, Grimsel, Susten, Nufenen) zijn van circa oktober/november t/m mei/juni gesloten.
- *Zomer:* Kilometerslange wachttijden voor de Gotthardtunnel (A2) in juli en augustus; vallend gesteente en modderstromen na zware regenval.

**Kroatië (HR) 🇭🇷**
- *Winter:* Van 15 nov t/m 15 april zijn winterbanden (of zomerbanden met min. 4 mm profiel + sneeuwkettingen in de kofferbak) verplicht op aangewezen winterwegen (zimske dionice), waaronder snelwegen in het binnenland.
- *Zomer & Wind:* Zware verkeersdrukte richting de kust en bij grensovergangen; sterke valwinden (Bura) langs de Adriatische kust en bruggen (zoals naar Krk en Pag), waarbij bruggen en kustwegen voor caravans en hoge campers worden afgesloten.

**Zweden (SE) 🇸🇪**
- *Winter:* Van 1 dec t/m 31 maart zijn winterbanden (3PMSF) verplicht bij winterse omstandigheden (ook voor buitenlandse voertuigen).
- *Seizoensrisico's:* Diepe sneeuw en zwarte ijzel in het noorden tot ver in het voorjaar; schemering/duisternis met overstekende elanden en rendieren in herfst en winter.

**Denemarken (DK) 🇩🇰**
- *Winter:* Geen wettelijke winterbandenplicht, maar bij sneeuw/ijs wel dringend aanbevolen.
- *Seizoensrisico's:* Zware herfst- en winterstormen kunnen leiden tot snelheidsbeperkingen of afsluiting van de grote bruggen (Grote Beltbrug en Sontbrug) voor windgevoelige voertuigen zoals caravans en campers.

**Portugal (PT) 🇵🇹**
- *Winter:* Geen algemene winterbandenplicht; alleen in de Serra da Estrela kunnen sneeuwkettingen verplicht worden bij sneeuwval.
- *Zomer:* Hoog risico op bosbranden in het binnenland en de Algarve (juni t/m september), met plotselinge wegafsluitingen en rookontwikkeling.

**België (BE) 🇧🇪**
- *Winter:* Geen winterbandenplicht, maar in de Ardennen kunnen bij sneeuwval en gladheid wegen lokaal worden afgesloten voor zwaar verkeer en combinaties zonder aangepaste banden.
- *Zomer:* Vakantieuittocht op de E19, E40 en E411 richting Frankrijk en de kust.

**Finland (FI) 🇫🇮**
- *Winter:* Van 1 nov t/m 31 maart zijn winterbanden (min. 3 mm profiel) verplicht wanneer het weer of de wegconditie daarom vraagt.
- *Seizoensrisico's:* Extreme kou en ijswegen in Lapland; tijdens de dooiperiode in het voorjaar (kelirikko) kunnen onverharde wegen zacht en onbegaanbaar worden voor zware campers. Overstekende rendieren in het noorden.

**IJsland (IS) 🇮🇸**
- *Winter:* Van 1 nov t/m 14 april moeten banden een profieldiepte van minimaal 3 mm hebben (winterbanden aanbevolen).
- *Seizoensrisico's:* De hooglandwegen (F-wegen) zijn van circa september/oktober t/m juni gesloten. Zware sneeuwstormen in de winter; het hele jaar door kans op extreem harde windstoten en zand-/asstormen die voertuigdeuren en lak beschadigen en caravans/campers van de weg kunnen blazen.

**Ierland (IE) 🇮🇪**
- *Winter:* Geen winterbandenplicht; gladheid en ijzel op smalle binnenwegen (boreens) die nauwelijks worden gestrooid.
- *Seizoensrisico's:* Atlantische herfst- en winterstormen met zware windstoten en lokale wateroverlast.

**Polen (PL) 🇵🇱**
- *Winter:* Geen wettelijke winterbandenplicht, maar wel verplicht in bepaalde berggebieden zodra borden dit aangeven. Sneeuwkettingen verplicht waar aangegeven.
- *Seizoensrisico's:* Gladheid en zware sneeuwval in het zuiden (Tatra-gebergte) van november t/m maart; hevige zomeronweders.

**Tsjechië (CZ) 🇨🇿**
- *Winter:* Van 1 nov t/m 31 maart zijn winterbanden verplicht wanneer er sneeuw, ijs of rijp op de weg ligt (of te verwachten is), en altijd op wegen met het blauwe winterbandenbord (ook bij droog weer).
- *Seizoensrisico's:* Dichte mist en gladheid in de heuvel- en berggebieden (Reuzengebergte, Bohemer Woud).

**Hongarije (HU) 🇭🇺**
- *Winter:* Geen algemene datumplicht, maar winterbanden en sneeuwkettingen kunnen bij zware sneeuwval door de politie of verkeersborden verplicht worden gesteld.
- *Zomer:* Drukte bij de grensovergangen richting Servië/Roemenië (Röszke/Nadlac) en rond het Balatonmeer; extreme zomerse hitte op de vlaktes.

**Griekenland (GR) 🇬🇷**
- *Winter:* Van oktober t/m april geldt een wettelijke verplichting om sneeuwkettingen (of gelijkwaardige antislipmiddelen) in de auto/camper aanwezig te hebben wanneer de weersomstandigheden daar aanleiding toe geven (in berggebieden vrijwel standaard gecontroleerd).
- *Zomer:* Extreme hitte en zeer hoog risico op bosbranden (juli/augustus) met evacuaties en afsluitingen van snelwegen en veerhavens; harde zomerwinden (Meltemi) kunnen veerboten vertragen of annuleren.

**Turkije (TR) 🇹🇷**
- *Winter:* Van 1 dec t/m 1 april zijn winterbanden verplicht voor commerciële voertuigen; voor particuliere auto's/campers in veel provincies sterk aanbevolen en sneeuwkettingen zijn verplicht op besneeuwde bergpassen in Centraal- en Oost-Anatolië.
- *Zomer:* Zeer hoge temperaturen in het zuiden en westen met kans op bosbranden aan de Egeïsche en Middellandse Zeekust; drukte bij de Bulgaarse grensovergang (Kapıkule) in juli/augustus.

### Noord-Amerika

**Canada (CA) 🇨🇦**
- *Winter:* Regels verschillen per provincie. In Québec zijn winterbanden verplicht van 1 dec t/m 15 maart (voor in Québec geregistreerde voertuigen; voor bezoekers sterk aangeraden). In British Columbia zijn winterbanden (M+S of 3PMSF) verplicht op bergwegen en snelwegen buiten de kuststeden van 1 okt t/m 30 april.
- *Zomer:* Bosbranden (mei t/m september) in o.a. British Columbia, Alberta en de Northwest Territories kunnen leiden tot langdurige afsluitingen van de Trans-Canada Highway en rookoverlast.

**Verenigde Staten (US) 🇺🇸**
- *Winter:* Geen federale plicht, maar staten met bergketens (o.a. Californië, Colorado, Utah, Washington, Oregon) hanteren strikte Chain Laws (sneeuwkettingen of AWD met winterbanden verplicht bij sneeuwstormen op bergpassen zoals de I-70 en I-80). Veel bergpassen (zoals de Tioga Pass in Yosemite) zijn van november t/m mei/juni gesloten.
- *Zomer & Najaar — Orkaanseizoen (1 juni – 30 nov):* Langs de Golfkust en Atlantische kust (Florida, Texas, Carolinas) kans op verplichte evacuaties en overstromingen.
- *Zomer & Najaar — Bosbrandseizoen (zomer/najaar):* In het westen (Californië, Oregon, Montana) wegafsluitingen.
- *Zomer & Najaar — Extreme hitte (zomer):* In woestijngebieden (Death Valley, Arizona, Nevada) ernstig risico op oververhitting van de motor/remmen bij campers en caravans.

### Zuid-Amerika

**Brazilië (BR) 🇧🇷**
- *Regenseizoen:* In het Amazonegebied (december t/m mei) en in het zuidoosten rond Rio de Janeiro/São Paulo (december t/m maart) leiden zware stortbuien tot aardverschuivingen (deslizamentos) op bergwegen langs de kust en overstromingen van onverharde routes (zoals de Transpantaneira in de Pantanal).

**Argentinië (AR) 🇦🇷**
- *Winter (juni – augustus):* In Patagonië en de Andes zijn winterbanden en sneeuwkettingen verplicht; hoge grenspassen naar Chili (zoals Paso Cristo Redentor) zijn regelmatig dagenlang gesloten door zware sneeuwstormen (viento blanco).
- *Zomer (december – februari):* Sterke Patagonische winden (gevaarlijk voor hoge campers/caravans op Ruta 40) en hitte in het noorden.

**Chili (CL) 🇨🇱**
- *Winter (mei – september):* In het zuiden (Patagonië, Carretera Austral) en in het Andesgebergte sneeuwval, ijzel en verplichte sneeuwkettingen; veel bergpassen naar Argentinië zijn gesloten.
- *Zomer (december – maart):* Bosbrandgevaar in Centraal- en Zuid-Chili.

**Peru (PE) 🇵🇪**
- *Regenseizoen in de Andes en Amazone (november – maart):* Zeer hoog risico op modderstromen (huaicos), vallend gesteente en weggespoelde wegen in de bergen.
- *Kust (mei – oktober):* Dichte kustmist (garúa) op de Pan-Amerikaanse snelweg rond Lima.

**Colombia (CO) 🇨🇴**
- *Regenseizoenen (april – mei en oktober – november):* Aardverschuivingen (derrumbes) vormen het grootste seizoensrisico op bergwegen in de Andes, waardoor hoofdwegen soms dagenlang gestremd zijn.

**Ecuador (EC) 🇪🇨**
- *Regenseizoen:* In de Andes en Amazone (oktober t/m mei) en aan de kust (januari t/m mei) leiden hevige regenval tot aardverschuivingen en mist op hoge bergpassen.

### Oceanië

**Australië (AU) 🇦🇺**
- *Noorden – Wet Season (november – april):* In Tropical North Queensland, Northern Territory (Kakadu/Darwin) en de Kimberley (WA) veroorzaken moessonregens en cyclonen grootschalige overstromingen; veel wegen en nationale parken zijn maandenlang afgesloten.
- *Zuiden – Zomer (december – februari):* Extreem hoog risico op bosbranden (bushfires) in New South Wales, Victoria, South Australia en Western Australia, met Total Fire Bans en plotselinge wegafsluitingen.
- *Alpengebied (juni – oktober):* Sneeuwkettingen zijn wettelijk verplicht aan boord bij het inrijden van de skigebieden in Victoria en New South Wales (o.a. Kosciuszko National Park).

**Nieuw-Zeeland (NZ) 🇳🇿**
- *Winter (juni – oktober):* Op het Zuidereiland (o.a. Milford Road/SH94, Crown Range, Lindis Pass, Arthur's Pass) en op de Desert Road (SH1, Noordereiland) geldt regelmatig een verplichte sneeuwkettingplicht (Chains must be carried) en kunnen wegen plotseling sluiten door sneeuw en lawinegevaar.
- *Zomer (december – februari):* Piekdrukte op smalle eenbaansbruggen (one-lane bridges) en in nationale parken.

### Afrika

**Zuid-Afrika (ZA) 🇿🇦**
- *Zomerregens (november – maart):* In het noordoosten (o.a. Krugerpark, Mpumalanga, KwaZulu-Natal) kunnen zware onweersbuien onverharde wegen onbegaanbaar maken en laagwaterbruggen laten overstromen.
- *Winter (juni – augustus):* In de Drakensbergen en de Oost-Kaap (o.a. Sani Pass, Swartbergpas) kan sneeuwval leiden tot tijdelijke pasafsluitingen; in de West-Kaap winterregens en harde wind.

**Namibië (NA) 🇳🇦**
- *Regenseizoen (december – maart):* Droge rivierbeddingen (oshanas en rivieren) kunnen na regenval in het binnenland plotseling veranderen in kolkende stromen (flash floods), waardoor doorwaadbare plaatsen onbegaanbaar worden.

**Marokko (MA) 🇲🇦**
- *Winter (november – maart):* In het Hoge en Midden-Atlasgebergte (o.a. Tizi n'Tichka en Tizi n'Test) vallen regelmatig zware sneeuwbuien, waardoor passen zonder vooraankondiging worden afgesloten.
- *Zomer (juni – augustus):* Extreme hitte (45°C+) in het zuiden en de Sahara-regio's; kans op zandstormen (Chergui).

**Egypte (EG) 🇪🇬**
- *Lente (maart – mei):* Het Khamsin-seizoen brengt hete, zware zand- en stofstormen vanuit de woestijn, met zeer slecht zicht en plotselinge wegafsluitingen op woestijnsnelwegen.
- *Zomer:* Extreme hitte maakt reizen door afgelegen woestijngebieden gevaarlijk bij autopech.

**Kenia (KE) 🇰🇪**
- *Regenseizoenen:* De Long Rains (maart – mei) en Short Rains (oktober – december) maken onverharde wegen (black cotton soil) in nationale parken (zoals Masai Mara) extreem modderig en vaak alleen toegankelijk met 4x4 en lier.

**Tanzania (TZ) 🇹🇿**
- *Regenseizoenen:* Tijdens de grote regentijd (maart – mei) overstromen wegen en bruggen regelmatig en zijn veel onverharde routes in het zuiden en westen (zoals Selous/Nyerere en Katavi) afgesloten of onbegaanbaar.

**Botswana (BW) 🇧🇼**
- *Regenseizoen (november – maart):* In de Okavango Delta, Moremi, Chobe en Savuti veranderen zandpaden in diepe modderpoelen en stijgt het waterpeil sterk; reizen met een zware camper of caravan buiten de geasfalteerde hoofdwegen is dan niet mogelijk.

**Malawi (MW) 🇲🇼**
- *Regenseizoen (november – april):* Zware regenval veroorzaakt weggespoelde bruggen, modderstromen op hellingen en onbegaanbare zandwegen buiten de M1-hoofdweg.

### Azië

**Thailand (TH) 🇹🇭**
- *Moessonseizoen:* In het grootste deel van het land van mei t/m oktober, en aan de oostkust van het zuiden (o.a. Koh Samui/Surat Thani) van oktober t/m december. Risico op overstromingen op laaggelegen wegen en aardverschuivingen in het noorden (rond Chiang Mai).
- *Burning Season (februari – april):* In Noord-Thailand zeer dichte smog/rook door landbouwbranden, wat het zicht op bergwegen beperkt.

**Japan (JP) 🇯🇵**
- *Winter (december – maart):* In Hokkaido, Tohoku en langs de kust van de Japanse Zee valt extreem veel sneeuw; winterbanden zijn wettelijk verplicht op besneeuwde en bevroren wegen (in vrijwel alle prefecturen behalve Okinawa).
- *Tyfoonseizoen (juni – oktober):* Zware stormen, stortregens en aardverschuivingen leiden tot Preventieve afsluitingen van snelwegen (Expressways) en kustwegen.

**India (IN) 🇮🇳**
- *Zuidwestmoesson (juni – september):* Grootschalige overstromingen in laaggelegen gebieden en zware aardverschuivingen in de Himalaya (Himachal Pradesh, Uttarakhand, Sikkim) en de West-Ghats.
- *Winter (november – mei):* Hoge bergpassen in Ladakh en Spiti (zoals Manali–Leh Highway en Rohtang Pass) zijn van circa oktober/november t/m mei/juni volledig afgesloten door sneeuw.

**Vietnam (VN) 🇻🇳**
- *Tyfoon- en regenseizoen:* In Centraal-Vietnam (o.a. Huế, Hội An, Đà Nẵng) pieken tyfoons en zware overstromingen van september t/m december; in het noorden (Sapa/Hà Giang) kan in de zomermaanden zware regenval aardverschuivingen veroorzaken.

**Indonesië (ID) 🇮🇩**
- *Regenseizoen (november – maart):* Overstromingen in stedelijke gebieden en aardverschuivingen in bergachtige regio's op Java, Sumatra, Bali en Sulawesi; hogere golfslag kan veerverbindingen tussen eilanden (zoals Java–Bali of Bali–Lombok) tijdelijk stilleggen.

**Maleisië (MY) 🇲🇾**
- *Noordoostmoesson (november – maart):* Zware regenval en overstromingen aan de oostkust van het schiereiland (Kelantan, Terengganu, Pahang) en in Sarawak/Sabah (Borneo).

**Sri Lanka (LK) 🇱🇰**
- *Twee moessons:* De Yala-moesson (mei – augustus) treft het zuidwesten en het centrale bergland; de Maha-moesson (oktober – januari) treft het noordoosten en het bergland. Tijdens beide periodes is er verhoogd risico op aardverschuivingen en vallend gesteente op smalle bergwegen rond Kandy, Nuwara Eliya en Ella.

**Nepal (NP) 🇳🇵**
- *Moessonseizoen (juni – september):* Zeer hoog risico op aardverschuivingen (landslides) en weggespoelde bergwegen (zoals de Prithvi Highway en routes richting Mustang/Annapurna), waardoor verkeer regelmatig uren- tot dagenlang vaststaat.
- *Winter (december – februari):* Sneeuw en ijzel op hoge passen en dichte wintermist (kuire) in de zuidelijke Terai-vlaktes.
