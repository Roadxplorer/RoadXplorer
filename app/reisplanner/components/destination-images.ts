export const LANDMARK_BY_DESTINATION: Record<string, string> = {
  // Europa - natuur/stad per land
  Noorwegen: 'Geirangerfjord',           // natuur ✓
  Frankrijk: 'Parijs',                   // stad ✓
  Italië: 'Dolomites',                   // natuur ✓
  Spanje: 'Cíes Islands',                // natuur ✓
  Oostenrijk: 'Hallstatt',               // natuur/dorp ✓
  Duitsland: 'Saxon Switzerland',        // natuur ✓
  Zwitserland: 'Lauterbrunnen Valley',   // natuur ✓
  Kroatië: 'Plitvice Lakes',             // natuur ✓
  Zweden: 'Abisko National Park',        // natuur ✓
  Denemarken: 'Møns Klint',              // natuur ✓
  Portugal: 'Benagil Cave',              // natuur ✓
  België: 'Brugge',                      // stad ✓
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
  'Zuid-Afrika': 'Tafelberg (Kaapstad)', // natuur/stad ✓
  Namibië: 'Sossusvlei',                 // natuur ✓
  Marokko: 'Chefchaouen',                // stad ✓
  Egypte: 'White Desert',                // natuur ✓
  Kenia: 'Maasai Mara',                  // natuur ✓
  Tanzania: 'Ngorongoro Crater',         // natuur ✓
  Botswana: 'Okavango Delta',            // natuur ✓
  Malawi: 'Cape Maclear',                // natuur ✓

  // Azië
  Thailand: 'Maya Bay',                  // natuur ✓
  Japan: 'Mount Fuji',                   // natuur ✓
  India: 'Valley of Flowers',            // natuur ✓
  Vietnam: 'Ha Long Bay',                // natuur ✓
  Indonesië: 'Nusa Penida',              // natuur ✓
  Maleisië: 'Cameron Highlands',         // natuur ✓
  'Sri Lanka': 'Ella Nine Arch Bridge',  // natuur ✓
  Nepal: 'Phewa Lake',                   // natuur ✓
};

// Met de hand geselecteerde, gecontroleerde lanschapsfoto's (Wikimedia Commons,
// hoge resolutie) voor bestemmingen waar de dynamische Wikipedia-hoofdafbeelding
// geen goede representatieve foto opleverde (kaart, satellietbeeld, verkeerd
// onderwerp of laagwaardige opname). Deze gaan vóór de Wikipedia-lookup.
export const CURATED_DESTINATION_FOTOS: Record<string, string> = {
  Frankrijk: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg/1280px-La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg',
  België: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Br%C3%BCgge_Blick_vom_Belfried_4.jpg/1280px-Br%C3%BCgge_Blick_vom_Belfried_4.jpg',
  'Zuid-Afrika': 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Stolov%C3%A1_hora_z_Milnerton_Rural%2C_Kapsk%C3%A9_M%C4%9Bsto%2C_Jihoafrick%C3%A1_republika_-_panoramio.jpg/1280px-Stolov%C3%A1_hora_z_Milnerton_Rural%2C_Kapsk%C3%A9_M%C4%9Bsto%2C_Jihoafrick%C3%A1_republika_-_panoramio.jpg',
  Marokko: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg/1280px-Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg',
  Botswana: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Cebras_de_Burchell_%28Equus_quagga_burchellii%29%2C_vista_a%C3%A9rea_del_delta_del_Okavango%2C_Botsuana%2C_2018-08-01%2C_DD_30.jpg/1280px-Cebras_de_Burchell_%28Equus_quagga_burchellii%29%2C_vista_a%C3%A9rea_del_delta_del_Okavango%2C_Botsuana%2C_2018-08-01%2C_DD_30.jpg',
  Malawi: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/Cape_McLear%2C_Malawi_%282498445835%29.jpg/1280px-Cape_McLear%2C_Malawi_%282498445835%29.jpg',
  Indonesië: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Broken_Bay%2C_Nusa_Penida.jpg/1280px-Broken_Bay%2C_Nusa_Penida.jpg',
  Nepal: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Phewa_lake%2C_Pokhara.jpg/1280px-Phewa_lake%2C_Pokhara.jpg',
};

// Ook herkenbare highlight-/landmarknamen verwijzen naar dezelfde gecureerde foto.
const CURATED_FOTO_LANDMARK: Record<string, string> = {
  Parijs: 'Frankrijk',
  Brugge: 'België',
  Tafelberg: 'Zuid-Afrika',
  'Tafelberg (Kaapstad)': 'Zuid-Afrika',
  Kaapstad: 'Zuid-Afrika',
  'Cape Town': 'Zuid-Afrika',
  Chefchaouen: 'Marokko',
  Okavango: 'Botswana',
  'Okavango Delta': 'Botswana',
  Okavangodelta: 'Botswana',
  'Cape Maclear': 'Malawi',
  'Lake Malawi': 'Malawi',
  'Meer Malawi': 'Malawi',
  'Nusa Penida': 'Indonesië',
  'Broken Bay': 'Indonesië',
  'Phewa Lake': 'Nepal',
  'Phewa-meer': 'Nepal',
  Pokhara: 'Nepal',
};

export function getCuratedDestinationFoto(naam: string): string | null {
  const key = String(naam || '').trim();
  if (!key) return null;
  const lower = key.toLowerCase();
  const direct = Object.keys(CURATED_DESTINATION_FOTOS).find((land) => land.toLowerCase() === lower);
  if (direct) return CURATED_DESTINATION_FOTOS[direct];
  const viaLandmark = Object.keys(CURATED_FOTO_LANDMARK).find((plek) => plek.toLowerCase() === lower);
  if (viaLandmark) return CURATED_DESTINATION_FOTOS[CURATED_FOTO_LANDMARK[viaLandmark]] || null;
  return null;
}

// Wikimedia staat alleen een vaste set miniatuurbreedtes toe (o.a. 320/640/800/1024/1280/1920);
// andere waarden (zoals 1600) geven een 400. Vraag daarom altijd een toegestane versie.
const TOEGESTANE_WIKI_BREEDTES = [320, 640, 800, 1024, 1280, 1920];

function kiesWikiBreedte(breedte: number): number {
  return TOEGESTANE_WIKI_BREEDTES.includes(breedte) ? breedte : breedte >= 1600 ? 1920 : 1280;
}

function vergrootWikimediaThumb(url: string, breedte = 1280): string {
  if (!/\/thumb\//.test(url)) return url;
  return url.replace(/\/(\d{2,4})px-/, `/${kiesWikiBreedte(breedte)}px-`);
}

export function normaliseerFotoUrl(url: unknown): string {
  if (typeof url !== 'string' || !url) return '';
  const genormaliseerd = /wikimedia\.org\/.*\/thumb\//i.test(url)
    ? url.replace(/\/(\d{2,4})px-/, (_match, breedte: string) => `/${kiesWikiBreedte(Number(breedte) || 1280)}px-`)
    : url;
  return normaliseerVeiligeFotoUrl(genormaliseerd);
}

function normaliseerVeiligeFotoUrl(url: unknown): string {
  if (typeof url !== 'string' || !url) return '';
  const waarde = url.trim();
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(waarde)) {
    return waarde.length <= 2_500_000 ? waarde : '';
  }
  if (waarde.startsWith('/')) {
    return !waarde.startsWith('//') && !/["'<>\s\\]/.test(waarde) ? waarde : '';
  }
  try {
    const parsed = new URL(waarde);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    const toegestaan = ['wikimedia.org', 'wikipedia.org', 'unsplash.com', 'pexels.com', 'pixabay.com'];
    return toegestaan.some((domein) => host === domein || host.endsWith(`.${domein}`)) ? waarde : '';
  } catch {
    return '';
  }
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
    let doelUrl = url;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && (parsed.hostname === 'wikipedia.org' || parsed.hostname.endsWith('.wikipedia.org'))) {
        doelUrl = `/api/media/wikipedia?url=${encodeURIComponent(url)}`;
      }
    } catch {
      /* gebruik originele url */
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    const res = await fetch(doelUrl, { signal: controller.signal, headers: { Accept: 'application/json' } });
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
  // Handmatig gecureerde foto's voor bekende bestemmingen gaan altijd voor.
  const curated = getCuratedDestinationFoto(destination);
  if (curated) return vergrootWikimediaThumb(curated, breedte);
  // Zoek anders een echte Wikipedia-foto van de specifieke natuur/stad-landmark
  // van de bestemming (LANDMARK_BY_DESTINATION), met filter tegen vlaggen/kaarten/personen.
  const wikiFoto = await fetchPlaceImage(destination, breedte);
  if (wikiFoto) return wikiFoto;
  // Alleen als Wikipedia geen geschikte foto oplevert, val terug op de gecureerde map.
  return getDestinationImage(destination);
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
  laadFotoCache();
  const naam = (place || '').trim();
  if (naam.length < 2) return null;
  const curated = getCuratedDestinationFoto(naam);
  if (curated) return vergrootWikimediaThumb(curated, 1920);
  const mapped = LANDMARK_BY_DESTINATION[naam];
  // Landmark in de cachesleutel: zo wint een nieuwe/verbeterde mapping direct
  // over een oud gecachet beeld van dezelfde plek.
  const key = `hero|${naam.toLowerCase()}|${(mapped || '').toLowerCase()}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;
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
  const resultaat = gevonden || getDestinationImage(naam);
  PLAATS_FOTO_CACHE.set(key, resultaat);
  if (gevonden) planFotoCacheOpslag();
  return resultaat;
}

// Cache voor plaats-/landmark-foto's (per locatienaam), zodat elke locatie
// maar één keer wordt opgezocht. Gebruikt voor dag- en highlight-afbeeldingen.
// Succesvolle foto's worden ook in localStorage bewaard (deelsessies delen de
// cache), en gelijktijdige aanvragen voor dezelfde plek delen één request.
const FOTO_CACHE_KEY = 'roadxplorer_foto_cache_v2';
const PLAATS_FOTO_CACHE = new Map<string, string | null>();
const PLAATS_FOTO_INFLIGHT = new Map<string, Promise<string | null>>();
let fotoCacheGeladen = false;
let fotoCacheOpslagTimer: ReturnType<typeof setTimeout> | null = null;

function laadFotoCache() {
  if (fotoCacheGeladen || typeof window === 'undefined') return;
  fotoCacheGeladen = true;
  try {
    const raw = window.localStorage.getItem(FOTO_CACHE_KEY);
    if (!raw) return;
    const opgeslagen = JSON.parse(raw);
    if (opgeslagen && typeof opgeslagen === 'object') {
      for (const [sleutel, waarde] of Object.entries(opgeslagen)) {
        if (typeof waarde === 'string' && waarde && !PLAATS_FOTO_CACHE.has(sleutel)) {
          PLAATS_FOTO_CACHE.set(sleutel, waarde);
        }
      }
    }
  } catch {
    // localStorage niet beschikbaar of corrupt: gewoon zonder persistente cache verder.
  }
}

function planFotoCacheOpslag() {
  if (typeof window === 'undefined') return;
  if (fotoCacheOpslagTimer) clearTimeout(fotoCacheOpslagTimer);
  fotoCacheOpslagTimer = setTimeout(() => {
    fotoCacheOpslagTimer = null;
    try {
      const object: Record<string, string> = {};
      const entries = Array.from(PLAATS_FOTO_CACHE.entries()).filter(([, v]) => typeof v === 'string' && v) as [string, string][];
      for (const [k, v] of entries.slice(-300)) object[k] = v;
      window.localStorage.setItem(FOTO_CACHE_KEY, JSON.stringify(object));
    } catch {
      // Quota of privacy-modus: cache is optioneel.
    }
  }, 300);
}

/** Zoekt een echte, scherpe foto van een plaats, streek of bezienswaardigheid. */
export async function fetchPlaceImage(place: string, breedte = 1280): Promise<string | null> {
  laadFotoCache();
  const naam = (place || '').trim();
  if (naam.length < 2) return null;

  const curated = getCuratedDestinationFoto(naam);
  if (curated) return vergrootWikimediaThumb(curated, breedte);

  const mapped = LANDMARK_BY_DESTINATION[naam];
  const key = `${naam.toLowerCase()}|${breedte}|${(mapped || '').toLowerCase()}`;
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;
  const lopend = PLAATS_FOTO_INFLIGHT.get(key);
  if (lopend) return lopend;

  const taak = (async (): Promise<string | null> => {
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
    if (gevonden) planFotoCacheOpslag();
    return gevonden;
  })();

  PLAATS_FOTO_INFLIGHT.set(key, taak);
  try {
    return await taak;
  } finally {
    PLAATS_FOTO_INFLIGHT.delete(key);
  }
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
  const curated = getCuratedDestinationFoto(naam);
  if (curated) return curated;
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
    'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1600&q=85',
  ],
  museum: [
    'https://images.unsplash.com/photo-1554907984-15263bfd63bd?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1600&q=85',
  ],
  gebouw: [
    'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1600&q=85',
    'https://images.unsplash.com/photo-1521401830884-6c03c1c87ba7?auto=format&fit=crop&w=1600&q=85',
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

// Leid een thema af uit de tekst van een dag: natuur, stad, museum of gebouw.
export function premiumThema(tekst: string): string {
  const t = (tekst || '').toLowerCase();
  if (/museum|musea|galerie|tentoonstelling|kunst|art\b/.test(t)) return 'museum';
  if (/kasteel|paleis|kathedraal|kerk|brug|gebouw|architectuur|toren|festung|slot|historisch|monument/.test(t)) return 'gebouw';
  if (/stad|city|dorp|markt|centrum/.test(t)) return 'stad';
  if (/natuur|landschap|wandel|berg|pas|top|gletsjer|hoogte|alpen|bos|woud|natuurpark|vallei|meer|plas|rivier|waterval/.test(t)) return 'natuur';
  return 'natuur';
}

/** Kiest een unieke premium foto uit de themapool zonder eerder gebruikte beelden. */
export function kiesUniekePremiumFoto(seed: string, gebruikt: Set<string>): string {
  const thema = premiumThema(seed);
  const kandidaten = [
    ...(PREMIUM_BEELDEN[thema] || []),
    ...Object.values(PREMIUM_BEELDEN).flat(),
  ];
  const keuze = kandidaten.find((url) => !gebruikt.has(url)) || premiumBeeld(seed, thema);
  gebruikt.add(keuze);
  return keuze;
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
  // Tijdelijke werkende natuur/stad-fallbacks totdat de Wikipedia-landmarkfoto van het land geladen is.
  NO: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=85',
  FR: CURATED_DESTINATION_FOTOS.Frankrijk,
  IT: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=85',
  ES: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=85',
  AT: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=600&q=85',
  DE: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=85',
  CH: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=600&q=85',
  HR: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=85',
  SE: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=600&q=85',
  DK: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=85',
  PT: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=85',
  BE: CURATED_DESTINATION_FOTOS.België,
  FI: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=600&q=85',
  IS: 'https://images.unsplash.com/photo-1476610182048-b716b8518aae?auto=format&fit=crop&w=600&q=85',
  IE: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=85',
  PL: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=85',
  CZ: 'https://images.unsplash.com/photo-1521401830884-6c03c1c87ba7?auto=format&fit=crop&w=600&q=85',
  HU: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=600&q=85',
  GR: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=600&q=85',
  TR: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=600&q=85',
  CA: 'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&w=600&q=85',
  US: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=85',
  BR: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=85',
  AR: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=600&q=85',
  CL: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=600&q=85',
  PE: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=85',
  CO: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=85',
  EC: 'https://images.unsplash.com/photo-1508193638397-1c4234db14d8?auto=format&fit=crop&w=600&q=85',
  AU: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=85',
  NZ: 'https://images.unsplash.com/photo-1469521669194-babb45599def?auto=format&fit=crop&w=600&q=85',
  ZA: CURATED_DESTINATION_FOTOS['Zuid-Afrika'],
  NA: 'https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?auto=format&fit=crop&w=600&q=85',
  MA: CURATED_DESTINATION_FOTOS.Marokko,
  EG: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=600&q=85',
  KE: 'https://images.unsplash.com/photo-1523805009345-7448845a9e53?auto=format&fit=crop&w=600&q=85',
  TZ: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=600&q=85',
  BW: CURATED_DESTINATION_FOTOS.Botswana,
  MW: CURATED_DESTINATION_FOTOS.Malawi,
  TH: 'https://images.unsplash.com/photo-1528181304800-259b04052508?auto=format&fit=crop&w=600&q=85',
  JP: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=85',
  IN: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=600&q=85',
  VN: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=85',
  ID: CURATED_DESTINATION_FOTOS.Indonesië,
  MY: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=85',
  LK: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=600&q=85',
  NP: CURATED_DESTINATION_FOTOS.Nepal,
};
