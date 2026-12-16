# Plan: ReX "typt..." indicator live sync voor alle co-planning gebruikers

## Doel
Wanneer ReX typt in de chatwizard, moeten alle gedeelde reisgenoten (viewers én edit-gebruikers) live zien dat ReX bezig is, via een presence-flag die over Supabase Realtime wordt gesynchroniseerd.

## Huidige situatie (root causes)

### 1. `startTypeAnimatie` draait ook in viewer-tabs
In `app/reisplanner/components/chatwizard.tsx:917-922` roept `gaVerderNaBevestiging` altijd `gaVerder()` aan, wat `startTypeAnimatie()` → `setRexTypt(start)` triggert — ook voor gebruikers met `shareRole === 'view'`.
- Gevolg: lokale `rexTypt` wordt `true` op viewer-tabs
- ChatWizard toont `!rexTypt && penHolderTypt ? "ReX typt..."` (regel 1595) — als `rexTypt` lokaal `true` is, wordt de presence-indicator geblokkeerd

### 2. `typt` presence vliegt mee met zware `plan_gewijzigd` broadcast
In `app/api/reisplannen/share/[token]/route.ts:978-981` en `1025-1034`:
- `presenceOnly: true` updates `_participants[idx].typt` via `mergePresence`
- Broadcast stuurt `plan_data` alleen als het plan ≤ 180KB is (regel 1024)
- Bij grotere plannen valt het terug op async `verversGedeeldeReis()` (page.tsx:1104)
- Timing: `typt` wordt na max 5s weer op `false` gezet; als de viewer de `true`-broadcast nog niet heeft ontvangen, ziet ze niets

### 3. Geen aparte lichte typing-event
Er is geen dedicated Supabase Realtime event alleen voor typing-indicators. Alles loopt via de zware `plan_gewijzigd` channel.

## Geplande wijzigingen

### A. `app/reisplanner/components/chatwizard.tsx`
- In `gaVerderNaBevestiging` (regel 917-922): guard `gaVerder()` zodat het alleen wordt aangeroepen wanneer de huidige gebruiker de penhouder is (of niet in shared mode). Viewers mogen `startTypeAnimatie` niet triggern.
- Voeg een eigen `typt` state toe in ChatWizard of gebruik de bestaande `rexTypt` prop correct: viewers mogen nooit lokaal `rexTypt=true` zetten.

### B. `lib/realtime-reisplannen.ts`
- Nieuw type `DeelTyptSignalering` met `typt: boolean` en `bronId`
- Nieuwe broadcast-event `typt_wijziging` in `abonneerOpDeelUpdates` met callback `onTyptWijziging`
- Nieuwe helper `broadcastTypt(token: string, typt: boolean)` die via Supabase Realtime broadcast stuurt

### C. `app/reisplanner/page.tsx`
- `abonneerOpDeelUpdates` aanroep uitbreiden met `onTyptWijziging` callback
- Nieuwe state `[rexTyptRemote, setRexTyptRemote]` voor de remote presence-flag
- `penHolderTyptServer` vervangt/aanvult met `rexTyptRemote` voor viewers
- `ChatWizard` prop `penHolderTypt` wordt `rexTyptRemote && !isPenHolder` (of combineer met bestaande logica)
- Beide `ChatWizard` instantiaties (regel ~2251 en ~2527) krijgen de nieuwe props

### D. `app/api/reisplannen/share/[token]/route.ts`
- `broadcastSharedUpdate` ondersteunt event `typt_wijziging` (of nieuwe functie `broadcastTypt`)
- De bestaande `typt` presence via `presenceOnly` kan behouden blijven als fallback, maar de nieuwe lichte event is primair

## Validatie
- Pen holder start typen → alle viewers zien "ReX typt..." binnen enkele honderden ms
- Pen holder stopt typen → indicator verdwijnt voor alle viewers
- Viewer klikt op "bevestig" → geen lokale `startTypeAnimatie`, geen `rexTypt=true` op viewer-tab
- Grote plans (>180KB) → typing indicator werkt nog steeds via de lichte event (niet afhankelijk van `plan_data` in broadcast)

## Uit scope
- Wijzigingen aan de `plan_gewijzigd` payload grootte limiet (180KB)
- Andere presence-velden (`stap`, `startRequested`, etc.) — die blijven zoals ze zijn
