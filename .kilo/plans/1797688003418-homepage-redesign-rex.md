# Plan: chatwizard-, samenplannen- en bellingsfixes

## Doel
De 7 gemelde problemen in de ReX-chatwizard en het samen plannen oplossen, met behoud van de bestaande flow en zonder regressies in solo-, gedeelde en voorbeeldreizen.

## 1. Bestemming bevestigen geeft ten onrechte “Vul eerst je bestemming in”
**Oorzaak**: `handleBevestigBestemming` in `app/reisplanner/components/chatwizard.tsx` controleert alleen `profiel.bestemming`, terwijl landkaart-selectie alleen `profiel.multiCountryLijst` vult.

**Wijziging**
- Validatie uitbreiden: bestemming is geldig als `profiel.multiCountryLijst?.length > 0` óf `profiel.bestemming.trim()` óf een automatisch herkend land (`autoDetectedCountry`/`landVanEindpunt`).
- Bij bevestigen altijd `profiel.bestemming` vullen met de gekozen landen (joined) als het vrije-tekstveld leeg is, zodat dashboard, review, autosave en API dezelfde waarde zien.
- Zelfde fallback gebruiken in `reviewBestemming`/`gekozenBestemming`.
- Controleren dat `toggleLand` geen landen wist bij vrije tekst en dat “Toon alle landen”/auto-detect blijft werken.

**Validatie**: landkaart aanklikken zonder vrije tekst → bevestigen lukt; vrije tekst zonder land → lukt; beide leeg → foutmelding; meerlanden-selectie levert `bestemming = "Land A, Land B"`.

## 2. Eigen auto toont camper-lijst
**Oorzaak**: in `voertuig_keuze` wordt `huur_auto` voor rijvakantie hergebruikt als “Eigen auto”; `handleKiesVoertuig` herkent alleen `eigen_*` en stuurt `huur_auto` naar `voertuig_details`, waar de huurvoertuigen-matchlijst wordt getoond.

**Wijziging**
- Voeg een aparte optie-id `eigen_auto` toe voor niet-`fly_drive`; laat `huur_auto` alleen bestaan voor `fly_drive` (label “Auto huren ter plekke”). Verwijder de relabeling van `huur_auto` naar “Eigen auto”.
- `handleKiesVoertuig`: `eigen_auto` valt onder eigen voertuig en gaat direct (zonder `voertuig_details`) naar `tempo_budget`; geen ReX-chat/camperlisting ertussen (net als eigen camper/caravan).
- `voertuig_details` alleen tonen voor `huur_camper`, `huur_caravan`, `huur_auto` (fly_drive).
- `eigen_auto` meenemen in labels en AI-prompt (`app/api/rex/route.ts` voertuigtype-label/afstemming), dashboard/review-samenvatting, brandstof-/verbruiksdefault (auto ~7 L/100 km), `KEUZE_VELDEN`/snapshotvelden en gedeelde sync.
- Controleren dat een bestaande reis met `voertuigType: 'huur_auto'` in rijvakantie via migratie/fallback als eigen auto wordt behandeld of opnieuw kiesbaar blijft.

**Validatie**: “Eigen auto” selecteren toont direct sfeer/tempo, nooit “Beschikbare voertuigen & Match-Score”; Fly & Drive “Auto” blijft werken; dashboard toont Eigen auto.

## 3. Campings eerst vragen; daarna pas comfort/budget/luxe
**Bestaande velden**: `campingOvernachtingen` (boolean), `campingVoorkeur`, `budgetNiveau` (`Budget`/`Comfort`/`Luxe`), `specifiekeInteresses` bevat `Rustdagen op camping`.

**Wijziging**
- Herorden de UI in `tempo_budget` (`app/reisplanner/components/chatwizard.tsx`):
  1. Sfeer
  2. Reisritme
  3. Max rij-uren (indien niet fly_drive)
  4. **Campingvraag**: “Campings meenemen in de planning?” (Ja/Nee, verplicht kiezen; beginwaarde `undefined` bij nieuwe reis)
  5. Alleen bij **Ja**: vraag “Welk comfortniveau?” met de bestaande Budget/Comfort/Luxe-kaarten + campingvoorkeur-dropdown. Label verduidelijken als campingcomfort & dagbudget.
  6. Alleen bij **Nee**: budget/comfort-kaarten en campingvoorkeur verbergen, `budgetNiveau` leegmaken, `Rustdagen op camping` uit interesses verwijderen en een korte uitleg tonen (“ReX plant route, etappes en highlights zonder campingovernachtingen”).
- `handleBevestigTempoBudget`: eis altijd sfeer + reisritme; eis `budgetNiveau` alleen als `campingOvernachtingen !== false`; pas de ReX-samenvatting aan (vermelding “zonder campings” of gekozen comfortniveau).
- Velden meenemen in `readiness/compleetheid`, review-samenvatting, budgetindicatie (geen budgetband als geen campings/budget), dashboardkosten, `SERVER_KEYS`/snapshot-hash in `app/api/reisplannen/share/[token]/route.ts` en `app/reisplanner/page.tsx`.
- `app/api/rex/route.ts`: sanitized profiel/prompt ondersteunt `campingOvernachtingen`:
  - **Ja**: campings verplicht per overnachtingsdag, comfort/budget sturen de keuzes.
  - **Nee**: geen `acsiCamping`/campingfaciliteiten forceren; route, etappes, highlights en overige voorzieningen plannen; geen campings in `reisvoorzieningen`.
- Review-modal toont “Campings: Ja/Nee” en alleen budgetregel bij Ja.

**Validatie**: Ja → zonder Budget/Comfort/Luxe geblokkeerd; Nee → bevestigen zonder budget lukt; gegenereerde planning bevat respectievelijk wel/geen campings; gedeelde sessie en reload behouden de keuze.

## 4 & 6. Samen genereren robuust maken + bij Gemini-crash blijven herstarten
**Oorzaak**
- `genereerVolledigeDagPlanning` in `app/reisplanner/page.tsx` retourneert stil bij `confirm`/`claim`-fouten en `PROFIEL_GE_CHANGED`/`VERSIE_CONFLICT`; de AI-retrylus is oneindig zonder zichtbare status en houdt de claim/hartslag vast.
- `ChatWizard` zet `isPlanningGenereren` in `finally` terug; bij verlies van claim of fout kan de gebruiker terugvallen in de wizard of blijft de andere browser op “generating” hangen.
- Claim takeover bestaat server-side (90s stale), maar de andere client probeert nooit opnieuw te claimen; claimer-crash blokkeert daardoor het quorum.

**Wijziging**
- **Server** (`app/api/reisplannen/share/[token]/route.ts`):
  - Voeg generation-actie `fail` toe (alleen claimer): zet status terug naar `idle`, wis claim/hartslag en bewaar optioneel `lastErrorAt`/foutcode.
  - `claim` bij `status === 'generating'` met verlopen hartslag: takeover toestaan (bestaand gedrag controleren/behouden); `heartbeat`-interval en stale-drempel op elkaar afstemmen.
  - `GET`/respons bevat generation-status zodat clients kunnen zien dat een claim is vrijgegeven of verlopen.
- **Page** (`genereerVolledigeDagPlanning`):
  - Confirm/claim in een retry-helper (3–5 pogingen, korte backoff) voor netwerk/`VERSIE_CONFLICT`/`PROFIEL_GE_CHANGED`: eerst `verversGedeeldeReis()`, opnieuw syncen/bevestigen en claimen; `AL_BEZIG` → wachten en opnieuw proberen; nooit stil terugkeren.
  - Hartslag elke 15s; bij `GEEN_CLAIM` de AI-loop stoppen en status “overgenomen” tonen (niet terug naar wizard).
  - AI-calls met per-poging timeout/AbortController; automatisch 3–4 pogingen met backoff (5xx/429/timeout/netwerk/ongeldige JSON). Daarna `fail`/`release` en foutstatus zetten.
  - Nieuwe state `generationError` + `onRetryGeneratie`-callback; volledige scherm blijft zichtbaar zolang `isPlanningGenereren || status==='generating' || generationError`.
- **ChatWizard**:
  - `toonGeneratieScherm` uitbreiden met `generationError`.
  - In de fullscreen ReX-live-reisverslagweergave een foutkaart tonen: “ReX kon de planning niet afronden” + **Opnieuw proberen**-knop (roept `onRetryGeneratie` aan) en status “ReX probeert het opnieuw…” tijdens automatische retries. Nooit automatisch terug naar `genereren_klaar` bij een AI-fout.
  - `handleStartGeneratie` reset foutstate vóór een nieuwe poging; bij claimverlies door andere tab de bestaande `generationInfo`-status volgen en bij `done` naar dashboard.
- Bepaal generation-timeout van `/api/rex` (bestaande maxDuration respecteren) en zorg dat de clienttimeout daarop is afgestemd.

**Validatie**
- Twee browsers: beide bevestigen, één claimt; AI-mock geeft eerst 2× HTTP 500/timeout en daarna succes → scherm blijft fullscreen, toont retry, eindigt in dashboard.
- Claimer sluit tab tijdens generatie: andere browser neemt na stale-drempel over of krijgt duidelijke wacht/retry-status; geen hangende wizard.
- Confirm/claim krijgt 409 door gelijktijdige presence-update → automatisch herstel zonder gebruiker actie.

## 5. Bellen: reizigers horen elkaar niet
**Oorzaak**: In `app/reisplanner/components/deelchat.tsx` worden `TrackSubscribed`/`TrackPublished`-events niet afgehandeld; er wordt nooit een remote audiotrack aan een `<audio>`-element gekoppeld. Daarnaast gebruikt de eerste verbinding een handmatige `createLocalAudioTrack` + `publishTrack` terwijl de mute-knop `setMicrophoneEnabled` gebruikt, wat dubbel/leeg kan werken.

**Wijziging**
- Voeg een verborgen audio-container (`ref`) toe en een helper die een `RemoteAudioTrack` attacht via `track.attach()` (audio, autoplay, playsInline, volume 1, `play().catch`), opgeslagen per track-SID.
- `RoomEvent.TrackSubscribed`: bij audio-track automatisch attach + afspelen; `TrackUnsubscribed` en disconnect/unmount: detach/remove.
- Bij `ParticipantConnected` bestaande remote audiopublicaties controleren en reeds gesubscribe tracks alsnog attachen.
- Na `room.connect` `await room.startAudio()` aanroepen (binnen user gesture) en bij geblokkeerde autoplay een “Tik om geluid aan te zetten”-melding/knop tonen.
- Gebruik `room.localParticipant.setMicrophoneEnabled(true)` als publicatiemethode (i.p.v. handmatige track + publishTrack) en laat `wisselGeluid` dezelfde track aan/uit zetten; controleer `MediaDevicesError`/permissie-fouten.
- Token-route `app/api/reisplannen/share/[token]/bel/route.ts`: unieke LiveKit-identity (`naam + clientId` of random suffix) met `name: naam` zodat gelijke displaynamen elkaar niet overschrijven; `canPublish`/`canSubscribe` behouden.
- Zorg dat `stopBel` alle audio-elementen en tracks opruimt en de bestaande unmount-guard blijft behouden.

**Validatie**: twee Chromium-contexts met fake media (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`): beide joinen dezelfde room, remote audio-elementen bestaan en zijn `paused === false`; mute-knop dooft track; disconnect ruimt audio op; token-route geeft unieke identities.

## 7. Meerdere bestemmingen (valideren = informeren + expliciet bevestigen, nooit blokkeren)
**Bestaand**: `multiCountryLijst` wordt al gevuld op de landkaarten (fly_drive forceert nu één land); server-prompt heeft al basisinstructies voor meerdere landen.

### 7.1 Selectie-UX
- Maak landkaarten multi-select voor **alle** reisstijlen (ook Fly & Drive); toon een genummerd cijfer-badge op de kaart (1, 2, 3) in plaats van alleen een vinkje: het nummer is de routevolgorde.
- Voeg een **geselecteerde-landenbalk** boven de kaarten toe met chips: `1 Frankrijk ↑ ↓ ×`, `2 Zwitserland ↑ ↓ ×`. Selectievolgorde = routevolgorde; gebruiker kan verplaatsen/verwijderen.
- Toon een teller: “2 landen geselecteerd · 14 nachten beschikbaar · ±3 nachten per land” (nachten pas tonen als bekend).
- Vrije-tekst “specifieke regio/stad” blijft optioneel; bij meerdere landen hint: “Regio’s worden per land door ReX voorgesteld”.

### 7.2 Spelregels: alleen waarschuwingen + verplichte bevestiging (geen blokkades)
Er worden **nooit** landen, aantallen of routes hard geblokkeerd. Alle onderstaande situaties leveren een nette, feitelijke waarschuwing op en maken een expliciete bevestiging verplicht voordat de gebruiker verder mag.
1. **Veel landen t.o.v. reisduur** (vanaf datumsstap): signaleer als `aantalLanden > 2` bij ≤ 7 nachten, `> 3` bij 8–13 nachten of `> 4` bij ≥ 14 nachten. Tekst bijv. “4 landen in 6 nachten is erg ambitieus; ReX plant kortere stops en meer reisdagen.”
2. **Weinig nachten per land**: signaleer als `totaalNachten < landen.length * 2` (“minder dan 2 nachten per land gemiddeld”) en adviseer 3 nachten per land. Geen blokkade.
3. **Aangrenzendheid / routecoherentie**:
   - Statische tabel `lib/landgrenzen.ts` met buurlanden voor de landen in `WORLD_DESTINATIONS` (Frankrijk–Zwitserland–Italië–Oostenrijk–Duitsland; Balkan-keten; Noorwegen–Zweden–Finland; ferry-verbindingen voor eilanden zoals VK/Ierland).
   - Niet-aangrenzend: waarschuwing “Frankrijk en Kroatië liggen niet aan elkaar; ReX plant extra doorreisdagen/veerboten in.”; eilanden: ferry-hint.
4. **Fly & Drive met meerdere landen**: toegestaan; waarschuwing “Bij meerdere landen met Fly & Drive is een one-way huurauto of extra vlucht nodig; bevestig dat je dit wilt.”
5. **Volgorde optimaliseren**: standaard selectievolgorde; knop “Sorteer logisch vanaf vertrekpunt” (nearest-neighbor op buurlanden) en handmatig herordenen. Nooit stil wijzigen na bevestiging.
6. **Nachtverdeling**: toon per land een richtindicatie op basis van gelijke verdeling (bijv. 2 landen/7 nachten: 4+3; 3 landen/10 nachten: 4+3+3); gebruik als hint in review en prompt.
7. **Tol/vignet & grensovergangen**: vaste kennisregels per land (Zwitserland/Oostenrijk vignet, Frankrijk tol, Slovenië/Kroatië vignet/tol) meenemen in de info, prompt en kostenraming.
8. **Start/eindpunt**: als het vertrekland ook geselecteerd is, behandel het als startland; vermijd heen-en-weer.

### 7.3 Verplichte bevestigingsflow bij meerlanden
- **Bestemmingsstap**: zodra ≥ 2 landen zijn geselecteerd, toon een informatiepaneel met:
  - de gekozen landen in routevolgorde;
  - alle relevante waarschuwingen (niet-aangrenzend, ferry, Fly & Drive-huur, tol/vignet);
  - een **verplichte checkbox**: “Ik begrijp de extra reistijd/kosten en bevestig deze landen en volgorde.”
  - `Bevestig bestemming →` is uitgeschakeld tot deze checkbox aan staat. Wijzigen van landen/volgorde reset de checkbox.
- **Datumsstap**: als door de gekozen periode een waarschuwing ontstaat (te veel landen / weinig nachten per land), toon de waarschuwing opnieuw met een **verplichte checkbox** “Ik begrijp dat er weinig nachten per land zijn; ReX plant kortere stops.” `Bevestig reisperiode →` uitgeschakeld tot bevestigd. Wijzigen van datums reset de checkbox.
- **Review-modal**: toon een samenvattingsblok “Landen & nachtverdeling” met de bevestigde volgorde en eventuele resterende waarschuwingen. Als er nog een niet-bevestigde waarschuwing is, toon de checkbox daar opnieuw en houd “Bevestig & start AI-reisplanning” uitgeschakeld tot aangevinkt.
- **Implementatie**: lokale state in `ChatWizard` (bijv. `meerlandenAkkoord` + `meerlandenAkkoordSleutel` van landen+nachten); niet in het gedeelde profiel opslaan als keuze, maar per gebruiker lokaal bevestigen (viewers en penhouder bevestigen ieder hun eigen stap). Bij gedeelde sync: wijziging van landen door penhouder reset de lokale bevestiging bij beide partijen.

### 7.4 AI-prompt & output
- Prompt in `app/api/rex/route.ts` uitbreiden met:
  - “Bezoek de geselecteerde landen in deze volgorde: 1) Frankrijk, 2) Zwitserland …”
  - “Plan logische grensovergangen; vermijd onnodig heen-en-weer; respecteer het totaal aantal dagen/nachten en de bevestigde waarschuwingen (bij weinig nachten: kortere stops).”
  - “Verdeel de dagen evenwichtig volgens de opgegeven nachtverdeling; elke dag hoort bij één land/regio; highlights en campings alleen binnen de geselecteerde landen.”
  - Tol/vignet- en ferryregels per land meenemen in `reisvoorzieningen`/dagbeschrijving.
- `dagPlanningsLijst`-dagen: voeg waar mogelijk een veld `land` toe (of leid af uit bestemming) zodat dashboard per dag het land kan tonen; behoud bestaande strikte landen-check voor highlights.
- `interessanteBezienswaardighedenKaart`: highlights naar verhouding van nachten over de landen verdelen.
- In review/dashboard: landen-chips en nachtverdeling tonen; bij meerlandenroute “Landen: 1. Frankrijk (4 nachten) → 2. Zwitserland (3 nachten)”.

### 7.5 Datamodel & sync
- `multiCountryLijst` blijft de ordered array; nachtverdeling afgeleid berekenen (niet persisteren tenzij nodig).
- Zorg dat `multiCountryLijst` in `KEUZE_VELDEN`, `SERVER_KEYS`, snapshot-hash en `gedeeldePayload` zit.
- Gedeeld plannen: volgorde/wijzigingen syncen via bestaande pen/presence; lokale bevestigingsstate blijft per browser.
- Bij `campingOvernachtingen === false`: ook in meerlandenplanning geen campings forceren.

### 7.6 Validatie & testscenario’s
- Zwitserland + Frankrijk: beide kaarten genummerd, chips 1/2, info + verplichte checkbox; daarna bevestigen mogelijk.
- 4 landen bij 6 nachten: waarschuwing + verplichte bevestiging (geen blokkade); 4 landen bij 14 nachten: korte info + verplichte bevestiging (bij ≥2 landen altijd bevestigen).
- Niet-aangrenzend (Frankrijk + Kroatië): waarschuwing + ferry-hint + verplichte checkbox; bevestigen daarna mogelijk.
- Fly & Drive: 2 landen selecteerbaar; waarschuwing over one-way huurauto/extra vlucht + verplichte bevestiging; geen blokkade.
- Volgorde wijzigen via pijltjes/verwijderen → bevestiging reset; prompt en review nemen nieuwe volgorde over.
- Gedeelde reis: penhouder wijzigt landen; viewer ziet dezelfde volgorde/chips en moet opnieuw bevestigen waar nodig; reload toont de waarschuwing opnieuw.
- Gegenereerde planning: landen in bevestigde volgorde, nachten verdeeld, logische grensovergangen, highlights verspreid over landen.

## Bestanden
- `app/reisplanner/components/chatwizard.tsx`
- `app/reisplanner/page.tsx`
- `app/api/reisplannen/share/[token]/route.ts`
- `app/api/reisplannen/share/[token]/bel/route.ts`
- `app/reisplanner/components/deelchat.tsx`
- `app/api/rex/route.ts`
- `app/reisplanner/components/reisdashboard.tsx` (labels/kosten bij geen campings/eigen auto)
- Eventueel nieuw: `lib/landgrenzen.ts` voor buurlanden-tabel.

## Uitvoeringsvolgorde (scope 1–7)
1. Bestemmingsvalidatie + eigen auto (kleine, geïsoleerde bugs).
2. Camping Ja/Nee + conditionele comfort/budget in UI, sync, snapshot en Gemini-prompt.
3. Bellen: remote audio attach + mic-toggle + unieke identity.
4. Generatie-robustheid: server `fail`/takeover, client retries/timeouts, fullscreen fout/retry-state.
5. Meerlanden: multi-select (incl. Fly & Drive), genummerde chips/volgorde, `lib/landgrenzen.ts`, waarschuwingen + verplichte bevestigingscheckboxes in bestemming/datums/review, prompt-nachtverdeling.
6. `npx tsc --noEmit` en gerichte tweebrowser-/API-regressietests (inclusief meerlanden- en bel-audiotest).

> **Scope**: punten 1–7 zijn implementatieklaar. Meerlanden bevat géén harde blokkades; alleen duidelijke waarschuwingen en verplichte expliciete bevestiging.

## Aandachtspunten
- `DEFAULT_PROFIL`/`ReisProfiel` uitbreiden met `eigen_auto`-gebruik en `campingOvernachtingen` standaard ongedefinieerd voor nieuwe reizen; bestaande opgeslagen reizen (zonder veld) behandelen als campings Ja.
- Bij `campingOvernachtingen === false` mogen dashboard-kosten, review-budgetindicatie en lege-state niet breken; overal guards toevoegen.
- Geen AI-call starten zonder quorum; bij retry nooit een tweede parallelle claim krijgen; release/fail idempotent houden.
- Bestaande `?start=1`, reiscode, voorbeeld-dashboard en gedeelde pen/chatflows niet breken.
