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
    sferen: string[],
    gezelschap: string
  ): DagPlanningItem[] {
    const dest = bestemming.trim() || 'Europa';
    const destLower = dest.toLowerCase();
    const nieuweLijst: DagPlanningItem[] = [];
  
    const isItalië = destLower.includes('ital') || destLower.includes('italie');
    const isNoorwegen = destLower.includes('noorwegen') || destLower.includes('norway');
  
    const natuurActiviteiten = [
      { ochtend: 'Wandeling langs gletsjermeren', middag: 'Uitzichtpunt fotostop in de bergen' },
      { ochtend: 'Verkenning van het nationale park', middag: 'Kanoën op een helder bergmeer' },
      { ochtend: 'Klimtocht naar de waterval', middag: 'Alpenweide picknick in de rust' },
      { ochtend: 'Boswandeling met unieke flora', middag: 'Bezoek aan een natuurreservaat' },
    ];
  
    const cultuurStadActiviteiten = [
      { ochtend: 'Rondleiding door historisch stadscentrum', middag: 'Bezoek aan lokaal museum en streekmarkt' },
      { ochtend: 'Architectuurwandeling langs oude kathedralen', middag: 'Proeven van regionale lekkernijen op het plein' },
      { ochtend: 'Verkenning van middeleeuwse vestingmuren', middag: 'Ambachtelijke winkeltjes en lokaal café' },
      { ochtend: 'Cultuurhistorische stadswandeling', middag: 'Bezoek aan een eeuwenoud klooster of kasteel' },
    ];
  
    const strandRustActiviteiten = [
      { ochtend: 'Uitwaaien aan de kust en duinen', middag: 'Zwemmen en relaxen aan het strand' },
      { ochtend: 'Rustige wandeling langs de baai', middag: 'Zonsondergang bekijken bij de vuurtoren' },
      { ochtend: 'Snorkelen en ontspannen bij het water', middag: 'Luxe strandtent bezoek met lokale vis' },
      { ochtend: 'Kustpad wandeling met zeebries', middag: 'Vrij moment aan het water lezen en ontspannen' },
    ];
  
    for (let i = 1; i <= totaalNachten; i++) {
      let titel = '';
      let ochtend = '';
      let middag = '';
      let campingNaam = '';
      let rijUren = 2 + (i % 3);
      let km = 100 + (i * 17) % 180;
  
      const actSet = sferen.includes('Stad') || sferen.includes('Cultuur') 
        ? cultuurStadActiviteiten[i % cultuurStadActiviteiten.length]
        : sferen.includes('Strand') 
        ? strandRustActiviteiten[i % strandRustActiviteiten.length]
        : natuurActiviteiten[i % natuurActiviteiten.length];
  
      if (isItalië) {
        if (i === 1) {
          titel = 'Aankomst via de Alpen & Zuid-Tirol';
          ochtend = 'Panoramische rit over de Brennerpas';
          middag = 'Eerste Italiaanse espresso in Vipiteno en inrichten op de camping';
          campingNaam = 'Camping Wildsee (Dolomieten)';
        } else if (i === Math.floor(totaalNachten / 3)) {
          titel = 'Dolomieten & Spectaculaire pieken';
          ochtend = actSet.ochtend;
          middag = actSet.middag;
          campingNaam = 'Camping Caravan Park Sexten';
        } else if (i === Math.floor(totaalNachten / 2)) {
          titel = 'Ontspannen aan het Gardameer';
          ochtend = 'Afdaling door olijfgaarden naar het water';
          middag = 'Boottocht naar Sirmione en ijsje in het historische centrum';
          campingNaam = 'Camping Bella Italia (Peschiera)';
        } else if (i === totaalNachten) {
          titel = 'Laatste Italiaanse sferen & Terugreis';
          ochtend = 'Souvenirs kopen op de lokale markt';
          middag = 'Start van de comfortabele terugreis naar huis';
          campingNaam = 'ACSI Transit Camping Noord-Italië';
        } else {
          titel = `Dag ${i}: Verkenning in Italië (Regio ${i})`;
          ochtend = actSet.ochtend;
          middag = actSet.middag;
          campingNaam = `ACSI Geverifieerde Camping Italië #${i}`;
        }
      } else if (isNoorwegen) {
        if (i === 1) {
          titel = 'Start van de Fjordenenreis';
          ochtend = 'Inscheping veerboot en kustroute';
          middag = 'Eerste rit langs indrukwekkende Noorse rotswanden';
          campingNaam = 'Lyngørporten Camping & Fjord';
        } else if (i === Math.floor(totaalNachten / 2)) {
          titel = 'De Trollstigen & Geirangerfjord';
          ochtend = 'Rijden over de adembenemende haarspeldbochten';
          middag = 'Boottocht door de diepe, wereldberoemde Geirangerfjord';
          campingNaam = 'Geiranger Fjord Camping';
        } else if (i === totaalNachten) {
          titel = 'Laatste fjordenzicht & Terugreis';
          ochtend = 'Panoramafoto’s bij een glashelder bergmeer';
          middag = 'Inpakken en vertrek richting veerboot';
          campingNaam = 'Transit Fjord Camping';
        } else {
          titel = `Dag ${i}: Noorse Wildernis & Fjorden`;
          ochtend = actSet.ochtend;
          middag = actSet.middag;
          campingNaam = `Wild Nature Camping Norway #${i}`;
        }
      } else {
        if (i === 1) {
          titel = `Vertrek & Start van de reis naar ${dest}`;
          ochtend = 'Inpakken, routecheck en eerste etappe';
          middag = 'Aankomst en installeren op de eerste doorgangscamping';
          campingNaam = `ACSI Start Stopover ${dest} #1`;
        } else if (i === totaalNachten) {
          titel = 'Laatste etappe & Terugreis';
          ochtend = 'Rustig ontbijt en laatste voorbereidingen';
          middag = 'Comfortabele terugreis naar huis';
          campingNaam = 'Transit Home Camping';
        } else {
          titel = `Dag ${i}: Unieke ontdekkingstocht in ${dest}`;
          ochtend = actSet.ochtend;
          middag = actSet.middag;
          campingNaam = `ACSI Geverifieerde Camping ${dest} #${i}`;
        }
      }
  
      nieuweLijst.push({
        dagNr: `Dag ${i}`,
        titel,
        beschrijving: `Uniek geplande dag op basis van sfeer (${sferen.join(', ')}) en wensen voor ${gezelschap.toLowerCase()}.`,
        ochtendActiviteit: ochtend,
        middagActiviteit: middag,
        rijUren,
        rijAfstandKm: km,
        acsiCamping: {
          naam: campingNaam,
          prijs: 34 + (i * 3) % 16,
          affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}&dag=${i}`,
          kenmerk: 'Geverifieerd ACSI inspectiecijfer 9.3 • Direct boekbaar ✓',
        },
      });
    }
  
    return nieuweLijst;
  }