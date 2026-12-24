# Verhuurdeel en ongebruikte code volledig opschonen

## Besluit

Het complete voertuigverhuur-/verhuurdersdeel van RoadXplorer wordt verwijderd, inclusief de bijbehorende reserveringen, boekingen, berichten, publieke voertuigenpagina's en verhuurderportaal. Databasegegevens in Supabase blijven bestaan (geen SQL-migraties of dataverwijdering).

Daarnaast worden aantoonbaar ongebruikte bestanden verwijderd.

## 1. Publieke voertuigenpagina's en bijbehorende code verwijderen

Verwijder volledige mappen/bestanden:

- `app/voertuigen/page.tsx`
- `app/voertuigen/[id]/page.tsx`
- `app/voertuigen/[id]/components/` (o.a. `bookingwidget.tsx`, `vehiclespecs.tsx`, `popularroutes.tsx`, `similarvehicles.tsx`, `kaartveilig.tsx`, `navbar.tsx`)
- `app/voertuigen/components/voertuigfilters.tsx`
- `app/components/home-search.tsx` (nergens geïmporteerd; linkte alleen naar `/voertuigen`)
- `app/reisplanner/components/reisgenerator.tsx` (nergens geïmporteerd)
- `app/reisplanner/components/_image_map_block.txt` (los codefragment)
- `app/voertuigen/[id]/components/navbar.tsx` (ongebruikte aparte navbar)

Behoud `app/mijn-account/InteractiveMap.tsx`: deze wordt nog gebruikt door `app/mijn-account/reiziger/mijn-route/page.tsx`.

## 2. Verhuurderportaal verwijderen

Verwijder de volledige map:

- `app/mijn-account/verhuurder/` (alle pagina's, layouts, modals en componenten: dashboard, mijn-voertuigen, beschikbaarheid, boekingen, mijn-verhuur, financien, reviews, statistieken, berichten, verhuurder-profiel, help-support en `componenten/`).

Verwijder verhuurder-specifieke libs:

- `lib/verhuurder.ts`
- `lib/reserveringen.ts` (nadat alle resterende imports zijn verwijderd)

## 3. Reizigerskant van verhuur/reserveringen verwijderen

Verwijder:

- `app/mijn-account/reiziger/mijn-voertuig/` (gehuurd voertuig + reserveringsstatus)
- `app/mijn-account/reiziger/mijn-boekingen/`
- `app/mijn-account/reiziger/berichten/` (alleen `ReserveringBerichten role="reiziger"`)
- `app/mijn-account/components/reservering-berichten.tsx`
- `app/reisplanner/components/voertuig-reservering.tsx`

Behoud de overige reizigerspagina's (`mijn-reis`, `mijn-route`, `mijn-campings`, `mijn-uitrusting`, `mijn-reisverhaal`, `favorieten`, `help-support`).

## 4. `reisdashboard.tsx` ontkoppelen van reserveringen en `/voertuigen`

In `app/reisplanner/components/reisdashboard.tsx`:

- Verwijder imports van `VoertuigReservering`, `haalReserveringenVoorReiziger` en `type Reservering`.
- Verwijder reserveringsstate en afgeleiden: `showReserveringModal`, `huidigeReservering`, `reserveringStatus`, `reserveringKnopLabel`, `verhuurderNaamReservering`, `standaardReserveringsBericht`, `heeftListingVoertuig`, `naarAnderVoertuig`, `openReservering`.
- Verwijder de `<VoertuigReservering ... />`-modal.
- Verwijder de voertuigkaart-acties “Ander voertuig kiezen” (navigeert naar `/voertuigen`) en “Reserveren”; de bestaande “voertuig een naam geven”-popup en eventuele “uit reis halen”-actie blijven werken.
- Laat de weergave van oude opgeslagen reizen met `profiel.gekozenHuurVoertuig` niet crashen: de bestaande fallback voor voertuignaam/foto (`voertuigNaam`, `kiesVoertuigFoto`) blijft read-only werken, zonder boekingsknoppen.
- Verwijder ongebruikte iconen/imports die alleen voor deze acties bestonden.

## 5. Navigatie, redirects en accountmenu aanpassen

- `app/components/Header.tsx`:
  - verwijder `SHOW_VOERTUIGEN_UITRUSTING` en alle conditionele `/voertuigen`-links (desktop nav, mobiel menu, bottomnav);
  - verwijder `isVoertuigen` als die nergens anders voor nodig is;
  - zet de bottomnav terug op vaste `grid-cols-3`.
- `app/mijn-account/components/account-sidebar.tsx`:
  - maak het menu reiziger-only (geen `verhuurder`-rol, geen rolwissel-blok, geen verhuurder-navitems);
  - verwijder links naar `mijn-voertuig`, `mijn-boekingen` en `berichten`;
  - behoud `mijn-reis`, `ReX Wizard`, `mijn-route`, `mijn-campings`, `mijn-uitrusting`, `mijn-reisverhaal`, `favorieten`;
  - verwijder ongebruikte iconen/imports.
- `app/mijn-account/reiziger/layout.tsx`: roep `AccountSidebar` aan zonder verhuurder-rol (of prop optioneel maken).
- `app/mijn-account/page.tsx`: redirect naar `/mijn-account/reiziger/mijn-reis` in plaats van verhuurder/mijn-voertuigen.
- `app/login/page.tsx`:
  - verwijder de verhuurder/“beide”-rolkeuzes en de redirect naar het niet-bestaande `/verhuurder-dashboard`;
  - behoud de normale reiziger-login, wachtwoord vergeten en wachtwoord-update; login voor reiziger blijft naar `/`.
- `app/reisplanner/page.tsx`: controleer/verwijder eventuele resterende verwijzingen naar `/voertuigen` of verhuurdersrollen (voor zover aanwezig).

## 6. Search index en overige verwijzingen

- `scripts/generate-search-index.ts`: verwijder de `/voertuigen`-items/entries.
- `public/search-index.json`: verwijder de `/voertuigen`-vermeldingen (bij voorkeur script opnieuw genereren als dat lokaal kan).
- Controleer met zoekacties dat `voertuigen`, `verhuurder`, `reservering-berichten`, `lib/reserveringen`, `lib/verhuurder` en `home-search` geen actieve code-referenties meer hebben (uitgezonderd historische data/commentaar en bestaande Supabase-velden).

## 7. Bewust behouden

- `app/api/stripe-checkout/route.ts` en `app/api/stripe-webhook/route.ts`: deze worden nog gebruikt door de reisplanner/reis-flow (o.a. delen/premium) en horen niet bij de voertuigverhuur.
- `app/mijn-account/InteractiveMap.tsx` en `app/mijn-account/reiziger/mijn-route/page.tsx`.
- Bestaande Supabase-tabellen en opgeslagen reserverings-/voertuigdata: niet verwijderen; alleen de UI-toegang verdwijnt.
- Bestaande velden als `gekozenHuurVoertuig` in oude reisprofielen: read-only fallback behouden zodat oude reizen niet stukgaan.
- `mijn-account/reiziger/mijn-uitrusting` en overige actieve reizigerspagina's.

## Validatie

- `npx tsc --noEmit`
- `npm run build`
- Handmatige controles:
  - `/voertuigen` en `/voertuigen/<id>` geven 404 / bestaan niet meer;
  - `/mijn-account/verhuurder/...` bestaat niet meer;
  - `/mijn-account` komt uit op de reizigerspagina;
  - `/login` werkt zonder verhuurder-rol en zonder redirect naar `/verhuurder-dashboard`;
  - header en mobiel menu bevatten geen “Voertuigen”-links;
  - reizigersmenu bevat alleen de overgebleven reizigersitems;
  - `/reisplanner` en `/mijn-account/reiziger/mijn-reis` werken; bestaande reis met oud `gekozenHuurVoertuig` toont geen crash of dode boekingsknoppen;
  - `/mijn-account/reiziger/mijn-route` en de kaart werken nog met `InteractiveMap`;
  - `public/search-index.json` bevat geen `/voertuigen`-resultaat meer.
