# Plan: bestemming-foto = natuur/stad van de bestemming zelf, nooit een vlag

## Beslissing (bevestigd door gebruiker)

- **Land-bestemming** (bestemmingskaarten in de wizard zijn landen): toon een bekende natuur- of stadlocatie **in dat land** (bijv. Geirangerfjord, Mont Saint-Michel) — bestaande `LANDMARK_BY_DESTINATION`-aanpak blijft.
- **Specifieke plek** (stad/regio/landmark als vrije invoer): toon een foto **van die plek zelf**.
- **Nooit**: vlag, kaart, wapen, zegel of locator-afbeelding als "bestemmingsfoto".

## Oorzaak van de vlaggen (huidige code)

Alle bestemmingsfoto's lopen via `app/reisplanner/components/destination-images.ts`:

- `fetchPlaceImage` / `fetchHeroImage` / `fetchDestinationImage` halen de Wikipedia-summary (nl → en). Voor een **landpagina** is de leidende afbeelding vaak de **vlag** (PNG), en de enige filter is `!/\.svg/i` (`destination-images.ts:102-105, 132-135`) — PNG-vlaggen glippen door.
- De landmark-variant wordt eerst geprobeerd, maar faalt die (timeout, disambiguation, geen thumbnail), dan is de volgende variant de ruwe landnaam → vlag alsnog terug.
- Laatste fallback `getDestinationUnsplashFallback` gebruikt `source.unsplash.com` (deprecated/dood) en de `onError` op de landkaarten (`chatwizard.tsx:2145`) zet bij een fout dezelfde dode bron terug.

Getroffen oppervlakken: bestemmingskaarten (`chatwizard.tsx:2141`), wizard-hero (`chatwizard.tsx:529`), live-overzicht-thumb (`live-reis-overzicht.tsx:111-141`), dashboard-hero/dagfoto's (`reisdashboard.tsx:1389,1410,1435-1439`), dagdetail-modal (`dagdetailmodal.tsx:96`), `mijn-reis`/`mijn-reisverhaal` (via `fetchHeroImage`), en server-side duplicaat-logica in `app/api/rex/route.ts` (`wikipediaFoto`, ~160-210).

## Stappen

### 1. Vlag/kaart-filter toevoegen in `destination-images.ts` (kernfix)

- Nieuwe helper `isVlagOfKaartBeeld(url)`: bestandsnaam uit de Wikimedia-URL halen (laatste padsegment, `decodeURIComponent`), afwijzen bij match op `/flag|vlag|vaandel|banner|coat-of-arms|wapen|blazoen|blazon|locator|map|kaart|emblem|seal|zegel|signet/i`, plus bestaande `.svg`-weigering behouden.
- Filter toepassen in `wikipediaSummaryFoto`, `wikipediaSummaryOrigineel` en `wikipediaSearchFoto` vóór het returnen; afgewezen beeld = "niet gevonden", zoek door naar volgende variant/taal/zoekopdracht.

### 2. Zoekvolgorde expliciet maken in `fetchPlaceImage` + `fetchHeroImage`

1. **Exacte plek zelf**: varianten van de ingevoerde naam (ruw / zonder haakjes / zonder lidwoord-prefix) — summary nl→en, dan search nl→en.
2. **Landmark in het land** (als de naam een bekend land is): landmark-varianten idem.
   - Voor een land faalt stap 1 nu gegarandeerd op de vlagfilter en valt door naar de landmark — geen special-case nodig.
   - Voor een stad/regio slaagt stap 1 direct met een foto van de plek zelf.
3. Teruggeven van `null` → aanroeper valt terug op stap 3 hieronder.

### 3. Fallback-keten overal gelijk en "dood" stuk eruit

Eindvolgorde op elk oppervlak: **Wikipedia (plek → landmark) → `IMAGE_MAP[landcode]` (curated, land-specifiek) → `premiumBeeld` (thema, alleen als echt niets lukt)**.

- `chatwizard.tsx`: `getDestinationUnsplashFallback` verwijderen uit import en uit de ketens op `:529` en `:2141`; `onError` op de landkaart-img laten wisselen naar `IMAGE_MAP[code]` → `premiumBeeld`, met guard (`if (e.currentTarget.src !== fallback)`) tegen herhaald error-loopen.
- `destination-images.ts`: export `getDestinationUnsplashFallback` verwijderen zodra er geen referenties meer zijn (`grep` daarna leeg).
- `live-reis-overzicht.tsx:112` en dashboard-candidates (`reisdashboard.tsx:1435-1439`) werken na stap 1-2 zonder vlaggen door; alleen controleren, geen herordening nodig.

### 4. Dekking van de landtabellen compleet maken

- Vergelijk `WORLD_DESTINATIONS` (`chatwizard.tsx:170+`, incl. Azië-lijst) met `LANDMARK_BY_DESTINATION`, `DESTINATION_CODE_MAP` en `IMAGE_MAP` in `destination-images.ts`: **elk** land in de wizard heeft een landmark én een curated `IMAGE_MAP`-foto. Ontbrekende entries aanvullen.
- Landmark-namen bestaan al grotendeels; voor aanvullingen Nederlandse/Engelse Wikipedia-titel kiezen die aantoonbaar een landschaps-/stadsfoto als lead-image heeft (zie verificatie).

### 5. Server-side gelijktrekken: `app/api/rex/route.ts`

- `wikipediaFoto` dezelfde vlagfilter + volgorde (plek zelf → landmark) geven. Voorkeur: gedeelde helper uit `destination-images.ts` importeren (module is pure TS zonder `'use client'`, dus server-side bruikbaar); anders filter kopiëren met verwijzing in comment.

### 6. Verificatie

- **Testset tegen de echte Wikipedia-API** (node-script dat de fetches simuleert of via dev-server):
  - Landen: Frankrijk → Mont Saint-Michel-landschap; Noorwegen → Geirangerfjord; Japan → Mount Fuji (geen vlag).
  - Steden: Parijs, Rome, Berlijn → stadsfoto van die stad.
  - Regio's: Zuid-Frankrijk, Dolomieten, Loire-vallei → foto van de regio zelf.
  - Kleine plek: Hallstatt → dorpsfoto.
  - Onbekend/fictief (bijv. "Baario") → `null` → valt terug op land/premium, geen vlag, geen gebroken img.
  - Asserties: geen resultaat bevat `flag|vlag|\.svg|source.unsplash`; elke URL geeft HTTP 200.
- `npx tsc --noEmit` en `npm run build`.
- Handmatig: wizard-landkaarten in alle tabs laden, dashboard-hero bij land- én stadsbestemming openen, dagdetail-modal openen.

## Buiten scope

- Nieuwe curated foto's per stad (alleen bestaande `IMAGE_MAP` per land benutten).
- Extra externe API's (Pexels/Unsplash-API met key) of AI-gegenereerde beelden.
- Wijzigingen aan de UI-layout zelf; alleen de beelden en hun fallback.

## Te wijzigen bestanden

- `app/reisplanner/components/destination-images.ts` (hoofdwijziging: filter, volgorde, dekking, verwijder dode Unsplash-fallback)
- `app/reisplanner/components/chatwizard.tsx` (fallbackketens landkaarten + hero, `onError`-guard)
- `app/api/rex/route.ts` (zelfde filter/volgorde server-side)
