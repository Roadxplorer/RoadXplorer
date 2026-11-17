import { NextResponse } from 'next/server';

export const maxDuration = 300;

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
      const bestemming = profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const isMultiCountry = (profiel?.multiCountryLijst?.length > 1) || landen.includes(',') || landen.includes('&');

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
Genereer een ultra-realistische, zeer gedetailleerde en complete dag-tot-dag camper reisplanning van exact ${aantalDagen} dagen van ${vertrek} naar ${landen} voor ${profiel.username || 'de reiziger'}.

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
${isNatuur ? '- De reiziger houdt van natuur en off-grid: kies campings aan meren, rivieren, bergen en panoramische natuurparken.' : ''}

REISGEZELSCHAP & VOERTUIG:
- Reizigers: ${profiel.gezelschap || 'Gezin / Stel'} (${totaalReizigers} personen ${profiel.aantalKinderen ? `inclusief ${profiel.aantalKinderen} kinderen` : ''})
- Huisdieren: ${profiel.huisdierenMee ? 'Ja (alle geselecteerde campings MOETEN honden/huisdieren toelaten)' : 'Nee'}
- Vervoermiddel: ${voertuigBeschrijving}
- Max rij-uren per dag tijdens doorreis/heenreis: maximaal ${maxRijHeen} uur.
- Max rij-uren per dag op bestemming: maximaal ${maxRijLokaal} uur.
- Budgetniveau: ${profiel.budgetNiveau || 'Comfort'}

STRIKTE EISEN VOOR RIJKE OUTPUT:
1. Exact ${aantalDagen} opeenvolgende dagen in "dagPlanningsLijst". Dag 1 start in ${vertrek}.
2. Reële afstanden in kilometers en reële camper-reistijden in uren (campers rijden gemiddeld 75-90 km/u op hoofdwegen).
3. Echte campings (liefst ACSI of bekende campings) met bestaande namen.
4. Echte wandelroutes met naam, reële afstand (km) en wandeltijd.
5. Verwerk de specifieke wensen/must-sees van de reiziger expliciet in de juiste dag(en) en in de highlights.
6. PER DAG: voeg in "extraHighlights" minimaal 2 tot 4 concrete, ECHTE bezienswaardigheden/stops/viewpoints toe die bij die dag/etappe horen (naam + korte beschrijving + categorie). Kies afwisselend: natuur, uitzichtpunten, dorpen/steden, cultuur, watervallen, meren, etc.
7. In "interessanteBezienswaardighedenKaart": genereer minimaal 20 (liefst 20-30) ECHTE highlights/sights langs de hele route met ECHTE GPS lat en lng coördinaten, verspreid over alle dagen/regio's. Vul "aanbevolenDag" in (dagnummer).
8. Maak beschrijvingen concreet en nuttig (waarom bijzonder, wat te doen/zien), niet vaag.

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
        { "naam": "Echte bezienswaardigheid/stop", "categorie": "Natuur|Uitzicht|Cultuur|Wandeling|Waterval|Dorp", "beschrijving": "Waarom deze stop de moeite waard is." }
      ],
      "wandeling": {
        "naam": "Echte wandelroute of trail",
        "duur": "2 uur",
        "afstandKm": 5.2,
        "intensiteit": "Eenvoudig • Goed begaanbare paden"
      },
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
      "foto": "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80",
      "aanbevolenDag": 1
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

      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoonlijkeFeedback || '',
        dagPlanningsLijst: parsed.dagPlanningsLijst || [],
        interessanteBezienswaardighedenKaart: parsed.interessanteBezienswaardighedenKaart || [],
      });
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message || 'Interne serverfout' }, { status: 500 });
  }
}
