# Plan: Reisplanner — geen inlogpopup bij start, delen gratis, token-limiet max 2 personen voor Xplorer, 3 tiers

## Doel
1. **Geen inlogpopup meer bij het starten van de reisplanner.** De gebruiker gaat direct verder zonder inloggen. `AuthModal` verdwijnt uit de reisplanner-start.
2. **Delen van een reis met deelcode is gratis** (geen €3 Stripe-betaling meer).
3. **Xplorer (basis): een share-token mag door maximaal 2 personen worden gebruikt.** Dit is een limiet op het aantal token-gebruikers, niet op het reisgezelschap.
4. De token-limiet wordt ingevoerd in de share-popup, vóór de Chatwizard start.
5. Drie user tiers met interne waarden (optie B): `xplorer`, `xplorer-journey`, `xplorer-pro` (vervangen `basis`, `trippass`, `premium`).

## Huidige situatie (bevindingen)
- `app/reisplanner/page.tsx`: bij `!ingelogdeUser` wordt `AuthModal` getoond + entree-scherm met inlog/registratie. `startGesprek` opent de chatwizard.
- `app/components/Header.tsx`: navigeert al direct naar `/reisplanner` zonder login (eerdere wijziging doorgevoerd).
- `lib/plan.ts`: `UserPlan = 'basis' | 'trippass' | 'premium'`; `getUserPlan` leest `user_metadata.plan` + `is_premium`; `PLAN_INFO` labels Basis/TripPass/Premium.
- `app/api/reisplannen/share-pay/route.ts`: Stripe Checkout €3 (`reis_delen`), zet `share_paid: false`; webhook zet later `share_paid: true`.
- `app/api/reisplannen/share/[token]/route.ts`: GET/POST blokkeren met 403 als `!share_paid`.
- `app/api/stripe-webhook/route.ts`: zet `plan: 'premium'`, `is_premium: true`; verwerkt `reis_delen` webhook.
- `app/api/stripe-checkout/route.ts`: checkt `is_premium === true`, product `roadxplorer_premium` (€10).
- `supabase/migrations/20261211_reisplannen_share_token.sql`: voegt `share_token`, `share_paid`, `share_token_hash`, `share_expires_at` toe. Geen usage-counter kolom.

## Ontwerpbeslissingen
1. **Popup eruit**: `AuthModal` wordt niet meer gerenderd bij reisplanner-start. Bij `!ingelogdeUser` toon direct entree-scherm zonder inlog/registratie-knoppen ("Start persoonlijke reis (gratis)" en "Maak een gedeelde reis"). Login blijft los via header.
2. **Tier-waarden (optie B)**: `'xplorer' | 'xplorer-journey' | 'xplorer-pro'`; Supabase `user_metadata.plan` krijgt dezelfde waarden; `is_premium` blijft als fallback in `getUserPlan`.
3. **Delen gratis**: `share-pay` route maakt share-record direct met `share_paid: true` zonder Stripe; geen `reis_delen` webhook-actie meer nodig.
4. **Token-limiet max 2 voor Xplorer**:
   - Nieuwe kolom `share_used_count` (default 0) op `reisplannen` (migratie toevoegen).
   - Share-popup: bij genereren van token voor `xplorer`, stel `share_max_users = 2` in (andere tiers: onbeperkt / null).
   - GET `/api/reisplannen/share/[token]`: verhoog `share_used_count`; als `xplorer` en `share_used_count > share_max_users`, return 403.
   - Dit gebeurt in de share-popup vóór de Chatwizard start (gebruiker ziet het token én het gebruikslimiet).
5. **Trip-limiet 3 voor non-pro**: alleen `xplorer-pro` onbeperkt; `xplorer` en `xplorer-journey` blijven bij `MAX_FREE_TRIPS = 3`.
6. **Migratie**: bestaande `plan: 'premium'` / `is_premium: true` wordt via fallback herkend; nieuwe writes gebruiken `plan: 'xplorer-pro'`.

## Te wijzigen bestanden
1. `app/reisplanner/page.tsx` — `AuthModal` verwijderen; entree-scherm zonder inlog/registratie; share-popup met token + max 2 personen voor Xplorer; geen €3.
2. `lib/plan.ts` — `UserPlan` type, `getUserPlan`, `PLAN_INFO` labels/tier-waarden.
3. `app/api/reisplannen/share-pay/route.ts` — Stripe verwijderen; share direct met `share_paid: true`; `share_max_users` instellen op 2 voor Xplorer.
4. `app/api/reisplannen/share/[token]/route.ts` — `share_paid` 403-checks verwijderen; `share_used_count` verhogen bij GET; 403 als Xplorer-limiet bereikt.
5. `app/api/stripe-webhook/route.ts` — `plan: 'premium'` → `plan: 'xplorer-pro'`; `reis_delen` block verwijderen.
6. `app/api/stripe-checkout/route.ts` — `is_premium === true` → plan-check `xplorer-pro`; product `roadxplorer_premium` → `roadxplorer_pro`.
7. `app/mijn-account/reiziger/mijn-reis/page.tsx` — upgrade-tekst/knop naar Xplorer pro.
8. `app/reisplanner/components/reisdashboard.tsx` — `isPremium` via plan; toast/upgrade-tekst naar Xplorer pro.
9. `lib/reisplannen.ts` — `isPremium` parameter als `isUnlimited` of plan-check.
10. Nieuwe Supabase-migratie — kolom `share_used_count` integer default 0 (optioneel `share_max_users`).

## Validatie
- `npx tsc --noEmit` — typecheck slaagt.
- `npx eslint` op gewijzigde bestanden — geen nieuwe fouten.
- Handmatig: klik Reisplanner → geen popup, direct verder; klik "Deel reis" → gratis token gegenereerd, Xplorer ziet max 2 gebruikers; 3e token-gebruiker krijgt 403; `xplorer-pro` onbeperkt.
- Supabase: nieuwe kolom `share_used_count`; bestaande `share_paid=true` rijen blijven werken.

## Risico's
- `share_used_count` bijwerken bij GET is niet-atomair zonder transvergrendeling; voor lage traffic acceptabel, anders Supabase RPC/atomic increment gebruiken.
- Bestaande `plan: 'premium'` gebruikers worden via fallback herkend, nieuwe writes gebruiken `xplorer-pro`.
- Verwijderen van `share_paid` 403 maakt alle bestaande shares leesbaar (beoogd, delen is gratis).

## Open vragen (geen — alle beslissingen genomen)
Geen. Plan is implementatieklaar.