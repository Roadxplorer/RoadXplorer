# Plan: ReX sessie synchronisatie — typing + scroll voor alle deelnemers

## Doel
Alle deelnemers van een gedeelde ReX-reis zien exact dezelfde sessie:
1. ReX typt zichtbaar voor **iedereen** (niet alleen de penhouder), inclusief karakter-voor-karakter tekst.
2. Scroll-positie is gesynchroniseerd: de penhouder stuurt scroll, kijkers volgen.
3. De rest van de view (planvelden, stap, kalender, chatberichten) is al gesynced en blijft ongewijzigd.

## Huidige situatie

### Typing (gedeeltelijk gebroken)
- `lib/realtime-reisplannen.ts` heeft al een `typt_wijziging` broadcast + `broadcastTypt()` helper.
- `chatwizard.tsx:startTypeAnimatie()` zet lokaal `rexTypt=true` en broadcast `typt_wijziging(true/false)` (chatwizard.tsx:892-927).
- `page.tsx` ontvangt via `onTyptWijziging` → `rexTyptRemote`, doorgegeven als `penHolderTypt={rexTyptRemote && !isPenHolder}` (page.tsx:2279).
- **Bug:** `startTypeAnimatie` kan in viewer-tabs lokaal draaien (bijv. via intro-effect chatwizard.tsx:882 als `penHolderTypt` nog false is), waardoor lokaal `rexTypt=true` de presence-indicator blokkeert (`!rexTypt && penHolderTypt` op chatwizard.tsx:1621).
- Kijkers zien alleen de statische "ReX typt…"-indicator, niet de karakter-voor-karakter tekst (`gebezigdeTekst`).

### Scroll (niet geïmplementeerd)
- Geen cross-user scroll-sync. Alleen lokale `scrollTop = scrollHeight` in chatwizard.tsx:842, deelchat.tsx:105, rexchat.tsx:55.
- Geen broadcast-event voor scroll.

### Al gesynced (geen actie nodig)
- KEUZE_VELDEN via `mergeRemotePlan` + `plan_gewijzigd` broadcast (page.tsx:124-133).
- Huidige stap via `_session.penHolder` / presence (page.tsx:1152-1195).
- Kalendermaand via `kalender_maand` broadcast (page.tsx:1127-1129).
- Chatberichten via `wizardBerichten` + `chat_bericht` broadcast.

## Ontwerpbeslissingen (bevestigd)

| Beslissing | Keuze |
|---|---|
| Scroll eigendom | **Alleen penhouder** stuurt scroll; kijkers passen toe maar zenden niet (per gebruiker-keuze). |
| Scroll scope | **Chat-wizard container** (`chatContainerRef`) + **hoofd-pagina container**. Niet de kaart. |
| Scroll throttle | ~100 ms, via `requestAnimationFrame` + debounce. |
| Feedback-loop | Eigen broadcasts (`bronId === clientId`) negeren. Programmatische scroll (ontvangen van remote) niet doorzetten. |
| Typing eigendom | `startTypeAnimatie` alleen bij penhouder (guard `!isSharedMode \|\| isPenHolder`). |
| Typing indicator | Via bestaande `typt_wijziging` broadcast (lichte event, niet afhankelijk van `plan_data`). |

## Taken

### 1. `lib/realtime-reisplannen.ts` — scroll broadcast infra
- Nieuw type `DeelScrollSignalering = { scrollTop: number; maxScroll: number; bronId: string \| null }`.
- Nieuwe broadcast-handler `onScrollWijziging` in `abonneerOpDeelUpdates` voor event `scroll_waarde`.
- Nieuwe helper `broadcastScroll(token: string, scrollTop: number, maxScroll: number): Promise<void>` (zelfde HTTP-broadcast patroon als `broadcastTypt`).

### 2. `app/reisplanner/page.tsx` — scroll state + subscription
- Abonneer op `scroll_waarde` via `onScrollWijziging` callback (naast bestaande handlers).
- State `remoteScrollTop: number` (of null als geen remote scroll actief).
- Ref voor hoofd-pagina scroll container (`pageScrollContainerRef`).
- Gebruik-effect: wanneer `remoteScrollTop` verandert, stel pagina-container `scrollTop` in (programmatisch → niet doorzetten).
- `ChatWizard` krijgt `remoteScrollTop` + `setRemoteScrollTop` (of een ref-callback) mee.

### 3. `app/reisplanner/components/chatwizard.tsx` — chat scroll sync + typing fix
- `chatContainerRef` exposeren (via `useImperativeHandle` of prop-callback) zodat page de pagina-level scroll kan coördineren, of aparte ref per container.
- Scroll-handler op `chatContainerRef`: `onScroll` → broadcast `scroll_waarde` **alleen als `isPenHolder`**, getrottled ~100ms.
- Wanneer remote `scrollTop` ontvangen: stel `chatContainerRef.current.scrollTop` in (programmatisch, geen broadcast).
- `startTypeAnimatie`: zorg dat het alleen wordt aangeroepen wanneer de huidige gebruiker de penhouder is (guard in alle aanroepplaatsen: intro-effect chatwizard.tsx:882, `gaVerderNaBevestiging` chatwizard.tsx:945, `reageerLokaal` chatwizard.tsx:932). Viewers mogen nooit lokaal `rexTypt=true` zetten.
- `penHolderTypt` (uit `rexTyptRemote`) toon de karakter-voor-karakter tekst (`gebezigdeTekst`) bij kijkers zodra `penHolderTypt` true is, niet alleen de statische indicator.

### 4. `app/reisplanner/page.tsx` — pagina-level scroll sync
- Hoofd-pagina container ref (`pageScrollContainerRef`).
- `onScroll` op pagina-container → broadcast `scroll_waarde` alleen als `isPenHolder`, getrotteld ~100ms.
- Wanneer remote `scrollTop` ontvangen: stel pagina-container `scrollTop` in.

### 5. `app/api/reisplannen/share/[token]/route.ts` (optioneel)
- Geen wijziging nodig: broadcast loopt via anon key direct naar Supabase Realtime (zelfde patroon als `broadcastTypt`). `broadcastSharedUpdate` hoeft `scroll_waarde` niet te ondersteunen.

## Validatie
- Penhouder typt in ReX-chat → alle kijkers zien "ReX typt…" én karakter-voor-karakter tekst verschijnen, binnen enkele honderden ms.
- Penhouder stopt typen → indicator verdwijnt voor alle kijkers.
- Kijker klikt op "bevestig" → geen lokale `startTypeAnimatie`, geen `rexTypt=true` op kijker-tab.
- Penhouder scrolt chat-wizard → kijkers' chat-container schuift mee.
- Penhouder scrolt pagina → kijkers' pagina schuift mee.
- Kijker scrolt lokaal → zendt niet, eigen scroll blijft behouden (geen jump).
- Geen feedback-loop: scroll-ontvangst zet geen nieuwe broadcast in gang.
- Grote plans (>180KB): typing-indicator werkt nog steeds via lichte `typt_wijziging` event.

## Uit scope
- Kaart (Leaflet/maplibre) viewport-sync.
- Yjs/CRDT of andere CRDT-library — blijft last-write-wins via Supabase Realtime.
- Wijzigingen aan de `plan_gewijzigd` payload limiet (180KB).
