import { NextResponse } from 'next/server';
import OpenAI from 'openai';

// Initialiseer de AI client (zorg dat OPENAI_API_KEY in je .env.local staat)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const { totaalNachten, bestemming, vertrekLocatie, sferen, specifiekeWensen, gezelschap, budgetNiveau } = profiel;

      // Constructie van de prompt voor de live AI chatbot
      const prompt = `Je bent ReX, de ultieme high-end AI-reisconciërge van het platform RoadXplorer. 
      Genereer een volledig uniek, op maat gemaakt dag-voor-dag reisschema voor een roadtrip op basis van deze reizigersgegevens:
      - Vertreklocatie: ${vertrekLocatie || 'Nederland'}
      - Eindbestemming: ${bestemming || 'Europa'}
      - Aantal nachten: ${totaalNachten}
      - Gezelschap: ${gezelschap} (${profiel.aantalPersonen || 2} personen)
      - Sferen/Interesses: ${sferen.join(', ')}
      - Specifieke wensen / must-sees: ${specifiekeWensen || 'Geen specifieke toevoegingen'}
      - Budgetniveau: ${budgetNiveau}

      VEREISTEN:
      1. Geen generieke tekst; gebruik echte steden, bergpassen, cultuurhighlights en bezienswaardigheden die passen bij de route van ${vertrekLocatie} naar ${bestemming}.
      2. Geef het antwoord STRICT terug in het volgende JSON-formaat (zonder extra markdown wrappers om de JSON heen, of als een geldig JSON object):
      {
        "dagPlanningsLijst": [
          {
            "dagNr": "Dag 1",
            "titel": "Concrete titel met specifieke locatie",
            "beschrijving": "Uitgebreide beschrijving van de dagetappe",
            "ochtendActiviteit": "Concrete ochtendbezienswaardigheid of activiteit",
            "middagActiviteit": "Concrete middagactiviteit of culinaire stop",
            "rijUren": 3,
            "rijAfstandKm": 180,
            "acsiCamping": {
              "naam": "Realistische ACSI geverifieerde campingnaam ter plaatse",
              "prijs": 42,
              "affiliateUrl": "https://www.acsi.eu",
              "kenmerk": "ACSI Inspectie 9.6 • Direct Boekbaar ✓"
            }
          }
        ]
      }
      Zorg dat de array exact ${totaalNachten} elementen bevat (van Dag 1 t/m Dag ${totaalNachten}).`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      });

      const responseText = completion.choices[0].message.content || '{}';
      const parsedData = JSON.parse(responseText);

      return NextResponse.json({ 
        success: true, 
        dagPlanningsLijst: parsedData.dagPlanningsLijst || [] 
      });
    }

    return NextResponse.json({ success: false, error: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('Live AI Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}