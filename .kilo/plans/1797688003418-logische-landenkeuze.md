# Logische landenkeuze, premium volgordebadges en meerlanden-route in het live reisverslag

## Status: geïmplementeerd

## 1. Alleen logische landencombinaties
- **Geen reisstijl-beperking:** zowel bij "Zelf rijden naar de bestemming" als bij "Vliegen & rijden ter plaatse" blijven alle 46 landen uit `WORLD_DESTINATIONS` kiesbaar. Alleen de combinatie van landen wordt gevalideerd.
- **Reisgebieden (`lib/landgrenzen.ts`):** elk land hoort bij een reisgebied. Alle gekozen landen moeten in hetzelfde reisgebied vallen; transitleden door andere landen en veerbootverbindingen (Ierland, IJsland, Marokko) vallen binnen Europa. Intercontinentaal (bijv. Zwitserland + Verenigde Staten) is geblokkeerd.
- **Mapping:** Europa & Marokko (21), Noord-Amerika (Canada, VS), Zuid-Amerika (6), Zuidelijk Afrika (3), Oost-Afrika (3), Egypte, Zuidoost-Azië (4), India & Nepal, Sri Lanka, Japan, Australië, Nieuw-Zeeland.
- **Helpers:** `landReisgebied`, `controleerLandenCombinatie`, `kanLandToevoegen`.
- **UI (`chatwizard.tsx`):**
  - Landkaarten buiten het actieve reisgebied zijn disabled, gedimd en voorzien van een "Ander gebied"-label; `toggleLand` blokkeert toevoegen met een toast.
  - Info-ribbon "Reisgebied: …"; blokkerende panelen bij incompatibele (geladen/gedeelde) selecties in datumsstap, bestemmingsstap, eindstap en reviewmodal; bevestig- en genereerknoppen zijn dan disabled.
  - Auto-gedetecteerd land (fly & drive) botst niet stil met een bestaande keuze: blokkerende melding tot de reiziger conflicterende landen verwijdert of locaties aanpast.
  - Guards in `handleBevestigDatums`, `handleBevestigBestemming`, `handleStartGeneratie` én in de functionele state-updater van `toggleLand` (dubbele beveiliging tegen snelle/stale clicks).
  - Vangnet-effect saneert elke incompatibele lijst (geladen, gedeeld of anderszins) automatisch naar het eerste reisgebied en toont een toast; `bestemming` wordt mee bijgewerkt als die uit de landenlijst bestond.
- **Server (`app/api/rex/route.ts`):** `genereer_plan` valideert de landencombinatie en geeft HTTP 400 met `fout` vóór de Gemini-call.
- `FERRY_LANDEN` uitgebreid met Marokko.

## 2. Premium 1-2-3 medailles
- Gekozen landkaarten tonen een gouden medaillon met donkere kern en cijfer (`.rex-medaille`, top-right); gekozen-landchips gebruiken de compacte variant `.rex-medaille--sm`.
- Styling in `app/globals.css`: conic-gradient gouden ring met dubbele rand, donkere radiale kern, gouden cijfer in heading-font, schijnlaag, glow en `rexMedalIn`-animatie.
- Geselecteerde landkaart heeft nu een gouden accentrand i.p.v. de groene/teal rand.
- Ook de genummerde route- en landmarkers op de kaart in het live reisverslag/de bestemmingsstap gebruiken nu de gouden medaillon-stijl (`medallionMarker` in `live-kaart.tsx`).

## 3. Geanimeerde meerlanden-route in het live reisverslag
- `lib/landgrenzen.ts` exporteert `LAND_CENTRA` (representatieve coördinaten per landcode); `live-reis-overzicht.tsx` hergebruikt deze.
- `chatwizard.tsx` bouwt in `journeyData`, zolang er nog geen dagplanning is en er 2+ landen gekozen zijn, een routepreview door de landankers in routevolgorde (`multiCountryPreview: true`).
- `rex-live-journey.tsx`: toont alle landen in de routelintrij, geeft `toonAlleLabels` door aan de kaart en houdt de bewegende camper zichtbaar.
- `live-kaart.tsx`:
  - Meerlandenpreview gebruikt een vloeiende, niet-golvende routegeometrie (de decoratieve 10-golven only voor enkelvoudige endpointpreview).
  - Extra animerende stippellijn over de route (`.lo-polyline-flow`) naast de bestaande tekenanimatie en camperanimatie.
  - Permanente landlabels voor alle stops in de meerlandenpreview.

## Validatie
- `npx tsc --noEmit` schoon.
- Playwright: VS-kaart disabled na Frankrijk + Zwitserland, "Ander gebied"-label, 4 medailles (2 chips + 2 kaarten), VS kiesbaar na leegmaken, checkbox/bevestigflow intact, live reisverslag met 2 landen toont route, labels (Frankrijk, Zwitserland, Amsterdam), flow-polylijn en camper; 0 page-errors.
- Bestaande `wizard-features-test.js` slaagt.
- API-guard getest: 400 met duidelijke `fout` voor Zwitserland + Verenigde Staten.
