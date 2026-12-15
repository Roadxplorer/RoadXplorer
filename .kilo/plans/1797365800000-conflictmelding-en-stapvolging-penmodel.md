# Plan: Conflictmeldingen verwijderen onder pen-model + stapvolging van penhouder repareren

## Doel

1. Beide "keuzes verschillen"-meldingen bij samen plannen verwijderen nu het pen-model (steal-on-click) geldt: de conflict-toast én de stapMismatch-banner, inclusief hun blokkade van autosave/stapvoortgang.
2. Server-side `detecteerMismatch`/`_fieldConfirmations` opruimen (beide paden van de share-route).
3. Repareren/harden dat de bevestigingsknop van de penhouder ook bij de andere gebruiker meegaat: nu gaat de penhouder zelf wel door, maar de viewer springt niet mee naar de nieuwe stap.

## Beslissingen (vastgesteld met gebruiker)

- **Beide meldingen eruit** (conflict-toast + stapMismatch-banner). Bevestiging na pen-overname is een bewuste overname, geen conflict meer.
- **Server ook opruimen**: `detecteerMismatch` en de `_fieldConfirmations`-bijwerking weg uit `app/api/reisplannen/share/[token]/route.ts` (Supabase- én dev-fallbackpad).
- **Merge-gedrag**: geen toast/blokkade meer; in `mergeRemotePlan` alleen velden beschermen die <15s geleden lokaal geklikt zijn (verse klik van nieuwe penhouder), plus de bestaande TEKST_VELDEN-dirtybescherming ongewijzigd. Ex-penhouder convergeert daarna via polling/merge naar de serverstand.

## Huidige bevindingen (geverifieerd in code)

- **Conflict-toast** (`chatwizard.tsx` ~1688-1732, "Jullie keuzes verschillen", Behoud/Gebruik hun keuze, 10s-aftel zónder reactie = remote wint) wordt gevoed uit twee bronnen:
  - resolvers/timer `chatwizard.tsx` ~904-956; `gaVerderNaBevestiging` (~911-921) roept `gaVerder()` níét aan bij een conflict-return — de wizard loopt dan lokaal niet door;
  - client-detectie in `mergeRemotePlan` (`page.tsx` ~751-823) zet page-level `conflictData` (state r.360) en blokkeert de autosave (guard r.1279-1285);
  - server-mismatch: `syncSharedProfielNaarServer` retourneert `data.mismatch` (r.1836) en zet `stapMismatch` (state r.359, props naar ChatWizard r.2173-2176).
- **StapMismatch-banner** (`chatwizard.tsx` ~1667-1679, "Let op — afwijkende informatie") is niet-blokkerend maar dezelfde boodschap; verdwijnt ook.
- **Server**: `detecteerMismatch` (route ~344-380) + helper `leesbareWaarde` (~335-342, alleen daar gebruikt); `_fieldConfirmations`-bijwerking (~567-582 in `bouwOpgeslagenPlan`); mismatch-berekening en -respons in Supabase-pad (~941, ~988) en dev-pad (~1120, ~1148). `FIELD_LABELS` blijft (activiteitendiff r.~515). `_fieldConfirmations` staat in `SERVER_KEYS` (r.115) — laten staan zodat legacy plan_data beschermd blijft.
- **Stapvolging bestaat al**: presence-effect (`page.tsx` ~1151-1177) post de stap van de bestuurder → server `mergePresence` slaat `participants[].stap` op (route r.630) en broadcast `plan_data` → viewer `mergeRemotePlan` werkt `sharedPlanData` bij → volg-effect (`page.tsx` ~1040-1048) zet viewers op `houderStap`. Breukvermoeden: de presence-POST heeft **geen `res.ok`-check** — een HTTP 409 (versiecheck na 4 retries) telt als gelukt en de dedupe-ref (`stapPresenceRef`) blijft op `token:stap` staan, dus die stap wordt nooit opnieuw gepost. Bovendien sturen autosave- en bevestig-POSTs **geen `stap`** mee; de ene presence-POST is de enige drager.
- Gebruiker bevestigt: penhouder gaat zelf wél door na Bevestig, viewer blijft hangen. Past bij het presence-verlies hierboven.

## Implementatiestappen

1. **Diagnose stapvolging eerst reproduceren** (2 browsers/profielen, gedeelde reis): penhouder klikt Bevestig → controleer (a) Network: status van de presence-POST na de stapwissel, (b) GET `/api/reisplannen/share/[token]`: `_participants[penhouder].stap` en `_session.penHolder`, (c) bij viewer: `isPenHolder`-afleiding. Leg vast welke schakel breekt vóór er code wijzigt.
2. **ChatWizard — meldingen en resolvers verwijderen** (`app/reisplanner/components/chatwizard.tsx`):
   - conflict-toast JSX (~1688-1732), stapMismatch-banner (~1667-1679), interne `conflictData`-state + external-sync-effect, `behoudMijnKeuzes`/`neemOverVanAnder`, 10s-timer-effect, `conflictHervatRef`;
   - `gaVerderNaBevestiging` vereenvoudigen: na `onBevestigStap` altijd `gaVerder()` aanroepen (return wordt genegeerd);
   - props `stapMismatch`, `onClearStapMismatch`, `conflictData`, `onClearConflictData` weg uit interface (~81-88), destructuring en aanroep; `onBevestigStap`-comment bijwerken.
3. **Page — conflictlogica verwijderen** (`app/reisplanner/page.tsx`):
   - `conflictData`- en `stapMismatch`-state weg; props `stapMismatch`/`conflictData`/`onClearConflictData`/`onClearStapMismatch` niet meer doorgeven (~2173-2176);
   - autosave-guard op `conflictData` (r.~1279) verwijderen;
   - in `mergeRemotePlan`: conflict-detectieblok (VELD_LABELS/formatWaarde/conflictVelden) verwijderen; merge slaat alleen nog velden over die vers geklikt zijn (`klikLogRef` <15s, zelfde vergelijking als nu in de detectie) of TEKST_VELDEN-vuil zijn;
   - `syncSharedProfielNaarServer`: geen `setStapMismatch` meer, altijd `null` retourneren.
4. **Server opruimen** (`app/api/reisplannen/share/[token]/route.ts`, beide paden): `detecteerMismatch` + `leesbareWaarde` verwijderen; `mismatch`-berekening en -responsveld weg (Supabase ~914/941/988, dev ~1102/1120/1148); `_fieldConfirmations`-bijwerking in `bouwOpgeslagenPlan` weg. Ongewijzigd laten: pen-handhaving `PEN_BIJ_ANDER`, `_stepConfirmations`/stapchips, generatiequorum, `SERVER_KEYS` (incl. `_fieldConfirmations`).
5. **Stap-presence hardenen** (`page.tsx`): presence-POST krijgt `res.ok`-check — bij !ok dedupe-ref resetten zodat de volgende render het opnieuw post; `stap` meesturen in autosave-body en in de bevestig-POST van `syncSharedProfielNaarServer` (server neemt hem via `mergePresence` al op), zodat elke write van de penhouder de actuele stap meedraagt en een verloren presence-POST zichzelf herstelt.
6. **Restjes opruimen**: `animate-aftel-balk` (`globals.css` ~194, alleen door de conflict-toast gebruikt) verwijderen indien nergens anders gebruikt; ongebruikte imports/props in de drie bestanden meenemen in de lintcheck.

## Validatie

1. `npm run build` slaagt; lint op de drie gewijzigde bestanden toont geen nieuwe problemen (page/chatwizard hebben bestaande meldingen — alleen nieuwe op gewijzigde regels tellen).
2. Twee browsers, gedeelde reis:
   - Penhouder klikt Bevestig (gezelschap → datums): penhouder gaat door én viewer springt live mee naar datums; geen conflict-toast, geen amber banner.
   - Viewer neemt pen over, wijzigt een keuze en bevestigt: geen mismatch-melding; bevestiger gaat door, andere gebruiker krijgt de keuze + bestaande live-melding "heeft iets aangepast" (die toast blijft).
   - Verse-klikrace: nieuwe penhouder klikt direct na overname terwijl een sync van de vorige penhouder binnenkomt — de verse klik blijft staan en wordt door de penhouder-autosave de serverstand.
   - Typen in een vrij-tekstveld (bijv. vertrek) wordt niet overschreven door een inkomende merge.
   - Niet-penhouder content-POST wordt nog steeds server-side geweigerd (`PEN_BIJ_ANDER`); view-rol blijft inert en wordt nooit penhouder.
   - Presence-verlies simuleren (bijv. presence-POST blokkeren in devtools): de volgende autosave/bevestig-POST draagt de stap alsnog mee en de viewer volgt alsnog.
3. Dashboard in gedeelde modus: penhouder bewerkt een dag → viewer ziet het live; geen conflict-UI.

## Risico's / aandachtspunten

- `page.tsx`, `chatwizard.tsx` en de share-route hebben parallel openstaand werk (o.a. bellen-feature): vóór implementatie `git status`/diff per bestand controleren en alleen de hier beschreven blokken aanraken.
- Dev-fallbackpad van de route apart aanpassen — lokaal testen kan dat pad gebruiken.
- Bestaande plan_data met `_fieldConfirmations` blijft onschuldig staan (serverkey); geen datamigratie nodig.

## Buiten scope

- Live-melding "heeft iets aangepast" (externeMelding) en pen-hint "Je kijkt mee" blijven ongewijzigd.
- Generatiequorum en `_stepConfirmations`-chips ("Laatst bevestigd door …") blijven.
- Geen wijziging aan wie penhouder wordt (steal-on-click) of aan de server-penhandhaving.

---

## Follow-up (20:35): stapvolging werkt in praktijk nog niet — diagnose + self-healing

Melding gebruiker: "de chatwizard gaat alleen maar door bij 1 gebruiker na het bevestigen. Alles moet in Sync lopen." Testopstelling: **2 browsers, 2 verschillende namen** (naam-botsing uitgesloten).

### Stand van zaken (geverifieerd in HEAD `82e8820`)

- Alle schakels staan in HEAD: conflictstapel weg + presence-hardening (`ccf8769`), volg-effect "Stap volgen" (`page.tsx:971-984`, parallelle sessie `e978f8f`), server slaat `participants[].stap` op en broadcast `plan_data`, viewer neemt `sharedPlanData` bij zodra `_participants`/`_session` wijzigen (`page.tsx:693-712`, incl. polling elke 5s).
- Statisch geen breuk gevonden in gate-lock, merge-gate of ChatWizard-stapafleiding. Resterende verdachten: (1) stale build/deploy (meldingen kwamen minuten na de pushes; mogelijke proef op productie of oude dev-server), (2) presence-POST van penhouder landt niet structureel (autosave draagt de nieuwe stap niet mee als profiel ongewijzigd is — `serialized === lastSynced` returnt vóór de POST; bevestig-POST draagt alleen de voltooide stap), (3) viewer-guard in volg-effect (`isPenHolder`/`!penHolderNaamServer`/`houderStap` null).
- Ook gemeld: "Bij stel kan ik nog steeds kinderen kiezen?" — codepad geverifieerd correct in HEAD (`chatwizard.tsx`: veld achter `gezelschap !== 'Stel'`, enige kinderen-input in de app); vermoedelijk dezelfde stale-build. In diagnose stap 0 meeverifiëren.

### Stappen

0. **Diagnose vóór codewijziging** (2 browsers/profielen, verschillende namen, gedeelde reis, beiden gestart; verse build: dev-server herstart of Vercel-deploy van `82e8820` live + harde refresh):
   - Penhouder bevestigt gezelschap → in viewer-browser: (a) deelnemerslijst-label achter penhouder (`page.tsx` ~1901, "· stuurt: <stap>") bijgewerkt? (b) Network: status van presence-POST na stapwissel; (c) `GET /api/reisplannen/share/<token>`: `_session.penHolder` + `_participants[penhouder].stap`.
   - Beslisboom: server-stap oud → presence-keten (fix A). Server-stap nieuw maar viewer volgt niet → viewer-guard (fix B). Alles klopt maar gedrag blijft → stale build uitsluiten (herstart/harde refresh) vóór verder zoeken.
1. **Fix A — presence self-healing** (`page.tsx`): naast het stapwissel-effect een controle voor de penhouder: vergelijk eigen `stap` met eigen participant-stap in `sharedPlanData` (pollstand); wijkt af → presence-POST (zelfde retry/dedupe). Herstelt een verloren POST binnen één poll (~5s) vanzelf. Geen extra content-writes.
2. **Fix B — alleen indien diagnose B**: log/vaststellen welke guard in het volg-effect (`page.tsx:976-984`) terugkeert en alleen die fixen; geen preventieve rewrite van de keten.
3. **Stel-check**: na verse build bij Stel testen dat het kinderenveld weg is; blijft het zichtbaar → `profiel.gezelschap`-waarde inspecteren (console) — codepad zelf is in HEAD correct.

### Validatie

- 2 browsers/profielen, verschillende namen: penhouder bevestigt elke stap → viewer springt mee, vooruit én terug (Wijzig).
- Pen overnemen door de viewer → rollen wisselen; nieuwe penhouder stuurt, andere volgt.
- Presence-POST blokkeren (devtools) bij penhouder → self-healing herstelt binnen ~5-10s, viewer volgt alsnog.
- Bij Stel geen kinderenveld; bij Gezin/Persoonlijk wél.
- `npm run build` + lint op gewijzigde regels.

### Buiten scope follow-up

- Naam-gebaseerde pen-identiteit blijft (zelfde naam in één browserprofiel = bekende beperking; gebruiker test met 2 browsers/namen).
- Dashboard-viewers volgen de stap in state mee (zichtbaar zodra ze terugkeren naar de wizard) — geen aparte dashboard-sync.
