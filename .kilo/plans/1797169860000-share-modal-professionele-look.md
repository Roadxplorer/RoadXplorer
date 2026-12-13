# Plan: share-modal professionele look + slimmer delen

## Doel

De deelcode-modal (`app/reisplanner/page.tsx:1551-1637`) professioneler maken: één duidelijke primaire actie, geen concurrerende knoppen van gelijke grootte, geen afgeknapt icoon, kopieer-feedback, en meer deelkanalen dan alleen WhatsApp. Handlers voor lobby-navigatie en sluiten blijven ongewijzigd; geen API- of tokenwijzigingen.

## Huidige code (ankerpunten)

- Modal: `page.tsx:1552-1637`; creditcard-icoon `page.tsx:1555-1557` (betaal-overblijfsel, commentaar “na succesvolle betaling” `page.tsx:1551`).
- Kopieer code: `page.tsx:1572-1584` (geen feedback). Code-weergave: `page.tsx:1591-1597`.
- WhatsApp: `page.tsx:1602-1614` (`wa.me` met tekst + link, `page.tsx:1604-1606`). Lobby: `page.tsx:1617-1622`. Sluiten: `page.tsx:1627-1633`.
- Deel-linkformaat: `${window.location.origin}/reisplanner?t=${sharedToken}`; uitnodigingstekst: `Bekijk en vul onze camperreis in met code ${sharedToken}`.
- Bestaand share-patroon elders: `navigator.share` met clipboard-fallback in `app/reisplanner/components/reisdashboard.tsx:1295-1307`.
- Imports: `CheckCircle2`, `Copy`, `Phone` al geïmporteerd (`page.tsx:8`); `Share2`/`Mail` toevoegen uit `lucide-react` indien nodig. Geen nieuwe dependencies (geen `qrcode` in `package.json:11-30`).

## Vastgelegde beslissingen

- **Geen QR-code:** alleen nuttig face-to-face; op afstand moet de afbeelding alsnog worden doorgestuurd en is de klikbare link strikt beter. Externe QR-services bovendien uitgesloten (token-lek naar derde partij).
- **Geen server-side e-mail/sms** (provider/kosten/toestemming) — alleen `mailto:`/`sms:`-snelkoppelingen die de mail-/berichtenapp van de gebruiker met voorgevulde tekst openen.
- **Primaire actie full-width:** “Deel deze reis” via `navigator.share({ title, text, url })` met dezelfde uitnodigingstekst + link. Fallback als `navigator.share` ontbreekt/faalt: bestaande WhatsApp-`wa.me`-handler. `AbortError` (gebruiker sluit het deel-scherm) stil negeren.
- **Snelacties in de codekaart** (compacte icon+label knoppen): Kopieer code, Kopieer link, WhatsApp, E-mail, sms. WhatsApp blijft zo ook op desktop (zonder native share) direct bereikbaar.
- **Kopieer-feedback:** na kopiëren toont de betreffende actie tijdelijk “Gekopieerd” met `CheckCircle2` (±2 s, daarna terug naar `Copy`); één gedeelde feedback-state in de pagina volstaat.
- **Code gepresenteerd gegroepeerd** als `XXXX XXXX` (eerste 4 + spatie + laatste 4) voor dicteren/leesbaarheid; gekopieerde en gedeelde waarden blijven de rauwe token/link zonder spatie.
- **Icoon:** `CreditCard` vervangen door `CheckCircle2` in de bestaande teal-cirkel (succes-state). Dubbele badge “Gedeelde reis klaar” verwijderen; alleen kop “Je reis is klaar om te delen” behouden.
- **Knoppen onder de kaart:** rij met twee halve knoppen — “Open startscherm (lobby)” (teal, bestaande handler ongewijzigd) en “Sluiten” (grijs, ongewijzigd).
- **Foutpad:** bij `sharePayError` zonder token blijven foutmelding + Sluiten zichtbaar; deel-/snelacties disabled of verborgen zolang `sharedToken` leeg is (huidige guards op handlers blijven).
- **Ongewijzigd:** backdrop-klik en Esc sluiten de modal niet (voorkomt per ongeluk sluiten vóór kopiëren); token-generatie (`initieerShareBetaling`, share-pay API) en lobby-flow buiten deze wijziging.

## Werkstappen

1. **`app/reisplanner/page.tsx` — helpers/state:** `deelLink`/`deelTekst` afleiden van `sharedToken`; `handleNativeDelen()` (`navigator.share` → catch `AbortError` negeren → fallback WhatsApp `wa.me`); kopieer-helper voor code en link met feedback-state + timeout-reset. Imports aanvullen (`Share2`, `Mail`) als ze in de markup gebruikt worden.
2. **Modal-markup herstructureren (`page.tsx:1552-1637`):** `CheckCircle2`-icoon i.p.v. `CreditCard`, badge verwijderen, code gegroepeerd weergeven (`sharedToken.slice(0,4) + ' ' + slice(4)`), snelactiereeks (Kopieer code / Kopieer link / WhatsApp / E-mail / sms) in of direct onder de codekaart, full-width primaire “Deel deze reis”-knop, daaronder grid met “Open startscherm (lobby)” + “Sluiten”. Foutbox (`sharePayError`) op huidige plek behouden.
3. **Handlers pariteit:** WhatsApp-URL en -tekst exact zoals nu (`page.tsx:1604-1606`); lobby-navigatie (`page.tsx:1617-1622`) en sluiten (`page.tsx:1629`) ongewijzigd; `mailto:`-subject/body en `sms:?&body=` met dezelfde tekst + link, URL-encoded.
4. **Geen wijzigingen** aan ChatWizard-banner, entree-scherm of share-pay/token-API in deze ronde.

## Validatie

- Mobiel (Safari/Chrome): “Deel deze reis” opent native deel-scherm met code + link; sluiten van het sheet geeft geen fout.
- Desktop zonder `navigator.share` (bijv. Firefox): primaire knop opent WhatsApp-flow als fallback.
- Kopieer code → klembord bevat exact 8 cijfers (geen spatie), knop toont “Gekopieerd” en herstelt daarna. Kopieer link → klembord bevat volledige `?t=`-URL.
- E-mail- en sms-knoppen openen de eigen app met voorgevulde code + link.
- Code wordt als `XXXX XXXX` getoond; joinen via entree/banner met die code werkt ongewijzigd.
- Foutpad: bij mislukte token-creatie is de fout zichtbaar, deelacties zijn inactief, Sluiten werkt.
- “Open startscherm (lobby)” navigeert zoals voorheen naar `?t=<token>`; “Sluiten” laat de wizardstaat intact.
- Lint/typecheck op `page.tsx` (repo kent alleen `lint`-script; pre-existing lint-errors in dit bestand niet aanraken).

## Buiten scope

- QR-code (bewust verworpen, zie beslissingen).
- Server-side verzenden van e-mail/sms-uitnodigingen; pushnotificaties.
- Backdrop-/Esc-sluiten van de modal; wijzigingen aan lobby, naam-modal of token-API.
