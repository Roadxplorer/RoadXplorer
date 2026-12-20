# Plan: Aantal huisdieren-stapper in chatwizard

## Doel
Na het aanvinken van "Huisdieren gaan gezellig mee" in de chatwizard (stap `gezelschap`) verschijnt een teller (zelfde `+` / `-` stijl als aantal volwassenen/ kinderen) om aan te geven hoeveel huisdieren mee gaan.

## Aangetoonde bevindingen (code)
- `AantalStapper` component: `app/reisplanner/components/chatwizard.tsx:82` — levert al het `+` / `-` patroon met label/waarde/min/max/suffix/onChange.
- Huisdieren-checkbox: `app/reisplanner/components/chatwizard.tsx:2178-2190`, bindt `profiel.huisdierenMee` (boolean).
- `profiel` type: `ReisProfiel` in `app/reisplanner/page.tsx:44` (bevat `huisdierenMee: boolean` op regel 51).
- Standaard profiel: `DEFAULT_PROFIEL` in `app/reisplanner/page.tsx:712` (`huisdierenMee: false` op regel 718).
- Er bestaat nog GEEN `aantalHuisdieren`-veld in `ReisProfiel` noch in `DEFAULT_PROFIEL`.

## Wijzigingen

### 1. `app/reisplanner/page.tsx`
- Voeg `aantalHuisdieren: number;` toe aan de `ReisProfiel` interface (direct na `huisdierenMee`, regel 51).
- Voeg `aantalHuisdieren: 0` toe aan `DEFAULT_PROFIEL` (direct na `huisdierenMee: false`, regel 718).

### 2. `app/reisplanner/components/chatwizard.tsx`
- Direct na de huisdieren-checkbox-label (na regel 2190, sluitend `</label>`), render conditioneel een `AantalStapper` wanneer `profiel.huisdierenMee === true`:
  - label: `"Aantal huisdieren"`
  - value: `Number(profiel.aantalHuisdieren) || 0`
  - min: `0`, max: `8`
  - suffix: `"huisdieren"`
  - onChange: `setProfiel((p) => ({ ...p, aantalHuisdieren: next }))`
- Wanneer de checkbox uitgevinkt wordt, zet `aantalHuisdieren` terug op `0` (in de onChange van de checkbox).

### Optioneel / out of scope voor deze PR
- Weergave van het aantal huisdieren in reisdashboard / rex-reactie / gedeelde payload. Alleen toevoegen als de gebruiker dat expliciet vraagt; houd deze PR beperkt aan de wizard-teller.

## Validatie (uit te voeren door implementerende agent)
- `npx tsc --noEmit` (geen nieuwe typefouten)
- `npx eslint app/reisplanner/components/chatwizard.tsx app/reisplanner/page.tsx` (geen nieuwe errors)
- Handmatige check in dev: vink huisdieren aan → teller verschijnt, `+`/`-` werkt, vink uit → teller verdwijnt en waarde reset naar 0.

## Open vragen (geen blokkerend)
- Maximumaantal huisdieren (voorlopig 8, gelijk aan volwassenen).
- Of `aantalHuisdieren` ook mee moet in samenvattingen/verderop in de flow (beslissen bij vervolg).
