const LANDMARK_BY_DESTINATION: Record<string, string> = {
  Noorwegen: 'Geirangerfjord',
  Frankrijk: 'Paris',
  Italië: 'Dolomites',
  Spanje: 'Sagrada Família',
  Oostenrijk: 'Hallstatt',
  Duitsland: 'Neuschwanstein Castle',
  Zwitserland: 'Matterhorn',
  Kroatië: 'Dubrovnik',
  Zweden: 'Stockholm',
  Denemarken: 'Copenhagen',
  Portugal: 'Lisbon',
  België: 'Bruges',
  Finland: 'Helsinki',
  IJsland: 'Skógafoss',
  Ierland: 'Cliffs of Moher',
  Polen: 'Kraków',
  Tsjechië: 'Prague',
  Hongarije: 'Budapest',
  Griekenland: 'Santorini',
  Turkije: 'Cappadocia',
  Canada: 'Banff National Park',
  'Verenigde Staten': 'Grand Canyon',
  Brazilië: 'Rio de Janeiro',
  Argentinië: 'Perito Moreno Glacier',
  Chili: 'Torres del Paine',
  Peru: 'Machu Picchu',
  Colombia: 'Cartagena, Colombia',
  Ecuador: 'Galápagos Islands',
  Australië: 'Great Barrier Reef',
  'Nieuw-Zeeland': 'Milford Sound',
  'Zuid-Afrika': 'Cape Town',
  Namibië: 'Sossusvlei',
  Marokko: 'Marrakesh',
  Egypte: 'Pyramids of Giza',
  Kenia: 'Maasai Mara',
  Tanzania: 'Serengeti',
  Botswana: 'Okavango Delta',
  Malawi: 'Lake Malawi',
  Thailand: 'Bangkok',
  Japan: 'Mount Fuji',
  India: 'Taj Mahal',
  Vietnam: 'Ha Long Bay',
  Indonesië: 'Bali',
  Maleisië: 'Petronas Towers',
  'Sri Lanka': 'Sigiriya',
  Nepal: 'Mount Everest',
};

// Wikimedia staat alleen een vaste set miniatuurbreedtes toe (o.a. 1280/1920);
// andere waarden (zoals 1600) geven een 400. Vraag daarom een toegestane, ruime versie.
function vergrootWikimediaThumb(url: string, breedte = 1280): string {
  if (!/\/thumb\//.test(url)) return url;
  return url.replace(/\/(\d{2,4})px-/, `/${breedte}px-`);
}

function normaliseerNamen(naam: string, mapped?: string): string[] {
  const raw = (naam || '').trim();
  const zonderHaakjes = raw.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const zonderPrefix = raw.replace(/^(de|het|een|the)\s+/i, '').trim();
  return Array.from(new Set([mapped, raw, zonderHaakjes, zonderPrefix].filter((v): v is string => Boolean(v && v.length > 1))));
}

interface WikiSearchResponse {
  query?: {
    pages?: Record<string, { original?: { source?: string }; thumbnail?: { source?: string } }>;
  };
}

async function fetchMetTimeout(url: string, ms = 5000): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timer);
    return res;
  } catch {
    return null;
  }
}

// Wikipedia REST summary: levert vaak de mooiste, meest representatieve afbeelding.
async function wikipediaSummaryFoto(query: string, lang: string, breedte = 1280): Promise<string | null> {
  const res = await fetchMetTimeout(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
  );
  if (!res || !res.ok) return null;
  try {
    const data = await res.json();
    if (data?.type === 'disambiguation') return null;
    const thumb = data?.thumbnail?.source as string | undefined;
    const original = data?.originalimage?.source as string | undefined;
    if (thumb) return vergrootWikimediaThumb(thumb, breedte);
    return original && !/\.svg/i.test(original) ? original : null;
  } catch {
    return null;
  }
}

// MediaWiki search: vindt ook afbeeldingen voor namen die geen directe samenvatting hebben.
async function wikipediaSearchFoto(query: string, lang: string, breedte = 1280): Promise<string | null> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '1',
    gsrnamespace: '0',
    prop: 'pageimages',
    piprop: 'original|thumbnail',
    pithumbsize: String(breedte),
  });
  const res = await fetchMetTimeout(`https://${lang}.wikipedia.org/w/api.php?${params.toString()}`);
  if (!res || !res.ok) return null;
  try {
    const data = (await res.json()) as WikiSearchResponse;
    const pages = data?.query?.pages;
    if (!pages) return null;
    const eerste = Object.values(pages)[0];
    const thumb = eerste?.thumbnail?.source;
    const original = eerste?.original?.source;
    const src = thumb ? vergrootWikimediaThumb(thumb, breedte) : (original || null);
    return src && !/\.svg/i.test(src) ? src : null;
  } catch {
    return null;
  }
}

export async function fetchDestinationImage(destination: string, breedte = 1920): Promise<string | null> {
  return fetchPlaceImage(destination, breedte);
}

// Hero-afbeelding: geef de originele (volledige resolutie) afbeelding terug i.p.v.
// een geschaalde thumbnail, zodat de hero scherp blijft op grote schermen.
async function wikipediaSummaryOrigineel(query: string, lang: string): Promise<string | null> {
  const res = await fetchMetTimeout(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
  );
  if (!res || !res.ok) return null;
  try {
    const data = await res.json();
    if (data?.type === 'disambiguation') return null;
    const original = data?.originalimage?.source as string | undefined;
    if (original && !/\.svg/i.test(original)) return original;
    const thumb = data?.thumbnail?.source as string | undefined;
    return thumb ? vergrootWikimediaThumb(thumb, 1920) : null;
  } catch {
    return null;
  }
}

export async function fetchHeroImage(place: string): Promise<string | null> {
  const naam = (place || '').trim();
  if (naam.length < 2) return null;
  const key = `hero|${naam.toLowerCase()}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;
  const mapped = LANDMARK_BY_DESTINATION[naam];
  const varianten = normaliseerNamen(naam, mapped);
  let gevonden: string | null = null;
  for (const lang of ['nl', 'en']) {
    for (const v of varianten) {
      const foto = await wikipediaSummaryOrigineel(v, lang);
      if (foto) { gevonden = foto; break; }
    }
    if (gevonden) break;
  }
  PLAATS_FOTO_CACHE.set(key, gevonden);
  return gevonden;
}

// Cache voor plaats-/landmark-foto's (per locatienaam), zodat elke locatie
// maar één keer wordt opgezocht. Gebruikt voor dag- en highlight-afbeeldingen.
const PLAATS_FOTO_CACHE = new Map<string, string | null>();

/** Zoekt een echte, scherpe foto van een plaats, streek of bezienswaardigheid. */
export async function fetchPlaceImage(place: string, breedte = 1280): Promise<string | null> {
  const naam = (place || '').trim();
  if (naam.length < 2) return null;

  const key = `${naam.toLowerCase()}|${breedte}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;

  const mapped = LANDMARK_BY_DESTINATION[naam];
  const varianten = normaliseerNamen(naam, mapped);

  let gevonden: string | null = null;

  // 1) Directe Wikipedia-samenvatting (nl eerst, dan en).
  for (const lang of ['nl', 'en']) {
    for (const v of varianten) {
      const foto = await wikipediaSummaryFoto(v, lang, breedte);
      if (foto) { gevonden = foto; break; }
    }
    if (gevonden) break;
  }

  // 2) Wikipedia-zoekopdracht als fallback (voor minder bekende plekken/highlights).
  if (!gevonden) {
    for (const lang of ['nl', 'en']) {
      for (const v of varianten) {
        const foto = await wikipediaSearchFoto(v, lang, breedte);
        if (foto) { gevonden = foto; break; }
      }
      if (gevonden) break;
    }
  }

  PLAATS_FOTO_CACHE.set(key, gevonden);
  return gevonden;
}

// Mapping van landnaam naar code (voor IMAGE_MAP lookup)
const DESTINATION_CODE_MAP: Record<string, string> = {
  'Noorwegen': 'NO', 'Frankrijk': 'FR', 'Italië': 'IT', 'Spanje': 'ES',
  'Oostenrijk': 'AT', 'Duitsland': 'DE', 'Zwitserland': 'CH', 'Kroatië': 'HR',
  'Zweden': 'SE', 'Denemarken': 'DK', 'Portugal': 'PT', 'België': 'BE',
  'Finland': 'FI', 'IJsland': 'IS', 'Ierland': 'IE', 'Polen': 'PL',
  'Tsjechië': 'CZ', 'Hongarije': 'HU', 'Griekenland': 'GR', 'Turkije': 'TR',
  'Canada': 'CA', 'Verenigde Staten': 'US', 'Brazilië': 'BR', 'Argentinië': 'AR',
  'Chili': 'CL', 'Peru': 'PE', 'Colombia': 'CO', 'Ecuador': 'EC',
  'Australië': 'AU', 'Nieuw-Zeeland': 'NZ', 'Zuid-Afrika': 'ZA', 'Namibië': 'NA',
  'Marokko': 'MA', 'Egypte': 'EG', 'Kenia': 'KE', 'Tanzania': 'TZ',
  'Botswana': 'BW', 'Malawi': 'MW', 'Thailand': 'TH', 'Japan': 'JP',
  'India': 'IN', 'Vietnam': 'VN', 'Indonesië': 'ID', 'Maleisië': 'MY',
  'Sri Lanka': 'LK', 'Nepal': 'NP',
};

export function getDestinationImage(naam: string): string | null {
  const code = DESTINATION_CODE_MAP[naam.trim()];
  if (code && IMAGE_MAP[code]) return IMAGE_MAP[code];
  return null;
}
// passende, professionele afbeelding krijgt i.p.v. een willekeurige placeholder.
const PREMIUM_BEELDEN: Record<string, string[]> = {
  bergen: [
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=85',
  ],
  fjord: [
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=85',
  ],
  bos: [
    'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1600&q=85',
  ],
  meer: [
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85',
  ],
  stad: [
    'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1600&q=85',
  ],
  camping: [
    'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=1600&q=85',
  ],
  natuur: [
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=85',
  ],
};

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

// Leid een thema af uit de tekst van een dag (berg, fjord, zee, bos, meer, stad...).
export function premiumThema(tekst: string): string {
  const t = (tekst || '').toLowerCase();
  if (/fjord|kust|zee|strand|eiland|baai/.test(t)) return 'fjord';
  if (/berg|pas|top|gletsjer|hoogte|alpen/.test(t)) return 'bergen';
  if (/bos|woud|natuurpark|vallei/.test(t)) return 'bos';
  if (/meer|plas|rivier|waterval/.test(t)) return 'meer';
  if (/stad|city|dorp|markt|centrum|kerk|kasteel/.test(t)) return 'stad';
  if (/camping|camperplaats|overnacht|stellplatz/.test(t)) return 'camping';
  return 'natuur';
}

// Premium afbeelding op basis van tekst/thema (deterministisch, hoge resolutie).
export function premiumBeeld(seed: string, thema?: string): string {
  const lijst = PREMIUM_BEELDEN[thema || premiumThema(seed)] || PREMIUM_BEELDEN.natuur;
  return lijst[hashSeed(seed || 'roadxplorer') % lijst.length];
}

// Wijs per dag een UNIEKE premium afbeelding toe (geen dubbele foto's zolang de
// pool toereikend is), met voorrang op het thema van die dag.
export function premiumUniekeReeks(seeds: string[]): string[] {
  const gebruikt = new Set<string>();
  const alles = Array.from(new Set(Object.values(PREMIUM_BEELDEN).flat()));
  return seeds.map((seed) => {
    const thema = premiumThema(seed);
    const pool = PREMIUM_BEELDEN[thema] || [];
    const img =
      pool.find((u) => !gebruikt.has(u)) ||
      alles.find((u) => !gebruikt.has(u)) ||
      premiumBeeld(seed, thema);
    gebruikt.add(img);
    return img;
  });
}

/**
 * Laatste redmiddel wanneer er écht geen echte foto bestaat: een premium,
 * themagerelateerd beeld (hoge resolutie) i.p.v. een willekeurige placeholder.
 */
export function fallbackImage(name: string, _w = 800, _h = 600): string {
  return premiumBeeld(name);
}

export const IMAGE_MAP: Record<string, string> = {
  NO: 'https://source.unsplash.com/600x400/?Norway%20fjord,landscape',
  FR: 'https://source.unsplash.com/600x400/?Paris%20France,landscape',
  IT: 'https://source.unsplash.com/600x400/?Rome%20Italy,landscape',
  ES: 'https://source.unsplash.com/600x400/?Barcelona%20Spain,landscape',
  AT: 'https://source.unsplash.com/600x400/?Austria%20Alps,landscape',
  DE: 'https://source.unsplash.com/600x400/?Berlin%20Germany,landscape',
  CH: 'https://source.unsplash.com/600x400/?Swiss%20Alps,landscape',
  HR: 'https://source.unsplash.com/600x400/?Dubrovnik%20Croatia,landscape',
  SE: 'https://source.unsplash.com/600x400/?Stockholm%20Sweden,landscape',
  DK: 'https://source.unsplash.com/600x400/?Copenhagen%20Denmark,landscape',
  PT: 'https://source.unsplash.com/600x400/?Lisbon%20Portugal,landscape',
  BE: 'https://source.unsplash.com/600x400/?Bruges%20Belgium,landscape',
  FI: 'https://source.unsplash.com/600x400/?Helsinki%20Finland,landscape',
  IS: 'https://source.unsplash.com/600x400/?Iceland%20waterfall,landscape',
  IE: 'https://source.unsplash.com/600x400/?Cliffs%20of%20Moher%20Ireland,landscape',
  PL: 'https://source.unsplash.com/600x400/?Krakow%20Poland,landscape',
  CZ: 'https://source.unsplash.com/600x400/?Prague%20Czech,landscape',
  HU: 'https://source.unsplash.com/600x400/?Budapest%20Hungary,landscape',
  GR: 'https://source.unsplash.com/600x400/?Santorini%20Greece,landscape',
  TR: 'https://source.unsplash.com/600x400/?Cappadocia%20Turkey,landscape',
  CA: 'https://source.unsplash.com/600x400/?Banff%20Canada,landscape',
  US: 'https://source.unsplash.com/600x400/?Grand%20Canyon%20USA,landscape',
  BR: 'https://source.unsplash.com/600x400/?Rio%20de%20Janeiro,landscape',
  AR: 'https://source.unsplash.com/600x400/?Patagonia%20Argentina,landscape',
  CL: 'https://source.unsplash.com/600x400/?Torres%20del%20Paine%20Chile,landscape',
  PE: 'https://source.unsplash.com/600x400/?Machu%20Picchu%20Peru,landscape',
  CO: 'https://source.unsplash.com/600x400/?Cartagena%20Colombia,landscape',
  EC: 'https://source.unsplash.com/600x400/?Galapagos%20Ecuador,landscape',
  AU: 'https://source.unsplash.com/600x400/?Sydney%20Australia,landscape',
  NZ: 'https://source.unsplash.com/600x400/?Milford%20Sound%20New%20Zealand,landscape',
  ZA: 'https://source.unsplash.com/600x400/?Cape%20Town%20South%20Africa,landscape',
  NA: 'https://source.unsplash.com/600x400/?Namibia%20desert,landscape',
  MA: 'https://source.unsplash.com/600x400/?Marrakech%20Morocco,landscape',
  EG: 'https://source.unsplash.com/600x400/?Pyramids%20Egypt,landscape',
  KE: 'https://source.unsplash.com/600x400/?Kenya%20safari,landscape',
  TZ: 'https://source.unsplash.com/600x400/?Serengeti%20Tanzania,landscape',
  BW: 'https://source.unsplash.com/600x400/?Botswana%20Okavango,landscape',
  MW: 'https://source.unsplash.com/600x400/?Lake%20Malawi,landscape',
  TH: 'https://source.unsplash.com/600x400/?Bangkok%20Thailand,landscape',
  JP: 'https://source.unsplash.com/600x400/?Mount%20Fuji%20Japan,landscape',
  IN: 'https://source.unsplash.com/600x400/?Taj%20Mahal%20India,landscape',
  VN: 'https://source.unsplash.com/600x400/?Ha%20Long%20Bay%20Vietnam,landscape',
  ID: 'https://source.unsplash.com/600x400/?Bali%20Indonesia,landscape',
  MY: 'https://source.unsplash.com/600x400/?Petronas%20Malaysia,landscape',
  LK: 'https://source.unsplash.com/600x400/?Sigiriya%20Sri%20Lanka,landscape',
  NP: 'https://source.unsplash.com/600x400/?Mount%20Everest%20Nepal,landscape',
};
