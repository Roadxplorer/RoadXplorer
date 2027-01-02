import { NextResponse } from 'next/server';
import { getConcreteWandelingen } from '../../reisplanner/wandelingen';
import { parseReisvoorzieningen } from '../../reisplanner/reisvoorzieningen';
import { maakFerryHints } from '../../reisplanner/ferry-match';
import {
  HIGHLIGHT_CATEGORIEEN,
  bepaalToegestaneHighlightCategorieen,
  isCanoniekeHighlightCategorie,
  normaliseerHighlightCategorie,
  type HighlightCategorie,
} from '../../reisplanner/highlight-categorie';
import { isVlagOfKaartBeeld, LANDMARK_BY_DESTINATION } from '../../reisplanner/components/destination-images';
import { controleerLandenCombinatie } from '@/lib/landgrenzen';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit as checkDORateLimit, getClientIp } from '@/lib/rate-limit';
import { pasFallbackFotosToe, verrijkCoordinaten, verrijkFotos } from '@/lib/rex-media';
import { getLandTips } from '@/lib/landtips';
import { haalLodgingKandidaten, normaliseerLodgingNaam } from '@/lib/lodging-candidates';
import { haalOsmVoorzieningenMetStatus } from '@/lib/osm-voorzieningen';
import { leesJsonObject } from '@/lib/security';

type GeminiFallbackOpties = {
  label?: string;
  pogingenPerModel?: number;
  backoffBasisMs?: number;
  deadlineMs?: number;
};

const wachtMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterWachttijdMs(res: Response, data: any): number | null {
  const header = res.headers.get('retry-after');
  if (header) {
    const seconden = Number(header);
    if (Number.isFinite(seconden) && seconden >= 0) return seconden * 1000;
    const datum = Date.parse(header);
    if (Number.isFinite(datum)) return Math.max(0, datum - Date.now());
  }
  const details = Array.isArray(data?.error?.details) ? data.error.details : [];
  const retryInfo = details.find((d: any) => String(d?.['@type'] || '').includes('RetryInfo'));
  const delay = typeof retryInfo?.retryDelay === 'string' ? retryInfo.retryDelay.match(/^(\d+(?:\.\d+)?)s$/) : null;
  return delay ? Number(delay[1]) * 1000 : null;
}

async function vraagGeminiMetFallback(
  apiKey: string,
  payload: any,
  timeoutMs = 90_000,
  opties: GeminiFallbackOpties = {},
) {
  const primairModel = envValue('GEMINI_MODEL').trim() || 'gemini-3.5-flash-lite';
  const extraFallbacks = envValue('GEMINI_MODEL_FALLBACKS')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const modellen = [...new Set([
    primairModel,
    ...extraFallbacks,
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
  ])];
  const pogingenPerModel = Math.max(1, Math.min(3, Math.floor(opties.pogingenPerModel ?? 2)));
  const backoffBasisMs = Math.max(0, opties.backoffBasisMs ?? 900);
  const label = opties.label ? ` (${opties.label})` : '';
  let laatsteFout = 'Onbekende fout bij Gemini API';
  let fataleFout = false;

  for (const model of modellen) {
    if (fataleFout) break;
    for (let poging = 1; poging <= pogingenPerModel; poging += 1) {
      if (opties.deadlineMs && Date.now() >= opties.deadlineMs - 250) break;
      const resterend = opties.deadlineMs ? Math.max(250, opties.deadlineMs - Date.now()) : timeoutMs;
      const pogingTimeout = Math.max(250, Math.min(timeoutMs, resterend));
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), pogingTimeout);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        // Lees de body binnen dezelfde timeout: headers kunnen snel binnen
        // zijn terwijl de daadwerkelijke generatie nog loopt.
        const ruweBody = await res.text();
        let data: any = {};
        try {
          data = ruweBody ? JSON.parse(ruweBody) : {};
        } catch {
          data = {};
        }
        if (res.ok) return data;
        laatsteFout = data?.error?.message || `HTTP ${res.status}`;
        console.warn(`Gemini model ${model}${label} poging ${poging}/${pogingenPerModel} gaf status ${res.status}: ${laatsteFout.slice(0, 160)}`);
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          fataleFout = true;
          break;
        }
        const tijdelijk = res.status === 408 || res.status === 409 || res.status === 425 || res.status === 429 || res.status >= 500;
        if (tijdelijk && poging < pogingenPerModel) {
          const retryAfter = retryAfterWachttijdMs(res, data);
          const basis = backoffBasisMs * (2 ** (poging - 1));
          const wachttijd = Math.min(4500, Math.max(350, retryAfter ?? basis) + Math.floor(Math.random() * 250));
          if (opties.deadlineMs && Date.now() + wachttijd >= opties.deadlineMs) break;
          await wachtMs(wachttijd);
          continue;
        }
        break;
      } catch (err: any) {
        laatsteFout = err?.name === 'AbortError' ? 'Gemini-aanvraag duurde te lang.' : err.message;
        console.warn(`Gemini model ${model}${label} poging ${poging}/${pogingenPerModel} fetchfout: ${laatsteFout}`);
        // Bij een time-out niet hetzelfde trage model opnieuw proberen; ga
        // direct door naar de volgende fallback.
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new Error(laatsteFout);
}

const ABSOLUTE_HIGHLIGHT_MIN_SCORE = 85;
const ABSOLUTE_HIGHLIGHT_RUBRIC = `ABSOLUTE-HIGHLIGHT-REGEL (verplicht):
- Neem UITSLUITEND absolute highlights op: iconische, top-beoordeelde bezienswaardigheden met aantoonbaar hoge publieke reputatie/reviews (bijv. UNESCO, nationale parken, iconische natuurwonderen, top-uitzichtpunten, top-wandelroutes, bekende musea/monumenten). Geen generieke dorpen, willekeurige viewpoints of zwakke opvulling.
- Elke highlight MOET aantoonbaar aansluiten op minimaal één geselecteerde wens, interesse of sfeer. Geen match = weglaten.
- VERZIN NOOIT reviewcijfers, sterren, reviewaantallen of citaten. Beschrijf alleen echte, controleerbare kenmerken.
- Geef per highlight verplicht: "absoluteHighlight": true, "kwaliteitsscore" (0-100, intern selectiecijfer dat >= ${ABSOLUTE_HIGHLIGHT_MIN_SCORE} moet zijn), "matchReden" (benoem de geselecteerde wens/interesse waaraan het voldoet) en "categorie" exact één van: ${HIGHLIGHT_CATEGORIEEN.join(' | ')}. Twijfel je? Laat de highlight dan weg.
- Categoriseer inhoudelijk: een waterval is "Waterval", tenzij het highlight expliciet een wandelroute naar de waterval is (dan "Wandeling"). Natuur, watervallen, uitzichtpunten en wandelroutes horen nooit onder "Cultuur" tenzij het echt om een culturele bezienswaardigheid gaat.
- Neem alleen highlights op die realistisch op of dicht bij de geplande route liggen (korte omweg, max. circa 45 min / 40 km) en haalbaar zijn binnen de reisdatums. Laat verre uithoeken of meerdaagse uitstapjes die niet in de route passen volledig weg.
- Plan GEEN wandelroutes op terugreisdagen of op dagreizen die eindigen binnen circa 25 km van het vertrekpunt.`;

function parseBezoektijdUren(highlight: any): number {
  const direct = Number(highlight?.bezoektijdUur ?? highlight?.geschatteTijdUur ?? highlight?.bezoekduurUur);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const ruw = String(highlight?.bezoektijd ?? highlight?.bezoekduur ?? highlight?.duur ?? '').trim().toLowerCase();
  if (!ruw) return 0;
  const tekst = ruw.replace(/,/g, '.');
  let uren = 0;
  const uurMatch = tekst.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|–|tot|à|of)\s*(\d+(?:\.\d+)?))?\s*(?:uur|hours?|h\b)/);
  if (uurMatch) {
    const waarden = [Number(uurMatch[1]), Number(uurMatch[2])].filter((n) => Number.isFinite(n) && n > 0);
    if (waarden.length > 0) uren += Math.max(...waarden);
  }
  const minMatch = tekst.match(/(\d+(?:\.\d+)?)\s*(?:min|minuten|minutes?)/);
  if (minMatch) {
    const minuten = Number(minMatch[1]);
    if (Number.isFinite(minuten) && minuten > 0) uren += minuten / 60;
  }
  if (uren > 0) return uren;
  const los = Number(tekst);
  return Number.isFinite(los) && los > 0 ? los : 0;
}

function landenVanProfiel(profielObj: any, bestemmingFallback: string): string[] {
  const uitLijst = Array.isArray(profielObj?.multiCountryLijst)
    ? profielObj.multiCountryLijst.map((v: any) => String(v || '').trim()).filter(Boolean)
    : [];
  if (uitLijst.length > 0) return uitLijst;
  const ruw = String(profielObj?.bestemming || bestemmingFallback || '').trim();
  return ruw ? [...new Set(ruw.split(/[,/&]/).map((v) => v.trim()).filter(Boolean))] : [];
}

/** Bepaalt op basis van de landtips of vrij/gratis overnachten op de bestemming is toegestaan. */
function gratisOvernachtenToegestaanVoorProfiel(profielObj: any, bestemmingFallback: string): boolean {
  const landen = landenVanProfiel(profielObj, bestemmingFallback);
  return landen.some((land) => {
    const tips = getLandTips(land)?.tips || [];
    return tips
      .filter((tip) => tip.categorie === 'overnachten')
      .some((tip) => {
        const tekst = String(tip.tekst || '').toLowerCase();
        const positief = /(mag je vaak|allemansrätten|allemansratten|vrij staan|vrij overnachten|vrij kamperen)/.test(tekst);
        const negatief = /(wildkamperen is (?:in principe )?verboden|niet toegestaan|strikt beperkt|aan banden gelegd|mag je vaak niet)/.test(tekst);
        return positief && !negatief;
      });
  });
}

function isCamperOfCaravanProfiel(profielObj: any): boolean {
  const voertuigType = String(profielObj?.voertuigType || profielObj?.voertuig || '').toLowerCase();
  if (voertuigType) return voertuigType.includes('camper') || voertuigType.includes('caravan');
  return true;
}

function isAutoProfiel(profielObj: unknown): boolean {
  const profiel = profielObj && typeof profielObj === 'object'
    ? profielObj as { voertuigType?: unknown; voertuig?: unknown; gekozenHuurVoertuig?: { type?: unknown; title?: unknown } }
    : {};
  const voertuigType = String(profiel.voertuigType || profiel.voertuig || '').toLowerCase();
  const huurType = String(profiel.gekozenHuurVoertuig?.type || profiel.gekozenHuurVoertuig?.title || '').toLowerCase();
  const waarden = `${voertuigType} ${huurType}`;
  if (waarden.includes('camper') || waarden.includes('caravan')) return false;
  return waarden.includes('auto');
}

function sfeerPrioriteitTekst(sfeerRaw: unknown): string {
  const sfeer = (Array.isArray(sfeerRaw) ? sfeerRaw : []).map((s) => String(s || '').toLowerCase());
  const regels: string[] = [];
  if (sfeer.some((s) => s.includes('natuur'))) regels.push('Natuur & rust: focus op Natuur, Waterval en Uitzicht');
  if (sfeer.some((s) => s.includes('steden') || s.includes('cultuur'))) regels.push('Steden & cultuur: focus op Cultuur en stedelijke highlights');
  if (sfeer.some((s) => s.includes('kust') || s.includes('strand'))) regels.push('Kust & stranden: focus op kust, strand, havenstadjes en zee-uitzichten (categoriseer als Natuur, Uitzicht of Wandeling)');
  if (sfeer.some((s) => s.includes('avontuur') || s.includes('hike'))) regels.push('Avontuur & hikes: focus op Wandeling, Waterval en Uitzicht');
  return regels.length > 0 ? regels.join('; ') : 'Alle sferen mogelijk; volg de gekozen interesses.';
}

function reisPeriodeKlimaatTekst(startDatumRaw: unknown, eindDatumRaw: unknown): string {
  const maandNamen = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const start = typeof startDatumRaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startDatumRaw) ? startDatumRaw : '';
  const eind = typeof eindDatumRaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(eindDatumRaw) ? eindDatumRaw : '';
  const maanden = new Set<number>();
  if (start) {
    const s = new Date(`${start}T00:00:00Z`);
    const e = eind ? new Date(`${eind}T00:00:00Z`) : s;
    const cursor = new Date(s);
    for (let i = 0; i < 24 && cursor <= e; i += 1) {
      maanden.add(cursor.getUTCMonth());
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
  }
  const maandTekst = [...maanden].map((m) => maandNamen[m]).join(', ');
  const periode = start && eind
    ? `${start} t/m ${eind}${maandTekst ? ` (reis maanden: ${maandTekst})` : ''}`
    : 'flexibel / nog niet exact bekend';
  return `KLIMAAT & SEIZOEN (verplicht): De reisperiode is ${periode}. Gebruik je actuele klimaatkennis per land en per regio voor deze maand(en): temperatuur, neerslag, stormen/orkanen, moesson, sneeuw/vorst, brandgevaar, afgesloten bergpassen, ferry's of nationale parken. Stem de gekozen regio's, gebieden, route, overnachtingen en highlights af op deze maanden: plan geen regio's of highlights die in deze maand structureel gesloten, onveilig of ongeschikt zijn en kies geschikte alternatieven in hetzelfde land of een logische aangrenzende regio. Als de gekozen bestemming in deze maand een slechte reisperiode heeft, vermeld dat kort en adviseer een betere regio of periode; plan niet blind door.`;
}

async function verrijkHighlightsMetFotos(
  highlights: any[],
  dagen: any[]
): Promise<{ highlights: any[]; dagen: any[] }> {
  const namen = new Map<string, string>();
  const verzamel = (h: any) => {
    const naam = String(h?.naam || h?.titel || '').trim();
    if (!naam) return;
    if (typeof h?.foto === 'string' && /^https?:\/\//i.test(h.foto)) return;
    const key = naam.toLowerCase();
    if (!namen.has(key)) namen.set(key, naam);
  };
  (Array.isArray(highlights) ? highlights : []).forEach(verzamel);
  (Array.isArray(dagen) ? dagen : []).forEach((dag: any) => {
    if (Array.isArray(dag?.extraHighlights)) dag.extraHighlights.forEach(verzamel);
  });
  const keys = [...namen.keys()];
  const fotos: Record<string, string | null> = {};
  try {
    const chunks: string[][] = [];
    for (let i = 0; i < keys.length; i += 12) chunks.push(keys.slice(i, i + 12));
    const resultaten = await Promise.all(
      chunks.map((chunk) =>
        verrijkFotos(chunk.map((key) => ({ key, naam: namen.get(key) || key }))).catch(() => ({}))
      )
    );
    resultaten.forEach((res) => Object.assign(fotos, res));
  } catch {
    /* foto's zijn optioneel; plan blijft werken */
  }
  const metFoto = (h: any) => {
    const key = String(h?.naam || h?.titel || '').trim().toLowerCase();
    const foto = key ? fotos[key] : null;
    return typeof foto === 'string' && foto ? { ...h, foto } : h;
  };
  return {
    highlights: (Array.isArray(highlights) ? highlights : []).map(metFoto),
    dagen: (Array.isArray(dagen) ? dagen : []).map((dag: any) => ({
      ...dag,
      extraHighlights: Array.isArray(dag?.extraHighlights) ? dag.extraHighlights.map(metFoto) : dag?.extraHighlights,
    })),
  };
}

function normaliseerHighlightCategorieVeld(highlight: any): any {
  if (!highlight || typeof highlight !== 'object') return highlight;
  return {
    ...highlight,
    categorie: normaliseerHighlightCategorie(highlight.categorie, {
      naam: highlight.naam ?? highlight.titel,
      beschrijving: highlight.beschrijving,
    }),
  };
}

function filterAbsoluteHighlights(lijst: unknown, toegestaneCategorieen?: HighlightCategorie[] | null): any[] {
  if (!Array.isArray(lijst)) return [];
  const gezien = new Set<string>();
  return lijst
    .map(normaliseerHighlightCategorieVeld)
    .filter((h: any) => {
      if (!h || typeof h !== 'object') return false;
      const lat = Number(h.lat);
      const lng = Number(h.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
      if (!isCanoniekeHighlightCategorie(h.categorie)) return false;
      if (toegestaneCategorieen && !toegestaneCategorieen.includes(h.categorie)) return false;
      if (h.absoluteHighlight !== true) return false;
      if (!(Number(h.kwaliteitsscore) >= ABSOLUTE_HIGHLIGHT_MIN_SCORE)) return false;
      if (typeof h.matchReden !== 'string' || h.matchReden.trim().length === 0) return false;
      const naamKey = String(h.naam || '').trim().toLowerCase();
      if (naamKey && gezien.has(naamKey)) return false;
      if (naamKey) gezien.add(naamKey);
      return true;
    });
}

function pasTempoRegelsToeOpDagen(
  dagen: any[],
  opties: { reistempo: string; toepassing: string; maxRijHeen: number; isLaatsteDagTerugreis?: boolean }
): any[] {
  const { reistempo, toepassing, maxRijHeen } = opties;
  if (!['snel_op_bestemming', 'leuke_tussenstops', 'reis_is_de_vakantie'].includes(reistempo)) return dagen;
  const richtingen = toepassing === 'heen'
    ? new Set(['doorreis'])
    : toepassing === 'terug'
      ? new Set(['terugreis'])
      : new Set(['doorreis', 'terugreis']);

  return (Array.isArray(dagen) ? dagen : []).map((dag, index, arr) => {
    if (!dag || typeof dag !== 'object') return dag;
    let etappeType = typeof dag.etappeType === 'string' ? dag.etappeType.trim().toLowerCase() : '';
    if (!['doorreis', 'bestemming', 'terugreis'].includes(etappeType)) {
      const tekst = `${dag.titel || ''} ${dag.beschrijving || ''}`.toLowerCase();
      if (/terugreis|terug naar|naar huis/.test(tekst) || (opties.isLaatsteDagTerugreis && index === arr.length - 1 && arr.length > 1)) {
        etappeType = 'terugreis';
      } else if (/doorreis/.test(tekst)) {
        etappeType = 'doorreis';
      } else {
        etappeType = '';
      }
    }
    if (!etappeType || !richtingen.has(etappeType)) return dag;

    const schoneExtra = filterAbsoluteHighlights(dag.extraHighlights);
    if (reistempo === 'snel_op_bestemming') {
      return { ...dag, etappeType, extraHighlights: [] };
    }

    const maximaal = reistempo === 'leuke_tussenstops' ? 1 : 2;
    let highlights = schoneExtra.slice(0, maximaal);
    const rijtijd = Number(dag.rijUren ?? dag.rijuren ?? dag.rijtijdUren);
    const rijtijdUren = Number.isFinite(rijtijd) && rijtijd > 0 ? rijtijd : 0;

    if (maxRijHeen > 0) {
      while (highlights.length > 0) {
        const bezoektijd = highlights.reduce((som: number, h: any) => som + parseBezoektijdUren(h), 0);
        if (rijtijdUren + bezoektijd <= maxRijHeen + 0.001) break;
        highlights = highlights.slice(0, -1);
      }
    }
    return { ...dag, etappeType, extraHighlights: highlights };
  });
}

function coordsAfstandKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function verwijderOnnodigeWandelingen(dagen: any[], vertrekLat: unknown, vertrekLng: unknown): any[] {
  const vLat = Number(vertrekLat);
  const vLng = Number(vertrekLng);
  const heeftVertrek = Number.isFinite(vLat) && Number.isFinite(vLng);
  return (Array.isArray(dagen) ? dagen : []).map((dag) => {
    if (!dag || typeof dag !== 'object' || !dag.wandeling) return dag;
    const type = String(dag.etappeType || '').trim().toLowerCase();
    const lat = Number(dag.eindpuntLat);
    const lng = Number(dag.eindpuntLng);
    const dichtBijVertrek = heeftVertrek && Number.isFinite(lat) && Number.isFinite(lng)
      ? coordsAfstandKm({ lat: vLat, lng: vLng }, { lat, lng }) < 25
      : false;
    if (type === 'terugreis' || (dichtBijVertrek && type !== 'bestemming')) {
      return { ...dag, wandeling: null };
    }
    return dag;
  });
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

    const body = await leesJsonObject<any>(request, 1_500_000);
    if (!body) {
      return NextResponse.json({ success: false, fout: 'Ongeldige of te grote aanvraag.' }, { status: 400 });
    }
    const { actie, profiel } = body;
    if (actie === 'genereer_plan' || actie === 'herbereken_route') {
      const zwareRate = await checkDORateLimit(`rex-${actie}`, clientIp || 'anon', 12, 60_000);
      if (!zwareRate.allowed) {
        return NextResponse.json(
          { success: false, fout: 'Te veel zware AI-aanvragen. Probeer het over een minuut opnieuw.' },
          { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((zwareRate.resetAt - Date.now()) / 1000))) } }
        );
      }
    }

    if (actie === 'genereer_reisvoorzieningen') {
      const dagPlanningsLijst = Array.isArray(body.dagPlanningsLijst) ? body.dagPlanningsLijst : [];
      if (dagPlanningsLijst.length === 0) {
        return NextResponse.json(
          { success: false, fout: 'Er is een dagplanning nodig om routevoorzieningen te bepalen.' },
          { status: 400 }
        );
      }
      const profielObj = profiel && typeof profiel === 'object' ? profiel : {};
      const land = Array.isArray(profielObj.multiCountryLijst) && profielObj.multiCountryLijst.length > 0
        ? String(profielObj.multiCountryLijst[0])
        : String(body.bestemming || profielObj.bestemming || '');

      // Alleen echte coördinaten: gebruik eindpuntcoördinaten of geocode ze via
      // de bestaande D1/Nominatim-cache. AI mag geen coördinaten meer leveren.
      const coordPerDag = new Map<number, { lat: number; lng: number }>();
      const missend: Array<{ key: string; query: string; dagIdx: number }> = [];
      dagPlanningsLijst.forEach((dag: any, idx: number) => {
        const lat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
        const lng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          coordPerDag.set(idx, { lat, lng });
        } else if (dag?.eindpunt) {
          missend.push({ key: `dag-${idx}`, query: [String(dag.eindpunt), land].filter(Boolean).join(', '), dagIdx: idx });
        }
      });
      const heeftOpgegevenRoutePunten = Array.isArray(body.routePunten) && body.routePunten.length > 0;
      const hoeftDagCoordinatenTeGeocoderen = !heeftOpgegevenRoutePunten || body.alleenCampings === true;
      if (hoeftDagCoordinatenTeGeocoderen) {
        for (let i = 0; i < missend.length; i += 5) {
          const chunk = missend.slice(i, i + 5);
          const coords = await verrijkCoordinaten(chunk.map((m) => ({ key: m.key, query: m.query }))).catch(() => ({}));
          for (const m of chunk) {
            const c = (coords as any)[m.key];
            if (c) coordPerDag.set(m.dagIdx, c);
          }
        }
      }
      const leesRoutePunten = (lijst: unknown): Array<{ lat: number; lng: number }> =>
        (Array.isArray(lijst) ? lijst : [])
          .map((p: any) =>
            Array.isArray(p)
              ? { lat: Number(p[0]), lng: Number(p[1]) }
              : { lat: Number(p?.lat), lng: Number(p?.lng ?? p?.lon) }
          )
          .filter((p: { lat: number; lng: number }) =>
            Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180
          );

      const dagEindpunten = [...coordPerDag.values()];
      const opgegevenRoutePunten = leesRoutePunten(body.routePunten);
      const routePunten = opgegevenRoutePunten.length > 0 ? opgegevenRoutePunten : dagEindpunten;
      if (routePunten.length === 0) {
        return NextResponse.json({ success: true, reisvoorzieningen: [], volledig: true, totaalGroepen: 0, gelukteGroepen: 0 });
      }

      const campingStrategie = ['alles', 'mix', 'afwisselend', 'geen'].includes(String(profielObj.campingStrategie))
        ? String(profielObj.campingStrategie)
        : null;
      const metCampings = campingStrategie ? campingStrategie !== 'geen' : profielObj.campingOvernachtingen !== false;
      const alleenCampings = body.alleenCampings === true;
      const alleenPraktisch = body.alleenPraktisch === true;
      const focusDag = Number.isInteger(Number(body.focusDag)) ? Number(body.focusDag) : null;
      const focusLat = Number(body.focusLat);
      const focusLng = Number(body.focusLng);
      const focusPunt = Number.isFinite(focusLat) && Number.isFinite(focusLng)
        ? { lat: focusLat, lng: focusLng }
        : null;
      const kandidatenTypes = alleenPraktisch
        ? []
        : alleenCampings
          ? (['camping', 'camperplaats'] as Array<'camping' | 'camperplaats'>)
          : metCampings
            ? (['camping', 'camperplaats'] as Array<'camping' | 'camperplaats'>)
            : [];

      const ferryHints = maakFerryHints(dagPlanningsLijst);
      const ferryFocusPunten = ferryHints.flatMap((hint) =>
        typeof hint.lat === 'number' && typeof hint.lng === 'number'
          ? [{ lat: hint.lat, lng: hint.lng }]
          : []
      );

      const includeGratisOvernachten = metCampings
        && gratisOvernachtenToegestaanVoorProfiel(profielObj, String(body.bestemming || profielObj.bestemming || ''));
      const includeDumpstations = isCamperOfCaravanProfiel(profielObj);
      const vertrekLatRuw = Number(profielObj.vertrekLat);
      const vertrekLngRuw = Number(profielObj.vertrekLng);
      const vertrekPunt = Number.isFinite(vertrekLatRuw) && Number.isFinite(vertrekLngRuw)
        ? { lat: vertrekLatRuw, lng: vertrekLngRuw }
        : undefined;

      const startTijd = Date.now();
      const [kandidaten, osmResultaat] = await Promise.all([
        kandidatenTypes.length > 0
          ? haalLodgingKandidaten({
              routePunten,
              dagEindpunten: focusPunt ? [focusPunt] : dagEindpunten,
              dagNr: focusDag || undefined,
              types: kandidatenTypes,
              maxAfstandDagKm: focusPunt ? 25 : 20,
              maxAfstandRouteKm: 25,
              maxKandidaten: 12,
              minKandidaten: 5,
            }).catch(() => [])
          : Promise.resolve([]),
        alleenCampings
          ? Promise.resolve({ reisvoorzieningen: [], volledig: true, gelukteGroepen: 0, totaalGroepen: 0 })
          : haalOsmVoorzieningenMetStatus(routePunten, 8, {
              extraFerryPunten: ferryFocusPunten,
              ferryHints,
              includeGratisOvernachten,
              includeDumpstations,
              includeToilets: true,
              includeParking: true,
              parkeergaragesToegestaan: isAutoProfiel(profielObj),
              vertrekPunt,
              minAfstandVertrekKm: 25,
            }).catch(() => ({ reisvoorzieningen: [], volledig: false, gelukteGroepen: 0, totaalGroepen: 0 })),
      ]);
      const osmVoorzieningen = osmResultaat.reisvoorzieningen;
      console.info(
        `[voorzieningen] ${osmVoorzieningen.length} items, groepen ${osmResultaat.gelukteGroepen}/${osmResultaat.totaalGroepen}, volledig=${osmResultaat.volledig}, ${Date.now() - startTijd} ms, routepunten=${routePunten.length}`
      );

      const lodgingVoorzieningen = (kandidaten || []).map((k) => ({
        id: `lodging-${k.id}`,
        type: k.type === 'camperplaats' ? 'camperplaats' as const : 'camping' as const,
        naam: k.naam,
        plaats: k.plaats || k.regio || '',
        lat: k.lat,
        lng: k.lon,
        aanbevolenDag: focusDag || k.dagNr || undefined,
        beschrijving: k.bron === 'tradetracker'
          ? `TradeTracker${k.offer?.price != null ? ` • €${k.offer.price}` : ''}`
          : 'OpenStreetMap • zoek & boek',
        website: k.website || undefined,
        gratis: k.type === 'camperplaats',
      }));

      return NextResponse.json({
        success: true,
        reisvoorzieningen: [...lodgingVoorzieningen, ...osmVoorzieningen],
        volledig: osmResultaat.volledig,
        totaalGroepen: osmResultaat.totaalGroepen,
        gelukteGroepen: osmResultaat.gelukteGroepen,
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
- 'dagAanpassingen': een lijst met per dag alléén de gewijzigde velden, met het juiste 'dagNr'. Geldige dagvelden: etappeType, titel, startpunt, eindpunt, beschrijving, ochtendActiviteit, middagActiviteit, rijAfstandKm, rijUren, aantalNachten, extraHighlights. Wijzig NOOIT 'acsiCamping' of overnachtingscoördinaten; overnachtingen worden server-side uit geverifieerde D1/OSM-data gekozen.
- Als je 'extraHighlights' toevoegt: alleen absolute highlights met "categorie" exact uit ${HIGHLIGHT_CATEGORIEEN.join('|')}, "absoluteHighlight": true, "kwaliteitsscore" >= ${ABSOLUTE_HIGHLIGHT_MIN_SCORE} en "matchReden"; geen verzonnen plekken.
- 'dagVolgorde': een volledige, nieuwe volgorde van alle dagNrs (bijv. ["Dag 1","Dag 3","Dag 2","Dag 4"]) wanneer de reiziger vraagt om dagen om te draaien, te verplaatsen of in een andere volgorde te zetten.

Specifieke opdrachten:
- "Maak Dag X rustiger": pas ALLEEN die dag aan. Verlaag waar nodig 'rijAfstandKm' en 'rijUren', maak de etappe korter/rustiger en pas 'beschrijving'/'ochtendActiviteit'/'middagActiviteit' aan met een ontspannen programma. Behoud de bestemming en de gekozen camping van die dag.
- "Zoek een camping voor Dag X": de server zoekt hiervoor automatisch een echt alternatief uit D1/OSM; jij hoeft dan alleen een korte bevestiging te geven en laat 'dagAanpassingen' leeg.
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

      // AI mag nooit overnachtingen/coördinaten wijzigen; strip die velden.
      const toegestaneChatCategorieen = bepaalToegestaneHighlightCategorieen(profiel);
      const veiligeAanpassingen = (Array.isArray(parsed.dagAanpassingen) ? parsed.dagAanpassingen : [])
        .map((a: any) => {
          if (!a || typeof a !== 'object' || !a.velden || typeof a.velden !== 'object') return a;
          const { acsiCamping: _a, camping: _b, overnachting: _c, overnachtingOpties: _d, accommodatie: _e, ...rest } = a.velden;
          return {
            ...a,
            velden: {
              ...rest,
              ...(Array.isArray(rest.extraHighlights)
                ? {
                    extraHighlights: rest.extraHighlights
                      .map(normaliseerHighlightCategorieVeld)
                      .filter((h: any) => !toegestaneChatCategorieen || toegestaneChatCategorieen.includes(h?.categorie)),
                  }
                : {}),
            },
          };
        })
        .filter((a: any) => a?.velden && Object.keys(a.velden).length > 0);

      // Echte alternatieve overnachting via D1/TradeTracker + OSM (geen AI-inventie).
      let reeleAanpassing: any = null;
      let reeelAntwoord: string | null = null;
      const wilAnderVerblijf = /(zoek|alternatief|andere?|nieuw|vervang|kies|niet goed|niet bevallen|probeer)/i.test(bericht)
        && /(camping|camperplaats|hotel|b&b|bnb|vakantiehuis|overnachting|accommodatie)/i.test(bericht);
      if (wilAnderVerblijf) {
        const dagMatch = bericht.match(/\bdag\s*(\d+)\b/i);
        if (!dagMatch) {
          reeelAntwoord = 'Geef even aan voor welke dag ik een alternatief moet zoeken (bijv. "Zoek een camping voor Dag 4").';
        } else {
          const nr = Number(dagMatch[1]);
          const dag: any = dagPlanningsLijst.find((d: any, i: number) =>
            String(d?.dagNr || '').match(/\d+/)?.[0] === String(nr) || i + 1 === nr
          );
          if (!dag) {
            reeelAntwoord = `Ik kon dag ${nr} niet vinden in de planning.`;
          } else {
            let coord: { lat: number; lng: number } | null = null;
            const directLat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat);
            const directLng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng);
            if (Number.isFinite(directLat) && Number.isFinite(directLng)) coord = { lat: directLat, lng: directLng };
            else if (dag?.eindpunt) {
              const land = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
                ? String(profiel.multiCountryLijst[0])
                : String(profiel?.bestemming || '');
              const coords = await verrijkCoordinaten([{ key: `chat-dag-${nr}`, query: [String(dag.eindpunt), land].filter(Boolean).join(', ') }]).catch(() => ({}));
              const c = (coords as any)[`chat-dag-${nr}`];
              if (c) coord = c;
            }
            if (!coord) {
              reeelAntwoord = `Ik kon het dag-eindpunt van dag ${nr} niet bepalen; er is geen verzonnen alternatief gebruikt.`;
            } else {
              const gevraagdeTypes: Array<'camping' | 'camperplaats' | 'hotel' | 'bnb' | 'vakantiehuis'> = [];
              const msg = bericht.toLowerCase();
              if (/camperplaats/.test(msg)) gevraagdeTypes.push('camperplaats');
              if (/(camping|campings)/.test(msg)) gevraagdeTypes.push('camping');
              if (/hotel/.test(msg)) gevraagdeTypes.push('hotel');
              if (/(b&b|\bbnb\b|bed and breakfast)/.test(msg)) gevraagdeTypes.push('bnb');
              if (/(vakantiehuis|chalet|villa|vakantiewoning)/.test(msg)) gevraagdeTypes.push('vakantiehuis');
              const huidigType = String(dag?.acsiCamping?.verblijfType || '').toLowerCase();
              if (gevraagdeTypes.length === 0 && ['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis'].includes(huidigType)) {
                gevraagdeTypes.push(huidigType as any);
              }
              const types = (gevraagdeTypes.length > 0
                ? gevraagdeTypes
                : ['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis']) as Array<'camping' | 'camperplaats' | 'hotel' | 'bnb' | 'vakantiehuis'>;
              const kandidaten = await haalLodgingKandidaten({
                routePunten: [coord],
                dagEindpunten: [coord],
                dagNr: nr,
                types,
                maxAfstandDagKm: 25,
                maxAfstandRouteKm: 25,
                maxKandidaten: 12,
                minKandidaten: 5,
              }).catch(() => []);
              const huidigeNaamNorm = normaliseerLodgingNaam(String(dag?.acsiCamping?.naam || ''));
              const huidigeId = String(dag?.acsiCamping?.campsiteId || '');
              const alternatief = kandidaten.find((k) =>
                k.id !== huidigeId && normaliseerLodgingNaam(k.naam) !== huidigeNaamNorm
              );
              if (!alternatief) {
                reeelAntwoord = `Ik vond geen ander geverifieerd verblijf voor ${dag.dagNr || `dag ${nr}`} in de buurt van ${dag.eindpunt || 'het dag-eindpunt'}.`;
              } else {
                const prijsTekst = alternatief.offer?.price != null ? ` • €${alternatief.offer.price}` : '';
                const acsiCamping = {
                  naam: alternatief.naam,
                  plaats: alternatief.plaats || alternatief.regio || dag?.eindpunt || '',
                  lat: alternatief.lat,
                  lng: alternatief.lon,
                  verblijfType: alternatief.type,
                  kenmerk: alternatief.bron === 'tradetracker' ? `TradeTracker${prijsTekst}` : 'OpenStreetMap • zoek & boek',
                  bron: alternatief.bron,
                  campsiteId: alternatief.id,
                  offerId: alternatief.offer?.id || null,
                  affiliateUrl: alternatief.bron === 'tradetracker' ? (alternatief.directUrl || alternatief.offer?.affiliateUrl || null) : null,
                  zoekUrl: alternatief.zoekUrl,
                  mapsUrl: alternatief.mapsUrl,
                  attribution: alternatief.attribution,
                  beschrijving: `Alternatief gevonden op verzoek van de reiziger${typeof alternatief.afstandKm === 'number' ? ` (${alternatief.afstandKm.toFixed(1)} km van dag-eindpunt)` : ''}.`,
                };
                const nieuweOpties: any[] = [{
                  ...alternatief,
                  reden: `Op verzoek van de reiziger gekozen alternatief${typeof alternatief.afstandKm === 'number' ? ` op ${alternatief.afstandKm.toFixed(1)} km van het dag-eindpunt` : ''}.`,
                  primair: true,
                }];
                if (dag?.acsiCamping?.naam) {
                  const oud = Array.isArray(dag.overnachtingOpties)
                    ? dag.overnachtingOpties.find((o: any) => o?.naam === dag.acsiCamping.naam)
                    : null;
                  nieuweOpties.push({
                    ...(oud || {}),
                    id: oud?.id || dag.acsiCamping.campsiteId || `oud-${nr}`,
                    naam: dag.acsiCamping.naam,
                    type: dag.acsiCamping.verblijfType || oud?.type || 'camping',
                    lat: Number(dag.acsiCamping.lat) || Number(oud?.lat) || 0,
                    lon: Number(dag.acsiCamping.lng) || Number(oud?.lon) || 0,
                    plaats: dag.acsiCamping.plaats || oud?.plaats || '',
                    bron: dag.acsiCamping.bron || oud?.bron || 'manual',
                    directUrl: dag.acsiCamping.affiliateUrl || oud?.directUrl || null,
                    zoekUrl: dag.acsiCamping.zoekUrl || oud?.zoekUrl || '',
                    mapsUrl: dag.acsiCamping.mapsUrl || oud?.mapsUrl || '',
                    boekbaar: Boolean(dag.acsiCamping.affiliateUrl || oud?.boekbaar),
                    attribution: dag.acsiCamping.attribution || oud?.attribution || null,
                    reden: 'Vorige keuze als alternatief.',
                    primair: false,
                  });
                } else if (kandidaten.length > 1) {
                  const tweede = kandidaten.find((k) => k.id !== alternatief.id);
                  if (tweede) nieuweOpties.push({ ...tweede, reden: 'Geverifieerd alternatief dicht bij het dag-eindpunt.', primair: false });
                }
                reeleAanpassing = {
                  dagNr: String(dag.dagNr || `Dag ${nr}`),
                  velden: {
                    acsiCamping,
                    overnachtingOpties: nieuweOpties.slice(0, 2),
                  },
                };
                const bronLabel = alternatief.bron === 'tradetracker' ? 'TradeTracker' : 'OpenStreetMap';
                reeelAntwoord = `Ik heb voor ${dag.dagNr || `Dag ${nr}`} een ander geverifieerd verblijf gekozen: ${alternatief.naam} (${bronLabel}${typeof alternatief.afstandKm === 'number' ? `, ${alternatief.afstandKm.toFixed(1)} km van het dag-eindpunt` : ''}). De vorige keuze staat als alternatief klaar.`;
              }
            }
          }
        }
      }

      let eindAanpassingen = veiligeAanpassingen;
      if (reeleAanpassing) {
        const bestaandeIdx = eindAanpassingen.findIndex((a: any) => String(a?.dagNr || '').trim() === String(reeleAanpassing.dagNr).trim());
        if (bestaandeIdx >= 0) {
          eindAanpassingen = eindAanpassingen.map((a: any, i: number) =>
            i === bestaandeIdx ? { ...a, velden: { ...(a.velden || {}), ...reeleAanpassing.velden } } : a
          );
        } else {
          eindAanpassingen = [...eindAanpassingen, reeleAanpassing];
        }
      }

      return NextResponse.json({
        success: true,
        antwoord: reeelAntwoord || (typeof parsed.antwoord === 'string' && parsed.antwoord.trim()
          ? parsed.antwoord
          : 'Ik heb je bericht ontvangen.'),
        dagAanpassingen: eindAanpassingen,
        dagVolgorde: Array.isArray(parsed.dagVolgorde) ? parsed.dagVolgorde.filter((d: unknown) => typeof d === 'string') : [],
      });
    }

    if (actie === 'dag_verhaal') {
      const dagVerhaalRate = await checkDORateLimit('rex-dagverhaal', clientIp || 'anon', 10, 60_000);
      if (!dagVerhaalRate.allowed) {
        return NextResponse.json(
          { success: false, fout: 'Te veel AI-verhaalverzoeken. Probeer het over een minuut opnieuw.' },
          { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((dagVerhaalRate.resetAt - Date.now()) / 1000))) } }
        );
      }
      const ruw = body?.dagVerhaalInput && typeof body.dagVerhaalInput === 'object' && !Array.isArray(body.dagVerhaalInput)
        ? body.dagVerhaalInput as Record<string, unknown>
        : null;
      if (!ruw) {
        return NextResponse.json({ success: false, fout: 'Geen daggegevens ontvangen voor het reisverhaal.' }, { status: 400 });
      }
      const veiligObj = (waarde: unknown): Record<string, unknown> => (
        waarde && typeof waarde === 'object' && !Array.isArray(waarde) ? waarde as Record<string, unknown> : {}
      );
      const veiligTekst = (waarde: unknown, max: number): string => (
        typeof waarde === 'string' ? waarde.trim().slice(0, max) : ''
      );
      const veiligGetal = (waarde: unknown): number | null => {
        if (typeof waarde === 'number' && Number.isFinite(waarde)) return waarde;
        if (typeof waarde === 'string' && waarde.trim()) {
          const parsed = Number(waarde.replace(',', '.'));
          return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
      };
      const dagRuw = veiligObj(ruw.dag);
      const profielRuw = veiligObj(ruw.profiel);
      const overnachtingRuw = dagRuw.overnachting ? veiligObj(dagRuw.overnachting) : null;
      const highlights = Array.isArray(dagRuw.highlights)
        ? dagRuw.highlights.slice(0, 6).map((h) => {
            const hl = veiligObj(h);
            return { naam: veiligTekst(hl.naam, 120), categorie: veiligTekst(hl.categorie, 40) };
          }).filter((h) => h.naam)
        : [];
      const dagContext = {
        dagNr: veiligTekst(dagRuw.dagNr, 40),
        titel: veiligTekst(dagRuw.titel, 160),
        startpunt: veiligTekst(dagRuw.startpunt, 120),
        eindpunt: veiligTekst(dagRuw.eindpunt, 120),
        rijAfstandKm: veiligGetal(dagRuw.rijAfstandKm),
        rijUren: veiligGetal(dagRuw.rijUren),
        beschrijving: veiligTekst(dagRuw.beschrijving, 700),
        ochtendActiviteit: veiligTekst(dagRuw.ochtendActiviteit, 450),
        middagActiviteit: veiligTekst(dagRuw.middagActiviteit, 450),
        highlights,
        overnachting: overnachtingRuw ? {
          naam: veiligTekst(overnachtingRuw.naam, 140),
          plaats: veiligTekst(overnachtingRuw.plaats, 120),
          prijs: veiligGetal(overnachtingRuw.prijs),
        } : null,
      };
      if (!dagContext.startpunt && !dagContext.eindpunt && !dagContext.beschrijving && !dagContext.titel && highlights.length === 0) {
        return NextResponse.json({ success: false, fout: 'Er zijn te weinig daggegevens om een verhaal te schrijven.' }, { status: 400 });
      }
      const profielContext = {
        reisStijl: veiligTekst(profielRuw.reisStijl, 80),
        seizoen: veiligTekst(profielRuw.seizoen, 80),
        bestemming: veiligTekst(profielRuw.bestemming, 120),
      };
      const fotoFeiten = Array.isArray(ruw.fotoFeiten)
        ? ruw.fotoFeiten.slice(0, 4).map((feit) => {
            const feitObj = veiligObj(feit);
            return {
              datum: veiligTekst(feitObj.datum, 20),
              tijd: veiligTekst(feitObj.tijd, 10),
              locatie: veiligTekst(feitObj.locatie, 120),
            };
          }).filter((feit) => feit.datum || feit.tijd || feit.locatie)
        : [];
      const huidigVerhaal = veiligTekst(ruw.huidigVerhaal, 1500);
      const prompt = `Je bent ReX, de persoonlijke AI-roadtrip-expert van RoadXplorer. Schrijf in het Nederlands het reisverhaal van één reisdag als een warme, persoonlijke herinneringstekst van 3 tot 5 zinnen (maximaal 700 tekens).

DAG- EN REISGEGEVENS (JSON):
${JSON.stringify({ dag: dagContext, profiel: profielContext, fotoFeiten })}
${huidigVerhaal ? `\nHUIDIGE TEKST (alleen als stijl-/herschrijfbasis; feiten mogen niet worden toegevoegd):\n${JSON.stringify(huidigVerhaal)}\n` : ''}
Richtlijnen:
- Gebruik uitsluitend de feiten uit de JSON hierboven. Verzin GEEN nieuwe plaatsen, campings, highlights, tijden, temperaturen, afstanden of prijzen.
- Als fotoFeiten aanwezig zijn: laat de opnamedatum, tijd en bekende fotolocatie leidend zijn. Gebruik de dagplanning uitsluitend voor onderdelen die niet al in fotoFeiten staan; noem geen geplande route, startpunt of activiteiten als fotoFeiten al datum/tijd/locatie geven.
- Beweer niets over wat er gebeurd of te zien is (aankomst, vertrek, activiteit, gevoelens, beeldinhoud) tenzij dat letterlijk in de JSON staat; beschrijf fotofeiten zakelijk als "de foto's zijn gemaakt op..." en maak er een warme maar feitelijke tekst van.
- Noem alleen highlights, activiteiten, fotolocaties en overnachtingen die daadwerkelijk in de JSON staan.
- Spreek de reizigers aan met "jullie" of "je"; schrijf vloeiend en positief, zonder opsommingen of clichés.
- Geen markdown, geen extra uitleg.

Antwoord uitsluitend als pure JSON (geen \`\`\`json markdown):
{ "verhaal": "..." }`;
      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json', maxOutputTokens: 500 },
      }, 30_000);
      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch ? parseJSONSafe(jsonMatch[0]) : {};
      const verhaal = typeof parsed?.verhaal === 'string' ? parsed.verhaal.trim().slice(0, 1400) : '';
      if (!verhaal) {
        return NextResponse.json({ success: false, fout: 'ReX gaf geen dagverhaal terug.' }, { status: 500 });
      }
      return NextResponse.json({ success: true, verhaal });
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
        reistempo: p.reistempo || '',
        reistempoToepassing: p.reistempoToepassing || 'beide',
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
        startDatum: p.startDatum,
        eindDatum: p.eindDatum,
        datumsFlexibel: p.datumsFlexibel,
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
        reistempo: ['snel_op_bestemming', 'leuke_tussenstops', 'reis_is_de_vakantie'].includes(String(p.reistempo))
          ? p.reistempo
          : undefined,
        reistempoToepassing: ['beide', 'heen', 'terug'].includes(String(p.reistempoToepassing))
          ? p.reistempoToepassing
          : 'beide',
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
        specifiekeWensen: typeof p.specifiekeWensen === 'string' ? p.specifiekeWensen.trim().slice(0, 500) : undefined,
        budgetNiveau: p.budgetNiveau,
        maxRijUrenHeenreis: p.maxRijUrenHeenreis,
        maxRijUrenOpBestemming: p.maxRijUrenOpBestemming,
      };
      // NB: bewust NIET meegenomen: username, voorWie, voertuigEigenVoorkeuren, notities,
      // dagPlanningsLijst, vertrekLat, vertrekLng, shareToken, etc. specifiekeWensen gaat
      // WEL mee (afgekapt) zodat highlights op de gekozen wensen worden afgestemd.

      const aantalDagen = Math.max(1, Number(sanitizedProfiel?.totaalNachten) || 7);
      const totaalDagen = Math.max(1, Math.floor(Number(body.totaalDagen) || aantalDagen));
      const deelStart = Math.max(1, Math.min(totaalDagen, Math.floor(Number(body.deelStart) || 1)));
      const deelEind = Math.max(deelStart, Math.min(totaalDagen, Math.floor(Number(body.deelEind) || totaalDagen)));
      const isDeel = deelStart > 1 || deelEind < totaalDagen;
      const deelAantal = deelEind - deelStart + 1;
      const vorigeEindpunt = typeof body.vorigeEindpunt === 'string' ? body.vorigeEindpunt.trim().slice(0, 120) : '';
      const eerdereDagen: Array<{
        dagNr: string;
        etappeType: string;
        startpunt: string;
        eindpunt: string;
        eindpuntLat?: number;
        eindpuntLng?: number;
      }> = Array.isArray(body.eerdereDagen)
        ? (body.eerdereDagen as any[]).slice(-60).map((d: any) => {
            const lat = Number(d?.eindpuntLat);
            const lng = Number(d?.eindpuntLng);
            return {
              dagNr: String(d?.dagNr || '').trim().slice(0, 40),
              etappeType: String(d?.etappeType || '').trim().toLowerCase().slice(0, 20),
              startpunt: String(d?.startpunt || '').trim().slice(0, 80),
              eindpunt: String(d?.eindpunt || '').trim().slice(0, 80),
              ...(Number.isFinite(lat) && Number.isFinite(lng) ? { eindpuntLat: lat, eindpuntLng: lng } : {}),
            };
          }).filter((d: any) => d.dagNr || d.startpunt || d.eindpunt)
        : [];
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
        ? `van ${vertrek} naar ${aankomst} via ${landen} (Fly & Drive: kies vervoer ter plekke — camper, auto of caravan, eigen of gehuurd — start de rondreis bij ${vertrek} en eindig bij ${aankomst})`
        : `van ${vertrek} naar ${landen}`;

      const sfeer = Array.isArray(sanitizedProfiel?.sfeer) ? sanitizedProfiel.sfeer.join(', ') : (sanitizedProfiel?.sfeer || 'Natuur & Vrijheid');
      const isSteden = sfeer.toLowerCase().includes('stad') || sfeer.toLowerCase().includes('cultuur');
      const isNatuur = sfeer.toLowerCase().includes('natuur') || sfeer.toLowerCase().includes('off-grid') || sfeer.toLowerCase().includes('hike');

      const voertuigType = sanitizedProfiel?.voertuigType || 'Camper';
      const huurTitel = isFlyDrive ? '' : (sanitizedProfiel?.gekozenHuurVoertuig?.title || '');
      const voertuigLengte = sanitizedProfiel?.gekozenHuurVoertuig?.lengte || sanitizedProfiel?.lengteMeter || 6.0;
      const voertuigHoogte = sanitizedProfiel?.hoogteMeter || 2.8;
      const voertuigBreedte = sanitizedProfiel?.breedteMeter || 2.3;
      const breedteTekst = Number(sanitizedProfiel?.breedteMeter) > 0 ? `, breedte: ${voertuigBreedte}m` : '';
      const isCaravan = voertuigType.includes('caravan');
      const totaalReizigers = (Number(sanitizedProfiel?.aantalPersonen) || 2) + (Number(sanitizedProfiel?.aantalKinderen) || 0);

      const maxRijHeen = sanitizedProfiel?.maxRijUrenHeenreis || 6;
      const maxRijLokaal = sanitizedProfiel?.maxRijUrenOpBestemming || 2.5;

      const voertuigTypeLabels: Record<string, string> = isFlyDrive
        ? {
            huur_camper: 'Camper ter plekke (eigen of gehuurd)',
            huur_caravan: 'Caravan ter plekke (eigen of gehuurd)',
            huur_auto: 'Auto ter plekke (eigen of gehuurd)',
            eigen_camper: 'Camper ter plekke',
            eigen_caravan: 'Caravan ter plekke',
            eigen_auto: 'Auto ter plekke',
            fly_drive: 'Fly & Drive (vervoer ter plekke)',
          }
        : {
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
      const reistempoRaw = isFlyDrive ? '' : String(sanitizedProfiel?.reistempo || '');
      const reistempoToepassingRaw = String(sanitizedProfiel?.reistempoToepassing || 'beide');
      const reistempoLabels: Record<string, string> = {
        snel_op_bestemming: 'Snel op bestemming',
        leuke_tussenstops: 'Leuke tussenstops',
        reis_is_de_vakantie: 'De reis is de vakantie',
      };
      const reistempoLabel = reistempoLabels[reistempoRaw] || 'Geen specifiek reistempo opgegeven';
      const richtingTekst = reistempoToepassingRaw === 'heen'
        ? 'alleen de heenreis'
        : reistempoToepassingRaw === 'terug'
          ? 'alleen de terugreis'
          : 'zowel de heen- als de terugreis';
      const reistempoInstructie = reistempoRaw === 'snel_op_bestemming'
        ? `SNEL OP BESTEMMING: de maximale doorreistijd (${maxRijHeen} uur per dag) is het dagbudget tot de EERSTE camping/hotel/B&B; de overnachting is de laatste stop van de dag. Plan toepasselijke doorreis-/terugreisdagen (${richtingTekst}) op pure, efficiënte doorreis: geen omwegen en geen extraHighlights/stops op die dagen. Gebruik het dagbudget vrijwel volledig: rijd tot de eerste overnachting op ongeveer ${maxRijHeen} uur rijden (minimaal ${Math.max(1, maxRijHeen - 1.5)} uur), tenzij de route eindigt of geen passende overnachting bestaat; stop niet onnodig vroeg. Zorg dat rijUren <= ${maxRijHeen}. Highlights alleen op bestemmingsdagen, passend bij wensen, interesses en sfeer.`
        : reistempoRaw === 'leuke_tussenstops'
          ? `LEUKE TUSSENSTOPS: de maximale doorreistijd (${maxRijHeen} uur per dag) is het dagbudget tot de EERSTE camping/hotel/B&B; de overnachting is de laatste stop van de dag. Plan op ELKE toepasselijke doorreis-/terugreisdag (${richtingTekst}) VERPLICHT minimaal 1 en maximaal 1 absolute highlight die op de route ligt (geen omweg) en past bij de gekozen wensen/interesses/sfeer; dag 1 en dag 2 mogen dus nooit leeg zijn. Rekenregel: trek de bezoektijd van de highlight af van de maximale doorreistijd (${maxRijHeen} uur); de overgebleven uren gebruik je om naar de eerste camping/hotel/B&B te rijden. Voorwaarde: rijUren + bezoektijd(highlights) <= ${maxRijHeen}. HARD: gebruik het dagbudget vrijwel volledig: rijd door tot de eerste overnachting op ongeveer ${maxRijHeen} uur totaal (rijUren + bezoektijd highlights minimaal ${Math.max(1, maxRijHeen - 1)} uur), tenzij de route eindigt of geen passende overnachting bestaat. Splits de heenreis niet over meerdere korte doorreisdagen en stop op dag 1 niet na 4-6 uur als het dagbudget ${maxRijHeen} uur is: de eerste overnachting moet dan rond ${maxRijHeen} uur (of ${Math.max(1, maxRijHeen - 1)}-${maxRijHeen} uur) liggen.`
          : reistempoRaw === 'reis_is_de_vakantie'
            ? `DE REIS IS DE VAKANTIE: behandel ${richtingTekst} als vakantiedagen met kortere, mooie etappes en plan op die doorreis-/terugreisdagen de absolute highlights die op de route liggen en passen bij de gekozen wensen/interesses/sfeer (minimaal 1 en maximaal 2 per doorreisdag). De maximale doorreistijd (${maxRijHeen} uur per dag) is het dagbudget tot de EERSTE camping/hotel/B&B: trek de bezoektijd van de highlights af van ${maxRijHeen} uur en rijd met de overgebleven uren naar de eerste overnachting. Voorwaarde: rijUren + bezoektijd(highlights) <= ${maxRijHeen}. Benut het dagbudget vrijwel volledig (rijUren + bezoektijd minimaal ${Math.max(1, maxRijHeen - 1.5)} uur) en plan highlights op de route; als er geen passende highlight is, rijd door naar de eerste overnachting op ongeveer ${maxRijHeen} uur. Binnen dezelfde totale reisduur (${aantalDagen} dagen) mogen meer dagen aan de heen-/terugreis worden besteed; het aantal nachten op de eindbestemming mag daarvoor afnemen. Houd start-/einddatum en totaal aantal dagen gelijk.`
            : '';
      const returnTempo = reistempoToepassingRaw === 'heen' ? '' : reistempoRaw;
      const reisritmeKort = String(reisritme || '').toLowerCase();
      const ritmeTerugInstructie = reisritmeKort.includes('rustig')
        ? 'Het gekozen reisritme is Rustig: plan kortere terugreisetappes en liever een extra tussenstop dan lange rijdagen.'
        : reisritmeKort.includes('actief')
          ? 'Het gekozen reisritme is Actief: terugreisdagen mogen strak gepland worden, maar houd altijd rijUren <= de maximale doorreistijd.'
          : 'Het gekozen reisritme is Evenwichtig: houd een gezond evenwicht tussen rijtijd en rust op de terugreis.';
      const terugreisInstructie = isFlyDrive
        ? ''
        : [
            `De reis is een rondreis en eindigt altijd weer in ${vertrek}.`,
            `Reserveer voldoende aaneengesloten dagen met etappeType "terugreis" om binnen maximaal ${maxRijHeen} uur per dag thuis te komen; begin met terugreizen voordat de laatste dag aanbreekt als de afstand dat vereist. De allerlaatste dag eindigt in ${vertrek}.`,
            returnTempo === 'snel_op_bestemming'
              ? 'Kies voor de terugreis de snelste, efficiëntste corridor naar huis; dezelfde route als de heenreis is toegestaan. Geen omwegen en geen extraHighlights op terugreisdagen.'
              : returnTempo === 'leuke_tussenstops'
                ? 'Kies voor de terugreis waar redelijk een andere logische corridor dan de heenreis en herhaal geen overnachtingsplaatsen van de heenreis. Maximaal 1 absolute highlight per terugreisdag en alleen als die op de route ligt zonder omweg.'
                : returnTempo === 'reis_is_de_vakantie'
                  ? 'Plan de terugreis als vakantieroute via een duidelijk andere corridor/regio dan de heenreis, met maximaal 2 highlights per terugreisdag en zonder overnachtingsplaatsen van de heenreis te herhalen. Binnen dezelfde totale reisduur mogen meer dagen naar de terugreis gaan; het totale aantal dagen blijft gelijk.'
                  : 'Kies voor de terugreis een efficiënte corridor naar huis en herhaal geen onnodige omwegen; highlights alleen conform de algemene regels.',
            ritmeTerugInstructie,
          ].join(' ');
      const eerdereRouteTekst = eerdereDagen.length > 0
        ? `\n\nEERDER GEPLANDE DAGEN (${eerdereDagen.length}):\n${eerdereDagen.map((d) => `- ${d.dagNr || 'Dag'}${d.etappeType ? ` [${d.etappeType}]` : ''}: ${d.startpunt || '?'} → ${d.eindpunt || '?'}`).join('\n')}\n- De laatste dag van de totale reis eindigt weer in ${vertrek}. Herhaal op terugreisdagen geen overnachtingsplaatsen uit deze lijst, tenzij het vertrekpunt is en het reistempo een directe terugreis voorschrijft.`
        : '';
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
      const specifiekeWensen = typeof sanitizedProfiel?.specifiekeWensen === 'string'
        ? sanitizedProfiel.specifiekeWensen.trim()
        : '';
      const wensenTekst = specifiekeWensen || 'Geen extra vrije wensen opgegeven (match op sfeer, interesses en reisstijl).';
      const toegestaneHighlightCategorieen = bepaalToegestaneHighlightCategorieen(sanitizedProfiel);
      const categorieBeperking = toegestaneHighlightCategorieen
        ? `CATEGORIEBEPERKING (verplicht): gebruik uitsluitend highlightcategorieën uit: ${toegestaneHighlightCategorieen.join(', ')}. Neem GEEN highlights op uit andere categorieën, ook niet als ze op de route liggen.`
        : `Categorieën: gebruik alleen categorieën uit ${HIGHLIGHT_CATEGORIEEN.join(', ')}.`;

      const deelInstructie = isDeel
        ? `\n\nDEELOPDRACHT (belangrijk):
- Genereer in deze stap uitsluitend de dagplanning voor dag ${deelStart} t/m dag ${deelEind} (${deelAantal} dagen) van de totale reis van ${totaalDagen} dagen.
- Behoud dezelfde route, rijtijden en logica alsof je de hele reis in één keer plant.
- ${vorigeEindpunt ? `De vorige dag eindigde in ${vorigeEindpunt}; laat dag ${deelStart} hier logisch op aansluiten.` : `Start de reis vanuit ${vertrek}.`}
- Nummer de dagen exact als "Dag ${deelStart}" tot en met "Dag ${deelEind}".
- Laat 'interessanteBezienswaardighedenKaart' en 'reisvoorzieningen' in deze deelstap leeg ([]); die worden apart opgehaald. Richt je volledig op de dagplanning.
- Zorg voor 1-2 concrete wandelroutes per dag in deze deelplanning (houd de JSON compact).
- Laat "interesseBezienswaardighedenKaart" leeg ([]) en laat "reisvoorzieningen" leeg ([]); die worden apart opgehaald.
- Geef per dag maximaal 1-2 absolute highlights in "extraHighlights" die aan de ABSOLUTE-HIGHLIGHT-REGEL voldoen (niet meer).`
        : '';

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een ultra-realistische, zeer gedetailleerde en complete dag-tot-dag camper reisplanning van exact ${isDeel ? totaalDagen : aantalDagen} dagen ${introRegio} voor de reiziger.${deelInstructie}${eerdereRouteTekst}
${reisPeriodeKlimaatTekst(profiel?.startDatum, profiel?.eindDatum)}

BELANGRIJK — OVERNACHTINGEN: Kies GEEN campings, camperplaatsen, hotels, B&B's of vakantiehuizen en verzin GEEN overnachtingscoördinaten. Laat "acsiCamping" in elke dag null/leeg (of weg) en laat "reisvoorzieningen" leeg. De server vult echte, geverifieerde overnachtingen en voorzieningen uit D1/TradeTracker en OpenStreetMap in.

BELANGRIJK: NIETS VERZINNEN. ALLE PLAATSNAMEN, WEGEN, BEZIENSWAARDIGHEDEN, WANDELROUTES EN CAMPINGS MOETEN ECHT BESTAAN IN DE WERKELIJKHEID MET REËLE AFSTANDEN EN (ZO GOED MOGELIJK) REËLE COÖRDINATEN.

${ABSOLUTE_HIGHLIGHT_RUBRIC}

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
- Specifieke wensen van de reiziger: ${wensenTekst}
- Sfeerprioriteit voor highlights: ${sfeerPrioriteitTekst(sanitizedProfiel?.sfeer)}
- ${categorieBeperking}
- Camper-ervaring: ${camperErvaring} ${camperErvaring.toLowerCase().includes('beginner') ? '(LET OP: Reiziger is beginner met camper/caravan! Vermijd krappe haarspeldbochten, extreem steile passen en kies campings met ruime inrij-plaatsen).' : '(Ervaren bestuurder: panoramische bergpassen en binnendoorroutes zijn welkom).'}
- Gewenst dagritme (reisritme): ${reisritme} ${reisritme.toLowerCase().includes('rustig') ? '(LET OP: Rustig tempo gewenst! Plan waar logisch 2 opeenvolgende nachten op dezelfde camping zodat een dag een rustige lokale verkenningsdag wordt met weinig kilometers).' : ''}${reistempoInstructie ? ' (BELANGRIJK: op toepasselijke doorreis-/terugreisdagen gaat de verplichte reistempo-regel hieronder vóór dit algemene dagritme.)' : ''}
${isFlyDrive ? '' : `- Gekozen reistempo (routekarakter): ${reistempoLabel}${reistempoRaw === 'reis_is_de_vakantie' ? ` — toepassen op ${richtingTekst}` : ''}`}
${reistempoInstructie ? `- Reistempo-regel (verplicht): ${reistempoInstructie}` : ''}
${terugreisInstructie ? `- Terugreis naar vertrekpunt (verplicht): ${terugreisInstructie}` : ''}
- Campingvoorkeur: ${campingVoorkeur}
- Tolwegenvoorkeur: ${tolwegenVoorkeur}
${isSteden ? '- De reiziger heeft voorkeur voor steden/cultuur: kies overnachtingen en camperparkings die goed bereikbaar zijn voor stadsbezoeken, met P+R of openbaar vervoer naar het centrum.' : ''}
${isNatuur ? '- De reiziger houdt van natuur en off-grid: kies campings aan meren, rivieren, bergen en panoramische natuurparken. Plan per dag 1-2 actieve wandelingen/natuurwandelingen met realistische wandeltijden.' : ''}

REISGEZELSCHAP & VOERTUIG:
- Reizigers: ${totaalReizigers} personen ${sanitizedProfiel?.aantalKinderen ? `inclusief ${sanitizedProfiel.aantalKinderen} kinderen` : ''}
- Huisdieren: ${sanitizedProfiel?.huisdierenMee ? 'Ja (alle geselecteerde campings MOETEN honden/huisdieren toelaten)' : 'Nee'}
- Vervoermiddel: ${voertuigBeschrijving}
- VOERTUIGAFSTEMMING (verplicht): Stem de route, wegtipes en campings af op dit specifieke voertuig (${voertuigTypeLabel}${camperTypeTekst}${caravanTypeTekst}${autoModelTekst}).${isCaravan ? ' Houd rekening met de caravantrekker, trekgewicht en lengte van de combinatie bij de route en wegtipes (vermijd smalle steile straatjes in historische centra). Sluit campings niet standaard uit op grootte: de meeste campings zijn prima geschikt; noem alleen concreet als de laatste toegangsweg of inrit aandacht vraagt.' : ' Houd rekening met de lengte, hoogte en het gewicht van deze camper bij de route en wegtipes: vermijd lage tunnels/bruggen, smalle bergwegen en steile haarspeldbochten waar dat nodig is. Sluit campings niet standaard uit op grootte: de meeste campings zijn goed bereikbaar; noem alleen concreet als de laatste toegangsweg of inrit aandacht vraagt.'}
- Max rij-uren per dag tijdens doorreis/heenreis: ${isFlyDrive ? 'Geen — vliegtuig & Drive, start direct op bestemming' : `maximaal ${maxRijHeen} uur`}.
- Max rij-uren per dag op bestemming: maximaal ${maxRijLokaal} uur.
- Overnachtingen: worden door de server gevuld met geverifieerde D1/TradeTracker/OpenStreetMap-data.
${metCampings ? `- Campingcomfort & budgetniveau: ${sanitizedProfiel?.budgetNiveau || 'Comfort'}` : ''}
${metHotels ? `- Comfort & dagbudget overige accommodaties (${andereTypeTekst}): ${hotelComfort}` : ''}
${campingStrategie === 'afwisselend' ? `- Campingdagen: dag ${campingDagen.join(', ')}; overige accommodatiedagen: dag ${overigeOvernachtingsDagen.join(', ')}` : ''}
${!metCampings && !metHotels ? '- Campings en hotels: NIET meenemen in de planning (geen acsiCamping/overnachtingen; alleen route, etappes en highlights).' : ''}

STRIKTE EISEN VOOR RIJKE OUTPUT:
1. Exact ${aantalDagen} opeenvolgende dagen in "dagPlanningsLijst". ${isFlyDrive ? `Dag 1 start in ${aankomst}. Eindpunt is ${vertrek}.` : `Dag 1 start in ${vertrek} en de laatste dag eindigt weer in ${vertrek} (rondreis).`} Vul per dag ook "eindpuntLat" en "eindpuntLng" met de ECHTE GPS-coördinaten van het dag-eindpunt. Zet per dag "etappeType" exact op "doorreis", "bestemming" of "terugreis": "doorreis" = reisdag op weg naar de hoofd(bestemming) vóór de eerste overnachting op bestemming; "terugreis" = reisdag terug naar huis; "bestemming" = verblijfs-/verkenningsdag op bestemming of tussenstop in een meerlandenreis. De allerlaatste dag van de totale reis (Dag ${totaalDagen}) is altijd "terugreis".${isFlyDrive ? '' : ` Plan zo veel terugreisdagen als nodig is om binnen ${maxRijHeen} uur per dag in ${vertrek} terug te zijn.`}
2. Reële afstanden in kilometers en reële camper-reistijden in uren (campers rijden gemiddeld 75-90 km/u op hoofdwegen).
3. OVERNACHTINGEN: Kies GEEN campings, hotels, B&B's of vakantiehuizen en verzin GEEN overnachtingscoördinaten. Laat acsiCamping overal weg/null; de server vult echte overnachtingen uit D1/TradeTracker/OpenStreetMap in. De overnachting is altijd de allerlaatste stop van de dag (na ochtend, middag, highlights en wandelingen).
4. Echte, herkenbare wandelroutes met de officiële trailnaam, een concreet trailhead/startpunt (parkeerplaats of nabijgelegen dorp), reële afstand (km), wandeltijd en intensiteit. Geef per wandeling ook de ECHTE GPS-coördinaten van het startpunt als "lat" en "lng". Gebruik geen generieke namen zoals "Natuurwandeling" of "Alternatieve wandeling" en verzin geen routes.
5. PER DAG: voeg in "extraHighlights" alleen absolute highlights toe die bij die dag/etappe horen en voldoen aan de ABSOLUTE-HIGHLIGHT-REGEL hierboven (minimaal 1 op bestemmingsdagen, geen zwakke opvulling; op doorreis-/terugreisdagen minimaal 1 volgens de reistempo-regel bij 'leuke_tussenstops' en 'reis_is_de_vakantie', en nooit leeg op dag 1 of dag 2). Geef per highlight: naam, "categorie" exact uit ${HIGHLIGHT_CATEGORIEEN.join('|')}, beschrijving, realistische "bezoektijd", ECHTE GPS-coördinaten "lat" en "lng", "plaats", "absoluteHighlight": true, "kwaliteitsscore" (>= ${ABSOLUTE_HIGHLIGHT_MIN_SCORE}), "matchReden" (welke gekozen wens/interesse), en de eilandvelden "island", "ferryNodig", "ferryNaam", "ferryMaatschappij", "ferryVertrekhaven", "ferryAankomsthaven" (alleen invullen als het om een echte ferryverbinding gaat; anders false/leeg).
6. PER DAG: voeg 1 tot 2 "wandeling" objecten toe (compacte JSON). Elke route heeft een bestaande, specifieke naam, startpunt, korte routeomschrijving, afstand in km, duur in uren/minuten, intensiteit, wandeltijd en "lat"/"lng" van het startpunt. Kies routes die daadwerkelijk bij de plaats/regio van die dag liggen. Als je geen concrete route kunt noemen, laat die wandeling weg in plaats van een naam of afstand te verzinnen. Varieer tussen eenvoudige en uitdagende routes. **BELANGRIJK: genereer over de HELE reis MINIMAAL 20 concrete wandelroutes in totaal (verdeel ze over de dagen; 3-4 per dag waar mogelijk). Het totale aantal wandelingen in de response mag nooit onder de 20 komen.**
7. In "interessanteBezienswaardighedenKaart": genereer 15-25 ECHTE absolute highlights/sights langs de hele route met ECHTE GPS lat en lng coördinaten, verspreid over alle dagen/regio's, die voldoen aan de ABSOLUTE-HIGHLIGHT-REGEL (alleen top-highlights met hoge publieke reputatie/reviews, match met wensen/interesses/sfeer; geen opvulling of verzonnen plekken; velden "absoluteHighlight": true, "kwaliteitsscore" >= ${ABSOLUTE_HIGHLIGHT_MIN_SCORE}, "matchReden", "categorie" exact uit ${HIGHLIGHT_CATEGORIEEN.join('|')}). Vul "aanbevolenDag" in (dagnummer) en dezelfde eiland-/ferryvelden ("island", "ferryNodig", "ferryNaam", "ferryMaatschappij", "ferryVertrekhaven", "ferryAankomsthaven") in. Eilandhighlights alleen opnemen als ze uitzonderlijk genoeg zijn voor een veerbootovertocht én de ferryverbinding echt bestaat; vermeld dan de echte ferrygegevens. Anders een sterk vasteland-alternatief kiezen. Zet "island" en "ferryNodig" alleen op true als de plek echt een apart eiland is waarvoor een veerboot/waterbus nodig is én er een echte ferryverbinding bekend is; laat anders beide velden false en de ferryvelden leeg. Historische stadscentra die te voet bereikbaar zijn (bijv. Piazza San Marco in Venetië vanaf Piazzale Roma) zijn GEEN eilandhighlight. STRICT: alle highlights MOETEN liggen in het land(en) dat de reiziger heeft gekozen (${landen}). Geen enkele highlight buiten de gekozen bestemming/landen. Verifieer dat elke GPS-coördinaat binnen de grenzen van de gekozen land(en) valt.
8. Maak beschrijvingen concreet en nuttig (waarom bijzonder, wat te doen/zien), niet vaag.
9. Ochtendactiviteit en middagactiviteit moeten gebaseerd zijn op WAARHEID en bestaande locaties/plaatsen. Verzin geen fictieve activiteiten, routes of bestemmingen. Elke activiteit moet een reële, bestaande locatie zijn die in het gekozen land/regio ligt.
10. MATCH SCORE BEREKENING (per voertuig in "intelligenteVoertuigen"): Baseer de matchPct (0-100) op de reisinput:
      - Aantal personen: voertuig moet comfortabel passen bij ${totaalReizigers} personen (te klein = lagere score).
      - Stedentrip vs natuur: grote campers (>7m) krijgen lagere score bij stad/cultuur routes; compacte voertuigen hoger.
      - Natuur & off-grid: voertuigen met zonnepaneel/offgrid krijgen hogere score bij natuur & avontuur sfeer.
      - Comfortniveau: premium voertuigen hoger bij comfortbudget, eenvoudigere bij laag budget.
      - Voertuig moet realistisch rijbaar zijn op de geplande route (bergpassen, smalle wegen, campings).
11. Laat "reisvoorzieningen" leeg ([]). De server vult echte tankstations, supermarkten, ferries, campings en accommodaties uit OpenStreetMap/D1.
12. De LAATSTE dag van de totale reis (Dag ${totaalDagen}) is de terugreis; de server vult echte overnachtingen voor de overige dagen in.${isFlyDrive ? '' : ` De laatste dag eindigt in ${vertrek} en elke terugreisdag blijft binnen ${maxRijHeen} uur rijden.`}
13. Laat "acsiCamping" en "affiliateUrl" weg; overnachtingen en boeklinks komen uitsluitend uit geverifieerde serverdata.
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
      "etappeType": "doorreis",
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
          "categorie": "Natuur|Waterval|Uitzicht|Wandeling|Cultuur",
          "absoluteHighlight": true,
          "kwaliteitsscore": 92,
          "matchReden": "Past bij: <geselecteerde wens/interesse>",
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
          "wandeltijd": "2 uur",
          "lat": 60.1234,
          "lng": 6.5678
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
      "acsiCamping": null
    }
  ],
  "interessanteBezienswaardighedenKaart": [
    {
      "id": "spot-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Uitzicht|Wandeling|Cultuur",
      "absoluteHighlight": true,
      "kwaliteitsscore": 92,
      "matchReden": "Past bij: <geselecteerde wens/interesse>",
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
  "reisvoorzieningen": []
}`;

      const data = await vraagGeminiMetFallback(
        apiKey,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
            maxOutputTokens: isDeel ? 18000 : 65536,
          },
        },
        isDeel ? 45_000 : 75_000,
        {
          label: isDeel ? `plan ${deelStart}-${deelEind}` : 'plan',
          pogingenPerModel: 2,
        }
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

      // Valideer: alleen absolute highlights en alle highlights binnen het gekozen land(en).
      const gekozenLanden = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlights = filterAbsoluteHighlights(parsed.interessanteBezienswaardighedenKaart, toegestaneHighlightCategorieen).filter((h: any) => {
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLanden.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      // Houd alleen concrete, benoemde routes over; vul ontbrekende routes niet met verzonnen voorbeelden aan.
      const dagenMetWandelingen = (parsed.dagPlanningsLijst || []).map((dag: Record<string, unknown>) => {
        const concreteWandelingen = getConcreteWandelingen(dag.wandeling);
        return {
          ...dag,
          extraHighlights: filterAbsoluteHighlights(dag.extraHighlights, toegestaneHighlightCategorieen),
          wandeling: concreteWandelingen.length > 0 ? concreteWandelingen : null,
        };
      });

      // Garandeer minimaal 10 concrete wandelingen over de hele reis: zo niet, vraag aanvullende trails op.
      const telWandelingen = (dagen: any[]) =>
        dagen.reduce((n, d) => n + getConcreteWandelingen(d?.wandeling).length, 0);
      if (!isDeel && telWandelingen(dagenMetWandelingen as any[]) < 4) {
        try {
          const dagNamen = (dagenMetWandelingen as any[])
            .map((d, i) => `${i + 1}. ${d?.titel || d?.eindpunt || `Dag ${i + 1}`}`)
            .join('\n');
          const extraPrompt = `Je bent ReX, routeplanner. De onderstaande reis heeft te weinig concrete wandelroutes. Voeg per dag bestaande, benoemde wandelroutes/trails toe die écht bij die dag/regio horen.
dagen:
${dagNamen}

Geef exact deze JSON: { "dagen": [ { "dagIndex": 0, "wandeling": [ { "naam": "Echte trailnaam", "startpunt": "Trailhead/parkeerplaats", "beschrijving": "Korte routeomschrijving", "afstandKm": 8, "wandeltijd": "2 uur", "intensiteit": "Matig" } ] } ] }
Verzin niets; gebruik bestaande routes. Lever MINIMAAL ${Math.max(4 - telWandelingen(dagenMetWandelingen as any[]), 1)} extra concrete wandelroutes in totaal, verdeeld over de dagen.`;
          const data2 = await vraagGeminiMetFallback(apiKey, {
            contents: [{ parts: [{ text: extraPrompt }] }],
            generationConfig: { temperature: 0.6, responseMimeType: 'application/json', maxOutputTokens: 16384 },
          }, 45_000, { label: 'trails', pogingenPerModel: 1 });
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

      const dagenVoorTempo = (dagenMetWandelingen as any[]).map(normaliseerDagVerblijf);
      if (!isFlyDrive && deelEind === totaalDagen && dagenVoorTempo.length > 0) {
        const laatsteIndex = dagenVoorTempo.length - 1;
        dagenVoorTempo[laatsteIndex] = { ...dagenVoorTempo[laatsteIndex], etappeType: 'terugreis' };
      }
      const dagenMetTempo = pasTempoRegelsToeOpDagen(
        dagenVoorTempo,
        {
          reistempo: reistempoRaw,
          toepassing: reistempoToepassingRaw,
          maxRijHeen: Number(maxRijHeen) || 6,
          isLaatsteDagTerugreis: deelEind === totaalDagen,
        }
      );
      if (!isFlyDrive && deelEind === totaalDagen && dagenMetTempo.length > 0) {
        const laatsteDag = dagenMetTempo[dagenMetTempo.length - 1];
        const vertrekNorm = String(vertrek || '').trim().toLowerCase();
        const laatsteEind = String(laatsteDag?.eindpunt || '').trim().toLowerCase();
        if (vertrekNorm && laatsteEind && !laatsteEind.includes(vertrekNorm) && !vertrekNorm.includes(laatsteEind)) {
          console.warn(`Terugreiscontrole: laatste dag eindigt in "${laatsteDag?.eindpunt}" in plaats van vertrekpunt "${vertrek}".`);
        }
        const maxUrenTerug = Math.max(1, Number(maxRijHeen) || 6);
        for (const dag of dagenMetTempo) {
          if (String(dag?.etappeType || '').toLowerCase() !== 'terugreis') continue;
          const uren = Number(dag?.rijUren ?? dag?.rijuren ?? dag?.rijtijdUren);
          if (Number.isFinite(uren) && uren > maxUrenTerug + 0.05) {
            console.warn(`Terugreiscontrole: ${dag?.dagNr || 'terugreisdag'} duurt ${uren} uur (max ${maxUrenTerug} uur).`);
          }
        }
      }
      const dagenZonderOnnodigeWandelingen = verwijderOnnodigeWandelingen(
        dagenMetTempo,
        profiel?.vertrekLat,
        profiel?.vertrekLng
      );
      const metFotos = await verrijkHighlightsMetFotos(gefilterdeHighlights, dagenZonderOnnodigeWandelingen);
      const { dagen, highlights } = pasFallbackFotosToe(metFotos.dagen, metFotos.highlights);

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
      // AI mag geen overnachtingen of overnachtingscoördinaten leveren; de
      // server vult echte D1/TradeTracker + OSM-data via de lodging-pipeline.
      const dagenZonderAiOvernachting = (dagen as any[]).map((dag) => {
        const { acsiCamping: _aiCamping, camping: _aiCamping2, overnachting: _aiOvernachting, accommodatie: _aiAccommodatie, ...rest } = dag || {};
        return rest;
      });
      return NextResponse.json({
        success: true,
        persoonlijkeFeedback: parsed.persoonlijkeFeedback || '',
        routeKernzin,
        routeRedenen,
        dagPlanningsLijst: dagenZonderAiOvernachting,
        interessanteBezienswaardighedenKaart: isDeel ? [] : highlights,
        reisvoorzieningen: [],
      });
    }

    if (actie === 'haal_bezienswaardigheden') {
      const bestemming = body.bestemming || profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const wensenHighlight = [
        Array.isArray(profiel?.specifiekeInteresses) ? profiel.specifiekeInteresses.join(', ') : '',
        typeof profiel?.specifiekeWensen === 'string' ? `specifieke wensen: ${profiel.specifiekeWensen.trim().slice(0, 500)}` : '',
        Array.isArray(profiel?.sfeer) ? profiel.sfeer.join(', ') : '',
        profiel?.reisStijl ? `reisstijl: ${profiel.reisStijl}` : '',
        profiel?.reisritme ? `tempo: ${profiel.reisritme}` : '',
      ].filter(Boolean).join(' · ') || 'gevarieerde natuur, cultuur en uitzichtpunten';
      const toegestaneHighlightCategorieen = bepaalToegestaneHighlightCategorieen(profiel);
      const categorieBeperkingHb = toegestaneHighlightCategorieen
        ? `CATEGORIEBEPERKING (verplicht): gebruik uitsluitend categorieën uit ${toegestaneHighlightCategorieen.join(', ')}. Sla highlights uit andere categorieën volledig over.`
        : `Gebruik alleen categorieën uit ${HIGHLIGHT_CATEGORIEEN.join(', ')}.`;
      const highlightBatches = [
        {
          aantal: toegestaneHighlightCategorieen && !toegestaneHighlightCategorieen.includes('Cultuur') ? 14 : 12,
          focus: 'Natuur & Waterval (natuurwonderen, watervallen, nationale parken)',
          categorieen: ['Natuur', 'Waterval'] as HighlightCategorie[],
        },
        {
          aantal: 12,
          focus: 'Uitzicht (panoramische uitzichtpunten, bergpassen, fjorden/meren/kust; categoriseer fjord als Natuur, Uitzicht of Wandeling)',
          categorieen: ['Uitzicht', 'Natuur', 'Wandeling'] as HighlightCategorie[],
        },
        {
          aantal: 12,
          focus: toegestaneHighlightCategorieen && toegestaneHighlightCategorieen.length === 1 && toegestaneHighlightCategorieen[0] === 'Cultuur'
            ? 'Cultuur (musea, historische steden, monumenten en cultureel erfgoed)'
            : 'Wandeling & Cultuur (top-wandelroutes, musea, historische steden en monumenten)',
          categorieen: ['Wandeling', 'Cultuur'] as HighlightCategorie[],
        },
      ].filter((batch) => !toegestaneHighlightCategorieen || batch.categorieen.some((c) => toegestaneHighlightCategorieen.includes(c)));

      const maakHighlightPrompt = (batch: { aantal: number; focus: string }) => `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer ${batch.aantal} uitzonderlijke, ECHTE absolute highlights in ${landen}, met focus op: ${batch.focus}.
De reiziger heeft deze wensen/interesses gekozen: ${wensenHighlight}. Sfeerprioriteit: ${sfeerPrioriteitTekst(profiel?.sfeer)}. Alleen highlights die daar aantoonbaar bij passen en een omweg echt waard zijn; geen zwakke opvulling, geen generieke plekken. Bij twijfel weglaten.
${categorieBeperkingHb}
${reisPeriodeKlimaatTekst(profiel?.startDatum, profiel?.eindDatum)}
Categoriseer zorgvuldig: een waterval is alleen "Wandeling" als het highlight een wandelroute naar de waterval is; anders "Waterval". Natuur, waterval, uitzicht en wandeling horen nooit onder "Cultuur" tenzij het echt om een culturele bezienswaardigheid gaat.

${ABSOLUTE_HIGHLIGHT_RUBRIC}

STRICT: Alle bezienswaardigheden MOETEN liggen in ${landen}. Geen enkele locatie buiten deze land(en).
BELANGRIJK: NIETS VERZINNEN. Alle locaties moeten echt bestaan met nauwkeurige GPS lat en lng coördinaten.
Eilandhighlights alleen opnemen als ze uitzonderlijk genoeg zijn voor een veerbootovertocht én de ferryverbinding echt bestaat; vermeld dan de echte ferrygegevens. Anders een sterk vasteland-alternatief kiezen. Zet "island" en "ferryNodig" alleen op true als de plek echt een apart eiland is waarvoor een veerboot/waterbus nodig is én er een echte ferryverbinding bekend is; laat anders beide velden false en de ferryvelden leeg. Historische stadscentra die te voet bereikbaar zijn (bijv. Piazza San Marco in Venetië vanaf Piazzale Roma) zijn GEEN eilandhighlight.
Geef per bezienswaardigheid een concrete beschrijving van 1-2 zinnen over waarom een camperreiziger hier moet stoppen.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "bestemming": "${bestemming}",
  "highlights": [
    {
      "id": "hl-1",
      "naam": "Naam van echte bezienswaardigheid",
      "categorie": "Natuur|Waterval|Uitzicht|Wandeling|Cultuur",
      "absoluteHighlight": true,
      "kwaliteitsscore": 92,
      "matchReden": "Past bij: <geselecteerde wens/interesse>",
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

      // Sequentiële batches met een gedeelde deadline: minder gelijktijdige
      // Gemini-calls (belangrijk op de gratis tier) en nooit eindeloos wachten
      // doordat meerdere batches tegelijk tegen time-outs/503 aanlopen.
      const highlightDeadline = Date.now() + 80_000;
      const highlightUitkomsten: { bestemming: string; highlights: any[] }[] = [];
      for (const batch of highlightBatches) {
        const resterend = highlightDeadline - Date.now();
        if (resterend < 4_000) break;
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
            Math.min(30_000, resterend),
            { label: 'highlights', pogingenPerModel: 2, deadlineMs: highlightDeadline }
          );
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          const match = text.match(/\{[\s\S]*\}/);
          if (!match) {
            highlightUitkomsten.push({ bestemming, highlights: [] });
            continue;
          }
          const parsedBatch = parseJSONSafe(match[0]);
          highlightUitkomsten.push({
            bestemming: parsedBatch.bestemming || bestemming,
            highlights: Array.isArray(parsedBatch.highlights) ? parsedBatch.highlights : [],
          });
        } catch {
          highlightUitkomsten.push({ bestemming, highlights: [] });
        }
      }

      const parsed = {
        bestemming: highlightUitkomsten.find((u) => u.bestemming)?.bestemming || bestemming,
        highlights: filterAbsoluteHighlights(highlightUitkomsten.flatMap((u) => u.highlights), toegestaneHighlightCategorieen),
      };
      if (parsed.highlights.length === 0) {
        throw new Error('Geen geldige absolute highlights ontvangen van Gemini.');
      }

      // Valideer: alle highlights moeten in het gekozen land(en) liggen.
      const gekozenLandenHb = (landen || '').split(/[,&]\s*/).map((l: string) => l.trim()).filter(Boolean);
      const gefilterdeHighlightsHb = (parsed.highlights || []).filter((h: any) => {
        const tekst = `${h.naam || ''} ${h.beschrijving || ''} ${h.categorie || ''}`.toLowerCase();
        const nietGekozen = ['duitsland', 'oostenrijk', 'zwitserland', 'frankrijk', 'belgië', 'luxemburg', 'nederland', 'denemarken', 'zweden', 'noorwegen', 'finland', 'ijsland', 'ireland', 'ierland', 'polen', 'tsjechië', 'slakije', 'hongarije', 'romenië', 'bulgarije', 'griekenland', 'turkije', 'kroatië', 'slovenië', 'slowakije', 'estland', 'letland', 'litouwen', 'portugal', 'spanje', 'italië', 'malta', 'cyprus'];
        const bevatNietGekozenLand = nietGekozen.some((land: string) => tekst.includes(land.toLowerCase()) && !gekozenLandenHb.some((gl: string) => tekst.includes(gl.toLowerCase())));
        return !bevatNietGekozenLand;
      });

      const metFotosHb = await verrijkHighlightsMetFotos(gefilterdeHighlightsHb, []);
      return NextResponse.json({
        success: true,
        bestemming: parsed.bestemming || bestemming,
        highlights: pasFallbackFotosToe([], metFotosHb.highlights).highlights,
      });
    }

    if (actie === 'herbereken_route') {
      const { dagPlanningsLijst, geselecteerdeHighlights, bestemming, vertrekLocatie } = body;
      const aantalDagen = dagPlanningsLijst?.length || 7;

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en route-architect van RoadXplorer.
De camperreiziger heeft extra bezienswaardigheden geselecteerd voor de reis van ${vertrekLocatie || 'Utrecht'} naar ${bestemming || 'Noorwegen'}.

${ABSOLUTE_HIGHLIGHT_RUBRIC}
${reisPeriodeKlimaatTekst(profiel?.startDatum, profiel?.eindDatum)}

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
5. In "extraHighlights" per dag staan alleen absolute highlights die op die dag worden bezocht en voldoen aan de ABSOLUTE-HIGHLIGHT-REGEL: ECHTE GPS-coördinaten (lat/lng), plaats, "categorie" exact uit ${HIGHLIGHT_CATEGORIEEN.join('|')}, "absoluteHighlight": true, "kwaliteitsscore" >= ${ABSOLUTE_HIGHLIGHT_MIN_SCORE}, "matchReden" en eiland-/ferryvelden (island, ferryNodig, ferryNaam, ferryMaatschappij, ferryVertrekhaven, ferryAankomsthaven). Geen zwakke opvulling of verzonnen plekken; bij twijfel weglaten. Eilandhighlights alleen met echte ferryverbinding en alleen als ze de overtocht waard zijn; zet "island"/"ferryNodig" alleen op true bij een echt geïsoleerd eiland met bekende ferrygegevens (niet bij te voet bereikbare stadscentra zoals Piazza San Marco in Venetië).
6. Geschikte campings/overige accommodaties (met "verblijfType" en juiste "kenmerk") worden behouden of passend geselecteerd nabij het eindpunt van de dag; de overnachting is de laatste stop van de dag, niet bij het vertrekpunt. Respecteer de gekozen mix van campings en andere accommodatietypes.
7. Behoud per dag de concrete, benoemde wandelroutes als de daglocatie ongewijzigd blijft; streef naar 3-4 wandelroutes per dag. Als de route van een dag verandert, kies dan passende bestaande trails bij de nieuwe locatie en vermeld trailnaam en startpunt. Gebruik geen generieke namen of verzonnen routes.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "routeToelichting": "Inspirerende en deskundige toelichting van ReX over hoe de route is geoptimaliseerd met de nieuwe bezienswaardigheden.",
  "dagPlanningsLijst": [
    {
      "dagNr": "Dag 1",
      "etappeType": "doorreis",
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
          "categorie": "Natuur|Waterval|Uitzicht|Wandeling|Cultuur",
          "absoluteHighlight": true,
          "kwaliteitsscore": 92,
          "matchReden": "Past bij: <geselecteerde wens/interesse>",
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
          "wandeltijd": "2 uur",
          "lat": 60.1234,
          "lng": 6.5678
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
          extraHighlights: Array.isArray((dag as any).extraHighlights)
            ? (dag as any).extraHighlights
                .map(normaliseerHighlightCategorieVeld)
                .filter((h: any) => !bepaalToegestaneHighlightCategorieen(profiel) || bepaalToegestaneHighlightCategorieen(profiel)!.includes(h?.categorie))
            : (dag as any).extraHighlights,
          wandeling: concreteRoutes.length > 0
            ? concreteRoutes
            : zelfdeLocatie && concreteBestaandeWandelingen.length > 0
              ? concreteBestaandeWandelingen
              : null,
        };
      });

      const metFotosHerberekend = await verrijkHighlightsMetFotos(
        Array.isArray(parsed.dagPlanningsLijst) ? parsed.dagPlanningsLijst.flatMap((d: any) => (Array.isArray(d?.extraHighlights) ? d.extraHighlights : [])) : [],
        parsed.dagPlanningsLijst
      );
      parsed.dagPlanningsLijst = metFotosHerberekend.dagen;
      const herzieneDagenZonderAiOvernachting = pasFallbackFotosToe(
        (dagenMetWandelingen as any[]).map(normaliseerDagVerblijf),
        []
      ).dagen.map((dag: any) => {
        const { acsiCamping: _aiCamping, camping: _aiCamping2, overnachting: _aiOvernachting, accommodatie: _aiAccommodatie, ...rest } = dag || {};
        return rest;
      });
      return NextResponse.json({
        success: true,
        routeToelichting: parsed.routeToelichting || 'Route succesvol geoptimaliseerd met nieuwe bezienswaardigheden door ReX.',
        dagPlanningsLijst: herzieneDagenZonderAiOvernachting,
      });
    }


    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    const ruweFout = String(error?.message || '');
    const tijdelijkeOverbelasting = /high demand|overloaded|temporarily|unavailable|503|429|resource exhausted|duurde te lang/i.test(ruweFout);
    return NextResponse.json(
      {
        success: false,
        fout: tijdelijkeOverbelasting
          ? 'Het AI-model is tijdelijk overbelast. Je voortgang is bewaard — probeer het over een paar minuten opnieuw.'
          : 'Er ging iets mis bij het genereren. Probeer het opnieuw.',
      },
      { status: tijdelijkeOverbelasting ? 503 : 500 }
    );
  }
}
