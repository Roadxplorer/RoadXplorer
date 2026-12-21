# Plan: Knophiërarchie — Button-component + één CTA-label "Plan met ReX"

## Doel
Eén duidelijke knophiërarchie op de homepage: één herbruikbare `<Button />` met varianten (primary/secondary/tertiary), maten (md/lg) en disabled-staat; overal één CTA-label "Plan met ReX" via vertaalsleutel `cta.planWithRex`; maximaal één primary per zichtbaar scherm (behalve de header-knop met dezelfde actie en hetzelfde label).

## Inventaris — gevouden oude CTA-teksten (gevonden plekken)
| Locatie | Tekst | Actie |
|---|---|---|
| `app/components/Header.tsx:16` | "Plan jouw reis met ReX" (doc-comment) | comment bijwerken → "Plan met ReX" |
| `app/components/Header.tsx:325` | "Start jouw reis" (gouden knop rechts, altijd zichtbaar) | → primary "Plan met ReX" |
| `app/faq/page.tsx:41` | "Start jouw reis" (FAQ-hero CTA) | → primary "Plan met ReX" |
| `app/components/rex-hero-search.tsx:255` | "Plan met ReX" (formulier-submit hero) | → Button primary size lg (label blijft) |
| `app/page.tsx:211` | "Plan jouw reis met ReX" (grote knop onder formulier) | VERWIJDEREN |
| `app/page.tsx:453` | "Plan de eerste reis" (gouden knop lege staat) | → secondary "Plan met ReX" (one-primary regel) |
| `app/login/page.tsx:303` | "Start jouw reisavontuur →" | NIET een van de drie teksten; ongewijzigd laten |
| `app/reisplanner/page.tsx:356` | "(Plan met ReX)" (code-comment) | ongewijzigd (comment) |

Let op: er bestaat nog géén vertaalbestand en géén Button-component (gecheckt: `lib/` bevat geen i18n; `app/components/` bevat geen Button). "Oude sleutels verwijderen" betekent hier: de hardcoded strings vervangen door de nieuwe sleutel.

## Conventies (uit codebase)
- Design tokens bestaan al in `app/globals.css` onder `@theme inline`: `--color-navy #0b2735`, `--color-teal #0b7a7b`, `--color-gold #d6a23a`, `--color-sand #f4f6f7` → classes `bg-gold`, `text-navy`, `border-navy`, `text-teal`, etc.
- Headings zijn al Montserrat via globals.css (`h1..h6 { font-family: var(--font-heading) }`); primary knoppen font-weight 700 = `font-bold`.
- Er is al een `touch-target` utility (min 44x44px) en `tap-highlight-none`.
- Er is al een globale `*:focus-visible { outline: 2px solid #0B7A7B }` (globals.css); Button voegt expliciete `focus-visible`-classes toe zodat de ring altijd zichtbaar is.
- Geen i18n-library; nieuwe dependency's zijn niet toegestaan → simpel TS-vertaalbestand.
- Commlink "contact@roadxplorer.com"; routes: planner = `/reisplanner?start=1`.

## Bestanden

### 1. NIEUW `app/components/Button.tsx`
Client component. Props: `variant?: 'primary' | 'secondary' | 'tertiary'`, `size?: 'md' | 'lg'`, `href?`, `withArrow?` (default true bij tertiary), plus alle `React.ButtonHTMLAttributes` (onClick, disabled, type, id, className, children).
- `href` opgegeven → render `<Link href={href} passHref><button …/></Link>` (next/link, prefetch + navigatie); anders gewone `<button>`.
- Base: `inline-flex items-center justify-center gap-2 rounded-full font-semibold transition cursor-pointer touch-target tap-highlight-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-50 disabled:cursor-not-allowed`
- Sizes — md: `px-4 py-2.5 text-sm`; lg: `px-6 py-3.5 text-base`
- primary: `bg-gold text-navy font-bold hover:bg-gold-hover shadow-sm` (700)
- secondary: `bg-transparent border-[1.5px] border-navy text-navy hover:bg-navy/10` — op donkere ondergrond overridden via className: `border-white text-white hover:bg-white/10`
- tertiary: `bg-transparent text-navy hover:underline underline-offset-4` (geen rand, geen vulling) + `ArrowRight`-icoon (lucide) rechts van de tekst; kleur op donkere ondergrond via className (bijv. `text-white/75 hover:text-white`)
- Geen losse hexcodes; alleen token-classes (`bg-gold`, `text-navy`, `outline-teal`, …).

### 2. WIJZIG `app/globals.css`
Voeg in het `@theme inline`-blok toe: `--color-gold-hover: #C08F2D;` (donkerder goud voor primary-hover; "maak tokens aan als ze niet bestaan"). Hiermee werkt `hover:bg-gold-hover`.

### 3. NIEUW `lib/translations.ts`
```ts
export const translations = {
  cta: {
    planWithRex: 'Plan met ReX',
    register: 'Registreren',
    login: 'Inloggen',
    watchVideo: 'Bekijk de video',
    openReis: 'Open je reis',
  },
} as const;
```
Geneste sleutels zodat EN/DE later als extra locale naast `nl` toegevoegd kunnen worden; alleen de aangepaste knoppen krijgen keys (rest van de app blijft hardcoded NL).

### 4. WIJZIG `app/components/Header.tsx`
- Import Button + `translations`.
- Desktop actiegebied (xl+), aangelogd:
  1. Zoek-icoon — ongewijzigd
  2. Favorieten-icoon — ongewijzigd
  3. `<Button variant="primary" href="/reisplanner?start=1">` + `translations.cta.planWithRex` + ArrowRight-icoon (vervangt "Start jouw reis", regel ~319-327)
  4. `<Button variant="secondary" onClick={() => openAuthModal('signup')}>` "Registreren" (vervangt bg-navy knop)
  5. `<Button variant="tertiary" onClick={() => openAuthModal('signin')}>` "Inloggen" (tekstlink, zonder rand)
  6. NL-badge — ongewijzigd
- Ingelogd: Mijn account + Uitloggen ongewijzigd; primary "Plan met ReX" blijft altijd zichtbaar.
- Mobiel menu: vervang de "Reisplanner (ReX AI)"-knop (teal, regel ~367-373) door `<Button variant="primary">` "Plan met ReX" (naar `/reisplanner?start=1`) — primary in het mobiele menu per eis 6; auth-grid onderin ongewijzigd.
- Doc-comment regel 16: "Plan jouw reis met ReX" → "Plan met ReX".

### 5. WIJZIG `app/page.tsx` (hero)
- VERWIJDER de `Link` "Plan jouw reis met ReX" (regel 207-213).
- "Bekijk de video" (regel 214-222) → `<Button variant="secondary" size="lg" href="#inspiratie">` met bestaand Play-icoon in de cirkel-chip + label `translations.cta.watchVideo`; op donkere hero-ondergrond className `border-white text-white hover:bg-white/10`. Zelfde plek; wrapper-div met één kind laten staan zodat er geen gat valt (geen extra spacing nodig).
- Lege staat "Plan de eerste reis" (regel 449-454) → `<Button variant="secondary" href="/reisplanner?start=1">` met label `translations.cta.planWithRex` (secondary zodat de homepage niet 3 gouden knoppen op één scherm heeft; zelfde actie, zelfde route).

### 6. WIJZIG `app/components/rex-hero-search.tsx`
- Submit-knop (regel 250-258, `id="hero-rex-submit"`) → `<Button variant="primary" size="lg" type="submit" className="w-full min-h-[52px]">` met `translations.cta.planWithRex` + ArrowRight. Label wordt `w-full` behouden (full-width mobiel). Dit is de enige gouden knop in het hero-blok. Inline `bg-[#D6A23A]` vervalt.

### 7. WIJZIG `app/components/reis-code-open.tsx`
- Toggle-knop "Heb je al een reiscode of deelcode? Open je reis" (regel 72-83) → `<Button variant="tertiary" onClick={…} aria-expanded={open}>` met bestaande ArrowRight (rotate-90 als open blijft bestaan als het chevron-effect). Kleur via bestaande variant-prop: dark → className `text-white/75 hover:text-white`, light → default navy. KeyRound-icoon vervalt (tertiary = kale tekstlink met pijl).

### 8. WIJZIG `app/faq/page.tsx`
- Hero-CTA "Start jouw reis" (regel 38-44) → `<Button variant="primary" href="/reisplanner?start=1">` + `translations.cta.planWithRex` + ArrowRight.

## Besluiten
- Secondary/tertiary kleuren zijn contextueel: default navy-op-licht; donkere ondergronden (hero, reis-code-open dark) overridden via `className` — expliciet toegestaan want tokens blijven.
- Eén primary per scherm: header ("Plan met ReX") + hero-formulier ("Plan met ReX") mogen samen bestaan (zelfde actie + label); lege-staat home wordt secondary.
- Overige gouden knoppen elders in de app (login-pagina, chatwizard, mijn-account) vallen buiten deze opdracht (geen van de drie CTA-teksten) — alleen noemen als scope-afgrenzing, niet wijzigen.

## Validatie
1. `npx tsc --noEmit` — typecheck (volledige `next build` faalt pre-existing op prerender door ontbrekende Supabase env-vars; niet gerelateerd aan deze wijziging).
2. `npx eslint app/components/Button.tsx lib/translations.ts app/components/Header.tsx app/page.tsx app/components/rex-hero-search.tsx app/components/reis-code-open.tsx app/faq/page.tsx` — geen nieuwe fouten.
3. Grep-check: geen UI-strings "Start jouw reis" / "Plan jouw reis met ReX" meer (alleen login "Start jouw reisavontuur" blijft, andere tekst).
4. Handmatige check één primary per scherm: homepage (header primary + hero-form primary, zelfde actie/label → OK; lege staat secondary), FAQ-pagina (header primary + FAQ-hero primary → zelfde actie/label → OK).
5. Toegankelijkheid: primary = navy-op-goud (contrast > 7:1, AA oké); focus-visible classes aanwezig; `touch-target` (44x44) op alle knoppen; disabled = `opacity-50 cursor-not-allowed`.
6. Mobiel: hero-knop `w-full` in formulier; header verbergt geen tekst (labels blijven zichtbaar; primary in mobiel menu).

## Open punten
- Geen blokkades. Eén bewuste afweging: "Plan de eerste reis" (homepage lege staat) krijgt het label "Plan met ReX" én variant secondary — volgt uit regel 2 (één label) + regel 5 (max één primary).
