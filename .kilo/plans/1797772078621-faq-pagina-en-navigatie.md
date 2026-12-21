# Plan: FAQ-pagina /faq + FAQ-link in navigatie

## Doel
1. Nieuwe FAQ-pagina op `/faq` met:
   - Hero-section (titel, subtitel, CTA naar reisplanner)
   - Categorie-filters (alle / algemene vragen / reservering / betaling / techniek)
   - Toegankelijk accordeon (aria-expanded, rotate-90 chevron bij open)
   - FAQPage JSON-LD gestructureerde data in metadata
2. "FAQ" link toevoegen aan header-navigatie:
   - Desktop: tussen "Populaire routes" en zoekicoon
   - Mobiel menu: na "Populaire routes"

## Conventies (uit codebase)
- Metadata: `export const metadata: Metadata = { title, description }` per page (zie `app/privacyverklaring/page.tsx`)
- Page-wrapper: `<main className="max-w-3xl mx-auto px-4 py-12">`
- Design tokens (Tailwind v4 @theme inline, `app/globals.css`):
  - `--color-navy #0b2735`, `--color-teal #0b7a7b`, `--color-gold #d6a23a`, `--color-sand #f4f6f7`
  - Fonts: Montserrat (koppen), Inter (body)
- Accordeon patroon (zie `app/components/reis-code-open.tsx`):
  - `aria-expanded={open}` op button
  - `<ArrowRight className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-90' : ''}`} />`
  - Button hover: `text-[#0B7A7B] hover:text-[#0B4455]`
  - Content-pane: `rounded-2xl border p-3 space-y-2.5 backdrop-blur-xl`
- Header navigatie active-stijl: `text-navy font-bold border-b-2 border-gold pb-1` (navClass, `app/components/Header.tsx:198-201`)
- Header: client component, gebruikt `usePathname`, `Link` van next/link, lucide-react iconen
- Geen i18n lib geïnstalleerd → alle teksten hardcoded NL

## Aangepaste bestanden
1. `app/components/Header.tsx` — FAQ-link toevoegen in desktop nav en mobiel menu
2. `app/faq/page.tsx` — nieuwe FAQ-pagina (client component voor accordeon state)

## Taken

### 1. Header.tsx — FAQ link desktop
- Na `<Link href="/#inspiratie" ...>Populaire routes</Link>` (regel 259) een `<Link href="/faq" className={navClass('/faq')} title="Veelgestelde vragen">FAQ</Link>` toevoegen
- Gebruik `navClass('/faq')` voor actieve stijl

### 2. Header.tsx — FAQ link mobiel menu
- Na `<Link href="/#inspiratie" ...>Populaire routes</Link>` (mobiel menu, regel 374) een vergelijkbare `Link` naar `/faq` toevoegen
- Mobiele stijl: `py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none`

### 3. app/faq/page.tsx aanmaken
- `'use client'`
- Imports: `Metadata` from 'next', `useState` from react, `ChevronDown`/`ArrowRight` uit lucide-react, `Link` van next/link
- `export const metadata: Metadata` met title/description + `alternates` of JSON-LD via `other` of inline `<script type="application/ld+json">`
  - JSON-LD: `@type: "FAQPage"` met `mainEntity` array van `Question` + `Answer`
- Hero-section: `<h1>` (Montserrat, text-4xl md:text-5xl, font-bold, text-navy), subtitel (text-lg, text-gray-600), CTA-knop (bg-gold text-navy) → `/reisplanner?start=1`
- Categorie-filters: horizontale rij met pill-buttons (Alle, Algemene vragen, Reservering, Betaling, Techniek), state `activeCategory`, teal/navy kleuren
- FAQ data-array: `{ id, category, question, answer }` — minstens 8 vragen over de 4 categorieën
- Accordeon-items: map over gefilterde data, elk item:
  - Button met `aria-expanded={openItem === id}`, chevron rotate-90 als open
  - Question als `<h3>` of `<p className="font-semibold">`
  - Answer als `<div>` met `<p>` (indented, space-y), alleen zichtbaar als open
  - `tabIndex={0}` niet nodig (button is focusable)
  - Slechts 1 item tegelijk open (exclusive accordion) of multiple — kies exclusive voor clean UX
- Stijl: bestaande design tokens hergebruiken (geen nieuwe CSS-bestanden)

## Acceptatiecriteria / validatie
- `npm run build` slaagt zonder typefouten
- `npm run lint` (indien aanwezig) slaagt
- `/faq` laadt en toont hero + filters + accordeon
- Accordeon: klik opent/sluit item, aria-expanded wisselt, chevron roteert 90°
- JSON-LD FAQPage aanwezig in page source (`<script type="application/ld+json">`)
- FAQ-link zichtbaar in desktop nav tussen Populaire routes en zoekicoon
- FAQ-link zichtbaar in mobiel (hamburger) menu na Populaire routes
- Actieve link styling werkt (border-gold bij actieve route)

## Open vragen / besluiten
- Geen — alle conventies afgeleid uit bestaande code. Implementation-capable agent mag uitvoeren.
