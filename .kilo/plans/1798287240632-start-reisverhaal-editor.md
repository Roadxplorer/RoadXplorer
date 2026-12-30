# Reisverhaal baseren op foto-EXIF/GPS (lokaal, opt-in)

## Doel

Het dagverhaal in **Start reisverhaal** primair baseren op de opnamedatum, -tijd en locatie uit de foto's van de gebruiker, met de geplande dagplanning alleen als fallback/aanvulling. Dit gebeurt volledig lokaal en alleen na expliciete opt-in.

## Besluiten (met gebruiker afgestemd)

- **Foto's leidend, planning fallback:** foto-EXIF-datum/tijd/locatie krijgen voorrang in het verhaal. Ontbrekende of onbruikbare fotogegevens worden aangevuld met de bestaande dagplanning; zonder fotometadata blijft het huidige planning-gebaseerde verhaal ongewijzigd.
- **Lokale GPS-verwerking:** GPS wordt lokaal gekoppeld aan de dichtstbijzijnde bekende plaats/stop uit de reis (binnen redelijke afstand, bijv. 30 km). Geen reverse-geocoding, geen externe geocoder en geen coördinaten naar derden.
- **Geen ruwe EXIF of exacte GPS bewaren:** lees EXIF alleen in het geheugen uit het originele bestand; bewaar uitsluitend afgeleide `genomenOp` (lokale datum/tijd zonder tijdzone) en een plaatsnaam/verwijzing naar een bekende dagstop. De opgeslagen foto-blob blijft EXIF-vrij zoals nu.
- **Expliciete opt-in per album (per dag), standaard uit:** bij het toevoegen van foto's staat een checkbox "Gebruik datum en locatie uit deze foto's voor dit verhaal" standaard **uit**. Alleen bij aanzetten wordt EXIF uitgelezen. Bij uitzetten worden afgeleide metadata verwijderd en valt het verhaal terug op de dagplanning.
- **Foto blijft in gekozen dag:** als EXIF-datum of -locatie niet bij de gekozen dag past, blijft de foto staan, volgt het verhaal de fotogegevens (leidend) en toont de editor een duidelijke mismatchmelding met optie om de foto naar de voorgestelde dag te verplaatsen of te verwijderen.
- **Bestaande foto's:** eerder toegevoegde en gemigreerde foto's hebben geen EXIF meer (die is bij upload verwijderd) en gebruiken de planning-fallback. Alleen nieuwe foto's die na het aanzetten van de opt-in worden toegevoegd, kunnen metadata leveren.
- **Geen upload / geen ruwe data naar AI:** foto's en EXIF blijven lokaal in IndexedDB. De AI-knop ontvangt alleen tekstuele feiten (datum/tijd/plaatsnaam, geen coördinaten, geen afbeeldingen).
- Maximaal 4 foto's per dag, geen audio/video; bestaande modal "Etappe bewerken" blijft functioneel.

## Juridische/privacy-uitgangspunten (risicobeperkend, geen juridische garantie)

- Lokale verwerking in de browser; geen serveropslag van foto's of EXIF.
- Alleen eigen foto's of foto's waarvoor de gebruiker toestemming heeft; duidelijke melding in de album-UI.
- Dataminimalisatie: alleen afgeleide datum/tijd + plaatsnaam/stop, geen exacte GPS-coördinaten, geen ruwe EXIF-bytes, geen oorspronkelijke bestandsnaam.
- Verwijderen van een foto verwijdert ook de afgeleide metadata; opt-out wist afgeleide metadata.
- Geen extra netwerkverzoek bij EXIF-verwerking; geen reverse-geocoding zonder aparte toestemming (nu buiten scope).

## Aanpak / taken

### 1. EXIF uitlezen en lokaal opslaan (`app/reisplanner/dagboek-opslag.ts`)

1. Voeg `exifr` (MIT, browser-compatibel) als dependency toe en importeer het alleen dynamisch in de clientmodule wanneer EXIF daadwerkelijk wordt uitgelezen (kleine initiële bundle; geen servergebruik).
2. Breid de types uit:
   - `DagboekFoto`: optioneel `genomenOp?: string` (`YYYY-MM-DDTHH:mm`, lokale cameratijd zonder tijdzone), `locatieNaam?: string`, `locatieDagIdx?: number | null`.
   - `DagboekItem`: `exifGebruik?: boolean` (per album/dag, standaard `false`; in localStorage-metadata opslaan).
   - `FotoRecord` in IndexedDB: bovengenoemde afgeleide velden optioneel; nooit ruwe EXIF/GPS-coördinaten opslaan.
3. Breid `voegDagboekFotosToe` uit met opties `{ exifGebruik?: boolean; dagen?: unknown[]; profiel?: unknown; huidigeDagIdx?: number }`:
   - Als `exifGebruik !== true`: geen `exifr`, geen EXIF-parse, geen afgeleide velden.
   - Als `true`: lees uit de originele `File` vóór canvas-verkleining alleen `DateTimeOriginal` (fallback `CreateDate` indien nodig) en GPS-lat/lng; valideer coördinaten; zet EXIF-datum om naar lokale `YYYY-MM-DDTHH:mm` zonder UTC-shift.
   - Bepaal de dichtstbijzijnde bekende plek uit de reis: alle dag-start/eindpunten, highlights, campings/accommodaties en vertrekpunt (naam + coördinaten, dagindex), via lokale haversine-afstand. Binnen bijv. 30 km: `locatieNaam` + `locatieDagIdx`; anders geen locatienaam (`undefined`/neutraal).
   - Bewaar alleen de afgeleide velden in het foto-record/state; de bestaande canvas-JPEG blijft EXIF-vrij en de exacte GPS wordt na het bepalen van de plaatsnaam niet bewaard.
   - Bij ontbrekende/onleesbare EXIF of GPS: foto gewoon opslaan zonder metadata; geen foutmelding die upload blokkeert (hooguit subtiele hint).
4. Voeg lokale opslaghelpers toe:
   - `wisExifGegevensVoorDag(reisSleutel, dagSleutel)`: verwijdert afgeleide metadata uit IDB-records/state bij opt-out.
   - `verplaatsDagboekFoto(fotoId, reisSleutel, nieuweDagSleutel, nieuweVolgorde)`: verplaatst een fotorecord naar een andere dag (respecteer max. 4 per dag; UI toont foutmelding als doel vol is).
   - Bestaande migratie/deletion blijft metadata meenemen; oude records zonder velden blijven geldig.

### 2. Verhaal- en matchlogica (`app/reisplanner/reisverhaal.ts`)

1. Breid `bouwDagVerhaal` uit met `fotos` (of afgeleide fotofeiten):
   - Haal uit de foto's van de dag alleen beschikbare feiten: opnamedatum, tijdstip, locatieNaam, aantal foto's; sorteer op `genomenOp`.
   - **Als fotogegevens aanwezig zijn:** openingszinnen gebaseerd op de foto's, met voorzichtige formuleringen zoals "Volgens de fotogegevens zijn de foto's gemaakt op 12 januari 2027, tussen 14:32 en 16:10, in de buurt van Langres." Geen beweringen over de beeldinhoud die niet uit metadata volgen; geen ruwe GPS tonen.
   - **Fallback per ontbrekend feit:** ontbreekt datum/tijd of locatie in de foto's, vul dat aan vanuit de dagplanning; ontbreken alle fotogegevens, gebruik exact de bestaande deterministische planningstekst als fallback.
   - Meerdere conflicterende fotodata/locaties: noem de verschillende bekende waarden feitelijk (geen willekeurige keuze verzinnen).
   - Houd lengte/taal en veilige datumformattering (geen UTC-verschuiving) consistent met de bestaande builder.
2. Voeg `bouwFotoMatch`/afgeleide matchinformatie toe:
   - Verwachtte dagdatum uit `dag.datum` of `profiel.startDatum + dagIndex`.
   - Signaleer datumafwijking en locatieafwijking (`locatieDagIdx` wijst naar andere dag); geef voorgestelde dagindex/-naam terug voor de "Verplaats naar..."-actie.
   - Het verhaal gebruikt altijd de fotogegevens (leidend), ook bij mismatch; de waarschuwing staat daarnaast in de UI.
3. Breid `bouwDagChips`/broninformatie uit met een bronlabel: "Foto's", "Foto's + planning" of "Planning"; optioneel datum/tijd/locatiechip alleen tonen als afgeleide metadata aanwezig is.

### 3. UI en integratie (`reisverhaal-modal.tsx`, `reisdashboard.tsx`)

1. Albumopt-in:
   - Voeg in het album een checkbox toe: "Gebruik datum en locatie uit deze foto's voor dit verhaal", standaard uit, gekoppeld aan `dagboek[dagSleutel].exifGebruik`.
   - Duidelijke uitleg: lokaal uitlezen, alleen afgeleide datum/tijd + bekende plaatsnaam, geen exacte GPS/ruwe EXIF, alleen eigen foto's of met toestemming; bestaande foto's zonder EXIF kunnen niet worden hersteld (opnieuw toevoegen na aanzetten).
   - Bij uitzetten: `wisExifGegevensVoorDag` aanroepen, checkbox bijwerken en auto-verhaal verversen.
2. Upload doorgeven:
   - Geef bij `voegDagboekFotosToe` vanuit zowel de nieuwe modal als de oude "Etappe bewerken"-modal `exifGebruik`, `dagen`, `profiel` en `huidigeDagIdx` mee; oude modal respecteert dezelfde daginstelling en toont dezelfde uitleg/checkbox of gebruikt de bestaande daginstelling.
   - Werk de fotostate/IDB-records bij met afgeleide metadata; alleen aanwezige metadata tonen.
3. Albumkaarten en waarschuwingen:
   - Toon per foto een compacte badge met opnamedatum/tijd en plaatsnaam als die zijn afgeleid.
   - Toon bij mismatch een duidelijke waarschuwing met de fotodatum/locatie versus de gekozen dag en knoppen "Verplaats naar [Dag X]" (indien eenduidig en doel < 4 foto's) en "Verwijderen"; de foto blijft standaard in de huidige dag staan.
4. Verhaal/automatisch bijwerken:
   - Geef `fotos` mee aan `bouwDagVerhaal`; maak `autoVerhaal` afhankelijk van de fotometadata (bijv. via stabiele signatuur, niet van dataURL's).
   - Bij `verhaalBron === 'auto'` opnieuw genereren na toevoegen/verwijderen/verplaatsen/opt-in-wijzigen; bij `gebruiker` of `ai` nooit automatisch overschrijven.
   - Bronbadge in de verhaalcard tonen (foto's/planning); bestaande bladzijde-flip, dagwissel en AI-knop blijven werken.
5. AI-knop:
   - Neem in de payload alleen gesaniteerde tekstuele `fotoFeiten` op (max. 4 regels met datum/tijd en plaatsnaam, geen coördinaten, geen EXIF, geen afbeeldingen) naast de bestaande dagcontext en huidig verhaal.
   - De prompt vertelt ReX: foto's leidend, planning fallback, geen nieuwe plaatsen/tijden/weer verzinnen.

### 4. AI-endpoint (`app/api/rex/route.ts`)

- Breid actie `dag_verhaal` uit met gesaniteerde `fotoFeiten` (stringlijst, lengtes begrenzen, geen coördinaten/afbeeldingen).
- Prompt: gebruik fotofeiten als primaire bron, dagplanning alleen als fallback; geen feiten toevoegen die niet in de JSON staan.
- Geen wijziging aan rate limiting/API-key; foutpad blijft huidige tekst behouden.

## Betrokken bestanden

- `package.json` / lockfile: `exifr` toevoegen.
- `app/reisplanner/dagboek-opslag.ts`: EXIF-parse, afgeleide metadata, opt-out opruimen, foto verplaatsen.
- `app/reisplanner/reisverhaal.ts`: foto-leidende verhaalbuilder, fallback, match/mismatch, bronlabels.
- `app/reisplanner/components/reisverhaal-modal.tsx`: opt-in, badges, mismatchwaarschuwing, verplaatsen, auto-verhaal dependencies, AI-payload.
- `app/reisplanner/components/reisdashboard.tsx`: uploadopties/state doorgeven; bestaande modal blijft compatibel.
- `app/api/rex/route.ts`: `fotoFeiten` sanitizer en prompt.

## Randgevallen en faalmodi

- Geen EXIF, gestripte EXIF (WhatsApp/social media), onbekend formaat of parsefout: foto opslaan zonder metadata; planning-fallback; geen blokkerende fout.
- GPS ontbreekt maar datum/tijd aanwezig: datum/tijd leidend; locatie uit planning fallback.
- GPS buiten alle bekende reisplaatsen (>30 km): geen verzonnen plaatsnaam; neutrale omschrijving ("onderweg") en alleen datum/tijd indien aanwezig.
- Meerdere foto's met verschillende datums/locaties: alle bekende waarden feitelijk noemen; mismatchwaarschuwing tonen.
- Verkeerde cameraklok/tijdzone: gebruik EXIF zoals vastgelegd, toon mismatch; geen UTC-verschuiving; nooit gebruikerstekst overschrijven.
- Opt-in staat uit: EXIF-parser niet aanroepen; geen metadata naar AI/PDF; bestaande foto's vallen terug op planning.
- Doel-dag bij verplaatsen heeft al 4 foto's: verplaatsing weigeren met melding.
- IndexedDB niet beschikbaar/quota: bestaande foutafhandeling behouden; geen upload-fallback.
- Bestaande gemigreerde foto's en oude localStorage-data: geen metadata verwacht; blijven werken.

## Validatie

1. `npx tsc --noEmit`; gerichte ESLint op gewijzigde bestanden (geen nieuwe fouten in nieuwe modules).
2. Met JPEG-fixtures met EXIF/GPS (en fixtures zonder EXIF):
   - Opt-in uit: geen parse, geen metadata in IDB/localStorage/state, fallbackverhaal.
   - Opt-in aan: datum/tijd en dichtstbijzijnde bekende plaatsnaam worden lokaal opgeslagen; exacte GPS/ruwe EXIF staan niet in IDB-record, blob of localStorage; foto-blob is JPEG zonder EXIF.
   - Foto op andere datum/locatie dan gekozen dag: foto blijft staan, mismatchwaarschuwing verschijnt, verhaal volgt fotofeiten, verplaatsen naar voorgestelde dag werkt en respecteert max. 4.
   - Verhaal zonder foto-EXIF gebruikt bestaande planningstekst; met foto-EXIF leidt fotodatum/tijd/locatie de tekst en vult planning alleen ontbrekende velden aan.
   - Auto-verhaal update na toevoegen/verwijderen/opt-out; handmatige/AI-tekst blijft behouden.
   - AI-request bevat alleen tekst (geen dataURL/afbeelding/coördinaten/ruwe EXIF); foutpad behoudt huidige tekst.
   - Verwijderen van foto verwijdert IDB-record en afgeleide metadata; oude gemigreerde foto's blijven werken.
3. Handmatige UI-check op smalle viewport en bestaande "Etappe bewerken"-modal; geen extra netwerkverzoeken bij EXIF-verwerking.
