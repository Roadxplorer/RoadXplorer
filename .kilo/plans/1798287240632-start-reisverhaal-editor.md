# Meerdere navigatie-apps met apparaatstandaard

## Doel

Gebruikers vanuit het reisdashboard en de kaart laten kiezen tussen meerdere navigatie-apps, met een vaste standaard per apparaat. Camper/caravan-afmetingen moeten duidelijk worden gerespecteerd: dimension-aware navigatie loopt via de bestaande ORS-route + GPX-export; consumenten-apps krijgen een duidelijke waarschuwing.

## Besluiten (met gebruiker afgestemd)

- **Aanbod:** Google Maps, Apple Maps, Waze en **GPX-route voor camperapps** (TomTom GO Camper, Sygic Truck & Caravan, CoPilot e.d.). Geen directe deep links voor TomTom/Sygic/CoPilot: die zijn niet betrouwbaar/officieel ondersteund met afmetingen.
- **Standaard per apparaat/browser:** opgeslagen in `localStorage` (geen account-/reissync). Op elk apparaat kan een andere standaard gelden.
- **UX:** eerste keer op **Navigeer** verschijnt het keuzemenu. Zodra een standaard is ingesteld, opent **Navigeer** direct de standaardapp; een aparte pijl/knop ernaast opent altijd het keuzemenu. De standaard kan ook via een aparte knop **Navigatie-instellingen** worden gewijzigd of gewist (“Altijd vragen”).
- **Afmetingen:** Google Maps, Apple Maps en Waze krijgen een voertuigwaarschuwing bij camper/caravan (hoogte/breedte/lengte/gewicht). De GPX-optie gebruikt de bestaande ORS-route met voertuigprofiel en is de aanbevolen keuze voor voertuigbeperkingen.
- **Waze:** ondersteunt geen meerdaagse route; Waze opent de **eerstvolgende stop** (of het enkele doel als het om een losse stop gaat).
- **GPX:** alleen beschikbaar voor de volledige route (niet voor een losse highlight/camping); bestaande GPX-knop blijft werken en gebruikt dezelfde generator.

## Aanpak / taken

### 1. Centrale navigatie-module (`lib/navigatie-apps.ts`)

1. Definieer:
   - `type NavigatieAppId = 'google' | 'apple' | 'waze' | 'gpx'`;
   - `type NavigatieDoel = { origin?: { lat?: number; lng?: number; query: string }; destination: { lat?: number; lng?: number; query: string }; waypoints?: Array<{ lat?: number; lng?: number; query: string }>; volledigeRoute: boolean }`.
   - app-metadata: label, uitleg, `ondersteuntAfmetingen` (alleen GPX), badge “Geen afmetingen” / “Met voertuigafmetingen”.
2. URL-builders:
   - **Google Maps:** bestaande `https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=driving&waypoints=...`; max. 9 waypoints; coördinaten preferred, anders ge-encodeerde query.
   - **Apple Maps:** `https://maps.apple.com/?dirflg=d&saddr=...&daddr=...`; waypoints als `+to:`-segmenten (cap op 8/9; test op iOS/macOS; fallback naar enkel destination als waypoint-URL niet werkt).
   - **Waze:** `https://www.waze.com/ul?ll=${lat}%2C${lng}&navigate=yes&zoom=17`; zonder coördinaten `?q=...&navigate=yes`. Kies eerste waypoint als volgende stop, anders destination.
   - **GPX:** geen URL; bestaande GPX-generator hergebruiken (zie hieronder).
3. Voorkeur-opslag:
   - `localStorage`-sleutel bijv. `roadxplorer_navigatie_app` met waarde `google | apple | waze` of leeg = altijd vragen.
   - Veilige read/write-helpers + hook/utility; geen server- of profielsync; luisteroptioneel naar `storage`-events voor andere tabs.
4. Helper `heeftVoertuigBeperkingen(profiel)`: bepaalt op basis van `voertuigType`/`camperType`/`caravanType` en `hoogteMeter`, `lengteMeter`, `breedteMeter`, `gewichtKg` of een afmetingenwaarschuwing nodig is.

### 2. Herbruikbare keuzemodal + instellingen

1. Nieuwe component bijv. `app/reisplanner/components/navigatie-keuzemodal.tsx` (of vergelijkbaar):
   - Toont context: `Naar [doel]` of `Volledige route: [start] → [eind]`.
   - Bij camper/caravan een compacte samenvatting van de voertuigafmetingen en waarschuwing dat alleen de GPX-optie de voertuigbeperkingen meeneemt.
   - Opties als duidelijke kaarten/knoppen:
     - Google Maps — “Volledige route” / “Enkele stop”, badge “Geen afmetingen”;
     - Apple Maps — idem;
     - Waze — “Volgende stop” (bij volledige route) of “Dit adres”, badge “Geen afmetingen”;
     - GPX-route — alleen bij `volledigeRoute`: “Download GPX voor TomTom GO Camper / Sygic / CoPilot” met korte importuitleg en badge “Met voertuigafmetingen”.
   - Checkbox **“Onthoud als standaard op dit apparaat”**: standaard aan als er nog geen standaard is, standaard uit als er al een standaard is (of duidelijke “Standaard wijzigen”-variant). Gekozen app wordt bij aanvinken opgeslagen.
   - Sluitknop, Escape/backdrop, focus/voldoende touch targets (min. 44 px op aanraakschermen).
2. Instellingenmodal `navigatie-instellingen` (kan dezelfde component zijn in “instellingenmodus”):
   - Radio-opties: Google Maps, Apple Maps, Waze, **Altijd vragen (geen standaard)**.
   - Toont huidige standaard en slaat direct lokaal op.
   - Toegankelijk via een knop **Navigatie-instellingen** bij de kaartnavigatie en via het dashboard-actiemenu.
3. Bestaande waarschuwing `googleWarningOpen` in `interactievekaart.tsx` vervangen/uitbreiden:
   - Niet langer alleen “Toch openen in Google Maps”, maar algemene voertuigwaarschuwing met:
     - primaire knop **GPX downloaden (met afmetingen)**;
     - **Toch [gekozen app] openen**;
     - **Andere app kiezen** (opent keuzemodal).
   - Bij alleen auto-profiel/geen relevant risico geen waarschuwing.

### 3. Integratie in dashboard, kaart en popups

1. **Kaartnavigatie (`interactievekaart.tsx`):**
   - Splits de huidige knop “Open in Google Maps” in:
     - hoofdknop **Navigeer** (of `Navigeer met [standaard]`): gebruikt standaard direct; zonder standaard opent keuzemodal;
     - chevron-knop ernaast: opent altijd keuzemodal;
     - kleine instellingenknop/tandwiel of menu-item voor **Navigatie-instellingen**.
   - Bestaande routecontext (`openGoogleMapsUrl` met start, stops, waypoints, bestemming) verplaatsen naar de centrale navigatie-helper; stop-/camping-/verblijfkeuzes uit `stopsResolved` behouden.
   - Leaflet-popup “Navigeer ↗” / “Open in Maps ↗”: koppel click-afhandeling aan dezelfde navigatie-opener/keuzemodal in plaats van hardcoded Google Maps. (Via event listener/delegation of React-callback; geen inline `onclick`-CSP-problemen introduceren.)
2. **Losse doelen:**
   - Dashboard-highlight “Bekijk in Google Maps” (`reisdashboard.tsx`) omzetten naar dezelfde navigatie-opener met het highlight als doel (zonder GPX-optie / met duidelijke enkele-stop-context).
   - `lib/campinglinks.ts` en `lib/verblijflinks.ts`: hardcoded Google `mapsUrl` vervangen door neutrale doelobjecten of de centrale URL-builder; alle bestaande plekken die `mapsUrl` gebruikten laten aansluiten op de gekozen/default app.
   - `dagdetailmodal.tsx` (`startNavigatie`): ook via de centrale opener laten lopen als deze modal nog actief is.
3. **GPX-generator:**
   - Bestaande `handleExportGpx` in `reisdashboard.tsx` opsplitsen in herbruikbare functie (bijv. `downloadRouteGpx(profiel, dagLijst, highlights)`) die exact de bestaande ORS-route met voertuigprofiel gebruikt.
   - Aanroepen vanuit keuzemodal en bestaande GPX-knop; na download duidelijke toast met importinstructie voor camperapps.
   - Foutafhandeling behouden (“Geen coördinaten...” / netwerkfout).
4. **Default-waarschuwing bij directe navigatie:**
   - Als standaard Google/Apple/Waze is en het voertuig camper/caravan (of route is voertuigspecifiek), toont de directe route eerst de voertuigwaarschuwing; geen stille doorgang.
   - Voor losse stops: waarschuwing op basis van voertuigtype/afmetingen, niet alleen routebron.

## Betrokken bestanden

- Nieuw: `lib/navigatie-apps.ts` (URL-builders, localStorage, voertuigcheck)
- Nieuw: `app/reisplanner/components/navigatie-keuzemodal.tsx` (keuze + instellingen)
- `app/reisplanner/components/interactievekaart.tsx` (hoofdknop, chevron, popup-navigatie, waarschuwing, GPX-optie)
- `app/reisplanner/components/reisdashboard.tsx` (instellingenknop/actiemenu, highlight-navigatie, GPX-helper)
- `app/reisplanner/components/dagdetailmodal.tsx` (navigatie via centrale opener)
- `lib/campinglinks.ts`, `lib/verblijflinks.ts` (Google `mapsUrl` vervangen/neutraliseren)

## Randgevallen en risico's

- **Geen coördinaten:** URL-builder valt terug op ge-encodeerde naam/plaats; Waze gebruikt `q=`; als noch coördinaten noch naam bestaat: nette foutmelding.
- **Te veel waypoints:** Google/Apple caps respecteren; resterende stops niet stil verbergen zonder melding (bijv. “Route bevat meer stops dan de app aankan; Waze opent de volgende stop”).
- **Pop-upblockers:** externe navigatie openen via een directe gebruikersklik (`window.open`/anchor), niet vanuit een async callback zonder user gesture; indien `window.open` geblokkeerd wordt, duidelijke melding/fallback link.
- **Apple Maps waypoint-formaat:** testen op iOS/macOS; als `+to:` niet betrouwbaar werkt, voor Apple alleen saddr/daddr of eerste bestemming aanbieden en dat expliciet labelen.
- **GPX:** alleen volledige route; bevat de bestaande ORS-route met voertuigprofiel; import in externe app kan voertuigprofiel/beperkingen verliezen bij herberekenen — waarschuwing behouden.
- **localStorage geblokkeerd/privémodus:** keuze werkt in-memory voor de sessie; geen crash, eventueel kleine melding.
- **Gedeelde reis:** standaard is apparaatgebonden en wordt niet in plan_data opgeslagen; medereizigers houden hun eigen standaard.
- **Touch targets/CSP:** nieuwe knoppen/kaarten minimaal 44 px op aanraakschermen; geen inline event handlers toevoegen die met de bestaande CSP kunnen conflicteren; externe navigatie via anchor/`window.open` naar toegestane https-domeinen.

## Validatie

1. `npx tsc --noEmit`, gerichte ESLint, productie-build.
2. Unittests/Node-checks voor URL-builders:
   - Google volledige route met origin/destination/waypoints en escaping;
   - Apple met `saddr`/`daddr`/`+to:`;
   - Waze gebruikt eerstvolgende stop of enkel doel;
   - zonder coördinaten query-fallback;
   - waypoint-cap en foutpad.
3. Playwright/handmatig:
   - Geen standaard: klik **Navigeer** opent keuzemodal; keuze + “Onthoud als standaard” slaat `localStorage` op.
   - Volgende klik opent direct de standaardapp (window.open geïntercept); chevron opent altijd keuzemodal.
   - Instellingenmodal kan standaard wijzigen en op “Altijd vragen” zetten; andere browser/incognito heeft geen standaard.
   - Camper/caravan: waarschuwing toont afmetingen; GPX-knop downloadt GPX met ORS-route (`trkpt`/`wpt`) en bestaande GPX-knop blijft werken.
   - Auto-profiel: geen onnodige afmetingenwaarschuwing.
   - Losse highlight/camping/hotel opent gekozen app of keuzemodal met het juiste doel; Waze gebruikt enkele bestemming.
   - Mobiele weergave: knoppen/kaarten voldoen aan touch-targets; geen CSP-overtredingen.
