# Plan: 1-op-1 live spiegelen van wizardkeuzes + directe conflictpopup

Datum: 2026-12-15 · Locatie: `app/reisplanner/` + share-API
Vervangt de concept-preview/strip uit ditzelfde plan (geïmplementeerd in `28f9dee`).
Build-fix (§1) en camper-fix (§2) uit de vorige versie zijn af en blijven staan;
dit plan vervangt uitsluitend §3 (concept-preview). Besluit gebruiker: **laatste klik
wint**, knoppen altijd 1-op-1 gelijk tussen gebruikers, foutpopup direct bij een
afwijkende klik (i.p.v. pas bij "Verder"). Geen strip/draft meer.

## Besluiten

1. **Elke klik synct direct** (bestaande autosave 300 ms): alle schermen tonen dezelfde
   keuze. "Laatste klik wint" — er is geen lock.
2. **Error bij divergentie**: overschrijft een reisgenoot een veld dat ik <15 s geleden
   zelf klikte met een andere waarde, dan verschijnt direct de bestaande conflict-popup
   (chatwizard) met beide keuzes. Via bestaande resolvers:
   - "Behoud mijn keuzes" → mijn waarde wordt opnieuw gesynct (autosave was geblokkeerd
     zolang de popup open is en loopt direct door na sluiten).
   - "Gebruik keuzes van …" → hun waarde geldt.
   Resolvers **stappen niet meer door** naar de volgende stap (geen `gaVerder()`).
3. **Vrije tekst uitgezonderd van instant-apply**: `specifiekeWensen`, `vertrekLocatie`,
   `aankomstLocatie` syncen wel debounced, maar overschrijven nooit while focused/dirty
   (bestaande `TEKST_VELDEN`-guard blijft). Knoppen/selects/kalender spiegelen instant.
4. **Wizardstap blijft per gebruiker** (aanwezigheidsbanner toont waar anderen zijn);
   "1-op-1 gelijk" geldt voor keuzes, niet voor navigatie.
5. **Stapbevestiging blijft bestaan** voor quorum/stapchips (`_stepConfirmations`),
   maar gate't de veldwaarden niet meer.
6. **Strip en drafts verdwijnen volledig** (client-effect, strip-UI, prop). Server-draft-
   plumbing mag dormant blijven; de `DRAFT_VELDEN`-uitbreiding uit `28f9dee` wordt teruggedraaid.

## Huidige gronden (na 28f9dee)

- `page.tsx`: autosave pulseert `GEGEVENIS_VELDEN` met baseline (≈r.1134) → kliks bereiken
  de server niet zonder bevestiging; `mergeRemotePlan` bewaakt alleen die 12 velden
  (detectie r.757-781, apply-guard r.790-794) en TEKST_VELDEN-dirty.
- Server `bouwOpgeslagenPlan` weigert kernveld-wijzigingen zonder `stepConfirmation`.
- Conflict-popup + resolvers bestaan (`chatwizard.tsx` ≈r.927-990, render ≈r.1704);
  autosave blokkeert zolang `conflictData` open is (`page.tsx` ≈r.1169).

## Taken

### 1. `app/reisplanner/page.tsx`
1. **Autosave-pulsing eruit**: verwijder de baseline-substitutie voor `GEGEVENIS_VELDEN`
   in het shared-autosave-effect (profiel gaat ongewijzigd mee). Behoud: serialized-guard,
   `conflictData`-blok, `sharedGestart`-gate, 300 ms debounce.
2. **Kliklog**: nieuwe `klikLogRef` (`Record<veld, {ser: string, at: number}>`) + klein
   effect op `profiel`: voor elk veld in keuzelijst dat afwijkt van de baseline
   (`lastSyncedRef`), log `{canoniekStringify(waarde), Date.now()}`.
   Hernoem `DRAFT_VELDEN_CLIENT` → `KEUZE_VELDEN` (zelfde lijst; wordt nu gebruikt voor
   kliklog + conflict-detectie) en verwijder `alsPreviewWaarde` + draft-effect.
3. **`mergeRemotePlan` verbreden**:
   - Conflict-detectie over álle `KEUZE_VELDEN`: `serverChanged && remote != local &&
     kliklog[veld] vers (<15 s) && kliklogSer != canoniek(remote)` → conflict-entry
     (bestaande `conflictVelden`-structuur; `VELD_LABELS` uitbreiden naar alle velden —
     labels overnemen uit chatwizard-`CONCEPT_LABELS`; `formatWaarde` speciaal geval:
     `gekozenHuurVoertuig`-object → `title` i.p.v. `[object Object]`).
   - Apply-loop: verwijder de `GEGEVENIS_VELDEN`-keep-local guard; behoud lokale waarde
     alleen voor velden in het zojuist gedetecteerde conflict (popup beslist).
     `TEKST_VELDEN`-guard ongewijzigd.
4. **Opruimen**: verwijder draft-effect, `conceptenVanAnderen`-memo en de prop naar
   ChatWizard, en de `GEGEVENIS_VELDEN`-constante (+ bijbehorend commentblok).
   `_participants`-presence (banner/lobby) blijft intact.

### 2. `app/reisplanner/components/chatwizard.tsx`
1. Verwijder het concept-strip-blok (≈r.1630) en de `conceptenVanAnderen`-prop;
   verwijder nu ongebruikte `CONCEPT_LABELS`/`formatConceptWaarde`.
2. Resolvers (`behoudMijnKeuzes`/`neemOverVanAnder`): verwijder de `gaVerder()`-aanroep;
   alleen profiel zetten + popup sluiten. (Kliklog verloopt vanzelf na 15 s; na
   "overnemen" is lokaal == remote, dus geen her-popup.)

### 3. `app/api/reisplannen/share/[token]/route.ts`
1. Verwijder in `bouwOpgeslagenPlan` de veldprotectie-branch voor `CORE_CONFIRM_FIELDS`
   (kernvelden uit de payload winnen nu altijd). Behoud: stapbevestigings-boekhouding
   (`_stepConfirmations`/`_fieldConfirmations`) en mismatch-berekening (wordt inert).
2. Draai `DRAFT_VELDEN` terug naar pre-`28f9dee` (`CORE_CONFIRM_FIELDS` + `specifiekeWensen`);
   draft-sanitization blijft dormant bestaan.

## Validatie

1. `npm run build` groen (incl. TS + prerender; kliklog gebruikt `Date.now()` alleen in effects).
2. Twee tabs, zelfde deelcode, gate open:
   - A klikt "Gezin" → B ziet binnen ~1 s "Gezin" geselecteerd; **geen strip**.
   - A klikt "Gezin", B klikt binnen seconden "Stel" → de verliezer krijgt de conflict-popup
     met beide waarden; "Behoud mijn keuzes" zet mijn waarde op beide schermen neer,
     "Gebruik hun keuze" neemt de andere over. Knoppen daarna weer 1-op-1 gelijk.
   - Datums (kalender) en budget/tempo/voertuig-keuzes spiegelen instant.
   - Tekstveld: beiden typen tegelijk → geen caret-verschuiving; na blur/debounce gelijk.
   - "Verder" + generatie-quorum met 2 tabs blijft werken.
   - Stale tab: tab offline klikken, andere tab bevestigt anders, tab online → geen stille
     clobber van bevestigde stand zonder popup (behoudens restrisico hieronder).
3. Solo (niet-gedeeld): wizardgedrag ongewijzigd; `view`-rol stuurt niets (403 blijft).

## Risico's / bewust geaccepteerd

- **Verspringen bij gelijktijdig klikken** (het oude v1-probleem) keert deels terug;
  mitigatie = conflict-popup direct bij de klik + autosave-blokkade zolang popup open is.
- **Offline tab** kan bij terugkeer verouderde profielwaarde pushen (server accepteert
  nu alles). Focus/visibility-refresh (`verversGedeeldeReis`) bestaat al; restrisico
  bewust geaccepteerd — server-timestamps/locks zijn buiten scope.
- `stapMismatch`-banner wordt inert maar blijft staan (harmless); verwijderen kan later.
