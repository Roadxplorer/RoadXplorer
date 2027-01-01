# Fly & Drive: neutraal voertuig, eenvoudiger reisritme en snellere generatie

## Doel

1. Fly & Drive niet meer automatisch als **huur** presenteren: de keuze is simpelweg Camper, Auto of Caravan (eigen of gehuurd).
2. Voor Fly & Drive de niet-relevante reistempo-opties (Snel op bestemming / Leuke tussenstops / De reis is de vakantie) verwijderen en de **max. rij-uren per dag** verplaatsen naar **Sfeer & overnachtingen → Reisritme**.
3. Het **live reisverslag** blijft staan tot alles geladen is (keuze gebruiker), maar Fly & Drive-generation wordt aanzienlijk versneld door overnachtingen en voorzieningen sneller en zoveel mogelijk parallel te laden.

## Besluiten

- **Live-flow:** live reisverslag blijft volledig zichtbaar tot highlights, overnachtingen en voorzieningen klaar zijn. Geen overstap naar dashboard met alleen een achtergrondbalk.
- **Fly & Drive-overnachtingen:** AI-keuze (`kiesOvernachtingenUitKandidaten`) wordt voor Fly & Drive overgeslagen; direct de dichtstbijzijnde geverifieerde D1/OSM-overnachting gebruiken. Alternatieve opties blijven beschikbaar.
- **Interne voertuig-ID's:** bestaande waarden `huur_camper`, `huur_auto`, `huur_caravan` blijven vooralsnog intern bestaan voor compatibiliteit met opgeslagen reizen en routeprofielen; alle zichtbare labels, ReX-teksten, prompts en waarschuwingen worden neutraal (zonder verplichte huur-aanname).
- **Rijvakantie blijft ongewijzigd:** reistempo-stap, doorreis-uren, tolwegen en bestaande keuzes blijven daar bestaan.

## Aanpak / taken

### 1. Fly & Drive: neutraal voertuig (geen verplichte huur)

1. `chatwizard/steps/VoertuigKeuzeStap.tsx`:
   - Fly & Drive-opties titels: `Camper`, `Auto`, `Caravan`.
   - Subteksten neutraal: bijv. "Camper ter plekke (eigen of gehuurd)", "Auto ter plekke (eigen of gehuurd)", "Caravan ter plekke (eigen of gehuurd)".
   - Geen "Huur ..." of "Huur op de bestemming" teksten.
2. `chatwizard/ChatWizard.tsx` (`handleKiesVoertuig`, e.d.):
   - Hernoem/behandel `isFlyDriveHuur` als neutrale Fly & Drive-keuze; ReX-reacties: "Jullie kiezen een camper/auto/caravan ter plekke bij ${bestemming}..." zonder "huren".
   - `huurVoertuigTerPlekke` blijft eventueel als intern veld bestaan, maar krijgt neutrale waarde; geen verplichte huurvoorwaarden in de tekst.
   - Zorg dat `voertuigType` blijft werken voor routeprofielen: camper/caravan gebruiken HGV waar nodig, auto krijgt autoprofiel (bestaande `isAutoProfiel` blijft `huur_auto` herkennen).
3. `chatwizard/review.ts`, `ReviewModal` en prompts (`app/api/rex/route.ts`):
   - Fly & Drive-intro: "Fly & Drive: kies vervoer ter plekke (camper, auto of caravan; eigen of gehuurd), start de rondreis bij ${vertrek} en eindig bij ${aankomst}".
   - Voertuiglabels in prompt voor Fly & Drive neutraal (`Camper`, `Auto`, `Caravan`) i.p.v. "Huurcamper (via RoadXplorer)".
   - Waarschuwing voor Fly & Drive aanpassen: "check rijbewijs, bagage en voertuigvoorwaarden/verzekering (en borg als je huurt)" i.p.v. "huurvoorwaarden/borg van het huurvoertuig".
   - `DossierKolom`, `journey-preview.ts`, `page.tsx` labelweergave controleren op "Huur"/"huur"-teksten bij Fly & Drive.

### 2. Fly & Drive: reistempo-opties verplaatsen naar Reisritme

1. `chatwizard/ChatWizard.tsx`:
   - Voor `reisStijl === 'fly_drive'` wordt de stap `reistempo` overgeslagen: na `voertuig_keuze` direct door naar `tempo_budget` (zowel in `volgendeStapNaBevestiging`/flow als bij wijzigen vanuit review; stap-voortgang/validatie hierop aanpassen).
   - `handleBevestigTempoBudget`: voor Fly & Drive `maxRijUrenOpBestemming` valideren (> 0) en opslaan; voor rijvakantie blijft bestaande validatie (inclusief `reistempo`, `maxRijUrenHeenreis`, tolwegen) gelden.
   - Bij kiezen van `reisStijl === 'fly_drive'` of voertuigkeuze: stale velden `reistempo`, `reistempoToepassing`, `tolwegenVoorkeur`, `maxRijUrenHeenreis` leegmaken, zodat ze niet per ongeluk in prompt/review terechtkomen. Bij terugschakelen naar rijvakantie opnieuw invullen via de normale stap.
   - `reistempoBevestigdRef`/wachtstatus niet gebruiken voor Fly & Drive; `tempoBevestigdRef` moet de Fly & Drive-validatie afdekken.
2. `chatwizard/steps/TempoBudgetStap.tsx`:
   - Onder het blok **Reisritme** (na de drie ritme-opties) voor `reisStijl === 'fly_drive'` een `AantalStapper` tonen: "Max rij-uren per dag op bestemming" (`min=1`, `max=8`, `step=0.5`, suffix `uur/dag`, verplicht positief) gekoppeld aan `profiel.maxRijUrenOpBestemming`.
3. `chatwizard/steps/ReistempoStap.tsx`:
   - Fly & Drive-blok met max rij-uren verwijderen; deze stap wordt voor Fly & Drive niet meer getoond. Rijvakantie behoudt de bestaande tempo-opties en velden.
4. `chatwizard/review.ts`:
   - Bij Fly & Drive `reviewReistempo` niet tonen (of leeg/`—`), en `reviewSfeerOvernachting`/`reviewTempoBudget` uitbreiden met `op bestemming max X u/dag` onder Reisritme.
   - Zorg dat de reviewkaarten voor Fly & Drive geen lege "Reistempo"-kaart tonen; controleer `ReviewModal` op conditionele weergave.
5. `reisdashboard.tsx` (reis aanpassen-modal):
   - Voor Fly & Drive de sectie "Reistempo & tolwegen" verbergen; het veld `maxRijUrenOpBestemming` verplaatsen naar de sectie "Sfeer & reisritme" onder Reisritme.
   - Bij opslaan voor Fly & Drive `reistempo`, `reistempoToepassing`, `tolwegenVoorkeur`, `maxRijUrenHeenreis` leegmaken; bestaande opslag/validatie blijft werken.
6. `app/api/rex/route.ts` + `lib/gemini.ts` (voor zover aanwezig):
   - Voor Fly & Drive geen reistempo-label/regels in de prompt en geen `pasTempoRegelsToeOpDagen` toepassen; `maxRijUrenOpBestemming` blijft als lokale daglimiet in de prompt staan.
   - `aiProfiel`/sanitizer: Fly & Drive negeert eventuele oude `reistempo`-waarden; zorg dat `maxRijUrenOpBestemming` altijd wordt meegestuurd.
   - Voor rijvakantie alle bestaande reistempo-instructies behouden.

### 3. Fly & Drive-generatie versnellen (live verslag blijft)

1. **Overnachtingen:**
   - In `app/api/lodging/voorstellen/route.ts`: als `profiel.reisStijl === 'fly_drive'` (of voertuigType Fly & Drive), `kiesOvernachtingenUitKandidaten` overslaan en direct de eerste/dichtstbijzijnde geverifieerde kandidaat per dag als primaire optie nemen (`item.kandidaten.slice(0, 2)` met bestaande redenen). Geen extra Gemini-call per batch.
   - `app/reisplanner/lodging-client.ts`: time-out van `vraagVoorstellen` verlagen (bijv. 35 s) en voor Fly & Drive geen volledige dubbele retry na time-out (maximaal 1 poging, of alleen korte netwerkretry).
   - `vulOntbrekendeOvernachtingenAan`: voor Fly & Drive niet de bestaande 3 herhaalpogingen per ontbrekende dag doen; sla deze reparatieronde voor Fly & Drive over of beperk tot één snelle poging. Ontbrekende overnachtingen blijven zichtbaar via bestaande melding/fallback en kunnen later worden aangevuld.
   - `verrijkOvernachtingenMetEchteData`: optie `onVoortgang` vanuit de pagina koppelen aan `onProgress` ("Overnachtingen laden (x/y)…").
2. **Paralleliseren in `app/reisplanner/page.tsx`:**
   - Start na de AI-dagplanning de drie resterende taken parallel waar mogelijk: highlights afwachten, `verrijkOvernachtingenMetEchteData` en `haalVoorzieningenVoorGeneratie`.
   - Voor de voorzieningen-prefetch gebruik de basisdagen (met AI-eindpuntcoördinaten/highlights) zodat deze niet hoeft te wachten op de lodging-verrijking; na afloop gezamenlijk samenvoegen.
   - Wacht met de overstap naar het dashboard tot alle drie de taken klaar zijn (zoals besloten), maar de totale wachttijd wordt max. van de taken i.p.v. de som.
   - Houd de live voortgang concreet: AI-delen ("Deel 1/2"), highlights, overnachtingen (x/y), voorzieningen (poging x/y).
3. **Voorzieningen-prefetch begrenzen:**
   - `haalVoorzieningenVoorGeneratie` voor Fly & Drive maximaal 2 snelle pogingen geven (i.p.v. 4) met korte backoff; de server doet al retry per Overpass-groep.
   - Als het resultaat na de pogingen niet `volledig` is: geen eindeloze wachttijd; toon een duidelijke melding "Enkele voorzieningen worden later aangevuld" en laat de kaart/auto-refresh dit later afmaken. Live-verslag stopt pas na deze begrensde pogingen.
4. **Diagnostiek:**
   - Voeg tijdelijke/gestructureerde timinglogs toe per fase (AI-delen, highlights, lodging, voorzieningen) in de browserconsole of serverlogs om te verifiëren waar de resterende wachttijd zit; geen gevoelige data loggen.
   - Controleer of de Fly & Drive AI-chunking (`chunkGrootte`) niet onnodig veel sequentiële calls doet; alleen aanpassen als metingen aantonen dat dit de bottleneck is.

## Betrokken bestanden

- `app/reisplanner/components/chatwizard/steps/VoertuigKeuzeStap.tsx`
- `app/reisplanner/components/chatwizard/steps/TempoBudgetStap.tsx`
- `app/reisplanner/components/chatwizard/steps/ReistempoStap.tsx`
- `app/reisplanner/components/chatwizard/ChatWizard.tsx`
- `app/reisplanner/components/chatwizard/review.ts`
- `app/reisplanner/components/chatwizard/types.ts` (indien flow/typen aangepast moeten worden)
- `app/reisplanner/components/reisdashboard.tsx`
- `app/reisplanner/page.tsx`
- `app/reisplanner/lodging-client.ts`
- `app/api/lodging/voorstellen/route.ts`
- `app/api/rex/route.ts`
- `app/reisplanner/components/chatwizard/journey-preview.ts` / `DossierKolom.tsx` (labelcontrole)
- `lib/gemini.ts` alleen als prompt-/keuzehulp daar wordt aangepast

## Validatie

1. `npx tsc --noEmit` en gerichte ESLint-controles op gewijzigde bestanden.
2. Fly & Drive-wizard:
   - Voertuigkeuze toont Camper/Auto/Caravan zonder "huur"-verplichting; ReX-reactie en review zijn neutraal.
   - Na voertuigkeuze geen reistempo-stap; direct naar Sfeer & overnachtingen; max rij-uren staat onder Reisritme en is verplicht.
   - Review toont geen lege reistempo-kaart en geen tolwegen/doorreisuren; wel max rij-uren op bestemming.
   - Dashboard "Reis aanpassen" verbergt reistempo/tol bij Fly & Drive en toont max rij-uren onder Sfeer & reisritme; opslaan wist stale reistempo-velden.
3. Rijvakantie-regressie: reistempo-stap, tempo-opties, doorreisuren, tolwegen en prompts werken ongewijzigd.
4. AI-prompt: Fly & Drive bevat geen verplichte huurtekst en geen reistempo-regels; `maxRijUrenOpBestemming` wordt gerespecteerd; `pasTempoRegelsToeOpDagen` wordt voor Fly & Drive overgeslagen.
5. Generatie:
   - Meet met een Fly & Drive-reis de tijd per fase; overnachtingen en voorzieningen lopen parallel en de live-fase is merkbaar korter dan voorheen.
   - `/api/lodging/voorstellen` doet bij Fly & Drive geen Gemini-selectiecall; directe dichtstbijzijnde geverifieerde optie verschijnt.
   - Live-verslag blijft zichtbaar tot de begrensde fases klaar zijn; voortgangsteksten tonen aantallen/pogingen.
   - Bij een gedeeltelijk voorzieningenresultaat stopt het live-verslag na de begrensde pogingen en toont het dashboard een duidelijke aanvulmelding; geen valse "compleet"-indruk.
   - Bestaande opgeslagen Fly & Drive-reizen met oude `reistempo`-waarden blijven laden en worden bij bewerken genormaliseerd.
