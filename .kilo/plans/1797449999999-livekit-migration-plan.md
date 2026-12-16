# Plan: Migreer bellfunctionaliteit van Daily naar LiveKit Build (5000 minuten gratis)

## Doel
Vervang de Daily-afhankelijkheid in de "bellen tijdens samen plannen" functie door LiveKit (Build-tier), zodat er geen betaalmethode/card nodig is en de harde €0-cap wordt gehandhaafd via een `$0` spending limit op de LiveKit-dashboard (of lokale teller). De gebruikerservaring (opnemen, mute, ophangen, deelnemersnamen) blijft gelijk.

## Background / context
- Huidige setup: Daily API met `DAILY_API_KEY` in server-env, `$0` spending limit, `BELLEN_UIT` kill switch, Daily JS-SDK in `deelchat.tsx`.
- Eerdere beslissing (plan `1797359362465-belknop-zichtbaar-plan.md`) koos Daily boven managed alternaten omdat die een betaalmethode eisten. Nu LiveKit Build 5000 minuten gratis biedt zonder directe kaart-eis bij inschrijving, is migratie gerechtvaardigd.
- LiveKit Build biedt: onbeperkte ruimte, TURN-integratie, JWT-based access tokens, geen requirement voor creditcard om te beginnen (maar dashboard vraagt later wel degelijk betalingsgegevens voor productie; voor development/test is het $0).

## Te wijzigen onderdelen

### 1. Server-side token endpoint
`app/api/reisplannen/share/[token]/bel/route.ts`:
- Vervang Daily-token generatie door LiveKit JWT (`livekit-server-sdk` `AccessToken`).
- Grants: `roomJoin`, `room` = bestaande gehashde kamernaam (op basis van share_token hash), `canPublish: true`, `canSubscribe: true`, `canPublishData: false`.
- Naam = bestaande chatnaam (uit `getShareNaam`).
- Kamer ontstaat automatisch bij eerste join (geen expliciete room-create nodig).
- Env: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` in plaats van `DAILY_API_KEY`.
- Teller-gate behouden: `BEL_LIMIET_PER_MAAND` (bij LiveKit Build: limiet 5000 in plaats van Daily's 10000), foutmelding `BEL_LIMIET_BEREIKT` bij opraken.
- Blijf `bellenAan` server-side boolean teruggeven via share-API GET (`bellenAan: process.env.BELLEN_UIT !== '1'` of live teller check).

### 2. Environment variabelen
`.env.example` en productie-env:
- Verwijder/of vervang: `DAILY_API_KEY` → `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
- Behoud: `BELLEN_UIT` (kill switch), `BEL_LIMIET_PER_MAAND` (stand 5000 voor LiveKit Build).
- Optioneel: `NEXT_PUBLIC_BELLEN_AAN` env-gate behouden (zoals in plan `1797359362465-belknop-zichtbaar-plan.md` stap 1), maar LiveKit-token end point kan dit internally afhandelen.

### 3. Client-side: `deelchat.tsx`
- Vervang `@daily-co/daily-js` import door `livekit-client`:
  - `import { Room, LocalTrack, LocalAudioTrack } from 'livekit-client'`.
  - Verwijder daily-js-specifieke UI-componenten; eigen imperatieve gespreksbalk blijft bestaan.
- Room joinen:
  - `new Room()` → `room.connect(livekitURL, token, { userName })`.
  - Kamer naam afleiden uit hash van share-token (zelfde patroon alsDaily, maar LiveKit automatisch kamer creëren bij first join).
- Events mapperen op bestaande handlers:
  - `ParticipantConnected/Disconnected` → deelnemerslijst updaten (zelfde `setBelActief`/`setBellenAan` logic).
  - `ActiveSpeakersChanged` → actieve spreker indicator (bestaande styling handhaven).
  - `localParticipant.setMicrophoneEnabled(false)` → mute (zelfde toggling).
  - `room.disconnect()` → ophangen (zelfde netjes cleanup).
- Microfoon-permissie-afhandeling: browser-prompt behouden; fouten (`permission denied`) afhandelen in dezelfde UI-flow als Daily (nette melding, chat blijft werken).
- Statusbalk `belActief` en pulse animatie behouden; afkomstig uit `page.tsx` `onBelSignalering` callback.

### 4. Package.json dependencies
- `@daily-co/daily-js` eruit.
- `livekit-client` erin (en optioneel `livekit-server-sdk` als server-side JWT nodig is).
- Eventuele type-defensies bijwerken (`@types/livekit-client` checken).

### 5. Validatie
- `npx tsc --noEmit` moet slagen.
- `npm run build` moet slagen.
- Functionele test: twee browserprofielen (enige + incognito/gast met deelcode) in dezelfde gedeelde reis:
  - Belknop zichtbaar en functioneel.
  - Echter horen, deelnemersnamen kloppen, mute en ophangen werken.
  - Gast met rol `view` kan meedoen.
- Limiettest: teller in LiveKit-dashboard of lokale teller oplopen tot 5000 → nieuwe tokenpoging krijgt 503 `BEL_LIMIET_BEREIKT` met nette melding; daarna terugzetten.
- Mobiel (iOS Safari + Android Chrome): mic-permissie pad werkt, HTTPS vereist.

### 4. Buiten scope (overeenkomstig existing plan)
- Bellen naar telefoonnummers (PSTN/VoipBuster), video/camera, schermdelen, opname, transcriptie.
- Bellen buiten gedeelde sessie, pen-model, conflictmelding, share-route wijzigingen.
- Wijzigingen aan pen-model, conflictmelding of lobby/gate.

## Risico's en afdekking
- **LiveKit quota**: 5000 minuten gratis in Build-tier; na opraken krijgt men 503 `BEL_LIMIET_BEREIKT` — harde cap, chat blijft werken. In productie kan dashboard later om betaalmethode vragen (zelfde Daily-patroon).
- **Browser-compatibiliteit**: LiveKit-client is goed supported in moderne browsers (Chrome, Firefox, Safari). iOS Safari microfoontoegang werkt zoals bij Daily.
- **Foutafhandeling**: Daily-specifieke fout `account-missing-payment-method` hoeft niet meer optreden; LiveKit Build blokkeert niet op basis van betalingsgegevens voor development gebruik.
- **Teller integratie**: De teller (`bel_verbruik` Supabase tabel) kan worden hergebruikt of vervangen door LiveKit's eigen usage reporting; voor nu kan lokale teller in dezelfde tabel worden bijgewerkt via periodieke poll of webhook van LiveKit (indien beschikbaar).
- **Migration pad**: Stapsgewijze overgang mogelijk: dag 1 draait beide endpoints (feature flag), daarna volledig overstappen. Dit minimaliseert risico op storingen.

## Implementatiestappen (geordend)
1. **Server**: Wijzig `app/api/reisplannen/share/[token]/bel/route.ts` voor LiveKit JWT-token generatie; voeg `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` toe aan env.
2. **Client**: Wijzig `deelchat.tsx` — vervang daily-js SDK calls door livekit-client equivalents; events mapperen op bestaande state/logica.
3. **Env**: Werk `.env.example` en productie-env bij; schakel `BELLEN_UIT` kill switch correct in.
4. **Package.json**: Vervang `@daily-co/daily-js` door `livekit-client`; run `npm install`.
5. **Build & test**: `npm run build`, `npx tsc --noEmit`, functionele tests uitvoeren zoals bovenstaande validatielijst.
6. **Herdeploy**: Productie deployen met nieuwe env vars; valideer dat belknoppen functioneren en teller start op 0.

## Achtergrond beslissing
De vorige keuze (Daily + $0 limiet) was gebaseerd op: (a) geen kaart nodig voor development, (b) harde €0-cap via `$0` spending limit, (c) bestaande code en testen. Nu LiveKit Build 5000 minuten gratis biedt zonder directe kaart-eis bij inschrijven (en dezelfde kill-switch patronen ondersteunen), is migratie een verantwoorde volgende stap als de eigenaar daarvoor kiest. De harde €0-cap wordt gehandhaafd door dezelfde mechanismen: `$0` spending limit op de LiveKit-dashboard + optionele `BELLEN_UIT=1` kill switch in de code.

---
*Dit plan is opgesteld vanwege de beschikbaarheid van LiveKit Build-tier met 5000 gratis minuten, waardoor migratie technisch haalbaar is terwijl de harde €0-cap en kill-switch patronen worden gehandhaafd.*