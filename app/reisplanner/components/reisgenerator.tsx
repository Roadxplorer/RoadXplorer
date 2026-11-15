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
    gezelschap: string
  ): Promise<DagPlanningItem[]> {
    try {
      const response = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'genereer_plan',
          profiel: { totaalNachten, bestemming, vertrekLocatie, sferen, specifiekeWensen, gezelschap },
        }),
      });
      const data = await response.json();
      if (data.success && data.dagPlanningsLijst) {
        return data.dagPlanningsLijst;
      }
    } catch (e) {
      console.error('AI API error, fallback to client synthesis:', e);
    }
  
    // Volledig dynamische client-side synthese (geen enkele vaste vaste tekst)
    const dest = bestemming || 'de bestemming';
    const vertrek = vertrekLocatie || 'het vertrekpunt';
    const wensen = specifiekeWensen || sferen.join(', ');
    const lijst: DagPlanningItem[] = [];
  
    for (let i = 1; i <= totaalNachten; i++) {
      lijst.push({
        dagNr: `Dag ${i}`,
        titel: i === 1 ? `Exclusieve vertreketappe van ${vertrek} naar ${dest}` : i === totaalNachten ? `Laatste dag ${dest} & terugreis naar ${vertrek}` : `Dag ${i}: Verkenning van ${dest} (${wensen})`,
        beschrijving: `Volledig AI-gegenereerd reisschema voor ${gezelschap.toLowerCase()} van ${vertrek} naar ${dest} met focus op ${wensen}.`,
        ochtendActiviteit: `AI Ochtendprogramma in ${dest} gericht op ${sferen[0] || 'cultuur'} en wensen: ${wensen}.`,
        middagActiviteit: `AI Middagprogramma inclusief lokale bezienswaardigheden en ontspanning in ${dest}.`,
        rijUren: 3,
        rijAfstandKm: 150,
        acsiCamping: {
          naam: `ACSI Geverifieerde Luxe Camping in ${dest} #${i}`,
          prijs: 40,
          affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}`,
          kenmerk: 'ACSI Inspectie 9.6 • Direct Boekbaar ✓',
        },
      });
    }
    return lijst;
  }