import { NextResponse } from 'next/server';

export const maxDuration = 300;

async function vraagGeminiMetFallback(apiKey: string, payload: any) {
  const modellen = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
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
      const aantalDagen = Number(profiel.totaalNachten) || 7;
      const routeStijl = profiel.gekozenRouteOptie || 'Optie 2: De Natuur & Scenic Route';
      
      const voertuigType = profiel.voertuigType || 'Camper';
      const huurTitel = profiel.gekozenHuurVoertuig?.title || '';
      const voertuigLengte = profiel.gekozenHuurVoertuig?.lengte || profiel.lengteMeter || 6.0;
      const voertuigHoogte = profiel.hoogteMeter || 2.8;
      const isCaravan = voertuigType.includes('caravan');
      const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);

      const maxRijHeen = profiel.maxRijUrenHeenreis || 6;
      const maxRijLokaal = profiel.maxRijUrenOpBestemming || 2;

      const voertuigBeschrijving = huurTitel 
        ? `${huurTitel} (Huurvoertuig, lengte ca. ${voertuigLengte}m, geschikt voor ${totaalReizigers} personen)`
        : `${voertuigType === 'eigen_caravan' ? 'Eigen caravan achter de auto' : 'Eigen camper'} (Lengte: ${voertuigLengte}m, Hoogte: ${voertuigHoogte}m, ${totaalReizigers} pers.)`;

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert van RoadXplorer. 
Genereer een ultra-gedetailleerde, high-end dag-tot-dag reisplanning van exact ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming} voor ${profiel.username}.

GEKOZEN ROUTESTIJL: ${routeStijl}. Pas de route, wandelduur, intensiteit en landschappen hier strikt op aan!

REISGEGEVENS & VOERTUIG:
- Naam: ${profiel.username}
- Gezelschap: ${profiel.gezelschap || 'Stel'} (${totaalReizigers} personen ${profiel.aantalKinderen ? `inclusief ${profiel.aantalKinderen} kinderen` : ''})
- Huisdieren mee: ${profiel.huisdierenMee ? 'Ja (huisdiervriendelijke campings)' : 'Nee'}
- Reistempo Heenreis naar ${profiel.bestemming}: Maximaal ${maxRijHeen} uur rijden per dag (om comfortabel door te rijden over de hoofdwegen vanuit ${profiel.vertrekLocatie || 'Nederland'}).
- Reistempo eenmaal op bestemming: Maximaal ${maxRijLokaal} uur rijden per dag (rustige etappes, kortere afstanden en lokale uitstapjes).
- Vervoermiddel & Afmetingen: ${voertuigBeschrijving}

STRIKTE ROUTE- EN VEILIGHEIDSEISEN VOOR HET VOERTUIG:
1. Houd rekening met de afmetingen (${voertuigLengte}m lang, ${voertuigHoogte}m hoog). Vermijd in de routebeschrijving extreem smalle bergpassen, lage tunneltjes of onverharde paden waar ${isCaravan ? 'een caravancombinatie' : 'deze camper'} vast kan komen te zitten.
2. Selecteer veilige hoofdwegen, brede panoramaroutes en geschikte doorgaande wegen die naadloos aansluiten bij ${routeStijl}.
3. Voeg ACSI-geverifieerde campings toe die goed bereikbaar zijn met ${isCaravan ? 'een caravan' : 'deze camper'}.

Antwoord UITSLUITEND met pure JSON zonder markdown (geen \`\`\`json):
{
  "persoonlijkeFeedback": "Warme en enthousiaste introductie aan ${profiel.username} specifiek afgestemd op jullie ${voertuigBeschrijving} en de ${routeStijl}.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "Klassieke start & panoramische route",
      "beschrijving": "Uitgebreide beschrijving van de regio, cultuur en hoogtepunten van deze dag.",
      "ochtendActiviteit": "Diepgaande omschrijving van het ochtendprogramma met unieke tips.",
      "middagActiviteit": "Diepgaande omschrijving van het middagprogramma.",
      "wandeling": {
        "naam": "Naam van de wandeling of trail",
        "duur": "2.5 uur",
        "afstandKm": 6.5,
        "intensiteit": "Gemiddeld • Alpiene paden"
      },
      "rijUren": ${maxRijHeen},
      "rijAfstandKm": 350,
      "acsiCamping": {
        "naam": "Luxe Campingnaam",
        "prijs": null,
        "affiliateUrl": "https://www.acsi.eu",
        "kenmerk": "ACSI Geverifieerd • Geschikt voor ${voertuigType} ✓"
      }
    }
  ],
  "interessanteBezienswaardighedenKaart": [
    {
      "id": "spot-1",
      "naam": "Historisch Uitzichtpunt / Kasteel",
      "categorie": "Cultuur & Uitzicht",
      "lat": 45.4642,
      "lng": 9.1900,
      "beschrijving": "Prachtige historische locatie direct langs de route om in te plannen."
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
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