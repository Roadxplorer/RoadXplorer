# Samenwerken premium maken: valse conflicten weg, modale popup → zachte melding

## Context / worteloorzaak

De conflict-popup verschijnt ook als de andere gebruiker nog niets heeft ingevuld:

- Bij het laden wordt `lastSyncedRef` (de baseline) geseed met `gedeeldePayload(planDataGenorm)` — het kale serverplan (`app/reisplanner/page.tsx`, loader ~regel 560-580).
- Het lokale profiel is daarentegen `{ ...DEFAULT_PROFIEL, ...planDataGenorm }` — dus bevat default-waarden (`aantalPersonen: 2`, `gezelschap: 'Stel'`, …) die de baseline niet heeft.
- Gevolg: `localChanged` in `mergeRemotePlan` is voor onaangeraakte velden al `true`, en het klikLog-tracking-effect logt direct bij laden "klikken" voor alle default-velden. Zodra reisgenoot B één veld aanklikt en autosave het volledige profiel stuurt: serverChanged ✓ + differ ✓ + localChanged ✓ → valse conflict-popup bij A.

Het dataspad (invoer → profiel → autosave → server → poll/merge) is verder correct geverifieerd; dit is puur een baseline/intentie-detectiebug.

## Beslissingen (gebruiker, 2026-12-15)

1. **Zachte melding i.p.v. modale popup**: niet-blokkerende toast/banner, alleen als een recente eigen klik (<15s, kliklog) door een reisgenoot wordt overschreven. Nooit modaal, nooit bij onaangeraakte velden.
2. Baseline-fix als worteloorzaak (zie taak 1) — geldt in alle varianten.
3. Timeout-gedrag bij zachte melding: na ~10s zonder reactie wordt de remote waarde automatisch toegepast (last click wins blijft leidend; keuzes blijven 1-op-1 identiek). "Behoud mijn keuze" vóór de timeout → lokale waarden syncen door.
4. Wizard-stap loopt bij een conflict nooit automatisch door (bestaand gedrag behouden).

## Taken

### 1. Baseline seeden uit mergede profielpayload (worteloorzaak)

- `app/reisplanner/page.tsx`, loader: vervang
  `lastSyncedRef.current = canoniekStringify(gedeeldePayload(planDataGenorm))`
  door seeding uit het reeds gebouwde `doelProfiel` (`{ ...DEFAULT_PROFIEL, ...planDataGenorm, reisId }`):
  `lastSyncedRef.current = canoniekStringify(gedeeldePayload(doelProfiel))`.
- Hierdoor is `localChanged` alleen waar voor echte wijzigingen ná het laden, en logt het klikLog-effect niet meer voor default-velden.
- Controleer ook `syncSharedProfielNaarServer`: baseline uit response-plan_data is oké (bevat server-side de volledige opgeslagen payload incl. defaults), geen wijziging nodig.

### 2. Conflict-popup → zachte melding (ChatWizard)

Bestanden: `app/reisplanner/components/chatwizard.tsx` (conflict-state + resolvers ~regel 920-985, popup-JSX ~regel 1704-1750), `app/reisplanner/page.tsx` (autosave-guard ~1137 + effect-deps).

- Houd de bestaande state/callback-namen (`conflictData`, `onClearConflictData`, `stapMismatch`) aan om churn te beperken; verander alleen semantiek + rendering.
- **Rendering**: vervang de gecentreerde modale overlay door een zwevende kaart onderaan/onder de header (fixed, z-index onder banners), niet-blokkerend: wizard blijft bedienbaar. Inhoud: "{by} koos net iets anders bij {labels}" + per veld regel "jouw keuze → hun keuze" (bestaande `velden`-data hergebruiken) + knoppen **Behoud mijn keuze** / **Gebruik hun keuze** + sluitkruisje + dunne aftel-balk (animatie, 10s).
- **Auto-apply**: voeg een `id` toe aan elke melding (in `mergeRemotePlan` bij `setConflictData` en in `gaVerderNaBevestiging` bij interne `setConflictData`). Effect in ChatWizard: bij nieuwe `conflictData.id` start een 10s-timer → bij afloop `neemOverVanAnder()` aanroepen (bestaande resolver: past `oudRuw`-waarden toe, cleart state). Timer resetten/opruimen bij nieuwe melding, resolve of unmount.
- **Autosave-guard** (`page.tsx`): blijft `conflictData !== null` blokkeren — nu kort (~10s max) i.p.v. tot handmatige klik. Na clear (behoud/timeout) herstart de autosave vanzelf (deps bevatten `conflictData`) en stuurt de actuele lokale stand — "Behoud" betekent dus automatisch: mijn keuzes syncen door en winnen. Geen extra sync-code nodig.
- **Behoud-resolver**: bestaande `behoudMijnKeuzes` (cleart alleen, geen `gaVerder`) ongewijzigd bruikbaar.
- Server-mismatch-pad (`gaVerderNaBevestiging`): zet ook een melding met `id`; stap loopt niet door (ongewijzigd), melding is nu zacht i.p.v. modaal.

### 3. `aantalPersonen`-weergavefix (losstaand, zelfde klacht)

- `chatwizard.tsx` ~regel 1738: verwijder de hardcoded weergave voor Solo/Stel (`'Solo' ? 1 : 'Stel' ? 2 : ...`). Toon altijd de werkelijke waarde: `value={profiel.aantalPersonen || 2}`. Daardoor zijn gesynchroniseerde waarden ook zichtbaar i.p.v. gemaskeerd door 1/2.

### 4. Premium-laag (beperkt, bestaande data)

- **Aanwezigheid**: toon per deelnemer in de gedeelde banner zijn huidige stap-label (data al aanwezig via `_participants[].stap` uit presence-POSTs), bijv. "Sanne · Voertuig kiezen". Kleine aanpassing in `sharedBanner` (`page.tsx`).
- **Remote-change highlight** (stretch, alleen als simpel te houden): `mergeRemotePlan` houdt `recentRemoteVelden` bij (velden die zojuist remote zijn toegepast, met timestamp); ChatWizard krijgt prop en zet op de keuzegroep-containers van de huidige stap een puls-ring (`data-veld`-attribuut + één CSS-animatie). Best-effort: alleen hoofdgroepen (gezelschap/datums/tempo_budget/voertuig_keuze), geen volledige dekking vereist.

### 5. Commentaar bijwerken

- Conflict-gerelateerde commentaren in `page.tsx` (baseline-seeding, klikLog-effect, autosave-guard) en `chatwizard.tsx` (conflict-state, resolvers) herschrijven naar de nieuwe semantiek: zachte melding, timeout-auto-apply, baseline = mergede profielpayload.

## Validatie

1. `npm run build` moet slagen (compile + TypeScript + static generation).
2. Tweebladtest (twee browsers/incognito met dezelfde deelcode):
   - **Geen valse melding**: verse gedeelde reis; A raakt niets aan; B klikt "Gezin" → A ziet géén melding en gezelschap verandert stil mee.
   - **Zachte melding**: A klikt "Stel", B klikt binnen 15s "Gezin" → A krijgt zachte melding (niet-blokkerend), wizard blijft bedienbaar.
   - **Behoud**: A klikt "Behoud mijn keuze" → B ziet binnen 5s A's keuze (autosave hervat).
   - **Timeout**: melding negeren → na ~10s neemt A automatisch B's keuze over; B ziet ongewijzigd.
   - **Aantallen**: `aantalPersonen`/`aantalKinderen` wijzigen → zichtbaar gesynct in beide tabs (incl. bij gezelschap Solo/Stel).

## Buiten scope

- `route.ts`: geen wijzigingen (server-mismatch/quorum/`_stepConfirmations` blijven zoals ze zijn; de zachte melding consumeert dezelfde data).
- Draft/concept-systeem blijft verwijderd; geen herintroductie.
- Geen wijziging aan generatie-quorum of stapbevestigingsflow.
