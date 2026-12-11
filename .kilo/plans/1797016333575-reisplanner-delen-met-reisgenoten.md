# Plan: Reisplanner delen met reisgenoten (betaald, zonder accounts, 8-cijferige token)

## Doel
Persoonlijk gebruik van de reisplanner is gratis (geen account, geen betaling). Wanneer de eigenaar de reis met reisgenoten wil delen, betaalt hij een eenmalig bedrag van €3 en ontvangt een **8-cijferige token** (makkelijk via WhatsApp te delen en over te typen). Companions voeren die token in op de website om de reis te bekijken én invullen.

## Beslissingen (vastgesteld)
- Geen Supabase-login voor eigenaar of companion
- Persoonlijk gebruik: gratis, geen betaling, geen account
- Delen met reisgenoten: **éénmalig €3 per gedeelde token** (geen abonnement)
- Betaalmoment: pas wanneer de eigenaar ervoor kiest te delen ("Maak een gedeelde reis — €3,00"), vóór token-generatie
- Token: **8-cijferig nummer** (100 miljoen combinaties, makkelijk over te typen / via WhatsApp te delen); collisies worden afgevangen bij genereren
- Companion-entrypoint: **invoerveld op de website** waar companion het 8-cijferige token invoert → opent de gedeelde reis in de chatwizard (`/reisplanner?t=<token>`)
- Toegang via token: bekijken én invullen, geen login, geen extra paywall
- Betalingskoppeling: Stripe `client_reference_id` = token; webhook zet `share_paid = true`
- Token zichtbaar: op de website direct na succesvolle betaling (met kopieerknop)

## Aangetaste / nieuwe bestanden

### 1. Nieuwe Supabase-migratie
`supabase/migrations/<timestamp>_reisplannen_share_token.sql`
- Kolom `share_token text UNIQUE` op `reisplannen` (8-cijferig numeriek)
- Kolom `share_paid boolean DEFAULT false` op `reisplannen`
- Index op `share_token`

### 2. Nieuwe API-route: `app/api/reisplannen/share/[token]/route.ts`
`GET` — lees `plan_data` + `bestemming` + `share_paid` voor rij met matchende `share_token`
`POST` — werk `plan_data` bij (enkel als `share_paid = true`, anders 403)
- Gebruik service-role Supabase-client (zoals `app/api/seizoen/route.ts:53`)
- Ongeldige/niet-bestaande token → 404

### 3. Nieuwe API-route: `app/api/reisplannen/share-pay/route.ts`
`POST` — maak Stripe Checkout-sessie (mode: `payment`, €3,00, guest)
- Geen auth vereist; vraagt `customer_email` (Stripe)
- Body: `{ plan_data, bestemming, share_token, email }`
- `client_reference_id` = share_token; `metadata` = { share_token, product: 'reis_delen' }
- Retourneert Stripe checkout-url

### 4. Webhook-uitbreiding: `app/api/stripe-webhook/route.ts`
- Bij `checkout.session.completed` met `metadata.product === 'reis_delen'`:
  - Zet `share_paid = true` op de reisplannen-rij waar `plan_data->>'share_token' = client_reference_id`

### 5. `app/reisplanner/page.tsx`
- Persoonlijk gebruik (geen `?t=` en geen deelkeuze): chatwizard start gratis, geen betaling vereist
- Eigenaar kiest "Maak een gedeelde reis — €3,00" → `POST /api/reisplannen/share-pay` → Stripe Checkout (€3)
- Na betaling (webhook) → toon 8-cijferige token op de website met kopieerknop
- Page-load met `?t=` → shared-trip mode: geen login, laad `plan_data` via `GET /api/reisplannen/share/[token]`, start chatwizard met geladen profiel
- Companion-invoerveld: voer 8-cijferig token in → redirect naar `/reisplanner?t=<token>`
- Wijzigingen in shared-trip mode → `POST /api/reisplannen/share/[token]`
- Bestaand inloggedrag blijft ongewijzigd voor ingelogde gebruikers (via `/mijn-account/reiziger/mijn-reis`)

### 6. `lib/reisplannen.ts`
- `saveReisplan` accepteert optioneel `shareToken` en `sharePaid`, meegegeven in `plan_data`

## Gegevensstroom
```
Eigenaar opent site
  → chatwizard start gratis (geen account, geen betaling)
  → optioneel: klik "Maak een gedeelde reis — €3,00"
  → POST /api/reisplannen/share-pay → Stripe Checkout (guest, €3)
  → webhook zet share_paid=true op share_token
  → confirmatiescherm: 8-cijferige token (bijv. 12345678) + kopieerknop
  → eigenaar deelt token via WhatsApp met reisgenoten

Companion opent website
  → voert 8-cijferig token in invoerveld
  → redirect naar /reisplanner?t=12345678
  → GET /api/reisplannen/share/12345678 → plan_data
  → chatwizard/dashboard met geladen profiel (geen login)
  → wijzigingen → POST /api/reisplannen/share/12345678
```

## Validatie / test
- Persoonlijk gebruik: geen betaling, geen account, geen token nodig
- Delen: betaling van €3 vereist vóór token-generatie
- Token is 8 cijfers, uniek, collisie-safe bij genereren
- Ongeldige/niet-bestaande token → 404, foutmelding in UI
- Edit (POST) op niet-betaalde token → 403
- TypeScript (`tsc --noEmit`) en ESLint geven geen nieuwe fouten
- Geen account vereist op elk punt in de flow