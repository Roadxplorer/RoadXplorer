# Pen-model voor samenwerken (vervolg op zachte meldingen)

## Status / context

- Geïmplementeerd en gepusht (`aa7dc96`): baseline-fix (geen valse meldingen door DEFAULT_PROFIEL), modale popup → zachte melding met 10s-auto-overname, `aantalPersonen`-weergavefix.
- Geïmplementeerd, nog niet gepusht: dirty-field protocol (`gewijzigdeVelden` in autosave/stapbevestiging; server behoudt voor ongewijzigde keuzevelden de actuele stand). Structureert de stale-tab race (volledige payload vanuit verouderde tab draait andermans keuzes terug).
- Resterende onvrede is gevoel, geen techniek: gelijktijdig klikken op dezelfde stap blijft rommelig. Beslissing gebruiker (2026-12-15): **pen-model met steal-on-click** — één bestuurder tegelijk; klikken op een wizardbediening neemt de pen over; anderen kijken mee (chat blijft werken). Daarmee zijn veldconflicten structureel onmogelijk i.p.v. achteraf opgelost.

## Ontwerp

- Pen-state server-side in `_session.penHolder` (naam) + `_session.penAt` (ISO). `_session` is al serverbeheerd (`SERVER_KEYS`, `mergePresence`) — geen nieuwe top-level key nodig.
- Eerste starter krijgt de pen (in `mergePresence`: gate opent zonder penhouder → huidige deelnemer wordt penhouder).
- Steal-on-click is onvoorwaardelijk (last click wint de pen); eerste klik van een nieuwe bestuurder na vertrek penhouder neemt automatisch over — geen expiry/stale-detectie in v1 nodig.
- Client is optimistisch over pen (eigen klik → direct bestuurder), server is leidend (broadcast corrigeert).
- Handhaving server-side op content-POSTs (403 `PEN_BIJ_ANDER`), chat-/presence-/generatiepaden uitgezonderd. Client retryt één keer na expliciete overname-POST.
- `view`-rol (alleen-lezen deelcode) wordt nooit penhouder en kan nooit stelen.
- Zachte conflictmelding + dirty-field protocol blijven ongewijzigd als vangnet (bevestigings-mismatch, steal-races).

## Taken

### Server — `app/api/reisplannen/share/[token]/route.ts`

1. `mergePresence`: nieuwe opt `penTakeover`. Logica: bij `penTakeover` → `session.penHolder = participant`, `penAt = nu`. Anders, als er nog geen penhouder is maar `_session.startedAt` staat → huidige deelnemer wordt penhouder.
2. `bouwOpgeslagenPlan`: `penTakeover?: boolean` toevoegen aan `presenceOpts`, doorgeven aan de bestaande `mergePresence`-call (~regel 599).
3. POST-body (Supabase-pad én dev-fallback): `penTakeover` destructureden (alleen `=== true` doorlaten), doorgeven aan `mergePresence` (presenceOnly-branch) en aan `bouwOpgeslagenPlan` (content-branch).
4. Handhaving: content-POSTs (niet presenceOnly/chat/generation) waarbij `penHolder` gezet is, participant ≠ penhouder én geen `penTakeover` → `403 { foutCode: 'PEN_BIJ_ANDER', penHolder }`. Inbouwen vóór de update in beide paden (Supabase: op basis van `bestaand.plan_data`; dev: `devData.plan_data`).

### Client — `app/reisplanner/page.tsx`

5. Pen-state: afgeleid van `sharedPlanData._session.penHolder` (bestaande `setSharedPlanData`-updates propageren _session-wijzigingen al). Effectieve pen = server-penhouder is mij **of** optimistische overname-state (`optimistischePen`, gezet bij steal; gewist zodra serverstand mij als houder bevestigt of een ander als houder toont).
6. Props naar ChatWizard: `isPenHolder` (effectief), `penHolderNaam`, `onNeemPen` (zet optimistische pen + presence-POST `presenceOnly` met `penTakeover: true`).
7. Autosave-effect en `syncSharedProfielNaarServer`: naast bestaande guards (view-rol, gate dicht) ook alleen versturen als effectieve pen. Body krijgt `penTakeover: true` zolang de server-penhouder nog niet mij is. Bij respons-403 `PEN_BIJ_ANDER`: één retry na expliciete overname-POST (zelfde payload).

### Client — `app/reisplanner/components/chatwizard.tsx`

8. `onPointerDownCapture` op de wortelcontainer van de wizard: als ik geen effectieve penhouder ben, `shareRole === 'edit'` en het doel matcht `button, input, select, textarea, a, [role="button"]` (`closest()`) → `onNeemPen()`. Pointerdown-capture vuurt vóór click/input-highlight, dus de klik zelf landt daarna in een al-ontgrendelde wizard.
9. Steps-container krijgt `inert` zodra: gedeelde modus + gate open + geen effectieve pen. Chatbalk en generatie-bevestiging blijven **buiten** het inert-gebied (chatten en generatie bevestigen blijft voor iedereen mogelijk). TS-fallback: `inert` via ref-callback zetten (`el.inert = true`) als de JSX-prop niet typt.
10. UI: statusbalk boven de stappen als een ander de pen heeft ("{naam} stuurt nu — klik op een keuze om over te nemen"); bij penverlies `showToast("{naam} heeft het overgenomen — je kijkt nu mee")` (bestaand toastmechanisme). In de gedeelde banner (`page.tsx`, bestaat al met stap-labels per deelnemer): penhouder krijgt suffix "· stuurt" achter de naam.

## Blijft ongewijzigd

- Dirty-field protocol + zachte conflictmelding (vangnet).
- Generatie-quorum, stapbevestigingen/_stepConfirmations, lobby/gate, dashboard, draftsysteem (blijft verwijderd).
- Server-mismatch-flow (`detecteerMismatch`) — kan nog steeds afvuren bij een bevestiging na pendoorgifte; zachte melding handelt dat af.

## Validatie

1. `npm run build` moet slagen.
2. Tweebladtest (zelfde deelcode, twee tabs):
   - A start als eerste → A is pen; B's wizardbedieningen inert, B's chat werkt.
   - B klikt een keuze → B wordt pen; A ziet toast + wordt viewer (inert).
   - A typt in een tekstveld → A neemt pen terug.
   - Deelcode met view-rol: nooit pen, geen steal, altijd inert.
   - Generatie bevestigen lukt ook als niet-penhouder.
   - Scrollen binnen de stappen blijft werken met `inert`.
3. Verse deelcode: eerste starter is direct penhouder (geen extra klik nodig).
