# Plan: Reisplanner (ReX) zonder verplichte inloggen

## Doel
Inloggen is niet langer verplicht wanneer de gebruiker op Reisplanner (ReX) klikt. De inlogpopup blijft als optie aangeboden, en er komt een knop om zonder inloggen door te gaan.

## Huidige situatie (bevindingen)
- `app/components/Header.tsx:71-78` (`handleOpenReisplanner`): navigeert alleen naar `/reisplanner` als `isLoggedIn`; anders opent hij het auth-modal en stelt `redirectToRexAfterAuth=true` in (blokkeert toegang zonder login).
- `app/reisplanner/page.tsx`: entree-scherm biedt al "Start persoonlijke reis (gratis)" (`startGesprek` → `stap('gezelschap')`); de `AuthModal` (`authmodal.tsx:50-85`) toont alleen inlog/registratie, geen "zonder inloggen"-optie.
- `app/api/rex/route.ts:357-362`: `POST` retourneert 401 `Niet geautoriseerd` zonder bearer token; alle acties (`genereer_plan`, `chat`, `bereken_matchscores`) zijn voor anonieme gebruikers geblokkeerd. Rate limiting gebruikt `userId`.
- `app/reisplanner/components/reisgenerator.tsx:28`: roept `/api/rex` aan (krijgt 401 zonder login).
- Autosave (`page.tsx:341-453`) slaat anonieme plannen al alleen lokaal op (localStorage); Supabase-save wordt overgeslagen zonder `ingelogdeUser`.

## Ontwerpbeslissingen
1. **Header**: `handleOpenReisplanner` navigeert altijd naar `/reisplanner`, los van login-status. De `redirectToRexAfterAuth`-gating voor de reisplanner wordt verwijderd. Login blijft los beschikbaar via de header-loginknop en de popup.
2. **AuthModal**: voor `!ingelogdeUser` een knop "Doorgaan zonder inloggen" toevoegen die `startGesprek()` aanroept (popup dicht, stap `gezelschap`). Heading neutraliseren naar "Start met ReX" + uitleg dat login optioneel is (reis opslaan vereist account).
3. **`/api/rex` route**: authenticatie optioneel maken. `getUserFromRequest` geeft `{ userId: string | null }` (null zonder token) in plaats van hard-fail; POST geeft geen 401 meer. Rate limiting valt terug op anonieme id (`authResult.userId ?? 'anon'`).
4. **page.tsx**: geen wijziging nodig (startgesprek + localStorage-autosave werken al zonder login); enkel controleren of `genereerVolledigeDagPlanning` nu 200 krijgt van `/api/rex` voor anonieme gebruikers.

## Te wijzigen bestanden
1. `app/components/Header.tsx`
2. `app/reisplanner/components/authmodal.tsx`
3. `app/api/rex/route.ts`

## Validatie
- `npm run build` (Next.js build, typecheck)
- `npm run lint` (eslint)
- Handmatig: klik Reisplanner → landt op `/reisplanner` zonder login; popup biedt inlog én "Doorgaan zonder inloggen"; "Doorgaan zonder inloggen" start chatwizard; AI-plan generatie levert geen 401 op voor anonieme gebruiker.

## Risico's
- Anonieme gebruikers delen één rate-limit bucket (`/api/rex`, 30/min); misbruik mogelijk (uit scope, later aan te scherpen met IP/device-id).
- Anonieme plannen worden niet in Supabase opgeslagen (alleen localStorage); bij sessieverlies verdwijnt de planning. Dit is bestaand gedrag op het entree-scherm en bewust ongewijzigd.
- Gemini API-sleutel blijft vereist op server (ongewijzigd).

## Open vragen
Geen. Plan is implementatieklaar.