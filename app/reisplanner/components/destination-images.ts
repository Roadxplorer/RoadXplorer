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

/**
 * Laatste redmiddel wanneer er écht geen echte foto bestaat: een unieke,
 * naam-gebaseerde foto zodat afbeeldingen nooit allemaal hetzelfde zijn.
 */
export function fallbackImage(name: string, w = 800, h = 600): string {
  const slug = (name || 'reis')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'reis';
  return `https://picsum.photos/seed/roadxplorer-${slug}/${w}/${h}`;
}
