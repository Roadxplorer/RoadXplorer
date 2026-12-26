# Plan: Reistempo als aparte wizardstap + sfeer & overnachtingen

## Besluit

De chatwizard krijgt een extra stap **Reistempo** vóór de bestaande stap **Sfeer & overnachtingen** (`tempo_budget`). De totale wizard wordt daarmee 8 stappen:

1. Gezelschap
2. Reisstijl & bestemming
3. Datums
4. Voertuigkeuze
5. Voertuigdetails
6. **Reistempo**
7. **Sfeer & overnachtingen** (bestaande `tempo_budget`-stap, inhoudelijk opgesplitst)
8. Klaar om te starten (`genereren_klaar`)

Interne step-key voor de nieuwe stap: `reistempo`. De bestaande key `tempo_budget` blijft bestaan voor sfeer, reisritme, interesses en overnachtingen.

## 1. Datamodel en opties

In `app/reisplanner/components/chatwizard/types.ts`:

```ts
export type ReisTempo = 'snel_op_bestemming' | 'leuke_tussenstops' | 'reis_is_de_vakantie';
export type ReisTempoToepassing = 'beide' | 'heen' | 'terug';
```

Voeg `'reistempo'` toe aan `WizardStep`.

In `constants.ts`:

```ts
export const REISTEMPO_OPTIES = [
  {
    id: 'snel_op_bestemming',
    titel: 'Snel op bestemming',
    beschrijving: 'Alleen efficiënte overnachtingen, niet omrijden.',
    icoon: ...
  },
  {
    id: 'leuke_tussenstops',
    titel: 'Leuke tussenstops',
    beschrijving: 'Max. 30–60 minuten omrijden voor een leuk stadje, uitzichtpunt of bezienswaardigheid onderweg.',
    icoon: ...
  },
  {
    id: 'reis_is_de_vakantie',
    titel: 'De reis is de vakantie',
    beschrijving: 'Doorreisdagen zijn korter met bewust mooie binnendoorroutes en stops.',
    icoon: ...
  },
];
```

- `reistempo` opslaan in `profiel`.
- `reistempoToepassing` standaard `'beide'`; alleen tonen en valideren bij `reis_is_de_vakantie`. Opties: **Heen- en terugreis** (`beide`), **Alleen heenreis** (`heen`), **Alleen terugreis** (`terug`).
- `STAPPEN_LIJST` uitbreiden naar 8 stappen: `reistempo` nr. 6 label `Reistempo`, `tempo_budget` nr. 7 label `Sfeer & overnachtingen`, `genereren_klaar` nr. 8.
- `STAP_CONTEXT`:
  - `reistempo`: `{ vraag: 'Hoe willen jullie de reis maken?' }`
  - `tempo_budget`: `{ vraag: 'Kies jullie sfeer, interesses en overnachtingen' }`
- `SFEER_OPTIES`: behoud bestaande IDs voor compatibiliteit met opgeslagen profielen, maar pas de labels aan naar **Natuur & rust**, **Steden & cultuur**, **Kust & stranden**, **Avontuur & hikes**.
- Reisritme in de sfeerstap: drie opties **Rustig**, **Evenwichtig tempo**, **Actief** (waarden zo kiezen dat bestaande prompt-matching op `rustig` blijft werken).

## 2. Nieuwe stap `ReistempoStap`

Nieuw bestand `app/reisplanner/components/chatwizard/steps/ReistempoStap.tsx`:

- Kop: **Reistempo** (dynamische stapindicator uit `STAPPEN_LIJST`, niet hardcoded).
- Drie selecteerbare kaarten met exact de titels/beschrijvingen hierboven.
- Alleen bij `reis_is_de_vakantie`: subvraag **Waarop moeten we dit toepassen?** met `Heen- en terugreis` (default), `Alleen heenreis`, `Alleen terugreis`.
- Bij `reisStijl !== 'fly_drive'`:
  - `AantalStapper` voor **Wat is je maximale rijtijd op de heen-/terugreis (doorreis)** (vervangt de oude tekst “Max rij-uren per dag naar de bestemming (heenreis)”), `min=4`, `max=16`.
  - `AantalStapper` voor **Max rij-uren per dag eenmaal op bestemming**, `min=1`, `max=8`, step 0.5.
  - **Tolwegen / vignetten**: geen interactieve dropdown meer; toon een placeholder-veld/tekstblok in de huisstijl, bijvoorbeeld:
    > “Tolwegen & vignetten — hier komen binnenkort de opties voor tolwegen en vignetten.”
    Houd `profiel.tolwegenVoorkeur` bestaand of zet een veilige default voor de AI-prompt; gebruiker hoeft niets in te vullen.
- Bij `fly_drive`: verberg de doorreis-rijtijd en tol-placeholder; de gekozen reistempo-optie en toepassing (indien relevant) blijven wel werken voor de rondreis op locatie.
- Bevestigknop roept `handleBevestigReistempo` aan.

## 3. Bestaande stap ombouwen naar `SfeerOvernachtingStap`

`TempoBudgetStap.tsx` aanpassen (of hernoemen naar `SfeerOvernachtingStap.tsx` met import-update):

- Verwijder uit deze stap:
  - de `AantalStapper`-velden voor heenreis/lokale rijtijden;
  - het tolwegen/vignetten-select.
- Behoud/vernieuw de inhoud in deze volgorde:
  1. **Sfeer voorkeur** — de vier sfeerkaarten (Natuur & rust, Steden & cultuur, Kust & stranden, Avontuur & hikes).
  2. **Reisritme** — keuze Rustig / Evenwichtig tempo / Actief.
  3. **Interesses en bezienswaardigheden** — bestaande interesse-chips + “Wat mag absoluut niet ontbreken?” (`specifiekeWensen`).
  4. **Hoe willen jullie overnachten** — bestaande `OvernachtingsVoorkeuren` (campingstrategie, afwisselende dagen, campingcomfort/dagbudget, hotels/B&B/vakantiehuizen + comfortniveau).
- Kop: **Sfeer voorkeur & overnachtingen** met dynamische stapindicator **stap 7 van 8**.
- `handleBevestigTempoBudget` valideert alleen nog sfeer, reisritme, campingstrategie, budget/comfort en accommodaties; de validatie van `maxRijUrenHeenreis`/`maxRijUrenOpBestemming` verhuist naar `handleBevestigReistempo`.
- `TempoBudgetStap`/`SfeerOvernachtingStap` krijgt alleen de props die het nog nodig heeft.

## 4. ChatWizard-flow en navigatie

In `app/reisplanner/components/chatwizard/ChatWizard.tsx`:

- Importeer `ReistempoStap`; render deze bij `stap === 'reistempo'`.
- Nieuwe handler `handleBevestigReistempo`:
  - valideer `profiel.reistempo`;
  - bij `reis_is_de_vakantie` valideer/standaardiseer `reistempoToepassing` (`beide` default);
  - bij niet-`fly_drive` valideer beide rij-uren > 0;
  - sla bevestiging op met `onBevestigStap('reistempo', bevestigdProfiel)`;
  - chatantwoord: samenvatting reistempo (+ toepassing en rijtijden);
  - ga naar `tempo_budget` (of direct terug naar review als men vanuit review kwam).
- `handleBevestigTempoBudget`:
  - verwijder rijtijden-validatie;
  - bevestig onder step-key `tempo_budget`;
  - chatantwoord zonder oude “Heenreis max …”-tekst, met sfeer/overnachting/interesses;
  - ga naar `genereren_klaar`.
- Stapovergangen:
  - `vorigeStapVoor('reistempo')` → voertuigstap (`voertuig_details` als camper/caravan, anders `voertuig_keuze`);
  - `vorigeStapVoor('tempo_budget')` → `reistempo`;
  - `vorigeStapVoor('genereren_klaar')` → `tempo_budget`;
  - `handleKiesVoertuig`/`handleBevestigVoertuigDetails`: volgende stap wordt `reistempo` in plaats van `tempo_budget`;
  - alle “Kies nu jullie sfeer, reistempo en dagbudget”-teksten splitsen:
    - na voertuig: “Kies nu jullie reistempo:”;
    - na reistempo: “Kies nu jullie sfeer, interesses en overnachtingen:”.
  - `handleJourneyEdit`: `pace` → `reistempo`, `preferences`/`routeStyle` → `tempo_budget` (of bestaande `JourneyEditSection`-mapping aanpassen).
- Bevestig-/wachtstate: huidige `tempoBevestigdRef`/`tempoWachtOpRex` is alleen voor `tempo_budget`; voeg aparte state/ref toe voor `reistempo` (of generaliseer per stap) zodat dubbel bevestigen en de wacht-op-ReX-animatie per stap kloppen. Reset bij stapwissel.
- `vraagTekstVoorStap`: nieuwe tekst voor `reistempo`; `tempo_budget`-tekst aanpassen aan sfeer/interesses/overnachtingen.
- Stap-labels/voortgang in `StapShell` gaan automatisch mee met de uitgebreide `STAPPEN_LIJST`.
- Stappen-key `reistempo` toevoegen aan de lijst geldige stappen voor gedeelde synchronisatie/presence in `app/reisplanner/page.tsx` en aan de stap-labels aldaar.

## 5. Page, review en dossier

In `app/reisplanner/page.tsx`:

- `ReisProfiel` uitbreiden met `reistempo?: ReisTempo` en `reistempoToepassing?: ReisTempoToepassing`.
- `DEFAULT_PROFIEL`: `reistempo: ''`, `reistempoToepassing: 'beide'`.
- `eersteOnvolledigeStap`:
  - controleer na voertuigstap op geldige `reistempo` + (bij `reis_is_de_vakantie`) geldige toepassing + geldige rij-uren;
  - daarna pas de bestaande `tempo_budget`-validaties (sfeer, reisritme, overnachtingen, budgets).
- `geldigeStappen` (shared presence) en `stapLabels`/voortgangsteksten uitbreiden met `reistempo`; label `tempo_budget` wijzigen naar **Sfeer & overnachtingen**.
- Backwards compatibility: bestaande profielen zonder `reistempo` mogen niet crashen; bij openen van een reeds gegenereerde reis verandert niets. Voor een oude gedeelde reis midden in de wizard mag `reistempo` desgewenst vooraf gevuld worden met een veilige default (`leuke_tussenstops`) of wordt de stap alleen voor nieuwe reizen verplicht.

In `app/reisplanner/components/chatwizard/review.ts` en `ReviewModal.tsx`:

- Splits de samenvatting in:
  - `reviewReistempo`: gekozen reistempo + toepassing (bij `reis_is_de_vakantie`) + max doorreis-/lokale rijtijd;
  - `reviewSfeerOvernachting`: reisritme, sfeer, interesses en overnachtingen/budget.
- Review-items:
  - **Reistempo & rijtijden** → wijzig-knop target `reistempo`;
  - **Sfeer & overnachtingen** → wijzig-knop target `tempo_budget`.
- ReviewModal-props bijwerken; `reply`/samenvattingen in DossierKolom/LiveReisOverzicht consistent maken.

In `app/reisplanner/components/chatwizard/DossierKolom.tsx`:

- Toon in het dossier de gekozen reistempo (en toepassing/rijtijden) in het tempo-blok.
- Splits de “Wijzig”-knoppen: reistempo/rijtijden → `reistempo`, sfeer/overnachtingen → `tempo_budget`.
- Zorg dat de `journeyData`-samenvatting/Dossier edit-secties de nieuwe stap kunnen openen.

## 6. AI-prompt en planning

In `app/api/rex/route.ts`:

- Neem `reistempo` en `reistempoToepassing` op in `sanitizedProfiel` en in de profielregels van `genereer_plan` (zowel losse als chunked aanvragen).
- Voeg een expliciete **Reistempo-regel** toe aan de prompt:
  - **Snel op bestemming:** bereken heen-/terugreisdagen op pure doorreis-rijtijd; geen omwegen of extra highlights op doorreisdagen; kies de overnachting zo efficiënt mogelijk dicht bij de snelweg rond het dag-eindpunt; highlights alleen op bestemmingsdagen volgens sfeer/interesses.
  - **Leuke tussenstops:** reserveer op doorreisdagen 1 à 2 uur van de pure rijtijd voor precies 1 hoogwaardige stop of mooi stadje binnen een kleine straal/omrijden van maximaal 30–60 minuten van de route; respecteer de maximale doorreis-rijtijd.
  - **De reis is de vakantie:** behandel de geselecteerde heen-/terugreis (volgens `reistempoToepassing`: `beide`, `heen` of `terug`) als gewone vakantiedagen: kortere etappes, bewust mooie/binnendoorroutes en hoogwaardige highlights/stops. Binnen dezelfde totale reisduur mogen meer dagen aan de heen-/terugreis worden besteed; het aantal nachten op de eindbestemming mag daarvoor afnemen. Houd start-/einddatum en totaal aantal dagen gelijk.
- Zorg dat de bestaande `reisritme`-regel (Rustig/Evenwichtig/Actief) een aparte betekenis houdt en niet met `reistempo` wordt verward.
- `tolwegenVoorkeur`: placeholder-opties niet vereisen; gebruik bestaande/standaardwaarde als de gebruiker niets kiest.
- `review`/chatreacties in `ChatWizard` gebruiken de nieuwe reistempo-samenvatting; `handleBevestigReistempo` stuurt de velden mee in het profiel naar de server en D1.

## 7. Validatie

- `npx tsc --noEmit`, `npm run build`, `npx opennextjs-cloudflare build` en daarna deploy.
- Playwright/functioneel:
  1. Nieuwe reis → stapvolgorde toont **Reistempo** vóór **Sfeer & overnachtingen**; voortgang toont stap 6/8 en 7/8.
  2. Zonder reistempo of (bij niet-flydrive) zonder geldige rijtijden kan niet verder; bij `reis_is_de_vakantie` is de toepassing vraag zichtbaar en verplicht/default `beide`.
  3. Keuze `Snel op bestemming`, `Leuke tussenstops` en `De reis is de vakantie` wordt opgeslagen in profiel/D1 en meegestuurd naar de AI-prompt; controleer dat de prompt/planning de bijbehorende regels volgt.
  4. Sfeer & overnachtingen bevat sfeer, reisritme (3 opties), interesses, must-sees en overnachtingen/budget; oude tempo/rijtijdvelden staan hier niet meer.
  5. Tolwegen/vignetten toont alleen de placeholder-tekst en blokkeert niet.
  6. Review-modal toont gescheiden items en “Wijzig” opent respectievelijk `reistempo` en `tempo_budget`; daarna keren beide correct terug naar review.
  7. Shared planning: stap `reistempo` synchroniseert/broadcast correct; oude gedeelde reizen blijven werken.
  8. Bestaande opgeslagen/voorbeeldreizen openen zonder regressie; `fly_drive` verbergt de doorreis-rijtijd netjes.
