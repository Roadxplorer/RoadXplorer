import { NextResponse } from 'next/server';
import { getConcreteWandelingen } from '../../reisplanner/wandelingen';
import { parseReisvoorzieningen } from '../../reisplanner/reisvoorzieningen';
import { isVlagOfKaartBeeld, LANDMARK_BY_DESTINATION } from '../../reisplanner/components/destination-images';
import { controleerLandenCombinatie } from '@/lib/landgrenzen';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit as checkDORateLimit, getClientIp } from '@/lib/rate-limit';
import { pasFallbackFotosToe } from '@/lib/rex-media';

async function vraagGeminiMetFallback(apiKey: string, payload: any, timeoutMs = 90_000) {
  const primairModel = envValue('GEMINI_MODEL').trim() || 'gemini-3.5-flash-lite';
  const modellen = [...new Set([primairModel, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])];
  let laatsteFout = 'Onbekende fout bij Gemini API';

  for (const model of modellen) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await res.json();
      if (res.ok) return data;
      laatsteFout = data.error?.message || `HTTP ${res.status}`;
      if (res.status === 400 || res.status === 401 || res.status === 403) break;
    } catch (err: any) {
      clearTimeout(timer);
      laatsteFout = err?.name === 'AbortError' ? 'Gemini-aanvraag duurde te lang.' : err.message;
    }
  }
  throw new Error(laatsteFout);
}

function normaliseerDagVerblijf(dag: any): any {
  if (!dag || typeof dag !== 'object') return dag;
  const c = dag.acsiCamping;
  if (!c || typeof c !== 'object') return dag;
  const expliciet = String(c.verblijfType || c.verblijftype || '').trim().toLowerCase();
  let type = ['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis', 'overig'].includes(expliciet) ? expliciet : '';
  if (!type) {
    const tekst = `${c.kenmerk || ''} ${c.naam || ''} ${c.beschrijving || ''}`.toLowerCase();
    type = /vakantiehuis|villa|chalet|vakantiewoning/.test(tekst)
      ? 'vakantiehuis'
      : /b\s*&\s*b|\bbnb\b|bed\s*&\s*breakfast/.test(tekst)
        ? 'bnb'
        : /hotel/.test(tekst)
          ? 'hotel'
          : /camperplaats|aire|stellplatz/.test(tekst)
            ? 'camperplaats'
            : 'camping';
  }
  return { ...dag, acsiCamping: { ...c, verblijfType: type } };
}

function parseJSONSafe(text: string) {
  const trimmed = String(text || '').trim();
  const zonderFence = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
    : trimmed;
  const start = zonderFence.indexOf('{');
  const eind = zonderFence.lastIndexOf('}');
  const kandidaat = start >= 0 && eind > start ? zonderFence.slice(start, eind + 1) : zonderFence;
  try {
    return JSON.parse(kandidaat);
  } catch (err1) {
    try {
      const cleaned = kandidaat
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      return JSON.parse(cleaned);
    } catch {
      throw new Error(`Kon JSON niet parsen: ${err1 instanceof Error ? err1.message : 'Onbekende fout'}`);
    }
  }
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateLimit = await checkDORateLimit('rex', clientIp || 'anon', 30, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, fout: 'Te veel verzoeken. Probeer later opnieuw.' },
      { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rateLimit.resetAt - Date.now()) / 1000))) } }
    );
  }

  try {
    const apiKey = envValue('GEMINI_API_KEY');
    if (!apiKey) {
      return NextResponse.json(
        { success: false, fout: 'GEMINI_API_KEY ontbreekt in Environment Variables.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { actie, profiel } = body;

    if (actie === 'genereer_reisvoorzieningen') {
      const dagPlanningsLijst = Array.isArray(body.dagPlanningsLijst) ? body.dagPlanningsLijst : [];
      if (dagPlanningsLijst.length === 0) {
        return NextResponse.json(
          { success: false, fout: 'Er is een dagplanning nodig om routevoorzieningen te bepalen.' },
          { status: 400 }
        );
      }

      const bestemming = body.bestemming || profiel?.bestemming || 'de gekozen bestemming';
      const vertrekLocatie = body.vertrekLocatie || profiel?.vertrekLocatie || '';
      const landen = Array.isArray(body.landen) && body.landen.length > 0
        ? body.landen.join(', ')
        : Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
          ? profiel.multiCountryLijst.join(', ')
          : bestemming;
      const campingStrategie = ['alles', 'mix', 'afwisselend', 'geen'].includes(String(profiel?.campingStrategie))
        ? String(profiel.campingStrategie)
        : null;
      const metCampings = campingStrategie ? campingStrategie !== 'geen' : profiel?.campingOvernachtingen !== false;
      const alleenCampings = body.alleenCampings === true;
      const focusDag = Number.isInteger(Number(body.focusDag)) ? Number(body.focusDag) : null;
      const focusEindpunt = typeof body.focusEindpunt === 'string' ? body.focusEindpunt.trim().slice(0, 120) : '';
      const focusLat = Number(body.focusLat);
      const focusLng = Number(body.focusLng);
      const focusCoords = Number.isFinite(focusLat) && Number.isFinite(focusLng)
        ? ` (GPS ${focusLat.toFixed(5)}, ${focusLng.toFixed(5)})`
        : '';
      if (!metCampings && alleenCampings) {
        return NextResponse.json({ success: true, reisvoorzieningen: [] });
      }
      const routeJson = JSON.stringify({ vertrekLocatie, bestemming, dagPlanningsLijst });
      const alleBatches: Array<{ focus: string; types: string; aantal: number; soort: 'overig' | 'camping' | 'camperplaats' }> = [
        {
          types: 'tankstation en ferry',
          aantal: 20,
          soort: 'overig',
          focus: '- "tankstation": voor elke rijdag 1-2 BESTAANDE tankstations op of vlak bij de route (herkenbare ketens zoals Shell, BP, TotalEnergies, Esso, AVIA, Q8, JET, Aral, Agip, Eni) met echte plaatsnaam.\n- "ferry": alleen ECHTE veerverbindingen die de route daadwerkelijk nodig heeft, met naam en vertrek-/aankomsthaven.',
        },
        {
          types: 'supermarkt',
          aantal: 20,
          soort: 'overig',
          focus: '- "supermarkt": voor elke overnachting/dag-eindpunt 1 BESTAANDE supermarkt, bereikbaar met de camper (herkenbare ketens zoals Albert Heijn, Jumbo, Lidl, Aldi, PLUS, Spar, REWE, Edeka, Coop, Migros, Intermarché, Carrefour, Conad) met echte plaatsnaam.',
        },
        {
          types: 'camping',
          aantal: focusDag && alleenCampings ? 14 : 20,
          soort: 'camping',
          focus: '- "camping": voor elke overnachting/etappe 1 ECHTE camping, steeds dicht bij het dag-eindpunt van die dag (bij voorkeur binnen 10 km / max 20 minuten rijden van het eindpunt). Zet "aanbevolenDag" op de bijbehorende dag en gebruik dezelfde plaats/regio als het dag-eindpunt. Niet bij het vertrekpunt, tenzij het dag-eindpunt daar ligt.',
        },
        {
          types: 'camperplaats',
          aantal: focusDag && alleenCampings ? 12 : 18,
          soort: 'camperplaats',
          focus: '- "camperplaats": 1 BESTAANDE, LEGALE gratis camperplaats/aire/Stellplatz per land/regio wanneer gratis overnachten daar is toegestaan (bijv. gemeentelijke camperplaatsen, ACSI-aires, France Passion); zet "gratis": true en vermeld regels/maximale verblijfsduur. Bij verbod GEEN illegale wildkampeerplekken. Kies ze waar mogelijk dicht bij het dag-eindpunt van de betreffende dag en zet "aanbevolenDag" op die dag.',
        },
      ];
      const batches = alleBatches.filter((batch) => {
        if (alleenCampings) return batch.soort !== 'overig';
        if (!metCampings) return batch.soort === 'overig';
        return true;
      });

      const maakBatchPrompt = (batch: { focus: string; types: string; aantal: number; soort: 'overig' | 'camping' | 'camperplaats' }) => `Je bent ReX, routeplanner voor camperreizen. Stel praktische, bestaande reisvoorzieningen voor bij deze route.

ROUTE:
${routeJson}

GENEREER IN DEZE OPDRACHT UITSLUITEND DEZE TYPES: ${batch.types}.
${batch.focus}
- Geef in totaal ongeveer ${batch.aantal} voorzieningen voor deze types, verdeeld over de hele route${landen ? ` in ${landen}` : ''}.
${alleenCampings && batch.soort !== 'overig' ? `\nFOCUSOPDRACHT: de reiziger vraagt om campings/camperplaatsen voor dag ${focusDag ?? ''}${focusEindpunt ? ` met dag-eindpunt ${focusEindpunt}` : ''}${focusCoords}. Geef uitsluitend locaties in de directe omgeving van dat dag-eindpunt (bij voorkeur binnen 10-15 km / max 20 minuten rijden), niet rond het vertrekpunt tenzij dat het dag-eindpunt is. Zet bij alle resultaten "aanbevolenDag": ${focusDag ?? 1}.` : ''}

STRIKTE REGELS:
- Verzin NIETS. Gebruik uitsluitend bestaande, verifieerbare namen, plaatsen en reële GPS-coördinaten (lat/lng).
- Geef per voorziening een bestaande naam, echte plaatsnaam, reële GPS-coördinaten, aanbevolenDag en korte feitelijke uitleg.
- Weet je een locatie niet zeker? Laat die stop dan weg in plaats van te gokken.

Antwoord uitsluitend als JSON:
{
  "reisvoorzieningen": [
    {
      "type": "ferry|tankstation|supermarkt|camping|camperplaats",
      "naam": "",
      "plaats": "",
      "lat": null,
      "lng": null,
      "aanbevolenDag": 1,
      "gratis": false,
      "beschrijving": ""
    }
  ]
}`;

      const batchUitkomsten = await Promise.all(
        batches.map(async (batch) => {
          try {
            const data = await vraagGeminiMetFallback(
              apiKey,
              {
                contents: [{ parts: [{ text: maakBatchPrompt(batch) }] }],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: 'application/json',
                  maxOutputTokens: 3600,
                },
              },
              35_000
            );
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            const match = text.match(/\{[\s\S]*\}/);
            if (!match) return [];
            const parsedBatch = parseJSONSafe(match[0]);
            return Array.isArray(parsedBatch.reisvoorzieningen) ? parsedBatch.reisvoorzieningen : [];
          } catch {
            return [];
          }
        })
      );

      const alleVoorzieningen = batchUitkomsten.flat();
      if (alleVoorzieningen.length === 0 && batches.length === 0) {
        return NextResponse.json({ success: true, reisvoorzieningen: [] });
      }
      if (alleVoorzieningen.length === 0) {
        throw new Error('Geen geldig JSON-formaat ontvangen voor reisvoorzieningen.');
      }
      const gezien = new Set<string>();
      const uniekeVoorzieningen = alleVoorzieningen.filter((v: any) => {
        const key = `${v?.type || ''}|${v?.naam || ''}|${v?.plaats || ''}`.toLowerCase();
        if (!key || gezien.has(key)) return false;
        gezien.add(key);
        return true;
      });
      return NextResponse.json({
        success: true,
        reisvoorzieningen: parseReisvoorzieningen(uniekeVoorzieningen),
      });
    }

    if (actie === 'chat') {
      const bericht = String(body.bericht || '').trim();
      if (!bericht) {
        return NextResponse.json({ success: false, fout: 'Leeg bericht' }, { status: 400 });
      }

      const geschiedenis = Array.isArray(body.geschiedenis) ? body.geschiedenis.slice(-8) : [];
      const dagPlanningsLijst = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];

      const context = {
        bestemming: profiel?.bestemming,
        vertrekLocatie: profiel?.vertrekLocatie,
        aantalReizigers: profiel?.aantalReizigers,
        voertuig: profiel?.gekozenHuurVoertuig?.title || profiel?.autoMerkModel,
        dagPlanningsLijst: dagPlanningsLijst.map((d: any, i: number) => ({
          dagNr: d?.dagNr || `Dag ${i + 1}`,
          titel: d?.titel,
          startpunt: d?.startpunt,
          eindpunt: d?.eindpunt,
          beschrijving: d?.beschrijving,
          ochtendActiviteit: d?.ochtendActiviteit,
          middagActiviteit: d?.middagActiviteit,
          acsiCamping: d?.acsiCamping,
          extraHighlights: d?.extraHighlights,
        })),
      };

      const gesprek = geschiedenis
        .map((m: any) => `${m?.rol === 'user' ? 'Reiziger' : 'ReX'}: ${String(m?.tekst || '').slice(0, 800)}`)
        .join('\n');

      const prompt = `Je bent ReX, een vriendelijke en deskundige AI-reisassistent voor camperreizen. Je helpt de reiziger zijn/haar reis aan te passen of advies te geven.

HUIDIGE REIS (JSON):
${JSON.stringify(context)}

GESPREK TOT NU TOE:
${gesprek || '(nog geen eerdere berichten)'}

BERICHT VAN DE REIZIGER: "${bericht}"

Antwoord in het Nederlands, warm en concreet. Je mag de planning aanpassen. Gebruik daarvoor:
- 'dagAanpassingen': een lijst met per dag alléén de gewijzigde velden, met het juiste 'dagNr'. Geldige dagvelden: titel, startpunt, eindpunt, beschrijving, ochtendActiviteit, middagActiviteit, rijAfstandKm, rijUren, aantalNachten, acsiCamping{naam,kenmerk}, extraHighlights.
- 'dagVolgorde': een volledige, nieuwe volgorde van alle dagNrs (bijv. ["Dag 1","Dag 3","Dag 2","Dag 4"]) wanneer de reiziger vraagt om dagen om te draaien, te verplaatsen of in een andere volgorde te zetten.

Specifieke opdrachten:
- "Maak Dag X rustiger": pas ALLEEN die dag aan. Verlaag waar nodig 'rijAfstandKm' en 'rijUren', maak de etappe korter/rustiger en pas 'beschrijving'/'ochtendActiviteit'/'middagActiviteit' aan met een ontspannen programma. Behoud de bestemming en de gekozen camping van die dag.
- "Zoek een camping voor Dag X": zoek voor ALLEEN die dag een passende BESTAANDE camping (of camperplaats) in de buurt van het dag-eindpunt en zet die in 'dagAanpassingen' onder velden.acsiCamping met naam en kenmerk.
Verzin geen onrealistische zaken en wijzig alleen wat nodig is.

Antwoord uitsluitend als JSON:
{
  "antwoord": "warme, concrete reactie aan de reiziger die uitlegt wat je hebt aangepast",
  "dagAanpassingen": [
    { "dagNr": "Dag 4", "velden": { "middagActiviteit": "..." } }
  ],
  "dagVolgorde": []
}
Laat 'dagAanpassingen' leeg en 'dagVolgorde' leeg ([]) als er geen wijziging nodig is.`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.6,
          responseMimeType: 'application/json',
          maxOutputTokens: 4096,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch ? parseJSONSafe(jsonMatch[0]) : { antwoord: textResult };

      return NextResponse.json({
        success: true,
        antwoord: typeof parsed.antwoord === 'string' && parsed.antwoord.trim()
          ? parsed.antwoord
          : 'Ik heb je bericht ontvangen.',
        dagAanpassingen: Array.isArray(parsed.dagAanpassingen) ? parsed.dagAanpassingen : [],
        dagVolgorde: Array.isArray(parsed.dagVolgorde) ? parsed.dagVolgorde.filter((d: unknown) => typeof d === 'string') : [],
      });
    }

    if (actie === 'route_verhaal') {
      const p = profiel || {};
      const dagen = Array.isArray(p.dagPlanningsLijst) ? p.dagPlanningsLijst : [];
      if (dagen.length === 0) {
        return NextResponse.json(
          { success: false, fout: 'Er is eerst een dagplanning nodig voordat ReX het routeverhaal kan schrijven.' },
          { status: 400 }
        );
      }
      const landen = Array.isArray(p.multiCountryLijst) && p.multiCountryLijst.length > 0
        ? p.multiCountryLijst.join(', ')
        : (p.bestemming || 'de bestemming');
      const routeSamenvatting = {
        vertrek: p.vertrekLocatie || '',
        bestemming: p.bestemming || '',
        landen,
        reisstijl: p.reisStijl || '',
        aantalNachten: p.totaalNachten || null,
        gezelschap: p.gezelschap || '',
        aantalPersonen: p.aantalPersonen || null,
        aantalKinderen: p.aantalKinderen || null,
        voertuig: p.gekozenHuurVoertuig?.title || p.camperType || p.caravanType || p.autoMerkModel || '',
        sfeer: Array.isArray(p.sfeer) ? p.sfeer : [],
        interesses: Array.isArray(p.specifiekeInteresses) ? p.specifiekeInteresses : [],
        reisritme: p.reisritme || '',
        budget: p.budgetNiveau || '',
        hotels: p.hotelOvernachtingen === true ? (p.hotelComfortNiveau || 'Comfort') : false,
        dagen: dagen.slice(0, 30).map((d: any, i: number) => ({
          dag: d?.dagNr || `Dag ${i + 1}`,
          titel: d?.titel || '',
          start: d?.startpunt || '',
          eind: d?.eindpunt || '',
          rijAfstandKm: d?.rijAfstandKm || null,
          overnachting: d?.acsiCamping?.naam || '',
          highlights: (Array.isArray(d?.extraHighlights) ? d.extraHighlights : [])
            .slice(0, 5)
            .map((h: any) => h?.naam)
            .filter(Boolean),
        })),
        topHighlights: (Array.isArray(p.interessanteBezienswaardighedenKaart) ? p.interessanteBezienswaardighedenKaart : [])
          .slice(0, 15)
          .map((h: any) => h?.naam)
          .filter(Boolean),
      };
      const prompt = `Je bent ReX, de persoonlijke AI-roadtrip-expert van RoadXplorer. Vat in het Nederlands kort samen WAAROM je voor dit HELE reisplan hebt gekozen.

REISGEGEVENS (JSON):
${JSON.stringify(routeSamenvatting)}

Richtlijnen:
- Schrijf in "routeKernzin" één kernzin van maximaal 20 woorden die de rode draad van de hele reis samenvat (bijv. "Eén rustige lus door de Alpen, met korte dagen en overnachten dicht bij de mooiste wandelingen.").
- Zet in "routeRedenen" 3 tot 4 korte redenen waarom je voor dit hele reisplan koos. Elke reden is een object met "thema" (kies uit: route, tempo, overnachting, beleving, praktisch), "titel" (2-4 woorden) en "uitleg" (maximaal 15 woorden).
- Dek samen de hele reis: route/landen/volgorde, tempo/rijafstanden, overnachtingen (campings/hotels), highlights/sfeer en eventueel voertuig/praktisch.
- Spreek de reizigers aan met "jullie" of "je"; geen opsomming van losse highlights en geen dubbele redenen.
- Gebruik uitsluitend feiten uit de bovenstaande reisgegevens; verzin geen nieuwe plaatsen, campings, hotels of highlights.

Antwoord uitsluitend als pure JSON (geen \`\`\`json markdown):
{
  "routeKernzin": "...",
  "routeRedenen": [
    { "thema": "route", "titel": "...", "uitleg": "..." },
    { "thema": "tempo", "titel": "...", "uitleg": "..." },
    { "thema": "overnachting", "titel": "...", "uitleg": "..." },
    { "thema": "beleving", "titel": "...", "uitleg": "..." }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, responseMimeType: 'application/json', maxOutputTokens: 900 },
      });
      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch ? parseJSONSafe(jsonMatch[0]) : {};
      const routeKernzin = typeof parsed?.routeKernzin === 'string' ? parsed.routeKernzin.trim() : '';
      const routeRedenen = Array.isArray(parsed?.routeRedenen)
        ? parsed.routeRedenen
            .map((r: any) => ({
              thema: String(r?.thema || 'route').trim().toLowerCase(),
              titel: String(r?.titel || '').trim(),
              uitleg: String(r?.uitleg || '').trim(),
            }))
            .filter((r: any) => r.titel && r.uitleg)
            .slice(0, 4)
        : [];
      if (!routeKernzin && routeRedenen.length === 0) {
        return NextResponse.json({ success: false, fout: 'ReX gaf geen route-uitleg terug.' }, { status: 500 });
      }
      return NextResponse.json({ success: true, routeKernzin, routeRedenen });
    }

    if (actie === 'genereer_plan') {
      // Sanitize profiel: alleen velden die nodig zijn voor routeplanning, geen PII
      const p = profiel || {};
      const sanitizedProfiel = {
        totaalNachten: p.totaalNachten,
        gekozenRouteOptie: p.gekozenRouteOptie,
        vertrekLocatie: p.vertrekLocatie,
        aankomstLocatie: p.aankomstLocatie,
        bestemming: p.bestemming,
        multiCountryLijst: p.multiCountryLijst,
        reisStijl: p.reisStijl,
        voertuigType: p.voertuigType,
        camperType: p.camperType,
        caravanType: p.caravanType,
        gekozenHuurVoertuig: p.gekozenHuurVoertuig ? {
          title: p.gekozenHuurVoertuig.title,
          type: p.gekozenHuurVoertuig.type,
          lengte: p.gekozenHuurVoertuig.lengte,
          hoogte: p.gekozenHuurVoertuig.hoogte,
          personen: p.gekozenHuurVoertuig.personen,
        } : undefined,
        autoMerkModel: p.autoMerkModel,
        maxTrekgewichtKg: p.maxTrekgewichtKg,
        lengteMeter: p.lengteMeter,
        hoogteMeter: p.hoogteMeter,
        breedteMeter: p.breedteMeter,
        gewichtKg: p.gewichtKg,
        milieuklasse: p.milieuklasse,
        aantalPersonen: p.aantalPersonen,
        aantalKinderen: p.aantalKinderen,
        huisdierenMee: p.huisdierenMee,
        sfeer: p.sfeer,
        camperErvaring: p.camperErvaring,
        reisritme: p.reisritme,
        campingVoorkeur: p.campingVoorkeur,
        campingOvernachtingen: p.campingOvernachtingen,
        campingStrategie: ['alles', 'mix', 'afwisselend', 'geen'].includes(String(p.campingStrategie)) ? p.campingStrategie : undefined,
        campingSpecifiekeDagen: (Array.isArray(p.campingSpecifiekeDagen)
          ? Array.from(new Set<number>(p.campingSpecifiekeDagen.map((d: any) => Number(d)).filter((d: number) => Number.isInteger(d) && d >= 1))).sort((a, b) => a - b)
          : []) as number[],
        andereAccommodaties: (Array.isArray(p.andereAccommodaties)
          ? Array.from(new Set<string>(p.andereAccommodaties.filter((t: any) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis')))
          : []) as string[],
        hotelOvernachtingen: p.hotelOvernachtingen,
        hotelComfortNiveau: p.hotelComfortNiveau,
        tolwegenVoorkeur: p.tolwegenVoorkeur,
        specifiekeInteresses: p.specifiekeInteresses,
        budgetNiveau: p.budgetNiveau,
        maxRijUrenHeenreis: p.maxRijUrenHeenreis,
        maxRijUrenOpBestemming: p.maxRijUrenOpBestemming,
      };
      // NB: bewust NIET meegenomen: username, voorWie, specifiekeWensen, voertuigEigenVoorkeuren, notities,
      // dagPlanningsLijst, vertrekLat, vertrekLng, shareToken, etc. De voertuiggegevens
      // (type, campertype, merk/model, maten, gewicht, trekgewicht) gaan WEL mee zodat
      // ReX de route op het voertuig kan afstemmen.

      const aantalDagen = Math.max(1, Number(sanitizedProfiel?.totaalNachten) || 7);
      const totaalDagen = Math.max(1, Math.floor(Number(body.totaalDagen) || aantalDagen));
      const deelStart = Math.max(1, Math.min(totaalDagen, Math.floor(Number(body.deelStart) || 1)));
      const deelEind = Math.max(deelStart, Math.min(totaalDagen, Math.floor(Number(body.deelEind) || totaalDagen)));
      const isDeel = deelStart > 1 || deelEind < totaalDagen;
      const deelAantal = deelEind - deelStart + 1;
      const vorigeEindpunt = typeof body.vorigeEindpunt === 'string' ? body.vorigeEindpunt.trim().slice(0, 120) : '';
      const routeStijl = sanitizedProfiel?.gekozenRouteOptie || 'De Natuur & Scenic Route';
      
      const vertrek = sanitizedProfiel?.vertrekLocatie || 'Nederland (Utrecht)';
      const aankomst = sanitizedProfiel?.aankomstLocatie || sanitizedProfiel?.bestemming || 'Noorwegen';
      const bestemming = sanitizedProfiel?.bestemming || 'Noorwegen';
      const gekozenLandenRoute: string[] = Array.isArray(sanitizedProfiel?.multiCountryLijst)
        ? sanitizedProfiel.multiCountryLijst.map((l: any) => String(l || '').trim()).filter(Boolean)
        : [];
      const landenCombinatie = controleerLandenCombinatie(gekozenLandenRoute);
      if (!landenCombinatie.compatibel) {
        return NextResponse.json(
          { success: false, fout: landenCombinatie.melding || 'De gekozen landen kunnen niet in één autoreis worden gecombineerd.' },
          { status: 400 }
        );
      }
      const landen = gekozenLandenRoute.length > 0 ? gekozenLandenRoute.join(', ') : bestemming;
      const landenVolgordeTekst = gekozenLandenRoute.length > 0
        ? gekozenLandenRoute.map((l: string, i: number) => `${i + 1}. ${l}`).join(' → ')
        : bestemming;
      const isMultiCountry = gekozenLandenRoute.length > 1 || landen.includes(',') || landen.includes('&');
      const isFlyDrive = sanitizedProfiel?.reisStijl === 'fly_drive' || sanitizedProfiel?.voertuigType === 'fly_drive';
      const introRegio = isFlyDrive
        ? `van ${vertrek} naar ${aankomst} via ${landen} (Fly & Drive: huur een voertuig ter plekke, start de rondreis bij ${vertrek} en eindig bij ${aankomst})`
        : `van ${vertrek} naar ${landen}`;

      const sfeer = Array.isArray(sanitizedProfiel?.sfeer) ? sanitizedProfiel.sfeer.join(', ') : (sanitizedProfiel?.sfeer || 'Natuur & Vrijheid');
      const isSteden = sfeer.toLowerCase().includes('stad') || sfeer.toLowerCase().includes('cultuur');
      const isNatuur = sfeer.toLowerCase().includes('natuur') || sfeer.toLowerCase().includes('off-grid') || sfeer.toLowerCase().includes('hike');

      const voertuigType = sanitizedProfiel?.voertuigType || 'Camper';
      const huurTitel = sanitizedProfiel?.gekozenHuurVoertuig?.title || '';
      const voertuigLengte = sanitizedProfiel?.gekozenHuurVoertuig?.lengte || sanitizedProfiel?.lengteMeter || 6.0;
      const voertuigHoogte = sanitizedProfiel?.hoogteMeter || 2.8;
      const voertuigBreedte = sanitizedProfiel?.breedteMeter || 2.3;
      const breedteTekst = Number(sanitizedProfiel?.breedteMeter) > 0 ? `, breedte: ${voertuigBreedte}m` : '';
      const isCaravan = voertuigType.includes('caravan');
      const totaalReizigers = (Number(sanitizedProfiel?.aantalPersonen) || 2) + (Number(sanitizedProfiel?.aantalKinderen) || 0);

      const maxRijHeen = sanitizedProfiel?.maxRijUrenHeenreis || 6;
      const maxRijLokaal = sanitizedProfiel?.maxRijUrenOpBestemming || 2.5;

      const voertuigTypeLabels: Record<string, string> = {
        huur_camper: 'Huurcamper (via RoadXplorer)',
        huur_caravan: 'Huurcaravan (via RoadXplorer)',
        eigen_camper: 'Eigen camper',
        eigen_caravan: 'Eigen caravan achter de auto',
        huur_auto: 'Auto',
        eigen_auto: 'Eigen auto',
        fly_drive: 'Vlieg & Huur ter plekke',
      };
      const voertuigTypeLabel = voertuigTypeLabels[String(voertuigType)] || (isCaravan ? 'Caravan' : 'Camper');
      const camperTypeTekst = sanitizedProfiel?.camperType ? `, campertype: ${sanitizedProfiel.camperType}` : '';
      const caravanTypeTekst = sanitizedProfiel?.caravanType ? `, caravantype: ${sanitizedProfiel.caravanType}` : '';
      const autoModelTekst = sanitizedProfiel?.autoMerkModel ? `, auto: ${sanitizedProfiel.autoMerkModel}` : '';
      const trekgewichtTekst = Number(sanitizedProfiel?.maxTrekgewichtKg) > 0
        ? `, max trekgewicht: ${sanitizedProfiel.maxTrekgewichtKg} kg`
        : '';
      const gewichtTekst = Number(sanitizedProfiel?.gewichtKg) > 0
        ? `, gewicht: ${sanitizedProfiel.gewichtKg} kg`
        : '';
      const milieuklasseTekst = sanitizedProfiel?.milieuklasse ? `, milieuklasse: ${sanitizedProfiel.milieuklasse}` : '';
      const huurKm = sanitizedProfiel?.gekozenHuurVoertuig?.type ? `, type: ${sanitizedProfiel.gekozenHuurVoertuig.type}` : '';
      const voertuigBeschrijving = huurTitel
        ? `${huurTitel}${huurKm} (Lengte ca. ${voertuigLengte}m, Hoogte ca. ${voertuigHoogte}m, geschikt voor ${totaalReizigers} personen)`
        : `${voertuigTypeLabel}${camperTypeTekst}${caravanTypeTekst}${autoModelTekst} (Lengte: ${voertuigLengte}m, Hoogte: ${voertuigHoogte}m${breedteTekst}${gewichtTekst}${trekgewichtTekst}${milieuklasseTekst}, ${totaalReizigers} pers.)`;

      const camperErvaring = sanitizedProfiel?.camperErvaring || 'Ervaren';
      const reisritme = sanitizedProfiel?.reisritme || 'Evenwichtig tempo (afwisselend reizen en rustdagen)';
      const campingStrategie = (['alles', 'mix', 'afwisselend', 'geen'].includes(String(sanitizedProfiel?.campingStrategie))
        ? sanitizedProfiel.campingStrategie
        : null) as 'alles' | 'mix' | 'afwisselend' | 'geen' | null;
      const andereTypes = (Array.isArray(sanitizedProfiel?.andereAccommodaties) ? sanitizedProfiel.andereAccommodaties : [])
        .filter((t: string) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis') as string[];
      const andereTypeLabels: Record<string, string> = { hotel: 'hotels', bnb: 'B&B', vakantiehuis: 'vakantiehuizen' };
      const andereTypeKenmerken: Record<string, string> = { hotel: 'Hotel', bnb: 'B&B', vakantiehuis: 'Vakantiehuis' };
      const andereTypeTekst = andereTypes.map((t) => andereTypeLabels[t]).join(' / ') || 'hotels';
      const metCampings = campingStrategie ? campingStrategie !== 'geen' : sanitizedProfiel?.campingOvernachtingen !== false;
      const metHotels = campingStrategie
        ? (campingStrategie === 'mix' || campingStrategie === 'afwisselend' || (campingStrategie === 'geen' && andereTypes.length > 0))
        : sanitizedProfiel?.hotelOvernachtingen === true;
      const hotelComfort = sanitizedProfiel?.hotelComfortNiveau || 'Comfort';
      const maxOvernachtingsDag = Math.max(1, aantalDagen - 1);
      const campingDagen = Array.isArray(sanitizedProfiel?.campingSpecifiekeDagen)
        ? sanitizedProfiel.campingSpecifiekeDagen.filter((d: number) => d >= 1 && d <= maxOvernachtingsDag)
        : [];
      const overigeOvernachtingsDagen = Array.from({ length: maxOvernachtingsDag }, (_, index) => index + 1)
        .filter((dag) => !campingDagen.includes(dag));

      // Deterministische verdeling voor 'mix': ongeveer 50/50 campings en
      // overige accommodaties, en elk gekozen overig type komt minimaal één
      // keer voor zodra er genoeg overnachtingsdagen zijn.
      const overnachtingsDagen = Array.from({ length: maxOvernachtingsDag }, (_, index) => index + 1);
      const andereTypesKort = andereTypes.length > 0 ? andereTypes : ['hotel'];
      const typeLabelsKort: Record<string, string> = { camping: 'camping', hotel: 'hotel', bnb: 'B&B', vakantiehuis: 'vakantiehuis' };
      const overnachtingToewijzing: Record<number, string> = {};
      if (campingStrategie === 'mix' && andereTypes.length > 0) {
        const campingAantalMix = Math.min(
          overnachtingsDagen.length,
          Math.max(1, Math.round(overnachtingsDagen.length / 2))
        );
        const campingDagenMix = overnachtingsDagen
          .filter((_, index) => index % 2 === 0)
          .slice(0, campingAantalMix);
        const overigeDagenMix = overnachtingsDagen.filter((dag) => !campingDagenMix.includes(dag));
        campingDagenMix.forEach((dag) => { overnachtingToewijzing[dag] = 'camping'; });
        overigeDagenMix.forEach((dag, index) => {
          overnachtingToewijzing[dag] = andereTypesKort[index % andereTypesKort.length];
        });
      } else if (campingStrategie === 'afwisselend' && andereTypes.length > 0) {
        campingDagen.forEach((dag) => { overnachtingToewijzing[dag] = 'camping'; });
        overigeOvernachtingsDagen.forEach((dag, index) => {
          overnachtingToewijzing[dag] = andereTypesKort[index % andereTypesKort.length];
        });
      } else if (campingStrategie === 'geen' && andereTypes.length > 0) {
        overnachtingsDagen.forEach((dag, index) => {
          overnachtingToewijzing[dag] = andereTypesKort[index % andereTypesKort.length];
        });
      }
      const overnachtingVerdelingTekst = overnachtingsDagen
        .filter((dag) => overnachtingToewijzing[dag])
        .map((dag) => `dag ${dag}: ${typeLabelsKort[overnachtingToewijzing[dag]] || overnachtingToewijzing[dag]}`)
        .join(', ');
      const overnachtingVerdelingInstructie = overnachtingVerdelingTekst
        ? `\n- VERPLICHTE OVERNACHTINGSVERDELING (volg exact): ${overnachtingVerdelingTekst}. Elk gekozen overig type (${andereTypes.join(', ')}) moet minimaal één keer voorkomen zodra er genoeg overnachtingsdagen zijn. Zet per dag het juiste type in "acsiCamping.verblijfType" en gebruik in "kenmerk" het werkelijke type (bijv. "Hotel • ...", "B&B • ...", "Vakantiehuis • ...").`
        : '';
      const campingVoorkeur = metCampings
        ? (sanitizedProfiel?.campingVoorkeur && sanitizedProfiel.campingVoorkeur !== 'Kwaliteitscampings met goede faciliteiten'
          ? sanitizedProfiel.campingVoorkeur
          : 'Kleine Natuurcampings')
        : 'Geen campings meegenomen in de planning';
      const gratisOvernachtenDeel = !metCampings
        ? ', GEEN campings of camperplaatsen meenemen (de reiziger wil geen campings)'
        : ', en ALTIJD 1-3 BESTAANDE, LEGALE gratis camperplaatsen/aires/Stellplätze per land/regio wanneer gratis overnachten daar volgens de lokale regels is toegestaan (type "camperplaats", "gratis": true, met regels/maximale verblijfsduur in de beschrijving; bij een verbod GEEN illegale wildkampeerplekken verzinnen en alleen legale alternatieven of niets)';
      const campingVoorzieningenInstructie = campingStrategie === 'mix'
        ? `, meerdere ECHTE campings per regio/etappe (vooral voor campingdagen), steeds dicht bij het dag-eindpunt van de betreffende dag (bij voorkeur binnen 10 km) met "aanbevolenDag" van die dag${gratisOvernachtenDeel}`
        : campingStrategie === 'afwisselend'
          ? `, meerdere ECHTE campings per regio voor de campingdagen (dag ${campingDagen.join(', ')}), steeds dicht bij het dag-eindpunt van die dag (bij voorkeur binnen 10 km) met "aanbevolenDag"${gratisOvernachtenDeel}`
          : metCampings
            ? `, meerdere ECHTE campings per regio/etappe (méér dan alleen de geplande overnachting), steeds dicht bij het dag-eindpunt van de betreffende dag (bij voorkeur binnen 10 km) met "aanbevolenDag"${gratisOvernachtenDeel}`
            : gratisOvernachtenDeel;
      const overnachtingStatus = campingStrategie === 'alles'
        ? 'alle nachten op campings (behalve de terugreisdag)'
        : campingStrategie === 'mix'
          ? `evenwichtige mix van campings en ${andereTypeTekst} (comfort & budget andere accommodaties: ${hotelComfort}); ReX bepaalt de verdeling`
          : campingStrategie === 'afwisselend'
            ? `afwisselend: campings op dag ${campingDagen.join(', ')} en ${andereTypeTekst} op de overige nachten (comfort & budget: ${hotelComfort})`
            : campingStrategie === 'geen'
              ? `geen campings${andereTypes.length > 0 ? `; overnachten in ${andereTypeTekst} (comfort & budget: ${hotelComfort})` : ' en geen andere overnachtingen'}`
              : metCampings && metHotels
              ? `zowel campings als hotels (hotelcomfort & budget: ${hotelComfort})`
              : metHotels
                ? `hotels (hotelcomfort & budget: ${hotelComfort}); geen campings`
                : metCampings
                  ? 'campings'
                  : 'geen campings en geen hotels';
      const andereKenmerkVoorbeeld = andereTypes.length > 0
        ? `${andereTypes.map((t) => `${andereTypeKenmerken[t]} • ${hotelComfort}`).join(' / ')} • bestaande voorzieningen`
        : `Hotel • ${hotelComfort} • bestaande voorzieningen`;
      const overnachtingEis = campingStrategie === 'geen'
        ? (andereTypes.length > 0
          ? `GEEN CAMPINGS: de reiziger wil niet op campings overnachten, wel in ${andereTypeTekst} (comfort & budget: ${hotelComfort}). Volg de verplichte overnachtingsverdeling hierboven exact. Elke overnachtingsdag (behalve de laatste terugreisdag) krijgt een bestaande accommodatie uit de gekozen types in het "acsiCamping"-veld, met het juiste "verblijfType" en in "kenmerk" het werkelijke type (bijv. "${andereKenmerkVoorbeeld}"). Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat en noem nergens campings of camperplaatsen als overnachting.`
          : `GEEN CAMPINGS OF HOTELS: de reiziger wil geen campings en geen andere accommodaties in de planning. Laat 'acsiCamping' en overnachting-velden weg (of null) en noem geen campings, hotels, B&B's of vakantiehuizen in 'reisvoorzieningen'. Elke dag moet wel concrete highlight(s)/activiteiten met coördinaten hebben, zodat de kaart zichtbare stops toont. Verzin niets.`)
        : campingStrategie === 'mix'
        ? `MIX CAMPINGS & ANDERE ACCOMMODATIES: de reiziger wil een evenwichtige mix van campings en ${andereTypeTekst} (comfort & budget andere accommodaties: ${hotelComfort}). Volg de verplichte overnachtingsverdeling hierboven exact. Elke dag (behalve de laatste terugreisdag) krijgt één overnachting in "acsiCamping": zet in "verblijfType" exact "camping", "hotel", "bnb" of "vakantiehuis" en gebruik in "kenmerk" het werkelijke type met ${hotelComfort} (bijv. "${andereKenmerkVoorbeeld}"). Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
        : campingStrategie === 'afwisselend'
          ? `AFWISSELEN CAMPING & ANDERE ACCOMMODATIES: de reiziger wil op dag ${campingDagen.join(', ')} overnachten op een camping en op de overige overnachtingsdagen (dag ${overigeOvernachtingsDagen.join(', ')}) in ${andereTypeTekst} (comfort & budget: ${hotelComfort}). Volg de verplichte overnachtingsverdeling hierboven exact (de laatste dag is terugreis zonder overnachting). Zet elke overnachting in "acsiCamping" met het juiste "verblijfType" en in "kenmerk" het werkelijke type (bijv. "${andereKenmerkVoorbeeld}"). Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
          : campingStrategie === 'alles'
            ? `CAMPINGS & STOPPLAATSEN: de reiziger wil alle nachten op een camping doorbrengen. Elke bestemming/etappe-eindpunt moet een concrete camping/overnachting EN/OF concrete highlight(s) met coördinaten hebben, zodat er op de kaart altijd een zichtbare camping of bezienswaardigheid bij de stop hoort. Echte campings ${isFlyDrive ? 'en camperparken ter plekke' : '(liefst ACSI of bekende campings)'} met bestaande namen. ELKE dag krijgt een camping, BEHALVE de laatste dag (dan rijd je naar huis). Geef per camping de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een campingnaam of coördinaat. Noem geen hotels, B&B's of vakantiehuizen als overnachting.`
            : metCampings && metHotels
              ? `CAMPINGS & HOTELS: de reiziger wil zowel campings als hotels meenemen in de planning (hotelcomfort: ${hotelComfort}). Kies per dag/etappe een passende overnachting: een camping waar dat past bij de sfeer/regio, of een hotel voor stedelijke/comfortdagen. Elke dag (behalve de laatste dag) krijgt één overnachting in "acsiCamping": bij een camping een bestaande campingnaam, bij een hotel een bestaand hotel met in "kenmerk" o.a. "Hotel • ${hotelComfort}". Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
              : metHotels
                ? `HOTELS & OVERNACHTINGEN: de reiziger wil geen campings, maar hotels meenemen in de planning (hotelcomfort: ${hotelComfort}). Elke bestemming/etappe-eindpunt (behalve de laatste dag) krijgt een concreet, bestaand hotel met ECHTE naam, plaats en ECHTE GPS-coördinaten (lat/lng) in het "acsiCamping"-overnachtingsobject, met in "kenmerk" o.a. "Hotel • ${hotelComfort}". Verzin NOOIT een hotelnaam of coördinaat en noem geen campings.`
                : metCampings
                  ? `CAMPINGS & STOPPLAATSEN: elke bestemming/etappe-eindpunt moet een concrete camping/overnachting EN/OF concrete highlight(s) met coördinaten hebben, zodat er op de kaart altijd een zichtbare camping of bezienswaardigheid bij de stop hoort. Echte campings ${isFlyDrive ? 'en camperparken ter plekke' : '(liefst ACSI of bekende campings)'} met bestaande namen. ELKE dag krijgt een camping, BEHALVE de laatste dag (dan rijd je naar huis). Geef per camping de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een campingnaam of coördinaat.`
                  : `GEEN CAMPINGS OF HOTELS: de reiziger wil geen campings en geen hotels in de planning. Laat 'acsiCamping' en overnachting-velden weg (of null) en noem geen campings of hotels in 'reisvoorzieningen'. Elke dag moet wel concrete highlight(s)/activiteiten met coördinaten hebben, zodat de kaart zichtbare stops toont. Verzin niets.`;
      const overnachtingAfstandEis = (metCampings || metHotels)
        ? ` De overnachting is de LAATSTE stop van de dag: plaats de camping/accommodatie na alle highlights en activiteiten in de dagplanning. De overnachting voor elke overnachtingsdag moet dicht bij het dag-eindpunt van die dag liggen (bij voorkeur binnen 10 km / max 20 minuten rijden van het eindpunt) en niet dicht bij het vertrekpunt, tenzij het dag-eindpunt daar ligt of de reiziger expliciet om een korte eerste dag vraagt. Gebruik dezelfde plaats/regio als het dag-eindpunt en geef de juiste GPS-coördinaten van de overnachting.${overnachtingVerdelingInstructie}`
        : '';
      const tolwegenVoorkeur = sanitizedProfiel?.tolwegenVoorkeur || 'Snelste en meest comfortabele route';
      const interesses = Array.isArray(sanitizedProfiel?.specifiekeInteresses) && sanitizedProfiel.specifiekeInteresses.length > 0
        ? sanitizedProfiel.specifiekeInteresses.join(', ')
        : 'Panoramische natuur, lokale cultuur & ontspannen kamperen';
      // specifiekeWensen bewust NIET meegenomen - privacy

      const deelInstructie = isDeel
        ? `\n\nDEELOPDRACHT (belangrijk):
- Genereer in deze stap uitsluitend de dagplanning voor dag ${deelStart} t/m dag ${deelEind} (${deelAantal} dagen) van de totale reis van ${totaalDagen} dagen.
- Behoud dezelfde route, rijtijden en logica alsof je de hele reis in één keer plant.
- ${vorigeEindpunt ? `De vorige dag eindigde in ${vorigeEindpunt}; laat dag ${deelStart} hier logisch op aansluiten.` : `Start de reis vanuit ${vertrek}.`}
- Nummer de dagen exact als "Dag ${deelStart}" tot en met "Dag ${deelEind}".
- Laat 'interessanteBezienswaardighedenKaart' en 'reisvoorzieningen' in deze deelstap leeg ([]); die worden apart opgehaald. Richt je volledig op de dagplanning.
- Zorg voor minimaal 1 concrete wandelroute per dag in deze deelplanning.`
        : '';

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een ultra-realistische, zeer gedetailleerde en complete dag-tot-dag camper reisplanning van exact ${isDeel ? totaalDagen : aantalDagen} dagen ${introRegio} voor de reiziger.${deelInstructie}

BELANGRIJK: NIETS VERZINNEN. ALLE PLAATSNAMEN, WEGEN, BEZIENSWAARDIGHEDEN, WANDELROUTES EN CAMPINGS MOETEN ECHT BESTAAN IN DE WERKELIJKHEID MET REËLE AFSTANDEN EN (ZO GOED MOGELIJK) REËLE COÖRDINATEN.

${isMultiCountry ? `MULTI-COUNTRY ROUTE INSTRUCTIE:
De reiziger bezoekt meerdere landen in deze bevestigde routevolgorde: ${landenVolgordeTekst}.
- Bezoek de landen in exact deze volgorde en plan logische grensovergangen tussen de landen.
- Vermijd onnodig heen-en-weer reizen; elke dag/etappe hoort bij één land/regio.
- Respecteer het totaal van ${aantalDagen} dagen. Verdeel de dagen evenwichtig over de landen op basis van de beschikbare nachten; als er weinig nachten per land zijn (door de gebruiker bevestigd), plan dan kortere stops en meer reisdagen in plaats van een land over te slaan.
- Houd rekening met tolwegen/vignetten (zoals in Oostenrijk/Zwitserland) en ferry's waar nodig.
- Alle highlights en campings moeten binnen de gekozen landen liggen.` : `BESTEMMING: ${bestemming}`}

GEKOZEN ROUTESTIJL & SFEER:
- Stijl: ${routeStijl}
- Sfeervoorkeuren: ${sfeer}
- Interesses van het gezelschap: ${interesses}
- Camper-ervaring: ${camperErvaring} ${camperErvaring.toLowerCase().includes('beginner') ? '(LET OP: Reiziger is beginner met camper/caravan! Vermijd krappe haarspeldbochten, extreem steile passen en kies campings met ruime inrij-plaatsen).' : '(Ervaren bestuurder: panoramische bergpassen en binnendoorroutes zijn welkom).'}
- Gewenst reisritme: ${reisritme} ${reisritme.toLowerCase().includes('rustig') ? '(LET OP: Rustig tempo gewenst! Plan waar logisch 2 opeenvolgende nachten op dezelfde camping zodat een dag een rustige lokale verkenningsdag wordt met weinig kilometers).' : ''}
- Campingvoorkeur: ${campingVoorkeur}
- Tolwegenvoorkeur: ${tolwegenVoorkeur}
${isSteden ? '- De reiziger heeft voorkeur voor steden/cultuur: kies overnachtingen en camperparkings die goed bereikbaar zijn voor stadsbezoeken, met P+R of openbaar vervoer naar het centrum.' : ''}
${isNatuur ? '- De reiziger houdt van natuur en off-grid: kies campings aan meren, rivieren, bergen en panoramische natuurparken. **Belangrijk: plan per dag minimaal TWEE actieve wandelingen/natuurwandelingen met realistische wandeltijden (bijv. 1.5-3 uur per wandeling), niet alleen korte stops.**' : ''}

REISGEZELSCHAP & VOERTUIG:
- Reizigers: ${totaalReizigers} personen ${sanitizedProfiel?.aantalKinderen ? `inclusief ${sanitizedProfiel.aantalKinderen} kinderen` : ''}
- Huisdieren: ${sanitizedProfiel?.huisdierenMee ? 'Ja (alle geselecteerde campings MOETEN honden/huisdieren toelaten)' : 'Nee'}
- Vervoermiddel: ${voertuigBeschrijving}
- VOERTUIGAFSTEMMING (verplicht): Stem de route, wegtipes en campings af op dit specifieke voertuig (${voertuigTypeLabel}${camperTypeTekst}${caravanTypeTekst}${autoModelTekst}).${isCaravan ? ' Houd rekening met de caravantrekker, trekgewicht en lengte van de combinatie bij de route en wegtipes (vermijd smalle steile straatjes in historische centra). Sluit campings niet standaard uit op grootte: de meeste campings zijn prima geschikt; noem alleen concreet als de laatste toegangsweg of inrit aandacht vraagt.' : ' Houd rekening met de lengte, hoogte en het gewicht van deze camper bij de route en wegtipes: vermijd lage tunnels/bruggen, smalle bergwegen en steile haarspeldbochten waar dat nodig is. Sluit campings niet standaard uit op grootte: de meeste campings zijn goed bereikbaar; noem alleen concreet als de laatste toegangsweg of inrit aandacht vraagt.'}
- Max rij-uren per dag tijdens doorreis/heenreis: ${isFlyDrive ? 'Geen — vliegtuig & Drive, start direct op bestemming' : `maximaal ${maxRijHeen} uur`}.
- Max rij-uren per dag op bestemming: maximaal ${maxRijLokaal} uur.
- Overnachtingen: ${overnachtingStatus}
${metCampings ? `- Campingcomfort & budgetniveau: ${sanitizedProfiel?.budgetNiveau || 'Comfort'}` : ''}
${metHotels ? `- Comfort & dagbudget overige accommodaties (${andereTypeTekst}): ${hotelComfort}` : ''}
${campingStrategie === 'afwisselend' ? `- Campingdagen: dag ${campingDagen.join(', ')}; overige accommodatiedagen: dag ${overigeOvernachtingsDagen.join(', ')}` : ''}
${!metCampings && !metHotels ? '- Campings en hotels: NIET meenemen in de planning (geen acsiCamping/overnachtingen; alleen route, etappes en highlights).' : ''}

STRIKTE EISEN VOOR RIJKE OUTPUT:
1. Exact ${aantalDagen} opeenvolgende dagen in "dagPlanningsLijst". Dag 1 start in ${isFlyDrive ? aankomst : vertrek}. Eindpunt is ${isFlyDrive ? vertrek : landen}. Vul per dag ook "eindpuntLat" en "eindpuntLng" met de ECHTE GPS-coördinaten van het dag-eindpunt.
2. Reële afstanden in kilometers en reële camper-reistijden in uren (campers rijden gemiddeld 75-90 km/u op hoofdwegen).
3. ${overnachtingEis}${overnachtingAfstandEis} De overnachting is altijd de allerlaatste stop van de dag (na ochtend, middag, highlights en wandelingen).
4. Echte, herkenbare wandelroutes met de officiële trailnaam, een concreet trailhead/startpunt (parkeerplaats of nabijgelegen dorp), reële afstand (km), wandeltijd en intensiteit. Gebruik geen generieke namen zoals "Natuurwandeling" of "Alternatieve wandeling" en verzin geen routes.
5. PER DAG: voeg in "extraHighlights" minimaal 2 tot 4 concrete, ECHTE bezienswaardigheden/stops/viewpoints toe die bij die dag/etappe horen. Alleen hoogwaardige must-see highlights die een omweg écht waard zijn; geen zwakke opvulling, geen generieke dorpen/viewpoints, niets verzinnen — bij twijfel weglaten. Geef per highlight: naam, categorie, beschrijving, realistische "bezoektijd", ECHTE GPS-coördinaten "lat" en "lng", "plaats", en de eilandvelden "island", "ferryNodig", "ferryNaam", "ferryMaatschappij", "ferryVertrekhaven", "ferryAankomsthaven" (alleen invullen als het om een echte ferryverbinding gaat; anders false/leeg).
6. PER DAG: voeg 3 tot 4 "wandeling" objecten toe (dus meerdere opties per dag). Elke route heeft een bestaande, specifieke naam, startpunt, korte routeomschrijving, afstand in km, duur in uren/minuten, intensiteit en wandeltijd. Kies routes die daadwerkelijk bij de plaats/regio van die dag liggen. Als je geen concrete route kunt noemen, laat die wandeling weg in plaats van een naam of afstand te verzinnen. Varieer tussen eenvoudige en uitdagende routes. **BELANGRIJK: genereer over de HELE reis MINIMAAL 20 concrete wandelroutes in totaal (verdeel ze over de dagen; 3-4 per dag waar mogelijk). Het totale aantal wandelingen in de response mag nooit onder de 20 komen.**
7. In "interessanteBezienswaardighedenKaart": genereer 20-30 ECHTE, uitzonderlijke highlights/sights langs de hele route met ECHTE GPS lat en lng coördinaten, verspreid over alle dagen/regio's. Alleen highlights die de moeite van een omweg waard zijn; geen opvulling of verzonnen plekken. Vul "aanbevolenDag" in (dagnummer) en dezelfde eiland-/ferryvelden ("island", "ferryNodig", "ferryNaam", "ferryMaatschappij", "ferryVertrekhaven", "ferryAankomsthaven") in. Eilandhighlights alleen opnemen als ze uitzonderlijk genoeg zijn voor een veerbootovertocht én de ferryverbinding echt bestaat; vermeld dan de echte ferrygegevens. Anders een sterk vasteland-alternatief kiezen. STRICT: alle highlights MOETEN liggen in het land(en) dat de reiziger heeft gekozen (${landen}). Geen enkele highlight buiten de gekozen bestemming/landen. Verifieer dat elke GPS-coördinaat binnen de grenzen van de gekozen land(en) valt.
8. Maak beschrijvingen concreet en nuttig (waarom bijzonder, wat te doen/zien), niet vaag.
9. Ochtendactiviteit en middagactiviteit moeten gebaseerd zijn op WAARHEID en bestaande locaties/plaatsen. Verzin geen fictieve activiteiten, routes of bestemmingen. Elke activiteit moet een reële, bestaande locatie zijn die in het gekozen land/regio ligt.
10. MATCH SCORE BEREKENING (per voertuig in "intelligenteVoertuigen"): Baseer de matchPct (0-100) op de reisinput:
      - Aantal personen: voertuig moet comfortabel passen bij ${totaalReizigers} personen (te klein = lagere score).
      - Stedentrip vs natuur: grote campers (>7m) krijgen lagere score bij stad/cultuur routes; compacte voertuigen hoger.
      - Natuur & off-grid: voertuigen met zonnepaneel/offgrid krijgen hogere score bij natuur & avontuur sfeer.
      - Comfortniveau: premium voertuigen hoger bij comfortbudget, eenvoudigere bij laag budget.
      - Voertuig moet realistisch rijbaar zijn op de geplande route (bergpassen, smalle wegen, campings).
11. Genereer in "reisvoorzieningen" ruim voldoende praktische, BESTAANDE stops: per rijdag 4-5 tankstations (bij lange etappes > 300 km 5-6), per overnachting 2-3 supermarkten${campingVoorzieningenInstructie} (zet "gratis": true als gratis) en ferryverbindingen alleen als de route écht een overtocht gebruikt. Streef naar 60-90 voorzieningen in totaal. Gebruik herkenbare namen en echte plaatsnamen met reële coördinaten, aanbevolenDag en korte, feitelijke uitleg. Verzin niets; laat onzekere stops weg.
12. De LAATSTE dag van de reis is de TERUGREIS. Geef voor die laatste dag GEEN acsiCamping/overnachting en GEEN camping in "reisvoorzieningen" (wel tankstations/highlights indien van toepassing). De reis eindigt op de terugreis.
13. Vul "affiliateUrl" alleen in als je 100% zeker weet dat dit een bestaande, specifieke camping- of boekingspagina-URL is. Gebruik nooit een generieke homepage (zoals https://www.acsi.eu) of verzonnen URL; laat het veld anders leeg — de app maakt dan zelf veilige zoek- en boeklinks.
14. Schrijf in "routeKernzin" één kernzin van maximaal 20 woorden die de rode draad van de hele reis samenvat. Zet in "routeRedenen" 3 tot 4 korte redenen waarom je voor dit HELE reisplan hebt gekozen, elk als object { "thema": "route|tempo|overnachting|beleving|praktisch", "titel": "2-4 woorden", "uitleg": "maximaal 15 woorden" }. Dek samen de route/volgorde, het tempo/afstanden, de overnachtingen, de highlights/sfeer en eventueel voertuig/praktisch. Gebruik alleen feiten uit deze planning; verzin geen nieuwe plaatsen of highlights.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "persoonlijkeFeedback": "Inspirerend, warm en deskundig advies van ReX over de route door ${landen}, specifiek afgestemd op jullie ${voertuigBeschrijving}, wensen en interesses.",
  "routeKernzin": "Eén kernzin van maximaal 20 woorden die de rode draad van de hele reis samenvat.",
  "routeRedenen": [
    { "thema": "route", "titel": "Korte titel", "uitleg": "Maximaal 15 woorden waarom dit onderdeel van de reis is gekozen." }
  ],
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "datum": "do 14 aug",
      "titel": "Plaats A → Plaats B (Routeomschrijving)",
      "startpunt": "Plaats A",
      "eindpunt": "Plaats B",
      "eindpuntLat": 60.1234,
      "eindpuntLng": 6.5678,
      "beschrijving": "Rijke beschrijving van de etappe, landschappen en wat je onderweg tegenkomt.",
      "ochtendActiviteit": "Concreet ochtendprogramma: vertreklocatie, vertrektijd, route naar eerst bestemming, geplande stops onderweg met reden, geplande aankomsttijd op eerste locatie.",
      "middagActiviteit": "Concreet middagprogramma: activiteiten op de locatie, geplande tussenstops, geplande aankomsttijd op camping/bestemming, eventuele tussenstops onderweg terug.",
      "extraHighlights": [
        {
          "naam": "Echte bezienswaardigheid/stop",
          "categorie": "Natuur|Uitzicht|Cultuur|Wandeling|Waterval|Dorp",
          "beschrijving": "Waarom deze stop de moeite waard is.",
          "bezoektijd": "1 uur",
          "lat": 60.1234,
          "lng": 6.5678,
          "plaats": "Plaats/regio",
          "island": false,
          "ferryNodig": false,
          "ferryNaam": "",
          "ferryMaatschappij": "",
          "ferryVertrekhaven": "",
          "ferryAankomsthaven": ""
        }
      ],
      "wandeling": [
        {
          "naam": "",
          "startpunt": "",
          "beschrijving": "",
          "duur": "2 uur",
          "afstandKm": 5.2,
          "intensiteit": "Eenvoudig • Goed begaanbare paden",
          "wandeltijd": "2 uur"
        },
        {
          "naam": "",
          "startpunt": "",
          "beschrijving": "",
          "duur": "3 uur",
          "afstandKm": 8.5,
          "intensiteit": "Gemiddeld • Enkele stijgingen",
          "wandeltijd": "3 uur"
        }
      ],
      "rijUren": 3.5,
      "rijAfstandKm": 260,
      "acsiCamping": {
        "naam": "Bestaande campingnaam (of bestaande hotel-, B&B- of vakantiehuisnaam op een niet-campingdag)",
        "plaats": "Plaats/regio",
        "lat": 60.1234,
        "lng": 6.5678,
        "verblijfType": "camping|hotel|bnb|vakantiehuis|camperplaats",
        "kenmerk": "${metHotels ? andereKenmerkVoorbeeld : `Geschikt voor ${isCaravan ? 'caravan' : 'camper'} • kernvoorzieningen`}",
        "affiliateUrl": ""
      }
    }
  ],
  "interessanteBezienswaardighedenKaart": [
    {
      "id": "spot-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Cultuur & Historie|Uitzichtpunt|Wandeling|Stad/Dorp",
      "lat": 60.1234,
      "lng": 6.5678,
      "beschrijving": "Beknopte, aantrekkelijke beschrijving van deze bezienswaardigheid.",
      "foto": "",
      "aanbevolenDag": 1,
      "bezoektijd": "1 uur",
      "plaats": "Plaats/regio",
      "island": false,
      "ferryNodig": false,
      "ferryNaam": "",
      "ferryMaatschappij": "",
      "ferryVertrekhaven": "",
      "ferryAankomsthaven": ""
    }
  ],
  "reisvoorzieningen": [
    {
      "type": "ferry|tankstation|supermarkt|camping|camperplaats",
      "naam": "",
      "plaats": "",
      "lat": null,
      "lng": null,
      "aanbevolenDag": 1,
      "gratis": false,
      "beschrijving": ""
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(
        apiKey,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
            maxOutputTokens: isDeel ? 14000 : 65536,
          },
        },
        isDeel ? 40_000 : 90_000
      );

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);
      if (isDeel && Array.isArray(parsed.dagPlanningsLijst)) {
        parsed.dagPlanningsLijst = parsed.dagPlanningsLijst
          .slice(0, deelAantal)
          .map((dag: any, i: number) => ({ ...dag, dagNr: `Dag ${deelStart + i}` }));
      }

      // Valideer: alle highlights moeten in het gekozen land(en) liggen.
      const gekozenLanden = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlights = (parsed.interessanteBezienswaardighedenKaart || []).filter((h: any) => {
        if (!h || typeof h.lat !== 'number' || typeof h.lng !== 'number') return false;
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        // Verwijder highlights die expliciet een NIET-gekozen land noemen
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLanden.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      // Houd alleen concrete, benoemde routes over; vul ontbrekende routes niet met verzonnen voorbeelden aan.
      const dagenMetWandelingen = (parsed.dagPlanningsLijst || []).map((dag: Record<string, unknown>) => {
        const concreteWandelingen = getConcreteWandelingen(dag.wandeling);
        return { ...dag, wandeling: concreteWandelingen.length > 0 ? concreteWandelingen : null };
      });

      // Garandeer minimaal 10 concrete wandelingen over de hele reis: zo niet, vraag aanvullende trails op.
      const telWandelingen = (dagen: any[]) =>
        dagen.reduce((n, d) => n + getConcreteWandelingen(d?.wandeling).length, 0);
      if (!isDeel && telWandelingen(dagenMetWandelingen as any[]) < 10) {
        try {
          const dagNamen = (dagenMetWandelingen as any[])
            .map((d, i) => `${i + 1}. ${d?.titel || d?.eindpunt || `Dag ${i + 1}`}`)
            .join('\n');
          const extraPrompt = `Je bent ReX, routeplanner. De onderstaande reis heeft te weinig concrete wandelroutes. Voeg per dag bestaande, benoemde wandelroutes/trails toe die écht bij die dag/regio horen.
dagen:
${dagNamen}

Geef exact deze JSON: { "dagen": [ { "dagIndex": 0, "wandeling": [ { "naam": "Echte trailnaam", "startpunt": "Trailhead/parkeerplaats", "beschrijving": "Korte routeomschrijving", "afstandKm": 8, "wandeltijd": "2 uur", "intensiteit": "Matig" } ] } ] }
Verzin niets; gebruik bestaande routes. Lever MINIMAAL ${Math.max(10 - telWandelingen(dagenMetWandelingen as any[]), 1)} extra concrete wandelroutes in totaal, verdeeld over de dagen.`;
          const data2 = await vraagGeminiMetFallback(apiKey, {
            contents: [{ parts: [{ text: extraPrompt }] }],
            generationConfig: { temperature: 0.6, responseMimeType: 'application/json', maxOutputTokens: 16384 },
          });
          const text2 = data2?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          const m2 = text2.match(/\{[\s\S]*\}/);
          if (m2) {
            const extra = parseJSONSafe(m2[0]);
            const perDag: Record<number, any[]> = {};
            (extra?.dagen || []).forEach((d: any) => {
              const idx = Number(d?.dagIndex);
              if (!Number.isInteger(idx)) return;
              const routes = getConcreteWandelingen(d?.wandeling);
              if (routes.length) perDag[idx] = [...(perDag[idx] || []), ...routes];
            });
            Object.entries(perDag).forEach(([idxStr, routes]) => {
              const i = Number(idxStr);
              const dag = (dagenMetWandelingen as any[])[i];
              if (!dag) return;
              const samengevoegd = getConcreteWandelingen(dag.wandeling);
              routes.forEach((r: any) => {
                const naam = String(r?.naam || '').toLowerCase();
                if (naam && !samengevoegd.some((b: any) => String(b?.naam || '').toLowerCase() === naam)) {
                  samengevoegd.push(r);
                }
              });
              (dagenMetWandelingen as any[])[i] = { ...dag, wandeling: samengevoegd };
            });
          }
        } catch {
          // Stil falen: de bestaande wandelingen blijven staan.
        }
      }

      const { dagen, highlights } = pasFallbackFotosToe(
        (dagenMetWandelingen as any[]).map(normaliseerDagVerblijf),
        gefilterdeHighlights
      );

      const routeKernzin = typeof parsed.routeKernzin === 'string' ? parsed.routeKernzin.trim() : '';
      const routeRedenen = Array.isArray(parsed.routeRedenen)
        ? parsed.routeRedenen
            .map((r: any) => ({
              thema: String(r?.thema || 'route').trim().toLowerCase(),
              titel: String(r?.titel || '').trim(),
              uitleg: String(r?.uitleg || '').trim(),
            }))
            .filter((r: any) => r.titel && r.uitleg)
            .slice(0, 4)
        : [];
      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoonlijkeFeedback || '',
        routeKernzin,
        routeRedenen,
        dagPlanningsLijst: dagen,
        interessanteBezienswaardighedenKaart: isDeel ? [] : highlights,
        reisvoorzieningen: isDeel ? [] : parseReisvoorzieningen(parsed.reisvoorzieningen),
      });
    }

    if (actie === 'haal_bezienswaardigheden') {
      const bestemming = body.bestemming || profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const highlightBatches = [
        {
          aantal: 14,
          focus: 'natuur, watervallen en panoramische uitzichtpunten',
        },
        {
          aantal: 14,
          focus: 'bergen, nationale parken, fjorden/meren en bergpassen',
        },
        {
          aantal: 14,
          focus: 'cultuur & historie, historische dorpen/steden, wandelroutes en unieke camperstops',
        },
      ];

      const maakHighlightPrompt = (batch: { aantal: number; focus: string }) => `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer ${batch.aantal} uitzonderlijke, ECHTE must-see bezienswaardigheden, stops en natuurwonderen in ${landen}, met focus op: ${batch.focus}.
Alleen highlights die een omweg écht waard zijn; geen zwakke opvulling, geen generieke plekken. Bij twijfel weglaten in plaats van gokken.

STRICT: Alle bezienswaardigheden MOETEN liggen in ${landen}. Geen enkele locatie buiten deze land(en).
BELANGRIJK: NIETS VERZINNEN. Alle locaties moeten echt bestaan met nauwkeurige GPS lat en lng coördinaten.
Eilandhighlights alleen opnemen als ze uitzonderlijk genoeg zijn voor een veerbootovertocht én de ferryverbinding echt bestaat; vermeld dan de echte ferrygegevens. Anders een sterk vasteland-alternatief kiezen.
Geef per bezienswaardigheid een concrete beschrijving van 1-2 zinnen over waarom een camperreiziger hier moet stoppen.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "bestemming": "${bestemming}",
  "highlights": [
    {
      "id": "hl-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Uitzichtpunt|Wandeling|Cultuur & Historie|Fjord & Kust|Bergpas",
      "lat": 60.1234,
      "lng": 6.5678,
      "beschrijving": "Beknopte, aantrekkelijke beschrijving van deze bezienswaardigheid.",
      "foto": "",
      "regio": "Naam van regio of vallei",
      "plaats": "Plaats/regio",
      "geschatteTijdUur": 1.5,
      "kindvriendelijk": true,
      "island": false,
      "ferryNodig": false,
      "ferryNaam": "",
      "ferryMaatschappij": "",
      "ferryVertrekhaven": "",
      "ferryAankomsthaven": ""
    }
  ]
}`;

      const highlightUitkomsten = await Promise.all(
        highlightBatches.map(async (batch) => {
          try {
            const data = await vraagGeminiMetFallback(
              apiKey,
              {
                contents: [{ parts: [{ text: maakHighlightPrompt(batch) }] }],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: 'application/json',
                  maxOutputTokens: 4200,
                },
              },
              35_000
            );
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            const match = text.match(/\{[\s\S]*\}/);
            if (!match) return { bestemming, highlights: [] as any[] };
            const parsedBatch = parseJSONSafe(match[0]);
            return {
              bestemming: parsedBatch.bestemming || bestemming,
              highlights: Array.isArray(parsedBatch.highlights) ? parsedBatch.highlights : [],
            };
          } catch {
            return { bestemming, highlights: [] as any[] };
          }
        })
      );

      const gezienHighlightNamen = new Set<string>();
      const parsed = {
        bestemming: highlightUitkomsten.find((u) => u.bestemming)?.bestemming || bestemming,
        highlights: highlightUitkomsten.flatMap((u) => u.highlights).filter((h: any) => {
          const key = String(h?.naam || '').trim().toLowerCase();
          if (!key || gezienHighlightNamen.has(key)) return false;
          gezienHighlightNamen.add(key);
          return true;
        }),
      };
      if (parsed.highlights.length === 0) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      // Valideer: alle highlights moeten in het gekozen land(en) liggen.
      const gekozenLandenHb = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlightsHb = (parsed.highlights || []).filter((h: any) => {
        if (!h || typeof h.lat !== 'number' || typeof h.lng !== 'number') return false;
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLandenHb.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      return NextResponse.json({
        success: true,
        bestemming: parsed.bestemming || bestemming,
        highlights: pasFallbackFotosToe([], gefilterdeHighlightsHb).highlights,
      });
    }

    if (actie === 'herbereken_route') {
      const { dagPlanningsLijst, geselecteerdeHighlights, bestemming, vertrekLocatie } = body;
      const aantalDagen = dagPlanningsLijst?.length || 7;

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en route-architect van RoadXplorer.
De camperreiziger heeft extra bezienswaardigheden geselecteerd voor de reis van ${vertrekLocatie || 'Utrecht'} naar ${bestemming || 'Noorwegen'}.

NIEUWE / GESELECTEERDE BEZIENSWAARDIGHEDEN:
${JSON.stringify(geselecteerdeHighlights || [])}

HUIDIGE DAGPLANNING (${aantalDagen} dagen):
${JSON.stringify(dagPlanningsLijst || [])}

OPDRACHT:
Herbereken en herstructureer de dagplanning van exact ${aantalDagen} dagen zodanig dat:
1. De nieuw gekozen bezienswaardigheden logisch en geografisch optimaal worden ingepland in de opeenvolgende etappes, zonder onlogische omwegen.
2. De route blijft een vloeiend aaneengesloten geheel (startpunt van dag N+1 sluit aan op eindpunt van dag N).
3. De afstanden (rijAfstandKm) en reistijden (rijUren) worden realistisch geactualiseerd voor campers.
4. Ochtendactiviteit en middagactiviteit worden bijgewerkt zodat de nieuwe bezienswaardigheden er natuurlijk en ontspannen in verwerkt zijn.
5. In "extraHighlights" per dag staan alleen hoogwaardige, bestaande must-see bezienswaardigheden die op die dag worden bezocht, met ECHTE GPS-coördinaten (lat/lng), plaats en eiland-/ferryvelden (island, ferryNodig, ferryNaam, ferryMaatschappij, ferryVertrekhaven, ferryAankomsthaven). Geen zwakke opvulling of verzonnen plekken; bij twijfel weglaten. Eilandhighlights alleen met echte ferryverbinding en alleen als ze de overtocht waard zijn.
6. Geschikte campings/overige accommodaties (met "verblijfType" en juiste "kenmerk") worden behouden of passend geselecteerd nabij het eindpunt van de dag; de overnachting is de laatste stop van de dag, niet bij het vertrekpunt. Respecteer de gekozen mix van campings en andere accommodatietypes.
7. Behoud per dag de concrete, benoemde wandelroutes als de daglocatie ongewijzigd blijft; streef naar 3-4 wandelroutes per dag. Als de route van een dag verandert, kies dan passende bestaande trails bij de nieuwe locatie en vermeld trailnaam en startpunt. Gebruik geen generieke namen of verzonnen routes.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "routeToelichting": "Inspirerende en deskundige toelichting van ReX over hoe de route is geoptimaliseerd met de nieuwe bezienswaardigheden.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "datum": "do 14 aug",
      "titel": "Startpunt → Eindpunt (Etappeomschrijving)",
      "startpunt": "Startpunt",
      "eindpunt": "Eindpunt",
      "eindpuntLat": 60.1234,
      "eindpuntLng": 6.5678,
      "beschrijving": "Rijke beschrijving van deze etappe.",
      "ochtendActiviteit": "Ochtendplanning inclusief tussenstop.",
      "middagActiviteit": "Middagplanning inclusief bezichtiging.",
      "rijAfstandKm": 180,
      "rijUren": 2.5,
      "foto": "",
      "acsiCamping": {
        "naam": "Campingnaam",
        "plaats": "Plaats/regio",
        "lat": 60.1234,
        "lng": 6.5678,
        "verblijfType": "camping|hotel|bnb|vakantiehuis|camperplaats",
        "kenmerk": "ACSI Geverifieerd • kenmerken"
      },
      "extraHighlights": [
        {
          "naam": "Naam bezienswaardigheid",
          "categorie": "Natuur|Waterval|Uitzichtpunt|Wandeling|Cultuur & Historie",
          "beschrijving": "Korte toelichting",
          "lat": 60.1234,
          "lng": 6.5678,
          "plaats": "Plaats/regio",
          "island": false,
          "ferryNodig": false,
          "ferryNaam": "",
          "ferryMaatschappij": "",
          "ferryVertrekhaven": "",
          "ferryAankomsthaven": ""
        }
      ],
      "wandeling": [
        {
          "naam": "",
          "startpunt": "",
          "beschrijving": "",
          "duur": "2 uur",
          "afstandKm": 5.2,
          "intensiteit": "Eenvoudig",
          "wandeltijd": "2 uur"
        }
      ]
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
          maxOutputTokens: 65536,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);
      const origineleDagen: Record<string, unknown>[] = Array.isArray(dagPlanningsLijst)
        ? dagPlanningsLijst
        : [];
      const herzieneDagen: Record<string, unknown>[] = Array.isArray(parsed.dagPlanningsLijst)
        ? parsed.dagPlanningsLijst
        : origineleDagen;
      const dagenMetWandelingen = herzieneDagen.map((dag, index: number) => {
        const concreteRoutes = getConcreteWandelingen(dag.wandeling);
        const dagNr = typeof dag.dagNr === 'string' ? dag.dagNr : '';
        const bestaandeDag = origineleDagen.find((oud) => typeof oud.dagNr === 'string' && oud.dagNr === dagNr)
          || origineleDagen[index];
        const startpunt = typeof dag.startpunt === 'string' ? dag.startpunt.trim().toLowerCase() : '';
        const eindpunt = typeof dag.eindpunt === 'string' ? dag.eindpunt.trim().toLowerCase() : '';
        const bestaandStartpunt = typeof bestaandeDag?.startpunt === 'string'
          ? bestaandeDag.startpunt.trim().toLowerCase()
          : '';
        const bestaandEindpunt = typeof bestaandeDag?.eindpunt === 'string'
          ? bestaandeDag.eindpunt.trim().toLowerCase()
          : '';
        const zelfdeLocatie = Boolean(
          bestaandeDag
          && startpunt
          && eindpunt
          && startpunt === bestaandStartpunt
          && eindpunt === bestaandEindpunt
        );
        const concreteBestaandeWandelingen = getConcreteWandelingen(bestaandeDag?.wandeling);
        return {
          ...dag,
          wandeling: concreteRoutes.length > 0
            ? concreteRoutes
            : zelfdeLocatie && concreteBestaandeWandelingen.length > 0
              ? concreteBestaandeWandelingen
              : null,
        };
      });

      return NextResponse.json({
        success: true,
        routeToelichting: parsed.routeToelichting || 'Route succesvol geoptimaliseerd met nieuwe bezienswaardigheden door ReX.',
        dagPlanningsLijst: pasFallbackFotosToe((dagenMetWandelingen as any[]).map(normaliseerDagVerblijf), []).dagen,
      });
    }


    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message || 'Interne serverfout' }, { status: 500 });
  }
}
