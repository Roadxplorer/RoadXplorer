import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel, gebruikersInput, huidigeStap } = body;

    // 1. Chatantwoord genereren via Gemini
    if (actie === 'chat_antwoord') {
      const chatPrompt = `Je bent ReX, de persoonlijke, enthousiaste AI-reisplanner van RoadXplorer. 
De reiziger heet ${profiel.username}. 
Huidige stap in de wizard: ${huidigeStap}.
Gebruikersinput: "${gebruikersInput}".
Reisprofiel tot nu toe: ${JSON.stringify(profiel)}.
Geef een kort, pakkend, empathisch en persoonlijk antwoord in het Nederlands (max 2-3 zinnen) om de reiziger te begeleiden naar de volgende stap.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: chatPrompt,
      });

      return NextResponse.json({ success: true, antwoord: response.text });
    }

    // 2. Complete dagplanning met actuele data via Google Search Grounding
    if (actie === 'genereer_plan') {
      const {
        totaalNachten,
        bestemming,
        vertrekLocatie,
        sferen,
        specifiekeWensen,
        gezelschap,
        username,
        huisdierenMee,
        maxRijUrenPerDag,
        budgetNiveau,
      } = profiel;

      const prompt = `Je bent ReX, een expert AI-roadtrip-planner. Genereer een complete, realistische en uitgebreide dag-tot-dag reisplanning voor exact ${totaalNachten} nachten van ${vertrekLocatie || 'Nederland'} naar ${bestemming}.

Reizigersprofiel:
- Naam: ${username}
- Gezelschap: ${gezelschap}
- Huisdieren mee: ${huisdierenMee ? 'Ja (kies uitsluitend huisdiervriendelijke stops en campings)' : 'Nee'}
- Gewenste sferen: ${sferen?.join(', ') || 'Natuur, Cultuur'}
- Specifieke wensen / must-sees: ${specifiekeWensen || 'Geen'}
- Maximaal aantal rij-uren per dag: ${maxRijUrenPerDag || 4} uur
- Budgetniveau: ${budgetNiveau || 'Comfort'}

STRIKTE REGELS VOOR FEITELIJKE JUISTHEID (GEEN HALLUCINATIES):
1. Gebruik Google Search om te verifiëren dat alle genoemde bezienswaardigheden, routes en ACSI-campings daadwerkelijk bestaan op de juiste geografische locatie.
2. VERZIN NOOIT prijzen, entreegelden of exacte openingstijden.
3. Noem alleen openingstijden of prijzen in de tekst als je deze via Google Search actueel hebt kunnen verifiëren. Anders laat je prijzen en tijden weg of verwijs je naar de officiële website.
4. Zet bij "prijs" onder "acsiCamping" ALLEEN een getal als je de actuele overnachtingsprijs via Google Search hebt gevonden. Als je de actuele prijs niet zeker weet, zet dan verplicht null (geen schatting!).
5. Zorg dat alle grote highlights van ${bestemming} logisch en geografisch over de ${totaalNachten} dagen zijn verdeeld.

Antwoord UITSLUITEND met valid JSON in exact deze structuur (zonder uitleg ervoor of erna):
{
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "titel": "...",
      "beschrijving": "...",
      "ochtendActiviteit": "...",
      "middagActiviteit": "...",
      "rijUren": 3.0,
      "rijAfstandKm": 180,
      "acsiCamping": {
        "naam": "Echte geverifieerde campingnaam in de buurt",
        "prijs": null,
        "affiliateUrl": "https://www.acsi.eu",
        "kenmerk": "ACSI Geverifieerd • Direct Boekbaar ✓"
      }
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          // Schakel Google Search Grounding in voor actuele, geverifieerde informatie
          tools: [{ googleSearch: {} }],
          temperature: 0.2, // Lage temperatuur zorgt voor minder fantasie en meer feitelijke nauwkeurigheid
        },
      });

      let textResult = response.text || '{}';
      // Verwijder eventuele markdown JSON-codeblokken (```json ... ```)
      textResult = textResult.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      const parsed = JSON.parse(textResult);
      const dagPlanningsLijst = parsed.dagPlanningsLijst || parsed;

      return NextResponse.json({ success: true, dagPlanningsLijst });
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  }
}