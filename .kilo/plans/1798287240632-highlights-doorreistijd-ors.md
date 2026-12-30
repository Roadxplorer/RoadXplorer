# Plan: Beveiligingshardening + opsplitsen grote pagina's voor snelheid

## Uitgangspunten

- Alle bestaande functionaliteit, URLs/queryparameters, sharecodes en UX blijven werken.
- "Pages opknippen" = grote client-pagina's opdelen in kleinere componenten/modules + lazy-loaded chunks; **geen nieuwe URL-routes** die state/deep-links/shared-sessies zouden breken.
- Bestaande 8-cijferige reiscodes/sharecodes blijven geldig. Nieuwe codes mogen strenger worden, met backward-compatible validatie.
- Security fixes eerst (klein, testbaar, direct deploybaar), daarna de refactors in losse stappen met regressietests.
- Geen betaalde/nieuwe diensten toevoegen.

## Fase 1 — Beveiliging (prioriteit: Critical/High eerst)

### 1.1 Stored XSS en URL-validatie (Critical)
- `app/reisplanner/components/interactievekaart.tsx`: `highlightImg` escapen in Leaflet-popup (nu ongeescapete `innerHTML`) en popup-inhoud waar mogelijk via DOM/`textContent` opbouwen.
- Centrale helper `sanitizeExternalImageUrl` toevoegen voor `foto`-URL's (alleen `https:`-allowlist voor Wikimedia/Unsplash/eigen domein; `data:image/*` alleen met maximale grootte). Toepassen in `lib/rex-media.ts`, `destination-images.ts`, `interactievekaart.tsx`, `offline-bundle.ts` (`naarDataUrl` mag geen willekeurige URLs meer fetchen).
- Alle overige `innerHTML`/HTML-stringinterpolaties in kaart- en offline-bundle-code nalopen op escaping.

### 1.2 Autorisatie share/reiscode (Critical/High)
- `app/api/reisplannen/share/[token]/route.ts`: rol (`view`/`edit`) bepalen vóór alle mutatiepaden; `view` mag geen `wizardBerichten`, `generationAction`, `plan_data` of `presenceOnly`-bypass schrijven. Alleen expliciet toegestane presence/chat-acties.
- `app/api/reisplannen/reiscode/route.ts`: bij update geen vrij spel voor `expiry`, `mode`, `ownerEmail`, `share_role`; alleen geldige velden + eigenaar/rolcontrole; serverkeys strippen.
- `plan_data`-updates valideren via allowlist/DTO en maximale body-/string-/arraygroottes (ook `share-pay`, `share/[token]` POST).
- Admin cleanup (`app/api/admin/cleanup-expired-trips/route.ts`): **fail closed** als `CRON_SECRET` ontbreekt, timing-safe vergelijking, rate limit.

### 1.3 Tokens, rate limits en realtime (Critical/High)
- Globale per-IP-limieten toevoegen aan alle tokenroutes, óók zonder token in de key: `GET/POST share/[token]`, `reiscode` GET/POST, `share-uitnodigen`, `notify`, `share-pay`, `signaal` GET/POST, `bel`, LiveKit-config, websocket-upgrade.
- `share/[token]/signaal`: token in D1 verifiëren (bestaat/verloopt), rol controleren, eventnamen whitelisten, payloadgrootte begrenzen.
- Durable Object/websocket: `view`-sockets mogen geen mutatie-/plan-events broadcasten; `bronId` altijd server-side zetten; payload-/berichtgroottelimiet.
- `lib/rate-limit.ts`: trust alleen `CF-Connecting-IP` (of gevalideerde proxy), fallback-map begrenzen/opschonen en in productie **fail closed** bij DO-fouten.
- Tokenmigratie: bestaande 8-cijferige codes blijven werken; nieuwe codes krijgen meer entropie (bijv. 12 tekens URL-safe) en tokenhash krijgt peppering met `TOKEN_ENC_KEY`; migratiepad voor bestaande rijen documenteren.

### 1.4 Secrets, PII en foutafhandeling (Critical/High)
- `lib/tokens.ts`: verwijder hardcoded fallback voor `TOKEN_ENC_KEY`; productie moet fail-closed zijn. Verwijder plaintext `shareToken` uit `plan_data` (bestaande data migreren; recovery via `token_enc`).
- Publieke DTO's voor `GET share/[token]`, `GET reiscode/[code]`, `GET signaal` en `/api/populaire-reizen/voorbeeld`: strip alle `_`-serverkeys, owner-emails, `shareToken`, `sharePaid`, `_participants`, `_chat`, `_activity`, huisadres/startcoördinaten.
- Geen ruwe `e.message`/providerfouten meer retourneren; generieke foutmelding + request-id, details alleen server-side loggen.
- Gemini-key via header `x-goog-api-key` sturen i.p.v. `?key=` in `app/api/rex/route.ts` en `lib/gemini.ts`.
- LiveKit: `envValue` consistent gebruiken, unieke random identity per caller, korte TTL, token-minting rate-limiten, `BELLEN_UIT` consistent.

### 1.5 Abuse-limieten voor zware routes (High/Medium)
- Body-size parser + caps op prompts/arrays (`dagPlanningsLijst`, `geselecteerdeHighlights`, routepunten, chatgeschiedenis).
- Rate limits toevoegen aan `/api/route`, `/api/route-stats`, `/api/seizoen`, `/api/populaire-reizen*`, `/api/livekit/config`; bestaande AI/lodging/media/geo-limieten aanscherpen en globale budgetten toevoegen.
- `media/verrijk`, `geo`, `lodging/candidates`: caps verlagen, D1-cache-writes begrenzen, geen onbegrensde attacker-gekozen cachekeys.
- CSRF/origin-check voor browser-POST-routes: `Origin`/`Sec-Fetch-Site` tegen allowlist + verplicht `application/json` waar passend.
- `lib/d1-client.ts`: identifiers whitelisten, ongebruikte `escSql` verwijderen; prepared statements/bindings behouden.

### 1.6 Security headers/CSP (Medium)
- `next.config.ts` of response-wrapper in `custom-worker.ts`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (of stricter), `Permissions-Policy` (camera/microfoon alleen indien call actief), `X-Frame-Options: DENY` / `frame-ancestors 'none'`, HSTS.
- CSP eerst in **Report-Only** met allowlist voor: Next assets, Leaflet/unpkg (of liever Leaflet lokaal bundelen later), kaarttegels, Wikimedia/Unsplash, Open-Meteo, Supabase, LiveKit/Daily, Google Fonts indien gebruikt. Na controleren van report-only violation logs overgaan op enforce.
- Controleer alle externe origins en strip onnodige third-party scripts.

## Fase 2 — Grote bestanden opsplitsen + lazy loading (snelheid)

### 2.1 Eager bundle-edges eerst verbreken
- `page.tsx`: ongebruikte `InteractieveKaart`/`Suspense` imports verwijderen; `DossierKolom` dode `LiveReisOverzicht`-tak verwijderen.
- `DeelChat` lazy loaden en `livekit-client` pas dynamisch importeren bij daadwerkelijk starten van een call (types type-only).
- `DatumsStap` (react-day-picker/date-fns) lazy loaden.
- `InteractieveKaart` via `next/dynamic(..., { ssr: false })` met vaste placeholderhoogte; bestaande `opgeslagenRoute`/callbacks behouden.
- `WeatherWidget`/`DailyWeatherForecastCard` lazy + client-side cache/dedupe per locatie/datum; `offline-bundle` pas dynamisch importeren bij klik; `DagDetailModal` alleen mounten/openen wanneer nodig.
- Daarna `ReisDashboard` en `ChatWizard` vanuit `page.tsx` lazy loaden; `WORLD_DESTINATIONS` statisch in constants houden voor deep-link prefill.
- Dead dependency `maplibre-gl` verwijderen na controle.

### 2.2 `app/api/rex/route.ts` (1.715 regels) opsplitsen
- Dunne dispatcher in `route.ts` (rate limit/body/error mapping blijft).
- Nieuwe modules: `lib/rex/gemini.ts` (call/fallback/timeout), `lib/rex/prompts.ts` (rubric + promptbuilders), `lib/rex/normalize.ts` (tempo/highlight/verblijf/foto-normalisatie), `lib/rex/actions/{voorzieningen,chat,verhaal,plan,highlights,herbereken}.ts`.
- Alle actienamen, request-/responsevelden, statuscodes, sanitization en fallbackgedrag exact behouden; server-only helpers per actie dynamisch importeren waar nuttig.

### 2.3 `app/reisplanner/components/reisdashboard.tsx` (6.061 regels) opsplitsen
- `types/reisDashboard.ts` + pure helpers (datum, budget, filters, foto's, checklist/attention, drukte).
- Hooks: `useDashboardPlanning`, `useDashboardPhotos`, `useDashboardPersistence`, `useDashboardExports`, `useDashboardVoorzieningen`.
- Views: `DashboardHero/ReisbriefStrip`, `ItineraryColumn` + `DayCard`, `MapColumn`, `AssistantColumn`, `CommandPalette`.
- Modals naar `components/dashboard/modals/*` (highlights, route edit, planning/PDF, day edit, campings, checklist, reiscode, notities, ReX, voertuig, boekingen, story/photos, budget).
- Behoud: alle `ReisDashboardProps`/callbacks, localStorage-keys, `#pdf-export-area`, beforeunload-dirty state, auto-save van reiscode/voorzieningen/route, shared-role gedrag.

### 2.4 `app/reisplanner/page.tsx` (3.575 regels) opsplitsen
- Pure helpers (serialisatie, participant-merge, prefill, eerste onvolledige stap) naar module.
- Hooks: `useReisplannerDeepLinks` (URL-parse/cleanup), `useSharedReisSession` (laden/merge/presence/pen/broadcast/autosave), `useReisGeneration` (consent/quorum/claim/heartbeat/chunking/parallel highlights/retry/opslaan).
- Views: `SharedBanner`, `IntroScreen`, `SharedLobby`, `ShareModal`, `NaamModal`, live notificatie.
- Exact behouden: alle queryparams (`start`, `t`/`token`, `c`/`code`, `voorbeeld`/`demo`, `nieuw`, homepage-prefill), beide prop-sets voor shared/personal, generation timeouts/chunks/retries, auto-save en background enrichment.

### 2.5 `app/reisplanner/components/interactievekaart.tsx` (2.587 regels) opsplitsen
- Modules: `map/geo.ts` (coördinaten, geocode-cache, landsgrenzen), `map/route.ts`, hooks (`useKaartVoorzieningen`, `useKaartStopsHighlights`, `useKaartRoute`, `useKaartFilters`), Leaflet-loader/markers/layers, UI (`KaartToolbar`, `KaartLegenda`, `KaartLaagFilters`, zoomcontrols).
- Behoud alle props/callbacks, storage-keys (`rx_kaart_filters`, voorzieningen-versiesleutel), API-endpoints en route-cachegedrag.

### 2.6 `chatwizard/ChatWizard.tsx` (2.028 regels), `live-kaart.tsx` (928), `rex-live-journey.tsx` (742), `dagdetailmodal.tsx` (686), `weatherwidget.tsx` (554)
- ChatWizard: hooks `useWizardChat`, `useLandSelection`, `useWizardJourneyPreview`, `useWizardStepActions`; waarschuwingsdialogen apart; penmodel/review/confirmatie-exact behouden.
- Live-kaart: `live-kaart/geometry.ts`, `markers.tsx` (SVG's/MovingCamper), `overlays.tsx` (labels/MapUI/FitRoute), dunne root; lazy boundary blijft.
- Live journey: types/derive, `useRouteStats`, `JourneyHeader`, `GenerationProgress`, `JourneySummaryCard`; coördinaten conversie (`[lng,lat]` → Leaflet `[lat,lng]`) behouden.
- Dagdetailmodal: `useDagDetailForm`, hero/edit/programma/highlights/verblijf-secties; alle `onUpdateDag` + `setActieveDagDetail` updates behouden.
- Weatherwidget: `weather-client.ts`, `WeatherCard`, `WeatherWidget`, `DailyWeatherForecastCard`, `WeatherForecastModal`; disabled state voor opgeslagen reizen behouden.

## Validatie en rollout

### Security-tests
- XSS-payload in `foto`-URL van highlight → geen script-executie in popup/offline bundel.
- `view`-rol kan niet schrijven via `presenceOnly`, `wizardBerichten` of generation actions; `view` kan geen signaal/ws mutaties sturen.
- Admin cleanup zonder/with fout secret → 401/503; rate limits op alle tokenroutes testen vanaf 1 IP met vele codes.
- Response-DTO's bevatten geen owner-emails/serverkeys/startcoördinaten.
- `curl -I` op /, /reisplanner, API-routes: headers aanwezig; CSP Report-Only violations monitoren daarna enforce.
- `TOKEN_ENC_KEY` ontbrekend in productie → fail closed; geen plaintext shareToken meer in responses/plan_data.
- Foutresponses bevatten geen ruwe provider/D1-meldingen.

### Regressietests (functionaliteit blijft gelijk)
- `/reisplanner` met `?start=1`, `?t`/`?token`, `?c`/`?code`, `?voorbeeld`/`?demo`, `?nieuw=1` en homepage-prefillparams.
- Shared lobby/pen/quorum/reconnect, chat/call, generation chunking/retry/background enrichment, autosave.
- Kaartlagen/route/voorzieningen, route persistentie, PDF/GPX/offline bundel, weer 15 dagen, dagmodal, opslaan/heropenen zonder extra API-calls.
- `npx tsc --noEmit`, ESLint op gewijzigde bestanden, productie build + Cloudflare deploy.

### Rollout
- In aparte commits/deploys: eerst securityfixes (1.1–1.4), daarna 1.5/1.6, daarna per refactorstap lazy-loading en file-splitsing.
- Bundlegrootte/LCP/TTI vóór/na meten op `/reisplanner`; controleren dat lazy chunks pas geladen worden wanneer nodig.
- CSP eerst Report-Only deployen, violation logs controleren, daarna pas enforced.
