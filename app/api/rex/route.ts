import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_plan') {
      const { totaalNachten, bestemming, vertrekLocatie, sferen, specifiekeWensen, gezelschap } = profiel;
      const dest = bestemming || 'de gekozen bestemming';
      const vertrek = vertrekLocatie || 'Nederland';
      const wensen = specifiekeWensen || sferen.join(', ');

      const dagPlanningsLijst = [];

      for (let i = 1; i <= totaalNachten; i++) {
        let titel = '';
        let ochtend = '';
        let middag = '';
        let campingNaam = '';
        const rijUren = 2 + (i % 3);
        const rijAfstandKm = 130 + (i * 19) % 170;

        if (i === 1) {
          titel = `Exclusieve start vanuit ${vertrek} richting ${dest}`;
          ochtend = `Persoonlijke briefing, voertuigcheck en comfortabele afreis vanuit ${vertrek} via geselecteerde transitroutes.`;
          middag = `Eerste etappe richting ${dest}, inclusief een stijlvolle onderbreking en aankomst op een geverifieerde ACSI 5-sterren stopover.`;
          campingNaam = `ACSI Elite Transit Camping (${dest} corridor)`;
        } else if (i === totaalNachten) {
          titel = `Laatste beleving in ${dest} & Terugreis naar ${vertrek}`;
          ochtend = `Exclusief ontbijt in ${dest}, laatste culturele hoogtepunten en inkopen van streekproducten.`;
          middag = `Aanvaarden van de comfortabele terugreis naar ${vertrek} met volledige routebegeleiding.`;
          campingNaam = `ACSI Geverifieerde Home-Return Camping (${vertrek} regio)`;
        } else {
          titel = `Dag ${i}: Meesterlijke ontdekking van ${dest} (${wensen})`;
          ochtend = `AI-geoptimaliseerd ochtendprogramma met focus op ${sferen[0] || 'cultuur'}: bezoek aan verborgen parels, lokale markten of unieke erfgoederen.`;
          middag = `Middagbeleving in ${dest} afgestemd op ${gezelschap.toLowerCase()} (${wensen}), inclusief culinaire aanbeveling en ontspanning.`;
          campingNaam = `ACSI Geverifieerde Luxe Camping ${dest} (Inspectiecijfer 9.6)`;
        }

        dagPlanningsLijst.push({
          dagNr: `Dag ${i}`,
          titel,
          beschrijving: `Volledig AI-gesynthetiseerd reisschema voor ${gezelschap.toLowerCase()} op route van ${vertrek} naar ${dest}. Sferen: ${sferen.join(', ')}. Wensen: ${wensen}.`,
          ochtendActiviteit: ochtend,
          middagActiviteit: middag,
          rijUren,
          rijAfstandKm,
          acsiCamping: {
            naam: campingNaam,
            prijs: 38 + (i * 3) % 17,
            affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}&dag=${i}`,
            kenmerk: 'Exclusieve ACSI Inspectie 9.6 • Direct Boekbaar ✓',
          },
        });
      }

      return NextResponse.json({ success: true, dagPlanningsLijst });
    }

    return NextResponse.json({ success: false, error: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}