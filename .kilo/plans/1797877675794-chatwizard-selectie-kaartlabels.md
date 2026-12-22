# Verwijder NEXT_PUBLIC_HUUR_OPTIES_ZICHTBAAR + RoadXplorer-verhuurlisting

## Doel

De ongebruikte env-toggle `NEXT_PUBLIC_HUUR_OPTIES_ZICHTBAAR` én de volledige RoadXplorer-verhuurlisting achter **"Camper huren via RoadXplorer"** en **"Caravan huren via RoadXplorer"** verwijderen.

Behouden en ongewijzigd laten:
- Eigen camper / eigen caravan / eigen auto (inclusief camper- en caravantype-dropdowns en premium styling).
- Fly & Drive: keuze tussen huurcamper (`huur_camper`), huurauto (`huur_auto`) en huurcaravan (`huur_caravan`) ter plekke, met dezelfde titels/subtitels, ReX-teksten en route naar `tempo_budget` (zonder listing).
- Bestaande opgeslagen/gedeelde reizen met oude profielwaarden en labels (read-only fallbacks mogen blijven).

## Wat er verwijderd wordt

### 1. Env-toggle (`chatwizard/constants.ts`, `steps/VoertuigKeuzeStap.tsx`)

- `chatwizard/constants.ts`: verwijder `HUUR_OPTIES_ZICHTBAAR` (commentaar + declaratie) en de export ervan.
- `steps/VoertuigKeuzeStap.tsx`: verwijder de import en de `if (!HUUR_OPTIES_ZICHTBAAR ...)`-regel in de filter.
- Filter daarna als volgt:
  - `reisStijl === 'fly_drive'` → `huur_camper`, `huur_auto`, `huur_caravan` (ongewijzigd).
  - anders → alleen `eigen_camper`, `eigen_caravan`, `eigen_auto` (de opties `huur_camper`, `huur_caravan` en `huur_auto` worden voor een gewone rijvakantie niet meer getoond).
- De opties-array mag de huurtypes blijven bevatten voor de fly-drive-flow; de bestaande titel/subtitels voor fly-drive en alle `selectieKaartClass`-styling blijven exact gelijk.

### 2. Verhuurlisting in `steps/VoertuigDetailsStap.tsx`

- Verwijder de volledige rental-branch:
  - `huurVoertuigVoorkeurVeld`
  - max-afstand-slider + `herlaadVoertuigen`-event
  - "Beschikbare voertuigen & voertuig Match-Score van ReX"-header
  - laadmelding, lege-state-melding, voertuigkaarten, match-detailknop, "Kies"-knop, "Laad meer voertuigen"
- Behoud de `else`-branch met de eigen camper/caravan dropdowns, "Gekozen:"-chip en bevestigknop exact (zelfde premium klassen en teksten).
- Verwijder de niet meer gebruikte props uit `VoertuigDetailsStapProps`: `huurVoertuigVoorkeurVeld`, `totaalReizigers`, `voertuigenLaden`, `geschikteVoertuigen`, `aantalVoertuigenGetoond`, `voertuigLijstSleutel`, `setVoertuigPaginering`, `setMatchDetailVoertuig`, `setPendingVoertuig`, `setShowMatchWarning`.
- Verwijder ongebruikte imports (`Link`, `MapPin`, `Users`, `Info`, `PREMIUM_PANE_CLASS`, `selectieKaartClass`, `React`-type, `setProfiel`/`profiel` alleen als ze nergens meer nodig zijn; `profiel` blijft nodig voor `profiel.voertuigType`).
- Legacy-fallback voor bestaande profielen met een niet-fly-drive `huur_camper`/`huur_caravan` die nog op `voertuig_details` staan:
  - Toon een compacte premium melding (zelfde kaartstijl) dat de RoadXplorer-huurlisting niet meer beschikbaar is, met een knop "Terug naar voertuigkeuze" die naar `voertuig_keuze` gaat.
  - Zo'n profiel moet niet in een lege stap belanden; bestaande `gekozenHuurVoertuig`-data in review/dashboard blijft read-only werken.

### 3. `ChatWizard.tsx` opschonen

- Verwijder imports en rendering van `MatchDetailModal` en `MatchWarningModal`; verwijder beide bestanden `steps/MatchDetailModal.tsx` en `steps/MatchWarningModal.tsx` (geen andere importeurs).
- Verwijder props `voertuigenLaden` en `intelligenteVoertuigen` uit destructuring en uit `ChatWizardProps` (`types.ts`).
- Verwijder rental-states: `showMatchWarning`, `pendingVoertuig`, `matchDetailVoertuig`, `voertuigPaginering`.
- Verwijder `isHuurCamperOfCaravan` + `huurVoertuigVoorkeurVeld` (het hele "Welk comfortniveau..." + "Eigen voorkeuren"-blok) en de daarmee samenhangende `HUUR_VOERTUIG_LUXE_OPTIES`-import/constante/export.
- Verwijder afgeleide listingvariabelen: `geschikteVoertuigen`, `voertuigLijstSleutel`, `aantalVoertuigenGetoond` en `totaalReizigers` als die na het verwijderen nergens anders meer in `ChatWizard.tsx` gebruikt worden (controleren met tsc noUnused).
- `handleKiesVoertuig`:
  - Behoud de fly-drive-tak (`isFlyDriveHuur`) met exact dezelfde ReX-teksten en overgang naar `tempo_budget`.
  - Behoud de eigen camper/caravan/auto-tak exact (camper/caravan → `voertuig_details`, eigen auto → `tempo_budget`).
  - Verwijder de niet-fly-drive huurbranches (`huur_camper`, `huur_caravan`, `huur_auto`-else-tak) die alleen de listing startten.
- `handleBevestigVoertuigDetails`:
  - Behoud de validatie en ReX-teksten voor `eigen_camper` en `eigen_caravan` exact.
  - Verwijder de rental-variabelen/branches (`gekozenHuurVoertuig`, `huurVoertuigTerPlekke`, `bestemming`) en de bijbehorende berichtvarianten.
- `vorigeStapVoor`: `voertuig_details` hoort alleen nog bij `eigen_camper` en `eigen_caravan`; haal de huurvoorwaarde uit `heeftDetails`.
- Pas de `VoertuigDetailsStap`-props in de render aan op de nieuwe interface.
- Verwijder de `MatchDetailModal`/`MatchWarningModal`-JSX onderaan de stapzone.
- `huur_camper`, `huur_caravan`, `huur_auto`, `gekozenHuurVoertuig`, `huurVoertuigTerPlekke`, `verwachtLuxeNiveau`, `voertuigEigenVoorkeuren`, `maxAfstandVerhuurder` niet uit types/sanitizers/review/journey-preview halen: die blijven nodig voor fly-drive, oude opgeslagen reizen en de planning-API.

### 4. `app/reisplanner/page.tsx` opschonen

- Verwijder de rental-matchscore-state en -effecten:
  - `dbVoertuigen`/`setDbVoertuigen`, `voertuigenLaden`/`setVoertuigenLaden`, `voertuigReloadTrigger`/`setVoertuigReloadTrigger`
  - `intelligenteVoertuigen`, `matchScoresLaden`, `matchScoreProfiel`
  - de `useEffect` die `/api/rex` met `actie: 'bereken_matchscores'` aanroept
  - de `herlaadVoertuigen`-eventlistener
- In `initData`: verwijder alleen het `supabase.from('voertuigen')`-queryblok en de bijbehorende `setVoertuigenLaden`-aanroepen; auth-init, `setAuthLoading`, profielreset en shared/reiscode/prefill-logica blijven exact staan.
- Verwijder `voertuigenLaden={matchScoresLaden}` en `intelligenteVoertuigen={intelligenteVoertuigen}` bij beide `<ChatWizard ... />`-instanties.
- `ReisProfiel`-velden en `VoertuigKeuzeType` niet aanpassen (fly-drive en oude profielen).

### 5. API/constanten opruimen

- `app/reisplanner/components/chatwizard/constants.ts`: verwijder `HUUR_OPTIES_ZICHTBAAR` en `HUUR_VOERTUIG_LUXE_OPTIES` + exports; laat alle overige constanten staan.
- `app/api/rex/route.ts`:
  - Verwijder de `if (actie === 'bereken_matchscores') { ... }`-handler alleen als `rg "bereken_matchscores"` bevestigt dat er geen andere callers zijn (naast de verwijderde page-useEffect).
  - Verwijder helpers die uitsluitend door die handler worden gebruikt (eerst met rg controleren).
  - Laat de hoofdplanning-prompt en alle andere acties (plannen, chat, etc.) ongewijzigd.
- De bestaande `/voertuigen`-pagina en `reisdashboard`-reserveringsweergave niet aanraken; die staan los van deze wizardlisting.

## Validatie

- `rg "HUUR_OPTIES_ZICHTBAAR|NEXT_PUBLIC_HUUR_OPTIES_ZICHTBAAR|intelligenteVoertuigen|matchScoresLaden|MatchDetailModal|MatchWarningModal|herlaadVoertuigen"` geeft in de wizard/page geen actieve code-referenties meer (alleen eventueel in oude plandocumentatie).
- `npx tsc --noEmit` (incl. `--noUnusedLocals --noUnusedParameters` controleren op nieuwe ongebruikte imports/props).
- `npm run build`
- Handmatige rooktest:
  1. **Rijvakantie**: voertuigkeuze toont alleen Eigen camper, Eigen caravan, Eigen auto; geen "Camper huren via RoadXplorer"/"Caravan huren via RoadXplorer".
  2. **Eigen camper/caravan**: `voertuig_details` toont de premium type-dropdown, "Gekozen:"-chip en bevestigknop; geen netwerkrequest naar matchscores/voertuigen; ReX-tekst en route naar tempo & budget ongewijzigd.
  3. **Eigen auto**: gaat direct door naar tempo & budget.
  4. **Fly & Drive**: toont Camper, Auto, Caravan met dezelfde titels/subtitels; keuze gaat direct naar tempo & budget; ReX-tekst en `huurVoertuigTerPlekke` ongewijzigd.
  5. **Legacy profiel** met `voertuigType: 'huur_camper'` (niet-fly-drive) en stap `voertuig_details`: toont de nette melding met "Terug naar voertuigkeuze", geen lege kaart/crash.
  6. **Samen plannen**: bestaande shared sessie laadt, pen/step-sync en bevestigingen werken; verwijderde props veroorzaken geen fout in beide ChatWizard-instanties.
  7. Premium look van de overgebleven voertuigkaarten en dropdowns is identiek.
