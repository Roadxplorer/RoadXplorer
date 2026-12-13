# Plan: deelcode-invoer naar entree-scherm, zwevende kaart weg

## Doel

Verwijder de altijd-zichtbare zwevende “Heb je een deelcode?”-kaart rechtsonder en maak de deelcode-invoer een vast, altijd-zichtbaar onderdeel van (1) het entree-scherm en (2) de ChatWizard-banner. Deelcode **invoeren** (meedoen) én **maken** (eigen reis delen) blijven werken voor ingelogd én niet-ingelogd.

## Vastgelegde beslissingen

- Label boven de invoer, exact: **“Heb je al een deelcode? Voer die dan hier in.”**
- Invoer is **altijd zichtbaar** (geen inklapbare link, geen modal).
- **Login-onafhankelijk:** geen `ingelogdeUser`-check op invoer- of maakplekken.
- Zwevende kaart wordt **verwijderd**, niet verplaatst als zwevend element.
- Alleen guards overnemen van de oude kaart: niet tonen als al in gedeelde modus (`isSharedMode`) of als `?t=` al in de URL staat (`sharedTokenFromUrl !== ''`) — wie via een deel-link binnenkomt, heeft de invoer niet nodig.
- Bestaande logica hergebruiken: `tokenInput`-state (`app/reisplanner/page.tsx:208`), alleen cijfers (`replace(/\D/g, '')`), `maxLength={8}`, Open-knop uitgeschakeld tot 8 cijfers, submit = `window.location.href = '/reisplanner?t=' + code`. Geen API-wijzigingen.
- Geen extra helpertekst onder de invoer; het label dekt dat af (kaart blijft compact).
- Enter-toets in het invoerveld submit bij 8 cijfers (zelfde handler als Open-knop).

## Huidige relevante code

- Entree-scherm: `app/reisplanner/page.tsx:1384-1452` (alleen `!ingelogdeUser && stap === 'intro'`); stack met hoofdknoppen + login-toggle in `page.tsx:1404-1450`.
- Zwevende kaart (te verwijderen): `app/reisplanner/page.tsx:1645-1675`.
- ChatWizard-banner “Samen plannen?”: `app/reisplanner/components/chatwizard.tsx:1380-1396` (nu alleen code *maken* via `onDeelReis`); pagina geeft de callback mee op `page.tsx:1514`.
- Code maken: `initieerShareBetaling` (`page.tsx:790`, geen login-check) → `POST /api/reisplannen/share-pay` (expliciet geen login vereist, `route.ts:21-24`). Bestaande maakplekken blijven ongewijzigd: entree-knop “Plan samen met anderen” (`page.tsx:1414`), bannerknop, headerknop “Deel reis (gratis)” (`page.tsx:1208`).
- Ingelogde gebruiker zonder `?t=` landt op `stap='gezelschap'` (`page.tsx:312`) en ziet dus nooit het entree-scherm → vandaar de tweede host in de ChatWizard.

## Werkstappen

1. **`app/reisplanner/page.tsx` — entree-scherm:** voeg als laatste element in de bestaande `space-y-3`-stack (direct onder de Inloggen/Account-toggle, rond `page.tsx:1449`) een altijd-zichtbaar deelcodeblok toe: label “Heb je al een deelcode? Voer die dan hier in.” + rij met invoerveld (mono, gecentreerd, placeholder `12345678`, bestaande classes van de oude kaart hergebruiken) en Open-knop. Hiërarchie: hoofdknoppen → login → deelcode als tertiaire actie. `value`/`onChange` op bestaande `tokenInput`/`setTokenInput`; submit (knop én Enter) navigeert naar `/reisplanner?t=<code>`; knop disabled tot lengte 8.
2. **`app/reisplanner/page.tsx` — zwevende kaart verwijderen:** blok op `page.tsx:1645-1675` volledig weg. `tokenInput`-state blijft (wordt nu door entree + ChatWizard gebruikt).
3. **`app/reisplanner/components/chatwizard.tsx` — banner uitbreiden:** in de “Samen plannen?”-banner (`chatwizard.tsx:1380-1396`) een tweede rij onder de bestaande regel: zelfde label + invoerrij + Open-knop, altijd zichtbaar. Bestaande “Deelcode”-maakknop ongewijzigd laten staan. Nodig: nieuwe props vanuit de pagina voor waarde, wijziging en submit van de deelcode (bijv. `deelcodeWaarde`, `onDeelcodeChange`, `onDeelcodeOpen`) én een boolean om de invoerrij te verbergen in gedeelde modus / met `?t=` in de URL. De chatkolom is `flex-1 min-h-0`, dus de bannerrij mag hoogte kosten.
4. **`app/reisplanner/page.tsx` — ChatWizard-mount:** geef de nieuwe props mee bij de mount rond `page.tsx:1514` (naast `onDeelReis`); visibility-boolean = `!isSharedMode && sharedTokenFromUrl === ''` (zelfde guard als de oude kaart, minus de login-/loading-checks).
5. **`app/reisplanner/components/PrivacyConsentBanner.tsx` — offset opruimen:** desktop-positie `md:bottom-44` (`PrivacyConsentBanner.tsx:64`) was een workaround voor de zwevende kaart; terug naar standaard onderste positie (`md:bottom-4`). Mobiele positie (`bottom-4 left-4 right-4`) blijft.

## Validatie

- Niet ingelogd, `/reisplanner` zonder `?t=`: entree-scherm toont deelcodeblok met exact label onder de login-toggle; nergens een zwevende kaart.
- Niet ingelogd: 8-cijferige code invoeren + Open (en apart: Enter) → navigeert naar `?t=<code>`, gedeelde reis laadt via bestaande loader.
- Ingelogd, `/reisplanner` zonder `?t=`: ChatWizard-banner toont maakknop én altijd-zichtbare invoerrij; code invoeren + Open werkt identiek.
- Niet-ingelogd na “Plan voor jezelf” (in wizard): invoerrij in banner aanwezig.
- Regressie code *maken*: als ingelogd én niet-ingelogd via banner/header/entree-knop een deelcode aanmaken → share-modal met token verschijnt ongewijzigd.
- Aankomst via deel-link (`?t=`): geen invoerrijen zichtbaar, gedeelde reis/ lobby ongewijzigd.
- Mobiel: geen overlap meer tussen privacybanner en deelcode-invoer; entree-kaart en chat blijven bruikbaar.
- Lint/typecheck draaien volgens repo-scripts.

## Buiten scope

- Handmatig invoeren op het eindoverzicht/dashboard (`overzicht_afronding`, `page.tsx:1040`): aansluiten loopt daar via de deel-link; invoer kan tijdens de wizard-flow in de banner.
- Wijzigingen aan `share-pay`/`share/[token]`-API's, share-modal of lobby.
- Inklapbare/modal-varianten van de invoer (bewust verworpen t.b.v. altijd-zichtbaar).
