# Campingmodal terug naar vorige versie (zonder hoteloverzicht)

## Doel

Bij klikken op **Campings** het vorige overzicht/de selectiemodal terugbrengen, maar zonder het aparte blok **“Hotels, B&B & vakantiehuizen”**. Per dag moet de gebruiker nog steeds kunnen wisselen tussen een camping en een hotel/accommodatie.

## Context

- De vorige modal staat in commit `b896e8e` in `app/reisplanner/components/reisdashboard.tsx` onder `{showCampingsModal && (`.
- De huidige modal (commit `71041ec`) toont alleen een read-only lijst met gekozen overnachtingen per dag. Die moet worden vervangen door de vorige modal.
- De vorige modal bevatte:
  - dagkeuze (`activeDayIdx`),
  - het blok `hotelAccommodaties` (hotels/B&B/vakantiehuizen uit de hele reis),
  - het huidig gekozen kampingsblok met **Verwijder**,
  - **Geverifieerde overnachtingen voor [dag]** (`dag.overnachtingOpties`) met **Kies deze** en boek/zoek-link,
  - **ReX campings dicht bij [eindpunt]** met **Vraag ReX om meer info** en **Koppel aan [dag]**,
  - **Zelf een camping toevoegen**.
- De dagkeuze gebruikt `setActiveDayIdx`; wijzigen gebruikt `updateDag(activeDayIdx, ...)`.

## Besluiten

- Herstel de vorige modal volledig, behalve het blok `hotelAccommodaties` (de volledige lijst met hotels/B&B/vakantiehuizen over alle dagen) — dat blok wordt verwijderd.
- De per-dag lijst `overnachtingOpties` blijft ongefilterd: daar staan zowel campings als hotels/accommodaties in, zodat de gebruiker per dag kan switchen.
- De knoppen **Zoek campings** op het dashboard en in de quick-actions blijven verwijderd.
- Fallback-woorden blijven weg: in de herstelde modal `OSM-fallback` vervangen door `OpenStreetMap`, en `OpenStreetMap-fallback • zoek & boek` door `OpenStreetMap • zoek & boek`.
- Voeg een correctie toe voor het wisselen: toon **Kies deze** voor elke optie die niet de huidige gekozen overnachting is (vergelijk op naam/id), ook als die optie oorspronkelijk `primair` was. Zo kan de gebruiker na het kiezen van een hotel ook weer terug naar de oorspronkelijke camping en andersom. Markeer de huidige keuze duidelijk als “Gekozen”; de primaire keuze mag “★ Gepland” blijven heten als die niet de huidige keuze is.

## Aanpak / taken

1. **Vorige modal terughalen**
   - Haal in `app/reisplanner/components/reisdashboard.tsx` het modalblok uit commit `b896e8e` terug op de huidige plek van het vereenvoudigde modal.
   - Verwijder daarbij het volledige `hotelAccommodaties`-blok (de kaart “Hotels, B&B & vakantiehuizen”).
   - Controleer of gebruikte variabelen/functies nog bestaan (`activeDayIdx`, `dagLijst`, `updateDag`, `campingsCount`, `hotelsCount`, `laadCamperSuggesties`, `kamperSuggesties`, `magCampingsTonen`, `verblijfTypeLabel`). Verwijder alleen een import zoals `BedDouble` als die nergens anders meer wordt gebruikt.
2. **Per-dag wisselen camping ↔ hotel**
   - In de `overnachtingOpties`-map de huidige keuze bepalen:
     - `const huidigeNaam = String(dagLijst[activeDayIdx]?.acsiCamping?.naam || '').trim().toLowerCase();`
     - `const isHuidig = opt.naam && huidigeNaam && String(opt.naam).trim().toLowerCase() === huidigeNaam;` (of vergelijk op id als beschikbaar).
   - Toon de **Kies deze**-knop voor elke optie met `!isHuidig`, niet alleen `!primair`.
   - Markeer de huidige keuze met een “Gekozen”-badge; behoud “★ Gepland” voor de primaire keuze.
   - Bij kiezen dezelfde `acsiCamping`-velden vullen als voorheen, maar `kenmerk` neutraliseren (`OpenStreetMap • zoek & boek`).
3. **Fallback-teksten en nette opmaak**
   - In de herstelde optiekaarten en eventuele overige teksten `OSM-fallback` en `OpenStreetMap-fallback` vervangen door neutrale teksten.
   - De oude modal-header mag terug (“Campings & accommodaties”), maar mag geen “Zoek campings”-knop bevatten; de dagkeuze bovenaan blijft duidelijk.
4. **Niet-functionele opruiming**
   - Verwijder eventuele ongebruikte variabelen/imports die alleen door het geschrapte hotelblok werden gebruikt; laat bestaande functionaliteit zoals custom camping toevoegen en ReX-suggesties intact.

## Validatie

1. `npx tsc --noEmit` en gerichte ESLint-controle.
2. Handmatig op een reis met meerdere dagen:
   - Campings openen toont dagkeuze, huidige keuze, geverifieerde opties voor de gekozen dag, ReX-suggesties en eigen-campingformulier.
   - De aparte lijst “Hotels, B&B & vakantiehuizen” is verdwenen.
   - Wisselen van camping naar hotel en terug werkt via **Kies deze**; het dagoverzicht en de kaart/hero tonen de nieuwe keuze.
   - **Verwijder** koppelt de overnachting los; **Koppel aan [dag]** en eigen camping toevoegen werken.
   - Geen zichtbare `fallback`-teksten; geen **Zoek campings**-knop op het dashboard.
   - Modal sluit correct en de pagina blijft goed werken op mobiel.
3. Build/deploy pas na validatie; geen wijzigingen aan de eerdere security-/performancebestanden.
