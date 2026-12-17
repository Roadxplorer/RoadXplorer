# Plan: Bel notificatie + auto-opleggen fix tijdens samen plannen

## Probleem

De bel-functie tijdens "samen plannen" werkt niet:
- De andere gebruiker krijgt geen melding (geen `bel_actief` broadcast ontvangen)
- Het gesprek wordt automatisch opgehangen (call start niet of eindigt direct)

## Oorzaak (uit code-analyse)

### 1. `startBel()` in `deelchat.tsx` — geen client-side notificatie bij aanroep

`startBel()` roept de `/bel` endpoint aan met `actie: 'token'`. De enige `bel_actief: { aan: true }` broadcast komt via de server-side `after()` callback in `bel/route.ts`. Als die broadcast stil faalt (bijv. ontbrekende `SUPABASE_SERVICE_ROLE_KEY` of onbereikbare Supabase), ontvangt de andere gebruiker helemaal niets. De heartbeat (`setInterval(() => meldBelSignaal(true), 60_000)`) start pas na een geslaagde LiveKit-verbinding — als die verbinding faalt, komt er helemaal geen signaal.

### 2. `startBel()` catch block — geen "call beëindigd" signaal naar andere gebruiker

Wanneer de LiveKit-verbinding faalt (bijv. ontbrekende `NEXT_PUBLIC_LIVEKIT_URL`), loopt de catch-blok: `setBelStatus('idle')` + foutmelding. Er wordt **geen** `meldBelSignaal(false)` gestuurd, zodat de andere gebruiker nooit te horen krijgt dat het gesprek is beëindigd. De bel-banner bij de andere gebruiker blijft hangen.

### 3. `broadcastBelSignalering()` in `bel/route.ts` — stil falen

Alle errors worden door de `catch` blok geslikt. Geen logging, geen debugging-zichtbaarheid wanneer de Supabase broadcast API faalt.

### 4. LiveKit env-validatie te laat

`NEXT_PUBLIC_LIVEKIT_URL` wordt pas gecheckt binnen `startBel()` nadat de token al is opgehaald. Als die variabele ontbreekt, faalt de verbinding met een onduidelijke fout en lijkt het alsof het gesprek direct wordt opgehangen.

## Te wijzigen bestanden

### `app/reisplanner/components/deelchat.tsx`

**Wijziging 1:** In `startBel()`, roep `meldBelSignaal(true)` aan direct na het succesvol ophalen van de LiveKit token (vóór `room.connect()`). Dit zorgt voor een redundante client-side notificatie naar de andere gebruiker, onafhankelijk van de server-side `after()` broadcast.

**Wijziging 2:** In de catch-blok van `startBel()`, roep `meldBelSignaal(false)` aan (na het resetten van `belStatus` naar 'idle') zodat de andere gebruiker wordt geïnformeerd dat het gesprek is beëindigd.

### `app/api/reisplannen/share/[token]/bel/route.ts`

**Wijziging 3:** In `broadcastBelSignalering()`, voeg `console.error` toe in de catch-blok zodat broadcast-fouten zichtbaar zijn in de server-logs.

**Wijziging 4:** Valideer LiveKit env-vars (`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) vroeg in de POST-handler (vóór token-generatie) en retourneer een duidelijke 503-fout als ze ontbreken, in plaats van dat de client pas bij `room.connect()` faalt.

## Niet in scope

- LiveKit instellen/configureren in Vercel (env-vars moeten al aanwezig zijn)
- Wijzigingen aan de bel-UI (banner, gespreksbalk) — die werkt al volgens plan `1797445607869`
- PSTN, video, opname, transcriptie

## Validatie

1. `npx tsc --noEmit` slaagt zonder TypeScript-fouten
2. `npm run build` slaagt
3. Twee browserprofielen in dezelfde gedeelde reis: gebruiker A belt, gebruiker B ziet de incoming-call banner ("X belt je"), B kan accepteren en deelnemen aan het gesprek
4. Wanneer A het gesprek beëindigt (of wanneer de LiveKit-verbinding faalt), ziet B dat het gesprek is beëindigd (banner verdwijnt / geen hangende status)
5. Server-logs tonen geen onopgeloste broadcast-fouten meer

## Afhankelijkheden

- `livekit-client` en `livekit-server-sdk` zijn al geïnstalleerd (bevestigd in code)
- Supabase broadcast endpoint moet bereikbaar zijn met `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_LIVEKIT_URL` moet in client-env staan

## Plan-klaar

Deze plan is gereed voor implementatie door een implementation-capable agent.