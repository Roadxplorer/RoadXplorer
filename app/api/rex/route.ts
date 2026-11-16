import { NextResponse } from 'next/server';

export const maxDuration = 60;

// Bijgewerkte modelnamen volgens de actuele Google Gemini API standaarden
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
      console.warn(`Model ${model} niet beschikbaar (${res.status}), probeer volgende model...`);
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
      return NextResponse.json(
        { success: false, fout: 'GEMINI_API_KEY ontbreekt in Vercel Environment Variables.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const aantalDagen = Math.min(Number(profiel.totaalNachten) || 7, 21);
      const voertuigInfo = profiel.gekozenHuurVoertuig?.title || `${profiel.voertuigType || 'Camper'} (${profiel.lengteMeter || 6}m)`;

      const prompt = `Je bent ReX, de persoonlijke AI-roadtrip-expert van RoadXplorer. 
Maak voor ${profiel.username} in één keer een enthousiaste, persoonlijke samenvatting én een complete, realistische dag-tot-dag reisplanning van exact ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming}.

Volledig reizigersprofiel:
- Naam: ${profiel.username}
- Gezelschap: ${profiel.gezelschap || 'Stel'} (${profiel.aantalPersonen || 2} personen)
- Huisdieren mee: ${profiel.huisdierenMee ? 'Ja (kies uitsluitend huisdiervriendelijke stops en campings)' : 'Nee'}
- Gewenste sferen: ${profiel.sfeer?.join(', ') || 'Natuur, Cultuur'}
- Specifieke wensen: ${profiel.specifiekeWensen || 'Alle grote highlights van het land'}
- Max rij-uren per dag: ${profiel.maxRijUrenPerDag || 4} uur
- Budget/comfortniveau: ${profiel.budgetNiveau || 'Comfort'}
- Voertuig: ${voertuigInfo}

Regels:
1. Schrijf onder "persoonlijkeFeedback" een warme, enthousiaste persoonlijke reactie aan ${profiel.username} (3-4 zinnen) waarin je ingaat op het gezelschap, het gekozen voertuig, eventuele huisdieren en waarom deze route door ${profiel.bestemming} zo goed bij hen past.
2. Verwerk onder "dagPlanningsLijst" alle echte, bekende highlights van ${profiel.bestemming} in een logische geografische route over ${aantalDagen} dagen.
3. Gebruik alleen bestaande campings. Verzin NOOIT prijzen of openingstijden; zet "prijs" altijd op null.

Antwoord UITSLUITEND met pure JSON zonder tekst ervoor of erna:
{
  "persoonlijkeFeedback": "...",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "...",
      "beschrijving": "...",
      "ochtendActiviteit": "...",
      "middagActiviteit": "...",
      "rijUren": 3.5,
      "rijAfstandKm": 240,
      "acsiCamping": {
        "naam": "Bestaande campingnaam",
        "prijs": null,
        "affiliateUrl": "https://www.acsi.eu",
        "kenmerk": "ACSI Geverifieerd • Direct Boekbaar ✓"
      }
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoonlijkeFeedback || '',
        dagPlanningsLijst: parsed.dagPlanningsLijst || [],
      });
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  }
}