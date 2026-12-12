# Plan: Gedeelde reis gratis maken (geen €3) + 8-cijferige token

## Context

Huidige "Maak een gedeelde reis" flow is kapot en kost €3 via Stripe:
- Server (`app/api/reisplannen/share-pay/route.ts`) mikt een 48-tekens hex token (24 bytes) en doet een Stripe Checkout (€3,00).
- Client (`app/reisplanner/page.tsx`) verwacht al een 8-cijferige (alleen cijfers) token in de "Heb je een deelcode?" input en valideert dat formaat (8 tekens, `^\d+$`).
- Resultaten: een echte 48-hex token wordt afgeweigerd door de client (tokenFormatError), en 8-cijferige codes worden afgeweigerd door de server (400).
- `initieerShareBetaling` is dood code: de knoppen roepen alleen `setShowShareModal(true)`, nooit de API aan.
- Stripe webhook blok ("reis_delen" → set share_paid=true) is kapot (raakt gedroppede `share_token` kolom).

Doel (van de gebruiker, gecorrigeerd): de gedeelde reis moet **gratis** zijn (geen €3,00), en het token moet **8 digits** zijn (zoals de client al verwacht).

## Doel

Gedeelde reizen: klik "Maak een gedeelde reis" → API call → server genereert een 8-cijferige token → modal toont die token → reizegenoot typt het token in de "Heb je een deelcode?" input → `?t=<token>` → server laadt de gedeelde plandata in de chatwizard (shared mode). Geen Stripe, geen betalingscheck.

## Betrokken bestanden

Server:
1. `app/api/reisplannen/share-pay/route.ts` — verwijder Stripe (import, getStripe, sessie, origin, email); genereer het token als 8-cijferig (bijv. `String(Math.floor(10000000 + Math.random() * 90000000))`) i.p.v. 48-hex; hash de token (sha256) voor `share_token_hash`; zet `share_paid: true` en `plan_data.sharePaid: true`; return `{ success: true, token }`.
2. `app/api/reisplannen/share/[token]/route.ts` — wijzig token-formaat-validatie van `/^[a-f0-9]{48}$/i` naar `/^\d{8}$/`; verwijder de `share_paid` 403-checks (GET en POST) i.p.v. betalingscontrole; behoud vervaldatum-check (410) en hash-lookup.
3. `app/api/stripe-webhook/route.ts` — verwijder het "reis_delen" blok (lines ~74-99); behoud Premium-upgrade-blok.
4. Geen DB-migratie nodig.

Client (`app/reisplanner/page.tsx`):
5. Token-validatie (lijn 120): al correct voor 8-cijfers — `length !== 8 || !/^\d+$/.test(...)`; niets aanpassen.
6. Token-input (lijnen 1184-1205): al correct (maxLength 8, digits-only, placeholder "12345678", disabled wanneer niet 8 tekens); niets aanpassen.
7. Modale tekst (lijn 1121): "Deel deze 8-cijferige code" — al correct voor 8 digits; niets aanpassen.
8. Knoppen: regel 884 ("Deel reis (€3)") en regel 1005 ("Maak een gedeelde reis (€3,00)") en regel 989 ("Dat kost eenmalig €3,00") → verwijder alle €3 verwijzingen; "Deel reis (gratis)" / "Maak een gedeelde reis (gratis)" / "Dat is gratis."
9. `initieerShareBetaling` (lijn ~517): verwacht `{ success: true, token }` i.p.v. `{ success: true, url }`; na succes: `setSharedToken(token); setShowShareModal(true);` i.p.v. window.location.href redirect. Verwijzig de foutmelding "Betalingssessie kon niet worden aangemaakt" naar iets algemeen.
10. Knoppen roepen nu `initieerShareBetaling` i.p.v. `setShowShareModal(true)`.
11. De `showShareModal`/`sharedToken` initializers die `?betaald=1&token=` checken worden niet meer gebruikt voor dit flow; de modal opent via state na de API-call.

## Geen wijzigingen nodig

- Recipients: de loader effect (`?t=<token>`) werkt al; tokenFormatError-check is al correct voor 8-cijfers.
- `share/[token]` GET/POST lookup, hash, expiry blijven; share_paid-check verdwijnt.
- Deel-autosave (POST `/api/reisplannen/share/<token>`) blijft ongewijzigd.
- Privacyverklaring: "Gedeelde reizen (betaald)" → "Gedeelde reizen" (gratis, 30 dagen).

## Cleanup UI (nieuwe eisen uit opmerking)

In `app/reisplanner/page.tsx` (share modal, ~regel 1108-1175) en `initieerShareBetaling`:
- Verwijder de `isSharePaying` state en de spinner ("Token genereren...") in de modal.
- Verwijder de debug-rij in de modal ("Token: ..." of "Geen token (nog)").
- Verwijder de console.log statements (initieerShareBetaling en na token-receptie).
- De modal toont uitsluitend: token (als `sharedToken` is gezet) of de foutmelding (`sharePayError`).

## Geen DB-migratie nodig

`share_token_hash`, `share_expires_at`, `share_paid` kolommen bestaan al (20261211_reisplannen_share_token_secure.sql). Er wordt niets nieuw toegevoegd; `share_paid: true` bij insert.

## Risico's / afwegingen

- Bestaande records met `share_paid: false` (van vroeger): de GET/POST betaald-check wordt verwijderd, dus die records worden nu ook toegankelijk — in lijn met "gratis".
- De token-generatie: 8-cijferig (10000000-99999999); kans op duplicaat is verwaarloosbaar voor dit gebruik.
- `isSharePaying` state: **verwijder** - er is geen "betaald"-status meer. Klik op de knop → API call → modal toont direct de deelcode (of een foutmelding). Geen spinner/loading state in de modal.
- Debug-logging (console.log in `initieerShareBetaling` en na token-receptie) en de debug-rij in de modal ("Token: ..." of "Geen token (nog)") worden **verwijderd**; de modal toont alleen de token of de foutmelding.

## Validatie

- TypeScript compile (`npx tsc --noEmit`).
- Handmatig: maak gedeelde reis → modal toont 8-cijferige token → kopieer → reizegenoot typt token in "Heb je een deelcode?" → open → gedeelde chatwizard draait.
- Geen "€3" of "€3,00" in de UI meer.
- Server: POST /api/reisplannen/share-pay → `{ success: true, token }` met een 8-cijferige token; GET /api/reisplannen/share/<8-cijferige token> → 200 met plan_data (geen 403).