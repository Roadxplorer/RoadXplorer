# Belknop zichtbaar maken (zwevend, naast chatknop)

## Huidige situatie (waarom er nu geen knop te zien is)
- De belknop bestaat al: telefoon-icoon in de header van het DeelChat-paneel (`app/reisplanner/components/deelchat.tsx:243`), met gespreksbalk (deelnemers, mute, ophangen) eronder.
- Hij wordt door drie lagen verborgen:
  1. Alleen zichtbaar in gedeelde modus (`isSharedMode && sharedToken`, `app/reisplanner/page.tsx:2609`) én alleen als het chatpaneel **open** staat. De zwevende chatknop toont hooguit een telefoon-badge als een reisgenoot al belt (`deelchat.tsx:425`).
  2. Achter env-gate: `belEnabled={process.env.NEXT_PUBLIC_BELLEN_AAN === '1'}` (`page.tsx:2616`), standaard `false` — en de var is nergens gedocumenteerd.
  3. Niet gepusht: de bedrading (`belEnabled`/`belActiefNaam` doorgeven, `belActief`-state) zit in de lokale `page.tsx`-WIP (conflictmelding) en niet in commit `b71f3df`; op de remote is de knop dus uit.
- Endpoint, maandelijkse teller (10.000 deelnemer-minuten, fail-closed), Daily-SDK en privacytekst zijn wél al gepusht (commit `b71f3df`).

## Besluit
- **Zwevende belknop naast de zwevende chatknop** in gedeelde modus: altijd zichtbaar als bellen ingeschakeld is, 1 tik = gesprek starten of meedoen; het chatpaneel (met gespreksbalk) klapt dan open. De bestaande knop in de paneel-header blijft staan (zelfde gedrag/aria-labels).

## Implementatiestappen
1. **Env-gate aanzetten en documenteren**
   - `NEXT_PUBLIC_BELLEN_AAN=1` zetten in `.env.local` en in de hosting-env (Vercel). Let op: `NEXT_PUBLIC_*` wordt bij build gebakken → herdeploy nodig na het zetten.
   - Vars vastleggen in `.env.example`: `NEXT_PUBLIC_BELLEN_AAN`, `DAILY_API_KEY`, `BELLEN_UIT` (kill switch, server-side).
   - Server blijft fail-closed zonder deze instellingen (`BELLEN_NIET_INGESTELD` / `BEL_TELLER_NIET_INGESTELD` → 503, chat blijft werken) — bestaande foutafhandeling in `deelchat.tsx` volstaat, geen nieuwe UI nodig.
2. **Bedrading in `page.tsx` pushen**
   - Verifiëren dat de lokale WIP volledig is: `belActief`-state (`page.tsx:356`) wordt vanuit de `onBelSignalering`-callback van `abonneerOpDeelUpdates` gezet (met timeout-herstel, `page.tsx:1077-1080`) en `belEnabled`/`belActiefNaam` aan `DeelChat` doorgegeven (`page.tsx:2616-2617`).
   - Pushen zodra de conflictmelding-WIP compileert, óf alleen de bellen-hunks uit `page.tsx` selectief stagen (`git add -p`) zodat de knop op de remote verschijnt zonder de nog niet-compilerende WIP mee te nemen.
3. **Zwevende belknop in `deelchat.tsx`**
   - Renderen naast de zwevende chatknop wanneer `belEnabled && sharedToken && belStatus === 'idle'` (DeelChat wordt alleen in gedeelde modus gerenderd, dus geen extra modus-check nodig).
   - Plaatsing: **links van de chatknop** (bijv. `right-[4.5rem] bottom-4 sm:bottom-5`), niet erboven — zo overlapt hij niet met de ongelezen-berichten-popup (die ook rechtsboven de chatknop zweeft).
   - Klik: eerst `setOpen(true)` (gespreksbalk wordt zichtbaar), dan bestaande `startBel()`; bestaande aria-labels hergebruiken (`deelchat.tsx:247-248`).
   - Status: amber `animate-pulse` als `belActiefNaam` gezet is (zelfde styling als paneel-knop, `deelchat.tsx:249`). De telefoon-badge op de chatknop (`deelchat.tsx:425`) kan dan weg (status staat al op de belknop) — óf behouden, maar niet beide als afzonderlijke bronnen van waarheid.
4. **Migratie + sleutels live zetten** (voorwaarde om écht te kunnen bellen)
   - Migratie `supabase/migrations/20261215_bel_verbruik_teller.sql` toepassen (SQL-editor of `supabase db push`); zonder tabel weigert de endpoint fail-closed.
   - `DAILY_API_KEY` in hosting-env; Daily-dashboard: spending limit $0 (had-€0-backstop uit het bel-plan).

## Validatie
- `npx tsc --noEmit` en `npm run build` groen op de gepushte set (conflictmelding-WIP afgerond óf selectief gestaged).
- Twee browserprofielen (waarvan één incognito/gast met alleen deelcode) in dezelfde gedeelde reis:
  - Belknop zichtbaar **zonder** eerst de chat te openen; tik = paneel opent + gesprek start; elkaar horen, deelnemersnamen kloppen, mute en ophangen werken; gast met rol `view` kan meedoen.
  - Tweede profiel ziet amber-pulse op de knop ("X is aan het bellen") en doet met 1 tik mee.
  - Microfoon geweigerd → bestaande nette melding; chat blijft werken.
- Knop afwezig als `NEXT_PUBLIC_BELLEN_AAN≠1` of buiten gedeelde modus; bij bereikte maandlimiet melding uit `BEL_LIMIET_BEREIKT`.
- Snelle check mobiel (iOS Safari + Android Chrome): knop overlapt chatknop/popup niet, HTTPS voor mic.

## Buiten scope
- Bellen buiten gedeelde sessie, PSTN/lijst met bellers, video/opname, belnotificaties aan offline reisgenoten (zie bel-plan 1797359362465).
- Wijzigingen aan pen-model, conflictmelding of share-route.

## Risico's en afdekking
- **`NEXT_PUBLIC_BELLEN_AAN` vergeten na herdeploy** → knop blijft onzichtbaar terwijl alles werkt; documentatie in `.env.example` + test op staging vóór productie.
- **Overlap zwevende elementen** (belknop/chatknop/popup) → belknop links van chatknop plaatsen en op mobiel visueel testen.
- **Dubbele meldingen/status** (badge én knop) → één bron: `belActiefNaam` uit `page.tsx`; badge verwijderen of bewust behouden.

---

## Vervolg: `account-missing-payment-method` bij join (decisie vastgelegd)

### Gebruiksscenario (eigenaar, 15-12-2026)
- Plannen gebeurt **vóór** de reis, meestal thuis vanaf pc/laptop, met **meerdere personen**; bellen moet dus multi-party ondersteunen. Mobiel/onderweg is secundair.
- Gevolg: (a) SFU-architectuur (één verbinding per deelnemer, server-side distributie, triviaal joinen/laat-joinen) past beter dan mesh, waarbij elk paar apart NAT-traversatie + coördinatie van joiners/vertrekkers vraagt; (b) thuis-NAT trapt met STUN meestal door, dus mesh-faalkans op pc is lager dan mobiel — maar signaling-volgorde (broadcast ongeschikt voor SDP/ICE), enumeratie en ontbrekende debugging/analytics blijven mesh-nadelen. Advies: beheerde SFU primair, self-host SFU als kaart uitgesloten; mesh alleen als beide afvallen.

### Symptoom
- Na SQL-migratie + `DAILY_API_KEY`: token-uitgifte slaagt (endpoint doet het), maar Daily's `join()` weigert met `errorMsg: account-missing-payment-method`. Melding in UI toont nu de echte reden (`deelchat.tsx`-catch haalt `errorMsg` uit het foutobject).
- Daily-docs bevestigen: account heeft een creditcard "on file" nodig (billing-pagina dashboard.daily.co/billing); zonder betaalmethode blokkeert Daily elke join als anti-abuse, ook binnen gratis minuten.

### Besluit + directe uitvoering: knoppen verbergen onder `BELLEN_UIT` (15-12-2026)
- Besluit eigenaar: **Daily blijft de provider** (route A). Alle managed alternatieven eisen óók een kaart (Cloudflare bij activatie geverifieerd; LiveKit Cloud verworpen), dus geen herschrijving. Dashboardstap (kaart + spending limit $0) is pas nodig vóór het weer aanzetten.
- Voor nu: telefoonknoppen **verbergen** zolang `BELLEN_UIT=1`. Eén bron van waarheid = server-env `BELLEN_UIT` (geen tweede client-var die kan divergeren, geen `NEXT_PUBLIC_`-spiegel):
  1. **Server** (`app/api/reisplannen/share/[token]/route.ts`, GET): in beide succesresponsen (Supabase + dev-fallback) toevoegen: `bellenAan: process.env.BELLEN_UIT !== '1'`.
  2. **Pagina** (`app/reisplanner/page.tsx`): state `bellenAan` met **default `false`** (verborgen tot bekend — geen flits van de knop). Zetten op beide GET-consumptieplekken: initiële load (`laadGedeeldeReis`, ~regel 565: `setBellenAan(data.bellenAan === true)`) en polling (`verversGedeeldeReis`, ~regel 785: alleen bij `typeof data.bellenAan === 'boolean'`). Doorgeven als `belEnabled={bellenAan}` aan `DeelChat` (vervangt de huidige impliciete default-true); default in `DeelChat`-props op `false` zetten (veilig bij vergeten prop).
  3. **Client** (`deelchat.tsx`): entry-knoppen (zwevend + paneel-header) zijn al gegate op `belEnabled` → verdwijnen vanzelf, inclusief "X is aan het bellen"-balk. Uitzondering: gespreksbalk-conditie (~regel 264) zo aanpassen dat de balk bij `belStatus !== 'idle'` **altijd** zichtbaar blijft (ook bij `belEnabled=false`) — als de killswitch halverwege een gesprek omgaat, blijven mute/ophangen bereikbaar.
  4. **Env**: `BELLEN_UIT=1` zetten in Vercel-env en lokaal `.env.local` (regel toevoegen, bestaande vars ongemoeid laten); herdeploy (Vercel) resp. dev-server herstarten. `.env.example`-comment bij `BELLEN_UIT` aanvullen: "verbergt óók de belknoppen (via share-API `bellenAan`)".
  5. **Weer aanzetten**: `BELLEN_UIT` verwijderen/ongedaan maken + herdeploy; knoppen komen via polling (2–5 s) vanzelf terug — geen codewijziging. Vóór dat moment: Daily-dashboardstap uit route A (kaart + spending limit $0) uitvoeren, anders toont de knop "nog niet geactiveerd".
- Validatie: met `BELLEN_UIT=1` geen belknoppen (zwevend/header/banner) in gedeelde modus, chat werkt normaal, bel-endpoint geeft ongewijzigd 503 `BELLEN_UIT`; knop terug na var verwijderen + refresh; lopend gesprek blijft bedienbaar na flip naar uit. `npx tsc --noEmit` + `npm run build` groen; selectief committen/pushen (share-route, page, deelchat, .env.example).

### Opties overwogen
| Optie | Oordeel |
|---|---|
| **A. Daily + betaalmethode + spending limit $0** | **Gekozen.** Enige optie waarbij bestaande code (token-endpoint, maandteller, belsignaler­ing) ongewijzigd werkt. Gratis 10.000 deelnemer-minuten blijven leidend; kaart is alleen registratie, $0-limiet + onze teller + `BELLEN_UIT` houden het harde €0-principe. |
| B. PeerJS mesh (eigen signaling) | Verworpen als primaire route: STUN ≠ TURN — mobiele CGNAT/symmetrische NAT faalt zonder TURN-relay (die moet je zelf hosten = kosten/ops); gratis PeerJS-cloudbroker is testinfrastructuur zonder garantie; kamer-ID uit 8-cijferige deelcode is enumerabel (mitigatie vereist alsnog server-endpoint met gehashte ID); mesh schaalt slecht bij 4+ deelnemers. Variant "mesh + Supabase-broadcast als signaling" (bestaand kanaal `reisplan:<token>`): geen broker-afhankelijkheid en audio echt serverloos (privacyvoordeel), maar broadcast is vluchtig/zonder volgorde- of levergarantie en rate-limited voor ICE-trickle — SDP/ICE-uitwisseling hoort daar niet thuis; te laat joinen mist de offer. Claims als "95% van sessies is 2-persoons" zijn ononderbouwd (geen telemetrie in codebase). Mesh kan alleen met: door endpoint uitgegeven gehashte peer-namespace (HMAC i.p.v. ruwe deelcode), nette ICE-faal-melding, en acceptatie dat mobiele verbindingen geregeld niet tot stand komen. Nuance bij gebruiksscenario (thuis-pc, multi-party): STUN-punch slaagt op thuis-NAT meestal en audio-mesh tot ~5 personen is qua bandbreedte prima; resterende blokkers zijn signaling-volgorde/broker-afhankelijkheid, enumeratie en blinde debugging — daarom pas route als kaart én self-host beide afvallen. |
| C. Jitsi via meet.jit.si embed | Verworpen voor productie: openbare testdienst van Jitsi (geen SLA, productie expliciet afgeraden), kamernamen open/voorspelbaar = meeluisteren door enumeratie van deelcodes, geen token-gate (AVG/privacyrisico; privacyverklaring noemt Daily). Hooguit als wegwerp-test. |
| D. Jitsi zelf hosten (VPS) | Nu verworpen: VPS-kosten + onderhoud (Prosody JWT-auth, coturn, security updates) strijdig met harde €0 en besluit geen eigen infra te beheren. Alleen heropenen als kaart op Daily categorisch onacceptabel blijkt. |
| E. LiveKit Cloud (Build, gratis) | Door eigenaar verworpen: in eigen dashboard slechts 1.000 minuten gezien (pricingpagina meldt 5.000 WebRTC-minuten; 1.000 = agent-sessieminuten — hoe dan ook onvoldoende/ongewenst). Herschrijfstappen van E blijven herbruikbaar voor F. |
| F. LiveKit-server self-host (VPS) | **Fallback als A afvalt.** Open-source zelfde stack als E: onbeperkt aantal minuten, géén betaalmethode, eigen TURN/TLS. Kostprijs: VPS (enkele €/mnd, dus niet strikt €0) + eigen onderhoud (Docker-updates, coturn, TLS-certificaten). Alleen starten als server beschikbaar is of eigenaar hostkosten accepteert. |
| G. Cloudflare Realtime (SFU+TURN) | **Door eigenaar verworpen na verificatie (15-12-2026): activeren van Realtime vraagt óók een betaalmethode.** Daarmee is G gelijk aan A qua kaart-eis, maar met volledige herschrijving als extra kost — strikt slechter dan A. (Feiten blijven: eerste 1.000 GB egress/maand gratis daarna $0,05/GB; multi-party SFU+TURN.) |
| H. Agora RTC | Verworpen: 10.000 gratis minuten/maand geverifieerd (zelfde bundel als Daily) en token-auth via endpoint lost enumeratie op, maar volledige herschrijving alsnog én zwaardere verwerker (Agora Inc., VS/Singapore) dan G. Alleen heropenen als G bij verificatie afvalt én kaart op Daily onacceptabel is. |
| I. Discord widget/Embedded App | Uitgesloten: widget toont alleen serverleden; Embedded Apps draaien binnen Discord en vereisen Discord-accounts — strijdig met accountloze gastflow via deelcode. |

### Stappen
1. **Daily-dashboard (handmatig, geen code)** — eigenaar (pas nodig vóór het weer aanzetten van bellen; zolang `BELLEN_UIT=1` staat, zie directe uitvoering hierboven):
   - Billing-pagina: betaalmethode toevoegen; direct daarna spending limit instellen op **$0** (laagst mogelijke waarde) en usage-alerts aanzetten.
   - **Stopregel:** dwingt het dashboard een minimumlimiet > $0 af, of weigert de eigenaar een betaalmethode op Daily → niet stilzwijgend accepteren of zelf provider wisselen. Managed alternatieven zonder kaart bestaan niet meer (Daily én Cloudflare geverifieerd kaart-eis; LiveKit Cloud verworpen); resterende routes zijn F (self-host, vereist server) of B (mesh) — eigenaarbesluit vereist.
   - Geen redeploy nodig: accountstatus is server-side bij Daily; volgende belpoging gebruikt hem direct.
2. **Code (klein)** — implementer, `app/reisplanner/components/deelchat.tsx`:
   - In catch én in `error`-eventhandler: als reden `account-missing-payment-method` bevat, toon NL-melding "Bellen is nog niet geactiveerd — de chat blijft gewoon werken." i.p.v. de ruwe Daily-code. Overige fouten ongewijzigd (echte `errorMsg` tonen + `console.error` behouden).
3. **Verifiëren + pushen**: `npx tsc --noEmit`, `npm run build`; selectief committen/pushen (deelchat) in bestaande stijl.
4. **Validatie na dashboardwijziging**:
   - Twee profielen in dezelfde gedeelde reis: bellen starten/meedoen, elkaar horen, deelnemers/mute/ophangen werken; gast (rol `view`) kan meedoen.
   - `bel_verbruik`-rij voor lopende maand loopt op (hartslag-telling in Supabase controleren).
   - Limiettest (handmatig): teller in Supabase tijdelijk op 10000 zetten → nieuwe tokenpoging krijgt 503 `BEL_LIMIET_BEREIKT` met nette melding; daarna terugzetten naar echte stand.
   - Mobiel (iOS Safari/Android Chrome): mic-permissiepad werkt.

### Risico's en afdekking
- Daily wijzigt kaart-eis/free-tier opnieuw → `BELLEN_UIT=1` blijft kill switch; chat blijft altijd werken.
- $0-limiet blijkt in dashboard niet in te stellen → stopregel stap 1. Managed alternatieven zonder kaart zijn uitgeput (Daily + Cloudflare beide geverifieerd); resterend: F (self-host, server vereist) of B (mesh) — eigenaarbesluit, niet zelfstandig kiezen.
- Privacy/AVG ongewijzigd bij route A: verwerker blijft Daily; privacyverklaring klopt al. Bij route E verwerkerstekst vervangen door LiveKit.

### Route E/F: LiveKit (alleen als trigger in stap 1 afgaat)
Deployment-keuze binnen E/F: **F (eigen VPS)** heeft voorkeur zodra een server beschikbaar is (onbeperkt, geen kaart); E (LiveKit Cloud Build) alleen als tussenoplossing. Client-/endpointwerk is in beide gevallen identiek; alleen `LIVEKIT_URL` + sleutels verschillen.
1. **Verificatie vóór code**: voor F — VPS beschikbaar (of eigenaar accepteert hostkosten) bevestigen; Docker-stack (livekit-server + coturn + TLS via reverse-proxy/Let's Encrypt) klaarzetten, API key/secret + `wss://`-URL genereren — secret alleen in server-env (Vercel + lokaal `.env.local`), nooit committen of naar client. Voor E (tussenoplossing) — account aanmaken op Build (gratis), project + API Keys aanmaken; bevestigen dat (a) geen betaalmethode nodig is om te gebruiken en (b) dienst stopt bij 5.000 minuten i.p.v. automatisch af te rekenen. Blijkt kaart tóch vereist én geen VPS → stop, terug naar eigenaarbesluit hierboven.
2. **Endpoint** (`app/api/reisplannen/share/[token]/bel/route.ts`): Daily-calls vervangen door JWT (`livekit-server-sdk` `AccessToken`): grants `roomJoin`, `room` = bestaande gehashte kamernaam, `canPublish/canSubscribe: true`, `canPublishData: false`, naam = chatnaam. Kamer ontstaat automatisch bij eerste join (geen room-create). Env: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` i.p.v. `DAILY_API_KEY`. Teller-gate ongewijzigd, behalve `BEL_LIMIET_PER_MAAND` bij E-Cloud 10000 → **5000** + meldtekst "5.000 minuten"; bij F (eigen server) limiet bewust op 10000 houden als misbruikrem (geen providerlimiet meer).
3. **Client** (`deelchat.tsx`): Daily-SDK vervangen door vanilla `livekit-client` `Room` (géén `@livekit/components-react`: past bij bestaande imperatieve code en eigen gespreksbalk-UI). Events mappen op bestaande handlers: `ParticipantConnected/Disconnected` → deelnemerslijst, `ActiveSpeakersChanged` → actieve spreker, mute via `localParticipant.setMicrophoneEnabled(...)`, ophangen via `room.disconnect()`. Krisp-NC aanzetten via track-processor-optie bij mic-publicatie (in Cloud-tier inbegrepen). Bestaande signalering (`bel_actief`) en hartslag-telling ongewijzigd hergebruiken.
4. **Deps/docs**: `package.json` — `@daily-co/daily-js` eruit, `livekit-client` + `livekit-server-sdk` erin; `.env.example` vars wisselen; privacyverklaring: verwerker Daily → LiveKit (zelfde zinstructuur).
5. **Validatie** als stap 4 hierboven, met limiettest 5000. Risico route E: herschrijving raakt werkende code — alleen uitvoeren als trigger echt afgaat; free-tier-voorwaarden kunnen later eveneens wijzigen, eigen teller blijft hoe dan ook de harde rem.

### Route G: Cloudflare RealtimeKit (vervallen — kaart-eis bij activatie door eigenaar geverifieerd 15-12-2026; alleen als naslag behouden)
Gekozen smaak: **RealtimeKit** (Cloudflare handelt signaling/media af; rauwe SFU-API vergt eigen signaling — Supabase-broadcast is daarvoor ongeschikt qua volgorde/levergarantie).
1. **Verificatie + dashboard (handmatig, vóór code)**:
   - Cloudflare-account; dashboard → **Realtime → Kit → Create App** (dashboard maakt default presets aan). **Stopregel:** eist activeren een betaalmethode of betaald plan, of blijkt RealtimeKit-metering (i.p.v. SFU-egress) mét kosten per deelnemer-minuut → stop; kaart staat dan bij elke managed optie op de drempel en route A verdient de voorkeur (code al klaar). Ga alleen naar F als server beschikbaar is.
   - API-token aanmaken (`/profile/api-tokens`) met permissie **Realtime / Realtime Admin**; account-ID + app-ID noteren.
   - Preset verifiëren/aanmaken: `audio-only` (audio publiceren aan, camera + screenshare + data uit).
   - Billing-tab: meteringmodel bevestigen (SFU/TURN: eerste 1.000 GB egress gratis, daarna $0,05/GB; RealtimeKit-deel expliciet controleren).
2. **Opslag koppeling (migratie)**: RealtimeKit meeting-ID's zijn servergegenereerd (geen deterministische kamernaam zoals bij Daily). Nieuwe tabel `bel_kamers (share_token_hash text primary key, meeting_id text not null, aangemaakt_at timestamptz)` (RLS aan, geen policies; alleen service_role). Endpoint: meeting opzoeken op hash; ontbreekt → meeting aanmaken en rij inserten. (Verificatiepunt: accepteert Meetings-API een custom meeting-ID? Zo ja, deterministische ID gebruiken en tabel schrappen.)
3. **Endpoint** (`app/api/reisplannen/share/[token]/bel/route.ts`): Daily-calls vervangen door Cloudflare-API (v4): `POST /accounts/{accountId}/realtime/kit/{appId}/meetings` {title} en `POST …/meetings/{meetingId}/participants` {name, preset_name: 'audio-only', custom_participant_id: bronId ?? uuid} → `authToken` aan client teruggeven (geen roomUrl meer). Token-validatie, vervalcheck en teller-gate ongewijzigd; tellerlimiet 10.000 deelnemer-minuten bewust aanhouden als misbruikcap (zegt bij audio-egress pas ~enkele GB). Env: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_REALTIMEKIT_APP_ID` i.p.v. `DAILY_API_KEY`; ontbrekend → bestaande 503 `BELLEN_NIET_INGESTELD`.
4. **Client** (`deelchat.tsx`): `@daily-co/daily-js` vervangen door `@cloudflare/realtimekit` (core-package; géén prebuilt `RtkMeeting`-UI — eigen gespreksbalk blijft). `init({authToken})` → meetingobject; bestaande handlers mappen op RealtimeKit-events (participant joined/left → deelnemerslijst incl. lokale deelnemer, active-speaker → ring, audio toestand lokaal → mute-state); mute via lokale-audio-toggle, ophangen via `meeting.leave()`. TURN configureert RealtimeKit zelf. Bestaande signalering (`bel_actief`) en hartslag-telling ongewijzigd hergebruiken; foutmelding uit `errorMsg`/`message` (al ingebouwd) blijft werken.
5. **Deps/docs**: `package.json` — Daily eruit, `@cloudflare/realtimekit` erin; `.env.example` vars wisselen; privacyverklaring verwerker Daily → Cloudflare (zelfde zinstructuur).
6. **Validatie** als stap 4, plus: meeting-ID hergebruikt bij tweede deelnemer (zelfde `bel_kamers`-rij), egress/deelnemers in Cloudflare-dashboard spot-checken tegen tellerstand.
