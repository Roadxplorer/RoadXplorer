import { NextResponse } from 'next/server';

export const maxDuration = 60;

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
    const { actie, profiel, gebruikersInput, huidigeStap } = body;
    
    // Model bijgewerkt naar gemini-3.8-flash zoals gevraagd door de Google API
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`;

    // 1. Chatantwoord genereren
    if (actie === 'chat_antwoord') {
      const chatPrompt = `Je bent ReX, de persoonlijke, enthousiaste AI-reisplanner van RoadXplorer. 
De reiziger heet ${profiel.username}. 
Huidige stap: ${huidigeStap}.
Input: "${gebruikersInput}".
Reisprofiel: ${JSON.stringify(profiel)}.
Geef een kort, enthousiast en persoonlijk antwoord in het Nederlands (max 2 zinnen).`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: chatPrompt }] }],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Fout bij Gemini API');

      const antwoord = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return NextResponse.json({ success: true, antwoord });
    }

    // 2. Complete dagplanning genereren
    if (actie === 'genereer_plan') {
      const aantalDagen = Math.min(Number(profiel.totaalNachten) || 7, 21);

      const prompt = `Je bent ReX, een expert AI-roadtrip-planner. Maak een realistische dag-tot-dag reisplanning van exact ${aantalDagen} dagen van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming}.

Profiel:
- Reiziger: ${profiel.username} (${profiel.gezelschap || 'Stel'}, ${profiel.aantalPersonen || 2} pers.)
- Huisdieren mee: ${profiel.huisdierenMee ? 'Ja (kies huisdiervriendelijke campings)' : 'Nee'}
- Sferen: ${profiel.sfeer?.join(', ') || 'Natuur, Cultuur'}
- Wensen: ${profiel.specifiekeWensen || 'Alle grote highlights van het land'}
- Max rij-uren per dag: ${profiel.maxRijUrenPerDag || 4} uur

Regels:
1. Verwerk de echte, bekende highlights van ${profiel.bestemming} in een logische geografische route.
2. Gebruik alleen bestaande campings. Verzin NOOIT prijzen of openingstijden; zet "prijs" altijd op null.
3. Houd de teksten per dag krachtig en overzichtelijk (2-3 zinnen per veld) zodat alle ${aantalDagen} dagen compleet in de JSON passen.

Antwoord UITSLUITEND met pure JSON zonder tekst ervoor of erna:
{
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

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Fout bij Gemini API');

      let textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      const dagPlanningsLijst = parsed.dagPlanningsLijst || [];

      return NextResponse.json({ success: true, dagPlanningsLijst });
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  }
}