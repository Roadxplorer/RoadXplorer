# Plan: LiveKit bellen fixen + UI duidelijkheid voor gesprekken

## Context
De gebruiker krijgt de fout `publishing rejected as engine not connected within timeout` bij het proberen te bellen tijdens `samen plannen`. De chat werkt wel. De LiveKit-connectie wordt niet tot stand gebracht omdat `publishTrack` vóór `connect` wordt aangeroepen. Ook is het voor de gebruiker onduidelijk hoe een gesprek start/beëindigd wordt en hoe een inkomende bell wordt weergegeven.

## Probleem 1: Verkeerde volgorde in startBel() (HOOFDCAUSA)

**Bestand:** `app/reisplanner/components/deelchat.tsx`, regels 212-214

**Huidige (foute) volgorde:**
```js
const localTrack = await createLocalAudioTrack({});     // stap 1: mic aanmaken
await room.localParticipant.publishTrack(localTrack);   // stap 2: publiceren (ENGINE NIET VERBONDEN!)
await room.connect(process.env.NEXT_PUBLIC_LIVEKIT_URL!, data.token); // stap 3: verbinden (TE LAAT)
```

**Gevolg:** `publishTrack` roept de engine aan voordat `connect()` de WebSocket heeft opgezet. LiveKit gooit `engine not connected within timeout`.

**Nodige volgorde:**
```js
const localTrack = await createLocalAudioTrack({});     // stap 1: mic aanmaken
await room.connect(process.env.NEXT_PUBLIC_LIVEKIT_URL!, data.token); // stap 2: EERST verbinden
await room.localParticipant.publishTrack(localTrack);   // stap 3: dan publiceren
setBelStatus('in-gesprek');
```

**Ook nodig:** De `catch`-blok in `startBel()` probeert `room.close()` aan te roepen, maar `Room` (CoreRoom) heeft geen `close()` methode — alleen `disconnect()`. Die `close()`-aanroepen moeten worden verwijderd (leiden mogelijk tot extra fouten).

## Probleem 2: UI duidelijkheid — start/beëindig/incoming call

De code bevat wel de benodigde state, maar de gebruikerservaring is onduidelijk:

| Aspect | Huidige status | Nodig |
|--------|---------------|-------|
| Start gesprek | Gele belknop (amber) + zwevende Phone-knop | Duidelijk dat klikken = gesprek starten |
| Inkomende bell | `belActiefNaam` toont pulsing amber knop + tekst "X is aan het bellen" | Werkt via realtime broadcast, maar staat niet duidelijk genoeg in beeld |
| Beëindig gesprek | "Ophangen" knop (rode PhoneOff) in de gespreksbalk | Zichtbaar als `belStatus === 'in-gesprek'` |
| Microfoon dempen | "Geluid aan/Gedempt" knop via `setMicrophoneEnabled()` | Werkt, maar label onduidelijk |

**Nodige UI-verbeteringen:**
- Incoming-call banner: als `belActiefNaam` staat en `belStatus === 'idle'`, toon een duidelijke banner "X belt je — accepteer of negeer" met een belknop
- Gespreksbalk: als `belStatus === 'in-gesprek'`, toon duidelijk "In gesprek met X" + Ophangen + Microfoon toggle
- Foutmeldingen: houd de bestaande amber error-box (werkt al)

## Probleem 3: Omgevingsvariabelen in Vercel

De client-side code gebruikt `process.env.NEXT_PUBLIC_LIVEKIT_URL` in `room.connect()`. Deze variabele moet in Vercel zijn ingesteld.

**Vereiste Vercel env-vars:**
| Variabele | Doel | Voorbeeldwaarde |
|-----------|------|-----------------|
| `LIVEKIT_URL` | Server-side (token ondertekenen) | `wss://jouw-instance.livekit.cloud` |
| `LIVEKIT_API_KEY` | Server-side | jouw key |
| `LIVEKIT_API_SECRET` | Server-side | jouw secret |
| `NEXT_PUBLIC_LIVEKIT_URL` | **Client-side (verplicht!)** | `wss://jouw-instance.livekit.cloud` |
| `BELLEN_UIT` | Kill switch | Leeg/ontbrekend = bellen AAN; `1` = bellen UIT |

## Actiepunten (uitvoerbaar door implementation-agent)

### 1. Fix connect/order in startBel()
- Wissel de volgorde: `createLocalAudioTrack()` → `room.connect()` → `publishTrack()`
- Verwijder de `room.close()`-aanroepen in de catch-blok en in `stopBel()` (CoreRoom heeft geen `close()` methode)
- Behoud `room.disconnect()` als cleanup

### 2. Verbeter UI duidelijkheid
- Voeg incoming-call banner toe wanneer `belActiefNaam` is ingesteld en `belStatus === 'idle'`
- Maak de gespreksbalk duidelijker ("In gesprek met X" + Ophangen + Microfoon)
- Zorg dat de belknop duidelijk labelt (start bellen / doe mee)

### 3. Controleer Vercel env-vars
- Voeg `NEXT_PUBLIC_LIVEKIT_URL` toe (zelfde waarde als `LIVEKIT_URL`)
- Zorg dat `BELLEN_UIT` niet `1` is

## Validatiestappen

1. Build slaagt zonder TypeScript-fouten (`npm run build`)
2. Open gedeelde reis in browser → belknop is zichtbaar
3. Klik op belknop → geen "engine not connected within timeout" fout
4. Verbinding tot stand komt → status verandert naar "in-gesprek"
5. Klik op Ophangen → verbinding verbreekt, status terug naar "idle"
6. Tweede gebruiker opent dezelfde gedeelde reis → ziet incoming-call banner van eerste gebruiker

## Open vragen

- Staat `NEXT_PUBLIC_LIVEKIT_URL` daadwerkelijk in Vercel ingevuld met dezelfde waarde als `LIVEKIT_URL`?
- Staat `BELLEN_UIT` in Vercel niet op `1`?
- Test de gebruiker met twee browsers/tabs tegelijk (een belt, andere ontvangt)?