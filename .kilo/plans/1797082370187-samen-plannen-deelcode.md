# Plan: Samen de ChatWizard starten met een deelcode (+ zien wat iemand anders aanpaste)

## Context — huidige stand (geverifieerd in code)

Er bestaat al een ontvangers-flow op `/reisplanner`:

- **Code invoeren** (`app/reisplanner/page.tsx:1188-1218`): zwevend vakje "Heb je een deelcode?" — alleen zichtbaar als **uitgelogd** (`!ingelogdeUser`). Open-knop navigeert naar `/reisplanner?t=<code>`.
- **Deel-link**: `?t=<8-cijferig>` (o.a. gegenereerd door de WhatsApp-knop in de deelmodal). Loader-effect (`page.tsx:293-343`): valideert formaat, `GET /api/reisplannen/share/<token>`, mergt `plan_data` in `profiel`, zet `isSharedMode`, `stap='gezelschap'` → rendert ChatWizard in shared branch.
- **Opslaan in shared mode** (`page.tsx:374-418`): debounce 2s → `POST /api/reisplannen/share/<token>` met whole-object overwrite (last-write-wins).

**Gaten die "samen starten" nu breken:**

1. `shareError` en `tokenFormatError` worden **nergens gerenderd** — verkeerde/verlopen code faalt stilzwijgend.
2. Autosave-guard (`page.tsx:375`) slaat over tot `dagPlanningsLijst.length > 0` → vroege wizardstappen (gezelschap, datums, bestemming) worden in shared mode **nooit opgeslagen**; herladen = wijzigingen kwijt. De payload-subset mist o.a. `gezelschap`.
3. **Ingelogde ontvanger**: geen code-invoerbox; bij `?t=`-link kan de auth-init (`page.tsx:226`, wholesale profiel-reset) het gedeelde plan overschrijven (race). Auth-listener (`page.tsx:284-286`) forceert `stap='intro'` bij sign-out, ook in shared mode.
4. **Chatgeschiedenis is lokaal**: ontvanger ziet lege chat + generieke intro-typewriter (`chatwizard.tsx:780-789`), ook als het plan al (deels) gevuld is. Formulier verschijnt pas na intro (`introVoltooid`, `chatwizard.tsx:1421`).
5. **Geen zicht op wijzigingen van de ander**: geen historie/`editedBy` in de rij; server overschrijft `plan_data` zonder diff. Ander ziet wijzigingen pas na herladen.

## Beslissingen

- **Sync-model: betrouwbaar async** (geen realtime). Alle stappen slaan op in shared mode; andere persoon ziet wijzigingen na herladen of automatisch bij focus-terugkeer op het tabblad (+ handmatige Ververs-knop). Conflicten: last-write-wins (bewust geaccepteerd).
- **Wijzigingen zichtbaar**: server-side diff bij elke share-POST → `_lastChange` + `_activity` (cap 25) in `plan_data`; UI toont banner + activiteitenlijst in shared mode.
- **Identiteit**: eenmalige optionele naamvraag bij joinen ("Hoe heet je?"), bewaard in `sessionStorage` per token, meegestuurd als `editedBy`; leeg = "Reisgenoot". Geen account, naam vervalt met de code (30 dagen).

## Taken

### 1. API — server-side diff + `editedBy`
Bestanden: `app/api/reisplannen/share-pay/route.ts`, `app/api/reisplannen/share/[token]/route.ts`

- [ ] `POST /share/[token]`: body `{ plan_data, editedBy? }` accepteren. `editedBy` sanitizen (string, trim, max 40 tekens, default `'Reisgenoot'`).
- [ ] Vóór het overschrijven: diff bereken tussen opgeslagen `plan_data` (oud) en nieuwe `plan_data`. Server-eigen keys negeren: `_activity`, `_lastChange`, `_shareExpiresAt`, `shareToken`, `sharePaid`, `reisId`.
- [ ] Labelmap (NL) voor top-level velden, o.a.: `bestemming→Bestemming`, `vertrekLocatie`, `aankomstLocatie`, `startDatum`/`eindDatum`/`totaalNachten→Datums`, `gezelschap`, `aantalPersonen`, `aantalKinderen`, `huisdierenMee→Huisdieren`, `sfeer`, `voertuigType`, `gekozenHuurVoertuig→Voertuig`, `budgetNiveau`, `multiCountryLijst`, `gekozenRouteOptie`, `interessanteBezienswaardighedenKaart→Bezienswaardigheden`, `reisvoorzieningen`.
- [ ] `dagPlanningsLijst` apart: lengte veranderd → `"Dagplanning: X → Y dagen"`; zelfde lengte maar inhoud gewijzigd → `"Dagplanning aangepast"`. Alleen label opnemen als er echt een diff is.
- [ ] Diff-resultaat wegschrijven in opgeslagen `plan_data`: `_lastChange: { by, at, changes: string[] }` en `_activity` (nieuwste eerst, cap 25). Geen entry als `changes` leeg is (alleen heartbeat/herhaling).
- [ ] Clientpayload ontdoen van `_activity`/`_lastChange` vóór diff (server is leidend) — dit in de POST-handler doen, niet alleen client-side.
- [ ] `share-pay` POST: bij aanmaak `_activity: []` en geen `_lastChange` meesturen (of direct een "Reis aangemaakt" entry — voorkeur: leeg, eerste echte wijziging vult het).
- [ ] Dev-fallback (in-memory store) dezelfde `_lastChange`/`_activity`-logica laten volgen als Supabase-pad.

### 2. Pagina — betrouwbaar async + joinen + zichtbaarheid
Bestand: `app/reisplanner/page.tsx`

- [ ] **Autosave-guard repareren (shared mode)**: in shared mode óók opslaan als `dagPlanningsLijst` leeg is. Voorkom direct terugschrijven van de ongewijzigde initiële snapshot: vergelijk geserialiseerde payload met een `lastSyncedRef` en sla alleen op bij verschil.
- [ ] **Payload verbreden**: gedeelde payload = volledige `profiel` minus `username` en server-keys (`_activity`, `_lastChange`). Zelfde veldenset gebruiken in `initieerShareBetaling` (share-pay snapshot) voor consistentie.
- [ ] **`editedBy` meesturen**: naam uit `sessionStorage` (`rx_share_naam_<token>`) in elke share-POST; default `'Reisgenoot'`.
- [ ] **Refetch bij focus**: in shared mode op `window focus` + `document visibilitychange` (zichtbaar) een `GET /share/<token>` doen. Als server-`plan_data` verschilt van `lastSyncedRef`: mergen in `profiel` (alleen velden die server-side veranderd zijn t.o.v. laatste sync — geen lokale typ-in-progress overschrijven), `lastSyncedRef` bijwerken, en zo nodig toast/banner tonen op basis van `_lastChange` (onderdrukken als `by` == eigen naam).
- [ ] **Fouten zichtbaar maken**: `shareError` en `tokenFormatError` renderen als banner (in shared branch én intro-scherm). 410-melding ("Deel-link verlopen") uit API-`fout` tonen.
- [ ] **Ingelogde ontvangers toelaten**: code-invoerbox ook tonen als ingelogd (conditie `!ingelogdeUser` op `page.tsx:1189` verwijderen; `!isSharedMode && !authLoading && sharedTokenFromUrl === ''` behouden).
- [ ] **Auth-race afdichten**: als `sharedTokenFromUrl` aanwezig is, slaat auth-init de wholesale profiel-reset (`page.tsx:226`) over (alleen `username` zetten) en forceert de auth-listener geen `stap='intro'` meer in shared mode.
- [ ] **Naamvraag bij joinen**: na succesvolle shared load, als er geen naam in `sessionStorage` staat: kleine modal "Hoe heet je? (optioneel)" met Overslaan/Opslaan. Ook bewerkbaar via link in de shared-banner.
- [ ] **Shared-banner**: boven ChatWizard én ReisDashboard in shared mode: *"Je plant samen • Laatst aangepast door {by} • {relatieve tijd}: {changes}"* + knoppen **Ververs** en **Activiteit** (uitklapbare lijst uit `_activity`, max 25, tijd + wie + wijzigingen). Relatieve tijd als helper (geen extra dependency).
- [ ] **Startstap bepalen**: bij shared load naar de eerste onvolledige stap i.p.v. altijd `gezelschap` (gezelschap ingevuld → datums, etc.). Minimale compleetheidscheck per stap; fallback `gezelschap`.
- [ ] **Welkomstbericht seeden**: bij shared load met inhoud (bestemming of dagplanning aanwezig) één Rex-bericht in `berichten` zetten met samenvatting ("Je plant samen aan deze reis: {bestemming}, {datums}, {dagen} dagen. Laatste wijziging: ..."). Voorkom dubbele seeds bij re-renders (alleen zetten in de succes-handler van de loader).

### 3. ChatWizard — intro overslaan in shared mode
Bestand: `app/reisplanner/components/chatwizard.tsx`

- [ ] Nieuwe optionele prop `skipIntro?: boolean`.
- [ ] `introVoltooid` initialiseren met `!!skipIntro`; intro-effect (`chatwizard.tsx:780-789`) overslaan als `skipIntro` (geen typewriter-herhaling bij gevuld plan).
- [ ] `page.tsx` geeft `skipIntro` mee in shared branch als het geladen plan inhoud heeft.

### 4. Validatie

- [ ] `npx tsc --noEmit` schoon.
- [ ] Handmatig met twee browsersessies (eigenaar + incognito):
  1. Eigenaar maakt deelcode (intro én nieuwe ChatWizard-knop); ontvanger joint via codebox én via `?t=`-link (uitgelogd én ingelogd).
  2. Ontvanger vult gezelschap/datums in vóór enige dagplanning → herladen → wijzigingen behouden.
  3. Eigenaar verandert bestemming/personen → ontvanger ziet na tab-focus of Ververs: banner met juiste naam + velden; eigen wijzigingen triggeren geen eigen banner.
  4. Foute code (8 cijfers, onbekend) en verlopen code → zichtbare foutmelding.
  5. Activiteitenlijst toont opeenvolgende wijzigingen van beide personen (cap 25).
- [ ] Bestaande flows regressiecontroleren: persoonlijke reis (uitgelogd + ingelogd), Premium-limietbanner, share-modal met WhatsApp-link.

## Expliciet buiten scope

- Realtime live-sync, presence ("X is online"), chatgeschiedenis delen.
- Per-dag diff in de activiteitenlijst (alleen veldniveau + dagtelling) — eventuele fase 2.
- Optimistic locking/conflict-UI — last-write-wins blijft; server-diff documenteert achteraf wél wie wat als laatste opsloeg.
- Geverifieerde identiteit (naam is self-chosen, display-only).

## Risico's / aandachtspunten

- `_activity`/`_lastChange` in `plan_data` worden bij load in `profiel` gespread — strikt uit outgoing payloads houden (zie taak 1) om loops/opblazing te voorkomen.
- Focus-refetch mag nooit lokale ongesynchroniseerde wijzigingen overschrijven: alleen mergen wat server-side veranderde t.o.v. `lastSyncedRef`.
- Naam in `sessionStorage` is per tab/device; zelfde persoon in tweede tab = "Reisgenoot" tot naam opnieuw ingevuld — acceptabel voor async MVP.
