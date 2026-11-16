import { NextResponse } from 'next/server';

export const maxDuration = 60;

async function vraagGeminiMetFallback(apiKey: string, payload: any) {
  const modellen = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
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
      // Beperk tot max 7 dagen per generatie om Vercel timeouts te garanderen voorkomen
      const aantalDagen = Math.min(Number(profiel.totaalNachten) || 5, 7);
      const voertuigInfo = profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Camper';

      const prompt = `Genereer een compacte roadtrip van ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming} voor ${profiel.username} (${profiel.gezelschap || 'Stel'}, voertuig: ${voertuigInfo}).

Antwoord UITSLUITEND met pure JSON (geen markdown, geen extra tekst):
{
  "persoinlijkeFeedback": "Korte, enthousiaste introductie van 2 zinnen.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "Korte titel",
      "beschrijving": "Korte omschrijving",
      "ochtendActiviteit": "...",
      "middagActiviteit": "...",
      "rijUren": 3.0,
      "rijAfstandKm": 200,
      "acsiCamping": {
        "naam": "Bestaande camping",
        "prijs": null,
        "affiliateUrl": "https://www.acsi.eu",
        "kenmerk": "ACSI Geverifieerd ✓"
      }
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          maxOutputTokens: 2048, // Zorgt dat het model niet te lang door blijft praten
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Geen geldige JSON ontvangen.');

      const parsed = JSON.parse(jsonMatch[0]);
      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoinlijkeFeedback || `Veel plezier op reis, ${profiel.username}!`,
        dagPlanningsLijst: parsed.dagPlanningsLijst || [],
      });
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  }
}