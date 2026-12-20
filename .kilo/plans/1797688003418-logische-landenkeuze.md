# Verbeterronde ChatWizard + Reisdashboard (13 punten)

## Besluiten & aannames
- Geen nieuwe wizardstappen; alleen bestaande stappen/flow aanpassen.
- ReX-uitleg ("Waarom deze route?" + onderbouwing) verdwijnt volledig uit de UI; oude opgeslagen velden (`routeKernzin`, `routeRedenen`) blijven onschadelijk en worden niet meer gegenereerd.
- Max rij-uren: beide velden zijn verplicht en moeten `> 0` zijn; defaults worden 6 en 2.
- Praktische tips blijven een onderhouden statische dataset (geen AI-hallucinaties); seizoensgebonden tips worden gefilterd op de reismaanden.
- Budget & kosten splitser is een Premium-feature (EUR-only, geen meerdere valuta). Data leeft in `profiel.reisbudget` (plan_data) en synchroniseert mee met gedeelde en opgeslagen reizen.
- "Terug naar overzicht" in de wizard wordt "Vorige vraag"; de dashboard-tab blijft de enige route terug naar het dashboard.

## 1. ChatWizard

### 1.1 Flikkering live reisverslag bij bevestigen bestemming/datum (punt 1)
- Oorzaak: `journeyData` in `chatwizard.tsx:736` hangt af van het hele `profiel`-object; bij elke bevestiging wijzigen meerdere velden, waardoor `routeCoords`/stops een nieuwe referentie krijgen. `LiveKaart` maakt daardoor nieuwe leg-keys/`divIcon`s, herstart route-tekenanimaties en de camper-fade; `fitBounds` draait opnieuw.
- Aanpassingen:
  - Bouw `journeyData` op een stabiele signatuur (`useMemo` met alleen kaart-relevante velden: bestemming, meerlanden, datums, voertuig, vertrek/eindpunt, gekozen landen, dagplanning; niet het hele profiel).
  - Debounce geocoding-resultaten (`geocodeBestemming`, `geocodeReisStart`) en werk de preview pas bij wanneer de waarde stabiel is; bewaar de vorige route tijdens het bevestigen.
  - In `live-kaart.tsx`: stabiele React-keys per leg (index/waypoint-id i.p.v. coördinaten), herstart `lo-polyline`/`rex-route-camper` alleen wanneer de waypoint-sequentie echt verandert; `fitBounds` alleen bij gewijzigde route-signatuur; geen `rexMedalIn`/pulse-reset bij dezelfde stops.
  - In `rex-live-journey.tsx`: geen remount/animatiereset op data-updates; de `key={toonGeneratieScherm ? ...}` alleen wijzigen bij echte overgang preview ↔ generating.
  - `toonGeneratieScherm` alleen true bij daadwerkelijk gestarte generatie (ref/flag), nooit door een kortstondige presence/status-flip.

### 1.2 "Terug naar overzicht" → terug naar vorige vraag + aangepaste tekst (punt 2)
- Oorzaak: back-knop in `chatwizard.tsx:2273` zet `stap='overzicht_afronding'`; in `page.tsx` rendert dat `ReisDashboard`, dat bij lege dagplanning de loadingkaart ("ReX is je reis ... aan het plannen") toont.
- Aanpassingen:
  - Geef `returnToStap` expliciete betekenis (`'genereren_klaar' | 'overzicht_afronding' | null`, default `null`); toon de back-knop alleen wanneer de gebruiker vanuit review of dashboard aan het wijzigen is.
  - Knoplabel: **"← Vorige vraag"**. Actie: bepaal de vorige relevante stap in wizardvolgorde (sla `voertuig_details` over wanneer niet van toepassing, bijv. eigen auto; respecteer fly_drive-flow) en `setStap(prevStep)`.
  - ReX-chat aanvullen: bij teruggaan een korte ReX-boodschap typen met de aangepaste vraag/context voor die stap (helper `vorigeVraagTekst(stap, profiel)`), via de bestaande typewriter; niet de oude bevestigingstekst laten staan.
  - Nooit `overzicht_afronding` forceren zonder bestaande `dagPlanningsLijst`; `dagPlanningsLijst` niet wissen bij in-edit gaan. In gedeelde modus `stap_wijziging` broadcasten zoals gebruikelijk.

### 1.3 Typewriter vóór laatste formulier + tekstwijziging (punt 7)
- Wijzig in `STAP_CONTEXT.genereren_klaar.vraag` en in de ReX-samenvatting (`chatwizard.tsx:1685`) "Jullie reisbrief is compleet" naar **"Jullie wensen zijn compleet"**.
- Toon het formulier (`stap === 'genereren_klaar'`) pas als de typereeks volledig klaar is:
  - Huidige `startTypeAnimatie` wacht wel, maar `finaliseerTypAnimatie` kan door andere events/klikken direct doorspringen. Voeg een expliciete `typingVoltooidVoorStap`-state of `laatsteTypeVoltooid`-flag toe en render de stap-body pas bij `stap === 'genereren_klaar' && typingVoltooid`.
  - Blokkeer `finaliseerTypAnimatie`-sprong naar `genereren_klaar` bij willekeurige re-renders; laat alleen voltooiing van de interval of expliciete skip de stap openen. De "Bevestig tempo"-knop disablen zolang `rexTypt` loopt om dubbele klikken te voorkomen.
  - Zorg dat de donkere stap-header (vraag) pas wisselt na voltooiing, of toon tijdens typen nog de vorige stap-header.

### 1.4 Max rij-uren verplicht > 0 (punt 6)
- `DEFAULT_PROFIEL` in `page.tsx:747-748`: zet defaults op `maxRijUrenHeenreis: 6`, `maxRijUrenOpBestemming: 2` (niet 0).
- `AantalStapper` (`chatwizard.tsx:91`): verwijder elke `|| 6`/`|| 2`-maskering bij weergave; toon foutstatus (rode rand + melding "Moet groter zijn dan 0") wanneer een geladen/oud profiel `<= 0` heeft; knoppen clampen op bestaande min (heenreis 4, op bestemming 1) of min 1; waardes blijven `> 0`.
- Validatie in `handleBevestigTempoBudget` (`chatwizard.tsx:1669`) en `eersteOnvolledigeStap` (`page.tsx:234`): blokkeer en toon toast "Vul een geldig aantal rij-uren groter dan 0 in" als een van beide niet `> 0` is; neem beide velden mee in `compleetheid` en snapshot-/shared-validatie.
- Controleer API-fallbacks (`|| 6`, `|| 2`) in `app/api/rex/route.ts` en vervang door gevalideerde waarden.

### 1.5 Budgetindicatie: gekozen budget in kleine tekst (punt 8)
- In de reviewmodal (`chatwizard.tsx:3961-3978`) onder het indicatiebedrag een kleine regel tonen:
  - `Gekozen: Campings Comfort (€75–€150 p.d.) · Hotels Comfort (€90–€150 p.d.)` (alleen de actieve keuzes; bij "geen campings/hotels" respectievelijk weglaten).
- Centraliseer de ranges in een helper (bijv. `lib/budget.ts` of bestaande constanten) zodat `reviewCampingBand`, `reviewHotelBand` en dashboard `budgetBand` dezelfde bedragen gebruiken.
- Ook tonen wanneer `reviewNachten` 0 is (dan zonder totaalbedrag maar met gekozen niveau).

### 1.6 Voertuig-aandachtspunten op basis van gekozen type (punt 9)
- Herschrijf `reviewVoertuigWaarschuwingen` (`chatwizard.tsx:1946-1965`):
  - Verwijder de melding "Vul hoogte en lengte in..." wanneer die gegevens niet bekend zijn.
  - Gebruik het gekozen type (`profiel.voertuigType`, `camperType`, `caravanType`, `gekozenHuurVoertuig`) voor typegerichte tips, o.a.:
    - `eigen_auto`/`huur_auto`: stedelijk parkeren, milieuzones, tol, geen hoogte-/lengtebeperking; bij `fly_drive`: lokaal rijbewijs/internationaal rijbewijs, bagage.
    - `buscamper`: smalle bergwegen/parkeren, hoogte- en breedteborden, stedelijke centra.
    - `alkoof`/`half integraal`/`integraal`: lengte/hoogte-aandacht bij campings/oude kernen, spiegels, doorrijhoogte.
    - Caravan (`vouwwagen`/`mini`/`standaard`): trekgewicht auto, hellingen/bergpassen, snelheid, ferry/tol, extra spiegels.
    - `huur_camper`/`huur_caravan`: huurvoorwaarden, borg/verzekering, inleverlocatie; alleen concrete afmetingen als `gekozenHuurVoertuig` die heeft.
  - Voeg dimensiespecifieke waarschuwingen alleen toe als de gebruiker of het gekozen huurvoertuig écht hoogte/lengte/gewicht heeft ingevuld (bestaande checks behouden).
  - Zorg dat dezelfde punten die naar ReX gaan overeenkomen met wat getoond wordt.

## 2. Reisdashboard

### 2.1 Reisvoortgang rechts positioneren (punt 3)
- In `reisdashboard.tsx:2319-2350` de voortgangsblokken niet meer over de volle breedte laten lopen: houd de "Nog X dagen tot vertrek"-chip links en zet het voortgangsblok rechts met een begrensde breedte (`ml-auto w-full sm:w-[320px]`), tekst + balk bij elkaar; op mobiel volle breedte onder de chip. Verwijder de lege ruimte tussen label en balk.

### 2.2 ReX-uitleg / onderbouwing verwijderen (punt 4)
- Verwijder het complete blok `ReX-uitleg — Waarom deze route?` en `Bekijk de onderbouwing van deze route` uit `reisdashboard.tsx` (regels ~2585-2845), inclusief `genereerRouteVerhaal`, `routeKernzin`, `routeRedenen`, `routebriefMeta`, `rex-routebrief-row`-CSS en bijbehorende imports/state.
- Stop met het genereren/opslaan van nieuwe `routeKernzin`/`routeRedenen`: verwijder instructie 13/14 en schema-velden uit `app/api/rex/route.ts`, en de `route_verhaal`-actie; laat bestaande profielvelden ongebruikt. Verwijder de bijbehorende merge-regels in `page.tsx` en `mijn-account/mijn-reis/page.tsx` (of laat ze ongebruikt zonder UI).

### 2.3 Premium knoppen onder ReX-chat (punt 5)
- `rexchat.tsx`:
  - Suggestiechips (regels 130-145): premium pills met gouden Sparkles-icoon in navy capsule, subtiel glas/gradient randje, hover-lift + schaduw, focus-ring, active-scale; disabled-state gedimd. Houd labels kort en leesbaar op smalle panelen.
  - Invoerbalk (147-171): afgeronde `rounded-2xl` input met zachte focus-ring en glasachtige achtergrond; gouden gradient verstuurknop (`bg-gradient-to-br from-[#E9C16F] to-[#D6A23A]`, navy icoon), 40px hit-area, disabled-state.
  - Inline variant container (174-186): premium rand/schaduw, eventueel dunne gouden accentlijn en nette scheiding tussen berichten, suggesties en input.

### 2.4 Routekaart-legenda compleet maken (punt 12)
- Introduceer een gedeelde marker-registry (bijv. in `interactievekaart.tsx` of `lib/kaartmarkers.ts`) met per type: id, label, icoon/kleur, categorie, zichtbaarheid/toggle. Gebruik deze registry voor zowel de `divIcon`-pins als beide legendes (desktop/zwevend paneel en dashboardlegend).
- Zorg dat alle aanwezige markertypes in de legenda staan: start, dagstop, bestemming, camping, highlight gepland, highlight beschikbaar, tankstation, supermarkt, ferry, campingsuggestie, camperplaats (en eventuele dagselectie-indicator). Toon tellingen en dezelfde premium pin-miniaturen als op de kaart.

### 2.5 Voortgangsbalk animeren tijdens AI-genereren (punt 10)
- Maak één gedeelde `GenerationProgress`-component voor:
  - `rex-live-journey.tsx` (generating-overlay): bestaande `.rex-planning-progress`/shimmer animatie behouden en fasen laten wisselen; zorg dat de animatie niet door `key={generatieFase}` opnieuw flitst.
  - `reisdashboard.tsx` empty-state loadingkaart (`if (dagLijst.length === 0)` rond 1980-2071): voeg dezelfde geanimeerde voortgangsbalk + shimmer + fase/`poging X`-status toe onder de bestaande dots/tekst; toegankelijk (`role="progressbar"` / `aria-live`).
- Animaties in `globals.css` centraliseren en respecteer `prefers-reduced-motion` (statische balk).

## 3. Praktische tips uitbreiden + seizoensfilter (punt 11)
- Breid `lib/landtips.ts` uit:
  - Nieuwe categorieën: `winteruitrusting` (winterbanden/kettingen), `rijbewijs` (incl. internationaal rijbewijs), `geld` (valuta, pinnen, creditcard, fooien), `verkeersregels` (snelheid, alcohol, voorrang), `documenten` (paspoort/ID geldigheid, verzekering, EHIC), `gezondheid` (vaccinaties/medicatie/water), `noodnummer`, `stroom` (stekkertype/spanning), `internet` (EU-roaming/eSIM/lokale sim), `taal` (begroetingen/beleefdheid/fooiencultuur). Bestaande categorieën (`tol`, `milieu`, `overnachten`, `brandstof`, `seizoen`, `huisdier`, `uitrusting`) behouden.
  - Vul tips aan voor alle landen uit `WORLD_DESTINATIONS` (Europa gedetailleerd; overzeese landen via accurate basis + regio-specifieke aanvulling); fallback blijft generiek.
  - Voeg optionele `maanden?: number[]` (1-12) of `seizoen`-tag toe aan tips. Nieuwe helper `getLandTips(land, { maanden })` filtert: niet-seizoensgebonden tips altijd; seizoenstips alleen als de reismaanden overlappen. Zonder bekende datums (flexibel zonder startdatum) geen seizoensgebonden tips tonen.
- In `reisdashboard.tsx`:
  - Leid reismaanden af uit `startDatum`/`eindDatum` (inclusief beide maanden; bij jaarwisseling beide jaartallen) of actieve dag-datum; val terug op `null` bij onbekend.
  - Toon in het tips-paneel onder de kaart de tips met passende iconen voor nieuwe categorieën, gegroepeerd/gesorteerd op relevantie (profiel: huisdieren, camperhoogte, hotel/camping, reisstijl), maximaal 4 zichtbaar + "Toon alle tips (N)"-toggle. Behoud landentabs, bijgewerkt-datum en bronvermelding/disclaimer.

## 4. Premium feature: reisbudget & kosten splitser (punt 13)
- **Data (in `profiel.reisbudget`, meegaat in plan_data, share-sync en reiscode-opslag):**
  ```ts
  type Reisbudget = {
    totaalBudget?: number | null;          // optioneel ingesteld reisbudget (EUR)
    deelnemers: string[];                  // namen; default leeg of uit share-deelnemers
    kosten: Array<{
      id: string;
      omschrijving: string;
      bedrag: number;                      // > 0, 2 decimalen
      categorie: 'brandstof'|'camping'|'hotel'|'eten'|'tol'|'veer'|'activiteit'|'overig';
      betaaldDoor: string;                 // deelnemersnaam
      gedeeldMet: string[];                // default alle deelnemers
      datum?: string;                      // optioneel
      dagIndex?: number;                   // optioneel
    }>;
  };
  ```
- **Helpers (nieuw `lib/reisbudget.ts`):**
  - Normaliseren/valideren (bedragen afronden op centen, lege/negatieve bedragen weigeren, onbekende deelnemers weren).
  - `berekenSaldoPerDeelnemer` (betaald − aandeel) en `berekenMinimaleOverdrachten` (greedy settle-up: wie betaalt hoeveel aan wie).
  - Categorie-totalen en besteding vs totaalBudget.
- **UI (in `reisdashboard.tsx`, Premium-gated):**
  - Toegang: knop/kaart "Budget & kosten splitser" bij de bestaande Kosten & budget-modal of in de actiebalk; voor niet-premium een locked premium-kaart met gouden badge + "Upgrade €10"-knop (gebruik `onUpgrade`; zorg dat `page.tsx` dashboard ook `isPremium` en `onUpgrade={handleUpgradePremium}` doorgeeft, nu ontbreken die props daar). In gedeelde modus: editors mogen wijzigen, viewers alleen lezen (ofzelfde lock-regels; vastleggen in implementatie).
  - Modal met twee secties/tabs:
    1. **Overzicht:** totaalbudget invoeren, voortgangsbalk (uitgegeven vs budget), categorietotalen, knop "Gebruik schatting uit kostenoverzicht" (voegt brandstof/camping als conceptkosten toe, niet automatisch dubbel).
    2. **Kosten & verdelen:** deelnemers beheren (toevoegen/hernoemen/verwijderen met waarschuwing als er kosten aan hangen; namen importeren uit gedeelde deelnemers indien beschikbaar), kosten toevoegen/bewerken/verwijderen, per kostenpost betaler + deelnemersselectie (standaard iedereen), daarna "Wie betaalt wie"-overzicht met minimale overdrachten.
  - Styling in dezelfde premium modaltaal (navy header, gouden accenten, `rounded-2xl`, duidelijke empty states).
  - Opslaan via bestaande `setProfiel`/plan_data-opslag en share-sync; in `/reisplanner` gebruiker wijzen op bestaande Opslaan-actie of autosave-hook hergebruiken; in mijn-reis werkt bestaande `updatePlanData`.
- **Buiten scope:** meerdere valuta/wisselkoersen, echte betaalintegraties/transacties, bonnetjes-OCR, notificaties.

## 5. Validatie
- `npx tsc --noEmit` schoon.
- Playwright-tests (bestaande temp-harness op poort 3000):
  - Wizard: bevestig bestemming + datums → geen flikker/remount van route/camper (element-handles/animatie blijven, geen opacity-flash); "Vorige vraag" gaat naar vorige stap, toont aangepaste ReX-vraagtekst en crasht niet naar dashboard-loading.
  - Laatste stap: formulier verschijnt pas na volledige typewriter; kop/tekst "Jullie wensen zijn compleet"; dubbele klik tijdens typen blokkeert niet.
  - Max rij-uren: 0/leeg blokkeert met melding; defaults 6/2; aanpassen werkt en blijft na reload.
  - Review: gekozen budget staat in kleine tekst; voertuigpunten passen bij gekozen type (eigen auto vs camper vs caravan vs huur) zonder "vul lengte in"-melding.
  - Dashboard: geen ReX-uitleg/onderbouwing; voortgang rechts begrensd; ReX-chat-buttons premium; legenda bevat alle markertypes; loading- en generating-scherm tonen bewegende voortgangsbalk.
  - Tips: nieuwe categorieën zichtbaar; winterbanden/kettingen alleen bij wintermaanden (bv. reis in januari), niet in juni; zonder datums geen seizoenstips.
  - Budgetsplitser: premium lock voor free user + upgradeknop; premium user kan deelnemers/kosten toevoegen, saldi en minimale overdrachten kloppen (bv. 3 personen, één betaler); data overleeft reload en verschijnt in gedeelde reis.
- `git status` controleren en pas committen/pushen na akkoord van de gebruiker (tenzij expliciet gevraagd).
