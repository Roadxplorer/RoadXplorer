import { getD1 } from '@/lib/cloudflare';
import { fetchOverpassJson } from '@/lib/overpass';
import { getCampingLinks } from '@/lib/campinglinks';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { type VerblijfType } from '@/lib/verblijf';

export type LodgingType = 'camping' | 'camperplaats' | 'hotel' | 'bnb' | 'vakantiehuis' | 'overig';

export interface LodgingOffer {
  id: string;
  provider: string;
  campaignId?: string | null;
  productId?: string | null;
  affiliateUrl: string;
  price?: number | null;
  currency?: string | null;
  imageUrl?: string | null;
  active: boolean;
}

export interface LodgingCandidate {
  id: string;
  naam: string;
  type: LodgingType;
  lat: number;
  lon: number;
  plaats?: string;
  regio?: string;
  land?: string;
  adres?: string;
  bron: 'tradetracker' | 'osm' | 'manual';
  beschrijving?: string;
  website?: string | null;
  imageUrl?: string | null;
  afstandKm?: number;
  afstandTotRouteKm?: number;
  dagNr?: number;
  offer?: LodgingOffer | null;
  /** Alleen gevuld voor TradeTracker-offers; OSM gebruikt nooit een directe boek-URL. */
  directUrl: string | null;
  zoekUrl: string;
  mapsUrl: string;
  boekbaar: boolean;
  attribution: '© OpenStreetMap contributors' | null;
  reden?: string;
  primair?: boolean;
}

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors' as const;

export function normaliseerLodgingNaam(naam: string): string {
  return String(naam || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^(camping|campingplaats|campsite|camp\s*ground|caravan\s*park|aire|stellplatz)\s+/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function afstandKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function puntSegmentAfstandKm(punt: [number, number], a: [number, number], b: [number, number]): number {
  // Projectie in lokale vlakbenadering (km) rond het eerste punt.
  const lat0 = (punt[0] * Math.PI) / 180;
  const kmPerLat = 111.32;
  const kmPerLon = 111.32 * Math.cos(lat0);
  const px = punt[1] * kmPerLon;
  const py = punt[0] * kmPerLat;
  const ax = a[1] * kmPerLon;
  const ay = a[0] * kmPerLat;
  const bx = b[1] * kmPerLon;
  const by = b[0] * kmPerLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lengteKwadraat = dx * dx + dy * dy;
  if (lengteKwadraat === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lengteKwadraat;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function afstandTotPolylineKm(lat: number, lon: number, polyline: Array<{ lat: number; lng: number }>): number {
  if (!Array.isArray(polyline) || polyline.length === 0) return Number.POSITIVE_INFINITY;
  const punten: Array<[number, number]> = polyline.map((p) => [Number(p.lat), Number(p.lng)]);
  if (punten.length === 1) return afstandKm(lat, lon, punten[0][0], punten[0][1]);
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < punten.length - 1; i += 1) {
    min = Math.min(min, puntSegmentAfstandKm([lat, lon], punten[i], punten[i + 1]));
  }
  return min;
}

export interface Bbox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export function berekenBbox(
  punten: Array<{ lat: number; lng: number }>,
  radiusKm: number
): Bbox | null {
  const geldig = (punten || []).filter((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng)));
  if (geldig.length === 0) return null;
  const latD = radiusKm / 110.57;
  const gemLat = geldig.reduce((s, p) => s + Number(p.lat), 0) / geldig.length;
  const lonD = radiusKm / Math.max(10, 111.32 * Math.cos((gemLat * Math.PI) / 180));
  return {
    minLat: Math.max(-90, Math.min(...geldig.map((p) => Number(p.lat))) - latD),
    maxLat: Math.min(90, Math.max(...geldig.map((p) => Number(p.lat))) + latD),
    minLon: Math.max(-180, Math.min(...geldig.map((p) => Number(p.lng))) - lonD),
    maxLon: Math.min(180, Math.max(...geldig.map((p) => Number(p.lng))) + lonD),
  };
}

function escSql(value: unknown): string {
  if (value == null || value === '') return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function mapType(raw: string): LodgingType {
  const t = String(raw || '').toLowerCase();
  if (t.includes('camperplaats') || t.includes('caravan')) return 'camperplaats';
  if (t.includes('vakantiehuis') || t.includes('chalet') || t.includes('villa')) return 'vakantiehuis';
  if (t.includes('bnb') || t.includes('b&b') || t.includes('guest')) return 'bnb';
  if (t.includes('hotel') || t.includes('hostel') || t.includes('apartment')) return 'hotel';
  return 'camping';
}

interface DbRow {
  id: string;
  name: string;
  normalized_name: string;
  type: string;
  lat: number;
  lon: number;
  city?: string | null;
  region?: string | null;
  country_code?: string | null;
  address?: string | null;
  website?: string | null;
  source: 'tradetracker' | 'osm' | 'manual';
  source_id?: string | null;
  osm_type?: string | null;
  osm_id?: string | null;
  description?: string | null;
  image_url?: string | null;
  offer_id?: string | null;
  offer_campaign_id?: string | null;
  offer_product_id?: string | null;
  offer_name?: string | null;
  affiliate_url?: string | null;
  offer_price?: number | null;
  offer_currency?: string | null;
  offer_image?: string | null;
}

function maakLinks(naam: string, plaats: string, type: LodgingType, bron: string, website?: string | null, offerUrl?: string | null) {
  if (bron === 'tradetracker' && offerUrl) {
    return {
      directUrl: offerUrl,
      zoekUrl: offerUrl,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([naam, plaats].filter(Boolean).join(' '))}`,
      boekbaar: true,
    };
  }
  if (type === 'camping' || type === 'camperplaats') {
    const links = getCampingLinks(naam, plaats, website || null);
    return links;
  }
  return getVerblijfLinks(naam, plaats, type as VerblijfType, website || null);
}

function dbRowNaarKandidaat(row: DbRow): LodgingCandidate {
  const type = mapType(row.type);
  const plaats = String(row.city || row.region || '').trim();
  const naam = String(row.name || '').trim();
  const offerUrl = row.offer_id && row.affiliate_url ? row.affiliate_url : null;
  const links = maakLinks(naam, plaats, type, row.source, row.website, offerUrl);
  return {
    id: row.id,
    naam,
    type,
    lat: Number(row.lat),
    lon: Number(row.lon),
    plaats: plaats || undefined,
    regio: row.region || undefined,
    land: row.country_code || undefined,
    adres: row.address || undefined,
    bron: row.source,
    beschrijving: row.description || undefined,
    website: row.website || null,
    imageUrl: row.offer_image || row.image_url || null,
    offer: row.offer_id && row.affiliate_url
      ? {
          id: row.offer_id,
          provider: 'tradetracker',
          campaignId: row.offer_campaign_id,
          productId: row.offer_product_id,
          affiliateUrl: row.affiliate_url,
          price: row.offer_price ?? null,
          currency: row.offer_currency ?? null,
          imageUrl: row.offer_image ?? null,
          active: true,
        }
      : null,
    directUrl: row.source === 'tradetracker' ? links.directUrl : null,
    zoekUrl: links.zoekUrl,
    mapsUrl: links.mapsUrl,
    boekbaar: row.source === 'tradetracker' ? links.boekbaar : false,
    attribution: row.source === 'osm' ? OSM_ATTRIBUTION : null,
  };
}

async function haalDbKandidaten(bbox: Bbox, types: LodgingType[]): Promise<LodgingCandidate[]> {
  const db = getD1();
  const typeLijst = types.length > 0 ? types : (['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis'] as LodgingType[]);
  const placeholders = typeLijst.map(() => '?').join(', ');
  const res = await db
    .prepare(
      `SELECT c.id, c.name, c.normalized_name, c.type, c.lat, c.lon, c.city, c.region, c.country_code,
              c.address, c.website, c.source, c.source_id, c.osm_type, c.osm_id, c.description, c.image_url,
              o.id AS offer_id, o.campaign_id AS offer_campaign_id, o.product_id AS offer_product_id,
              o.offer_name, o.affiliate_url, o.price AS offer_price, o.currency AS offer_currency, o.image_url AS offer_image
       FROM campsites c
       LEFT JOIN affiliate_offers o ON o.id = (
         SELECT o2.id FROM affiliate_offers o2
         WHERE o2.campsite_id = c.id AND o2.active = 1
         ORDER BY (o2.price IS NULL), o2.price ASC, o2.last_seen_at DESC
         LIMIT 1
       )
       WHERE c.lat BETWEEN ? AND ? AND c.lon BETWEEN ? AND ? AND c.type IN (${placeholders})
       LIMIT 600`
    )
    .bind(bbox.minLat, bbox.maxLat, bbox.minLon, bbox.maxLon, ...typeLijst)
    .all<DbRow>();
  return (res.results || []).map(dbRowNaarKandidaat);
}

function dedupeKandidaten(lijst: LodgingCandidate[]): LodgingCandidate[] {
  const out: LodgingCandidate[] = [];
  const sorted = [...lijst].sort((a, b) => {
    const bronScore = (c: LodgingCandidate) => (c.bron === 'tradetracker' ? 0 : c.bron === 'osm' ? 1 : 2);
    return bronScore(a) - bronScore(b) || (a.afstandKm ?? Infinity) - (b.afstandKm ?? Infinity);
  });
  for (const k of sorted) {
    const norm = normaliseerLodgingNaam(k.naam);
    const match = out.find((b) => {
      if (afstandKm(k.lat, k.lon, b.lat, b.lon) > 0.25) return false;
      return normaliseerLodgingNaam(b.naam) === norm;
    });
    if (match) {
      if (!match.offer && k.offer) {
        match.offer = k.offer;
        match.directUrl = k.directUrl;
        match.zoekUrl = k.zoekUrl;
        match.boekbaar = k.boekbaar;
        match.bron = k.bron;
      }
      continue;
    }
    out.push(k);
  }
  return out;
}

function ensureBboxKey(bbox: Bbox, types: LodgingType[]): string {
  return `${types.slice().sort().join(',')}|${bbox.minLat.toFixed(2)}|${bbox.maxLat.toFixed(2)}|${bbox.minLon.toFixed(2)}|${bbox.maxLon.toFixed(2)}`;
}

function osmTypeNaarLodging(tags: Record<string, any>): LodgingType {
  const tourism = String(tags?.tourism || '').toLowerCase();
  if (tourism === 'camp_site') return 'camping';
  if (tourism === 'caravan_site') return 'camperplaats';
  if (tourism === 'guest_house' || tourism === 'bed_and_breakfast') return 'bnb';
  if (tourism === 'apartment' || tourism === 'chalet' || tourism === 'holiday_cottage' || tourism === 'villa') return 'vakantiehuis';
  return 'hotel';
}

async function upsertOsmCampsite(k: LodgingCandidate, osmType: string, osmId: number): Promise<void> {
  const db = getD1();
  const nu = new Date().toISOString();
  const sourceId = `osm:${osmType}/${osmId}`;
  await db
    .prepare(
      `INSERT INTO campsites (id, name, normalized_name, type, lat, lon, address, city, region, country_code, website, source, source_id, osm_type, osm_id, description, image_url, created_at, updated_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'osm', ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(source, source_id) WHERE source_id IS NOT NULL DO UPDATE SET
         name = excluded.name, normalized_name = excluded.normalized_name, type = excluded.type,
         lat = excluded.lat, lon = excluded.lon, city = COALESCE(excluded.city, campsites.city),
         website = COALESCE(excluded.website, campsites.website),
         updated_at = excluded.updated_at, last_seen_at = excluded.last_seen_at`
    )
    .bind(
      k.id, k.naam, normaliseerLodgingNaam(k.naam), k.type, k.lat, k.lon, k.adres || null, k.plaats || null,
      k.regio || null, k.land || null, k.website || null, sourceId, osmType, String(osmId),
      k.beschrijving || null, k.imageUrl || null, nu, nu, nu
    )
    .run();
}

async function haalOsmFallback(
  bbox: Bbox,
  types: LodgingType[],
  bestaande: LodgingCandidate[]
): Promise<LodgingCandidate[]> {
  const db = getD1();
  const key = ensureBboxKey(bbox, types);
  const now = new Date();
  try {
    const cache = await db.prepare('SELECT expires_at FROM osm_bbox_cache WHERE bbox_key = ?').bind(key).first<{ expires_at: string }>();
    if (cache && new Date(cache.expires_at).getTime() > now.getTime()) {
      return [];
    }
  } catch {
    /* cachetabel kan nog leeg zijn */
  }

  const filters: string[] = [];
  if (types.includes('camping')) filters.push('nwr["tourism"="camp_site"]');
  if (types.includes('camperplaats')) filters.push('nwr["tourism"="caravan_site"]');
  if (types.includes('hotel')) filters.push('nwr["tourism"="hotel"]');
  if (types.includes('bnb')) filters.push('nwr["tourism"~"^(guest_house|bed_and_breakfast)$"]');
  if (types.includes('vakantiehuis')) filters.push('nwr["tourism"~"^(apartment|chalet|holiday_cottage|villa)$"]');
  if (filters.length === 0) return [];

  const bboxString = `${bbox.minLat.toFixed(6)},${bbox.minLon.toFixed(6)},${bbox.maxLat.toFixed(6)},${bbox.maxLon.toFixed(6)}`;
  const query = `[out:json][timeout:25];(${filters.map((f) => `${f}(${bboxString});`).join('')});out center tags;`;
  try {
    const data = await fetchOverpassJson(query, 25_000);
    if (!data) throw new Error('Overpass niet bereikbaar');
    const kandidaten: LodgingCandidate[] = [];
    const writes: Promise<void>[] = [];
    for (const el of Array.isArray(data?.elements) ? data.elements : []) {
      const tags: Record<string, any> = el?.tags || {};
      const naam = String(tags.name || '').trim();
      const lat = Number(el?.lat ?? el?.center?.lat);
      const lon = Number(el?.lon ?? el?.center?.lon);
      if (!naam || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const type = osmTypeNaarLodging(tags);
      const plaats = String(tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || '').trim();
      const adres = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ').trim();
      const k: LodgingCandidate = {
        id: `osm_${el.type || 'node'}_${el.id}`,
        naam,
        type,
        lat,
        lon,
        plaats: plaats || undefined,
        adres: adres || undefined,
        regio: tags['addr:state'] || undefined,
        land: tags['addr:country'] || undefined,
        bron: 'osm',
        website: tags.website || tags['contact:website'] || null,
        imageUrl: tags.image || null,
        directUrl: null,
        zoekUrl: '',
        mapsUrl: '',
        boekbaar: false,
        attribution: OSM_ATTRIBUTION,
      };
      const links = maakLinks(k.naam, k.plaats || '', k.type, 'osm', k.website, null);
      k.zoekUrl = links.zoekUrl;
      k.mapsUrl = links.mapsUrl;
      // Niet opslaan als er al een TradeTracker-camping op dezelfde plek bestaat.
      const tradeMatch = bestaande.some((b) => b.bron === 'tradetracker'
        && afstandKm(k.lat, k.lon, b.lat, b.lon) <= 0.25
        && normaliseerLodgingNaam(b.naam) === normaliseerLodgingNaam(k.naam));
      if (tradeMatch) continue;
      kandidaten.push(k);
      writes.push(upsertOsmCampsite(k, el.type || 'node', el.id).catch(() => {}));
    }
    await Promise.all(writes.slice(0, 100));
    const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    await db
      .prepare(`INSERT INTO osm_bbox_cache (bbox_key, fetched_at, expires_at, result_count) VALUES (?, ?, ?, ?)
                ON CONFLICT(bbox_key) DO UPDATE SET fetched_at = excluded.fetched_at, expires_at = excluded.expires_at, result_count = excluded.result_count`)
      .bind(key, now.toISOString(), expires, kandidaten.length)
      .run()
      .catch(() => {});
    return kandidaten;
  } catch {
    return [];
  }
}

export interface LodgingZoekParams {
  routePunten?: Array<{ lat: number; lng: number }>;
  dagEindpunten?: Array<{ lat: number; lng: number }>;
  dagNr?: number;
  types?: LodgingType[];
  /** Maximale afstand tot het dag-eindpunt (km). */
  maxAfstandDagKm?: number;
  /** Maximale afstand tot de route-corridor (km). */
  maxAfstandRouteKm?: number;
  maxKandidaten?: number;
  /** Minimale hoeveelheid voordat OSM-fallback wordt gebruikt. */
  minKandidaten?: number;
}

/**
 * Zoek echte overnachtingskandidaten: eerst D1/TradeTracker via bbox + exacte
 * afstandsfilter, daarna OSM/Overpass als fallback voor gaten en andere types.
 */
export async function haalLodgingKandidaten(params: LodgingZoekParams): Promise<LodgingCandidate[]> {
  const types: LodgingType[] = params.types && params.types.length > 0
    ? params.types
    : ['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis'];
  const maxDag = params.maxAfstandDagKm ?? 20;
  const maxRoute = params.maxAfstandRouteKm ?? 25;
  const maxKandidaten = Math.min(60, Math.max(5, params.maxKandidaten ?? 30));
  const minKandidaten = params.minKandidaten ?? 8;
  const routePunten = (params.routePunten || []).filter((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng)));
  const dagPunten = (params.dagEindpunten || []).filter((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng)));
  const basisPunten = dagPunten.length > 0 ? dagPunten : routePunten;
  const bbox = berekenBbox(basisPunten, Math.max(maxDag, maxRoute));
  if (!bbox) return [];

  const bboxVoorDb = routePunten.length > 1
    ? berekenBbox(routePunten, maxRoute) || bbox
    : bbox;

  let kandidaten = await haalDbKandidaten(bboxVoorDb, types).catch(() => []);
  kandidaten = kandidaten.map((k) => ({
    ...k,
    afstandKm: dagPunten.length > 0
      ? Math.min(...dagPunten.map((p) => afstandKm(k.lat, k.lon, p.lat, p.lng)))
      : undefined,
    afstandTotRouteKm: routePunten.length > 1
      ? afstandTotPolylineKm(k.lat, k.lon, routePunten as Array<{ lat: number; lng: number }>)
      : undefined,
    dagNr: params.dagNr,
  })).filter((k) => {
    if (dagPunten.length > 0 && k.afstandKm !== undefined && k.afstandKm > maxDag) return false;
    if (routePunten.length > 1 && k.afstandTotRouteKm !== undefined && k.afstandTotRouteKm > maxRoute) return false;
    return true;
  });

  kandidaten = dedupeKandidaten(kandidaten);

  const heeftCamping = types.some((t) => t === 'camping' || t === 'camperplaats');
  const heeftAnder = types.some((t) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis');
  const moetFallback = kandidaten.length < minKandidaten || (heeftAnder && !kandidaten.some((k) => k.type !== 'camping' && k.type !== 'camperplaats'));
  if (moetFallback) {
    const osm = await haalOsmFallback(bbox, types, kandidaten);
    if (osm.length > 0) {
      const verrijktOsm = osm.map((k) => ({
        ...k,
        afstandKm: dagPunten.length > 0
          ? Math.min(...dagPunten.map((p) => afstandKm(k.lat, k.lon, p.lat, p.lng)))
          : undefined,
        afstandTotRouteKm: routePunten.length > 1
          ? afstandTotPolylineKm(k.lat, k.lon, routePunten as Array<{ lat: number; lng: number }>)
          : undefined,
        dagNr: params.dagNr,
      })).filter((k) => {
        if (dagPunten.length > 0 && k.afstandKm !== undefined && k.afstandKm > maxDag) return false;
        if (routePunten.length > 1 && k.afstandTotRouteKm !== undefined && k.afstandTotRouteKm > maxRoute) return false;
        return true;
      });
      kandidaten = dedupeKandidaten([...kandidaten, ...verrijktOsm]);
    }
  }

  const gevraagdeTypes = new Set(types);
  const typeScore = (k: LodgingCandidate) => (gevraagdeTypes.has(k.type) ? 0 : 1);
  const bronScore = (k: LodgingCandidate) => (k.bron === 'tradetracker' && k.offer ? 0 : k.bron === 'tradetracker' ? 1 : 2);
  return kandidaten
    .sort((a, b) => {
      if (typeScore(a) !== typeScore(b)) return typeScore(a) - typeScore(b);
      if ((a.afstandKm ?? 9999) !== (b.afstandKm ?? 9999)) return (a.afstandKm ?? 9999) - (b.afstandKm ?? 9999);
      if (bronScore(a) !== bronScore(b)) return bronScore(a) - bronScore(b);
      return a.naam.localeCompare(b.naam, 'nl');
    })
    .slice(0, maxKandidaten);
}

export function formatteerKandidaatVoorPrompt(k: LodgingCandidate): Record<string, unknown> {
  return {
    kandidaatId: k.id,
    naam: k.naam,
    type: k.type,
    plaats: k.plaats || '',
    bron: k.bron,
    afstandKm: typeof k.afstandKm === 'number' ? Number(k.afstandKm.toFixed(1)) : null,
    prijs: k.offer?.price ?? null,
    valuta: k.offer?.currency ?? null,
  };
}

export { escSql };
