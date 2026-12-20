# Homepage redesign volgens ReX-referentieontwerp

## Doel
De homepagina (`app/page.tsx`) visueel en functioneel vernieuwen naar het aangeleverde referentieontwerp: full-bleed hero met `/homepage background.webp`, donkere overlay, serif-headline, voertuigtabs, ReX-zoekbalk, floating route-cards/pins, donkere featurebalk en een duidelijke optie om met een reiscode/deelcode een bestaande reis te openen.

## Belangrijkste beslissingen
- **Achtergrond**: gebruik de bestaande `public/homepage background.webp` (controleren of dit exact de aangeleverde afbeelding is; zo nodig vervangen). Houd de bestaande padnaam of hernoem naar `public/homepage-background.webp` en werk alle verwijzingen bij (o.a. `app/page.tsx`).
- **Header**: wit/zeer lichte gradient met blur en dunne bottom-border. Bestaande functionaliteit (auth, mobiel menu, feature-flag links) behouden. Navigatie-labels afstemmen op ontwerp: Home, Reisplanner (ReX) AI, Populaire routes, Hoe het werkt, Over ons; zoek-icoon en favorieten behouden.
- **Hero**: full-bleed afbeelding met links een donkere gradient-overlay voor leesbaarheid. Content in 12-koloms grid: links tekst/zoekbalk/CTA's/reiscode; rechts decoratieve floating cards en pins (alleen op `lg+`; op mobiel/tablet compacte stapeling of verbergen).
- **Search-knop = ReX-planner starten, niet voertuigmarktplaats zoeken**:
  - Nieuwe hero-zoekcomponent `app/components/rex-hero-search.tsx`, met velden:
    - voertuigtabs: Camper / Caravan / Auto
    - Bestemming (vrij tekstveld + suggesties uit `WORLD_DESTINATIONS`)
    - Reisduur (bijv. 7 / 10 / 14 / 21 dagen)
    - Reizigers (1 t/m 5+)
    - primaire knop `Plan met ReX →`
  - Submit navigeert naar `/reisplanner?vehicle=<camper|caravan|auto>&destination=<tekst>&days=<n>&travelers=<n>`.
  - `/reisplanner` leest deze query-params eenmalig uit (naast bestaande `t`/`c` params) en prefillt `profiel`:
    - bestemming matchen met `WORLD_DESTINATIONS` (dan `bestemming` + `multiCountryLijst`) of als vrije tekst zetten
    - `datumsFlexibel = true`, `totaalNachten = days - 1`, `aantalPersonen = travelers`
    - `reisStijl = 'rijvakantie'`; Camper → `voertuigType = 'eigen_camper'`, Caravan → `'eigen_caravan'`, Auto → `'huur_auto'` (label “Eigen auto” in rijvakantie)
    - `alleenPlannen = true`, wizard openen op `stap = 'gezelschap'` met behoud van alle bestaande vragen; query daarna opruimen met `replaceState`
    - `prefillUitUrlRef` toevoegen zodat `initData` deze prefill niet reset.
  - Secundaire kleine link onder de search (of bij autotab): “Bekijk huurcampers/caravans → `/voertuigen?type=...`” zodat de bestaande voertuigzoeker bereikbaar blijft.
- **Reiscode openen op homepage**: herbruikbare component `app/components/reis-code-open.tsx` met 8-cijferige input, Open-knop, foutmelding en “Reiscode kwijt?”-flow. Gebruik bestaande endpoints:
  - `GET /api/reisplannen/reiscode/[code]` → `mode: personal|shared`
  - personal → `/reisplanner?c=<code>`, shared → `/reisplanner?t=<code>`
  - herstel → `POST /api/reisplannen/reiscode/notify` met `{ herstelEmail }`
  - Dezelfde component ook gebruiken in de entry-state van `app/reisplanner/page.tsx` om dubbele logica te verwijderen.
- **“Bekijk de video”**: geen externe video-asset aanwezig; implementeer als smooth-scroll naar `#hoe-het-werkt` (of later een modal/video). Geen `alert()` meer.
- **Typography**: hero-headline met bestaande heading/serif-stack voor de “Droom. Plan. Ga.”-uitstraling; overige tekst in de bestaande sans-stack (Inter/Plus Jakarta). Vermijd globale `body`-font override in de homepage; gebruik bestaande layout-fonts.

## Layout & componenten
1. **Hero wrapper** (`app/page.tsx`):
   - `<section>` met `relative min-h-[640px]` desktop, `min-h-[auto]` mobiel.
   - achtergrondlaag met `<img src="/homepage background.webp" ... object-cover object-center>` (of CSS background) + donkere gradient links (`from-[#051A24]/95 via-[#051A24]/70 to-transparent`).
   - badge-pill: “DE INTELLIGENTE REISPLANNER VOOR CAMPER, CARAVAN & AUTO”.
   - H1: “Droom. Plan. Ga.” + “Met de kracht van ReX.” (gouden accent).
   - paragraaf uit ontwerp.
   - voertuigtabs + zoekbalk (`RexHeroSearch`).
   - CTA-rij: “Plan jouw reis met ReX →” (naar `/reisplanner`) + “Bekijk de video” (scroll naar `#hoe-het-werkt`).
   - trust-row met ✓ Voertuigvriendelijke routes / Premium campings / 100% Gepersonaliseerd.
   - reiscodeblok (`ReisCodeOpen`) compact onder de CTA’s of als uitklapbare modal/pill.
2. **Decoratieve rechterkant**:
   - status-card “Route gereed!” (1.420 km · 14 dagen · 18 stops + checklist)
   - kaart-pins/glass labels: Fjord Camping, Verborgen Meer, Trollstigen Uitzicht
   - dag-card “Dag 4: Geiranger naar Trollstigen” met km/uren/stop
   - review-card “Noorwegen Klassieker” met sterren/rating
   - optionele gestippelde SVG-route tussen pins
   - alles `pointer-events-none`, `hidden lg:block`; op mobiel alleen eventueel één compacte statuskaart onder de CTA’s.
3. **Featurebalk** onder hero: donkere translucent balk met 5 items (iconen + titel + subtitel), responsive grid (`grid-cols-2 md:grid-cols-5` of horizontale scroll op mobiel).
4. **Bestaande secties** behouden en stijlen afstemmen:
   - `#hoe-het-werkt` voor “Hoe het werkt”
   - `#inspiratie` voor “Populaire reizen”
   - footer `#over-ons`
   - bestaande logica voor `populaireReizen`, favorieten en auth blijft intact.
5. **Header** (`app/components/Header.tsx`):
   - witte/lichte gradient header, eventueel `bg-white/95 backdrop-blur`.
   - desktopnav-labels/links afstemmen op ontwerp; ankers naar `/#inspiratie`, `/#hoe-het-werkt`, `/#over-ons`.
   - zoekicoon op homepage laat hero-zoekbalk scrollen/focus geven (`id="reisplanner-search"`); op overige pagina’s bestaande command-palette-event behouden.
   - “Start jouw reis →” behouden.

## Bestanden
- Wijzigen: `app/page.tsx`, `app/components/Header.tsx`, `app/reisplanner/page.tsx` (query-prefill + eventueel `ReisCodeOpen` hergebruik).
- Nieuw: `app/components/rex-hero-search.tsx`, `app/components/reis-code-open.tsx`.
- Eventueel: `public/homepage-background.webp` (hernoemen/kopiëren) en verwijzingen in `app/page.tsx`/footer bijwerken.
- `app/components/home-search.tsx`: alleen verwijderen/vervangen als nieuwe hero-search de enige gebruiker is; controleer eerst met grep.

## Randgevallen & risico’s
- **Hydration**: geen `window`/`Date` tijdens render in hero/search; `todayString`/state via `useEffect`.
- **Query-prefill**: moet éénmalig zijn en niet botsen met `t`/`c` (reiscode/deelcode) of auth-reset; `replaceState` na inlezen.
- **Mobiel**: geen horizontale overflow; decoratieve pins/cards verbergen; searchvelden stapelen; featurebalk leesbaar; CTA’s full-width.
- **Beeldkwaliteit**: `next/image` of `<img>` met `object-cover`, `priority` voor hero; juiste bestandsnaam/pad (spatie in bestandsnaam vermijden bij hernoemen).
- **Bestaande functies**: auth/header mobiel menu, populaire reizen API, favorieten, feature-flag links en `/voertuigen`-route mogen niet breken.

## Validatie
1. `npx tsc --noEmit` en bestaande build/lint checks.
2. Handmatig/Playwright op desktop 1440px, tablet 768px en mobiel 390px:
   - hero-afbeelding, overlay, headline, tabs, searchbar, CTA’s, featurebalk en decoratieve cards correct.
   - geen horizontale scroll/overflow; geen hydration-errors.
   - search submit met camper/caravan/auto + bestemming + duur + reizigers opent `/reisplanner` met geprefillde waarden en behoudt alle wizardvragen.
   - reiscode openen werkt voor personal (`?c=`) en shared (`?t=`) en toont foutmelding bij ongeldige code; “Reiscode kwijt?” verstuurt herstelmail via bestaande API.
   - header-links/ankers en bestaande login/registreren/mobiel menu werken.
