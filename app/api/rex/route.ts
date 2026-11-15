import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel, gebruikersInput, huidigeStap } = body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Ontbrekende GEMINI_API_KEY in environment variables.');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' }
    });

    // 1. DYNAMISCHE CHATREACTIE VAN REX (100% Persoonlijk)
    if (actie === 'chat_antwoord') {
      const chatPrompt = `Je bent ReX, een slimme, enthousiaste en eigenzinnige AI-reisplanner van RoadXplorer. 
      De reiziger heet ${profiel.username || 'Reiziger'}.
      
      Huidige stap: "${huidigeStap}"
      Wat de reiziger net invoerde/koos: "${gebruikersInput}"
      
      Reisgegevens tot nu toe:
      - Gezelschap: ${profiel.gezelschap || 'Onbekend'} (${profiel.aantalPersonen || 2} personen) ${profiel.huisdierenMee ? 'met huisdier 🐾' : ''}
      - Periode: ${profiel.totaalNachten || 0} nachten (${profiel.startDatum || 'Nog niet'} t/m ${profiel.eindDatum || 'Nog niet'})
      - Route: Van ${profiel.vertrekLocatie || 'Nederland'} naar ${profiel.bestemming || 'Europa'}
      - Sferen: ${profiel.sfeer?.join(', ') || 'Natuur, cultuur'}

      VEREISTEN:
      - Schrijf een KORTE, krachtige en super persoonlijke reactie (max 2 zinnen) waarin je direct inspeelt op wat de reiziger net heeft ingevoerd. 
      - Sluit af met een enthousiaste vervolgvraag voor de volgende stap.
      - Geef je antwoord STRICT terug als een geldig JSON object:
      {
        "rexAntwoord": "Jouw persoonlijke tekst hier..."
      }`;

      const chatResult = await model.generateContent(chatPrompt);
      let rawText = chatResult.response.text() || '{}';
      rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const chatJson = JSON.parse(rawText);

      return NextResponse.json({
        success: true,
        antwoord: chatJson.rexAntwoord || `Wat een topkeuze voor ${profiel.bestemming || 'jullie reis'}, ${profiel.username}! Laten we doorgaan naar het reistempo.`
      });
    }

    // 2. VOLLEDIGE REISPLANNING GENEREREN (Met fallback)
    if (actie === 'genereer_plan') {
      const nachten = profiel.totaalNachten || 7;
      const bestemming = profiel.bestemming || 'Italië';
      const vertrek = profiel.vertrekLocatie || 'Utrecht';

      const planModel = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: { responseMimeType: 'application/json' }
      });

      const prompt = `Genereer een gedetailleerd reisschema van ${nachten} nachten van ${vertrek} naar ${bestemming} voor ${profiel.gezelschap || 'gezelschap'}.
      Geef het antwoord STRICT terug als een geldig JSON object in exact dit formaat:
      {
        "dagPlanningsLijst": [
          {
            "dagNr": "Dag 1",
            "titel": "Vertrek en eerste etappe",
            "beschrijving": "Mooie start van de reis richting het zuiden.",
            "ochtendActiviteit": "Comfortabel vertrek en routebepaling.",
            "middagActiviteit": "Aankomst bij de eerste prachtige locatie.",
            "rijUren": 3,
            "rijAfstandKm": 200,
            "acsiCamping": {
              "naam": "ACSI Geverifieerde Camping Alpensfeer",
              "prijs": 38,
              "affiliateUrl": "https://www.acsi.eu",
              "kenmerk": "Inspectie 9.5 • Direct Boekbaar ✓"
            }
          }
        ]
      }
      Zorg dat de array exact ${nachten} elementen bevat.`;

      try {
        const result = await planModel.generateContent(prompt);
        let responseText = result.response.text() || '{}';
        responseText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsedData = JSON.parse(responseText);

        if (parsedData.dagPlanningsLijst && parsedData.dagPlanningsLijst.length > 0) {
          return NextResponse.json({ success: true, dagPlanningsLijst: parsedData.dagPlanningsLijst });
        }
      } catch (err) {
        console.error('AI Plan Gen Error, using fallback:', err);
      }

      // Kogelvrije Fallback als de AI faalt
      const fallbackLijst = Array.from({ length: nachten }, (_, i) => ({
        dagNr: `Dag ${i + 1}`,
        titel: i === 0 ? `Start van ${vertrek} naar ${bestemming}` : `Ontdekkingsdag ${i + 1} in ${bestemming}`,
        beschrijving: `Een fantastische dag vol lokale cultuur, prachtige wegen en ontspanning afgestemd op jullie ${profiel.voertuigType || 'camper'}.`,
        ochtendActiviteit: 'Sfeervolle koffiestop en schitterende route',
        middagActiviteit: 'Bezoek aan lokale bezienswaardigheden en uitzichtpunten',
        rijUren: 2,
        rijAfstandKm: 150,
        acsiCamping: {
          naam: `ACSI Geverifieerde Camping ${bestemming} #${i + 1}`,
          prijs: 40,
          affiliateUrl: 'https://www.acsi.eu',
          kenmerk: 'ACSI Inspectie 9.4 • Topcamping ✓'
        }
      }));

      return NextResponse.json({ success: true, dagPlanningsLijst: fallbackLijst });
    }

    return NextResponse.json({ success: false, error: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('Gemini API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}