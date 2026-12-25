# Plan: echte overnachtingen via TradeTracker/D1 + OSM-fallback + AI-whitelist

## Doel en scope

- **Nooit meer door Gemini verzonnen overnachtingen of coördinaten.** Gemini mag voor overnachtingen alleen kiezen/ranken uit een aangeleverde lijst echte kandidaten en korte redenen schrijven. Namen, adressen, coördinaten, prijzen en boeklinks komen uitsluitend uit D1/TradeTracker of OSM.
- **Highlights/bezienswaardigheden** blijven voorlopig door AI voorgesteld (zoals nu, met bestaande coördinatenvalidatie/verrijking).
- **Overnachtingen (`acsiCamping` + opties):** per overnachtingsdag 3–5 echte opties; AI rankt ze en geeft per optie een reden. Optie #1 wordt de geplande overnachting (`dag.acsiCamping`); de overige opties worden `dag.overnachtingOpties` en zijn zichtbaar als alternatieven op de kaart/dashboard.
- **Bronvolgorde:** TradeTracker-campingfeeds primair in D1 (`campsites` + `affiliate_offers`); gaten en hotels/B&B/vakantiehuizen aanvullen met gratis OSM-data via Overpass API met D1-cache.
- **Deduplicatie:** elke camping/accommodatie krijgt één marker: dedupe op genormaliseerde naam + afstand (drempel 250 m; naam exact of hoge similariteit). Meerdere affiliate-offers mogen aan één `campsite` hangen.
- **Kaart:** altijd `© OpenStreetMap contributors` tonen; OSM-fallback krijgt een veilige zoek-deeplink (geen verzonnen directe boek-URL).

## 1. D1-datamodel (additieve migratie)

Nieuwe migratie `migrations/0003_lodging_campsites_offers.sql`:

```sql
CREATE TABLE campsites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('camping','camperplaats','hotel','bnb','vakantiehuis','overig')),
  lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon REAL NOT NULL CHECK (lon BETWEEN -180 AND 180),
  address TEXT, city TEXT, region TEXT, country_code TEXT,
  website TEXT,
  source TEXT NOT NULL CHECK (source IN ('tradetracker','osm','manual')),
  source_id TEXT,
  osm_type TEXT, osm_id TEXT,
  description TEXT, image_url TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_seen_at TEXT NOT NULL
);
CREATE INDEX idx_campsites_lat_lon ON campsites(lat, lon);
CREATE INDEX idx_campsites_type ON campsites(type);
CREATE UNIQUE INDEX idx_campsites_source ON campsites(source, source_id) WHERE source_id IS NOT NULL;

CREATE TABLE affiliate_offers (
  id TEXT PRIMARY KEY,
  campsite_id TEXT NOT NULL REFERENCES campsites(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'tradetracker',
  campaign_id TEXT, product_id TEXT,
  offer_name TEXT,
  affiliate_url TEXT NOT NULL,
  price REAL, currency TEXT,
  image_url TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (provider, campaign_id, product_id)
);
CREATE INDEX idx_offers_campsite ON affiliate_offers(campsite_id, active);

-- Cache voor Overpass-bboxen zodat dezelfde regio niet steeds opnieuw wordt bevraagd.
CREATE TABLE osm_bbox_cache (
  bbox_key TEXT PRIMARY KEY,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  result_count INTEGER NOT NULL DEFAULT 0
);
```

- `campsites` is de canonieke plek voor zowel TradeTracker als OSM-fallback; OSM-records hebben `source='osm'`, `affiliate_offers` zijn dan leeg. Bij dedupe wint een bestaande TradeTracker-plek boven een OSM-plek.
- Voeg desnoods een extra index op `lon` toe als metingen daarom vragen; de bbox-query gebruikt `WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? AND type IN (...)`.
- Bestaande tabellen en reisdata blijven ongewijzigd.

## 2. TradeTracker-import (GitHub Actions cron + Node-script)

### Script
- Nieuw `scripts/import-tradetracker.mjs` (of `.ts` met Node).
- Configureerbaar via environment/JSON:
  - lijst van feeds: URL, formaat (`csv`/`xml`), delimiter, kolom-mapping (`naam`, `lat`, `lon`, `stad`, `regio`, `land`, `type`, `url`, `offer_id`, `campagne_id`, `prijs`, `valuta`, `afbeelding`);
  - default `type`/`country_code` per feed; ondersteuning voor meerdere campagnes.
- Fetch met timeout, retry en maximale bestandsgrootte; ondersteun CSV (quoted velden) en XML; sla ongeldige rijen over (geen naam, ongeldige/lelijke coördinaten, geen geldige http(s)-URL).
- Dedupe in-memory én tegen D1:
  - normaliseer naam (lowercase, diacrieten, leestekens, prefixen als “camping” niet als onderscheidend);
  - zoek bestaande kandidaten binnen 500 m via bbox-query in D1 en vergelijk naam (exact of hoge similariteit);
  - match binnen 250 m → zelfde `campsite`; anders nieuwe `campsite`;
  - meerdere offers voor dezelfde plek worden apart opgeslagen in `affiliate_offers`.
- Upsert via D1 HTTP API (`POST /accounts/{account}/d1/database/{db}/query`) in batches (max ~100 statements/query); gebruik transacties/batches waar mogelijk.
- Markeer offers die bij een volledig geslaagde import niet meer voorkomen als `active=0`; verwijder geen campsites bij een gedeeltelijk mislukte import.
- Log alleen aantallen/duur/fouten per feed; nooit volledige feed-inhoud of affiliate-URL's loggen.
- `--dry-run` modus voor validatie zonder writes.

### Workflow
- `.github/workflows/import-tradetracker.yml` met cron (bijv. dagelijks) + handmatige `workflow_dispatch`.
- GitHub encrypted secrets: `CLOUDFLARE_API_TOKEN` (least privilege: D1 Edit voor deze database), `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `TRADETRACKER_FEEDS_JSON` (of per-feed secrets).
- Waarom GitHub Actions: CSV/XML-parsing van grote feeds past niet betrouwbaar binnen de 10ms-CPU/geheugenlimieten van een gratis Cloudflare Worker/Cron; Node in Actions heeft die beperking niet en is gratis binnen de GitHub-minuten.

## 3. Veilig en legaal opslaan (gratis opties)

- **D1** is versleuteld at-rest door Cloudflare en alleen bereikbaar via server-side bindings of een scoped API-token; geen publieke database-toegang.
- Gebruik een **Cloudflare API-token met minimale rechten** (alleen D1 Edit voor deze database) in GitHub secrets; nooit tokens of feed-URL's in code of logs.
- Sla alleen **openbare bedrijfs-/POI-gegevens** op (naam, adres, coördinaten, website, affiliate-URL); geen persoonsgegevens. Bewaar `source`, `source_id`, `last_seen_at` en bronlicentie voor audit/attributie.
- **OSM/Overpass:** gratis, geen key; respecteer fair-use (batching, caching in `osm_bbox_cache`, timeout, geen bulk-download). OSM-data is ODbL: toon altijd `© OpenStreetMap contributors` en deel geen bulkdatabase publiek. Nominatim alleen voor incidentele geocoding met cache, niet als bulkbron.
- **TradeTracker:** gebruik feeds alleen binnen de campagnevoorwaarden; toon affiliate-links zoals voorgeschreven en log geen volledige tracking-URL's.
- Optioneel gratis: private R2-bucket (10 GB gratis) voor quarantaine van afgekeurde rijen met korte lifecycle, en Cloudflare D1 Time Travel/export voor back-ups. Geen betaalde dienst nodig voor deze opzet.

## 4. Kandidaten zoeken: D1 bbox + exacte route-afstand

Nieuw `lib/lodging-candidates.ts`:

1. **Route/corridor-input:** dag-eindpunten (uit dagplanning) en optioneel de routegeometrie uit `/api/route` (ORS/OSRM); anders minimaal de dagsegmenten tussen opeenvolgende dag-eindpunten.
2. **Bounding box:** bereken per dag/route-corridor een bbox met marge (bijv. 25 km) via `latDelta = km/111` en `lonDelta = km/(111*cos(lat))`.
3. **D1-query:** één query per bbox/type-set:
   ```sql
   SELECT c.*, o.id AS offer_id, o.affiliate_url, o.price, o.currency, o.active
   FROM campsites c
   LEFT JOIN affiliate_offers o ON o.campsite_id = c.id AND o.active = 1
   WHERE c.lat BETWEEN ? AND ? AND c.lon BETWEEN ? AND ? AND c.type IN (...)
   LIMIT ?
   ```
   Daarna in TypeScript groeperen per `campsite_id` (één marker; kies beste actieve offer).
4. **Exacte afstand in TypeScript:** haversine + point-to-segment afstand tot de routepolyline (en afstand tot dag-eindpunt). Filter op corridor-afstand (bijv. ≤ 25 km) en dag-eindpunt (bijv. ≤ 20 km); sorteer op afstand, bronprioriteit (TradeTracker boven OSM) en type.
5. **OSM-fallback via Overpass:**
   - Activeer alleen als er voor een dag/type onvoldoende D1-kandidaten zijn, of voor hotels/B&B/vakantiehuizen wanneer TradeTracker die niet levert, of in lege regio's.
   - Overpass-query op bbox met `tourism`/`camp_site`/`caravan_site`/`guest_house`/`hotel`/`apartment`/`chalet`, inclusief `center`/`lat`/`lon`, naam en tags.
   - Cache bbox-resultaten in `osm_bbox_cache` (TTL bijv. 14 dagen) en upsert gevonden POI's als `campsites` met `source='osm'` (dedupe tegen bestaande TradeTracker-plekken).
   - Configureerbare `OVERPASS_URL` met publieke fallback-endpoints; timeout, nette foutafhandeling en nooit eindeloos herhalen.
6. **Geen resultaat:** liever een lege positie met melding “Geen geverifieerde overnachting gevonden in deze regio” dan een verzonnen plek. Alleen echte kandidaten worden geretourneerd.

Nieuwe route `app/api/lodging/candidates/route.ts` (POST) voor dashboard/refresh en interne pipeline:
- input: routepunten/dag-eindpunten, types, straal, optioneel dagNummer;
- output: gededupliceerde kandidaten met `campsiteId`, `naam`, `type`, `lat`, `lon`, `plaats`, `bron` (`tradetracker|osm`), `offer` (alleen TradeTracker), `zoekDeeplink` (OSM/fallback), `afstandKm`, `attribution`;
- rate limiting via bestaande Durable Object limiter; geen ruwe offer-URL's in logs.

## 5. AI-laag: alleen kiezen uit echte kandidaten

### Nieuwe AI-selectieactie
Nieuwe actie `kies_overnachtingen` (in `app/api/rex/route.ts` of `app/api/lodging/select/route.ts`):

Input:
- dagcontext (dagNr, startpunt, eindpunt, titel, reisstijl/budget/gewenste mix/voorkeuren);
- per dag een lijst **echte kandidaten** met stabiele `kandidaatId`, naam, type, afstand tot eindpunt, bron, prijs (indien bekend), regio.

Prompt:
- “Kies per dag 3–5 kandidaten uit deze lijst. Gebruik uitsluitend de opgegeven `kandidaatId`'s. Verzin geen namen, coördinaten of faciliteiten. Geef per keuze een korte reden.”
- JSON-schema: `{ "dagen": [ { "dagNr": "...", "keuzes": [ { "kandidaatId": "...", "reden": "..." } ] } ] }`.

Servervalidatie (verplicht):
- onbekende `kandidaatId` of kandidaten van een andere dag → negeren;
- dubbele keuzes verwijderen; max 5, minimaal 1; bij te weinig/ongeldig → deterministische fallback (dichtstbijzijnde/beste TradeTracker-offer);
- server vult alle velden (naam, coördinaten, type, plaats, offer/zoeklink, bron) zelf uit de kandidaatdata;
- output per dag bevat `overnachtingOpties` (3–5 echte opties met reden en bron) en #1 wordt `dag.acsiCamping` met:
  - `naam`, `plaats`, `lat`, `lng`, `verblijfType`, `kenmerk`, `bron`, `campsiteId`, `offerId`/`affiliateUrl` (TradeTracker) of `zoekUrl` (OSM);
  - `kenmerk` nooit door AI laten verzinnen; afleiden uit echte kandidaatvelden.

### Promptwijzigingen bestaande acties
- `genereer_plan` (ook chunked): haal `acsiCamping`, hotel-/camping-/overnachtingscoördinaten en lodging-deel uit de AI-output/prompt; AI genereert alleen route, dagindeling, highlights, wandelingen en uitleg.
- `genereer_reisvoorzieningen`: verwijder AI-generatie van campings/camperplaatsen/hotels/B&B/vakantiehuizen en hun coördinaten; vervang door de echte kandidatenservice. Tankstations/supermarkten/ferries eveneens uit OSM/D1 halen (of alleen via echte bronnen), zodat Gemini nergens coördinaten verzint.
- `herbereken_route`: na route-herberekening opnieuw de echte kandidaten + AI-selectie uitvoeren voor de overnachtingen.

### Pipeline in `genereer_plan`
1. AI genereert dag-skelet (zonder overnachtingen).
2. Dag-eindpunten geocoden (bestaande `/api/geo`/D1-cache) en routegeometrie ophalen via `/api/route`.
3. Kandidaten per dag ophalen (D1 bbox + exacte afstand; Overpass-fallback).
4. AI `kies_overnachtingen` aanroepen met alleen die kandidaten; valideren en injecteren in `dagPlanningsLijst`.
5. Bij lange reizen (bestaande chunking): eerst alle dagdelen genereren/mergen, daarna één lodging-pipeline over de volledige daglijst; houd elke HTTP-request onder de 60s-limiet (kandidaten/AI in batches per paar dagen).

## 6. UI, kaart en links

- **Dashboard-modal “Campings & accommodaties”** toont per dag de 3–5 `overnachtingOpties`: primaire keuze gemarkeerd, bronbadge (`TradeTracker`/`OSM`), reden, afstand tot dag-eindpunt, prijs indien beschikbaar, en een knop om een alternatief als dag-overnachting te kiezen. Keuze werkt `dag.acsiCamping` bij en bewaart het plan onder de reiscode.
- **Kaart (`interactievekaart.tsx`):** één marker per `campsiteId`; TradeTracker-offer en OSM-fallback delen de dedupe; popup toont bron, reden en links. OSM-fallback gebruikt alleen een veilige zoek-deeplink (`getVerblijfLinks`/`getCampingLinks`, zonder verzonnen directe URL); TradeTracker gebruikt de feed-affiliate-URL.
- **Attributie:** zet Leaflet-attributie aan of voeg een zichtbare vaste attributie toe: `© OpenStreetMap contributors` (link naar openstreetmap.org/copyright), ook in dashboardweergave en print/export waar van toepassing.
- Bestaande kaartlaagfilters (gepland/niet-gepland, campings, accommodaties, dag-dropdown) blijven werken; voeg bron/OSM-markers toe aan de juiste laag.

## 7. Migratie en compatibiliteit

- Bestaande reizen behouden hun huidige `acsiCamping`/`reisvoorzieningen`; nieuwe reizen en herberekeningen gebruiken de echte pipeline. Toon oude data niet als “geverifieerd” tenzij bron aanwezig is.
- Nieuwe omgeving: eerst migratie + feed-import draaien; controleer aantallen/coördinaten; daarna pipeline deployen.
- Feature-flag (`LODGING_PIPELINE_ENABLED`) om terug te schakelen bij problemen; bij ontbrekende feeds altijd OSM-fallback en veilige zoeklink, nooit terugvallen op AI-inventie.

## 8. Validatie

- Unit tests: bbox-berekening, exacte point-to-polyline afstand, dedupe (zelfde naam binnen 100 m → 1 campsite; zelfde naam 10 km apart → 2), offer-dedupe/keuze, AI-whitelist (onbekende ID's/coördinaten worden geweigerd), OSM-tagmapping, import-parsing CSV/XML en dry-run.
- Integratietests: sample CSV/XML → D1 (`campsites`, `affiliate_offers`); lege D1-regio → Overpass-mock/cache; kandidatenquery met bbox-index; fallback zonder resultaten.
- Contracttest: `genereer_plan`-response bevat geen door AI verzonnen `acsiCamping`/coördinaten; alle overnachtingen komen uit kandidaten met bron en geldige coördinaten.
- Playwright/productie: route genereren → 3–5 opties per dag, #1 in planning, alternatief kiezen, kaart marker + bron/attributie, OSM zoeklink werkt, bestaande filters en dag-dropdown blijven werken.
- Free-tier check: D1 reads/writes en Overpass-calls monitoren; bbox/OSM-cache hitrate; import via GitHub Actions zonder Worker-CPU-problemen.
