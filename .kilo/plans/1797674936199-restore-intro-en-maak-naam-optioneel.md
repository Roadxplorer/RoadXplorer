# Plan: ReX-intro terug + naam-modal altijd tonen bij "samen plannen"

## Doel

1. De ReX-introductie (typewriter "Hoi … Ik ben ReX …") verschijnt weer in de ChatWizard bij het openen van een gedeelde reis (`/reisplanner?t=DEELCODE`).
2. De naam-modal ("Wat is je naam?") verschijnt **altijd** bij het laden van een gedeelde reis — ongeacht of er al een naam in `sessionStorage` (`rx_share_naam_<token>`) staat. Elke browser/tab vult zijn eigen naam in.
3. Bij het klikken op "Start" wordt de naam-modal ook getoond (bij start koppelt de naam aan deelnemersregistratie).

## Huidige stand (geverifieerd in code)

- Commit `41bed3a` ("Altijd naam invullen per browser bij samen plannen") is al op `main`. Deze zet `setShowNaamModal(true)` met leeg `naamInput` bij `laadGedeeldeReis` (`page.tsx` lijn 659-663) en in `registreerAanwezigheid` (lijn ~878-881).
- Mijn vorige commit `35aee46` zorgt ervoor dat na het aanmaken van een shared plan de URL navigeert naar `?t=TOKEN`, zodat `isSharedMode` actief wordt en de naam-modal ook op de deployment verschijnt.
- `ChatWizard` heeft al een optionele `skipIntro`-prop (regel 89, 322) en `introVoltooid`-init (`!!skipIntro`, regel 365-367), maar `page.tsx` geeft die prop nooit mee → de ReX-intro effect-logica (regel 899-921) wordt nooit geactiveerd.
- `gedeeldeIntroTekst` (regel 2052-2070) en `heeftInhoud` (regel 636-637) bestaan al.

## Aanpassingen (alleen onder `app/reisplanner`)

### `page.tsx`

1. **ReX-intro activeren**: geef `skipIntro={false}` (of geen prop, default is undefined/false) door aan `<ChatWizard>` in de shared-branch render (regel ~2327). Zo wordt het intro-effect geactiveerd en verschijnt de ReX-typewriter weer.
2. **Naam-modal altijd tonen**: zorg dat `setShowNaamModal(true)` altijd wordt aangeroepen bij `laadGedeeldeReis` (lijn ~662) en `registreerAanwezigheid` (lijn ~881), ongeacht `getShareNaam(...)` resultaat. Verwijder eventuele conditionele check op `eigenNaamInit`.
3. `bevestigDeelNaam` (lijn ~977) blijft ongewijzigd: slaat naam op in sessionStorage en start de gedeelde reis.

### `chatwizard.tsx`

Geen wijziging nodig. De `skipIntro`-prop en intro-effect bestaan al.

## Validatie

- `npm run build` slagt zonder TypeScript-fouten (`npx tsc --noEmit`).
- Handmatig, twee browsersessies (eigenaar + incognito):
  1. Eigenaar opent `https://road-xplorer.vercel.app/reisplanner?t=DEELCODE` → naam-modal verschijnt altijd (zelfs na herladen).
  2. ReX-intro typewriter verschijnt in de chat bij het openen van de wizard.
  3. Elke browser/tab vraagt opnieuw om een naam (geen reuse van sessionStorage-naam).
