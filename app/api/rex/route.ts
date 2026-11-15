import { NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const { totaalNachten, bestemming, vertrekLocatie, sferen, specifiekeWensen, gezelschap, budgetNiveau } = profiel;

      const prompt = `Je bent ReX, de ultieme high-end AI-reisconciërge van RoadXplorer. 
      Genereer een volledig uniek, rijk en meeslepend dag-voor-dag reisschema van ${vertrekLocatie || 'Nederland'} naar ${bestemming || 'Europa'} voor ${totaalNachten} nachten.
      Gezelschap: ${gezelschap} (${profiel.aantalPersonen || 2} personen). Sferen: ${sferen.join(', ')}. Wensen: ${specifiekeWensen || 'Geen'}. Budget: ${budgetNiveau}.

      VEREISTEN VOOR DE INHOUD:
      - Schrijf net als een exclusieve reisgids (zoals in professionele magazines): diepgaand, sfeervol en met concrete historische of geografische details per dag.
      - Geen generieke of vage taal; benoem echte steden, monumenten, bergpassen en lokale cultuur.
      - Geef het antwoord STRICT terug als een geldig JSON object in exact dit formaat:
      {
        "dagPlanningsLijst": [
          {
            "dagNr": "Dag 1",
            "titel": "Sfeervolle titel over de eerste etappe",
            "beschrijving": "Uitgebreide inleiding van deze dag en wat de reiziger ervaart.",
            "ochtendActiviteit": "Gedetailleerde beschrijving van het ochtendprogramma met specifieke bezienswaardigheden.",
            "middagActiviteit": "Gedetailleerde beschrijving van het middagprogramma met cultuur of ontspanning.",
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