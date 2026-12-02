import { NextResponse } from 'next/server';

export const maxDuration = 300;

// Haversine formula voor afstand tussen twee coordinaten (in km)
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Straal van de aarde in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function vraagGeminiMetFallback(apiKey: string, payload: any) {
  // Meest actuele en betrouwbare Gemini modellen met automatische fallback
  const modellen = [
    'gemini-2.5-flash',
    'gemini-1.5-flash',
    'gemini-2.0-flash',
    'gemini-3.5-flash-lite',
  ];

  let laatsteFout = 'Onbekende fout bij Gemini API';

  for (const model of modellen) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        return data;
      }

      laatsteFout = data.error?.message || `HTTP ${res.status}`;
      console.warn(`Model ${model} niet beschikbaar (${res.status}), probeer volgend model...`);
    } catch (err: any) {
      laatsteFout = err.message;
    }
  }

  throw new Error(laatsteFout);
}

function parseJSONSafe(text: string) {
  try {
    return JSON.parse(text);
  } catch (err1) {
    try {
      const cleaned = text
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      return JSON.parse(cleaned);
    } catch (err2) {
      throw new Error(`Kon JSON niet parsen: ${err1 instanceof Error ? err1.message : 'Onbekende fout'}`);
    }
  }
}

// Prefer authentic Wikipedia images and retain the AI-provided image as fallback.
// Results are cached by name and fetched with limited concurrency.

const FOTO_CACHE = new Map<string, string>();

interface WikipediaSummary {
  originalimage?: { source?: string };
  thumbnail?: { source?: string };
}

function optimaliseerUnsplashFoto(foto: unknown): string | undefined {
  if (typeof foto !== 'string' || !foto.trim()) return undefined;
  if (/picsum\.photos|photo-1506744038136-46273834b3fb/i.test(foto)) return undefined;
  const vraagteken = foto.indexOf('?');
  const basis = vraagteken < 0 ? foto : foto.slice(0, vraagteken);
  if (!/^https:\/\/images\.unsplash\.com\//i.test(basis)) return foto;

  const parameters = new URLSearchParams(vraagteken < 0 ? '' : foto.slice(vraagteken + 1));
  parameters.set('auto', 'format');
  parameters.set('fit', 'crop');
  parameters.set('w', '1600');
  parameters.set('q', '85');
  return `${basis}?${parameters.toString()}`;
}

// Prefer the original photo and fall back to Wikimedia's official thumbnail.
async function wikipediaFoto(naam: string): Promise<string | null> {
  const key = (naam || '').trim().toLowerCase();
  if (!key) return null;
  if (FOTO_CACHE.has(key)) return FOTO_CACHE.get(key)!;

  const cleaned = key
    .replace(/\s*\(.*?\)\s*/g, ' ') // haakjes-inhoud zoals "(UNESCO)" weglaten
    .replace(/\s+/g, ' ')
    .trim();
  const candidates = cleaned ? [cleaned, key] : [key];

  for (const kandidaat of candidates) {
    for (const wiki of ['nl', 'en']) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1500);
        const res = await fetch(
          `https://${wiki}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(kandidaat)}`,
          {
            signal: controller.signal,
            headers: {
              // Wikimedia vereist een beschrijvende User-Agent.
              'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
              Accept: 'application/json',
            },
          }
        );
        clearTimeout(timer);
        if (res.ok) {
          const data: WikipediaSummary = await res.json();
          const src = data.originalimage?.source || data.thumbnail?.source;
          if (src) {
            FOTO_CACHE.set(key, src);
            return src;
          }
        }
      } catch {
        // volgende kandidaat/taal proberen
      }
    }
  }
  return null;
}

// Beperkte-concurrency map ( voorkomt rate-limits bij vele Wikipedia-calls ).
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: workerCount }).map(async () => {
    while (cursor < items.length) {
      const current = cursor++;
      results[current] = await fn(items[current]);
    }
  });
  await Promise.all(workers);
  return results;
}

// Enrich highlights with real photos without introducing random placeholders.
async function verrijkHighlightsMetFoto(highlights: any[]): Promise<any[]> {
  if (!Array.isArray(highlights)) return highlights;
  return mapLimit(highlights, 10, async (h) => {
    const naam = h?.naam || h?.titel || '';
    const wiki = await wikipediaFoto(naam);
    return { ...h, foto: wiki || optimaliseerUnsplashFoto(h?.foto) };
  });
}

// Enrich daily stops with real photos and keep provided images at display quality.
async function verrijkDagenMetFoto(dagLijst: any[]): Promise<any[]> {
  if (!Array.isArray(dagLijst)) return dagLijst;
  return mapLimit(dagLijst, 10, async (dag) => {
    const naam = dag?.eindpunt || dag?.titel || dag?.startpunt || '';
    const wiki = await wikipediaFoto(naam);
    return {
      ...dag,
      foto: wiki || optimaliseerUnsplashFoto(dag?.foto),
      extraHighlights: Array.isArray(dag?.extraHighlights)
        ? dag.extraHighlights.map((eh: any) => ({
            ...eh,
            foto: optimaliseerUnsplashFoto(eh?.foto),
          }))
        : dag?.extraHighlights,
    };
  });
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, fout: 'GEMINI_API_KEY ontbreekt in Environment Variables.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const aantalDagen = Number(profiel?.totaalNachten) || 7;
      const routeStijl = profiel?.gekozenRouteOptie || 'De Natuur & Scenic Route';
      
      const vertrek = profiel?.vertrekLocatie || 'Nederland (Utrecht)';
      const aankomst = profiel?.aankomstLocatie || profiel?.bestemming || 'Noorwegen';
      const bestemming = profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const isMultiCountry = (profiel?.multiCountryLijst?.length > 1) || landen.includes(',') || landen.includes('&');
      const isFlyDrive = profiel?.reisStijl === 'fly_drive' || profiel?.voertuigType === 'fly_drive';
      const introRegio = isFlyDrive
        ? `van ${aankomst} naar ${vertrek} via ${landen} (Fly & Drive: vlieg naar ${aankomst}, huur camper ter plekke, retour vanaf ${vertrek})`
        : `van ${vertrek} naar ${landen}`;

      const sfeer = Array.isArray(profiel?.sfeer) ? profiel.sfeer.join(', ') : (profiel?.sfeer || 'Natuur & Vrijheid');
      const isSteden = sfeer.toLowerCase().includes('stad') || sfeer.toLowerCase().includes('cultuur');
      const isNatuur = sfeer.toLowerCase().includes('natuur') || sfeer.toLowerCase().includes('off-grid') || sfeer.toLowerCase().includes('hike');

      const voertuigType = profiel?.voertuigType || 'Camper';
      const huurTitel = profiel?.gekozenHuurVoertuig?.title || '';
      const voertuigLengte = profiel?.gekozenHuurVoertuig?.lengte || profiel?.lengteMeter || 6.0;
      const voertuigHoogte = profiel?.hoogteMeter || 2.8;
      const isCaravan = voertuigType.includes('caravan');
      const totaalReizigers = (Number(profiel?.aantalPersonen) || 2) + (Number(profiel?.aantalKinderen) || 0);

      const maxRijHeen = profiel?.maxRijUrenHeenreis || 6;
      const maxRijLokaal = profiel?.maxRijUrenOpBestemming || 2.5;

      const voertuigBeschrijving = huurTitel 
        ? `${huurTitel} (Lengte ca. ${voertuigLengte}m, geschikt voor ${totaalReizigers} personen)`
        : `${isCaravan ? 'Caravan achter auto' : 'Camper'} (Lengte: ${voertuigLengte}m, Hoogte: ${voertuigHoogte}m, ${totaalReizigers} pers.)`;

      const camperErvaring = profiel?.camperErvaring || 'Ervaren';
      const reisritme = profiel?.reisritme || 'Evenwichtig tempo (afwisselend reizen en rustdagen)';
      const campingVoorkeur = profiel?.campingVoorkeur || 'Kwaliteitscampings met goede faciliteiten';
      const tolwegenVoorkeur = profiel?.tolwegenVoorkeur || 'Snelste en meest comfortabele route';
      const interesses = Array.isArray(profiel?.specifiekeInteresses) && profiel.specifiekeInteresses.length > 0
        ? profiel.specifiekeInteresses.join(', ')
        : 'Panoramische natuur, lokale cultuur & ontspannen kamperen';
      const specifiekeWensen = (profiel?.specifiekeWensen || '').toString().trim() || 'Geen extra specifieke wensen opgegeven';

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een ultra-realistische, zeer gedetailleerde en complete dag-tot-dag camper reisplanning van exact ${aantalDagen} dagen ${introRegio} voor ${profiel.username || 'de reiziger'}.

BELANGRIJK: NIETS VERZINNEN. ALLE PLAATSNAMEN, WEGEN, BEZIENSWAARDIGHEDEN, WANDELROUTES EN CAMPINGS MOETEN ECHT BESTAAN IN DE WERKELIJKHEID MET REËLE AFSTANDEN EN (ZO GOED MOGELIJK) REËLE COÖRDINATEN.

${isMultiCountry ? `MULTI-COUNTRY ROUTE INSTRUCTIE:
De reiziger bezoekt meerdere landen: ${landen}.
Stippel een aaneengesloten, logische camperroute uit die deze landen soepel met elkaar verbindt. Houd rekening met reële grensovergangen, tolwegen/vignetten (zoals in Oostenrijk/Zwitserland) en zorg dat de ${aantalDagen} dagen evenwichtig verdeeld worden over de etappes in deze landen.` : `BESTEMMING: ${bestemming}`}

GEKOZEN ROUTESTIJL & SFEER:
- Stijl: ${routeStijl}
- Sfeervoorkeuren: ${sfeer}
- Interesses van het gezelschap: ${interesses}
- Specifieke wensen/must-sees van de reiziger: ${specifiekeWensen}
- Camper-ervaring: ${camperErvaring} ${camperErvaring.toLowerCase().includes('beginner') ? '(LET OP: Reiziger is beginner met camper/caravan! Vermijd krappe haarspeldbochten, extreem steile passen en kies campings met ruime inrij-plaatsen).' : '(Ervaren bestuurder: panoramische bergpassen en binnendoorroutes zijn welkom).'}
- Gewenst reisritme: ${reisritme} ${reisritme.toLowerCase().includes('rustig') ? '(LET OP: Rustig tempo gewenst! Plan waar logisch 2 opeenvolgende nachten op dezelfde camping zodat een dag een rustige lokale verkenningsdag wordt met weinig kilometers).' : ''}
- Campingvoorkeur: ${campingVoorkeur}
- Tolwegenvoorkeur: ${tolwegenVoorkeur}
${isSteden ? '- De reiziger heeft voorkeur voor steden/cultuur: kies overnachtingen en camperparkings die goed bereikbaar zijn voor stadsbezoeken, met P+R of openbaar vervoer naar het centrum.' : ''}
${isNatuur ? '- De reiziger houdt van natuur en off-grid: kies campings aan meren, rivieren, bergen en panoramische natuurparken. **Belangrijk: plan per dag minimaal TWEE actieve wandelingen/natuurwandelingen met realistische wandeltijden (bijv. 1.5-3 uur per wandeling), niet alleen korte stops.**' : ''}

REISGEZELSCHAP & VOERTUIG:
- Reizigers: ${profiel.gezelschap || 'Gezin / Stel'} (${totaalReizigers} personen ${profiel.aantalKinderen ? `inclusief ${profiel.aantalKinderen} kinderen` : ''})
- Huisdieren: ${profiel.huisdierenMee ? 'Ja (alle geselecteerde campings MOETEN honden/huisdieren toelaten)' : 'Nee'}
- Vervoermiddel: ${voertuigBeschrijving}
- Max rij-uren per dag tijdens doorreis/heenreis: ${isFlyDrive ? 'Geen — vliegtuig & Drive, start direct op bestemming' : `maximaal ${maxRijHeen} uur`}.
- Max rij-uren per dag op bestemming: maximaal ${maxRijLokaal} uur.
- Budgetniveau: ${profiel.budgetNiveau || 'Comfort'}

STRIKTE EISEN VOOR RIJKE OUTPUT:
1. Exact ${aantalDagen} opeenvolgende dagen in "dagPlanningsLijst". Dag 1 start in ${isFlyDrive ? aankomst : vertrek}. Eindpunt is ${isFlyDrive ? vertrek : landen}.
2. Reële afstanden in kilometers en reële camper-reistijden in uren (campers rijden gemiddeld 75-90 km/u op hoofdwegen).
3. Echte campings ${isFlyDrive ? 'en camperparken ter plekke' : '(liefst ACSI of bekende campings)'} met bestaande namen.
4. Echte wandelroutes met naam, reële afstand (km) en wandeltijd in uren/minuten.
5. Verwerk de specifieke wensen/must-sees van de reiziger expliciet in de juiste dag(en) en in de highlights.
6. PER DAG: voeg in "extraHighlights" minimaal 2 tot 4 concrete, ECHTE bezienswaardigheden/stops/viewpoints toe die bij die dag/etappe horen (naam + korte beschrijving + categorie). Voeg per highlight een realistische "bezoektijd" (bijv. "30 min", "1 uur", "1.5 uur") toe die aangeeft hoeveel tijd een camperreiziger daar realistisch spendeert.
7. PER DAG: voeg minimaal TWEE "wandeling" objecten toe (elke dag heeft twee wandelroutes met naam, afstand in km, duur in uren/minuten, intensiteit en wandeltijd). Variëer tussen eenvoudige en uitdagende routes.
8. In "interessanteBezienswaardighedenKaart": genereer minimaal 20 (liefst 20-30) ECHTE highlights/sights langs de hele route met ECHTE GPS lat en lng coördinaten, verspreid over alle dagen/regio's. Vul "aanbevolenDag" in (dagnummer). STRICT: alle highlights MOETEN liggen in het land(en) dat de reiziger heeft gekozen (${landen}). Geen enkele highlight buiten de gekozen bestemming/landen. Verifieer dat elke GPS-coördinaat binnen de grenzen van de gekozen land(en) valt.
9. Maak beschrijvingen concreet en nuttig (waarom bijzonder, wat te doen/zien), niet vaag.
10. MATCH SCORE BEREKENING (per voertuig in "intelligenteVoertuigen"): Baseer de matchPct (0-100) op de reisinput:
     - Aantal personen: voertuig moet comfortabel passen bij ${totaalReizigers} personen (te klein = lagere score).
     - Stedentrip vs natuur: grote campers (>7m) krijgen lagere score bij stad/cultuur routes; compacte voertuigen hoger.
     - Natuur & off-grid: voertuigen met zonnepaneel/offgrid krijgen hogere score bij natuur & avontuur sfeer.
     - Comfortniveau: premium voertuigen hoger bij comfortbudget, eenvoudigere bij laag budget.
     - Voertuig moet realistisch rijbaar zijn op de geplande route (bergpassen, smalle wegen, campings).

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "persoonlijkeFeedback": "Inspirerend, warm en deskundig advies van ReX aan ${profiel.username || 'de reiziger'} over de route door ${landen}, specifiek afgestemd op jullie ${voertuigBeschrijving}, wensen en interesses.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "datum": "do 14 aug",
      "titel": "Plaats A → Plaats B (Routeomschrijving)",
      "startpunt": "Plaats A",
      "eindpunt": "Plaats B",
      "beschrijving": "Rijke beschrijving van de etappe, landschappen en wat je onderweg tegenkomt.",
      "ochtendActiviteit": "Concreet ochtendprogramma met vertrek en tussenstops.",
      "middagActiviteit": "Middagprogramma met aankomst en bezichtigingen.",
      "extraHighlights": [
        { "naam": "Echte bezienswaardigheid/stop", "categorie": "Natuur|Uitzicht|Cultuur|Wandeling|Waterval|Dorp", "beschrijving": "Waarom deze stop de moeite waard is.", "bezoektijd": "1 uur" }
      ],
      "wandeling": [
        {
          "naam": "Echte wandelroute of trail",
          "duur": "2 uur",
          "afstandKm": 5.2,
          "intensiteit": "Eenvoudig • Goed begaanbare paden",
          "wandeltijd": "2 uur"
        },
        {
          "naam": "Alternatieve wandelroute",
          "duur": "3 uur",
          "afstandKm": 8.5,
          "intensiteit": "Gemiddeld • Enkele stijgingen",
          "wandeltijd": "3 uur"
        }
      ],
      "rijUren": 3.5,
      "rijAfstandKm": 260,
      "acsiCamping": {
        "naam": "Bestaande Campingnaam",
        "kenmerk": "Geschikt voor ${isCaravan ? 'caravan' : 'camper'} • kernvoorzieningen",
        "affiliateUrl": "https://www.acsi.eu"
      }
    }
  ],
  "interessanteBezienswaardighedenKaart": [
    {
      "id": "spot-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Cultuur & Historie|Uitzichtpunt|Wandeling|Stad/Dorp",
      "lat": 60.1234,
      "lng": 6.5678,
      "beschrijving": "Beknopte, aantrekkelijke beschrijving van deze bezienswaardigheid.",
      "foto": "",
      "aanbevolenDag": 1,
      "bezoektijd": "1 uur"
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          maxOutputTokens: 65536,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);

      // Valideer: alle highlights moeten in het gekozen land(en) liggen.
      const gekozenLanden = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlights = (parsed.interessanteBezienswaardighedenKaart || []).filter((h: any) => {
        if (!h || typeof h.lat !== 'number' || typeof h.lng !== 'number') return false;
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        // Verwijder highlights die expliciet een NIET-gekozen land noemen
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLanden.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      // Zorg dat elke dag minimaal 2 wandelingen heeft
      const dagenMetWandelingen = (parsed.dagPlanningsLijst || []).map((dag: any) => {
        const wandelingen = Array.isArray(dag.wandeling) ? dag.wandeling : (dag.wandeling ? [dag.wandeling] : []);
        if (wandelingen.length < 2) {
          while (wandelingen.length < 2) {
            wandelingen.push({
              naam: wandelingen.length > 0 ? `Alternatieve wandeling ${wandelingen.length + 1}` : 'Natuurwandeling',
              duur: '2 uur',
              afstandKm: 5,
              intensiteit: 'Eenvoudig',
              wandeltijd: '2 uur'
            });
          }
        }
        return { ...dag, wandeling: wandelingen.length > 0 ? wandelingen : null };
      });

      const [dagen, highlights] = await Promise.all([
        verrijkDagenMetFoto(dagenMetWandelingen),
        verrijkHighlightsMetFoto(gefilterdeHighlights),
      ]);

      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoonlijkeFeedback || '',
        dagPlanningsLijst: dagen,
        interessanteBezienswaardighedenKaart: highlights,
      });
    }

    if (actie === 'haal_bezienswaardigheden') {
      const bestemming = body.bestemming || profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een complete, gevarieerde en inspirerende lijst van 25 tot 35 ECHTE, bekende én verborgen bezienswaardigheden, stops en natuurwonderen in ${landen}.
Denk aan: spectaculaire watervallen, bergpassen, panoramische uitzichtpunten, fjorden, nationale parken, gletsjers, wandelroutes, historische dorpen/steden en unieke camperstops.

STRICT: Alle bezienswaardigheden MOETEN liggen in ${landen}. Geen enkele locatie buiten deze land(en).

BELANGRIJK: NIETS VERZINNEN. Alle locaties moeten echt bestaan met nauwkeurige GPS lat en lng coördinaten.
Geef per bezienswaardigheid een concrete beschrijving van 1-2 zinnen over waarom een camperreiziger hier moet stoppen.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "bestemming": "${bestemming}",
  "totaalGevonden": 30,
  "highlights": [
    {
      "id": "hl-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Uitzichtpunt|Wandeling|Cultuur & Historie|Fjord & Kust|Bergpas",
      "lat": 60.1234,
      "lng": 6.5678,
      "beschrijving": "Beknopte, aantrekkelijke beschrijving van deze bezienswaardigheid.",
      "foto": "",
      "regio": "Naam van regio of vallei",
      "geschatteTijdUur": 1.5,
      "kindvriendelijk": true
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          maxOutputTokens: 65536,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);

      // Valideer: alle highlights moeten in het gekozen land(en) liggen.
      const gekozenLandenHb = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlightsHb = (parsed.highlights || []).filter((h: any) => {
        if (!h || typeof h.lat !== 'number' || typeof h.lng !== 'number') return false;
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLandenHb.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      return NextResponse.json({
        success: true,
        bestemming: parsed.bestemming || bestemming,
        highlights: await verrijkHighlightsMetFoto(gefilterdeHighlightsHb),
      });
    }

    if (actie === 'herbereken_route') {
      const { dagPlanningsLijst, geselecteerdeHighlights, bestemming, vertrekLocatie } = body;
      const aantalDagen = dagPlanningsLijst?.length || 7;

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en route-architect van RoadXplorer.
De camperreiziger heeft extra bezienswaardigheden geselecteerd voor de reis van ${vertrekLocatie || 'Utrecht'} naar ${bestemming || 'Noorwegen'}.

NIEUWE / GESELECTEERDE BEZIENSWAARDIGHEDEN:
${JSON.stringify(geselecteerdeHighlights || [])}

HUIDIGE DAGPLANNING (${aantalDagen} dagen):
${JSON.stringify(dagPlanningsLijst || [])}

OPDRACHT:
Herbereken en herstructureer de dagplanning van exact ${aantalDagen} dagen zodanig dat:
1. De nieuw gekozen bezienswaardigheden logisch en geografisch optimaal worden ingepland in de opeenvolgende etappes, zonder onlogische omwegen.
2. De route blijft een vloeiend aaneengesloten geheel (startpunt van dag N+1 sluit aan op eindpunt van dag N).
3. De afstanden (rijAfstandKm) en reistijden (rijUren) worden realistisch geactualiseerd voor campers.
4. Ochtendactiviteit en middagactiviteit worden bijgewerkt zodat de nieuwe bezienswaardigheden er natuurlijk en ontspannen in verwerkt zijn.
5. In "extraHighlights" per dag staan de concrete bezienswaardigheden die op die dag worden bezocht.
6. Geschikte ACSI of campercampings worden behouden of passend geselecteerd nabij het eindpunt van de dag.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "routeToelichting": "Inspirerende en deskundige toelichting van ReX over hoe de route is geoptimaliseerd met de nieuwe bezienswaardigheden.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "datum": "do 14 aug",
      "titel": "Startpunt → Eindpunt (Etappeomschrijving)",
      "startpunt": "Startpunt",
      "eindpunt": "Eindpunt",
      "beschrijving": "Rijke beschrijving van deze etappe.",
      "ochtendActiviteit": "Ochtendplanning inclusief tussenstop.",
      "middagActiviteit": "Middagplanning inclusief bezichtiging.",
      "rijAfstandKm": 180,
      "rijUren": 2.5,
      "foto": "",
      "acsiCamping": {
        "naam": "Campingnaam",
        "kenmerk": "ACSI Geverifieerd • kenmerken"
      },
      "extraHighlights": [
        {
          "naam": "Naam bezienswaardigheid",
          "categorie": "Natuur|Waterval|Uitzichtpunt|Wandeling|Cultuur & Historie",
          "beschrijving": "Korte toelichting"
        }
      ],
      "wandeling": null
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
          maxOutputTokens: 65536,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);

      return NextResponse.json({
        success: true,
        routeToelichting: parsed.routeToelichting || 'Route succesvol geoptimaliseerd met nieuwe bezienswaardigheden door ReX.',
        dagPlanningsLijst: await verrijkDagenMetFoto(
          Array.isArray(parsed.dagPlanningsLijst) ? parsed.dagPlanningsLijst : dagPlanningsLijst
        ),
      });
    }

    if (actie === 'bereken_matchscores') {
      const { voertuigen, profiel: matchProfiel } = body;
      
      if (!Array.isArray(voertuigen) || voertuigen.length === 0) {
        return NextResponse.json({ success: false, fout: 'Geen voertuigen opgegeven' }, { status: 400 });
      }

      const totaalReizigers = (Number(matchProfiel?.aantalPersonen) || 2) + (Number(matchProfiel?.aantalKinderen) || 0);
      const sfeer = Array.isArray(matchProfiel?.sfeer) ? matchProfiel.sfeer.join(', ') : 'Natuur & Vrijheid';
      const isSteden = sfeer.toLowerCase().includes('stad') || sfeer.toLowerCase().includes('cultuur');
      const isNatuur = sfeer.toLowerCase().includes('natuur') || sfeer.toLowerCase().includes('off-grid') || sfeer.toLowerCase().includes('hike') || sfeer.toLowerCase().includes('avontuur');
      const isMultiCountry = Array.isArray(matchProfiel?.multiCountryLijst) && matchProfiel.multiCountryLijst.length > 1;
      const budgetNiveau = matchProfiel?.budgetNiveau || 'Comfort';
      const bestemming = (matchProfiel?.bestemming || '').toLowerCase();
      const routeStijl = matchProfiel?.gekozenRouteOptie || 'De Natuur & Scenic Route';
      const huurTitel = matchProfiel?.gekozenHuurVoertuig?.title || '';
      const voertuigLengte = matchProfiel?.gekozenHuurVoertuig?.lengte || matchProfiel?.lengteMeter || 6.0;
      const voertuigHoogte = matchProfiel?.hoogteMeter || 2.8;
      const isCaravan = matchProfiel?.voertuigType?.includes('caravan');
      const maxAfstandVerhuurder = matchProfiel?.maxAfstandVerhuurder || 100;
      const vertrekLat = matchProfiel?.vertrekLat || matchProfiel?.vertrekLocatieLat;
      const vertrekLng = matchProfiel?.vertrekLng || matchProfiel?.vertrekLocatieLng;
      const vertrekLocatie = matchProfiel?.vertrekLocatie || '';

      const voertuigenMetVoldoendeCapaciteit = voertuigen.filter((v) =>
        Number(v.personen) >= totaalReizigers &&
        Number(v.slaapplaatsen) >= totaalReizigers
      );

      // Filter voertuigen by max distance if set (and coordinates available)
      let gefilterdeVoertuigen = voertuigenMetVoldoendeCapaciteit;
      if (maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng) {
        gefilterdeVoertuigen = voertuigenMetVoldoendeCapaciteit.filter((v) => {
          if (!v.lat || !v.lng) return false; // Exclude if no coords when distance filtering is active
          const distance = calculateDistance(vertrekLat, vertrekLng, v.lat, v.lng);
          return distance <= maxAfstandVerhuurder;
        });
      }

      if (gefilterdeVoertuigen.length === 0) {
        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: [],
          gefilterdOpAfstand: maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng ? {
            origineelAantal: voertuigen.length,
            gefilterdAantal: 0,
            maxAfstandKm: maxAfstandVerhuurder,
          } : null,
        });
      }

      const voertuigData = gefilterdeVoertuigen.map((v: any) => ({
        id: v.id,
        title: v.title,
        type: v.type,
        prijs: v.prijs,
        zitplaatsen: Number(v.personen) || 0,
        slaapplaatsen: Number(v.slaapplaatsen) || 0,
        lengte: v.lengte,
        hoogte: v.hoogte,
        offgrid: v.offgrid || v.zonnepaneel,
        luxe: v.luxe,
      }));

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert van RoadXplorer.
Bereken voor elk voertuig een match percentage (0-100) op basis van het reisprofiel van de reiziger.

REISPROFIEL:
- Totaal reizigers: ${totaalReizigers} personen
- Sfeer: ${sfeer}
- Bestemming: ${matchProfiel?.bestemming || 'Onbekend'}
- Multi-country: ${isMultiCountry ? 'Ja (' + (matchProfiel?.multiCountryLijst?.join(', ') || '') + ')' : 'Nee'}
- Reisstijl: ${routeStijl}
- Budget: ${budgetNiveau}
- Voertuigtype gevraagd: ${matchProfiel?.voertuigType || 'camper'}
- Lengte eigen/gekozen voertuig: ${voertuigLengte}m
- Hoogte: ${voertuigHoogte}m
- Is caravan: ${isCaravan ? 'Ja' : 'Nee'}
- Max afstand verhuurder: ${maxAfstandVerhuurder} km ${maxAfstandVerhuurder === 0 ? '(geen limiet)' : ''}
- Vertrek locatie: ${vertrekLocatie || 'Onbekend'}

VOERTUIGEN OM TE EVALUEREN:
${JSON.stringify(voertuigData, null, 2)}

BEREKENINGSREGELS VOOR MATCH SCORE (0-100):
1. **Capaciteit (zitplaatsen en slaapplaatsen)**: Beide moeten geschikt zijn voor ${totaalReizigers} personen; voertuigen met minder zit- of slaapplaatsen zijn al uitgesloten.
   - Exacte match of +1: +8 punten
   - Ruim voldoende: +4 punten

2. **Stedentrip vs lengte** (${isSteden ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - ≤ 6.0m in steden: +10 punten (wendbaar)
   - ≥ 6.8m in steden: -20 punten (lastig parkeren/manoeuvreren)

3. **Natuur & Off-grid** (${isNatuur ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - Zonnepaneel/offgrid: +12 punten
   - Geen zonnepaneel: -8 punten (afhankelijk van 230V)

4. **Multi-country / Lange rondreis** (${isMultiCountry ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - ≥ 6.5m: +6 punten (ruimte prettig voor lange reis)
   - ≤ 6.0m: +4 punten (wendbaar bij grensovergangen)

5. **Budget & Prijs match** (BELANGRIJK - lager is beter voor Budget/Comfort, hoger voor Luxe):
   - **Budget-reiziger**: 
     * prijs ≤ €75/dag: +10 punten (uitstekende waarde)
     * prijs €76-95/dag: +6 punten (goede waarde)
     * prijs €96-120/dag: 0 punten (acceptabel)
     * prijs €121-140/dag: -8 punten (duur)
     * prijs > €140/dag: -15 punten (te duur voor budget)
   - **Comfort-reiziger**:
     * prijs €80-110/dag: +8 punten (sweet spot prijs/kwaliteit)
     * prijs €111-150/dag: +4 punten (goed)
     * prijs €151-180/dag: 0 punten (acceptabel)
     * prijs > €180/dag: -8 punten (duur)
     * prijs < €70/dag: -5 punten (te basis voor comfort)
   - **Luxe-reiziger**:
     * prijs ≥ €150/dag: +8 punten (matcht luxe verwachting)
     * prijs €130-149/dag: +5 punten (goed)
     * prijs €100-129/dag: 0 punten (acceptabel maar niet luxe)
     * prijs < €100/dag: -8 punten (te eenvoudig voor luxe)

6. **Route-stijl match**:
   - Scenic/Natuur route + compacte voertuigen (≤6.5m): +5 punten
   - Comfort/Direct route + grotere voertuigen (≥6.5m): +5 punten
   - Kindvriendelijk + voldoende slaapplaatsen + veiligheid: +5 punten

7. **Hoogtebeperkingen** (bergpassen, tunnels, natuurroutes):
    - > 3.0m: -10 punten bij natuur/bergroutes
    - ≤ 2.8m: +3 punten

  8. **Max afstand tot verhuurder** (alleen relevant bij zelf rijden + huur voertuig):
    - Gebruiker instelt max km (${maxAfstandVerhuurder} km): voertuigen binnen deze radius scoren hoger
    - 0 km = geen beperking (alle afstanden toegestaan)
    - ≤ 50 km: +15 punten (ideaal: dichtbij ophalen, minder rijstress)
    - 51-100 km: +8 punten (goed bereikbaar)
    - 101-200 km: 0 punten (acceptabel, meer rijtijd)
    - 201-300 km: -10 punten (ver, extra overnachtingskosten/rijstress)
    - > 300 km: -20 punten (zeer ver, slecht match voor zelf rijden)
    - Als afstand onbekend: 0 punten (neutraal)

  SCORE GRENZEN: Minimaal 35, Maximaal 99.

BELANGRIJK VOOR REDENERING (alleRedenen moet DETAILLIERKT zijn):
- Voor ELKE voertuig geef je 5-8 concrete redenen (positief EN negatief) met punten
- Vergelijk expliciet met wat de reiziger WIL (sfeer, budget, route, gezelschap)
- Leg uit waarom de score NIET 100% is: welke specifieke afwijkingen van ideale wensen?
- Prijs: "Lagere prijs €85 vs €120 voor dezelfde eigenschappen = betere waarde voor Budget (+10 vs +0)"
- Capaciteit: "6 slaapplaatsen voor gezin van 4 = ruimte maar oversized (+4, niet +8 want 1 extra is ideaal)"
- Lengte: "6.2m past net in standaard parkeerplaatsen, 7.1m niet = +10 vs -20 voor stedentrip"
- Off-grid: "Zonnepaneel = vrijheid voor wilde campings, zonder = gebonden aan 230V (+12 vs -8)"
- Hoogte: "2.9m passeert alle tunnels, 3.2m niet = +3 vs -10"
- Luxe/Comfort level: "Premium uitvoering matcht Comfort-budget, basis model niet"
- Afstand verhuurder: "35km van vertrek = ideaal dichtbij (+15), 250km = ver (-10)"
- Als alles perfect matcht: waarom nog geen 100%? (bijv. "lige afwijking in lengte", "geen premium keuken")

VOORBEELD GOEDE REDENERING:
"alleRedenen": [
  "✓ Capaciteit: 4 slaapplaatsen voor gezin van 4 = perfect match (+8)",
  "✓ Prijs: €85/dag is uitstekende waarde voor Budget-reiziger (lager dan €75-drempel = +10)",
  "✓ Lengte: 6.0m past perfect in stedelijke parkeerplaatsen en campings (+10)",
  "✓ Off-grid: Zonnepaneel aanwezig = vrijheid voor natuurcampings zonder 230V (+12)",
  "✓ Hoogte: 2.8m = geen problemen op bergpassen of tunnels (+3)",
  "✓ Afstand: 40km van vertrek Utrecht = ideaal dichtbij verhuurder (+15)",
  "⚠ Type: Standaard uitvoering, geen premium keuken/lnbouw = -2 vs luxe verwachting",
  "⚠ Geweld: 3200kg najaar belasting = iets zwaarder dan ideaal voor alpine passes (-1)"
]

ANTWOORD UITSLUITEND MET PURE JSON (geen markdown):
{
  "matchScores": [
    {
      "id": "voertuig-id",
      "matchPct": 85,
      "aiReden": "Korte samenvatting van meest beslissende factoren (max 1 zin)",
      "alleRedenen": [
        "✓ Capaciteit: 4 slaapplaatsen voor gezin van 4 = perfect match (+8)",
        "✓ Prijs: €85/dag is uitstekende waarde voor Budget (+10)",
        "✓ Lengte: 6.0m perfect voor steden & campings (+10)",
        "✓ Off-grid: Zonnepaneel = vrijheid natuurcampings (+12)",
        "✓ Hoogte: 2.8m geen tunnelproblemen (+3)",
        "⚠ Basis uitvoering, geen premium inbouw (-2)",
        "⚠ 3200kg gewicht = zwaarder voor alpine routes (-1)"
      ]
    }
  ]
}`;

      try {
        const data = await vraagGeminiMetFallback(apiKey, {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
            maxOutputTokens: 8192,
          },
        });

        const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const jsonMatch = textResult.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
        }

        const parsed = parseJSONSafe(jsonMatch[0]);
        
        // Merge AI scores back to full vehicle objects (only filtered ones)
        const aiScores = parsed.matchScores || [];
        const voertuigenMetScores = gefilterdeVoertuigen.map((v: any) => {
          const aiScore = aiScores.find((s: any) => s.id === v.id);
          if (aiScore) {
            return {
              ...v,
              matchPct: Math.max(35, Math.min(99, aiScore.matchPct)),
              aiReden: aiScore.aiReden || 'Goede allround match voor jullie reis.',
              alleRedenen: aiScore.alleRedenen || [],
            };
          }
          return { ...v, matchPct: 75, aiReden: 'Standardscore (AI niet beschikbaar)', alleRedenen: [] };
        }).sort((a, b) => b.matchPct - a.matchPct);

        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: voertuigenMetScores,
          gefilterdOpAfstand: maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng ? {
            origineelAantal: voertuigen.length,
            gefilterdAantal: gefilterdeVoertuigen.length,
            maxAfstandKm: maxAfstandVerhuurder,
          } : null,
        });
      } catch (e: any) {
        console.error('AI matchscore berekening mislukt:', e);
        // Fallback naar client-side logica
        const totaalReizigersFb = (Number(matchProfiel?.aantalPersonen) || 2) + (Number(matchProfiel?.aantalKinderen) || 0);
        const sfeerLijstFb = Array.isArray(matchProfiel?.sfeer) ? matchProfiel.sfeer : [];
        const isStedenFb = sfeerLijstFb.some((s: string) => s.toLowerCase().includes('stad') || s.toLowerCase().includes('cultuur'));
        const isNatuurFb = sfeerLijstFb.some((s: string) => s.toLowerCase().includes('natuur') || s.toLowerCase().includes('off-grid') || s.toLowerCase().includes('avontuur') || s.toLowerCase().includes('hike'));
        const isMultiCountryFb = Array.isArray(matchProfiel?.multiCountryLijst) && matchProfiel.multiCountryLijst.length > 1;
        const budgetNiveauFb = matchProfiel?.budgetNiveau || 'Comfort';
        const bestemmingFb = (matchProfiel?.bestemming || '').toLowerCase();

        const fallbackVoertuigen = gefilterdeVoertuigen.map((v: any) => {
          let score = 82;
          const redenen: string[] = [];

          // 1. Capaciteit
          const zitplaatsen = Number(v.personen) || 0;
          const slaapplaatsen = Number(v.slaapplaatsen) || 0;
          if (zitplaatsen < totaalReizigersFb || slaapplaatsen < totaalReizigersFb) {
            score -= 35;
            redenen.push(`⚠️ ${zitplaatsen} zitplaatsen en ${slaapplaatsen} slaapplaatsen voor ${totaalReizigersFb} reizigers (-30)`);
          } else if (zitplaatsen <= totaalReizigersFb + 1 && slaapplaatsen <= totaalReizigersFb + 1) {
            score += 8;
            redenen.push(`✓ Optimale capaciteit voor ${totaalReizigersFb} personen (+8)`);
          } else {
            score += 4;
            redenen.push(`✓ Ruim voldoende capaciteit (${zitplaatsen} zitplaatsen, ${slaapplaatsen} slaapplaatsen voor ${totaalReizigersFb} personen) (+4)`);
          }

          // 2. Lengte vs steden
          const lengte = Number(v.lengte) || 6.0;
          if (isStedenFb) {
            if (lengte <= 6.0) {
              score += 12;
              redenen.push(`✓ Compacte lengte (${lengte}m): uiterst wendbaar in steden (+12)`);
            } else if (lengte >= 6.8) {
              score -= 22;
              redenen.push(`⚠️ Grote camper (${lengte}m): lastig parkeren in stadscentra (-22)`);
            }
          }

          // 3. Natuur & Off-grid
          if (isNatuurFb) {
            if (v.offgrid || v.zonnepaneel) {
              score += 12;
              redenen.push(`✓ Zonnepaneel/off-grid: ideaal voor vrije natuurcampings (+12)`);
            } else {
              score -= 10;
              redenen.push(`⚠️ Geen zonnepaneel: afhankelijk van 230V op campings (-10)`);
            }
          }

          // 4. Multi-country
          if (isMultiCountryFb) {
            if (lengte >= 6.5) {
              score += 6;
              redenen.push(`✓ Ruime camper (${lengte}m): prettig voor lange multi-country reis (+6)`);
            }
          } else if (bestemmingFb.includes('stad') || bestemmingFb.includes('amsterdam') || bestemmingFb.includes('parijs') || bestemmingFb.includes('berlijn')) {
            if (lengte <= 6.0) {
              score += 6;
              redenen.push(`✓ Compacte lengte (${lengte}m): ideaal voor stedentrip (+6)`);
            } else if (lengte >= 7.0) {
              score -= 15;
              redenen.push(`⚠️ Grote camper (${lengte}m): minder handig in drukke steden (-15)`);
            }
          }
          
          // 5. Budget & Prijs match (verbeterd - lager is beter voor Budget/Comfort)
          const prijs = Number(v.prijs) || 100;
          if (budgetNiveauFb === 'Budget') {
            if (prijs <= 75) { 
              score += 10; 
              redenen.push(`✓ Uitstekende waarde €${prijs}/dag voor Budget (≤€75 = +10)`); 
            } else if (prijs <= 95) { 
              score += 6; 
              redenen.push(`✓ Goede waarde €${prijs}/dag voor Budget (€76-95 = +6)`); 
            } else if (prijs <= 120) { 
              redenen.push(`○ Prijs €${prijs}/dag: acceptabel voor Budget (€96-120 = 0)`); 
            } else if (prijs <= 140) { 
              score -= 8; 
              redenen.push(`⚠️ Prijs €${prijs}/dag duur voor Budget (€121-140 = -8)`); 
            } else { 
              score -= 15; 
              redenen.push(`⚠️ Prijs €${prijs}/dag te hoog voor Budget-reiziger (>€140 = -15)`); 
            }
          } else if (budgetNiveauFb === 'Comfort') {
            if (prijs >= 80 && prijs <= 110) { 
              score += 8; 
              redenen.push(`✓ Sweet spot €${prijs}/dag voor Comfort (€80-110 = +8)`); 
            } else if (prijs <= 150) { 
              score += 4; 
              redenen.push(`✓ Goede prijs €${prijs}/dag voor Comfort (€111-150 = +4)`); 
            } else if (prijs <= 180) { 
              redenen.push(`○ Prijs €${prijs}/dag: acceptabel voor Comfort (€151-180 = 0)`); 
            } else if (prijs < 70) { 
              score -= 5; 
              redenen.push(`⚠️ Prijs €${prijs}/dag te basis voor Comfort (<€70 = -5)`); 
            } else { 
              score -= 8; 
              redenen.push(`⚠️ Prijs €${prijs}/dag duur voor Comfort (>€180 = -8)`); 
            }
          } else if (budgetNiveauFb === 'Luxe') {
            if (prijs >= 150) { 
              score += 8; 
              redenen.push(`✓ Matcht luxe verwachting €${prijs}/dag (≥€150 = +8)`); 
            } else if (prijs >= 130) { 
              score += 5; 
              redenen.push(`✓ Goede prijs €${prijs}/dag voor Luxe (€130-149 = +5)`); 
            } else if (prijs >= 100) { 
              redenen.push(`○ Prijs €${prijs}/dag: acceptabel maar niet luxe (€100-129 = 0)`); 
            } else { 
              score -= 8; 
              redenen.push(`⚠️ Prijs €${prijs}/dag te laag voor Luxe-verwachting (<€100 = -8)`); 
            }
          }

          // 6. Hoogtebeperkingen (alleen bij natuur/bergroutes)
          const hoogte = Number(v.hoogte) || 2.8;
          if (isNatuurFb) {
            if (hoogte > 3.0) {
              score -= 10;
              redenen.push(`⚠️ Hoogte ${hoogte}m: risico op bergpassen/tunnels (-10)`);
            } else if (hoogte <= 2.8) {
              score += 3;
              redenen.push(`✓ Lage hoogte (${hoogte}m): geen problemen op bergpassen (+3)`);
            }
          }

          // 7. Type/Uitvoering match (premium vs basis)
          const isPremium = v.luxe && v.luxe.toLowerCase().includes('premium') || v.luxe && v.luxe.toLowerCase().includes('luxe');
          const isBasis = v.luxe && v.luxe.toLowerCase().includes('standaard') || v.luxe && v.luxe.toLowerCase().includes('basis');
          if (budgetNiveauFb === 'Luxe' && !isPremium) {
            score -= 3;
            redenen.push(`⚠️ Standaard uitvoering, geen premium inbouw voor Luxe-reiziger (-3)`);
          } else if (budgetNiveauFb === 'Budget' && isPremium) {
            score += 2;
            redenen.push(`✓ Premium uitvoering voor Budget-prijs = extra waarde (+2)`);
          } else if (budgetNiveauFb === 'Comfort' && isPremium) {
            score += 3;
            redenen.push(`✓ Premium inbouw matcht Comfort-verwachting (+3)`);
          }

          // 8. Gewicht voor alpine routes
          const gewicht = Number(v.maxToegestaanGewicht) || 3500;
          if (isNatuurFb && gewicht > 3500) {
            score -= 2;
            redenen.push(`⚠️ Gewicht ${gewicht}kg: zwaarder voor alpine passes (-2)`);
          }

          const finalScore = Math.max(35, Math.min(99, score));
          return {
            ...v,
            matchPct: finalScore,
            aiReden: redenen.slice(0, 2).join(' • '),
            alleRedenen: redenen,
          };
        }).sort((a, b) => b.matchPct - a.matchPct);

        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: fallbackVoertuigen,
          fallback: true,
        });
      }
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message || 'Interne serverfout' }, { status: 500 });
  }
}
