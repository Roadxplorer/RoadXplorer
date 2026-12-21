import { NextResponse } from 'next/server';
import { getConcreteWandelingen } from '../../reisplanner/wandelingen';
import { parseReisvoorzieningen } from '../../reisplanner/reisvoorzieningen';
import { isVlagOfKaartBeeld, LANDMARK_BY_DESTINATION } from '../../reisplanner/components/destination-images';
import { controleerLandenCombinatie } from '@/lib/landgrenzen';
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 300;

// Rate limiting: in-memory store (voor productie: Redis/Upstash)
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minuut
const RATE_LIMIT_MAX = 30; // max 30 requests per minuut per gebruiker
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

function checkRateLimit(userId: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const record = rateLimitStore.get(userId);
  if (!record || now - record.windowStart > RATE_LIMIT_WINDOW) {
    rateLimitStore.set(userId, { count: 1, windowStart: now });
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1, resetAt: now + RATE_LIMIT_WINDOW };
  }
  if (record.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0, resetAt: record.windowStart + RATE_LIMIT_WINDOW };
  }
  record.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX - record.count, resetAt: record.windowStart + RATE_LIMIT_WINDOW };
}

// Haversine formula voor afstand tussen twee coordinaten (in km)
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function createSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function getUserFromRequest(request: Request): Promise<{ userId: string | null }> {
  const supabase = createSupabaseServer();
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { userId: null };
  }
  const token = authHeader.slice(7);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return { userId: null };
  return { userId: user.id };
}

async function vraagGeminiMetFallback(apiKey: string, payload: any) {
  // Meest actuele en betrouwbare Gemini modellen met automatische fallback
  const modellen = [
    'gemini-2.5-flash',
    'gemini-1.5-flash',
    'gemini-2.0-flash',
    'gemini-3.5-flash-lite',
  ];

  let laatsteFout = 'Onbekende fout bij Gemini API';

  for (const model of modellen) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        return data;
      }

      laatsteFout = data.error?.message || `HTTP ${res.status}`;
      console.warn(`Model ${model} niet beschikbaar (${res.status}), probeer volgend model...`);
    } catch (err: any) {
      laatsteFout = err.message;
    }
  }

  throw new Error(laatsteFout);
}

function parseJSONSafe(text: string) {
  try {
    return JSON.parse(text);
  } catch (err1) {
    try {
      const cleaned = text
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ');
      return JSON.parse(cleaned);
    } catch (err2) {
      throw new Error(`Kon JSON niet parsen: ${err1 instanceof Error ? err1.message : 'Onbekende fout'}`);
    }
  }
}

// Prefer authentic Wikipedia images and retain the AI-provided image as fallback.
// Results are cached by name and fetched with limited concurrency.

const FOTO_CACHE = new Map<string, string | null>();

interface WikipediaSummary {
  type?: string;
  originalimage?: { source?: string };
  thumbnail?: { source?: string };
}

interface WikipediaSearchResponse {
  query?: {
    pages?: Record<string, { original?: { source?: string }; thumbnail?: { source?: string } }>;
  };
}

function optimaliseerUnsplashFoto(foto: unknown): string | undefined {
  if (typeof foto !== 'string' || !foto.trim()) return undefined;
  if (/picsum\.photos|photo-1506744038136-46273834b3fb/i.test(foto)) return undefined;
  const vraagteken = foto.indexOf('?');
  const basis = vraagteken < 0 ? foto : foto.slice(0, vraagteken);
  if (!/^https:\/\/images\.unsplash\.com\//i.test(basis)) return foto;

  const parameters = new URLSearchParams(vraagteken < 0 ? '' : foto.slice(vraagteken + 1));
  parameters.set('auto', 'format');
  parameters.set('fit', 'crop');
  parameters.set('w', '1600');
  parameters.set('q', '85');
  return `${basis}?${parameters.toString()}`;
}

const WIKI_HEADERS = {
  // Wikimedia vereist een beschrijvende User-Agent.
  'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
  Accept: 'application/json',
};

// Vraag een grotere, scherpe versie op van een Wikimedia-thumbnail.
function vergrootWikiThumb(url: string, breedte = 1600): string {
  if (!/\/thumb\//.test(url)) return url;
  return url.replace(/\/(\d{2,4})px-/, `/${breedte}px-`);
}

async function wikiFetch(url: string): Promise<unknown | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(url, { signal: controller.signal, headers: WIKI_HEADERS });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Zoekt een echte, scherpe foto: eerst via de Wikipedia-samenvatting (nl/en),
// daarna via de Wikipedia-zoek-API voor minder bekende plekken/highlights.
async function wikipediaFoto(naam: string): Promise<string | null> {
  const key = (naam || '').trim().toLowerCase();
  if (!key) return null;
  if (FOTO_CACHE.has(key)) return FOTO_CACHE.get(key)!;

  const cleaned = key.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  // Eerst de exacte plek zelf, daarna (bij een landnaam) een landmark in dat
  // land — zelfde volgorde en vlagfilter als in destination-images.ts.
  const landmark = Object.entries(LANDMARK_BY_DESTINATION).find(([land]) => land.toLowerCase() === key)?.[1];
  const candidates = Array.from(new Set([cleaned, key, landmark].filter((v): v is string => Boolean(v && v.length > 1))));

  let gevonden: string | null = null;

  for (const kandidaat of candidates) {
    for (const wiki of ['nl', 'en']) {
      const data = (await wikiFetch(
        `https://${wiki}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(kandidaat)}`
      )) as WikipediaSummary | null;
      if (!data || data.type === 'disambiguation') continue;
      const thumb = data.thumbnail?.source;
      const original = data.originalimage?.source;
      const src = thumb && !isVlagOfKaartBeeld(thumb) ? vergrootWikiThumb(thumb) : (original && !isVlagOfKaartBeeld(original) ? original : null);
      if (src) { gevonden = src; break; }
    }
    if (gevonden) break;
  }

  if (!gevonden) {
    for (const kandidaat of candidates) {
      for (const wiki of ['nl', 'en']) {
        const params = new URLSearchParams({
          action: 'query',
          format: 'json',
          origin: '*',
          generator: 'search',
          gsrsearch: kandidaat,
          gsrlimit: '1',
          gsrnamespace: '0',
          prop: 'pageimages',
          piprop: 'original|thumbnail',
          pithumbsize: '1600',
        });
        const data = (await wikiFetch(
          `https://${wiki}.wikipedia.org/w/api.php?${params.toString()}`
        )) as WikipediaSearchResponse | null;
        const pages = data?.query?.pages;
        if (!pages) continue;
        const eerste = Object.values(pages)[0];
        const thumb = eerste?.thumbnail?.source;
        const original = eerste?.original?.source;
        const src = thumb && !isVlagOfKaartBeeld(thumb) ? vergrootWikiThumb(thumb) : (original && !isVlagOfKaartBeeld(original) ? original : null);
        if (src) { gevonden = src; break; }
      }
      if (gevonden) break;
    }
  }

  FOTO_CACHE.set(key, gevonden);
  return gevonden;
}

// Beperkte-concurrency map ( voorkomt rate-limits bij vele Wikipedia-calls ).
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: workerCount }).map(async () => {
    while (cursor < items.length) {
      const current = cursor++;
      results[current] = await fn(items[current]);
    }
  });
  await Promise.all(workers);
  return results;
}

// Server-side geocoding van campings via OpenStreetMap (Nominatim), max ~1/sec.
const GEO_CACHE = new Map<string, { lat: number; lng: number } | null>();
let laatsteGeoTs = 0;

async function geocodeServer(query: string): Promise<{ lat: number; lng: number } | null> {
  const q = (query || '').trim();
  if (q.length < 3) return null;
  const key = q.toLowerCase();
  if (GEO_CACHE.has(key)) return GEO_CACHE.get(key)!;

  const wait = Math.max(0, 1100 - (Date.now() - laatsteGeoTs));
  if (wait) await new Promise((r) => setTimeout(r, wait));
  laatsteGeoTs = Date.now();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
          Accept: 'application/json',
        },
      }
    );
    clearTimeout(timer);
    if (!res.ok) { GEO_CACHE.set(key, null); return null; }
    const data = await res.json();
    const hit = Array.isArray(data) ? data[0] : null;
    const lat = hit ? Number(hit.lat) : NaN;
    const lng = hit ? Number(hit.lon) : NaN;
    const out = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    GEO_CACHE.set(key, out);
    return out;
  } catch {
    GEO_CACHE.set(key, null);
    return null;
  }
}

// Zorg dat elke geplande camping ECHTE coördinaten heeft: gebruik de AI-coördinaten
// als die er zijn, anders zoeken we de locatie op via OpenStreetMap (verifieerbaar).
async function verrijkCampingCoordinaten(dagLijst: any[]): Promise<any[]> {
  if (!Array.isArray(dagLijst)) return dagLijst;
  return mapLimit(dagLijst, 1, async (dag) => {
    const camping = dag?.acsiCamping || dag?.camping;
    if (!camping || typeof camping !== 'object') return dag;
    const lat = Number(camping.lat);
    const lng = Number(camping.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return dag;
    const naam = camping.naam || camping.name;
    if (typeof naam !== 'string' || naam.trim().length < 3) return dag;
    const query = [naam, camping.plaats, dag?.eindpunt]
      .filter((x) => typeof x === 'string' && x.trim())
      .join(', ');
    const coords = await geocodeServer(query);
    if (!coords) return dag;
    return { ...dag, acsiCamping: { ...camping, lat: coords.lat, lng: coords.lng } };
  });
}

// Enrich highlights with real photos without introducing random placeholders.
async function verrijkHighlightsMetFoto(highlights: any[]): Promise<any[]> {
  if (!Array.isArray(highlights)) return highlights;
  return mapLimit(highlights, 10, async (h) => {
    const naam = h?.naam || h?.titel || '';
    const wiki = await wikipediaFoto(naam);
    return { ...h, foto: wiki || optimaliseerUnsplashFoto(h?.foto) };
  });
}

// Enrich daily stops with real photos that match the day's location and highlights.
async function verrijkDagenMetFoto(dagLijst: any[]): Promise<any[]> {
  if (!Array.isArray(dagLijst)) return dagLijst;

  return mapLimit(dagLijst, 8, async (dag) => {
    const extra = Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [];

    // Geef elke highlight een echte, bijbehorende foto (Wikipedia, anders AI-foto).
    const verrijkteExtra = await mapLimit(extra, 6, async (eh: any) => {
      const naam = eh?.naam || eh?.titel || eh?.title || '';
      const wiki = naam ? await wikipediaFoto(naam) : null;
      return { ...eh, foto: wiki || optimaliseerUnsplashFoto(eh?.foto) };
    });

    // Kies een foto die de dag representeert: eerst een highlight die op deze
    // dag gepland staat, daarna pas de etappe-locaties.
    const highlightFoto = verrijkteExtra.find(
      (e: any) => typeof e?.foto === 'string' && /^https?:/.test(e.foto) && !/picsum|1506744038136/i.test(e.foto)
    )?.foto as string | undefined;

    let dagFoto: string | null = highlightFoto || null;

    if (!dagFoto) {
      const kandidaten = [dag?.eindpunt, dag?.startpunt]
        .filter((n) => typeof n === 'string' && n.trim().length > 1)
        .map((n: string) => n.split(/[(,/·–-]|→/)[0].trim())
        .filter((n: string) => n.length > 1);
      for (const naam of kandidaten) {
        dagFoto = await wikipediaFoto(naam);
        if (dagFoto) break;
      }
    }

    if (!dagFoto) {
      dagFoto = optimaliseerUnsplashFoto(dag?.foto) || null;
    }

    return {
      ...dag,
      foto: dagFoto || dag?.foto,
      extraHighlights: verrijkteExtra,
    };
  });
}

export async function POST(request: Request) {
  // Rate limiting (authenticatie optioneel; anonieme gebruikers krijgen aparte buckets
  // op basis van hun IP-adres in plaats van gedeelde 'anon' bucket).
  const authResult = await getUserFromRequest(request);
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    '';
  const rateLimitKey = authResult.userId ?? clientIp ?? 'anon';
  const rateLimit = checkRateLimit(rateLimitKey);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, fout: 'Te veel verzoeken. Probeer later opnieuw.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rateLimit.resetAt - Date.now()) / 1000)) } }
    );
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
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
      const prompt = `Je bent ReX, routeplanner voor camperreizen. Stel praktische, bestaande reisvoorzieningen voor bij deze route.

ROUTE:
${JSON.stringify({ vertrekLocatie, bestemming, dagPlanningsLijst })}

GENEREER DEZE TYPES:
- "tankstation": voor ELKE rijdag minimaal 2 en bij lange etappes (> 300 km) 3 BESTAANDE tankstations op of vlak bij de route. Gebruik herkenbare ketens (bijv. Shell, BP, TotalEnergies, Esso, AVIA, Q8, JET, Aral, Agip, Eni) met de echte plaatsnaam.
- "supermarkt": voor ELKE overnachting/dag-eindpunt minimaal 1 BESTAANDE supermarkt, bereikbaar met de camper. Gebruik herkenbare ketens (bijv. Albert Heijn, Jumbo, Lidl, Aldi, PLUS, Spar, REWE, Edeka, Coop, Migros, Intermarché, Carrefour, Conad) met de echte plaatsnaam.
- "camping": meerdere ECHTE campings per regio/etappe langs de route (méér dan alleen de geplande overnachting), zodat de reiziger kan kiezen. Gebruik de bestaande naam en plaats.
- "camperplaats": MEERDERE (2-3) ECHTE gratis of goedkope camperplaatsen/aires/Stellplätze per overnachting/regio langs de route (bijv. gemeentelijke camperplaatsen, ACSI-aires, France Passion). Zet "gratis": true als overnachten gratis is.
- "ferry": alleen ECHTE veerverbindingen die de route daadwerkelijk nodig heeft, met naam van de verbinding en vertrek-/aankomsthaven.

STRIKTE REGELS (belangrijk):
- Verzin NIETS. Gebruik uitsluitend bestaande, verifieerbare campings, camperplaatsen, bedrijven en plaatsen.
- Geef bij elke voorziening een bestaande naam, de echte plaatsnaam, reële GPS-coördinaten (lat/lng), aanbevolenDag en een korte, feitelijke uitleg.
- Weet je een locatie niet zeker? Laat die specifieke stop dan weg in plaats van te gokken — maar zorg wél voor ruime dekking: meerdere tankstations per rijdag, per overnachting minimaal 1 supermarkt, meerdere gratis/goedkope camperplaatsen en meerdere campings per regio.
- Streef naar 30-50 voorzieningen in totaal, verdeeld over de hele route. De route ligt in ${landen}.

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

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          maxOutputTokens: 8192,
        },
      });

      const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const jsonMatch = textResult.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Geen geldig JSON-formaat ontvangen voor reisvoorzieningen.');
      }

      const parsed = parseJSONSafe(jsonMatch[0]);
      return NextResponse.json({
        success: true,
        reisvoorzieningen: parseReisvoorzieningen(parsed.reisvoorzieningen),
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
        campingStrategie: ['alles', 'mix', 'afwisselend'].includes(String(p.campingStrategie)) ? p.campingStrategie : undefined,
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

      const aantalDagen = Number(sanitizedProfiel?.totaalNachten) || 7;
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
        : `${voertuigTypeLabel}${camperTypeTekst}${caravanTypeTekst}${autoModelTekst} (Lengte: ${voertuigLengte}m, Hoogte: ${voertuigHoogte}m${gewichtTekst}${trekgewichtTekst}${milieuklasseTekst}, ${totaalReizigers} pers.)`;

      const camperErvaring = sanitizedProfiel?.camperErvaring || 'Ervaren';
      const reisritme = sanitizedProfiel?.reisritme || 'Evenwichtig tempo (afwisselend reizen en rustdagen)';
      const campingStrategie = (['alles', 'mix', 'afwisselend'].includes(String(sanitizedProfiel?.campingStrategie))
        ? sanitizedProfiel.campingStrategie
        : null) as 'alles' | 'mix' | 'afwisselend' | null;
      const andereTypes = (Array.isArray(sanitizedProfiel?.andereAccommodaties) ? sanitizedProfiel.andereAccommodaties : [])
        .filter((t: string) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis') as string[];
      const andereTypeLabels: Record<string, string> = { hotel: 'hotels', bnb: 'B&B', vakantiehuis: 'vakantiehuizen' };
      const andereTypeKenmerken: Record<string, string> = { hotel: 'Hotel', bnb: 'B&B', vakantiehuis: 'Vakantiehuis' };
      const andereTypeTekst = andereTypes.map((t) => andereTypeLabels[t]).join(' / ') || 'hotels';
      const metCampings = campingStrategie ? true : sanitizedProfiel?.campingOvernachtingen !== false;
      const metHotels = campingStrategie ? campingStrategie !== 'alles' : sanitizedProfiel?.hotelOvernachtingen === true;
      const hotelComfort = sanitizedProfiel?.hotelComfortNiveau || 'Comfort';
      const maxOvernachtingsDag = Math.max(1, aantalDagen - 1);
      const campingDagen = Array.isArray(sanitizedProfiel?.campingSpecifiekeDagen)
        ? sanitizedProfiel.campingSpecifiekeDagen.filter((d: number) => d >= 1 && d <= maxOvernachtingsDag)
        : [];
      const overigeOvernachtingsDagen = Array.from({ length: maxOvernachtingsDag }, (_, index) => index + 1)
        .filter((dag) => !campingDagen.includes(dag));
      const campingVoorkeur = metCampings
        ? (sanitizedProfiel?.campingVoorkeur || 'Kwaliteitscampings met goede faciliteiten')
        : 'Geen campings meegenomen in de planning';
      const campingVoorzieningenInstructie = campingStrategie === 'mix'
        ? ', meerdere ECHTE campings per regio (vooral voor campingdagen) en MEERDERE (2-3) echte gratis/goedkope camperplaatsen/aires/Stellplätze per overnachting/regio'
        : campingStrategie === 'afwisselend'
          ? `, meerdere ECHTE campings per regio voor de campingdagen (dag ${campingDagen.join(', ')}) en ECHTE gratis/goedkope camperplaatsen/aires/Stellplätze langs de route`
          : metCampings
            ? ', meerdere ECHTE campings per regio (méér dan alleen de geplande overnachting), MEERDERE (2-3) echte gratis/goedkope camperplaatsen/aires/Stellplätze per overnachting/regio'
            : ', GEEN campings of camperplaatsen (de reiziger wil geen campingovernachtingen)';
      const overnachtingStatus = campingStrategie === 'alles'
        ? 'alle nachten op campings (behalve de terugreisdag)'
        : campingStrategie === 'mix'
          ? `evenwichtige mix van campings en ${andereTypeTekst} (comfort & budget andere accommodaties: ${hotelComfort}); ReX bepaalt de verdeling`
          : campingStrategie === 'afwisselend'
            ? `afwisselend: campings op dag ${campingDagen.join(', ')} en ${andereTypeTekst} op de overige nachten (comfort & budget: ${hotelComfort})`
            : metCampings && metHotels
              ? `zowel campings als hotels (hotelcomfort & budget: ${hotelComfort})`
              : metHotels
                ? `hotels (hotelcomfort & budget: ${hotelComfort}); geen campings`
                : metCampings
                  ? 'campings'
                  : 'geen campings en geen hotels';
      const andereKenmerkVoorbeeld = andereTypes.length > 0
        ? `${andereTypeKenmerken[andereTypes[0]]} • ${hotelComfort} • bestaande voorzieningen`
        : `Hotel • ${hotelComfort} • bestaande voorzieningen`;
      const overnachtingEis = campingStrategie === 'mix'
        ? `MIX CAMPINGS & ANDERE ACCOMMODATIES: de reiziger wil een evenwichtige mix van campings en ${andereTypeTekst} (comfort & budget andere accommodaties: ${hotelComfort}). Kies per dag/etappe een passende overnachting: een camping bij natuur/rust, of een ${andereTypeTekst} bij steden/comfortdagen; streef naar een redelijke verdeling over de reis. Elke dag (behalve de laatste terugreisdag) krijgt één overnachting in "acsiCamping": bij een camping een bestaande campingnaam, bij een andere accommodatie een bestaande naam met in "kenmerk" o.a. "${andereKenmerkVoorbeeld}". Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
        : campingStrategie === 'afwisselend'
          ? `AFWISSELEN CAMPING & ANDERE ACCOMMODATIES: de reiziger wil op dag ${campingDagen.join(', ')} overnachten op een camping en op de overige overnachtingsdagen (dag ${overigeOvernachtingsDagen.join(', ')}) in ${andereTypeTekst} (comfort & budget: ${hotelComfort}). Volg deze dagverdeling strikt (de laatste dag is terugreis zonder overnachting). Zet elke overnachting in "acsiCamping": op campingdagen een bestaande campingnaam, op de andere dagen een bestaande ${andereTypeTekst}-naam met in "kenmerk" o.a. "${andereKenmerkVoorbeeld}". Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
          : campingStrategie === 'alles'
            ? `CAMPINGS & STOPPLAATSEN: de reiziger wil alle nachten op een camping doorbrengen. Elke bestemming/etappe-eindpunt moet een concrete camping/overnachting EN/OF concrete highlight(s) met coördinaten hebben, zodat er op de kaart altijd een zichtbare camping of bezienswaardigheid bij de stop hoort. Echte campings ${isFlyDrive ? 'en camperparken ter plekke' : '(liefst ACSI of bekende campings)'} met bestaande namen. ELKE dag krijgt een camping, BEHALVE de laatste dag (dan rijd je naar huis). Geef per camping de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een campingnaam of coördinaat. Noem geen hotels, B&B's of vakantiehuizen als overnachting.`
            : metCampings && metHotels
              ? `CAMPINGS & HOTELS: de reiziger wil zowel campings als hotels meenemen in de planning (hotelcomfort: ${hotelComfort}). Kies per dag/etappe een passende overnachting: een camping waar dat past bij de sfeer/regio, of een hotel voor stedelijke/comfortdagen. Elke dag (behalve de laatste dag) krijgt één overnachting in "acsiCamping": bij een camping een bestaande campingnaam, bij een hotel een bestaand hotel met in "kenmerk" o.a. "Hotel • ${hotelComfort}". Geef altijd de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een naam of coördinaat.`
              : metHotels
                ? `HOTELS & OVERNACHTINGEN: de reiziger wil geen campings, maar hotels meenemen in de planning (hotelcomfort: ${hotelComfort}). Elke bestemming/etappe-eindpunt (behalve de laatste dag) krijgt een concreet, bestaand hotel met ECHTE naam, plaats en ECHTE GPS-coördinaten (lat/lng) in het "acsiCamping"-overnachtingsobject, met in "kenmerk" o.a. "Hotel • ${hotelComfort}". Verzin NOOIT een hotelnaam of coördinaat en noem geen campings.`
                : metCampings
                  ? `CAMPINGS & STOPPLAATSEN: elke bestemming/etappe-eindpunt moet een concrete camping/overnachting EN/OF concrete highlight(s) met coördinaten hebben, zodat er op de kaart altijd een zichtbare camping of bezienswaardigheid bij de stop hoort. Echte campings ${isFlyDrive ? 'en camperparken ter plekke' : '(liefst ACSI of bekende campings)'} met bestaande namen. ELKE dag krijgt een camping, BEHALVE de laatste dag (dan rijd je naar huis). Geef per camping de ECHTE plaats/regio en ECHTE GPS-coördinaten (lat/lng). Verzin NOOIT een campingnaam of coördinaat.`
                  : `GEEN CAMPINGS OF HOTELS: de reiziger wil geen campings en geen hotels in de planning. Laat 'acsiCamping' en overnachting-velden weg (of null) en noem geen campings of hotels in 'reisvoorzieningen'. Elke dag moet wel concrete highlight(s)/activiteiten met coördinaten hebben, zodat de kaart zichtbare stops toont. Verzin niets.`;
      const tolwegenVoorkeur = sanitizedProfiel?.tolwegenVoorkeur || 'Snelste en meest comfortabele route';
      const interesses = Array.isArray(sanitizedProfiel?.specifiekeInteresses) && sanitizedProfiel.specifiekeInteresses.length > 0
        ? sanitizedProfiel.specifiekeInteresses.join(', ')
        : 'Panoramische natuur, lokale cultuur & ontspannen kamperen';
      // specifiekeWensen bewust NIET meegenomen - privacy

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een ultra-realistische, zeer gedetailleerde en complete dag-tot-dag camper reisplanning van exact ${aantalDagen} dagen ${introRegio} voor de reiziger.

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
1. Exact ${aantalDagen} opeenvolgende dagen in "dagPlanningsLijst". Dag 1 start in ${isFlyDrive ? aankomst : vertrek}. Eindpunt is ${isFlyDrive ? vertrek : landen}.
2. Reële afstanden in kilometers en reële camper-reistijden in uren (campers rijden gemiddeld 75-90 km/u op hoofdwegen).
3. ${overnachtingEis}
4. Echte, herkenbare wandelroutes met de officiële trailnaam, een concreet trailhead/startpunt (parkeerplaats of nabijgelegen dorp), reële afstand (km), wandeltijd en intensiteit. Gebruik geen generieke namen zoals "Natuurwandeling" of "Alternatieve wandeling" en verzin geen routes.
5. PER DAG: voeg in "extraHighlights" minimaal 2 tot 4 concrete, ECHTE bezienswaardigheden/stops/viewpoints toe die bij die dag/etappe horen (naam + korte beschrijving + categorie). Voeg per highlight een realistische "bezoektijd" (bijv. "30 min", "1 uur", "1.5 uur") toe die aangeeft hoeveel tijd een camperreiziger daar realistisch spendeert.
6. PER DAG: voeg 3 tot 4 "wandeling" objecten toe (dus meerdere opties per dag). Elke route heeft een bestaande, specifieke naam, startpunt, korte routeomschrijving, afstand in km, duur in uren/minuten, intensiteit en wandeltijd. Kies routes die daadwerkelijk bij de plaats/regio van die dag liggen. Als je geen concrete route kunt noemen, laat die wandeling weg in plaats van een naam of afstand te verzinnen. Varieer tussen eenvoudige en uitdagende routes. **BELANGRIJK: genereer over de HELE reis MINIMAAL 20 concrete wandelroutes in totaal (verdeel ze over de dagen; 3-4 per dag waar mogelijk). Het totale aantal wandelingen in de response mag nooit onder de 20 komen.**
7. In "interessanteBezienswaardighedenKaart": genereer minimaal 20 (liefst 20-30) ECHTE highlights/sights langs de hele route met ECHTE GPS lat en lng coördinaten, verspreid over alle dagen/regio's. Vul "aanbevolenDag" in (dagnummer). STRICT: alle highlights MOETEN liggen in het land(en) dat de reiziger heeft gekozen (${landen}). Geen enkele highlight buiten de gekozen bestemming/landen. Verifieer dat elke GPS-coördinaat binnen de grenzen van de gekozen land(en) valt.
8. Maak beschrijvingen concreet en nuttig (waarom bijzonder, wat te doen/zien), niet vaag.
9. Ochtendactiviteit en middagactiviteit moeten gebaseerd zijn op WAARHEID en bestaande locaties/plaatsen. Verzin geen fictieve activiteiten, routes of bestemmingen. Elke activiteit moet een reële, bestaande locatie zijn die in het gekozen land/regio ligt.
10. MATCH SCORE BEREKENING (per voertuig in "intelligenteVoertuigen"): Baseer de matchPct (0-100) op de reisinput:
      - Aantal personen: voertuig moet comfortabel passen bij ${totaalReizigers} personen (te klein = lagere score).
      - Stedentrip vs natuur: grote campers (>7m) krijgen lagere score bij stad/cultuur routes; compacte voertuigen hoger.
      - Natuur & off-grid: voertuigen met zonnepaneel/offgrid krijgen hogere score bij natuur & avontuur sfeer.
      - Comfortniveau: premium voertuigen hoger bij comfortbudget, eenvoudigere bij laag budget.
      - Voertuig moet realistisch rijbaar zijn op de geplande route (bergpassen, smalle wegen, campings).
11. Genereer in "reisvoorzieningen" ruim voldoende praktische, BESTAANDE stops: per rijdag 2-3 tankstations (bij lange etappes > 300 km 3), per overnachting 1-2 supermarkten${campingVoorzieningenInstructie} (zet "gratis": true als gratis) en ferryverbindingen alleen als de route écht een overtocht gebruikt. Gebruik herkenbare namen en echte plaatsnamen met reële coördinaten, aanbevolenDag en korte, feitelijke uitleg. Verzin niets; laat onzekere stops weg.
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
      "beschrijving": "Rijke beschrijving van de etappe, landschappen en wat je onderweg tegenkomt.",
      "ochtendActiviteit": "Concreet ochtendprogramma: vertreklocatie, vertrektijd, route naar eerst bestemming, geplande stops onderweg met reden, geplande aankomsttijd op eerste locatie.",
      "middagActiviteit": "Concreet middagprogramma: activiteiten op de locatie, geplande tussenstops, geplande aankomsttijd op camping/bestemming, eventuele tussenstops onderweg terug.",
      "extraHighlights": [
        { "naam": "Echte bezienswaardigheid/stop", "categorie": "Natuur|Uitzicht|Cultuur|Wandeling|Waterval|Dorp", "beschrijving": "Waarom deze stop de moeite waard is.", "bezoektijd": "1 uur" }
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
      "bezoektijd": "1 uur"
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

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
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
      if (telWandelingen(dagenMetWandelingen as any[]) < 10) {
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

      const dagenMetCoordinaten = await verrijkCampingCoordinaten(dagenMetWandelingen);
      const [dagen, highlights] = await Promise.all([
        verrijkDagenMetFoto(dagenMetCoordinaten),
        verrijkHighlightsMetFoto(gefilterdeHighlights),
      ]);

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
        interessanteBezienswaardighedenKaart: highlights,
        reisvoorzieningen: parseReisvoorzieningen(parsed.reisvoorzieningen),
      });
    }

    if (actie === 'haal_bezienswaardigheden') {
      const bestemming = body.bestemming || profiel?.bestemming || 'Noorwegen';
      const landen = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
        ? profiel.multiCountryLijst.join(', ')
        : bestemming;
      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert en gecertificeerd route-architect van RoadXplorer.
Genereer een complete, gevarieerde en inspirerende lijst van 25 tot 35 ECHTE, bekende én verborgen bezienswaardigheden, stops en natuurwonderen in ${landen}.
Denk aan: spectaculaire watervallen, bergpassen, panoramische uitzichtpunten, fjorden, nationale parken, gletsjers, wandelroutes, historische dorpen/steden en unieke camperstops.

STRICT: Alle bezienswaardigheden MOETEN liggen in ${landen}. Geen enkele locatie buiten deze land(en).

BELANGRIJK: NIETS VERZINNEN. Alle locaties moeten echt bestaan met nauwkeurige GPS lat en lng coördinaten.
Geef per bezienswaardigheid een concrete beschrijving van 1-2 zinnen over waarom een camperreiziger hier moet stoppen.

Antwoord UITSLUITEND met pure JSON (geen \`\`\`json markdown):
{
  "bestemming": "${bestemming}",
  "totaalGevonden": 30,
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
      "geschatteTijdUur": 1.5,
      "kindvriendelijk": true
    }
  ]
}`;

      const data = await vraagGeminiMetFallback(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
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
        highlights: await verrijkHighlightsMetFoto(gefilterdeHighlightsHb),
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
5. In "extraHighlights" per dag staan de concrete bezienswaardigheden die op die dag worden bezocht.
6. Geschikte ACSI of campercampings worden behouden of passend geselecteerd nabij het eindpunt van de dag.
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
        "kenmerk": "ACSI Geverifieerd • kenmerken"
      },
      "extraHighlights": [
        {
          "naam": "Naam bezienswaardigheid",
          "categorie": "Natuur|Waterval|Uitzichtpunt|Wandeling|Cultuur & Historie",
          "beschrijving": "Korte toelichting"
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
        dagPlanningsLijst: await verrijkDagenMetFoto(await verrijkCampingCoordinaten(dagenMetWandelingen)),
      });
    }

    if (actie === 'bereken_matchscores') {
      const { voertuigen, profiel: matchProfiel } = body;
      
      if (!Array.isArray(voertuigen) || voertuigen.length === 0) {
        return NextResponse.json({ success: false, fout: 'Geen voertuigen opgegeven' }, { status: 400 });
      }

      const totaalReizigers = (Number(matchProfiel?.aantalPersonen) || 2) + (Number(matchProfiel?.aantalKinderen) || 0);
      const sfeer = Array.isArray(matchProfiel?.sfeer) ? matchProfiel.sfeer.join(', ') : 'Natuur & Vrijheid';
      const isSteden = sfeer.toLowerCase().includes('stad') || sfeer.toLowerCase().includes('cultuur');
      const isNatuur = sfeer.toLowerCase().includes('natuur') || sfeer.toLowerCase().includes('off-grid') || sfeer.toLowerCase().includes('hike') || sfeer.toLowerCase().includes('avontuur');
      const isMultiCountry = Array.isArray(matchProfiel?.multiCountryLijst) && matchProfiel.multiCountryLijst.length > 1;
      const bestemming = (matchProfiel?.bestemming || '').toLowerCase();
      const routeStijl = matchProfiel?.gekozenRouteOptie || 'De Natuur & Scenic Route';
      const huurTitel = matchProfiel?.gekozenHuurVoertuig?.title || '';
      const isHuurCamperOfCaravan = matchProfiel?.voertuigType === 'huur_camper' || matchProfiel?.voertuigType === 'huur_caravan';
      const verwachtLuxeNiveau = isHuurCamperOfCaravan ? matchProfiel?.verwachtLuxeNiveau || '' : '';
      const voertuigEigenVoorkeuren = isHuurCamperOfCaravan
        ? String(matchProfiel?.voertuigEigenVoorkeuren || '').trim()
        : '';
      const voertuigLengte = matchProfiel?.gekozenHuurVoertuig?.lengte || matchProfiel?.lengteMeter || 6.0;
      const voertuigHoogte = matchProfiel?.hoogteMeter || 2.8;
      const isCaravan = matchProfiel?.voertuigType?.includes('caravan');
      const maxAfstandVerhuurder = matchProfiel?.maxAfstandVerhuurder || 100;
      const vertrekLat = matchProfiel?.vertrekLat || matchProfiel?.vertrekLocatieLat;
      const vertrekLng = matchProfiel?.vertrekLng || matchProfiel?.vertrekLocatieLng;
      const vertrekLocatie = matchProfiel?.vertrekLocatie || '';

      const voertuigenMetVoldoendeCapaciteit = voertuigen.filter((v) =>
        Number(v.personen) >= totaalReizigers &&
        Number(v.slaapplaatsen) >= totaalReizigers
      );

      // Filter voertuigen by max distance if set (and coordinates available)
      let gefilterdeVoertuigen = voertuigenMetVoldoendeCapaciteit;
      if (maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng) {
        gefilterdeVoertuigen = voertuigenMetVoldoendeCapaciteit.filter((v) => {
          if (!v.lat || !v.lng) return false; // Exclude if no coords when distance filtering is active
          const distance = calculateDistance(vertrekLat, vertrekLng, v.lat, v.lng);
          return distance <= maxAfstandVerhuurder;
        });
      }

      if (gefilterdeVoertuigen.length === 0) {
        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: [],
          gefilterdOpAfstand: maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng ? {
            origineelAantal: voertuigen.length,
            gefilterdAantal: 0,
            maxAfstandKm: maxAfstandVerhuurder,
          } : null,
        });
      }

      const prijsVoordeelPerVoertuig = new Map<string, { punten: number; reden: string }>();
      for (const voertuig of gefilterdeVoertuigen) {
        const prijs = Number(voertuig.prijs);
        const vergelijkbarePrijzen = gefilterdeVoertuigen
          .filter((anderVoertuig) =>
            String(anderVoertuig.id) !== String(voertuig.id) &&
            anderVoertuig.type === voertuig.type &&
            Math.abs(Number(anderVoertuig.personen) - Number(voertuig.personen)) <= 1 &&
            Math.abs(Number(anderVoertuig.slaapplaatsen) - Number(voertuig.slaapplaatsen)) <= 1 &&
            Math.abs((Number(anderVoertuig.lengte) || 6) - (Number(voertuig.lengte) || 6)) <= 0.5
          )
          .map((anderVoertuig) => Number(anderVoertuig.prijs))
          .filter((anderPrijs) => Number.isFinite(anderPrijs) && anderPrijs > 0)
          .sort((a, b) => a - b);

        if (!Number.isFinite(prijs) || prijs <= 0 || vergelijkbarePrijzen.length === 0) {
          prijsVoordeelPerVoertuig.set(String(voertuig.id), { punten: 0, reden: '' });
          continue;
        }

        const midden = Math.floor(vergelijkbarePrijzen.length / 2);
        const mediaan = vergelijkbarePrijzen.length % 2 === 0
          ? (vergelijkbarePrijzen[midden - 1] + vergelijkbarePrijzen[midden]) / 2
          : vergelijkbarePrijzen[midden];
        const prijsVoordeel = prijs < mediaan
          ? Math.max(1, Math.min(8, Math.round(((mediaan - prijs) / mediaan) * 40)))
          : 0;

        prijsVoordeelPerVoertuig.set(String(voertuig.id), {
          punten: prijsVoordeel,
          reden: prijsVoordeel > 0
            ? `Prijsvoordeel: €${prijs}/dag is lager dan de mediaan van vergelijkbare voertuigen: €${Math.round(mediaan)}/dag.`
            : '',
        });
      }

      const voertuigData = gefilterdeVoertuigen.map((v: any) => ({
        id: v.id,
        title: v.title,
        type: v.type,
        model: v.model || 'Onbekend',
        zitplaatsen: Number(v.personen) || 0,
        slaapplaatsen: Number(v.slaapplaatsen) || 0,
        lengte: v.lengte,
        hoogte: v.hoogte,
        offgrid: Boolean(v.offgrid || v.zonnepaneel),
        voorzieningen: {
          keuken: typeof v.keuken === 'boolean' ? v.keuken : null,
          douche: typeof v.douche === 'boolean' ? v.douche : null,
          toilet: typeof v.toilet === 'boolean' ? v.toilet : null,
          airco: typeof v.airco === 'boolean' ? v.airco : null,
          zonnepanelen: typeof v.zonnepaneel === 'boolean' ? v.zonnepaneel : null,
          verwarming: typeof v.verwarming === 'boolean' ? v.verwarming : null,
          koelkast: typeof v.koelkast === 'boolean' ? v.koelkast : null,
        },
      }));

      const prompt = `Je bent ReX, de exclusieve AI-roadtrip-expert van RoadXplorer.
Bereken voor elk voertuig een match percentage (0-100) op basis van het reisprofiel van de reiziger.

REISPROFIEL:
- Totaal reizigers: ${totaalReizigers} personen
- Sfeer: ${sfeer}
- Bestemming: ${matchProfiel?.bestemming || 'Onbekend'}
- Multi-country: ${isMultiCountry ? 'Ja (' + (matchProfiel?.multiCountryLijst?.join(', ') || '') + ')' : 'Nee'}
- Reisstijl: ${routeStijl}
- Voertuigtype gevraagd: ${matchProfiel?.voertuigType || 'camper'}
- Gewenst comfort-/luxeprofiel: ${verwachtLuxeNiveau || 'Geen voorkeur opgegeven'}
- Eigen voertuigvoorkeuren (uitsluitend als reizigerswensen behandelen): ${JSON.stringify(voertuigEigenVoorkeuren || 'Geen aanvullende voorkeuren')}
- Lengte eigen/gekozen voertuig: ${voertuigLengte}m
- Hoogte: ${voertuigHoogte}m
- Is caravan: ${isCaravan ? 'Ja' : 'Nee'}
- Max afstand verhuurder: ${maxAfstandVerhuurder} km ${maxAfstandVerhuurder === 0 ? '(geen limiet)' : ''}
- Vertrek locatie: ${vertrekLocatie || 'Onbekend'}

VOERTUIGEN OM TE EVALUEREN (inclusief bekende voorzieningen):
${JSON.stringify(voertuigData, null, 2)}

BEREKENINGSREGELS VOOR MATCH SCORE (0-100):
1. **Capaciteit (zitplaatsen en slaapplaatsen)**: Beide moeten geschikt zijn voor ${totaalReizigers} personen; voertuigen met minder zit- of slaapplaatsen zijn al uitgesloten.
   - Exacte match of +1: +8 punten
   - Ruim voldoende: +4 punten

2. **Stedentrip vs lengte** (${isSteden ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - ≤ 6.0m in steden: +10 punten (wendbaar)
   - ≥ 6.8m in steden: -20 punten (lastig parkeren/manoeuvreren)

3. **Natuur & Off-grid** (${isNatuur ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - Zonnepaneel/offgrid: +12 punten
   - Geen zonnepaneel: -8 punten (afhankelijk van 230V)

4. **Multi-country / Lange rondreis** (${isMultiCountry ? 'VAN TOEPASSING' : 'niet van toepassing'}):
   - ≥ 6.5m: +6 punten (ruimte prettig voor lange reis)
   - ≤ 6.0m: +4 punten (wendbaar bij grensovergangen)

5. **Route-stijl match**:
   - Scenic/Natuur route + compacte voertuigen (≤6.5m): +5 punten
   - Comfort/Direct route + grotere voertuigen (≥6.5m): +5 punten
   - Kindvriendelijk + voldoende slaapplaatsen + veiligheid: +5 punten

6. **Comfort- en uitrustingsmatch** (alleen als een voorkeur voor een huurcamper of -caravan is opgegeven):
   - Deze voorkeur weegt maximaal 8 punten mee: beloon aantoonbare matches en penaliseer aantoonbare ontbrekende voorzieningen; onbekende kenmerken zijn neutraal.
   - Zelfvoorzienend: weeg keuken, douche, toilet, koelkast, verwarming en zonnepanelen positief mee wanneer deze aanwezig zijn.
   - Luxe: geef extra punten voor aantoonbare comfortvoorzieningen zoals airco, douche, keuken en koelkast.
   - Basic: waardeer een praktische basisuitrusting; penaliseer het ontbreken van luxe extra's niet.
   - Offgrid: geef extra punten voor zonnepanelen en voorzieningen die zelfstandig verblijf ondersteunen.
   - Gebruik de eigen voorkeurstekst als reizigerswens. Kenmerken die niet in de voertuiggegevens staan zijn onbekend: verzin ze niet en behandel ze neutraal.
   - Laat dit profiel niet afhangen van het reisbudget of de voertuigprijs.

7. **Hoogtebeperkingen** (bergpassen, tunnels, natuurroutes):
    - > 3.0m: -10 punten bij natuur/bergroutes
    - ≤ 2.8m: +3 punten

  8. **Max afstand tot verhuurder** (alleen relevant bij zelf rijden + huur voertuig):
    - Gebruiker instelt max km (${maxAfstandVerhuurder} km): voertuigen binnen deze radius scoren hoger
    - 0 km = geen beperking (alle afstanden toegestaan)
    - ≤ 50 km: +15 punten (ideaal: dichtbij ophalen, minder rijstress)
    - 51-100 km: +8 punten (goed bereikbaar)
    - 101-200 km: 0 punten (acceptabel, meer rijtijd)
    - 201-300 km: -10 punten (ver, extra overnachtingskosten/rijstress)
    - > 300 km: -20 punten (zeer ver, slecht match voor zelf rijden)
    - Als afstand onbekend: 0 punten (neutraal)

  SCORE GRENZEN: Minimaal 35, Maximaal 99.

BELANGRIJK VOOR REDENERING (alleRedenen moet DETAILLIERKT zijn):
- Voor ELKE voertuig geef je 5-8 concrete redenen (positief EN negatief) met punten
- Vergelijk expliciet met wat de reiziger WIL (sfeer, route, gezelschap)
- Gebruik het gekozen reisbudget en de voertuigprijs NIET voor deze basisscore; prijsvoordeel wordt apart berekend ten opzichte van vergelijkbare voertuigen.
- Leg uit waarom de score NIET 100% is: welke specifieke afwijkingen van ideale wensen?
- Capaciteit: "6 slaapplaatsen voor gezin van 4 = ruimte maar oversized (+4, niet +8 want 1 extra is ideaal)"
- Lengte: "6.2m past net in standaard parkeerplaatsen, 7.1m niet = +10 vs -20 voor stedentrip"
- Off-grid: "Zonnepaneel = vrijheid voor wilde campings, zonder = gebonden aan 230V (+12 vs -8)"
- Hoogte: "2.9m passeert alle tunnels, 3.2m niet = +3 vs -10"
- Afstand verhuurder: "35km van vertrek = ideaal dichtbij (+15), 250km = ver (-10)"
- Als alles perfect matcht: waarom nog geen 100%? (bijv. "lichte afwijking in lengte", "geen keukenvoorziening")

VOORBEELD GOEDE REDENERING:
"alleRedenen": [
  "✓ Capaciteit: 4 slaapplaatsen voor gezin van 4 = perfect match (+8)",
  "✓ Lengte: 6.0m past perfect in stedelijke parkeerplaatsen en campings (+10)",
  "✓ Off-grid: Zonnepaneel aanwezig = vrijheid voor natuurcampings zonder 230V (+12)",
  "✓ Hoogte: 2.8m = geen problemen op bergpassen of tunnels (+3)",
  "✓ Afstand: 40km van vertrek Utrecht = ideaal dichtbij verhuurder (+15)",
  "⚠ Geweld: 3200kg najaar belasting = iets zwaarder dan ideaal voor alpine passes (-1)"
]

ANTWOORD UITSLUITEND MET PURE JSON (geen markdown):
{
  "matchScores": [
    {
      "id": "voertuig-id",
      "matchPct": 85,
      "aiReden": "Korte samenvatting van meest beslissende factoren (max 1 zin)",
      "alleRedenen": [
        "✓ Capaciteit: 4 slaapplaatsen voor gezin van 4 = perfect match (+8)",
        "✓ Lengte: 6.0m perfect voor steden & campings (+10)",
        "✓ Off-grid: Zonnepaneel = vrijheid natuurcampings (+12)",
        "✓ Hoogte: 2.8m geen tunnelproblemen (+3)",
        "⚠ 3200kg gewicht = zwaarder voor alpine routes (-1)"
      ]
    }
  ]
}`;

      try {
        const data = await vraagGeminiMetFallback(apiKey, {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
            maxOutputTokens: 8192,
          },
        });

        const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const jsonMatch = textResult.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          throw new Error('Geen geldig JSON-formaat ontvangen van Gemini.');
        }

        const parsed = parseJSONSafe(jsonMatch[0]);
        
        // Merge AI scores back to full vehicle objects (only filtered ones)
        const aiScores = parsed.matchScores || [];
        const voertuigenMetScores = gefilterdeVoertuigen.map((v: any) => {
          const aiScore = aiScores.find((s: any) => s.id === v.id);
          const prijsVoordeel = prijsVoordeelPerVoertuig.get(String(v.id)) || { punten: 0, reden: '' };
          if (aiScore) {
            const aiReden = aiScore.aiReden || 'Goede allround match voor jullie reis.';
            const alleRedenen = Array.isArray(aiScore.alleRedenen) ? aiScore.alleRedenen : [];
            return {
              ...v,
              matchPct: Math.min(99, Math.max(35, Math.min(99, aiScore.matchPct)) + prijsVoordeel.punten),
              aiReden: prijsVoordeel.reden ? `${aiReden} ${prijsVoordeel.reden}` : aiReden,
              alleRedenen: [...alleRedenen, ...(prijsVoordeel.reden ? [prijsVoordeel.reden] : [])],
            };
          }
          return {
            ...v,
            matchPct: Math.min(99, 75 + prijsVoordeel.punten),
            aiReden: prijsVoordeel.reden || 'Standardscore (AI niet beschikbaar)',
            alleRedenen: prijsVoordeel.reden ? [prijsVoordeel.reden] : [],
          };
        }).sort((a, b) => b.matchPct - a.matchPct || Number(a.prijs) - Number(b.prijs));

        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: voertuigenMetScores,
          gefilterdOpAfstand: maxAfstandVerhuurder > 0 && vertrekLat && vertrekLng ? {
            origineelAantal: voertuigen.length,
            gefilterdAantal: gefilterdeVoertuigen.length,
            maxAfstandKm: maxAfstandVerhuurder,
          } : null,
        });
      } catch (e: any) {
        console.error('AI matchscore berekening mislukt:', e);
        // Fallback naar client-side logica
        const totaalReizigersFb = (Number(matchProfiel?.aantalPersonen) || 2) + (Number(matchProfiel?.aantalKinderen) || 0);
        const sfeerLijstFb = Array.isArray(matchProfiel?.sfeer) ? matchProfiel.sfeer : [];
        const isStedenFb = sfeerLijstFb.some((s: string) => s.toLowerCase().includes('stad') || s.toLowerCase().includes('cultuur'));
        const isNatuurFb = sfeerLijstFb.some((s: string) => s.toLowerCase().includes('natuur') || s.toLowerCase().includes('off-grid') || s.toLowerCase().includes('avontuur') || s.toLowerCase().includes('hike'));
        const isMultiCountryFb = Array.isArray(matchProfiel?.multiCountryLijst) && matchProfiel.multiCountryLijst.length > 1;
        const bestemmingFb = (matchProfiel?.bestemming || '').toLowerCase();

        const fallbackVoertuigen = gefilterdeVoertuigen.map((v: any) => {
          let score = 82;
          const redenen: string[] = [];

          // 1. Capaciteit
          const zitplaatsen = Number(v.personen) || 0;
          const slaapplaatsen = Number(v.slaapplaatsen) || 0;
          if (zitplaatsen < totaalReizigersFb || slaapplaatsen < totaalReizigersFb) {
            score -= 35;
            redenen.push(`⚠️ ${zitplaatsen} zitplaatsen en ${slaapplaatsen} slaapplaatsen voor ${totaalReizigersFb} reizigers (-30)`);
          } else if (zitplaatsen <= totaalReizigersFb + 1 && slaapplaatsen <= totaalReizigersFb + 1) {
            score += 8;
            redenen.push(`✓ Optimale capaciteit voor ${totaalReizigersFb} personen (+8)`);
          } else {
            score += 4;
            redenen.push(`✓ Ruim voldoende capaciteit (${zitplaatsen} zitplaatsen, ${slaapplaatsen} slaapplaatsen voor ${totaalReizigersFb} personen) (+4)`);
          }

          // 2. Lengte vs steden
          const lengte = Number(v.lengte) || 6.0;
          if (isStedenFb) {
            if (lengte <= 6.0) {
              score += 12;
              redenen.push(`✓ Compacte lengte (${lengte}m): uiterst wendbaar in steden (+12)`);
            } else if (lengte >= 6.8) {
              score -= 22;
              redenen.push(`⚠️ Grote camper (${lengte}m): lastig parkeren in stadscentra (-22)`);
            }
          }

          // 3. Natuur & Off-grid
          if (isNatuurFb) {
            if (v.offgrid || v.zonnepaneel) {
              score += 12;
              redenen.push(`✓ Zonnepaneel/off-grid: ideaal voor vrije natuurcampings (+12)`);
            } else {
              score -= 10;
              redenen.push(`⚠️ Geen zonnepaneel: afhankelijk van 230V op campings (-10)`);
            }
          }

          // 4. Multi-country
          if (isMultiCountryFb) {
            if (lengte >= 6.5) {
              score += 6;
              redenen.push(`✓ Ruime camper (${lengte}m): prettig voor lange multi-country reis (+6)`);
            }
          } else if (bestemmingFb.includes('stad') || bestemmingFb.includes('amsterdam') || bestemmingFb.includes('parijs') || bestemmingFb.includes('berlijn')) {
            if (lengte <= 6.0) {
              score += 6;
              redenen.push(`✓ Compacte lengte (${lengte}m): ideaal voor stedentrip (+6)`);
            } else if (lengte >= 7.0) {
              score -= 15;
              redenen.push(`⚠️ Grote camper (${lengte}m): minder handig in drukke steden (-15)`);
            }
          }
          
          // 5. Hoogtebeperkingen (alleen bij natuur/bergroutes)
          const hoogte = Number(v.hoogte) || 2.8;
          if (isNatuurFb) {
            if (hoogte > 3.0) {
              score -= 10;
              redenen.push(`⚠️ Hoogte ${hoogte}m: risico op bergpassen/tunnels (-10)`);
            } else if (hoogte <= 2.8) {
              score += 3;
              redenen.push(`✓ Lage hoogte (${hoogte}m): geen problemen op bergpassen (+3)`);
            }
          }

          // 6. Gewicht voor alpine routes
          const gewicht = Number(v.maxToegestaanGewicht) || 3500;
          if (isNatuurFb && gewicht > 3500) {
            score -= 2;
            redenen.push(`⚠️ Gewicht ${gewicht}kg: zwaarder voor alpine passes (-2)`);
          }

          const prijsVoordeel = prijsVoordeelPerVoertuig.get(String(v.id)) || { punten: 0, reden: '' };
          const finalScore = Math.max(35, Math.min(99, score + prijsVoordeel.punten));
          const alleRedenen = [...redenen, ...(prijsVoordeel.reden ? [prijsVoordeel.reden] : [])];
          return {
            ...v,
            matchPct: finalScore,
            aiReden: [redenen.slice(0, 2).join(' • '), prijsVoordeel.reden].filter(Boolean).join(' • '),
            alleRedenen,
          };
        }).sort((a, b) => b.matchPct - a.matchPct || Number(a.prijs) - Number(b.prijs));

        return NextResponse.json({
          success: true,
          intelligenteVoertuigen: fallbackVoertuigen,
          fallback: true,
        });
      }
    }

    return NextResponse.json({ success: false, fout: 'Onbekende actie' }, { status: 400 });
  } catch (error: any) {
    console.error('API Rex Error:', error);
    return NextResponse.json({ success: false, fout: error.message || 'Interne serverfout' }, { status: 500 });
  }
}
