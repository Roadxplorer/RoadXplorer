# Migratie naar Cloudflare Free + D1 (token-first, performance-optimaal)

## Besluiten en scope

- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare`; geen Vercel-runtime meer.
- **Data:** D1 als bron van waarheid.
- **Extra Cloudflare-free diensten:** Durable Objects (SQLite) voor realtime en rate limiting; R2 voor OpenNext-cache en grote cache-objecten.
- **Accounts:** niet bouwen en niet migreren. Login/signup, `/mijn-account`, premium/Stripe en accountgebonden reizen zijn tijdelijk buiten scope. Alle reisfunctionaliteit wordt gratis via reiscodes aangeboden.
- **Bestaande data:** schoon beginnen. Geen Supabase-gebruikers of -reizen migreren. Statische referentiedata (`landen`, `seizoenswaarschuwingen`) en voorbeeldreizen worden wel geseed in D1.
- **Tokenmodel:** elke reis heeft één 8-cijferige reiscode. Persoonlijke modus (`?c=`) is bewerkbaar; gedeelde modus (`?t=`) behoudt de bestaande `edit`/`view`-rol. Geen lokale reizenlijst: gebruikers voeren codes handmatig in; e-mailherstel blijft bestaan.
- **ReX:** hoofdgeneratie geeft direct een bruikbaar plan terug met fallbackfoto's; Wikipedia-foto's en ontbrekende coördinaten worden daarna progressief in kleine batches geladen en lokaal/onder de reiscode bijgewerkt.
- **Behouden functionaliteit:** homepage (incl. voorbeeldreis/populaire routes), ReX-planner, chat, highlights, route herberekenen, wandelroutes, reisvoorzieningen, dashboard, kaart/GPX/PDF/print/delen, token opslaan, gedeeld samen plannen, presence, penhouder, chat, typ-/scroll-/kalender-/interactiesignalen, LiveKit-bellen, bevestigings- en herstelmail via Resend, seizoenswaarschuwingen, zoeken en openbare pagina's.
- **Accounts/premium expliciet uitgesteld:** login/signup, accountportaal, premium-upgrade, `mijn-reis`-accountlijst en Stripe-routes verwijderen of redirecten; geen dode Supabase/Stripe-code in de Cloudflare-build.

## Doelarchitectuur

```text
Browser
  └─ Cloudflare Worker (Next.js/OpenNext)
       ├─ D1: trips, trip_owner_emails, trip_chat, caches, landen, seizoen, voorbeelden/stats
       ├─ Durable Object ReisKamer (per token-hash): WebSockets, presence, pen, ephemeral events
       ├─ Durable Object RateLimiter: ReX-, token- en mailrate-limits
       ├─ R2: OpenNext incremental cache (en optioneel grote cachebestanden)
       └─ externe API's: Gemini, ORS/OSRM, Resend, LiveKit, Wikipedia, Nominatim
```

## 1. D1-schema en migraties

Maak D1-migraties onder `migrations/` (Wrangler D1) met:

```sql
CREATE TABLE trips (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  token_enc TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('personal','shared')),
  share_role TEXT NOT NULL DEFAULT 'edit' CHECK (share_role IN ('edit','view')),
  bestemming TEXT NOT NULL DEFAULT '',
  plan_data TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT
);

CREATE TABLE trip_owner_emails (
  email TEXT NOT NULL,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (email, trip_id)
);
CREATE INDEX idx_owner_trip ON trip_owner_emails(trip_id);

CREATE TABLE trip_chat (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  bericht_id TEXT NOT NULL,
  by_name TEXT NOT NULL,
  tekst TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX idx_chat_trip_at ON trip_chat(trip_id, at);

CREATE TABLE media_cache (
  cache_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE geo_cache (
  query_key TEXT PRIMARY KEY,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE landen (
  code TEXT PRIMARY KEY, naam TEXT NOT NULL, vlag TEXT, regio TEXT, actief INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE seizoenswaarschuwingen (
  id TEXT PRIMARY KEY, land_code TEXT NOT NULL REFERENCES landen(code) ON DELETE CASCADE,
  label TEXT NOT NULL, start_maand INTEGER, eind_maand INTEGER, waarschuwing TEXT NOT NULL,
  sortering INTEGER NOT NULL, bron TEXT NOT NULL DEFAULT 'handmatig_aangeleverd', bijgewerkt_at TEXT NOT NULL,
  UNIQUE (land_code, sortering)
);
CREATE TABLE voorbeeldreizen (
  land TEXT PRIMARY KEY, plan_data TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE destination_stats (
  land TEXT PRIMARY KEY, aantal INTEGER NOT NULL DEFAULT 0, dagen_totaal INTEGER NOT NULL DEFAULT 0,
  stops_totaal INTEGER NOT NULL DEFAULT 0, tags_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL
);
```

- Zet indexen op `trips(expires_at)`, `trip_owner_emails(email)`, `trip_chat(trip_id, at)`.
- Seed `landen`, `seizoenswaarschuwingen`, `voorbeeldreizen` en `destination_stats` uit bestaande statische data/migraties, zodat homepage, seizoenen en voorbeeldreis vanaf dag 1 werken.
- `plan_data` blijft een JSON-string met dezelfde vorm richting clients. Serverkeys (`shareToken`, `_participants`, `_session`, `_chat`, `_generation`, `_activity`, `_stepConfirmations`, `_fieldConfirmations`, `sharePaid` enz.) worden nooit blind uit clientinput overgenomen.
- Chat NIET meer in `plan_data` opslaan: schrijf naar `trip_chat` en voeg `_chat` server-side weer samen in GET/POST-responses. Dit voorkomt dat elke chatbericht de volledige reis-JSON herschrijft.
- Bewaar `token_enc` versleuteld (AES-GCM via WebCrypto, sleutel in `TOKEN_ENC_KEY`) voor e-mailherstel; lookup gebeurt altijd via `token_hash` (SHA-256). Ruwe codes niet in `plan_data` opslaan.
- Geen RLS: alle toegang via server-side repository met token-hash/rolcontrole. `view` mag niet muteren; `edit` mag reisinhoud en chat muteren.
- Voeg rate limiting toe via Durable Objects (niet in-memory `Map`): token-lookups (10/min/IP+code), ReX (30/min/IP), herstelmail (60s/e-mail), bevestigingsmail (30s/token).

## 2. Token-first API's en serverlogica

Behoud bestaande URL-contracten zoveel mogelijk voor de frontend en vervang de implementaties:

- `lib/db/trips.ts` (nieuw): repository met `maakToken`, `hashToken`, `encryptToken`, `decryptToken`, `zoekOpCode`, `maakPersoonlijkeReis`, `maakGedeeldeReis`, `werkReisBij`, `haalChat`, `voegChatToe`, `verwijderReis`, `haalVoorbeeldReis`, `werkStatsBij`.
- `app/api/reisplannen/reiscode/route.ts`:
  - POST maakt/update persoonlijke of gedeelde reis.
  - Gebruik cryptografisch veilige 8-cijferige generatie (`crypto.getRandomValues` met uniforme verdeling), uniqueness via `UNIQUE(token_hash)` + retry.
  - Bewaar `trip_owner_emails` bij `ownerEmail`; `personal` = 365 dagen, `shared` = 30 dagen (bestaand gedrag).
  - Update optimistic locking met `WHERE id=? AND version=?` + retry/jitter; geen volledige tabel-scan.
- `app/api/reisplannen/reiscode/[code]/route.ts`: GET lookup op hash; 400/404/410/429 zoals nu; `mode`, `bestemming`, `plan_data`.
- `app/api/reisplannen/share-pay/route.ts`: blijft endpointnaam, maar schrijft gedeelde reis in D1; ondersteunt `share_role` (`view`/`edit`), retourneert `{ success, token }`; verwijder alle `globalThis`/in-memory fallbacks.
- `app/api/reisplannen/share/[token]/route.ts`: GET/POST gedeelde reis; behoud alle bestaande acties (presence, chat, step confirmations, generation claim/complete/release, wizardberichten, activity). Server-side chat naar `trip_chat`; presence/pen/generation naar Durable Object-state; `plan_data` naar D1; broadcast na save via DO-stub met `waitUntil` (fouten blokkeren save niet; polling-fallback blijft).
- `app/api/reisplannen/share/[token]/bel/route.ts`: LiveKit-token en `bel_actief`-signaal blijven; broadcast via DO; `BELLEN_UIT` respecteren. Ongebruikte `bel_verbruik`-tabel niet porten tenzij de teller daadwerkelijk wordt gebruikt.
- `app/api/reisplannen/reiscode/notify/route.ts`: bevestigingsmails + herstel op e-mail via `trip_owner_emails` (geen scan door 500 reizen); decrypt token alleen voor de mail; generieke respons bij herstel; Resend-calls behouden; rate limit via DO.
- Voeg `DELETE /api/reisplannen/reiscode/[code]` toe voor verwijderen van een reis met edit-code (pariteit voor verdwenen account-delete).
- `app/api/populaire-reizen/route.ts` en `voorbeeld/route.ts`: lees uit `destination_stats`/`voorbeeldreizen` (en eventueel publieke stats van echte reizen), niet elke keer alle trip-JSON parsen; bij save `destination_stats` atomisch bijwerken. Seed voorbeeldreizen zodat endpoints ook bij lege D1 werken.
- `app/api/seizoen/route.ts`: lees `landen`/`seizoenswaarschuwingen` uit D1 met één batch-query; `Cache-Control` behouden.
- `app/api/admin/cleanup-expired-trips/route.ts`: D1 delete van verlopen rijen in kleine batches (bijv. maximaal 100 per cron-run, `DELETE ... WHERE id IN (SELECT id ... WHERE expires_at < ? LIMIT 100)`), daarna ook verlopen `media_cache`/`geo_cache`; koppel aan Cloudflare Cron Trigger (nachtelijks). `CRON_SECRET`-route kan als handmatige trigger blijven bestaan.

Verwijder volledig uit runtime:

- `lib/supabase.ts`, `lib/reisplannen.ts` account-save, `lib/plan.ts` (premium), `app/api/stripe-checkout`, `app/api/stripe-webhook`, `app/api/mijn-account/verwijder-gegevens`, Supabase/Stripe-afhankelijke UI.
- `scripts/generate-search-index.ts` hoeft geen Supabase meer te gebruiken.

## 3. Realtime via Durable Object `ReisKamer`

- Definieer in `wrangler.jsonc` DO-binding `REIS_KAMER` met SQLite-migratie.
- WebSocket-endpoint: `/api/reisplannen/share/[token]/ws` (nieuw). Worker valideert token-hash + expiry en stuurt upgrade door naar `REIS_KAMER.idFromName(tokenHash)`.
- Gebruik **WebSocket Hibernation API**; sla alleen kleine/duurzame room-state op in DO SQLite (`_participants`, `_session`, penhouder, `_generation`, laatste activiteit); grote plannen blijven in D1.
- Behoud exact de bestaande eventnamen en payloads: `plan_gewijzigd`, `chat_bericht`, `bel_actief`, `kalender_maand`, `typt_wijziging`, `scroll_waarde`, `interactie_waarde`.
- `lib/realtime-reisplannen.ts`: behoud de bestaande exports/signaturen (`abonneerOpDeelUpdates`, `broadcastKalenderMaand`, `broadcastTypt`, `broadcastScroll`, `broadcastInteractie`) maar vervang Supabase-kanaal door WebSocket-client. Ephemeral events (typen, scroll, interactie, kalender, bel-signaal) gaan rechtstreeks over de WebSocket naar de DO; content/chat lopen via de bestaande POST-route → D1 → DO-broadcast.
- Server-broadcasthelpers in share/bel-routes roepen de DO-stub aan; fallback bij DO-fout: client polling blijft werken.
- `GET /api/reisplannen/share/[token]` merge't live DO-state (`_participants`, `_session`, `_generation`) met D1-`plan_data` en `trip_chat`, zodat herverbinden en polling dezelfde vorm zien.
- Presence-heartbeats en pen-wisselingen veroorzaken geen D1-write per seconde; alleen echte plan-/chatwijzigingen schrijven naar D1.

## 4. ReX performance-optimalisatie

### Hoofdregel

`/api/rex` doet alleen nog de AI-generatie en licht valideren/sanitizen. Geen Wikipedia-, Nominatim- of ORS-calls in de hoofdrequest.

### Permanente wijzigingen in `app/api/rex/route.ts`

- Verwijder Supabase-auth; rate limit op IP via Durable Object (`RexGuard`), behoud 429/Retry-After.
- Verwijder inline `verrijkCampingCoordinaten`, `verrijkDagenMetFoto` en `verrijkHighlightsMetFoto` uit alle actiepaden.
- Retourneer direct de kernplanning; laat foto’s leeg/fallback via bestaande destination-images-fallback. Voeg eventueel `verrijking`-metadata toe zonder bestaande responsevelden te breken.
- Gebruik Gemini `responseMimeType: 'application/json'` + `responseSchema`; geen `/\{[\s\S]*\}/`-regex meer op de hoofdroute: `trim()` + eerste `{`/laatste `}` pakken, `JSON.parse`, fallback-parser alleen bij fout.
- Sanitize in één lineaire pass met bekende velden en harde lengte-/aantallimieten; geen onnodige deep-clones of dubbele serialisatie.
- Verlaag model-fallback naar maximaal 2 pogingen met korte time-outs; geen vier sequentiële model-calls.
- Splits grote output waar nodig zonder functionaliteitsverlies:
  - `genereer_plan`: bij lange reizen (bijv. > 10 dagen) dagplanning in brokken van 7–10 dagen genereren en server-side samenvoegen tot exact hetzelfde responsecontract; maximaal 2 gelijktijdige Gemini-calls.
  - `reisvoorzieningen` en `haal_bezienswaardigheden`: behoud aantallen, maar verdeel over hooguit 2–3 kleinere calls als meting laat zien dat één response te groot/duur is.
  - `herbereken_route`: stuur compacte huidige samenvatting/alleen geraakte dagen mee in plaats van volledige JSON als dat kan zonder veldverlies; response blijft volledige dagplanning.
- Verplaats serverbenodigde constanten (`LANDMARK_BY_DESTINATION`, `isVlagOfKaartBeeld`) naar een lichte module (`lib/landmarks.ts`) zodat de API-route niet de complete client-`destination-images.ts` meebundelt.
- Verwijder ongebruikte SDK-dependencies (`@google/*`, `openai`, `nodemailer`, `@daily-co/*`, `stripe`, supabase-packages) na controle; ReX gebruikt al directe `fetch` naar Gemini.
- Geen `maxDuration`-exports meer; Workers HTTP kent geen harde wall-clocklimiet zolang de client verbonden is. CPU-budget blijft de meetlat.

### Nieuwe verrijkings-API's

- `app/api/media/verrijk/route.ts` (of `/api/rex/verrijk`):
  - Input: maximaal 12 items `{ key, naam }` per request.
  - Dedupe + normaliseer keys; één D1 batch-query op `media_cache`.
  - Alleen cache-misses: **één** MediaWiki-batchrequest (`action=query&titles=...&prop=pageimages&piprop=thumbnail|original&pithumbsize=1600`) in plaats van per highlight 12 sequentiële calls.
  - Maximaal één fallbackrequest; daarna null/fallback; resultaat 30 dagen cachen in `media_cache`.
- `app/api/geo/route.ts`:
  - Input: maximaal 5 ontbrekende campingcoördinaten `{ key, query }`.
  - Batch-query `geo_cache`; alleen misses via Nominatim met 1 req/s en korte timeout; resultaat 90 dagen cachen.
  - Gebruik AI-coördinaten als ze numeriek geldig zijn; geocode alleen ontbrekende/ongeldige coördinaten.
- Client:
  - Na ontvangst van AI-plan direct dashboard tonen met fallbackfoto’s.
  - Achtergrondqueue start kleine batches voor zichtbare highlights/dagen/ontbrekende campings; patch state en sla gewijzigd plan gedebounced onder de reiscode op.
  - Bij falen/time-out: bestaande fallback blijft staan; geen blokkerende foutmelding.
  - Houd concurrency laag (max 2 batches tegelijk) en stop bij unmount.

### Caching en budgetten

- D1-caches: `media_cache`, `geo_cache`; altijd batch-read per request.
- R2: OpenNext incremental cache; eventueel ORS-routecache (`route-service.ts`) en grote statische JSON; cache-key op genormaliseerde waypoints + voertuigprofiel.
- `lib/route-service.ts`: `'use cache'` behouden als OpenNext/R2 dit ondersteunt; anders expliciete cache-wrapper rond ORS-resultaat zonder gedrag te wijzigen.
- Harde budgetten: hoofd-ReX max ~2–4 externe subrequests; verrijkingsbatch max ~10–15; geen request boven 50 subrequests; p95 CPU onder Workers-Free-limiet (meet in Cloudflare logs; doel geen `exceededCpu` bij 7- en 30-daagse reizen).
- Houd `prompt`- en responsegroottes klein (realistische `maxOutputTokens`, geen 65536 als lager volstaat) en log per fase `performance.now()` + subrequesttelling.

## 5. Frontend en token-only flow

- `app/reisplanner/page.tsx`:
  - Verwijder alle Supabase-authstate, `onAuthStateChange`, `handleAuth` en auth-popup; bestaande code-invoer + herstelmail blijven.
  - Verwijder account-autosave (`saveReisplan`); solo-reizen worden na generatie en bij wijzigingen onder eigen reiscode opgeslagen/bijgewerkt via `/api/reisplannen/reiscode`.
  - Houd `?c=` persoonlijke en `?t=` gedeelde modus exact werkend; bij openen via code dezelfde state/URL-cleanup als nu.
  - Intro/startflow mag niet meer om login vragen; “Plan voor jezelf”/ReX werkt direct anoniem.
- `app/reisplanner/components/reisdashboard.tsx`:
  - Verwijder `saveReisplan`, `getUserPlan`, `onOpenAuth`, `isPremium`, `onUpgrade`-paden en premium-gates; opslaan gaat altijd via token-API.
  - Reiscode-modal (kopiëren, link, e-mail naar reizigers, eigenaar-email voor herstel) blijft; toon code duidelijk na eerste save.
  - Voeg eventueel “Reis verwijderen” toe via token-DELETE (alleen edit-code).
- `app/components/Header.tsx`:
  - Verwijder Supabase-authstate en login/signup-modal/buttons; vervang door code-open-actie (bestaande code-invoer/`reis-code-open` hergebruiken) en behoud zoeken/delen.
  - Verwijder accountlink uit mobiel menu/bottomnav waar die naar `/mijn-account` leidt.
- `/login` en `/mijn-account/**`:
  - Verwijder accountportaalpagina's en sidebar; voeg tijdelijke redirects toe (`/login` → `/`, `/mijn-account*` → `/reisplanner`), zodat bestaande links niet 404'en.
  - Verwijder `mijn-reis`-accountlijst, `mijn-reisverhaal`-premiumpagina en plaatserverwijzingen; behoud `favorieten/mijn-campings/mijn-uitrusting` alleen als losse publieke pagina's als ze zonder account nuttig blijven, anders verwijderen (geen dode links).
- `app/reisplanner/layout.tsx`: verwijder hardcoded Vercel-URL; gebruik nieuw domein/env.
- `app/reisplanner/components/deelchat.tsx`: LiveKit-client blijft; alleen realtime-broadcast via nieuwe client/DO.
- `/api/reisplannen/reiscode/notify`-UI en homepage `reis-code-open`: behouden, inclusief generieke herstelrespons.

## 6. Cloudflare/OpenNext-inrichting

- Installeer `@opennextjs/cloudflare` en `wrangler` (dev); voeg scripts toe: `preview`, `deploy`, `upload`, `cf-typegen`.
- `wrangler.jsonc`: Worker met static assets `.open-next/assets`, `nodejs_compat`, `global_fetch_strictly_public`, D1-binding `DB`, R2-binding `NEXT_INC_CACHE_R2_BUCKET` (en optioneel `RX_CACHE`), DO-binding `REIS_KAMER` + SQLite-migratie, Images-binding als `next/image`-optimalisatie nodig is, Cron Trigger voor cleanup.
- `open-next.config.ts`: R2 incremental cache; compatibiliteit voor `cacheComponents`/`partialPrefetching` testen; `experimental.agentFeedback` verwijderen. Als `cacheComponents` niet werkt: uitzetten en `'use cache'` vervangen door expliciete R2/D1-cache.
- `next.config.ts`: `initOpenNextCloudflareForDev()` toevoegen; `.open-next` in `.gitignore`; `public/_headers` voor `/_next/static/*` immutable caching.
- `next/image`: testen met Images-binding; als gratis transformatie niet beschikbaar/ongeschikt is, custom loader of directe remote URLs gebruiken zonder gebroken beelden.
- Vercel-specifieke zaken verwijderen: `maxDuration`-exports, Vercel-fallback-URL's, Vercel-cronverwachtingen.
- Secrets/omgevingsvariabelen: `GEMINI_API_KEY`, `ORS_API_KEY`, `OSRM_BASE_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL`, `NEXT_PUBLIC_SITE_URL`, `BELLEN_UIT`, `TOKEN_ENC_KEY`; verwijder Supabase/Stripe-variabelen; `.env.example` bijwerken. `NEXT_PUBLIC_*` op buildtijd instellen; secrets via `wrangler secret put`.
- Package-opruiming: verwijder ongebruikte runtime-dependencies en Supabase/Stripe-imports; controleer Worker-bundelgrootte/startup.

## 7. Implementatievolgorde

1. **Branch + Cloudflare-fundament:** OpenNext/Wrangler-config, D1-bindings, migraties, seed statische data/voorbeeldreizen; `next build` + `opennextjs-cloudflare preview` werkend krijgen.
2. **D1-repository + token-API's:** `reiscode`, `reiscode/[code]`, `share-pay`, `share/[token]`, `notify`, cleanup, seizoen, populaire reizen; dev-fallbacks en Supabase verwijderen; unit/API-tests voor tokenhash, expiry, rollen, rate limits.
3. **Realtime DO:** `ReisKamer` + WebSocket-endpoint + client-rewrite; serverbroadcasts; presence/chat/pen/generation; polling-fallback; testen met twee browsers.
4. **ReX splitsing:** hoofdroute zonder verrijking, Gemini-schema/chunking, verrijkings- en geo-endpoints, D1/R2-caching; clientqueue en progressief patchen/opslaan.
5. **Token-only frontend:** auth-UI/accountpagina's verwijderen/redirecten, reisplanner/dashboard opslaan via code, Header/code-invoer, LiveKit behouden, premium/Stripe paden verwijderen.
6. **Cloudflare-productie:** cron, headers, images/cache, secrets, domein/redirects, package-opruiming; `opennextjs-cloudflare build` + preview.
7. **Validatie en cutover:** volledige regressietest en performance-meting; daarna Workers deploy en DNS omzetten. Vercel/Supabase blijft als read-only rollback beschikbaar; geen data-sync nodig (schone start).

## 8. Validatie en acceptatie

- `npx tsc --noEmit`; `npm run build`; `opennextjs-cloudflare build` en `preview` zonder Supabase/Stripe-referenties (`grep` controle).
- D1 lokaal: migraties toepassen, seed data controleren; tokenhash-lookup, expiry 410, ongeldige code 400/404, edit vs view, cleanup-batch, owner-email herstel.
- Functionele E2E (Playwright, bestaande dependency):
  - Homepage → ReX genereren → plan verschijnt direct → fallbackfoto’s → verrijking vult echte foto’s/coördinaten → opslaan onder code → herladen met `?c=` → wijzigen en opnieuw opslaan.
  - Delen → `?t=` in tweede browser/context → live planwijzigingen, presence, penhouder, chat, typ-/scroll-/kalender-/interactiesignalen → polling-fallback bij weggevallen WebSocket.
  - Bellen met LiveKit (of `BELLEN_UIT=1` nette weigering), bevestigingsmail en herstelmail (Resend gemockt), verlopen code, rate-limit 429, verwijderen via edit-code.
  - Seizoens-API, populaire reizen en voorbeeldreis werken vanaf schone D1 met seeddata.
  - `/login` en `/mijn-account*` redirecten netjes; geen loginverplichting in de reisplanner; alle niet-account reisfuncties (GPX/PDF/print/WhatsApp/kaart/lokale opslag) werken.
- Performance-acceptatie:
  - Geen `exceededCpu` in Cloudflare logs voor ReX-generatie (7 en 30 dagen), verrijkingsbatches, share GET/POST en token-lookup.
  - ReX-hoofdrequest doet alleen Gemini (+ eventueel D1) en blijft onder het subrequestbudget; verrijkingsrequests blijven onder ~15 subrequests.
  - Meet D1 rows read/written, DO requests/GB-s en Worker requests; documenteer resterende risico's. Bij structurele CPU-overschrijding niet stil naar betaald schakelen, maar rapporten met meetcijfers.
