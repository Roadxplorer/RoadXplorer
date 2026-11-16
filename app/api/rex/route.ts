import { NextResponse } from 'next/server';

// Volledige benutting van Vercel Fluid Compute (tot 300 seconden / 5 minuten)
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
        { success: false, fout: 'GEMINI_API_KEY ontbreekt in Environment Variables.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      // Gebruik het volledige aantal dagen dat de gebruiker heeft gekozen (geen kunstmatige beperking meer nodig)
      const aantalDagen = Number(profiel.totaalNachten) || 7;
      const voertuigInfo = profiel.gekozenHuurVoertuig?.title || `${profiel.voertuigType || 'Camper'} (${profiel.lengteMeter || 6}m)`;

      const prompt = `Je bent ReX, de persoonlijke AI-roadtrip-expert van RoadXplorer. 
Maak voor ${profiel.username} in één keer een enthousiaste, persoonlijke samenvatting én een complete, realistische dag-tot-dag reisplanning van exact ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming}.

Profiel:
- Naam: ${profiel.username}
- Gezelschap: ${profiel.gezelschap || 'Stel'} (${profiel.aantalPersonen || 2} pers.)
- Huisdieren mee: ${profiel.huisdierenMee ? 'Ja (huisdiervriendelijke campings)' : 'Nee'}
- Sferen: ${profiel.sfeer?.join(', ') || 'Natuur, Cultuur'}
- Wensen: ${profiel.specifiekeWensen || 'Highlights'}
- Max rij-uren/dag: ${profiel.maxRijUrenPerDag || 4} uur
- Voertuig: ${voertuigInfo}

Regels:
1. Schrijf onder "persoonlijkeFeedback" een korte, warme reactie aan ${profiel.username} (2-3 zinnen).
2. Verwerk onder "dagPlanningsLijst" de highlights van ${profiel.bestemming} over ${aantalDagen} dagen.
3. Gebruik bestaande campings. Zet "prijs" altijd op null.

Antwoord UITSLUITEND met pure JSON zonder markdown (geen \`\`\`json):
{
  "persoonlijkeFeedback": "...",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "...",
      "beschrijving": "...",
      "ochtendActiviteit": "...",
      "middagActiviteit": "...",
      "rijUren": 3.0,
      "rijAfstandKm": 200,
      "acsiCamping": {
        "naam": "Camping naam",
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
    return NextResponse.json({ success: false, fout: error.message || 'Interne serverfout' }, { status: 500 });
  }
}