export interface DagPlanningItem {
    dagNr: string;
    titel: string;
    beschrijving: string;
    ochtendActiviteit: string;
    middagActiviteit: string;
    rijUren: number;
    rijAfstandKm: number;
    acsiCamping: {
      naam: string;
      prijs: number;
      affiliateUrl: string;
      kenmerk: string;
    };
  }
  
  export async function genereerReisPlanAI(
    totaalNachten: number,
    bestemming: string,
    vertrekLocatie: string,
    sferen: string[],
    specifiekeWensen: string,
    gezelschap: string,
    username: string = 'Reiziger',
    huisdierenMee: boolean = false
  ): Promise<DagPlanningItem[]> {
    try {
      const response = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'genereer_plan',
          profiel: { 
            totaalNachten, 
            bestemming, 
            vertrekLocatie, 
            sferen, 
            specifiekeWensen, 
            gezelschap, 
            username, 
            huisdierenMee 
          },
        }),
      });

      const data = await response.json();
      
      if (data.success && data.dagPlanningsLijst && Array.isArray(data.dagPlanningsLijst)) {
        return data.dagPlanningsLijst;
      } else {
        throw new Error(data.fout || 'Geen geldige dagplanning ontvangen van de AI.');
      }
    } catch (e) {
      console.error('Fout bij ophalen AI-reisplan via Gemini:', e);
      throw e; // Laat de fout doorkomen zodat de gebruiker feedback krijgt
    }
  }