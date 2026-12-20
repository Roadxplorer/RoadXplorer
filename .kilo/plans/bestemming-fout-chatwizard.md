# Plan: Foutmelding als geen bestemming is gekozen in chatwizard

## Doel
Wanneer de gebruiker in de chatwizard op "Bevestig bestemming" klikt zonder dat er een bestemming is gekozen, verschijnt er een error-toast (zelfde stijl/positie als de vertreklocatie-fout: `showToast`, onder **rechts** op desktop / onder links op mobiel), in plaats van stilzwijgend op Noorwegen uit te komen.

## Aangetoonde bevindingen (code)
- `showToast(message, type)`: `app/reisplanner/components/chatwizard.tsx:937` — voegt een toast toe aan `toasts`-state, verdwijnt na 4s.
- Toasts renderen: `app/reisplanner/components/chatwizard.tsx:3632` — `fixed bottom-6 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-80` (onder **rechts** op desktop, onder links op mobiel), type 'error' = rood.
- `handleBevestigBestemming`: `app/reisplanner/components/chatwizard.tsx:1342` — valideert alleen `profiel.vertrekLocatie` (regel 1344 / 1352) met `showToast('Vul eerst je vertreklocatie in.')`.
- Bestemming-default: regel 1401-1403 — `gekozenBestemming = ... landVanEindpunt || profiel.bestemming || 'Noorwegen'`, dus lege bestemming → Noorwegen.
- `profiel.bestemming` is het canonieke bestemming-veld (zie `ReisProfiel` in page.tsx en `DEFAULT_PROFIEL`).

## Wijzigingen

### `app/reisplanner/components/chatwizard.tsx`
In `handleBevestigBestemming`, direct na de bestaande `vertrekLocatie`-validatie (na regel 1356, vóór de `bestemmingBezigRef`-doubleclick-guard op regel 1361), toevoegen:

```js
if (!profiel.bestemming || profiel.bestemming.trim().length === 0) {
  showToast('Vul eerst je bestemming in.');
  return;
}
```

Dit zorgt ervoor dat een lege bestemming een error-toast geeft en het bevestigen stopt, voordat er op Noorwegen wordt teruggevallen.

## Validatie (uit te voeren door implementerende agent)
- `npx tsc --noEmit` (geen nieuwe typefouten)
- `npx eslint app/reisplanner/components/chatwizard.tsx` (geen nieuwe errors; bestaande `no-explicit-any` conventie gehandhaafd)
- Handmatige check in dev: chatwizard → stap bestemming → bevestig zonder bestemming gekozen → error-toast verschijnt onder **rechts** met "Vul eerst je bestemming in." en flow blijft steken; met bestemming gekozen → verloopt normaal.

## Open vragen (geen blokkerend)
- Voor `fly_drive` komt de bestemming via `eindpuntQuery`/`aankomstLocatie`; de check op `profiel.bestemming` dekt de algemene "geen bestemming gekozen"-case die de user noemt. Afdekken van fly_drive-specifieke aankomstlocatie-leegte is optioneel en kan in een vervolg.
