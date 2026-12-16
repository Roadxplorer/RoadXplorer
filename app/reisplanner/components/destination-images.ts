export const LANDMARK_BY_DESTINATION: Record<string, string> = {
  // Europa - natuur/stad per land
  Noorwegen: 'Geirangerfjord',           // natuur ✓
  Frankrijk: 'Mont Saint-Michel',        // natuur/stad ✓
  Italië: 'Dolomites',                   // natuur ✓
  Spanje: 'Cíes Islands',                // natuur ✓
  Oostenrijk: 'Hallstatt',               // natuur/dorp ✓
  Duitsland: 'Saxon Switzerland',        // natuur ✓
  Zwitserland: 'Lauterbrunnen Valley',   // natuur ✓
  Kroatië: 'Plitvice Lakes',             // natuur ✓
  Zweden: 'Abisko National Park',        // natuur ✓
  Denemarken: 'Møns Klint',              // natuur ✓
  Portugal: 'Benagil Cave',              // natuur ✓
  België: 'Hallerbos',                   // natuur ✓
  Finland: 'Koli National Park',         // natuur ✓
  IJsland: 'Jökulsárlón',                // natuur ✓
  Ierland: 'Cliffs of Moher',            // natuur ✓
  Polen: 'Tatra Mountains',              // natuur ✓
  Tsjechië: 'Bohemian Switzerland',      // natuur ✓
  Hongarije: 'Lake Balaton',             // natuur ✓
  Griekenland: 'Navagio Beach',          // natuur ✓
  Turkije: 'Cappadocia',                 // natuur ✓

  // Noord-Amerika
  Canada: 'Moraine Lake',                // natuur ✓
  'Verenigde Staten': 'Yosemite Valley', // natuur ✓

  // Zuid-Amerika
  Brazilië: 'Lençóis Maranhenses',       // natuur ✓
  Argentinië: 'Perito Moreno Glacier',   // natuur ✓
  Chili: 'Torres del Paine',             // natuur ✓
  Peru: 'Rainbow Mountain',              // natuur ✓
  Colombia: 'Caño Cristales',            // natuur ✓
  Ecuador: 'Quilotoa Lake',              // natuur ✓

  // Oceanië
  Australië: 'Whitehaven Beach',         // natuur ✓
  'Nieuw-Zeeland': 'Milford Sound',      // natuur ✓

  // Afrika
  'Zuid-Afrika': 'Blyde River Canyon',   // natuur ✓
  Namibië: 'Sossusvlei',                 // natuur ✓
  Marokko: 'Sahara Desert',              // natuur ✓
  Egypte: 'White Desert',                // natuur ✓
  Kenia: 'Maasai Mara',                  // natuur ✓
  Tanzania: 'Ngorongoro Crater',         // natuur ✓
  Botswana: 'Okavango Delta',            // natuur ✓
  Malawi: 'Lake Malawi',                 // natuur ✓

  // Azië
  Thailand: 'Maya Bay',                  // natuur ✓
  Japan: 'Mount Fuji',                   // natuur ✓
  India: 'Valley of Flowers',            // natuur ✓
  Vietnam: 'Ha Long Bay',                // natuur ✓
  Indonesië: 'Raja Ampat',               // natuur ✓
  Maleisië: 'Cameron Highlands',         // natuur ✓
  'Sri Lanka': 'Ella Nine Arch Bridge',  // natuur ✓
  Nepal: 'Annapurna Range',              // natuur ✓
};

// Wikimedia staat alleen een vaste set miniatuurbreedtes toe (o.a. 1280/1920);
// andere waarden (zoals 1600) geven een 400. Vraag daarom een toegestane, ruime versie.
function vergrootWikimediaThumb(url: string, breedte = 1280): string {
  if (!/\/thumb\//.test(url)) return url;
  return url.replace(/\/(\d{2,4})px-/, `/${breedte}px-`);
}

// Weigert vlaggen, kaarten, wapens en zegels als "bestemmingsfoto": de
// leidende afbeelding van een Wikipedia-landpagina is vaak de vlag, en ook
// locator-kaarten komen regelmatig als eerste beeld voor. Herkenning loopt
// via de bestandsnaam in de Wikimedia-URL (met woordgrenzen, zodat namen als
// "Flagstaff" of "Maputo" niet ten onrechte worden geweigerd).
//
// Daarnaast weigeren we als bestemmingsbeeld ongeschikte onderwerpen:
// personen/portretten, producten/voedsel/verpakkingen en overige niet-foto's
// (standbeelden, schilderijen, diagrammen, munten, logo's). Alleen natuur-
// en stadsbeelden horen in de wizard/dashboard thuis; geweigerde beelden
// vallen terug op de gecureerde IMAGE_MAP of premium-natuurfallback.
export function isVlagOfKaartBeeld(url: string): boolean {
  if (!url) return true;
  let genormaliseerd = url;
  try {
    genormaliseerd = decodeURIComponent(url);
  } catch {
    // Ongeldige percent-encoding: val terug op de ruwe URL.
  }
  genormaliseerd = genormaliseerd.replace(/[_-]/g, ' ').toLowerCase();
  if (genormaliseerd.includes('.svg') || genormaliseerd.includes('.eps')) return true;
  return /(^|[^a-z])(flag|vlag|vaandel|banner|map|kaart|locator|location|plaats|topographic|topografisch|politieke|political|emblem|seal|zegel|signet|wapen|blazoen|blazon|coat of arms|persoon|personen|people|person|portret|portrait|selfie|gezicht|face|faces|man|woman|women|men|boy|girl|child|children|baby|monnik|monk|priest|priester|soldaat|soldier|soldiers|military|leger|politicus|politician|president|minister|king|queen|koning|koningin|paus|pope|acteur|actrice|actor|actress|zanger|singer|musician|muzikant|kunstenaar|writer|schrijver|dichter|product|producten|logo|merk|brand|label|verpakking|packaging|food|voedsel|eten|gerecht|dish|cuisine|keuken|kitchen|recipe|recept|ingredient|ingredienten|meal|maaltijd|ontbijt|breakfast|lunch|dinner|snack|dessert|taart|cake|kaas|cheese|chocolade|chocolate|koffie|coffee|thee|tea|wijn|wine|bier|beer|bottle|fles|glas|blik|sticker|poster|affiche|advertentie|advertisement|shop|winkel|store|souvenir|cadeau|gift|markt|market|kraam|stall|standbeeld|statue|sculpture|beeldhouwwerk|painting|schilderij|drawing|tekening|illustration|illustratie|sketch|schets|cartoon|comic|meme|diagram|grafiek|chart|tabel|signature|handtekening|autograph|stamp|postzegel|coin|munt|banknote|bankbiljet|currency|penning|medal|medaille|icon|icoon|symbool|symbol|inscription|inscriptie|plaque|gedenkplaat|screenshot)([^a-z]|$)/.test(genormaliseerd);
}

// Staand formaat (hoger dan breed) is bij plaatsbeelden vrijwel nooit een
// landschap of stadsgezicht, maar wél kenmerkend voor personen en producten.
// Alleen weigeren als beide afmetingen bekend zijn.
function isStaandBeeld(breedte: unknown, hoogte: unknown): boolean {
  return typeof breedte === 'number' && typeof hoogte === 'number' && hoogte > breedte;
}

function normaliseerNamen(naam: string, mapped?: string): string[] {
  const raw = (naam || '').trim();
  const zonderHaakjes = raw.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const zonderPrefix = raw.replace(/^(de|het|een|the)\s+/i, '').trim();
  return Array.from(new Set([mapped, raw, zonderHaakjes, zonderPrefix].filter((v): v is string => Boolean(v && v.length > 1))));
}

interface WikiSearchResponse {
  query?: {
    pages?: Record<string, { original?: { source?: string; width?: number; height?: number }; thumbnail?: { source?: string } }>;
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
    if (isStaandBeeld(data?.originalimage?.width, data?.originalimage?.height)) return null;
    const thumb = data?.thumbnail?.source as string | undefined;
    const original = data?.originalimage?.source as string | undefined;
    if (thumb && !isVlagOfKaartBeeld(thumb)) return vergrootWikimediaThumb(thumb, breedte);
    return original && !isVlagOfKaartBeeld(original) ? original : null;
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
    if (isStaandBeeld(eerste?.original?.width, eerste?.original?.height)) return null;
    const thumb = eerste?.thumbnail?.source;
    const original = eerste?.original?.source;
    if (thumb && !isVlagOfKaartBeeld(thumb)) return vergrootWikimediaThumb(thumb, breedte);
    return original && !isVlagOfKaartBeeld(original) ? original : null;
  } catch {
    return null;
  }
}

export async function fetchDestinationImage(destination: string, breedte = 1920): Promise<string | null> {
  // Gecureerde Unsplash-afbeelding (natuur of stad) heeft voorrang op Wikipedia,
  // zodat er nooit kaarten of foto's van mensen verschijnen bij bestemmingen.
  const gecurateerd = getDestinationImage(destination);
  if (gecurateerd) return gecurateerd;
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
    if (isStaandBeeld(data?.originalimage?.width, data?.originalimage?.height)) return null;
    const original = data?.originalimage?.source as string | undefined;
    if (original && !isVlagOfKaartBeeld(original)) return original;
    const thumb = data?.thumbnail?.source as string | undefined;
    return thumb && !isVlagOfKaartBeeld(thumb) ? vergrootWikimediaThumb(thumb, 1920) : null;
  } catch {
    return null;
  }
}

export async function fetchHeroImage(place: string): Promise<string | null> {
  const naam = (place || '').trim();
  if (naam.length < 2) return null;
  // Gecureerde Unsplash-afbeelding (natuur of stad) heeft voorrang op Wikipedia.
  const gecurateerd = getDestinationImage(naam);
  if (gecurateerd) return gecurateerd;
  const key = `hero|${naam.toLowerCase()}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;
  const mapped = LANDMARK_BY_DESTINATION[naam];
  // Eerst de specifieke landmark (natuur/stad), daarna de exacte plek zelf.
  const fasen: string[][] = [...(mapped ? [normaliseerNamen(mapped)] : []), normaliseerNamen(naam)];
  let gevonden: string | null = null;
  for (const varianten of fasen) {
    if (gevonden) break;
    for (const lang of ['nl', 'en']) {
      for (const v of varianten) {
        const foto = await wikipediaSummaryOrigineel(v, lang);
        if (foto) { gevonden = foto; break; }
      }
      if (gevonden) break;
    }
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

  // Gecureerde Unsplash-afbeelding (natuur of stad) heeft voorrang op Wikipedia,
  // zodat er nooit kaarten of foto's van mensen verschijnen bij bestemmingen.
  const gecurateerd = getDestinationImage(naam);
  if (gecurateerd) return gecurateerd;

  const key = `${naam.toLowerCase()}|${breedte}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;

  const mapped = LANDMARK_BY_DESTINATION[naam];
  // Zoekvolgorde per fase: eerst de specifieke landmark (natuur/stad), daarna
  // de exacte plek zelf (stad/regio/land). Per fase: directe samenvatting
  // (nl → en), daarna zoekopdracht (nl → en) als fallback.
  const fasen: string[][] = [...(mapped ? [normaliseerNamen(mapped)] : []), normaliseerNamen(naam)];

  let gevonden: string | null = null;

  for (const varianten of fasen) {
    if (gevonden) break;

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

// Leid een thema af uit de tekst van een dag: alleen 'natuur' of 'stad'.
export function premiumThema(tekst: string): string {
  const t = (tekst || '').toLowerCase();
  if (/natuur|landschap|wandel|berg|pas|top|gletsjer|hoogte|alpen|bos|woud|natuurpark|vallei|meer|plas|rivier|waterval/.test(t)) return 'natuur';
  if (/stad|city|dorp|markt|centrum|kerk|kasteel/.test(t)) return 'stad';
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
  // Destination-specific nature/city Unsplash photos (curated)
  NO: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=600&q=85',        // Geirangerfjord
  FR: 'https://images.unsplash.com/photo-1520584399058-68e3b5a3c4b4?auto=format&fit=crop&w=600&q=85',        // Mont Saint-Michel
  IT: 'https://images.unsplash.com/photo-1581703812865-74489fdc2728?auto=format&fit=crop&w=600&q=85',        // Dolomites
  ES: 'https://images.unsplash.com/photo-1591743972992-2f4b7e6c4c8b?auto=format&fit=crop&w=600&q=85',        // Cíes Islands
  AT: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=600&q=85',        // Hallstatt
  DE: 'https://images.unsplash.com/photo-1589628833096-5f7c6e8b8c5a?auto=format&fit=crop&w=600&q=85',        // Saxon Switzerland
  CH: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=600&q=85',        // Lauterbrunnen
  HR: 'https://images.unsplash.com/photo-1516026672322-bc80d9e6b5b5?auto=format&fit=crop&w=600&q=85',        // Plitvice Lakes
  SE: 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=600&q=85',        // Abisko
  DK: 'https://images.unsplash.com/photo-1555619246-d3e9a5c5b8e5?auto=format&fit=crop&w=600&q=85',          // Møns Klint
  PT: 'https://images.unsplash.com/photo-1582285218882-92a2986b5e1a?auto=format&fit=crop&w=600&q=85',        // Benagil Cave
  BE: 'https://images.unsplash.com/photo-1598373182133-5270dd0cb444?auto=format&fit=crop&w=600&q=85',        // Hallerbos
  FI: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=600&q=85',        // Koli National Park
  IS: 'https://images.unsplash.com/photo-1476610182048-b716b8518aae?auto=format&fit=crop&w=600&q=85',        // Jökulsárlón
  IE: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=85',        // Cliffs of Moher
  PL: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=600&q=85',        // Tatra Mountains
  CZ: 'https://images.unsplash.com/photo-1521401830884-6c03c1c87ba7?auto=format&fit=crop&w=600&q=85',        // Bohemian Switzerland
  HU: 'https://images.unsplash.com/photo-1541583981946-4c8c9c8b8e8e?auto=format&fit=crop&w=600&q=85',        // Lake Balaton
  GR: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=600&q=85',        // Navagio Beach
  TR: 'https://images.unsplash.com/photo-1524661614879-0c4b6c8b8e8e?auto=format&fit=crop&w=600&q=85',        // Cappadocia
  CA: 'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&w=600&q=85',           // Moraine Lake
  US: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=600&q=85',        // Yosemite
  BR: 'https://images.unsplash.com/photo-1589909202802-8f4aad46b8f6?auto=format&fit=crop&w=600&q=85',        // Lençóis Maranhenses
  AR: 'https://images.unsplash.com/photo-1589909202802-8f4aad46b8f6?auto=format&fit=crop&w=600&q=85',        // Perito Moreno
  CL: 'https://images.unsplash.com/photo-1536089872146-84d4f1b5e860?auto=format&fit=crop&w=600&q=85',        // Torres del Paine
  PE: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=600&q=85',        // Rainbow Mountain
  CO: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=600&q=85',           // Caño Cristales
  EC: 'https://images.unsplash.com/photo-1508193638397-1c4234db14d8?auto=format&fit=crop&w=600&q=85',        // Quilotoa
  AU: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=600&q=85',           // Whitehaven Beach
  NZ: 'https://images.unsplash.com/photo-1469521669194-babb45599def?auto=format&fit=crop&w=600&q=85',        // Milford Sound
  ZA: 'https://images.unsplash.com/photo-1516026672322-bc80d9e6b5b5?auto=format&fit=crop&w=600&q=85',        // Blyde River Canyon
  NA: 'https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?auto=format&fit=crop&w=600&q=85',           // Sossusvlei
  MA: 'https://images.unsplash.com/photo-1518548419970-58e3b5a3c4b4?auto=format&fit=crop&w=600&q=85',        // Sahara
  EG: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=600&q=85',        // White Desert
  KE: 'https://images.unsplash.com/photo-1523805009345-7448845a9e53?auto=format&fit=crop&w=600&q=85',        // Maasai Mara
  TZ: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=600&q=85',        // Ngorongoro
  BW: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=85',        // Okavango
  MW: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=85',        // Lake Malawi
  TH: 'https://images.unsplash.com/photo-1528181304800-259b04052508?auto=format&fit=crop&w=600&q=85',        // Maya Bay
  JP: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=85',        // Mount Fuji
  IN: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=600&q=85',        // Valley of Flowers
  VN: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=85',        // Ha Long Bay
  ID: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=600&q=85',        // Raja Ampat
  MY: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=85',           // Cameron Highlands
  LK: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=600&q=85',           // Ella Nine Arch Bridge
  NP: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=85',           // Annapurna Range
};
