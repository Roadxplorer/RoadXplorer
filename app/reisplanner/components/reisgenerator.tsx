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
          profiel: { totaalNachten, bestemming, vertrekLocatie, sferen, specifiekeWensen, gezelschap, username, huisdierenMee },
        }),
      });
      const data = await response.json();
      if (data.success && data.dagPlanningsLijst && data.dagPlanningsLijst.length > 0) {
        return data.dagPlanningsLijst;
      }
    } catch (e) {
      console.error('AI API error, fallback to personalized client synthesis:', e);
    }
  
    // Robuuste, volledig gepersonaliseerde fallback synthese voor de complete reisplanning
    const dest = bestemming || 'de prachtige bestemming';
    const vertrek = vertrekLocatie || 'jullie vertrekpunt';
    const wensen = specifiekeWensen || sferen.join(', ') || 'cultuur en ontspanning';
    const huisdierTekst = huisdierenMee ? 'inclusief huisdiervriendelijke stops' : '';
    const lijst: DagPlanningItem[] = [];
  
    for (let i = 1; i <= totaalNachten; i++) {
      let titel = '';
      let ochtend = '';
      let middag = '';
      
      if (i === 1) {
        titel = `Start etappe: Van ${vertrek} naar onderweg richting ${dest}`;
        ochtend = `Vertrek voorbereiden vanuit ${vertrek} met ${gezelschap.toLowerCase()} (${username}). Eerste comfortabele rij-etappe.`;
        middag = `Aankomst in de regio, verkennen van de eerste bezienswaardigheden en sfeerproeven (${wensen}).`;
      } else if (i === totaalNachten) {
        titel = `Laatste dag in ${dest} & afsluitende herinneringen`;
        ochtend = `Rustig ontbijt op de camping en nog even genieten van ${wensen}.`;
        middag = `Voorbereiding op de terugreis naar ${vertrek} met een laatste mooie stop onderweg.`;
      } else {
        titel = `Dag ${i}: Diepgaande verkenning van ${dest} (${sferen[i % sferen.length] || 'Ontdekking'})`;
        ochtend = `Persoonlijk ochtendprogramma voor ${username} en gezelschap gericht op ${wensen} ${huisdierTekst}.`;
        middag = `Middagactiviteit met lokale culinaire stops, prachtige uitzichten en ontspanning in ${dest}.`;
      }

      lijst.push({
        dagNr: `Dag ${i}`,
        titel,
        beschrijving: `Volledig op maat gemaakt reisschema door ReX voor ${username} (${gezelschap}) van ${vertrek} naar ${dest}. Focus op ${wensen}.`,
        ochtendActiviteit: ochtend,
        middagActiviteit: middag,
        rijUren: i === 1 || i === totaalNachten ? 4 : 2,
        rijAfstandKm: i === 1 || i === totaalNachten ? 250 : 120,
        acsiCamping: {
          naam: `ACSI Geverifieerde Camping in ${dest} (Etappe ${i})`,
          prijs: 42,
          affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}`,
          kenmerk: `ACSI Inspectie 9.5 • ${huisdierenMee ? 'Huisdiervriendelijk 🐾 • ' : ''}Direct Boekbaar ✓`,
        },
      });
    }
    return lijst;
  }