# Travel Share Conflict Fix — v3 (live drafts + waterdichte bevestigingen)

## Historie
- v1 (b3d9d81): merge-protectie + conflict-detectie op baseline. Hielp niet: autosave sloot het protectievenster binnen 300ms.
- v2 (a43d242): autosave propageert keuzevelden niet meer; alleen stapbevestiging sync't. Knoppen verspringen niet meer, maar (a) onbevestigde kliks van reisgenoten zijn onzichtbaar (gebruikersklacht), en (b) er is een race: de server vervangt `plan_data` volledig bij elke POST (`bouwOpgeslagenPlan`, route.ts:502), dus een autosave met verouderde baseline-waarden draait een net-bevestigde partnerkeuze op de server terug.

## Besluiten (gebruiker)
1. **Live meekijken met kliks**: draft-keuzes van reisgenoten zijn direct zichtbaar vóór bevestiging.
2. Bevestigde keuzes zijn leidend en onaantastbaar voor andermans autosave.

## Ontwerp
Drie gescheiden lagen, elk met één verantwoordelijkheid:

| Laag | Kanaal | Persistent | Mag eigen selectie ander overschrijven? |
|---|---|---|---|
| Draft (live concept) | presence-POST met `draft`, opgeslagen in `_participants[].draft` | vluchtig (per deelnemer, purge bij inactiviteit) | **Nooit** — alleen preview-indicatie in UI |
| Autosave | bestaande profiel-POST | ja | Nee voor kernvelden (server negeert) |
| Bevestiging | `syncSharedProfielNaarServer` + `stepConfirmation` | ja (`_fieldConfirmations`) | Ja, met mismatch-detectie → conflict-popup |

## Taken

### Server — `app/api/reisplannen/share/[token]/route.ts`

1. **Veldprotectie in `bouwOpgeslagenPlan`** (route.ts:500):
   - `stored` blijft uit payload komen, maar daarna: voor elk veld in `CORE_CONFIRM_FIELDS`:
     - Geen `stepConfirmation` in request → `stored[veld] = oud[veld]` (payload-waarde negeren; veld afwezig in oud → weglaten/verwijderen uit stored).
     - Wél `stepConfirmation` → alleen velden uit `STEP_CONFIRMATION_FIELDS[stap]` uit payload nemen; overige `CORE_CONFIRM_FIELDS` uit `oud` behouden. (Voorkomt dat bevestigen van stap X partnerkeuze in stap Y wegschrijft.)
   - `detecteerMismatch` + `_fieldConfirmations`-bijwerking ongewijzigd.
2. **Draft in presence**: `mergePresence` (route.ts:561) accepteert optioneel `draft` object; slaat gesanitiseerd op als `_participants[].draft`. Sanitatie: alleen bekende velden (`CORE_CONFIRM_FIELDS` + `specifiekeWensen`), strings ≤120 tekens, arrays ≤20 items, overige typen weggooien. Draft mee laten liften op bestaande purge (anoniem >30 min inactief → deelnemer + draft verdwijnt).
3. POST-handler: `draft` uit body lezen en doorgeven aan `mergePresence` (alleen bij `presenceOnly` of gewone POST; bij gewone POST blijft veldprotectie gelden). Broadcast bevat `_participants` al → drafts komen automatisch mee naar alle tabs (realtime + polling-GET).

### Client — `app/reisplanner/page.tsx`

4. **Autosave-baseline-substitutie verwijderen** (page.tsx:~1049): server is nu autoritatief voor kernvelden; substitutie is overbodig en de oorzaak van de race-verwarring. Autosave POSTt weer het volledige profiel; server behoudt kernvelden uit bestaande stand. Serialized-check blijft werken (vergelijking tegen lastSyncedRef zoals vóór v2).
5. **GEGEVENIS_VELDEN behouden** (module-scope, page.tsx:122) voor merge-protectie, conflict-detectie én draft-detectie.
6. **Draft-POSTs**: bij profielwijzigingen in gedeelde modus (edit-rol, gate open) een gedebouncede (300-500ms) `presenceOnly`-POST met `draft: { veld: waarde }` voor de `GEGEVENIS_VELDEN` uit huidig profiel. Hergebruik het bestaande presence-mechanisme (`registreerAanwezigheid`, page.tsx:~783) i.p.v. nieuw endpoint. Bij bevestiging stap of conflict-resolutie mag draft blijven staan (hij is per definitie concept) — server-purge ruimt op.
7. Merge-protectie + conflict-detectie (v1) ongewijzigd: bevestigde partnerkeuze overschrijft mijn onbevestigde draft nooit stil → conflict-popup.

### UI — `app/reisplanner/components/chatwizard.tsx`

8. **Generieke live-conceptstrip**: bovenaan de wizardinhoud (alle stappen), één regel per andere deelnemer met draft: "X kiest nu: Gezelschap = Gezin · Sfeer = Kust (concept)". Bron: `_participants` uit gedeeld plan (via bestaande profiel-/presence-state; zo nodig `_participants` meesturen in `gedeeldePayload`-extractie in page.tsx en als prop doorgeven).
   - Drafts worden **nooit** als eigen `profiel`-waarde gezet en veranderen geen knop-markering → verspringen onmogelijk.
   - Eigen naam deelnemer NIET tonen (filter op eigen naam/clientId zoals presence dat al doet).
   - Lege drafts → strip volledig verbergen.

## Validatie
1. **Race**: A bevestigt 'Gezin' op gezelschap. B doet daarna een autosave-trigger (bijv. dagplanning-edit na generatie) zonder gezelschap aan te raken → serverstand blijft 'Gezin'; A én B zien 'Gezin' stabiel.
2. **Draft-live**: B klikt 'Gezin' (geen bevestiging) → A ziet binnen ~2s de conceptstrip "B: Gezelschap = Gezin (concept)"; A's eigen knopmarkering onveranderd; niets verspringt.
3. **Conflict**: A bevestigt 'Stel'. B bevestigt daarna 'Gezin' → mismatch-popup in B; kiezen → beide tabs gelijk.
4. **Eenzijdig**: A bevestigt 'Stel', B heeft niets gekozen → B neemt via merge over, geen popup.
5. **View-rol**: geen draft-POSTs, geen planwijzigingen mogelijk (403 blijft).
6. `npx tsc --noEmit` schoon; lint op gewijzigde bestanden geen nieuwe fouten.

## Risico's / aandachtspunten
- Presence-POST-frequentie: debounce strikt aanhouden; payload klein (≤12 velden).
- Draft is zichtbaar voor iedereen met de deelcode — inherent aan samen plannen, geen nieuwe exposure.
- Server-sanitatie van draft is verplicht (clientdata nooit ongefilterd opslaan).
- `180kB`-broadcastlimiet ongemoeid (drafts zijn bytes-klein).
- Verwijderen baseline-substitutie: let op serialized-check in autosave — na verwijdering is payload weer volledige profielstand; bevestigde kernvelden die lokaal afwijken (mijn draft) veroorzaken dan wel een POST, maar server negeert ze → broadcast no-op voor kernvelden → geen flip. Accepteer 1 extra POST per klik (debounced).
