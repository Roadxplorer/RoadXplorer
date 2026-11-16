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
      if (res.ok) return data;

      laatsteFout = data.error?.message || `HTTP ${res.status}`;
    } catch (err: any) {
      laatsteFout = err.message;
    }
  }

  throw new Error(laatsteFout);
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ success: false, fout: 'GEMINI_API_KEY ontbreekt.' }, { status: 500 });
    }

    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const aantalDagen = Number(profiel.totaalNachten) || 7;
      const voertuigInfo = profiel.gekozenHuurVoertuig?.title || `${profiel.voertuigType || 'Camper'} (${profiel.lengteMeter || 6}m)`;

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert van RoadXplorer. 
Genereer een ultra-gedetailleerde, high-end dag-tot-dag reisplanning van exact ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming} voor ${profiel.username}.

Profiel:
- Naam: ${profiel.username}
- Gezelschap: ${profiel.gezelschap || 'Stel'} (${profiel.aantalPersonen || 2} pers.)
- Sferen: ${profiel.sfeer?.join(', ') || 'Natuur, Cultuur'}
- Wensen: ${profiel.specifiekeWensen || 'Highlights'}
- Voertuig: ${voertuigInfo}

VEREISTEN VOOR HIGH-END DETAIL:
1. Geef per dag uitgebreide achtergrondinformatie over de bezochte plekken.
2. Voeg bij wandelingen specifiek de **duur** (bijv. "2.5 uur"), **afstand** (bijv. "6.5 km") en **intensiteit** toe.
3. Geef exacte reistijden en kilometers voor de rij-etappes.
4. Voeg een lijst toe van **interessanteBezienswaardighedenKaart** (extra hotspots langs de route met ruwe lat/lng coördinaten en categorie), zodat deze op de interactieve kaart getoond kunnen worden voor de reiziger.

Antwoord UITSLUITEND in pure JSON (geen markdown):
{
  "persoonlijkeFeedback": "Luxe en warme introductie aan ${profiel.username}.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "Klassieke start & panoramische route",
      "beschrijving": "Uitgebreide beschrijving van de regio, cultuur en hoogtepunten van deze dag.",
      "ochtendActiviteit": "Diepgaande omschrijving van het ochtendprogramma met unieke tips.",
      "middagActiviteit": "Diepgaande omschrijving van de middag.",
      "wandeling": {
        "naam": "Naam van de wandeling of trail",
        "duur": "2.5 uur",
        "afstandKm": 6.5,
        "intensiteit": "Gemiddeld • Alpiene paden"
      },
      "rijUren": 3.5,
      "rijAfstandKm": 240,
      "acsiCamping": {
        "naam": "Luxe Campingnaam",
        "prijs": null,
        "affiliateUrl": "https://www.acsi.eu",
        "kenmerk": "ACSI Geverifieerd • Direct Boekbaar ✓"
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
          maxOutputTokens: 8192, // Volledige ruimte voor diepgaande beschrijvingen
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Geen geldige JSON ontvangen.');

      const parsed = JSON.parse(jsonMatch[0]);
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
    return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  }
}