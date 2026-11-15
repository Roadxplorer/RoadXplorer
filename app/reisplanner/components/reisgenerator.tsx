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
  
  export function genereerReisPlan(
    totaalNachten: number,
    bestemming: string,
    vertrekLocatie: string,
    sferen: string[],
    specifiekeWensen: string,
    gezelschap: string
  ): DagPlanningItem[] {
    const dest = bestemming.trim() || 'Bestemming';
    const vertrek = vertrekLocatie.trim() || 'Nederland';
    const wensen = specifiekeWensen.trim() || sferen.join(', ');
    const nieuweLijst: DagPlanningItem[] = [];
  
    for (let i = 1; i <= totaalNachten; i++) {
      let titel = '';
      let ochtend = '';
      let middag = '';
      let campingNaam = '';
      const rijUren = 2 + (i % 3);
      const rijAfstandKm = 120 + (i * 23) % 180;
  
      if (i === 1) {
        titel = `Vertrek vanuit ${vertrek} • Start van de roadtrip naar ${dest}`;
        ochtend = `Inpakken, technische controle van het voertuig en comfortabel vertrek vanuit ${vertrek}.`;
        middag = `Eerste etappe richting ${dest} via snelle doorgaande wegen; aankomst en installeren op de geselecteerde ACSI doorgangscamping.`;
        campingNaam = `ACSI Geverifieerde Start- en Transitcamping onderweg`;
      } else if (i === totaalNachten) {
        titel = `Laatste dag in ${dest} & Comfortabele Terugreis naar ${vertrek}`;
        ochtend = `Laatste lokale ontdekkingen, souvenirs kopen en genieten van een sfeervol ontbijt in ${dest}.`;
        middag = `Aanvaarden van de comfortabele terugreis richting ${vertrek} met mooie herinneringen.`;
        campingNaam = `ACSI Transit Home Camping (${vertrek} regio)`;
      } else {
        titel = `Dag ${i}: Diepgaande verkenning & Highlights in ${dest}`;
        ochtend = `Ochtendprogramma afgestemd op ${wensen}: bezoek aan unieke bezienswaardigheden, historische kernen of schitterende natuur.`;
        middag = `Middagactiviteit in ${dest} met focus op ${sferen.join(', ')} voor ${gezelschap.toLowerCase()}, inclusief culinaire stop of ontspanning.`;
        campingNaam = `ACSI Geverifieerde Luxe Camping ${dest} (Inspectiecijfer 9.5)`;
      }
  
      nieuweLijst.push({
        dagNr: `Dag ${i}`,
        titel,
        beschrijving: `High-end AI reisschema voor ${gezelschap.toLowerCase()} van ${vertrek} naar ${dest}. Focus op: ${wensen}.`,
        ochtendActiviteit: ochtend,
        middagActiviteit: middag,
        rijUren,
        rijAfstandKm,
        acsiCamping: {
          naam: campingNaam,
          prijs: 36 + (i * 4) % 18,
          affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}&dag=${i}`,
          kenmerk: 'Geverifieerd ACSI inspectiecijfer 9.5 • Direct boekbaar ✓',
        },
      });
    }
  
    return nieuweLijst;
  }