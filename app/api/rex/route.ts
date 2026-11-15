import { NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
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

      const prompt = `Je bent ReX, de ultieme high-end AI-reisconciërge van RoadXplorer. 
      Genereer een volledig uniek, rijk en meeslepend dag-voor-dag reisschema van ${vertrekLocatie || 'Nederland'} naar ${bestemming || 'Europa'} voor ${totaalNachten} nachten.
      
      STRIKTE VOERTUIG- EN ROUTE-OPTIMALISATIE VEREIST:
      - Voertuigtype: ${voertuigType || 'Camper'} 
        * Specificaties: Lengte: ${lengteMeter || 6.0}m, Hoogte: ${hoogteMeter || 2.8}m${maxTrekgewichtKg ? `, Trekgewicht: ${maxTrekgewichtKg}kg (Trekauto: ${autoMerkModel || 'Nvt'})` : ''}.
        * KRITISCHE ROUTE-REGEL VOOR BERGEN EN PASSEN: 
          - Als het voertuig een CARAVAN is (of een zware combinatie), stuur de reiziger NIET over smalle, steile of verboden bergpassen (zoals extreme alpenpassen met caravanverbod). Kies veilige hoofdwegen, dalroutes, tunnels en comfortabele transitcorridors.
          - Als het een BREDE/LANGE CAMPER is (> 6.5 meter of hoog), vermijd dan historische stadscentra met smalle straatjes en gevaarlijke bergweggetjes waar campers vast kunnen komen te zitten. Kies logische, veilige camperroutes en goed bereikbare campings.
      
      GEZELSCHAP & SFEREN:
      - Gezelschap: ${gezelschap} (${aantalPersonen || 2} personen) ${huisdierenMee ? 'inclusief huisdieren 🐾' : ''}. (Bij gezinnen met kinderen: focus op kindvriendelijke afwisseling en faciliteiten).
      - Sferen: ${sferen.join(', ') || 'Natuur, Cultuur'}. (Bij "Stad": focus op cultuur en stadsgezichten; bij "Natuur": focus op nationale parken en landschappen).
      - Specifieke wensen: ${specifiekeWensen || 'Geen'}
      - Budgetniveau: ${budgetNiveau}

      VEREISTEN VOOR DE INHOUD:
      - Schrijf net als een exclusieve reisgids: diepgaand, sfeervol en met concrete geografische details per dag die rekening houden met de rij-eigenschappen van het gekozen voertuig.
      - Geef het antwoord STRICT terug als een geldig JSON object in exact dit formaat:
      {
        "dagPlanningsLijst": [
          {
            "dagNr": "Dag 1",
            "titel": "Sfeervolle titel over de etappe",
            "beschrijving": "Uitgebreide inleiding van deze dag, inclusief vermelding van de veilige routekeuze voor het voertuig.",
            "ochtendActiviteit": "Gedetailleerde beschrijving van het ochtendprogramma.",
            "middagActiviteit": "Gedetailleerde beschrijving van het middagprogramma.",
            "rijUren": 3,
            "rijAfstandKm": 180,
            "acsiCamping": {
              "naam": "Realistische ACSI geverifieerde camping met goede bereikbaarheid voor dit voertuig",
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