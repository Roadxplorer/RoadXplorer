# Fix: pen springt na overname terug naar de andere gebruiker

## Symptoom
Gebruiker B klikt in de wizard en neemt de pen over (steal-on-click werkt),
maar na ~3 seconden is de pen toch weer bij gebruiker A.

## Worteloorzaak (bevestigd in code)
Autosave van A steelt de pen automatisch terug:

1. De autosave-guard (`!isPenHolderRef && !penPendingRef`) in `page.tsx`
   (~regel 1182) wordt alleen gecheckt als de debounce van 300ms wordt
   *gepland*, niet als `slaOpShared` *vuurt*. Een save die onderweg was
   toen B de pen stal, wordt alsnog verstuurd.
2. `postSharedContent` (~regel 961-979) vangt de serverweigering
   `403 PEN_BIJ_ANDER` op door zelf `neemPen()` aan te roepen en de POST
   opnieuw te proberen met `penTakeover: true`. Dat is ontworpen als
   vangnet ("mijn takeover is nog niet geland"), maar werkt omgekeerd:
   de ex-penhouder neemt de pen stilzwijgend terug. Pingpong volgt zodra
   beide kanten een autosave hebben lopen.

Serverkant (`route.ts`) is correct: weigering zonder takeover, overname
alleen met expliciete `penTakeover` of presence-claim. **Geen serverwijziging.**

## Beslissing
De pen wisselt **nooit** als bijwerking van een achtergrond-POST. Alleen een
echte interactie van de gebruiker zelf (pointerdown/focus in de wizard →
capture-handler in `chatwizard.tsx` → `onNeemPen`) mag de pen overnemen.
`penTakeover` mag alleen meesturen zolang zo'n expliciete overname loopt
(`penPendingRef`), nooit als reactie op een weigering.

## Wijzigingen (alleen `app/reisplanner/page.tsx`)

1. **`postSharedContent`: automatische takeover-retry verwijderen.**
   Bij `PEN_BIJ_ANDER` de uitkomst ongewijzigd teruggeven (geen `neemPen()`,
   geen retry met vlag). De vlag komt alleen uit `penPendingRef.current`
   bij de eerste poging, zoals nu.
2. **`slaOpShared`: pen-guard opnieuw checken bij het vuren van de debounce.**
   Bovenaan `slaOpShared`, vóór `setSharedOpslagStatus('bezig')`:
   `if (!isPenHolderRef.current && !penPendingRef.current) return;`
   (stil, geen warning). Hiermee verstuurt een verouderde debounce nooit
   een inhouds-POST meer; lokale wijzigingen blijven staan t.o.v. de
   baseline en worden gesynced zodra de gebruiker de pen terugneemt.
3. **Autosave-effect laten herlaufen als de pen bij mij komt.**
   `isPenHolder` (state, niet de ref) toevoegen aan de deps van het
   autosave-effect (~regel 1285), zodat uitgestelde lokale wijzigingen
   direct alsnog worden verstuurd zodra ik penhouder word. Guard blijft
   op de refs; geen lusgevaar (effect zet alleen status, geen profiel).
4. **(Hardening) `mergeRemotePlan`: verouderde `_session` negeren.**
   In de `setSharedPlanData`-updater: als inkomende `_session.penAt`
   strikt ouder is dan de huidige, de huidige `_session` behouden
   (`{ ...nieuwPlan, _session: prev._session }`) en alleen de inhoud
   mergen. Voorkomt dat een vertraagde poll/broadcast met een oude
   penhouder de banner lokaal terugdraait. `penAt` is al ISO-tijd →
   stringvergelijking volstaat; bij gelijke/ontbrekende `penAt` accepteren.

`syncSharedProfielNaarServer` gebruikt dezelfde helper en erft de fix:
een geracet stapbevestiging krijgt nu `null` (geen mismatch-toast) in
plaats van stiekem de pen terug te stelen. Voor niet-penhouders is de
wizard inert, dus dit raakt alleen `genereren_klaar` — het quorum loopt
via aparte `generationAction`-POSTs en blijft werken.

## Validatie
- `npm run build` groen.
- Tweetabtest (twee browsers/incognito, zelfde deelcode):
  1. A is penhouder en typt/klikt; B neemt over met één klik → banner bij
     B toont `· jij stuurt`; wacht 30s met A inactief én met A die direct
     vóór de overname nog typt → pen blijft bij B (geen terugsprong).
  2. A klikt nu zelf → pen bij A, stabiel ≥60s terwijl B niets doet en
     ook terwijl B berichten in de deelchat stuurt (chat blijft werken
     voor viewers en mag de pen nooit aanraken).
  3. Netwerkpaneel: geen enkele presence-POST met `penTakeover: true`
     zonder voorafgaande klik in de wizard van die tab.
