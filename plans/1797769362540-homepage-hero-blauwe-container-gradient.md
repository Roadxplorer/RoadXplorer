# Plan: Homepage hero — gradient-container + premium 3 RoutePin-icoontjes

## Doel
1. **Featurebalk-gradient** (gedaan): donkere container met 5 kaarten krijgt gradient van links (solid donkerblauw) naar rechts (transparant) zodat de hero-achtergrondfoto rechts zichtbaar wordt.
2. **Premium 3 RoutePin-icoontjes** (open): de 3 pins over de hero-achtergrond (Tent, Mountain, MapPin) krijgen een premium look — diepte, glow, gouden accenten in plaats van de huidige vlakke witte cirkels.

De 3 RoutePin-instanties (`app/page.tsx`):
1. Fjord Camping (Tent icon) — regel 286
2. Verborgen Meer (Mountain icon) — regel 293
3. Trollstigen Uitzicht (MapPin icon) — regel 300

## Huidige situatie (bevindingen)
- `app/page.tsx:54-89` — `RoutePin` component. Icooncontainer (regel 71):
  ```tsx
  <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-white via-[#F4FBFA] to-[#D3ECE9] border border-white shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-2 ring-[#E9C16F]/70">
    <span className="absolute inset-1 rounded-full border border-[#0B7A7B]/20" />
    <Icon className="relative w-4 h-4 sm:w-5 sm:h-5 text-[#0B7A7B]" />
  </span>
  ```
  + glow achter de pin (regel 70): `<span className="absolute -top-3 h-16 w-16 rounded-full bg-[#E9C16F]/20 blur-xl" />`
  + pin-staart (regel 75): `<span className="w-2.5 h-2.5 rotate-45 bg-white border-r border-b border-[#E9C16F]/60 -mt-1.5 shadow-md" />`
- Alle 3 RoutePins delen dezelfde container-stijl. Wijziging in de RoutePin-component geldt voor alle 3.
- De pins staan over de hero-achtergrondfoto (rechterkant waar de gradient nu transparant is).

## Status per fase
- Fase 1 (gradient container, regel 338): geïmplementeerd en gevalideerd (`tsc` + `eslint` schoon).
- Fase 2 (premium 3 RoutePin-icoontjes, regel 54-89): te implementeren.

## Ontwerpbeslissingen fase 2
1. Alleen de `RoutePin`-component wijzigen (`app/page.tsx:54-89`); geen nieuwe componenten.
2. Premium-look via:
   - Donkerder, diepere pin-container: `bg-gradient-to-br from-[#04151E] via-[#071B25] to-[#04151E]` i.p.v. witte gradient
   - Sterkere gouden glow: `ring-[#E9C16F]/100` + outer glow `shadow-[0_0_20px_rgba(214,162,58,0.4)]`
   - Icoon goudkleurig met witte omranding: `text-[#E9C16F] drop-shadow-[0_0_8px_rgba(214,162,58,0.6)]`
   - Subtiele border: `border-[#E9C16F]/50` i.p.v. `border-white`
   - Glow achter pin: `bg-[#E9C16F]/35` i.p.v. `/20`
   - Pin-staart: goudaccenten behouden met iets meer diepte
3. Hover-effect toevoegen (Optioneel, aangezien `pointer-events-none` op de container staat — overwegen of relevant).
4. Geen hover-effect (pins zijn `pointer-events-none`, hover werkt niet); focus op statisch premium uiterlijk.

## Te wijzigen bestanden
1. `app/page.tsx` — RoutePin-component (regel 54-89): pin-container, icon, glow, pin-staart.

## Preciese codewijziging fase 2
Vervang in `app/page.tsx` (RoutePin-component, regel 68-87):

```tsx
      <div className="relative flex flex-col items-center">
        <span className="absolute -top-3 h-16 w-16 rounded-full bg-[#E9C16F]/20 blur-xl" />
        <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-white via-[#F4FBFA] to-[#D3ECE9] border border-white shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-2 ring-[#E9C16F]/70">
          <span className="absolute inset-1 rounded-full border border-[#0B7A7B]/20" />
          <Icon className="relative w-4 h-4 sm:w-5 sm:h-5 text-[#0B7A7B]" />
        </span>
        <span className="w-2.5 h-2.5 rotate-45 bg-white border-r border-b border-[#E9C16F]/60 -mt-1.5 shadow-md" />
      </div>
```

door:

```tsx
      <div className="relative flex flex-col items-center">
        <span className="absolute -top-3 h-16 w-16 rounded-full bg-[#E9C16F]/35 blur-2xl" />
        <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#04151E]/80 via-[#071B25]/60 to-[#04151E]/80 border border-[#E9C16F]/50 shadow-[0_0_20px_rgba(214,162,58,0.35)] ring-1 ring-[#E9C16F]/60">
          <span className="absolute inset-1 rounded-full border border-[#E9C16F]/25" />
          <Icon className="relative w-4 h-4 sm:w-5 sm:h-5 text-[#E9C16F] drop-shadow-[0_0_8px_rgba(214,162,58,0.5)]" />
        </span>
        <span className="w-2.5 h-2.5 rotate-45 bg-[#E9C16F]/60 border-r border-b border-[#E9C16F]/40 -mt-1.5 shadow-md" />
      </div>
```

## Validatie
- `npx tsc --noEmit` — typecheck slaagt.
- `npx eslint app/page.tsx` — geen nieuwe fouten.
- Visueel: herlaad homepage; 3 RoutePin-icoontjes hebben donkere diepe containers met gouden glow en goudkleurige iconen, passend bij de transparante rechterkant van de hero.

## Risico's
- Geen. Alleen Tailwind className-wijzigingen in de RoutePin-component.

## Open vragen
Geen. Plan is implementatieklaar.
