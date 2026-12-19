# Plan: Herstel token-generatie (bellen) bij samen plannen

## Doel
De LiveKit-token generatie voor "bellen tijdens samen plannen" werkt niet meer. De gebruiker zag eerder de token-popup/bel-banner; nu mislukt de token-generatie en verdwijnen de belknoppen.

## Root cause
1. `BELLEN_UIT=1` staat in `.env.local` (regel 12). Dit is een kill switch:
   - `app/api/reisplannen/share/[token]/bel/route.ts:73-76` wijst elke POST met `503` af (`BELLEN_UIT`).
   - `app/api/reisplannen/share/[token]/route.ts:52-54` retourneert `bellenAan: false`, waardoor `belEnabled=false` in `app/reisplanner/page.tsx:2881` en de belknoppen verborgen blijven.
2. `.env.local` mist `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` en `NEXT_PUBLIC_LIVEKIT_URL` (zie `.env.example` regels 10-13), die vereist zijn voor LiveKit-tokengeneratie (server) en client-verbinding.

## Aangepaste bestanden
1. `.env.local` — verwijder `BELLEN_UIT=1` (of zet op lege string / `0`) zodat de kill switch niet actief is.
2. `.env.local` — voeg `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_URL`, `NEXT_PUBLIC_LIVEKIT_URL` toe (waarden uit de LiveKit-dashboard / Vercel-omgeving).
3. (Productie) Dezelfde `BELLEN_UIT` en LiveKit-variabelen moeten in de Vercel-projectomgeving worden gecontroleerd/verwijderd; lokaal `.env.local` lost alleen de dev-omgeving op.

## Geen code-wijzigingen nodig
De server-side bel-endpoint (`bel/route.ts`) en client-side `startBel` (`deelchat.tsx`) zijn correct geïmplementeerd. Het probleem is uitsluitend omgevingsconfiguratie.

## Validatie
1. `BELLEN_UIT` verwijderd uit `.env.local` → `GET /api/reisplannen/share/[token]` retourneert `bellenAan: true` en `liveKitToken` (niet null).
2. `POST /api/reisplannen/share/[token]/bel` met `actie: 'token'` retourneert `success: true`, `roomName`, `token`.
3. `NEXT_PUBLIC_LIVEKIT_URL` aanwezig → `startBel` loopt niet vast op "Bellen is niet ingesteld".
4. `npx tsc --noEmit` slaagt; `npx eslint` op gewijzigde bestanden geeft geen nieuwe fouten.

## Open vraag
Worden `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` / `NEXT_PUBLIC_LIVEKIT_URL` al ingesteld in de Vercel-productieomgeving? Zo nee, moet de gebruiker deze daar toevoegen; lokaal `.env.local` alleen helpt voor development.
