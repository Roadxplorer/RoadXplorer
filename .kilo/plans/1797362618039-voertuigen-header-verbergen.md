# Plan: Voertuigen-link in header verbergen, flexibel via omgevingsvariabele

## Doel

De link "Voertuigen" verbergen in de header, zonder code van de voertuigenpagina te verwijderen of te wijzigen. De eigenaar kan de link later zelf weer aan-/uitzetten via één omgevingsvariabele.

## Beslissingen (vastgesteld met gebruiker)

1. **Mechanisme: omgevingsvariabele** — `NEXT_PUBLIC_SHOW_VOERTUIGEN`. Geen codewijziging nodig om later te toggelen; wel een redeploy (zie "Let op" hieronder).
2. **Bereik: alleen de header** — de pagina `/voertuigen` blijft ongewijzigd en bereikbaar via directe URL en via bestaande links elders (homepage-zoekbalk `app/components/home-search.tsx`, reisplanner, mijn-account). Geen route-blokkade, geen middleware, geen redirect.
3. **Standaardgedrag: verborgen, tenzij expliciet `'true'`** — alleen de exacte waarde `true` (build-time) toont de link. Niet-gezet, leeg, `false` of een andere waarde = verborgen. Zo kan een vergeten instelling de link niet per ongeluk terugbrengen.

## Huidige situatie (geverifieerd)

- Alleen `app/components/Header.tsx` hoeft te wijzigen. "Voertuigen" staat daar op 3 plekken:
  - Desktopmenu (≥1280px), regel ~225: `<Link href="/voertuigen">`
  - Mobiel hamburgermenu, regel ~340
  - Mobiele onderbalk, regel ~425 — onderdeel van een `grid-cols-4` (Home / Voertuigen / Reisplanner / Account)
- Er bestaat nog geen feature-flag-/schakelaarsysteem in de codebase; het patroon in de codebase is directe `process.env.NEXT_PUBLIC_...`-toegang (o.a. `lib/supabase.ts`). Blijf daarbij aansluiten: één constante in `Header.tsx`, geen nieuw `lib/features.ts`.
- `.env*` is gitignored (`.gitignore` regel 34) en er is geen `.env.example` in de repo. Dus: geen `.env.local` aanmaken/committen als onderdeel van deze wijziging; de variabele alleen documenteren in een korte comment bij de constante en in de oplevering aan de gebruiker.
- `Header.tsx` is een client component (`'use client'`) en wordt op vrijwel elke pagina gerenderd; `isVoertuigen` (regel ~197) wordt alleen gebruikt voor de actieve styling van de onderbalk-link.

## Implementatiestappen

1. **Lees eerst de lokale Next.js 16 docs** over environment variables in `node_modules/next/dist/docs/` (projectregel in `AGENTS.md`) en bevestig dat `NEXT_PUBLIC_*` in een client component bij build-time wordt ingevuld.
2. **Definieer in `app/components/Header.tsx` één schakelaar** bovenaan `HeaderContent` (of op module-niveau), met een korte comment die uitlegt hoe de eigenaar toggelt:
   ```ts
   const SHOW_VOERTUIGEN = process.env.NEXT_PUBLIC_SHOW_VOERTUIGEN === 'true';
   ```
3. **Bouw de drie links conditioneel in** met `{SHOW_VOERTUIGEN && (...)}` rond:
   - de desktop-link in het `<nav>`-menu,
   - de link in het mobiele hamburgermenu,
   - de link in de mobiele onderbalk.
   Verwijder geen JSX/code: alleen conditioneel renderen, zodat terugzetten niets anders vraagt dan de variabele op `true` zetten.
4. **Pas de onderbalk-grid dynamisch aan**: container `grid-cols-4` → `SHOW_VOERTUIGEN ? 'grid-cols-4' : 'grid-cols-3'`, zodat er met 3 items geen lege kolom/gat ontstaat en de balk breed uitvult.
5. **Niets anders aanraken**: geen wijzigingen in `app/voertuigen/**`, geen wijzigingen aan links naar `/voertuigen` buiten de header, geen `isVoertuigen`-verwijdering (die blijft gebruikt binnen de conditionele JSX).

## Zo zet de eigenaar dit later zelf aan/uit (op te nemen in de oplevering)

- **Lokaal**: zet in `.env.local` (niet committen, staat al in `.gitignore`) `NEXT_PUBLIC_SHOW_VOERTUIGEN=true` en herstart `npm run dev`. Voor uit: zet op `false` of verwijder de regel.
- **Vercel (productie)**: zet dezelfde variabele in Settings → Environment Variables en doe daarna een **redeploy**. Let op: `NEXT_PUBLIC_*`-waarden worden in Next.js bij de build vastgezet, dus alleen de variabele wijzigen zonder redeploy heeft geen effect.
- Waarden: alleen exact `true` = zichtbaar; alles anders (ook niet-gezet) = verborgen.

## Validatie

1. `npm run lint` en `npm run build` slagen.
2. Handmatig, variabele **niet gezet** (standaard): geen "Voertuigen" in desktopmenu, hamburgermenu en onderbalk; onderbalk toont 3 items gelijkmatig verdeeld zonder gat; directe URL `/voertuigen` laadt nog normaal.
3. Handmatig, variabele op **`true`** (`.env.local` + dev-server herstarten, of productie-build met de variabele): "Voertuigen" verschijnt weer op alle 3 plekken, inclusief actieve (gouden) staat op `/voertuigen`.
4. Controleer met grep dat er buiten `Header.tsx` geen andere wijziging is gemaakt aan `/voertuigen`-links.

## Buiten scope

- Links naar voertuigen elders verbergen (homepage, reisplanner, account) of de pagina `/voertuigen` blokkeren/omleiden.
- Een adminpaneel-/database-schakelaar om zonder redeploy te toggelen.
- Een generiek feature-flag-systeem voor meerdere pagina's; pas herbruiken als er meer van dit soort schakelaars komen.
