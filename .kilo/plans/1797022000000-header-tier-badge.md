# Plan: Tier-badge (Basis / TripPass / Premium) in de Header naast "Mijn account"

## Beslissingen (vastgelegd)

1. **Scope: alleen tonen.** Geen verkoop/activering van TripPass in dit plan; feature-gating per tier blijft toekomstwerk (de centrale helper hieronder maakt dat later triviaal).
2. **Hiërarchie:** Basis < TripPass < Premium. `is_premium=true` wint altijd, ook als er ooit een TripPass-vlag naast staat.
3. **Vorm (desktop):** pill ín de bestaande "Mijn account"-Link (`app/components/Header.tsx:249-255`), klikt dus door naar `/mijn-account` (pill is een `<span>`, geen geneste knop/link):
   - **Premium:** goud-gradient (`from-[#E8B84B] to-[#D6A23A]`, tekst navy), `Crown`-icoon (lucide), subtiele shadow — "PREMIUM".
   - **TripPass:** teal (`#0B7A7B`), `Ticket`-icoon, witte tekst — "TripPass".
   - **Basis:** neutraal (`bg-gray-100`, grijze tekst, `border-gray-200`), `User`-icoon — "Basis".
   - `title`-tooltip per laag (teksten in de config, zie stap 1); `aria-label` op de Link bevat de laag ("Mijn account (Premium)").
4. **Mobiel:** dezelfde pill in de accountknop van het uitklapmenu (`Header.tsx:357-363`) en een kleine statusdot (goud/teal/grijs) op de Account-tab in de bottom-nav (`Header.tsx:431-441`). Uitgelogd: geen badge (bestaand Inloggen/Registreren ongewijzigd).

## Huidige stand van zaken (waarom dit zo moet)

- Er is alleen een binaire vlag `user_metadata.is_premium` (Stripe-webhook `app/api/stripe-webhook/route.ts:44-53` bij product `roadxplorer_premium`, €10 eenmalig; gelezen in o.a. `app/reisplanner/page.tsx:284`, `reisdashboard.tsx:1180`, `mijn-reis/page.tsx:74`). `trippass`/`basis` komen nergens voor.
- `Header.tsx` bewaart alleen `isLoggedIn: boolean` (r.27, 43-54); tier-informatie moet dus uit de session-user komen.

## Stap 1 — Centrale plan-helper (`lib/plan.ts`, nieuw)

Puure, testbare logica; enige plek waar tier-semantiek en kopie leven:

- `type UserPlan = 'basis' | 'trippass' | 'premium'`
- `getUserPlan(user: { user_metadata?: Record<string, unknown> } | null | undefined): UserPlan`
  - `premium` als `user_metadata.is_premium === true` **óf** `plan === 'premium'`
  - anders `trippass` als `plan === 'trippass'` of `is_trippass === true`
  - anders `basis` (ook bij ontbrekende/onbekende waarden)
- `PLAN_INFO: Record<UserPlan, { label: string; tooltip: string; pillClass: string; dotClass: string }>` — Premium-tooltip verwijst naar het bestaande voordeel ("Onbeperkt reizen opslaan"); TripPass/Basis met vooralsnog generieke, op één plek aanpasbare teksten (featurelijsten per tier zijn nog niet gedefinieerd).

## Stap 2 — Header (`app/components/Header.tsx`)

- State `plan: UserPlan` naast `isLoggedIn`. Vullen in de bestaande auth-effecten: in `checkUser()` naast `getSession()` ook `supabase.auth.getUser()` aanroepen (versste metadata, bv. net na Stripe-webhook/`USER_UPDATED`) en in `onAuthStateChange` uit `session?.user` afleiden. Bij uitloggen terug naar `'basis'`/geen badge.
- Desktop (r.247-264): pill-span invoegen in de "Mijn account"-Link, `title={PLAN_INFO[plan].tooltip}` op de span. Uitloggen-knop ongewijzigd.
- Mobiel uitklapmenu (r.357-363): pill in de "Mijn account"-knop.
- Bottom-nav (r.431-441): `relative` op de Link + absolute dot met `PLAN_INFO[plan].dotClass`, kleur: Premium goud, TripPass teal, Basis geen dot (of lichtgrijs — kies: geen dot bij Basis om ruis te vermijden).

## Stap 3 — Premium-webhook toekomstproof maken (`app/api/stripe-webhook/route.ts:44-53`)

- Bij `roadxplorer_premium`-betaling: behalve `is_premium: true` ook `plan: 'premium'` zetten.
- Eerst de huidige `user_metadata` van de gebruiker ophalen (GET admin/user) en mergen — de huidige PUT vervangt het hele object en kan o.a. `full_name`/`stripe_onboarded` wissen. Dit is een kleine, in-scope robuustheidsfix.

## Buiten scope

- Stripe-checkout/webhook voor een echt TripPass-product (prijs, looptijd, features — apart plan zodra dat gedefinieerd is; dan alleen `plan='trippass'` zetten volstaat voor deze badge).
- Migreren van bestaande `is_premium`-checks in reisplanner/dashboard/mijn-reis naar `getUserPlan` (helper ligt klaar; apart opruimplan).
- Feature-gating op verschillen tussen Basis en TripPass.

## Validatie

1. `npm run build` slaagt; lint op gewijzigde bestanden voegt geen nieuwe errors toe.
2. Handmatige matrix, ingelogd als testgebruikers:
   - geen vlaggen → grijze "Basis"-pill; `plan='trippass'` (via Supabase-dashboard in `user_metadata`) → teal TripPass; `is_premium=true` → gouden Premium met kroon; beide vlaggen → Premium.
   - uitloggen → badge verdwijnt, Inloggen/Registreren terug.
   - tooltip verschijnt met de juiste tekst; pill-klik navigeert naar `/mijn-account`; toetsenbordfocus + aria-label correct.
   - mobiel (<1280px): pill in uitklapmenu; bottom-nav toont gouden/teal dot bij Premium/TripPass, geen dot bij Basis.
3. Stripe-webhookpad controleren: testbetaling past `intacte` metadata toe (`full_name` blijft) met `is_premium` én `plan='premium'`; bestaande premium-gebruikers zonder `plan` tonen direct Premium via de fallback.
