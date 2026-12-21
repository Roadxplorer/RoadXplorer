# Chatwizard-selectie, kaartlabels en rij-uren

## Doel

Vier UI-aanpassingen in de reisplanner:

1. Regio-/populariteitsknoppen in de bestemmingsstap dezelfde premium selectie-uitstraling geven als de reisstijlknoppen.
2. De glazige start-/bestemmingskaartjes in de live kaart rechts naast de marker plaatsen zodat ze de route niet visueel doorkruisen.
3. De drie voertuigknoppen zonder ondertitel (Eigen camper, Eigen caravan, Eigen auto) compacter maken.
4. De max rij-uren verplicht houden, maar zonder rode foutstijl; bij ontbreken een toast tonen via de bestaande validatie.

## Bestanden

- `app/reisplanner/components/chatwizard.tsx`
- `app/reisplanner/components/live-kaart.tsx`

Geen wijzigingen nodig aan API's, data of reisdashboard.

## Taken

### 1. Herbruikbare premium selectie-styling in `chatwizard.tsx`

- Voeg rond `AantalStapper` of net boven de component herbruikbare stijlhelpers toe voor de selectiekaarten, zodat reisstijl, regio's en voertuigkeuze dezelfde look delen:
  - kaart actief: `border-[#D6A637] bg-[#0B2735] text-white shadow-[0_10px_24px_-14px_rgba(11,39,53,0.7)]`
  - kaart inactief: `border-gray-200 bg-white text-[#0B2735] hover:border-[#0B7A7B]/50 hover:bg-[#F8FAFB]`
  - icoonmedaillon actief: gouden gradient (`from-[#F1C96B] to-[#B8862B]`) met donkere icoonkleur; inactief: teal gradient (`from-[#0B7A7B] to-[#0B4455]`) met wit icoon.
- Laat reisstijlknoppen (rond regel 2727-2777) deze helpers gebruiken zonder hun gedrag/teksten/verplichting te veranderen.
- Houd de styling eventueel compact configureerbaar (`compact`-variant) voor regio- en voertuigknoppen.

### 2. Regio-/bestemmingstabbladen in `chatwizard.tsx`

- Verdeel de tabconfiguratie rond regel 2867-2886 uit met een Lucide-icoon per tab, bijvoorbeeld:
  - Populaire Keuzes: `Sparkles` (of `Star`)
  - Europa: `Globe`
  - Noord-Amerika: `Map`
  - Zuid-Amerika: `Map`
  - Oceanië: `Waves`
  - Afrika: `Sun`
- Vervang de huidige pill-tabs door een compacte grid (`grid-cols-2 sm:grid-cols-3 gap-2`) van dezelfde premium selectiekaarten: linker icoonmedaillon (ca. `h-7 w-7 rounded-lg`), label ca. `text-[11px] font-extrabold leading-tight`, actieve kaart met gouden rand/donkere achtergrond en eventueel klein `Check`-icoon rechts.
- Behoud exact de bestaande kliklogica: `setActiveTab(tab.id)` en `setShowAllCountries(false)`; actieve status blijft `activeTab === tab.id`.
- Controleer dat de langere labels zoals "Populaire Keuzes" en "Noord-Amerika" netjes passen of mogen wrappen zonder de kaarthoogte te breken.

### 3. Kaartlabels rechts naast de markers in `live-kaart.tsx`

- Wijzig voor zowel vertrek-Tooltip (rond regel 420) als bestemmings-Tooltip (rond regel 440):
  - `direction="top"` en `offset={[0, -20]}` vervangen door `direction="right"` met een horizontale offset ca. `[26, 0]` (markerstraal + kleine marge; bestemming ca. `[27, 0]`).
  - Bestaande `className="rex-map-chip-root"` en `.rex-map-chip*`-styling behouden; de pijl is al verborgen via `::before`.
- Zorg dat de kaart-fit ruimte rechts reserveert zodat de kaartjes niet buiten de kaart vallen: pas `FitRoute` aan met een grotere rechterpadding (bijv. begrensd/adaptief op basis van kaartbreedte, ca. 140-170px rechts; links blijft ca. 56px). Houd rekening met smalle mobiele kaarten.
- Controleer dat de labels rechts van de marker staan en de route/het camper-spoor niet bedekken; puntmarkers voor tussenstops en highlights blijven ongewijzigd.

### 4. Compactere voertuigknoppen in `chatwizard.tsx`

- In het voertuigkeuzeblok rond regel 3369-3378 heeft elk van de drie `eigen_*`-opties geen ondertitel, maar wordt nog steeds een lege `<p>` met marge gerenderd.
- Render de ondertitel alleen als `sub` bestaat.
- Maak opties zonder ondertitel compacter: bijv. `px-3 py-2.5` in plaats van `p-4`, titel `text-[13px]`, en eventueel het `Selectie`-label kleiner/strakker. Opties met ondertitel (huur/fly-drive) kunnen hun huidige maat houden of licht meeschalen.
- Behoud `handleKiesVoertuig(v.id, titel)` en de geselecteerde styling.

### 5. Rij-uren: verplicht zonder rode foutstijl, met toast

- In `AantalStapper` (rond regel 114-165):
  - Verwijder de rode foutstijl bij `verplichtPositief && !geldig`: buitenste kaart altijd neutraal (`bg-[#F4F6F7] border-gray-200`), getal altijd `text-[#0B2735]`, en verwijder de rode melding `"Verplicht veld: kies een waarde groter dan 0."`.
  - Behoud de functionele validatie (`geldig`, `verplichtPositief`, stepgedrag en `dec`/`inc`) zodat 0 niet als geldige waarde wordt behandeld en de plus-knop netjes vanaf `min` start.
- In de bevestigknop van tempo & voorkeuren (rond regel 3318-3325) de voorwaarde `reisStijl !== 'fly_drive' && (!(Number(profiel.maxRijUrenHeenreis) > 0) || !(Number(profiel.maxRijUrenOpBestemming) > 0))` uit `disabled` verwijderen, zodat de gebruiker kan klikken en de bestaande toast in `handleBevestigTempoBudget` (rond regel 1767-1771) wordt getoond.
- De toasttekst laten zoals hij is of eventueel specifieker maken; de validatie blijft dus verplicht, maar zonder rode veldmarkering.

## Validatie

- `npx tsc --noEmit`
- `npm run build`
- Handmatige/visuele controle in de chatwizard:
  - Bestemmingsstap: regio-tabs hebben dezelfde premium kaartstijl en wisselen correct van tab.
  - Live animatie: start- en bestemmingskaartjes staan rechts van de markers, niet boven de route en niet afgekapt aan de rand.
  - Voertuigstap: Eigen camper, Eigen caravan en Eigen auto zijn duidelijk compacter; geselecteerde staat blijft werken.
  - Tempo & voorkeuren: beide rij-uren op 0 tonen geen rood; klik op "Bevestig tempo & voorkeuren" geeft een toast en gaat niet verder.
