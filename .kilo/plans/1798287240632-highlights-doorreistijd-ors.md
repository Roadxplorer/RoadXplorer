# Plan: kaartvoorzieningen, foto's, route-fallback en dashboardfixes (11 punten)

## Context / bevindingen

- `lib/osm-voorzieningen.ts` zet nu per dumpstation/toilet `Bron: OpenStreetMap (...)` in `beschrijving` en gebruikt een OSM-URL als `website`-fallback. Dat is niet verplicht per object.
- Er is nog geen `parkeerplaats`-type in `ReisvoorzieningType`, OSM-query of kaartlegenda.
- Tankstations/supermarkten komen al uit OSM (`amenity=fuel`, `shop=supermarket`) met coördinaten, maar oude/niet-OSM entries en ongeldige/onzekere OSM-coördinaten moeten harder worden gefilterd.
- Route `source` valt bij lange camperreizen terug op `osrm`; ons huidige ORS-budget (`ORS_TOTAL_TIMEOUT_MS = 12s`, max 3 pogingen) forceert fallback. De badge `Autoroute-fallback — voertuigbeperkingen niet toegepast` blijft daardoor zichtbaar. Dit moet eerst gediagnosticeerd en waar mogelijk verholpen worden; niet alleen de badge verbergen.
- Bestemmingsgids toont alleen `highlightsLijst` (kaartlijst), terwijl de kaart ook `dagLijst[].extraHighlights` toont. Voor opgeslagen reizen slaan de foto-effecten (`reisdashboard.tsx` regels ~1032 en ~1143) bovendien over, waardoor highlights geen afbeeldingen krijgen.
- Dagfoto's kunnen herhalen doordat `dagHighlightAssignatie` terugvalt op `metFoto[0]` zodra unieke highlightfoto's op zijn; ook `destinationImage`/`fallbackImage` wordt als gedeelde fallback gebruikt.
- `routeSaved` wordt groen bij bestaande reiscode en niet al<le wijzigingen markeren dirty (o.a. `pasRexWijzigingenToe` en sommige lokale wijzigingen). Er is geen algemene autosave; wel bestaan losse achtergrond-saves voor route/voorzieningen.
- `DailyWeatherForecastCard` krijgt `uitgeschakeld={Boolean(isOpgeslagenReis)}` en toont daardoor de melding “weersverwachting niet live geladen voor een opgeslagen reis”.
- Openbare toiletten krijgen nu een OSM-URL als website; dat moet weg.
- `aandachtspunten` markeert elke dag zonder `extraHighlights`, ook de laatste terugreisdag.

## Beslissingen

- **Opslaan (punt 6):** handmatig opslaan blijft. De knop wordt pas groen na een geslaagde save; elke gebruikerswijziging zet hem terug op “Opslaan”. Geen automatische server-save van algemene dashboardwijzigingen. Wel een RoadXplorer-bevestigingspopup bij in-app navigatie/terugklik; bij het sluiten van een tab/browser alleen de native browserbevestiging (browsers blokkeren custom UI in `beforeunload`).
- **Parkeerplaatsen (punt 2):** alle echte openbare OSM-parkeerplaatsen langs de route, met `camperGeschikt`/`caravanGeschikt`-markering **alleen** op basis van expliciete OSM-tags (`motorhome=yes`, `caravan=yes`, `capacity:motorhome`, `capacity:caravan`, `parking:motorhome`, `parking:caravan`, `hgv=yes` e.d.). Geen aannames op basis van naam of ligging.
- **Bronvermelding (punt 1/9):** per-object `Bron: OpenStreetMap (...)` en OSM-websitefallback verwijderen bij dumpstations/toiletten; openbare toiletten krijgen helemaal geen websiteknop. Eén algemene attributie “© OpenStreetMap contributors” in de kaartlegenda/footer blijft staan (ODbL-verplichting).
- **Weer (punt 8):** live weersverwachting ook laden voor een reis die via reiscode is geopend; alleen de tekst over “opgeslagen reis” verdwijnt.
- **Globale werking (punt 7):** alle fixes in gedeelde helpers/components/services, niet per reiscode.

## Taken

### 1. Bronvermeldingen en toiletlinks opschonen
- `lib/osm-voorzieningen.ts`:
  - Verwijder `Bron: OpenStreetMap (${elementType}/${id})` uit dumpstation- en toiletbeschrijvingen.
  - Verwijder `osmBronUrl` als `website`-fallback voor dumpstations en toiletten; toiletten krijgen nooit een `website`-veld. Dumpstations behouden alleen een echte OSM-`website`-tag als die aanwezig is (of helemaal geen link als gewenst).
  - Verwijder “volgens OpenStreetMap” uit de gratis-camperplaatsbeschrijving (bronvermelding hoort algemeen).
  - Houd `element.id`/`type` intern beschikbaar voor dedupe/debug, maar niet in user-facing tekst.
- `interactievekaart.tsx`: verberg de website-actie voor `type === 'toilet'`; strip bij weergave eventueel nog aanwezige oude regels `Bron: OpenStreetMap (...)` uit `beschrijving` zodat bestaande opgeslagen reizen direct schoon tonen.
- Voeg/controleer één algemene OSM-attributie “© OpenStreetMap contributors” in de kaartlegenda of Leaflet-attributie (niet per marker).
- Verhoog de OSM-voorzieningen-cacheversie (nu `v10` → `v11`) en de localStorage-versiesleutel, zodat bestaande reizen eenmalig opgeschoonde data ophalen.

### 2. Echte parkeerplaatsen + camper/caravan-geschiktheid
- `app/reisplanner/reisvoorzieningen.ts`: voeg `'parkeerplaats'` toe aan `ReisvoorzieningType`; parse aliases (`parking`, `parkeerplaats`, `car_parking`, `parkeerterrein`); voeg optionele velden `camperGeschikt?: boolean`, `caravanGeschikt?: boolean`, `capaciteit?: number`, `maxHoogteM?: number`, `maxLengteM?: number` toe en neem ze mee in `parseReisvoorzieningen`.
- `lib/osm-voorzieningen.ts`:
  - Query `nwr["amenity"="parking"]` binnen dezelfde route-bboxen.
  - Alleen echte openbare parkings: geldige `lat`/`lng` binnen bereik, geldig OSM-id, geen `fixme`-locatieonzekerheid, en `access` niet `private`/`no`/`customers`.
  - Naam/omschrijving alleen uit echte OSM-tags (naam/operator/plaats/`parking=surface|multi-storey|underground`, `capacity`, `fee`, `opening_hours`, `maxheight`, `maxlength`); fallbacknaam “Parkeerplaats” zonder verzonnen adres.
  - `camperGeschikt`/`caravanGeschikt` uitsluitend afleiden uit expliciete OSM-tags; anders `false`. Geen geschiktheid suggereren zonder tag.
  - Selectie: maximaal 1 parkeerplaats per routepunt (net als tankstations/supermarkten), cap ~20-24, dedupe op OSM-id; in `maxima`/`tellers` opnemen; OSM-cacheversie bumpen.
- `app/api/rex/route.ts`: zorg dat `includeParking: true` wordt meegegeven in `haalOsmVoorzieningen` (of standaard aan), en dat parkeerplaatsen in dezelfde respons/persistentie meelopen.
- `interactievekaart.tsx`:
  - Nieuwe state `showParkeerplaatsen` (default aan) + filter in `zichtbareVoorzieningen`.
  - Nieuwe marker (duidelijk `P`-icoon), popup met echte tags en badge “Geschikt voor camper/caravan” alleen als gemarkeerd; exacte coördinaten voor Google Maps-link.
  - Legenda-item “Parkeerplaatsen” met teller (en eventueel sublabel “x camper/caravan geschikt”); in zowel licht als donker thema.
- Bestaande reizen: na cache/versie-bump verschijnen parkeerplaatsen automatisch bij de volgende load/refresh.

### 3. Tankstations en supermarkten aanscherpen (alleen echte OSM-data)
- In `leesOsmElementen`: valideer `lat`/`lng` strikt (-90..90 / -180..180), negeer elementen zonder numerieke coördinaten of met ongeldige `fixme`-locatie; behoud alleen OSM-elementen voor tankstations/supermarkten.
- Filter bij weergave/persistentie eventuele legacy niet-OSM praktische voorzieningen (id niet beginnend met `osm-` voor tankstation/supermarkt/ferry/camperplaats/dumpstation/toilet/parkeerplaats) uit, zodat oude AI-/fallbackdata niet blijft hangen.
- Zorg dat elke marker de exacte OSM-coördinaat gebruikt en test steekproefsgewijs tegen de OSM API; geen verzonnen namen/coördinaten.

### 4. ORS-route fallback onderzoeken en verhelpen
- Diagnose (eerst, zonder timeout te verhogen):
  - Reproduceer `/api/route` voor token `41462869` met productie-logs/tail; log per ORS-segment: aantal punten, afstand, status, response-body, duur.
  - Test varianten: HGV met huidige waypoints vs alleen dag-overNachtingen/eindbestemmingen (highlights niet als verplichte waypoints), en kleinere segmenten; meet of ORS binnen een acceptabele tijd (<~20s totaal) `source: "ors"` en `voertuigSpecifiek: true` levert.
  - Controleer of het probleem door `ORS_TOTAL_TIMEOUT_MS=12s`/3 pogingen, door HGV-profielkosten of door provider-limieten komt.
- Fix op basis van diagnose:
  - Verminder onnodige ORS-waypoints (gebruik overnachtingen/dag-eindpunten/bestemming; highlights blijven markers en liggen via corridor-filter al op de route).
  - Verhoog/segmenteer ORS-timeout verantwoord (bijv. totaal 15-20s, client/map-timeout daarop afstemmen) en cache succesvolle segmenten/route; behoud snelle OSRM-fallback als vangnet.
  - Laat de badge alleen “Autoroute-fallback” tonen als ORS echt faalt; bij ORS-succes “Route via ORS met voertuigprofiel”. Neem de reden (kort) mee in console/tooltip voor diagnose.
- Acceptatie: voor token `41462869` en een korte testroute is `source === 'ors'`/`voertuigSpecifiek === true` als ORS bereikbaar is; fallback blijft snel (<~25s) en verschijnt niet onnodig.

### 5 & 10. Bestemmingsgids-afbeeldingen en unieke dagfoto's
- `reisdashboard.tsx`:
  - Laat `usual suspect` foto-effecten ook voor `isOpgeslagenReis` ontbrekende highlightfoto's aanvullen (alleen place-image/D1-cache, geen plan-API), of vul ze server-side bij het opslaan/aanmaken van de reis; gidskaart gebruikt `normaliseerFotoUrl(highlightFotoOverrides[naamKey] || hl.foto)` met nette fallback.
  - Zorg dat de gids alle highlights uit zowel `interessanteBezienswaardighedenKaart` als `dagLijst[].extraHighlights` meeneemt (bestaande merge behouden), met categorie/afbeeldingen genormaliseerd.
  - Vervang de repetitieve `metFoto[0]`-fallback in `dagHighlightAssignatie` door een unieke toewijzing: eigen highlightfoto van de dag → unieke highlightfoto’s met `used`-set → `kiesUniekePremiumFoto`/`premiumUniekeReeks` per dag; nooit dezelfde URL voor meerdere dagen. Zelfde voor `onError`-fallback (gebruik per dag een unieke fallback, niet steeds `destinationImage`).
  - Zorg dat de dagplanning-kaarten en `DagDetailModal` dezelfde unieke dagfoto krijgen.
- Validatie: token `41462869` gids heeft afbeeldingen bij highlights; de dagen hebben geen herhaalde identieke afbeeldings-URL’s.

### 6. Opslaan-knopstatus + waarschuwing bij verlaten
- `reisdashboard.tsx`:
  - Maak één betrouwbare dirty-state: initialiseer `routeSaved` alleen waar bij het laden van een echt opgeslagen reis; elke mutatie (inclusief `pasRexWijzigingenToe`, ongedaan maken, dag/highlight/camping/notitie/checklist/reisbudget/kaartRoute wijzigingen) roept `markeerRouteOnopgeslagen()` aan.
  - Verwijder/beperk de huidige `useEffect` die `routeSaved` weer op true zet zodra `reisCode` bestaat; alleen na daadwerkelijke save (`handleSaveRoute`/succesvolle achtergrond-save) `markeerRouteOpgeslagen()`.
  - Knop toont “Opslaan” (niet groen) bij dirty state; “Opgeslagen” groen uitsluitend na geslaagde save. Houd handmatig opslaan; geen algemene autosave.
  - Voeg een RoadXplorer-modal toe voor in-app navigatie/terug (history/popstate + link/terug-knop-interceptie) met “Nog niet opgeslagen — wil je opslaan/verlaten?”; voor tab/browser-sluiten de native `beforeunload`-waarschuwing behouden (custom popup is daar technisch niet toegestaan).
- Test: wijziging → knop wordt “Opslaan” → save → groen; browser sluiten/terug toont waarschuwing zolang dirty.

### 7. Legenda-knop “Alle voorzieningen tonen/verbergen”
- `interactievekaart.tsx`: voeg één toggle/knop toe in de legenda (licht + donker) die alle praktische lagen tegelijk aan/uit zet: tankstations, supermarkten, ferries, gratis camperplaatsen, dumpstations, openbare toiletten en parkeerplaatsen. Laat highlights/campings/accommodaties ongemoeid.
- Label dynamisch: “Alle voorzieningen verbergen” / “Alle voorzieningen tonen”; count/disabled-state netjes; bestaande individuele toggles blijven werken en reflecteren de nieuwe stand.

### 8. Weersverwachting bij via reiscode geopende reis
- `reisdashboard.tsx` regel ~3747: verwijder `uitgeschakeld={Boolean(isOpgeslagenReis)}` (of geef altijd `false`) zodat `DailyWeatherForecastCard` live weer ophaalt voor reizen die via `?c=`/`?t=` zijn geopend.
- `weatherwidget.tsx`: verwijder/behoud alleen de disabled-tekst voor niet-beschikbare contexten, niet voor opgeslagen reizen; foutfallback tonen als live weer echt niet geladen kan worden.
- Houd de 15-daagse weerkaart intact en test dat de melding “weersverwachting niet live geladen voor een opgeslagen reis” verdwijnt bij token `41462869`.

### 9. Openbaar toilet zonder websiteknop
- `lib/osm-voorzieningen.ts`: geen `website` (ook geen OSM-fallback) voor `type === 'toilet'`; bij dumpstation geen OSM-fallback, alleen echte OSM-website als aanwezig.
- `interactievekaart.tsx`: popup-actie “Website” niet renderen voor `type === 'toilet'`; test dat toilet-popups alleen beschrijving/coördinaten/Google Maps-link tonen.

### 11. Aandachtspunt “geen highlights” niet op laatste/terugreisdag
- `reisdashboard.tsx` `aandachtspunten` (~regel 1450): negeer dagen zonder highlights wanneer het de laatste dag is of `etappeType` `terugreis`/`doorreis` betreft (in ieder geval laatste dag); alleen echte bestemmingsdagen mogen dit aandachtspunt geven.
- Test met token `41462869`: dag 24 zonder highlight veroorzaakt geen aandachtspunt.

## Validatie / rollout

- `npx tsc --noEmit` en ESLint op gewijzigde bestanden.
- Test tegen productie/API:
  - token `41462869`: parkeerplaatsen/tankstations/supermarkten/ferries/camperplaatsen/dumpstations/toiletten zichtbaar; geen “Bron:” in dump/toilet; toilet zonder websiteknop; alle legenda-toggles en “Alle voorzieningen verbergen” werken.
  - bestemmingsgids toont alle highlights (kaart + dag-highlights) met afbeeldingen; dagfoto’s uniek; dag 24 geen wandelroute/aandachtspunt; weerbericht laadt live zonder “opgeslagen reis”-melding.
  - opslaan-knop: dirty → “Opslaan”, save → “Opgeslagen”, beforeunload/terug-popup werkt.
  - `/api/route` voor token `41462869` en korte test: ORS-bron indien beschikbaar, anders snelle fallback en badge alleen bij echte fallback.
- Cache-/datasetversies bumpen voor OSM-voorzieningen zodat bestaande opgeslagen reizen eenmalig de nieuwe parkeerplaatsen/opgeschoonde bronnen ophalen; daarna `npm run cf:deploy`.
