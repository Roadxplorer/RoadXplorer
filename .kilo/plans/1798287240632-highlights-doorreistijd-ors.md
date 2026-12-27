# Plan: absolute highlights, categorie-filters, doorreistijd en ORS-fallback

## Scope en beslissingen

- Punt 2 ("maar één route naar de bestemming(en)") is volgens de gebruiker **buiten scope** en wordt niet aangepast.
- Punt 1: nu **alleen strenge Gemini-promptselectie + server-side validatie**; geen Google Places of andere betaalde rating-API. Later bij livegang kan een betaald Gemini-model/extra bron worden gekoppeld. Daarom nooit reviewaantallen of sterren door Gemini laten verzinnen; `kwaliteitsscore` is een intern selectiecriterium, geen extern reviewcijfer.
- Alle highlightcategorieën worden canoniek: `Natuur`, `Waterval`, `Uitzicht`, `Wandeling`, `Cultuur`. `Fjord` verdwijnt als filter/categorie en valt onder `Natuur`, `Uitzicht` of `Wandeling`, afhankelijk van de activiteit.
- Bestaande opgeslagen reizen moeten de nieuwe categoriefiltering en ferry-/routecorrecties ook krijgen waar mogelijk zonder data te verzinnen.

## Task 1 — Canonieke highlightcategorieën en werkende filters (punt 3)

1. Maak `app/reisplanner/highlight-categorie.ts`:
   - `HIGHLIGHT_CATEGORIEEN = ['Natuur', 'Waterval', 'Uitzicht', 'Wandeling', 'Cultuur'] as const`.
   - `normaliseerHighlightCategorie(waarde, context?: { naam?: string; beschrijving?: string })`:
     - `waterval|waterfall|foss|fosse` → `Waterval`
     - `wandel|hike|trail|wandeling|walking|pad` → `Wandeling`
     - `cultuur|historie|museum|stad|dorp|architectuur|kasteel|kerk` → `Cultuur`
     - `uitzicht|panorama|viewpoint|view point|uitkijk|bergpas|kloof|rots` → `Uitzicht`
     - `fjord|kust|coast`: kijk naar context/naam/beschrijving: wandelwoorden → `Wandeling`, uitzichtwoorden → `Uitzicht`, anders `Natuur`
     - `natuur|nationaal park|berg|meer|bos|vallei|gletsjer|strand|eiland|wildlife|woestijn|grot` → `Natuur`
     - onbekend/oude handmatige categorieën → `Overig` (niet in de filterchips; alleen zichtbaar onder `Alle`).
2. In `app/api/rex/route.ts` alle AI-highlights normaliseren vóór response:
   - `genereer_plan`: `interessanteBezienswaardighedenKaart` én per dag `extraHighlights`.
   - `haal_bezienswaardigheden`: resultaten uit de 3 batches.
   - `herbereken_route` en `chat`-dagaanpassingen: minstens categorienamen normaliseren; handmatig door gebruiker toegevoegde highlights niet weggooien.
3. In `reisdashboard.tsx`:
   - `gefilterdeHighlights` filteren op **exacte canonieke categorie** i.p.v. substring op ruwe AI-categorie; categorienormalisatie ook toepassen op opgeslagen reizen.
   - Filterchips rond regel 3792: `Fjord` verwijderen; alleen `Alle`, `Natuur`, `Waterval`, `Uitzicht`, `Wandeling`, `Cultuur`.
   - Kaart/kaartpopup en highlightkaart mogen de genormaliseerde categorie tonen (of minstens zo filteren); oude waarden zoals `Fjord & Kust`, `Uitzichtpunt`, `Cultuur & Historie`, `Stad/Dorp`, `Bergpas` vallen via de helper goed.
4. In alle relevante Gemini-prompts (`genereer_plan`, `haal_bezienswaardigheden`, `herbereken_route`, eventueel dag-edit) het categorieschema beperken tot exact de 5 canonieke waarden en uitleggen:
   - Fjord/bergpas/vallei valt onder `Natuur`, `Uitzicht` of `Wandeling` op basis van wat de bezoeker er doet.
   - Eén highlight krijgt altijd precies één canonieke categorie; geen pipe-lijsten zoals `Natuur|Uitzicht`.
5. Consistentie: dezelfde helper gebruiken in server en client zodat filteren en opslaan dezelfde uitkomst geven.

## Task 2 — Alleen absolute highlights die bij wensen/interesses passen (punt 1)

1. `specifiekeWensen` meenemen in `genereer_plan` en `haal_bezienswaardigheden`:
   - Toevoegen aan `sanitizedProfiel` (bijv. `String(p.specifiekeWensen || '').trim().slice(0, 500)`), net als `specifiekeInteresses`, `sfeer` en `reisStijl`.
   - Verwijder de verouderde opmerking dat `specifiekeWensen` bewust niet meegaat; overige PII blijft uitgesloten.
   - In de prompt een blok `GEKOZEN WENSEN & INTERESSES` met sfeer + specifieke interesses + specifieke wensen; als wensen leeg zijn, match op sfeer/interesses/reisstijl.
2. Definieer in de prompts een harde **absolute-highlight-rubric** en hergebruik die in alle highlightproducerende prompts:
   - Alleen top-highlights met aantoonbaar hoge publieke reputatie/beoordeling: iconische natuur/UNESCO/nationaal park, top-uitzichtpunten/watervallen/wandelroutes/musea, bekende must-sees met consistent hoge reviews.
   - Geen generieke dorpjes, willekeurige viewpoints, zwakke opvulling of highlights zonder duidelijke match met minimaal één gekozen wens/interesse/sfeer.
   - Geen verzonnen reviewcijfers, sterren of citaten; alleen echte plaatsen en echte kenmerken.
   - Per highlight verplichte velden in output-schema:
     - `"absoluteHighlight": true`
     - `"kwaliteitsscore": 85` (0–100, intern selectiecriterium; drempel 85)
     - `"matchReden": "past bij: <geselecteerde wens/interesse>"`
     - `"categorie": "Natuur|Waterval|Uitzicht|Wandeling|Cultuur"`
   - Bij twijfel: highlight weglaten.
3. Server-side filter in `app/api/rex/route.ts` (bijv. `isAbsoluteHighlight` / `normaliseerHighlights`):
   - Filter `interessanteBezienswaardighedenKaart` en dag-`extraHighlights` op geldige coördinaten, `absoluteHighlight === true`, `kwaliteitsscore >= 85`, niet-lege `matchReden`, geldige canonieke categorie.
   - Dedupliceer op genormaliseerde naam; behoud bestaande landvalidatie.
   - Filter ook resultaten van `haal_bezienswaardigheden`; als een batch daardoor leeg wordt, niets aanvullen met zwakkere stops (mag wel één keer opnieuw proberen met dezelfde strikte instructie).
   - `extraHighlights` alleen op bestemmingen/doorreis invullen zoals Task 3 voorschrijft.
4. UI: geen `kwaliteitsscore` of `matchReden` als extern reviewcijfer presenteren. Eventueel intern houden; geen nep-sterren tonen.

## Task 3 — Doorreistijd, tempo "snel op bestemming" / "leuke tussenstops" / "reis is de vakantie" (punten 4 & 5)

1. Voeg aan het dag-schema een expliciet veld toe: `"etappeType": "doorreis" | "bestemming" | "terugreis"`.
   - Prompt definities: `doorreis` = reisdag op weg naar de hoofd(bestemming) vóór de eerste overnachting op bestemming; `terugreis` = reisdag terug; `bestemming` = verblijfs-/verkenningsdag op bestemming of tussenstops in een meerlandenreis.
   - `reistempoToepassing` blijft leidend: `heen` = alleen doorreisdagen, `terug` = alleen terugreisdagen, `beide` = beide.
2. In de prompt `reistempoInstructie` (regels 712–718) vervangen door deze regels:
   - **Maximale doorreistijd** (`maxRijHeen`) is per doorreis-/terugreisdag het dagbudget tot de **eerste camping/hotel/B&B** (de overnachting is de laatste stop van de dag). `rijUren` is de pure rijtijd naar die eerste overnachting, inclusief eventuele route via highlights.
   - **Snel op bestemming**: op toepasselijke doorreis-/terugreisdagen geen extra highlights/stops en geen omwegen; alleen efficiënt naar de eerste overnachting; `rijUren <= maxRijHeen`. Highlights alleen op bestemmingsdagen.
   - **Leuke tussenstops**: op toepasselijke doorreisdagen mag maximaal 1 absolute highlight worden gepland, en alleen als die **op de route ligt** (geen omweg) en past bij wensen/interesses. Rekenregel verplicht in prompt: `resterende rijtijd = maxRijHeen - bezoektijd highlight`; plan daarna de route naar de eerste camping/hotel/B&B binnen die resterende uren. Voorwaarde in output: `rijUren + bezoektijd(highlights) <= maxRijHeen`. Past het niet: highlight weglaten en direct doorrijden.
   - **De reis is de vakantie**: behandel de toepasselijke doorreis-/terugreisdagen als vakantiedagen met kortere/mooie etappes; plan de **absolute highlights** die op de route liggen en passen bij wensen/interesses (max 2 per doorreisdag). Zelfde tijdregel: bezoektijd van `maxRijHeen` aftrekken en de resterende uren naar de eerste overnachting; totaal `rijUren + bezoektijd <= maxRijHeen`. Houd totale reisduur, start-/einddatum en dagNummering gelijk; nachten op eindbestemming mogen afnemen conform bestaande afspraak.
3. Server-side guard na Gemini-parse (in `genereer_plan`, ook voor deelstappen):
   - Bepaal toepasselijke doorreis-/terugreisdagen via `etappeType` + `reistempoToepassing`.
   - `snel_op_bestemming`: `extraHighlights` op die dagen leegmaken.
   - `leuke_tussenstops`: maximaal 1 highlight op die dagen; behoud alleen als `absoluteHighlight`-filter slaagt en `rijUren + totaalBezoektijd <= maxRijHeen`; anders highlight(en) verwijderen. `bezoektijd` parseren uit velden zoals `bezoektijd`/`geschatteTijdUur` met ondersteuning voor `"1,5 uur"`, `"90 min"`, getallen.
   - `reis_is_de_vakantie`: maximaal 2 highlights op die dagen, dezelfde budgetcontrole; geen highlights op niet-toepasselijke richting.
   - Alleen ingrijpen als `etappeType` aanwezig is; oude opgeslagen plannen niet herschrijven.
   - Optioneel de UI-uitleg bij `ReistempoStap` verduidelijken dat max. doorreistijd geldt tot de eerste overnachting; geen functionele wijziging nodig.

## Task 4 — OpenRouteService-fallback debuggen en verhelpen (punt 6)

**Diagnose:** de ORS hosted API limiet is 50 waypoints per directions-request en 150 km bij avoid-areas. `routePoints` in `interactievekaart.tsx` bevat alle highlights + stops + start/dest en kan >50 punten zijn. `haalOrsRoute` stuurt alles in één request; bij >50 (of te lange avoid_features-route) geeft ORS een 400, de lege `catch` in `berekenVoertuigRoute` slikt die in en valt terug op OSRM. Opgeslagen OSRM-geometrie wordt daarna hergebruikt, waardoor de kaart "Autoroute-fallback" blijft tonen.

1. `lib/route-service.ts`:
   - Definieer constanten: `ORS_MAX_WAYPOINTS = 50`, `ORS_SEGMENT_WAYPOINTS = 45` (veilige chunkgrootte) en `ORS_AVOID_MAX_AFSTAND_KM = 140`.
   - Refactor `haalOrsRoute` naar chunking: splits `punten` in segmenten van max. 45 punten (overlap van 1 waypoint tussen segmenten), stuur per segment een ORS-request, valideer distance/duration/geometry, tel afstand/duur op en voeg geometrie aaneen zonder dubbele verbindingspunt.
   - Als `avoidFeatures` aanstaat en een segment hemelsbreed langer is dan ~140 km: laat `avoid_features` voor dat segment weg (of retry één keer zonder `avoid_features` bij een ORS 400 over afstand) zodat ORS met HGV-profiel/restricties blijft werken i.p.v. terugvallen op OSRM.
   - Houd per segment een timeout (~12–15 s); gooi bij falen een duidelijke foutmelding met segmentnummer/status (zonder API-key in de melding).
   - In `berekenVoertuigRoute` de stille `catch` vervangen door `console.warn('[route] OpenRouteService mislukt, fallback naar OSRM:', foutmelding)` zodat Cloudflare-logs de echte reden tonen.
   - Cacheversie voor de ORS-route bumpen (bijv. prefix in `puntenKey`/`voertuigKey`), zodat oude resultaten niet blijven hangen; OSRM-fallback blijft laatste redmiddel.
2. `app/reisplanner/components/interactievekaart.tsx`:
   - `routeKey` versioneren (bijv. `JSON.stringify({ v: 2, punten: routePoints })`) zodat een opgeslagen oude OSRM-geometrie niet matcht en de route één keer opnieuw via `/api/route` wordt opgehaald; daarna moet de badge "Route via ORS met voertuigprofiel" tonen.
   - Controleren dat de route-effect bij een nieuwe ORS-route de oude geometry niet blijft hergebruiken; bij `geenApiCalls` bestaande opgeslagen routes niet forceren.
3. Verificatie:
   - Test `/api/route` met een route van 60+ punten en camper: verwacht `source: "ors"`, `voertuigSpecifiek: true`, geometrie >2 punten.
   - Test met auto en met tolvermijding op lange route; controleer dat ORS niet onnodig faalt en dat HGV-restricties behouden blijven.
   - Controleer Cloudflare-logs: geen stille fallback; alleen `console.warn` bij echte ORS-storing.
   - Controleer in de kaart dat bestaande reis na deploy de ORS-badge toont i.p.v. "Autoroute-fallback — voertuigbeperkingen niet toegepast".

## Validatie na implementatie

- `npx tsc --noEmit` en ESLint op gewijzigde bestanden.
- Handmatige/API-tests:
  - Alle gegenereerde highlights hebben canonieke categorie, `absoluteHighlight`, score ≥85 en passende `matchReden`; geen Fjord-chip; filterresultaten per categorie zijn verschillend en oude categorieën worden goed gemapt.
  - `snel_op_bestemming`: lege `extraHighlights` op doorreis-/terugreisdagen en `rijUren <= maxRijHeen`.
  - `leuke_tussenstops`: max. 1 on-route highlight per doorreisdag en `rijUren + bezoektijd <= maxRijHeen`.
  - `reis_is_de_vakantie`: absolute highlights op toepasselijke doorreisdagen binnen budget; overige richting ongemoeid.
  - ORS-route met >50 punten geeft `source: "ors"` en `voertuigSpecifiek: true`; kaartbadge toont ORS.
- Deploy daarna via `npm run cf:deploy` zodat R2-cache gevuld blijft.
