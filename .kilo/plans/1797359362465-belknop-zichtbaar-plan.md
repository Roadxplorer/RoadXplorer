# Belknop zichtbaar maken (zwevend, naast chatknop)

## Huidige situatie (waarom er nu geen knop te zien is)
- De belknop bestaat al: telefoon-icoon in de header van het DeelChat-paneel (`app/reisplanner/components/deelchat.tsx:243`), met gespreksbalk (deelnemers, mute, ophangen) eronder.
- Hij wordt door drie lagen verborgen:
  1. Alleen zichtbaar in gedeelde modus (`isSharedMode && sharedToken`, `app/reisplanner/page.tsx:2609`) én alleen als het chatpaneel **open** staat. De zwevende chatknop toont hooguit een telefoon-badge als een reisgenoot al belt (`deelchat.tsx:425`).
  2. Achter env-gate: `belEnabled={process.env.NEXT_PUBLIC_BELLEN_AAN === '1'}` (`page.tsx:2616`), standaard `false` — en de var is nergens gedocumenteerd.
  3. Niet gepusht: de bedrading (`belEnabled`/`belActiefNaam` doorgeven, `belActief`-state) zit in de lokale `page.tsx`-WIP (conflictmelding) en niet in commit `b71f3df`; op de remote is de knop dus uit.
- Endpoint, maandelijkse teller (10.000 deelnemer-minuten, fail-closed), Daily-SDK en privacytekst zijn wél al gepusht (commit `b71f3df`).

## Besluit
- **Zwevende belknop naast de zwevende chatknop** in gedeelde modus: altijd zichtbaar als bellen ingeschakeld is, 1 tik = gesprek starten of meedoen; het chatpaneel (met gespreksbalk) klapt dan open. De bestaande knop in de paneel-header blijft staan (zelfde gedrag/aria-labels).

## Implementatiestappen
1. **Env-gate aanzetten en documenteren**
   - `NEXT_PUBLIC_BELLEN_AAN=1` zetten in `.env.local` en in de hosting-env (Vercel). Let op: `NEXT_PUBLIC_*` wordt bij build gebakken → herdeploy nodig na het zetten.
   - Vars vastleggen in `.env.example`: `NEXT_PUBLIC_BELLEN_AAN`, `DAILY_API_KEY`, `BELLEN_UIT` (kill switch, server-side).
   - Server blijft fail-closed zonder deze instellingen (`BELLEN_NIET_INGESTELD` / `BEL_TELLER_NIET_INGESTELD` → 503, chat blijft werken) — bestaande foutafhandeling in `deelchat.tsx` volstaat, geen nieuwe UI nodig.
2. **Bedrading in `page.tsx` pushen**
   - Verifiëren dat de lokale WIP volledig is: `belActief`-state (`page.tsx:356`) wordt vanuit de `onBelSignalering`-callback van `abonneerOpDeelUpdates` gezet (met timeout-herstel, `page.tsx:1077-1080`) en `belEnabled`/`belActiefNaam` aan `DeelChat` doorgegeven (`page.tsx:2616-2617`).
   - Pushen zodra de conflictmelding-WIP compileert, óf alleen de bellen-hunks uit `page.tsx` selectief stagen (`git add -p`) zodat de knop op de remote verschijnt zonder de nog niet-compilerende WIP mee te nemen.
3. **Zwevende belknop in `deelchat.tsx`**
   - Renderen naast de zwevende chatknop wanneer `belEnabled && sharedToken && belStatus === 'idle'` (DeelChat wordt alleen in gedeelde modus gerenderd, dus geen extra modus-check nodig).
   - Plaatsing: **links van de chatknop** (bijv. `right-[4.5rem] bottom-4 sm:bottom-5`), niet erboven — zo overlapt hij niet met de ongelezen-berichten-popup (die ook rechtsboven de chatknop zweeft).
   - Klik: eerst `setOpen(true)` (gespreksbalk wordt zichtbaar), dan bestaande `startBel()`; bestaande aria-labels hergebruiken (`deelchat.tsx:247-248`).
   - Status: amber `animate-pulse` als `belActiefNaam` gezet is (zelfde styling als paneel-knop, `deelchat.tsx:249`). De telefoon-badge op de chatknop (`deelchat.tsx:425`) kan dan weg (status staat al op de belknop) — óf behouden, maar niet beide als afzonderlijke bronnen van waarheid.
4. **Migratie + sleutels live zetten** (voorwaarde om écht te kunnen bellen)
   - Migratie `supabase/migrations/20261215_bel_verbruik_teller.sql` toepassen (SQL-editor of `supabase db push`); zonder tabel weigert de endpoint fail-closed.
   - `DAILY_API_KEY` in hosting-env; Daily-dashboard: spending limit $0 (had-€0-backstop uit het bel-plan).

## Validatie
- `npx tsc --noEmit` en `npm run build` groen op de gepushte set (conflictmelding-WIP afgerond óf selectief gestaged).
- Twee browserprofielen (waarvan één incognito/gast met alleen deelcode) in dezelfde gedeelde reis:
  - Belknop zichtbaar **zonder** eerst de chat te openen; tik = paneel opent + gesprek start; elkaar horen, deelnemersnamen kloppen, mute en ophangen werken; gast met rol `view` kan meedoen.
  - Tweede profiel ziet amber-pulse op de knop ("X is aan het bellen") en doet met 1 tik mee.
  - Microfoon geweigerd → bestaande nette melding; chat blijft werken.
- Knop afwezig als `NEXT_PUBLIC_BELLEN_AAN≠1` of buiten gedeelde modus; bij bereikte maandlimiet melding uit `BEL_LIMIET_BEREIKT`.
- Snelle check mobiel (iOS Safari + Android Chrome): knop overlapt chatknop/popup niet, HTTPS voor mic.

## Buiten scope
- Bellen buiten gedeelde sessie, PSTN/lijst met bellers, video/opname, belnotificaties aan offline reisgenoten (zie bel-plan 1797359362465).
- Wijzigingen aan pen-model, conflictmelding of share-route.

## Risico's en afdekking
- **`NEXT_PUBLIC_BELLEN_AAN` vergeten na herdeploy** → knop blijft onzichtbaar terwijl alles werkt; documentatie in `.env.example` + test op staging vóór productie.
- **Overlap zwevende elementen** (belknop/chatknop/popup) → belknop links van chatknop plaatsen en op mobiel visueel testen.
- **Dubbele meldingen/status** (badge én knop) → één bron: `belActiefNaam` uit `page.tsx`; badge verwijderen of bewust behouden.
