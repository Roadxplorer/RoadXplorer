# Plan: reisgenoten uitnodigen per e-mail (server-side versturen)

## Doel

In de share-modal reisgenoten direct per e-mail uitnodigen: gebruiker vult één of meer e-mailadressen in, de server verstuurt de uitnodiging (code + deel-link). De `mailto:`/`sms:`-pillen (die de eigen app van de gebruiker openen) verdwijnen; sms is definitief buiten scope.

## Prerequisite (eenmalig, door de eigenaar — blokkeert livegang, niet de code)

- Resend-account aanmaken (login met elk bestaand e-mailadres; dat adres ziet de ontvanger nooit).
- Domein `roadxplorer.com` verifiëren in Resend: DNS-records (SPF/DKIM e.d. volgens Resend-instructies) toevoegen bij de domeinprovider.
- Server-env `RESEND_API_KEY` zetten (Vercel; strikt server-only, nooit `NEXT_PUBLIC_`).
- Afzender wordt `RoadXplorer <noreply@roadxplorer.com>` — geen echte mailbox nodig, geen Reply-To in deze ronde. Zonder domeinverificatie kan Resend alleen naar het account-e-mailadres sturen (testmodus-eigenschap, geen codefout).

## Huidige code (ankerpunten)

- Share-modal + helpers (`deelLink`, `deelTekst`, `kopieerDeel`, `handleNativeDelen`): `app/reisplanner/page.tsx` z. 213-237 en modal z. ~1578-1705, incl. E-mail/sms-snelacties in de codekaart.
- Tokenvalidatie-patroon om te hergebruiken: `hashToken` (SHA-256), `isVerlopen`, `zoekRij` (secure kolom `share_token_hash` → legacy) en dev-fallback in `app/api/reisplannen/share/[token]/route.ts:6-40,191-242`. Service-role client zoals daar: `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, `persistSession:false`.
- Geen bestaande mail-infrastructuur in de repo (geen Resend/SMTP/Twilio); Resend wordt via plain `fetch` naar `https://api.resend.com/emails` aangeroepen — geen nieuwe dependency.

## Beslissingen

- **Alleen e-mail; sms buiten scope** (Twilio-achtige provider, nummerhuur, kosten per bericht en NL-afzenderregels zijn een aparte, latere afweging).
- **Eén route:** `POST /api/reisplannen/share-uitnodigen` met `{ token, emails }`. Geen DB-migratie; ontvangers worden **niet opgeslagen** (ook niet gelogd — alleen status/aantallen loggen).
- **Validatie server-side (autoritair):** token `^\d{8}$` → hash → rij zoeken + verloopcheck (404 niet gevonden / 410 verlopen / 400 fout formaat, zelfde semantiek als de GET-route). E-mails: 1–5 na deduplicatie (lowercase), patroon `^[^\s@]+@[^\s@]+\.[^\s@]+$`, max. 254 tekens; ongeldig → 400.
- **Misbruikremmen:** geldige, niet-verlopen token verplicht; max. 5 ontvangers per verzoek; per token max. 1 verzendmoment per 60 s (in-memory Map, best-effort op serverless — expliciet geaccepteerde beperking, geen DB-werk in deze ronde) → 429.
- **Verzending per ontvanger apart** (loop over de adressen, één Resend-request per adres) zodat ontvangers elkaars adres niet zien. Deelsucces mogelijk: response telt `verzonden`/`mislukt`; provider-details nooit naar de client.
- **Ontbrekende `RESEND_API_KEY`** → 503 met generieke foutmelding; modal toont dan de bestaande fallback-route (kopieer/native delen blijft werken).
- **Inhoud mail:** onderwerp `Uitnodiging: onze camperreis op RoadXplorer` (met bestemming uit de rij als beschikbaar: `…naar {bestemming}`); body (tekst + eenvoudige HTML) met uitnodigingstekst, code, klikbare link (`<origin>/reisplanner?t=<token>`, origin uit de request-URL) en vervaldatum indien bekend. Afzender constant in code: `RoadXplorer <noreply@roadxplorer.com>`.

## Werkstappen

1. **Nieuwe route `app/api/reisplannen/share-uitnodigen/route.ts`:** token-formaatcheck → hash → Supabase-lookup + `isVerlopen` + dev-fallback (alles gespiegeld aan `share/[token]` GET) → e-mailvalidatie/dedupe/limiet → rate-limit per token-hash → per ontvanger Resend `fetch` (Authorization Bearer, `from`, `to`, `subject`, `text`, `html`) → JSON `{ success, verzonden, mislukt }` met juiste HTTP-statuscodes (400/404/410/429/503). Geen adressen in logs/opslag.
2. **Share-modal (`page.tsx`):** E-mail- en sms-pill verwijderen; knop “Uitnodigen per e-mail” (Mail-icoon) in de snelactiereeks klapt een paneel open in de modal: invoerveld voor adressen (komma/enter/spatie als scheider, placeholder met voorbeeld), helper “Maximaal 5 adressen”, knop “Verstuur uitnodiging” met laadstatus (“Versturen…”, disabled tijdens versturen/leeg/zonder token). Naast de bestaande kopieerfeedback-state een verzendstatus (`idle|bezig|klaar|fout` + bericht).
3. **Client-verwerking:** adressen splitsen/trimmen/dedupliceren vóór POST (server blijft autoritair); bij succes bevestiging “Uitnodiging verstuurd naar N adres(sen)” tonen en veld wissen; bij fout de (generieke) foutmelding uit de response tonen, kopieer/native alternatieven blijven beschikbaar.
4. **Ongewijzigd:** token-creatie, lobby-knop, sluiten, kopieer-/WhatsApp-/native-deelacties, ChatWizard-banner en entree-scherm.

## Validatie

- Handmatig met geldige token + 2 adressen: beide ontvangen een aparte mail (elkaar niet zichtbaar) met werkende code/link; rauwe code in mail = 8 cijfers.
- Ongeldige token → 404; verlopen token → 410; 6 adressen of ongeldig adres → 400; tweede verzending binnen 60 s → 429; `RESEND_API_KEY` leeg → 503 en modal-fallback werkt.
- UI: paneel klapt open/dicht, laadstatus tijdens POST, succes-/foutmelding zichtbaar, veld leeggemaakt na succes.
- Vóór domeinverificatie (testmodus): alleen het Resend-accountadres ontvangt mail — verwacht gedrag, geen bug.
- Lint/typecheck op gewijzigde bestanden; bestaande pre-existing lint-errors in `page.tsx` niet aanraken.

## Buiten scope

- Sms (provider/nummer/kosten/toestemming) — aparte latere beslissing.
- Opslaan van ontvangersadressen, verzendgeschiedenis, herinneringen/herhaling, open-/klik-tracking.
- Reply-To-afhandeling en aparte support-mailbox; domeinverificatie zelf (eigenaar).
- DB-gebaseerde rate-limiting/accounts (bewust best-effort in-memory in deze ronde).
