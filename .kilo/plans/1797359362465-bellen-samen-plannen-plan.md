# Bellen tijdens samen plannen (naast DeelChat)

## Doel en context
- Reisgenoten die samen een reis plannen kunnen elkaar naast de bestaande `DeelChat` ook **bellen** (spraak), zonder de planner te verlaten.
- DeelChat (`app/reisplanner/components/deelchat.tsx`) loopt via de share-API + Supabase-realtime-broadcast; gasten doen mee met alleen een deelcode (token) en een naam — er zijn geen telefoonnummers of verplichte accounts in het systeem.
- Daarom: **geen** PSTN-oplossing (VoipBuster/Twilio naar telefoonnummers) en **geen** Teams-koppeling (vereist Microsoft-account per gast, alleen als externe link). Wel: in-app WebRTC via een aanbieder met gratis laag.

## Vastgelegde keuzes
- **Aanbieder: Daily** (gratis laag: 10.000 deelnemer-minuten/maand). Zij verzorgen TURN/SFU/geluidskwaliteit; jullie dragen geen verbindings- of browser-supportrisico zoals bij zelfgebouwde WebRTC.
- **Alleen geluid**, geen camera (minder permissiefrictie, minder dataverbruik onderweg, gratis minuten gaan verder).
- **Iedereen in de gedeelde sessie mag meedoen**: ook gasten via deelcode en deelnemers met rol `view`. Het gesprek wijzigt niets aan het plan; het pen-model blijft onaangeraakt.
- **Hard €0**: uitgavenlimiet in het Daily-dashboard op maximaal $0 extra instellen; bij opraken van de gratis minuten stopt het bellen met een melding en blijft de chat gewoon werken. Nooit automatisch doorbetalen.
- Geen opname, geen transcriptie.

## Implementatiestappen

1. **Daily-omgeving inrichten (handmatig, geen code)**
   - Account aanmaken; serversleutels alleen in env op de server: `DAILY_API_KEY`, `DAILY_DOMAIN`.
   - In het Daily-dashboard: spending limit op $0 (hard cap) + usage-alerts aan verwerken.
   - Kill switch in code: `BELLEN_UIT=1` verbergt/deactiveert de functie volledig (bijv. als Daily prijzen/limieten wijzigt).

2. **Token-endpoint in de bestaande share-API**
   - Nieuwe actie/route naar het voorbeeld van de bestaande chat-POST in `app/api/reisplannen/share/[token]/route.ts`: hergebruik de bestaande token-validatie incl. vervaldatum (`share_expires_at`, regel ~16-27) zodat alleen geldige deelsessies een bel-token kunnen krijgen.
   - `DAILY_API_KEY` blijft server-side; nooit naar de client.
   - Roomnaam afleiden uit een hash van de share-token (ruwe token nooit in Daily-URL/log). Room (laten) aanmaken als audio-only gesprek; recording uit.
   - Teruggeven: `roomUrl` + kortlevend Daily-token met `user_name` = bestaande chatnaam en audio-only eigenschappen (camera uit). Fouten (ongeldige token, Daily-quota/limiet) als nette JSON-fout, geen stacktraces naar de client.

3. **Client: belknop en gespreksbalk in DeelChat**
   - `Daily` JS-SDK (`@daily-co/daily-js`) gebruiken i.p.v. een iframe, zodat permissies en UI in eigen pagina blijven.
   - In de header van het DeelChat-paneel een belknop (telefoon-icon). Tijdens het gesprek: kleine balk met deelnemersnamen, mute-knop en ophang-knop; bij het verlaten van de gedeelde modus/tab netjes `leave()` aanroepen (geen ghost-deelnemers).
   - Nieuwe props vanuit `app/reisplanner/page.tsx` (waar `DeelChat` al gerenderd wordt als `isSharedMode && sharedToken`): de share-token/session-id en `eigenNaam` staan daar al beschikbaar; bel-status daar óf in DeelChat zelf houden, zolang lobby + ChatWizard + dashboard hetzelfde gedrag tonen.
   - "Er wordt al gebeld"-indicatie: hergebruik het bestaande broadcastkanaal (`broadcastSharedUpdate`, nieuw event bijv. `bel_actief`) dat de pagina al behandelt naast `chat_bericht`; joinen = dezelfde room in, geen acceptatie-routing nodig.
   - Toestanden expliciet afhandelen: microfoon geweigerd → melding met instructie ("Sta de microfoon toe in je browser"); `BELLEN_UIT`/limiet op → knop uit of melding "Bellen is deze maand op — de chat blijft werken". De chatfunctie mag nooit door bel-fouten blokkeren.

4. **Privacy/AVG**
   - Verwerkersovereenkomst met Daily sluiten; in de privacyverklaring opnemen dat gesprekken via Daily lopen, niet worden opgenomen en niet worden bewaard.
   - Deelnemers zien van elkaar alleen de namen die ze al in de chat gebruiken.

## Validatie
- Twee browserprofielen (waarvan één incognito/gast met alleen deelcode) in dezelfde gedeelde reis: gesprek starten, elkaar horen, deelnemersnamen kloppen, mute en ophangen werken; deelnemer met rol `view` kan ook meedoen.
- Microfoon-permissie weigeren → nette melding, chat blijft werken.
- `BELLEN_UIT` aan → geen belknop/functie; Daily-limiet gesimuleerd (of token-endpoint geforceerd laten falen) → melding "deze maand op".
- Snelle check op een echte mobiele browser (iOS Safari + Android Chrome): HTTPS is vereist voor microfoontoegang; productie draait al op HTTPS.
- `npx tsc --noEmit` en `npm run build` groen.

## Buiten scope
- Bellen naar telefoonnummers (PSTN/VoipBuster/Twilio), Teams/Google Meet-koppelingen.
- Video/camera, schermdelen, opname of transcriptie van gesprekken.
- Bellen buiten een gedeelde sessie (1-op-1 met account nodig), belnotificaties naar offline deelnemers (aanwezigheid op het scherm volstaat voor v1).

## Risico's en afdekking
- **Gratis minuten op** → harde $0-cap bij Daily + kill switch; chat onaangetast (fail-soft).
- **Prijzen/limieten van Daily wijzigen** → kill switch uit, overstap naar bijv. LiveKit blijft mogelijk omdat de belcode achter één token-endpoint + één clientcomponent zit.
- **Browser-permissieverschillen (iOS)** → SDK-afhandeling van permissiefouten + duidelijke melding; geen camera vragen (alleen microfoon).
