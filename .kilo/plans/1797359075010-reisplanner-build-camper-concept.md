# Plan: build-fix, camper-animatie en live concept-preview voor alle wizardvelden

Datum: 2026-12-15 · Locatie: `app/reisplanner/`
Beslissing gebruiker: **concept-preview uitbreiden naar álle velden** (geen live knop-mirroring; bevestigde stappen blijven leidend).

## 0. Context / huidige stand

- Bestaande infrastructuur (v3, plan `1797352350003-travel-share-conflict-fix.md`):
  - Client stuurt unconfirmed keuzes als `draft` (debounce 400 ms) via presence-only POST
    → server bewaart in `_participants[].draft` (`sanitizeDraft`, alleen `DRAFT_VELDEN`)
    → Supabase Realtime broadcast (`plan_gewijzigd`, `plan_data` ≤180 kB) → andere tabs mergen
    → ChatWizard toont strip "X kiest nu: … (concept)".
  - **Alleen 12 velden** (`GEGEVENIS_VELDEN`, `page.tsx:122`) zitten in de draft.
    Datums, tempo/budget, voertuigdetails, route-optie en gekozen voertuig zijn voor
    reisgenoten pas zichtbaar ná stapbevestiging.
  - Server veldprotectie (`CORE_CONFIRM_FIELDS`, 34 velden): alleen `stepConfirmation`
    van díe stap mag kernvelden wijzigen; autosaves niet.
  - Conflict-popup alleen voor `GEGEVENIS_VELDEN` (`mergeRemotePlan`, `detecteerMismatch`).
- Drie openstaande problemen (volgorde = prioriteit hieronder):
  1. **Vercel build faalt**: prerender `/reisplanner` op `Date.now()` (`page.tsx:1839`).
  2. **Camper rijdt onderste boven + maakt route niet af** (`live-kaart.tsx`, screenshot Baarlo→Frankrijk).
  3. **Draft-dekking beperkt** tot 12 velden (hoofdverzoek gebruiker).

## 1. BLOCKER — Vercel build-error (Next 16.4.5, `cacheComponents: true`)

Oorzaak: `node_modules/next/dist/docs/01-app/02-guides/migrating-to-cache-components.md:101` —
`Date.now()`/`new Date()`/`Math.random()` tijdens prerender gooien een build-error.
De `if (!isSharedMode) return [];`-guard in `conceptenVanAnderen` is verwijderd,
waardoor `const cutoff = Date.now() - 120000` (`page.tsx:1839`) nu in de prerender-shell draait.

Taken:
1. `page.tsx:1836` — herstel de guard als eerste regel van de memo
   (`if (!isSharedMode) return [];`) en voeg `isSharedMode` toe aan de deps
   (`[sharedPlanData, sharedToken, isSharedMode]`). Server: `isSharedMode=false` → geen `Date.now()` in shell.
2. Audit render-paden op meer `Date.now()`/`new Date()`/`Math.random()` die tijdens SSR draaien
   (o.a. `relatieveTijd` `page.tsx:151` aangeroepen vanuit JSX; vergelijkbare calls in
   `chatwizard.tsx`/`reisdashboard.tsx` render). Event-handler/effect-calls zijn oké, render-calls niet:
   guard met `typeof window === 'undefined'` terugval of verplaats naar effect/state.
3. Valideer: `npm run build` groen (prerender `/reisplanner`); daarna pas verder met stap 2/3.

## 2. Camper-animatie (`app/reisplanner/components/live-kaart.tsx`, `MovingCamper` r.147-208)

Oorzaken:
- **Onderste boven**: rijhoek = rauwe tangens van de synthetische winding-geometrie.
  Bij 2-punts previews (`createRouteGeometry` r.98-113) is de loodrechte winding-slope
  (amplitude 0.45°, 10 halve golven) groter dan de voorwaartse component → lokale richting
  wijst regelmatig achteruit → camper oogt omgekeerd. Secundair risico: `camperElement` wordt
  één keer na `addTo` gezocht (`getElement()`); is hij dan `null`, wordt er nooit geroteerd.
- **Route niet afgemaakt**: effect-deps `[routeCoords, map]`; `routeGeometry` is een nieuwe
  array zodra `journeyData` herberekend wordt (elke profielwijziging, geocode-resultaten,
  `countryImages` in chatwizard) → cleanup + `progress = 0` constant → camper herstart steeds.

Taken:
1. Hoek uit **gesmoothe lookahead-tangens**: vector van punt `progress − back` naar
   `progress + ahead` (venster ~±4 geometriepunten, begrensd), i.p.v. aangrenzend segment.
   Bestaande continue-hoek normalisatie behouden; optioneel rotatiesnelheid begrenzen.
2. `camperElement` **lazy** elke tick (opnieuw) zoeken tot gevonden; daarna pas roteren.
3. Animeer via refs i.p.v. effect-restart: geometrie in `geometryRef` (elke render bijwerken),
   interval/rAF leest de ref; voortgang als fractie 0..1 bewaren; alleen resetten als de
   routesignatuur (eerste+laatste coördinaten, afgerond) wijzigt. Snelheid constant in
   "geometriepunten per seconde" is oké; duur ~25 s per lus behouden.
4. Valideer: Baarlo→Frankrijk-preview — camper volgt lijn, flipt niet, voltooit ≥1 volledige
   lus terwijl er in de wizard geklikt/getypt wordt en coords laden; ook multi-stop route testen.

## 3. Live concept-preview voor álle wizardvelden

Dataflow blijft ongewijzigd (draft → presence → broadcast → merge → strip); alleen dekking,
draft-vorm en weergave worden uitgebreid. Geen migratie nodig.

### 3a. Server — `app/api/reisplannen/share/[token]/route.ts`
1. `DRAFT_VELDEN` (r.206) uitbreiden met: `voertuigEigenVoorkeuren`, `milieuklasse`, `camperErvaring`
   (34 `CORE_CONFIRM_FIELDS` + `specifiekeWensen` staan er al). `sanitizeDraft` ongewijzigd
   (strings ≤120, arrays ≤20 scalairen, objecten worden gedropt).
2. Contractafspraak: `draft.gekozenHuurVoertuig` is uitsluitend een leesbare **titel-string**
   (preview), nooit een object en nooit toegepast op `plan_data`.

### 3b. Client — `app/reisplanner/page.tsx`
1. Nieuwe constante `DRAFT_VELDEN_CLIENT` op module-niveau = spiegel van serverlijst
   (`CORE_CONFIRM_FIELDS` ∪ `specifiekeWensen`, `voertuigEigenVoorkeuren`, `milieuklasse`, `camperErvaring`),
   met comment "in sync houden met `DRAFT_VELDEN` in share-route".
2. `seedProfielRef` toevoegen; zetten in de gedeelde-loader vanuit `doelProfiel` (r.549, vóór `setProfiel`),
   met lazy fallback in het draft-effect (eerste run na gate-open: snapshot = huidige profiel).
3. Draft-effect (r.909-938) herschrijven — **diff-gebaseerd**:
   veld → `draft` alleen als `canoniek(profiel[v]) !== canoniek(seed[v])` én `!== canoniek(baseline[v])`
   (`baseline` = geparseerde `lastSyncedRef`) én draftable (niet `''`/`null`/lege array; `false`/`0` wél meenemen).
   Mapping: `gekozenHuurVoertuig` (object) → `draft.gekozenHuurVoertuig = voertuig.title` (string).
   Debounce 400 ms + `laatsteDraftRef`-guard behouden; guards (sharedGestart, edit-rol, naam) behouden.
   Effect: geen ruis meer van geërfde/default-velden of server-gemergde waarden.
4. **Clear-on-confirm**: in `syncSharedProfielNaarServer`, na succesvolle response zónder `mismatch`:
   één presence-only POST met `draft: {}` (fire-and-forget) + `laatsteDraftRef.current = ''`.
   Bij `mismatch`/conflict-popup draft laten staan; resolutie via popup triggert herberekening
   (velden == baseline → effect stuurt `{}`).
5. `conceptenVanAnderen` (r.1836): guard uit stap 1 behouden; entries filteren op
   `canoniek(draft[v]) !== canoniek(baseline[v])` (defensie tegen oude/ruisige clients: tijdens
   uitrol sturen oude clients nog volledige `GEGEVENIS_VELDEN`-drafts).

### 3c. Weergave — `app/reisplanner/components/chatwizard.tsx`
1. `CONCEPT_LABELS` (r.1611) aanvullen voor alle nieuwe velden: `huisdierenMee`→Huisdieren,
   `startDatum`/`eindDatum`→data, `totaalNachten`→Aantal nachten, `datumsFlexibel`→Flexibele data,
   `locatiesZelfde`→Rondreis (zelfde start/eind), `specifiekeInteresses`→Interesses,
   `budgetNiveau`→Budget, `reisritme`→Reistempo, `campingVoorkeur`, `tolwegenVoorkeur`,
   `maxRijUrenHeenreis`/`maxRijUrenOpBestemming`, `gekozenHuurVoertuig`→Voertuig,
   `gekozenRouteOptie`→Route, `verwachtLuxeNiveau`→Comfortniveau voertuig,
   `voertuigEigenVoorkeuren`→Voertuigwensen, `autoMerkModel`→Auto, `lengteMeter`/`hoogteMeter`/`gewichtKg`,
   `milieuklasse`, `camperType`→Campertype, `maxAfstandVerhuurder`, `camperErvaring`.
2. `formatConceptWaarde`: `yyyy-mm-dd`-strings formatteren naar nl (`d MMM yyyy`, bestaande
   `date-fns`+`nl` imports hergebruiken); lange strings afkappen (~40 tekens + `…`).
3. Strip (r.1605-1621): max ~6 velden per deelnemer tonen + `… (+n meer)`; optioneel staplabel
   via bestaande `STAPPEN_LIJST` op `c.stap` ("Piet (bij Datums) kiest nu: …").
   Eigen knopmarkering blijft onaangeroerd (bewuste keuze — geen verspringen).

### 3d. Bewust ongewijzigd (beslissingen)
- Bevestigde waarden blijven leidend; server veldprotectie + stapbevestiging ongewijzigd.
- Conflict-popup blijft alleen voor `GEGEVENIS_VELDEN`. Voor overige kernvelden geldt huidig
  gedrag: partner-bevestigde waarde mergt direct (overschrijft eigen onbevestigde klik stil).
  Popup uitbreiden naar alle kernvelden = aparte vervolgbeslissing, buiten scope van dit plan.
- Transport ongewijzigd: broadcast met `plan_data` ≤180 kB; polling-fallback 5 s blijft.

## 4. Validatie

1. `npm run build` groen + `tsc --noEmit` schoon.
2. Twee tabs (zelfde deelcode, twee namen), gate geopend:
   - A klikt in **elke** stap zonder bevestigen (gezelschap, datums incl. kalenderkeuze,
     bestemming/landen/sfeer, tempo/budget, voertuigkeuze + huurvoertuig-titel, comfort/details,
     route-optie) → B ziet concept-strip binnen ~1-2 s per wijziging; B's eigen knoppen
     markeren **niet** mee.
   - Keuze wissen (land/sfeer uitvinken) → concept verdwijnt bij B.
   - A bevestigt stap → B past bevestigde waarden toe (of conflict-popup bij afwijkende
     `GEGEVENIS_VELDEN`-keuze); A's concept-entry verdwijnt.
3. `view`-rol: ziet concepten, stuurt er geen (server 403 ongewijzigd).
4. Solo (niet-gedeeld): geen draft-POSTs in network-tab; wizardgedrag ongewijzigd.
5. Kaart: zie stap 2.4. Regressie: lobby/gate, chat, generatie-quorum onaangeroerd.

## 5. Risico's
- Iteratieve build-fouten: na fix #1 kan een volgende render-path `Date.now()`/`Math.random()` opduiken → audit in 1.2 is verplicht, niet optioneel.
- `seedProfielRef`-race bij loader: expliciet zetten in loader is de primaire weg; lazy fallback alleen als vangnet.
- Gemengde clientversies tijdens uitrol: ontvanger-filter (3b.5) houdt strip schoon.
- `gekozenHuurVoertuig` als string in draft mag nooit per ongeluk als planwaarde worden toegepast — server past drafts uitsluitend toe op `_participants[].draft` (huidig gedrag, bewaken).
