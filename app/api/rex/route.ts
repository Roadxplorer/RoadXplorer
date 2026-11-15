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

    // 1. DYNAMISCHE CHATREACTIE VAN REX
    if (actie === 'chat_antwoord') {
      const chatPrompt = `Je bent ReX, een slimme, eigenzinnige en vlotte AI-reisplanner van RoadXplorer. 
      BELANGRIJK: Zorg dat je antwoord ELKE KEER uniek, creatief en verrassend aanvoelt. Gebruik NOOIT standaardzinnen zoals "Dat is genoteerd" of formele opsommingen.
      
      Reiziger: ${profiel.username || 'Reiziger'}
      Huidige stap in het gesprek: "${huidigeStap}"
      Laatste invoer van de reiziger: "${gebruikersInput}"
      
      Status reisdossier:
      - Gezelschap: ${profiel.gezelschap || 'Nog onbekend'} (${profiel.aantalPersonen || 2}p) ${profiel.huisdierenMee ? '+ huisdieren 🐾' : ''}
      - Datums: ${profiel.startDatum || 'Nog niet'} t/m ${profiel.eindDatum || 'Nog niet'} (${profiel.totaalNachten || 0} nachten)
      - Bestemming: Van ${profiel.vertrekLocatie || 'Nog te kiezen'} naar ${profiel.bestemming || 'Nog te kiezen'}

      VEREISTEN:
      - Als huidigeStap "intro" is: Geef een energieke, unieke begroeting als ReX en vraag direct enthousiast met wie ze op avontuur gaan.
      - Voor andere stappen: Speel slim, geestig of sfeervol in op wat de reiziger net invoerde, en leid ze organisch naar de volgende stap.
      - Geef je antwoord STRICT terug als een geldig JSON object in dit formaat:
      {
        "rexAntwoord": "Jouw unieke tekst hier..."
      }`;

      const chatResult = await model.generateContent(chatPrompt);
      let rawText = chatResult.response.text() || '{}';
      rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const chatJson = JSON.parse(rawText);

      return NextResponse.json({
        success: true,
        antwoord: chatJson.rexAntwoord || `Hoi ${profiel.username}! Laten we jullie droomreis vormgeven. Met wie gaan jullie op pad?`
      });
    }

    // 2. VOLLEDIGE REISPLANNING GENEREREN
    if (actie === 'genereer_plan') {
      const { 
        totaalNachten, 
        bestemming, 
        vertrekLocatie, 
        sferen, 
        specifiekeWensen, 
        gezelschap, 
        aantalPersonen, 
        huisdierenMee, 
        budgetNiveau,
        voertuigType,
        lengteMeter,
        hoogteMeter,
        maxTrekgewichtKg,
        autoMerkModel
      } = profiel;

      const planModel = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: { responseMimeType: 'application/json' }
      });

      const prompt = `Je bent ReX, de AI-reisplanner van RoadXplorer. 
      Genereer een volledig uniek, rijk en meeslepend dag-voor-dag reisschema van ${vertrekLocatie || 'Nederland'} naar ${bestemming || 'Europa'} voor ${totaalNachten} nachten.
      
      STRIKTE VOERTUIG- EN ROUTE-OPTIMALISATIE VEREIST:
      - Voertuigtype: ${voertuigType || 'Camper'} 
        * Specificaties: Lengte: ${lengteMeter || 6.0}m, Hoogte: ${hoogteMeter || 2.8}m${maxTrekgewichtKg ? `, Trekgewicht: ${maxTrekgewichtKg}kg (Trekauto: ${autoMerkModel || 'Nvt'})` : ''}.
        * ROUTE-REGEL: Geen onbegaanbare bergpassen voor zware caravans of te smalle straatjes voor lange campers. Kies veilige hoofdwegen en dalroutes.
      
      GEZELSCHAP & SFEREN:
      - Gezelschap: ${gezelschap} (${aantalPersonen || 2} personen) ${huisdierenMee ? 'inclusief huisdieren 🐾' : ''}.
      - Sferen: ${sferen?.join(', ') || 'Natuur, Cultuur'}.
      - Wensen: ${specifiekeWensen || 'Geen'}
      - Budget: ${budgetNiveau}

      VEREISTEN VOOR DE INHOUD:
      - Schrijf als een exclusieve reisgids: diepgaand, sfeervol en met concrete geografische details per dag.
      - Geef het antwoord STRICT terug als een geldig JSON object in exact dit formaat:
      {
        "dagPlanningsLijst": [
          {
            "dagNr": "Dag 1",
            "titel": "Sfeervolle titel over de etappe",
            "beschrijving": "Uitgebreide inleiding van deze dag, inclusief veilige routekeuze voor het voertuig.",
            "ochtendActiviteit": "Gedetailleerde beschrijving van het ochtendprogramma.",
            "middagActiviteit": "Gedetailleerde beschrijving van het middagprogramma.",
            "rijUren": 3,
            "rijAfstandKm": 180,
            "acsiCamping": {
              "naam": "Realistische ACSI geverifieerde camping",
              "prijs": 42,
              "affiliateUrl": "https://www.acsi.eu",
              "kenmerk": "ACSI Inspectie 9.6 • Direct Boekbaar ✓"
            }
          }
        ]
      }
      Zorg dat de array exact ${totaalNachten} elementen bevat (van Dag 1 t/m Dag ${totaalNachten}).`;

      const result = await planModel.generateContent(prompt);
      let responseText = result.response.text() || '{}';
      responseText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsedData = JSON.parse(responseText);

      return NextResponse.json({ 
        success: true, 
        dagPlanningsLijst: parsedData.dagPlanningsLijst || [] 
      });
    }

    return NextResponse.json({ success: false, error: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('Gemini AI Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}