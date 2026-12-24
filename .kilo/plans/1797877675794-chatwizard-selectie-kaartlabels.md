# Plan: reisdashboard-kwaliteit (campings, highlights, mix, eilanden, kaartfilters)

## Doel

Vijf punten in het reisdashboard oplossen zonder bestaande weergaven te breken:

1. Campings/overige overnachtingen horen **aan het einde van de dagplanning** en dicht bij het dag-eindpunt, niet bij het vertrekpunt.
2. Alle highlights uit de dagplanning moeten op de kaart zichtbaar zijn.
3. Bij `mix` van campings + hotels/B&B/vakantiehuizen: evenwichtige verdeling en elk gekozen ander type minimaal één keer.
4. Highlights op eilanden mogen alleen met duidelijke veerbootwaarschuwing en alleen als ze écht de moeite waard zijn; alle highlights moeten bestaand en kwalitatief sterk zijn, niets verzinnen.
5. Kaartlagen individueel en per categorie kunnen verbergen, en per dag filteren via een dropdown; alleen markers/legenda filteren, routelijn blijft volledig.

## Besluiten

- **Mix (3):** overnachtingsdagen ongeveer 50/50 campings vs. andere accommodaties; gekozen andere types (hotel/B&B/vakantiehuis) evenwichtig verdelen en elk gekozen type minimaal 1× laten voorkomen zodra er genoeg overnachtingsdagen zijn. Eén gekozen overnachting per dag.
- **Eilanden (4):** eilandhighlight is toegestaan, maar krijgt een duidelijke waarschuwing “Eilandhighlight – veerboot nodig” en mag alleen als het echt hoogwaardig is en er een echte ferryverbinding bestaat; anders vervangen door een sterk vasteland-highlight. Ferry niet verzinnen.
- **Kaartfilters (5):** filters beïnvloeden uitsluitend markers en legenda; de routelijn blijft altijd de volledige reis tonen. Keuzes per browser bewaren in `localStorage`.

## 1. Overnachtingen aan het einde van de dag en bij het dag-eindpunt

### UI-volgorde
- `app/reisplanner/components/dagdetailmodal.tsx`: verplaats het `acsiCamping`/verblijf-blok (nu regels ~449-544) naar het **einde** van de dagdetail: na ochtend/middag, wandelroutes en de highlights van die dag. Label het blok als laatste dagstop/overnachting.
- Controleer de “Volledige dagplanning”-modal en overige dagweergaven in `reisdashboard.tsx`: overnachting altijd als laatste onderdeel per dag tonen.
- In `interactievekaart.tsx` blijft de routevolgorde per dag: highlights eerst, dan de overnachting als laatste waypoint vóór de volgende dag. Alleen verbergen op de kaart verandert hier niets aan (zie punt 5).

### Prompt en validatie
- `app/api/rex/route.ts`:
  - Voeg aan de dagschema’s `eindpuntLat` en `eindpuntLng` toe en vraag expliciet om de coördinaten van het dag-eindpunt.
  - `acsiCamping`/verblijf moet de **laatste stop van de dag** zijn, in dezelfde plaats/regio als het dag-eindpunt (bij voorkeur binnen 10 km / max 20 min rijden), nooit bij het vertrekpunt tenzij het dag-eindpunt daar ligt.
  - Verbied dat de eerste dag standaard op een camping bij de vertrekplaats eindigt; respecteer `maxRijUrenHeenreis` en de gekozen reisstijl.
  - Zelfde eis voor de aparte `reisvoorzieningen`-campingbatches: `aanbevolenDag` koppelen aan de dag waarvan het eindpunt in de buurt ligt; geen campings rond de vertrekplaats als die dag verder reist.
- In de verrijkingsstap (`lib/rex-media.ts` / clientqueue in `reisdashboard.tsx`):
  - Bepaal dag-eindpuntcoördinaten uit `eindpuntLat/Lng` of via `/api/geo` (D1-cache).
  - Dashboard-suggesties (`kampeerSuggesties`) gebruiken voortaan de dag-eindpuntcoördinaten als anker (niet `acsiCamping` of highlight-coördinaten), filteren op dag + afstand (bijv. ≤ 30 km) en sorteren dichtstbijzijnde eerst. Fallback naar alle suggesties alleen als er niets binnen de straal is.
  - Optioneel/aanbevolen: als een gekozen overnachting > 35-40 km van het dag-eindpunt ligt, één gerichte herstelactie voor die dag uitvoeren (bestaande “Zoek camping voor dag X”-flow) en anders een waarschuwing tonen.

## 2. Alle highlights uit de dagplanning op de kaart

### Oorzaak
- `interactievekaart.tsx` bouwt `highlights` alleen uit `bezienswaardigheden` (`interessanteBezienswaardighedenKaart`). `extraHighlights` in `dagLijst` worden niet meegenomen en de prompt vraagt daar geen `lat`/`lng` voor.
- Daardoor ontbreken dag-highlights op de kaart en in de legenda, en de landfilter kan ze wegfilteren.

### Aanpak
- `app/api/rex/route.ts`: voeg aan elk `extraHighlights`-item verplicht `lat`, `lng`, `plaats`/`regio` toe (en kwaliteit-/eilandvelden, zie punt 4). Zelfde voor `haal_bezienswaardigheden` en handmatig toegevoegde highlights waar mogelijk.
- `interactievekaart.tsx`:
  - Voeg een gezamenlijke `mapHighlights`-lijst samen uit:
    1. `bezienswaardigheden` (globale highlights);
    2. alle `dagLijst[].extraHighlights`, met `dagIdx` en `aanbevolenDag = dagIdx + 1`.
  - Dedupe op genormaliseerde naam; bestaande highlight krijgt ontbrekende coördinaten/dag aangevuld; onbekende dag-highlight wordt als gepland item toegevoegd.
  - Geplande highlights uit de dagplanning altijd door de landfilter laten gaan (niet wegfilteren op bounding box als ze in de dagplanning staan).
  - Ontbrekende coördinaten batchen via `/api/geo` (bestaande D1 `geo_cache`) in plaats van alleen sequentiële Nominatim-calls; prioriteit voor geplande dag-highlights.
  - `planned`-mapping uitbreiden zodat dag-highlights correct aan hun dag worden gekoppeld; legenda toont alle highlights met juiste gepland/ongekoppeld-status.
  - Popup van dag-highlights toont dag, beschrijving, coördinaten en eventuele eilandwaarschuwing.
- `app/reisplanner/components/dagdetailmodal.tsx` / `reisdashboard.tsx`: bij toevoegen/verwijderen van highlights via de kaart of dagmodal dezelfde stabiele keys gebruiken als de kaart, zodat de marker direct verschijnt/verdwijnt.

## 3. Evenwichtige mix campings + hotel/B&B/vakantiehuis

### Oorzaak
- De prompt vraagt om “een `${andereTypeTekst}`” maar dwingt geen verdeling over de gekozen types af. `andereKenmerkVoorbeeld` gebruikt alleen het eerste type, waardoor andere types kunnen wegvallen of verkeerd geclassificeerd worden.

### Aanpak
- `app/api/rex/route.ts`:
  - Bereken vooraf de overnachtingsdagen (`aantalDagen - 1`).
  - Bij `mix`: campingsTarget ≈ helft; andere accommodatiesTarget = rest. Verdeel de andere dagen deterministisch/roulerend over de geselecteerde `andereTypes` zodat elk gekozen type minimaal 1× voorkomt als er genoeg dagen zijn en de aantallen maximaal 1 verschillen.
  - Zet in de prompt een expliciete dagverdeling: welke dagen camping, welke dag welk accommodatietype (`hotel`/`bnb`/`vakantiehuis`).
  - Voeg in het `acsiCamping`-schema een expliciet veld `verblijfType` toe (`camping|camperplaats|hotel|bnb|vakantiehuis`) en laat `kenmerk` het echte type bevatten (niet altijd `andereTypes[0]`).
  - Zelfde verdeling/Dag-verdeling toepassen bij `afwisselend`, `alles` en `geen`.
- `lib/verblijf.ts`: `bepaalVerblijfType` laat eerst een expliciet `verblijfType`/`type`-veld gebruiken en valt pas daarna terug op tekstherkenning.
- Na generatie controleren (client of server): tel per dag het werkelijke type; als een gekozen type ontbreekt of de verhouding te ver afwijkt, één gerichte herstelronde voor de afwijkende dag(en) uitvoeren. Geen stille terugval op één type.
- Dashboard-modal “Hotels & accommodaties” toont de verdeling per type (hotel/B&B/vakantiehuis) en gebruikt dezelfde classificatie.

## 4. Eiland-highlights en kwaliteitseisen voor highlights

### Prompt/schema
- `app/api/rex/route.ts` (zowel `genereer_plan`, `haal_bezienswaardigheden` als herberekeningen):
  - Voeg aan highlight-objecten toe: `island: boolean`, `ferryNodig: boolean`, `ferryNaam`, `ferryMaatschappij`, `ferryVertrekhaven`, `ferryAankomsthaven` (alleen invullen als 100% bestaand en relevant).
  - Strikte kwaliteitseis formuleren: alleen echte, verifieerbare, bijzondere highlights die een omweg waard zijn; geen generieke dorpen/viewpoints, geen dubbele of zwakke opvulling, niets verzinnen. Bij twijfel weglaten in plaats van gokken.
  - Voor eilanden: alleen opnemen als het highlight uitzonderlijk genoeg is voor een veerbootovertocht; vermeld dan de echte ferryverbinding en de waarschuwing. Anders een sterk vasteland-alternatief kiezen.
- Validatie:
  - Coördinaten binnen gekozen landen controleren; highlight zonder geldige coördinaten krijgt geen plannerstatus/wordt niet als gepland getoond.
  - Dubbele highlights op naam/coördinaten dedupliceren.
  - Eilandhighlight zonder ferrygegevens krijgt de waarschuwing “veerboot nodig (niet gepland)” en wordt niet stil als normale autoreis-waypoint gebruikt.

### Kaart/UI
- `interactievekaart.tsx`:
  - Toon bij `ferryNodig`/`island` een aparte badge/warning in marker, popup en legenda.
  - Eiland-highlights niet als rijdende ORS/OSRM-waypoint meesturen (voorkomt onmogelijke route over water/verkeerde route). Toon ze als aparte marker met waarschuwing; als ferry-informatie aanwezig is, ferry als ferry-marker/voorziening tonen.
- `dagdetailmodal.tsx`: waarschuwing bij eiland-highlight (“Eilandhighlight – veerboot nodig; controleer de ferryverbinding”).
- Ferries die hieruit volgen toevoegen aan `reisvoorzieningen` (type `ferry`) met echte naam/havens, zonder verzinnen.

## 5. Kaartlagen verbergen en dagfilter

### Uitbreiding `interactievekaart.tsx`
- Voeg state toe:
  - `laagZichtbaar`: `{ geplandeHighlights, nietGeplandeHighlights, campings, accommodaties }` (standaard alles aan);
  - `verborgenMarkerKeys: Set<string>` voor individueel verbergen;
  - `geselecteerdeKaartDag: number | 'alle'` (default `'alle'`).
- Bewaar layer- en markerkeuzes in `localStorage` (per browser); dagkeuze mag ook bewaard worden of steeds op `alle` starten — kies `alle` bij laden en bewaar alleen toggles/verborgen markers.
- Mastertoggles in de legenda (zowel overlay-legenda als zijlegenda):
  - Geplande highlights
  - Niet-geplande highlights
  - Campings (geplande campings + campingsuggesties/camperplaatsen)
  - Hotels/B&B/vakantiehuizen
  - Knoppen “Alles tonen” en “Alles verbergen”.
- Individueel verbergen:
  - Oog-knop per item in de legenda-lijsten (highlights, campings, accommodaties) en eventueel in de marker-popup.
  - Verborgen item wordt gedimd/getoond met doorgestreept oog; klikken op een verborgen item toont geen marker (of toont toast).
  - Stabiele keys: `hl-${key}`, `stop-${key}`, `rv-${id}`.
- Dag-dropdown:
  - Plaats in de kaartbalk naast Kaart/Satelliet/Legenda én in de legenda-header: opties `Alle dagen`, `Dag 1` … `Dag N`.
  - Bij een gekozen dag toont de kaart alleen markers van die dag: geplande highlights (`plannedDay === gekozen dag`), gekozen overnachting (`dayIdx === gekozen dag`) en campingsuggesties met `aanbevolenDag === gekozen dag + 1`. Niet-geplande highlights zonder dag verbergen; start/bestemming blijven zichtbaar. Master- en individuele toggles blijven daarnaast werken.
  - Filters wijzigen **niet** de routelijn/routeberekening; alleen markers en legenda-weergave. (Conform gekozen antwoord.)
- Rendering:
  - Filter `stopsResolved`, `highlightsResolved`, `zichtbareVoorzieningen` vóór het tekenen van markers op basis van laagzichtbaarheid, verborgen keys en dagselectie.
  - Zorg dat `markerRefs` alleen zichtbare markers bevat; `focusStop/focusMarker` handelt verborgen items netjes af.
  - Hidden toggles mogen geen extra route-API-calls veroorzaken; dependencies van het marker-teken-effect uitbreiden met de filterstate.

## Betrokken bestanden

- `app/api/rex/route.ts` — prompt/schema: dag-eindpuntcoördinaten, overnachting als laatste stop, mix-verdeling, highlightkwaliteit, eiland/ferryvelden.
- `lib/verblijf.ts` — expliciete `verblijfType`-classificatie.
- `lib/rex-media.ts` — geocoding/verrijking indien nodig voor dag-eindpunten/highlights.
- `app/reisplanner/components/dagdetailmodal.tsx` — overnachting naar einde, eilandwaarschuwing.
- `app/reisplanner/components/interactievekaart.tsx` — dag-highlights samenvoegen, geocoding, eilandmarkers, laagfilters, verborgen markers, dagdropdown, localStorage.
- `app/reisplanner/components/reisdashboard.tsx` — suggesties ankeren op dag-eindpunt, accommodatieverdeling tonen, eventuele herstelronde bij afwijkingen.
- `app/reisplanner/components/chatwizard/journey-preview.ts` — controleren dat dag-highlights/overlanding in dezelfde volgorde blijven (geen regressie).

## Validatie

- `npx tsc --noEmit`, `npm run build`, `npx opennextjs-cloudflare build`, daarna `npm run cf:deploy`.
- Functioneel:
  1. Dag 1 en meerdaagse route: overnachting staat onderaan de dagdetail; camping dicht bij dag-eindpunt, niet bij vertrekpunt; campingsuggesties alleen rond actief dag-eindpunt.
  2. Alle highlights uit `dagPlanning.extraHighlights` verschijnen als marker (ook als ze niet in `interessanteBezienswaardighedenKaart` staan); ontbrekende coördinaten worden gegeocoded.
  3. Mix met hotels + B&B + vakantiehuizen: gekozen types komen evenwichtig voor en elk gekozen type minimaal 1× (bij voldoende dagen).
  4. Eilandhighlight toont waarschuwing/ferry-informatie, wordt niet als autoreis-waypoint gebruikt en alleen hoogwaardige, bestaande highlights worden getoond.
  5. Kaart: individueel verbergen, categorie-mastertoggles, “Alles verbergen/tonen” en dag-dropdown werken; route blijft volledig; toggles overleven reload; legenda en popups blijven consistent.
- Playwright/regressie: bestaande reizen zonder nieuwe velden blijven werken (fallback classificatie/geocoding); desktop en mobiel testen.
