# Generatie Quorum & Server Lock Plan

## Doel
Eén AI-call garanderen bij generatie van de reisplanning in gedeelde modus, met quorum-bevestiging bij de laatste wizard-stap en server-side lock om race conditions te voorkomen.

## Huidige problemen
- Twee gebruikers kunnen gelijktijdig op "Genereer" klikken → 2 AI calls
- Geen centrale staat van wie er al bevestigd heeft
- Geen detectie van botsingen bij stap-saves (knipperen door autosave)
- Geen quorum-eis voor generatie bij gedeelde reizen
- Geen takeover-mechanisme als generator tab stopt

## Architecturale onderdelen

### 1. Server-owned `_generationState` in plan_data
Toevoegen aan `reisplannen` tabel (of bestaand `_activity`-patroon):

```typescript
_generationState: {
  status: 'idle' | 'generating' | 'done',     // huidige status
  confirmedBy: string[],                      // namen van gebruikers die bevestigd hebben
  snapshotHash: string,                       // hash van profielstand bij claim
  generatedAt: string | null,                 // wanneer klaar
  claimedBy: string | null,                   // welke tab er aan het genereren is
}
```

- Bij elke save van een wizard-stap: hash berekenen van de relevante velden
- De `confirmedBy` array bevat namen van gebruikers die op "Bevestig genereren" hebben geklikt
- `snapshotHash` is een canonical JSON hash van de profielvelden die van belang zijn voor de route (zie `SERVER_KEYS` in share-route)

### 2. Per-stap draft state & Bevestigen

**Werking:**
- Elke wizard-stap heeft lokale state (veldsgewijzigd door de gebruiker)
- De knop toont "Bevestigen" in plaats van "Opslaan"
- Bij klikken op "Bevestigen": waarden worden naar server verstuurd als `presenceOnly: false` maar met `plan_data` subset die alleen de gewijzigde stappen bevat
- Server mergt deze in `plan_data` en update `_generationState.confirmedBy`

**Stappen (roulatie):**
1. Eerste implementatie: `gezelschap` + `datums` (waar nu het meest knipperen)
2. Vervolgens: `bestemming_sfeer`
3. Daarna: `tempo_budget` + `voertuig_keuze`
4. Ten slotte: `overzicht_afronding` (de laatste stap)

**Mismatch-notificatie (Zonder blokkeren):**
- Wanneer een gebruiker bevestigt een veld dat een reisgenoot <60s eerder bevestigde:
- Server stuurt back: `{ oudeWaarde, nieuweWaarde, veldLabel }`
- UI toont kleine chip: `"Let op: Stan had net andere datums bevestigd — jouw keuze staat actief"`
- De nieuwe waarde wordt wél overgenomen (blokkerend niet), maar gebruiker krijgt inzicht

### 3. Generatie zonder dubbele AI-call

**Stroom bij klikken op "Genereer planning" (stap `overzicht_afronding`):**

1. Client berekent `snapshotHash` van huidige `profiel` (alleen velden die AI-input beïnvloeden, niet username/PII)
2. POST naar `/api/reisplannen/share/[token]` met body:
   ```json
   {
     "actie": "claim_generatie",
     "snapshotHash": "...",
     "editedBy": "...",
     "stap": "overzicht_afronding"
   }
   ```
3. Server checkt:
   - Of alle `_participants` die `startedAt` hebben → `confirmedBy` lengte >= aantal gestarte deelnemers (of 1 bij solo)
   - Of `snapshotHash` overeenkomt met huidige profiel-stand (bescherming tegen grijpende wijzigingen)
   - Of er al iemand bezig is (`_generationStatus === 'generating'`)
4. Als quorum gecheckt is en slot vrij:
   - Eén tab krijgt de claim via `pg_advisory_lock` of in-memory Map met `SET NX`
   - Die tab roept `/api/rex` aan (bestaande `genereer_plan` actie)
   - Andere tabs zien status "Stan genereert de route…" en roepen NIET af
5. Als quorum **niet** gecheckt is:
   - Toon: "Wacht op bevestiging van reisgenoot..." of "Alleen genereren (solo)"
   - Blokkeren niet, hint wel tonen

**Eén klik = één AI-call:**
- De claim is bindend: `claimedBy` + `snapshotHash` worden opgeslagen
- Tweede klikker krijgt antwoord: `"Al bezig door Stan — hopelijk klaar over 10s"` of `"Profiel is veranderd, nieuwe bevestiging vereist"`
- Opnieuw genereren na profiewijziging vraagt nieuwe quorumronde

### 4. Veiligheidskleppen (90s hartslag + takeover)

**Hartslag (heartbeat):**
- Terwijl een tab aan het genereren is, stuurt deze elke 30s een `POST /api/reisplannen/share/[token]` met:
  ```json
  {
    "presenceOnly": true,
    "participant": "JouwNaam",
    "startRequested": false,
    "beginNu": false,
    "stap": "overzicht_afronding"
  }
  ```
- Server update `_lastSeenAt` voor die deelnemer

**Overname na 90s stilte:**
- Als geen heartbeat ontvangen in 90s:
- Andere actieve tabs mogen proberen de claim te veroveren
- Server releaseert lock en zet `status: 'idle'`
- Overnemende tab start nieuwe quorumronde

**Dashboard-knoppen respecteren state:**
- De 3 genereer-knoppen in het dashboard zijn uitgeschakeld tijdens `status: 'generating'` of terwijl er op `Bevestigen` wachten
- Kijkers (`view`-role) krijgen geen bevestigknop

### 5. Roll-out volgorde

1. **Fase 1:** `_generationState` toevoegen aan share POST, basis lock mechanismen
2. **Fase 2:** Per-stap `Bevestigen` voor `gezelschap` + `datums` met mismatch-meldingen
3. **Fase 3:** `Bevestigen` voor overige stappen (`bestemming_sfeer`, `tempo_budget`, `voertuig_keuze`)
4. **Fase 4:** Quorum + single AI-call flow bij `overzicht_afronding`
5. **Fase 5:** 90s takeover + hartslag

### 6. Validatie

- Geen 2 gelijktijdige AI calls (getest met 2 tabs tegelijk klikken)
- Quorum vereist voor >1 deelnemer, solo werkt direct
- Mismatch melding verschijnt bij <60s overlap, geen block
- Na 90s zonder heartbeat: volgende tab kan overnemen
- View-only modus: geen generatie-knop, geen conflict

### 7. Risico's & mitigatie

| Risico | mitigatie |
|--------|-----------|
| Lock mislukt (crash) | Fallback naar in-memory Map met TTL; lock altijd releasen in `after()` |
| SnapshotHash mismatch door rounding | Alleen hashen van expliciete velden, geen rounding/format |
| Oneindige wachtrij bij quorum | Tijd-naar-timeout na 5 minuten: "Forceer generatie" knop |
| View-only gebruikers verwarring | UITLIJK: `share_role: 'view'` → geen knop, uitleg tekst |

### 8. API-wijzigingen (share-route POST)

Nieuw lichaam bij `actie: 'claim_generatie'`:
- `snapshotHash`: string (kanonical hash)
- `editedBy`: string (naam van bevestigende gebruiker)
- `stap`: string (eerst `overzicht_afronding`, later andere stappen)

Nieuw antwoordindelingen:
- `{ success: true, generationId: "..." }` → client kan nu genereren
- `{ success: false, fout: "Wacht op bevestiging van..." }` → toon hint
- `{ success: false, fout: "Al bezig door Stan" }` → andere tab aan het werk
- `{ success: false, fout: "Profiel is veranderd, nieuwe bevestiging vereist" }` → herhaal quorumronde

### 9. Best practice: server-side diff voor velden die AI-input beïnvloeden

De `SERVER_KEYS` set in share-route al bevatten bijna alle relevante velden. Voor de `snapshotHash` hoeven alleen dezevelden mee te gaan die daadwerkelijk de route beïnvloeden:
- `bestemming`, `vertrekLocatie`, `aankomstLocatie`, `totaalNachten`
- `gekozenRouteOptie`, `voertuigType`, `gekozenHuurVoertuig`
- `sfeer`, `reisritme`, `campingVoorkeur`, `tolwegenVoorkeur`
- `aantalPersonen`, `aantalKinderen`, `huisdierenMee`
- `specifiekeInteresses`, `budgetNiveau`
- `maxRijUrenHeenreis`, `maxRijUrenOpBestemming`

Deze worden gehasht (canoniek gesorteerd) om `snapshotHash` te vormen.