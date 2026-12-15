# Plan: Samenvoegen reisstijl + bestemming in één stap (geen ReX-reactie ertussen)

## Doel
De vraag "zelf rijden of vliegen" en de bestemmingskeuze in één wizardstap, zonder tussenliggende ReX-reactie. Alleen volgorde/UI, geen functionaliteitswijziging.

## Huidige situatie
- Stap `reisstijl` → na bevestiging ReX-reactie → stap `bestemming_sfeer`.
- `handleBevestigReisstijl` roept `reageerLokaal(..., 'bestemming_sfeer')`.

## Aanpassing
1. In `chatwizard.tsx`: `handleBevestigReisstijl` niet meer naar `bestemming_sfeer` navigeren met ReX-reactie; in plaats daarvan de bestemmings-UI direct tonen binnen dezelfde stap (of direct `bestemming_sfeer` zonder animatie).
2. UI: combineer de `stap === 'reisstijl'` en `stap === 'bestemming_sfeer'` blokken tot één container, of schakel direct over zonder `startTypeAnimatie`.
3. Verwijder/omzeil tussenliggende ReX-tekst (geen `reageerLokaal` tussen de twee).

## Risico's
- Navigatie/swipe en overzicht_afronding "Wijzig"-knoppen moeten blijven werken.
- compleetheid-berekening ongewijzigd.

## Validatie
- `npm run lint`
- Handmatig: één stap toont reisstijl + bestemming, geen tussenliggende ReX-reactie.
