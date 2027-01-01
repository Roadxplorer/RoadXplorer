# Security & accessibility scan: CSP, touch targets, contrast en third-party

## Doel

De resterende scanpunten oplossen:
- een echte, afdwingbare **Content-Security-Policy** (nu staat alleen `Content-Security-Policy-Report-Only`);
- de **9 interactieve elementen < 24×24 px** en het **contrastprobleem** verhelpen;
- het **third-party aandeel** van de pagina's verlagen door externe scripts, kaarttiles, API-calls en afbeeldingen via eigen domein/cache te laten lopen.

## Bevindingen uit de code en productie

- **CSP:** `custom-worker.ts` zet alleen `Content-Security-Policy-Report-Only`. De policy bevat nog brede bronnen (`https:`, `unpkg.com`, `cdn.jsdelivr.net`, Google Fonts) en `'unsafe-eval'`.
- **Touch targets homepage:** automatische meting op `/` vindt precies 9 elementen onder 24 px hoog:
  - 8 footerlinks (ca. 21 px hoog);
  - de link **“Alle reizen bekijken”** (ca. 20 px hoog).
  - Daarnaast vallen checkboxen/radiobuttons buiten de huidige `@media (pointer: coarse)`-regel en zijn Leaflet-popupknoppen/attributielinks klein.
- **Contrast:** de badge **“Meest opgeslagen”** gebruikt goud op licht goud (`text-gold` op `bg-gold/10`, ca. 2,3:1). Dit is waarschijnlijk het ene gemelde contrastprobleem.
- **Third-party bronnen:**
  - homepage: Unsplash/Wikimedia-afbeeldingen;
  - reisplanner/kaart: Leaflet-CSS/JS via `unpkg.com`, tiles via `arcgisonline.com`/`tile.openstreetmap.org`, Nominatim en Open-Meteo direct vanuit de browser, Unsplash/Wikimedia-afbeeldingen;
  - `reisdashboard.tsx` bevat nog een dubbele Google Fonts `@import`, terwijl `layout.tsx` dezelfde fonts al via `next/font` self-host.

## Aanpak / taken

### 1. Touch targets en contrast (snel en gericht)

1. **Homepage-links:**
   - In `app/components/Footer.tsx` alle footerlinks minimaal 24 px hoog maken (bijv. `min-h-6 inline-flex items-center py-0.5`; opaanraakschermen blijft 44 px via de bestaande coarse-regel).
   - In `app/page.tsx` de link **“Alle reizen bekijken”** voorzien van `min-h-6 inline-flex items-center`.
2. **Globale minimale doelgrootte:**
   - In `app/globals.css` een basisregel toevoegen (niet alleen `@media (pointer: coarse)`):
     - `input[type='checkbox'], input[type='radio']` 24×24 px;
     - `button, [role='button'], select, .rex-popup-btn, .rex-popup-select, .leaflet-control-zoom a, .leaflet-control-attribution a` minimaal 24 px hoog/breed waar van toepassing;
     - footer/header-links minimaal 24 px hoog.
   - Bestaande 44 px-regels voor aanraakschermen behouden.
3. **Contrast:**
   - De badge **“Meest opgeslagen”** in `app/page.tsx` voorzien van een donkere tekstkleur op de lichte achtergrond (bijv. `text-[#7A4F08]` of `bg-[#F5E7C7]`) met minimaal 4,5:1 contrast.
   - Daarna een contrastaudit op `/` en het reisplanner-dashboard uitvoeren en vergelijkbare lichtgrijze/lichtgouden tekst op witte/lichte vlakken corrigeren.

### 2. Third-party requests verminderen

1. **Leaflet self-hosten:**
   - In `interactievekaart.tsx` de dynamische `unpkg.com`-script/style-injectie vervangen door de bestaande npm-package `leaflet` (lokaal importeren/dynamisch importeren + `leaflet/dist/leaflet.css`), net zoals `live-kaart.tsx` al doet.
   - `unpkg.com` en `cdn.jsdelivr.net` kunnen daarna uit de CSP.
2. **Dubbele Google Fonts verwijderen:**
   - De `@import url('https://fonts.googleapis.com/...Caveat...')` uit `reisdashboard.tsx` verwijderen; `layout.tsx` laadt Caveat al via `next/font`. Controleren dat `.font-script` gebruikt blijft werken.
3. **Eigen mediaproxy:**
   - Nieuwe serverroute `app/api/media/afbeelding/route.ts` (of Worker-route) met strikte domein-allowlist (wikimedia/wikipedia/unsplash/pexels/pixabay), alleen `https`, grootte-/content-typecontrole, `Cache-Control` en Cloudflare-cache.
   - Centrale helper in `destination-images.ts`/`lib/veilige-media.ts` die externe afbeeldings-URL's omzet naar `/api/media/afbeelding?url=...`; toepassen op homepage-kaarten, destination guide, dagfoto's, kaartpopups en fallback-afbeeldingen. Lokale `/...`, `data:` en `blob:` niet proxien.
   - Wikipedia/Wikimedia-zoek-API-calls vanuit de browser (`destination-images.ts`) via eenzelfde serverproxy of bestaande servercaching laten lopen.
4. **Geocoding en weer via eigen API:**
   - Bestaande `/api/geo` uitbreiden voor de Nominatim-calls vanuit `interactievekaart.tsx`, `live-reis-overzicht.tsx`, `reisverhaal-modal.tsx` en `page.tsx` (met cache).
   - Nieuwe route `app/api/weer/route.ts` als proxy/cache voor Open-Meteo; `weatherwidget.tsx` en `DagWeerChip` gebruiken die route.
5. **Kaarttiles via eigen domein:**
   - Nieuwe route `/api/tiles/[stijl]/[z]/[x]/[y]` (of custom-worker route) die OSM/Esri-tiles valideert, ophaalt en aan de rand cachet (`Cache-Control`/Cloudflare cache). Attributie (`© OpenStreetMap contributors`, Esri) blijft zichtbaar.
   - Tile-URL's in `interactievekaart.tsx` en `live-kaart.tsx` naar dezelfde-origin proxy laten wijzen.
   - Alleen publieke kaarttiles proxien; nooit privégebruikerscontent cachen.
6. **Inline event-handlers opruimen:**
   - De `onerror="..."`-attributen in Leaflet-popup HTML (`interactievekaart.tsx`) vervangen door na het openen van de popup event listeners te koppelen; dit voorkomt CSP-problemen bij latere strengere policy.
7. **Calls (Daily/LiveKit):**
   - Alleen de benodigde video/audio-origins laten staan in CSP; deze worden niet actief geladen voordat de gebruiker een gesprek start.

### 3. CSP afdwingen

1. In `custom-worker.ts` de policy omzetten naar de echte header `Content-Security-Policy` (en eventueel een strengere variant als `Content-Security-Policy-Report-Only` voor monitoring).
2. Policy na bovenstaande opruiming:
   - `default-src 'self'`;
   - `script-src 'self' 'unsafe-inline'` (Next hydration vereist inline scripts; `'unsafe-eval'` verwijderen als de productiebuild zonder eval werkt);
   - `style-src 'self' 'unsafe-inline'`;
   - `img-src 'self' data: blob:`;
   - `font-src 'self' data:`;
   - `connect-src 'self' wss://<eigen-host> https://<eigen-host> https://*.daily.co https://*.livekit.cloud`;
   - `media-src 'self' blob: https://*.daily.co https://*.livekit.cloud`;
   - `frame-src 'self' https://*.daily.co https://*.livekit.cloud`;
   - `worker-src 'self' blob:`;
   - `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`.
   - Eigen host/origin dynamisch uit de request-URL opnemen als dat nodig is voor same-origin WebSocket.
3. Controleer of `public/_headers` geen tegenstrijdige CSP zet en of de header op HTML-documenten via de Worker aanwezig is.
4. Niet in scope: volledige nonce/hash-migratie voor Next.js; noteer dit als vervolgstap na bewezen werkende enforcing policy.

## Betrokken bestanden

- `custom-worker.ts`
- `app/globals.css`
- `app/components/Footer.tsx`
- `app/page.tsx`
- `app/reisplanner/components/interactievekaart.tsx`
- `app/reisplanner/components/live-kaart.tsx`
- `app/reisplanner/components/reisdashboard.tsx`
- `app/reisplanner/components/weatherwidget.tsx`
- `app/reisplanner/components/reisverhaal-modal.tsx`
- `app/reisplanner/components/live-reis-overzicht.tsx`
- `app/reisplanner/components/destination-images.ts`
- `app/reisplanner/page.tsx`
- `app/api/geo/route.ts` + nieuwe `app/api/weer/route.ts`, `app/api/media/...`, `app/api/tiles/...` (of Worker-routes)
- `lib/veilige-media.ts`, `lib/relatieve-...`/helpers voor proxied URL's

## Randgevallen en risico's

- **CSP breekt onverwacht:** test alle kernflows vóór definitieve enforcement; bij overtredingen tijdelijke specifieke origin/allowlist toevoegen, niet terugvallen op `https:`/`*`.
- **Proxy caching:** alleen publieke externe media/tiles cachen; queryparameters valideren; geen open proxy/SSRF; respecteer providervoorwaarden en attributie.
- **Providerfouten:** bestaande fallbacks voor afbeeldingen en kaarten behouden; bij proxyfout geen lege pagina's.
- **Touch-target layout:** globale minimumregels kunnen compacte knoppen/checkboxen vergroten; visuele regressie op header, kalender, kaart en dashboard controleren.
- **Contrast:** kleurwijzigingen alleen op tekst/achtergrondcontrast; huisstijl zoveel mogelijk behouden.
- **Third-party score:** live-call-origins blijven externe domeinen; dat is functioneel noodzakelijk en alleen actief tijdens een gesprek. Alle pagina's zonder actieve call moeten op eigen domein blijven.

## Validatie

1. `npx tsc --noEmit`, gerichte ESLint, productie-build.
2. **Touch targets:** DOM-audit op `/` en `/reisplanner?c=41462869` (inclusief modals) toont 0 zichtbare interactieve elementen met breedte of hoogte < 24 px.
3. **Contrast:** contrastaudit op `/` en reisplanner-dashboard toont geen teksten onder 4,5:1 (grote tekst 3:1); badge “Meest opgeslagen” expliciet controleren.
4. **CSP:** productie-response bevat `Content-Security-Policy` (niet alleen Report-Only); browserconsole toont geen CSP-overtredingen op homepage, wizard, generatie, routekaart, popups, gedeelde reis/realtime, AI-chat, export en (indien getest) audio/video-gesprek.
5. **Third-party:** `performance.getEntriesByType('resource')` op `/` en een opgeslagen reis toont geen externe origins meer voor afbeeldingen, fonts, Leaflet, geocoding, weer of kaarttiles (behalve live-call-origins tijdens een actief gesprek).
6. Handmatige visuele controle van kaartpayloads, popupfoto's, tiles, Attributie en mobiele layout.
