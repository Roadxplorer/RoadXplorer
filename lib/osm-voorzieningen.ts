import { getD1 } from '@/lib/cloudflare';
import { fetchOverpassJson } from '@/lib/overpass';
import type { Reisvoorziening, ReisvoorzieningType } from '@/app/reisplanner/reisvoorzieningen';

type Punt = { lat: number; lng: number };

interface OsmVoorzieningenOpties {
  /** Extra punten waar sowieso naar ferries/veerhavens gezocht moet worden. */
  extraFerryPunten?: Punt[];
  maxPunten?: number;
}

const AARD_RADIUS_KM = 6371;
const MAX_PUNTEN_PER_OVERPASS_CALL = 5;

function tekst(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function afstandKm(a: Punt, b: Punt): number {
  const rad = (graden: number) => (graden * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * AARD_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function geldigePunten(punten: Punt[] | undefined): Punt[] {
  return (punten || [])
    .map((p) => ({ lat: Number(p?.lat), lng: Number(p?.lng) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180);
}

function ontdubbelPunten(punten: Punt[], minAfstandKm = 1.5): Punt[] {
  const resultaat: Punt[] = [];
  for (const punt of punten) {
    if (resultaat.some((bestaand) => afstandKm(bestaand, punt) < minAfstandKm)) continue;
    resultaat.push(punt);
  }
  return resultaat;
}

/**
 * Kies punten verspreid langs de (geordende) route. Als de volledige
 * routegeometrie is meegegeven, worden punten op de route geïnterpoleerd;
 * anders worden de opgegeven waypoints/etappes gebruikt.
 */
function kiesRoutePunten(punten: Punt[], maxPunten: number): Punt[] {
  const uniek = ontdubbelPunten(punten, 0.2);
  if (uniek.length <= 1) return uniek.slice(0, maxPunten);

  const segmenten: Array<{ a: Punt; b: Punt; vanaf: number; lengte: number }> = [];
  let totaal = 0;
  for (let i = 1; i < uniek.length; i += 1) {
    const lengte = afstandKm(uniek[i - 1], uniek[i]);
    segmenten.push({ a: uniek[i - 1], b: uniek[i], vanaf: totaal, lengte });
    totaal += lengte;
  }
  if (totaal < 1 || segmenten.length === 0) return uniek.slice(0, maxPunten);

  // Maximaal ongeveer 100 km tussen twee zoekpunten, met een harde bovengrens.
  const aantal = Math.max(2, Math.min(maxPunten, Math.ceil(totaal / 100) + 1));
  const resultaat: Punt[] = [];
  let segIdx = 0;
  for (let i = 0; i < aantal; i += 1) {
    const doel = aantal === 1 ? 0 : (totaal * i) / (aantal - 1);
    while (segIdx < segmenten.length - 1 && doel > segmenten[segIdx].vanaf + segmenten[segIdx].lengte) {
      segIdx += 1;
    }
    const seg = segmenten[segIdx];
    const t = seg.lengte > 0 ? Math.min(1, Math.max(0, (doel - seg.vanaf) / seg.lengte)) : 0;
    resultaat.push({
      lat: seg.a.lat + (seg.b.lat - seg.a.lat) * t,
      lng: seg.a.lng + (seg.b.lng - seg.a.lng) * t,
    });
  }
  return ontdubbelPunten(resultaat, 0.5);
}

function bboxVoorPunt(punt: Punt, radiusKm: number): { bbox: string; key: string } {
  const lat = Number(punt.lat.toFixed(2));
  const lng = Number(punt.lng.toFixed(2));
  const latDelta = radiusKm / 110.57;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lonDelta = radiusKm / (111.32 * cosLat);
  const latMin = lat - latDelta;
  const latMax = lat + latDelta;
  const lonMin = lng - lonDelta;
  const lonMax = lng + lonDelta;
  return {
    bbox: `${latMin.toFixed(4)},${lonMin.toFixed(4)},${latMax.toFixed(4)},${lonMax.toFixed(4)}`,
    key: `${lat.toFixed(2)},${lng.toFixed(2)}`,
  };
}

function geldigeWebsite(value: unknown): string | undefined {
  const raw = tekst(value).split(';')[0]?.trim();
  if (!raw) return undefined;
  const metProtocol = /^https?:\/\//i.test(raw)
    ? raw
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(raw)
      ? `https://${raw}`
      : '';
  if (!metProtocol) return undefined;
  try {
    const url = new URL(metProtocol);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function leesOsmElementen(elements: unknown): Reisvoorziening[] {
  const items: Reisvoorziening[] = [];
  const gezien = new Set<string>();
  const ferrySleutels = new Set<string>();
  const aantallen: Record<ReisvoorzieningType, number> = {
    ferry: 0,
    tankstation: 0,
    supermarkt: 0,
    camping: 0,
    camperplaats: 0,
  };
  let ferryRoutes = 0;
  let ferryTerminals = 0;

  // Overpass levert nodes vaak vóór ways/relations. Sorteer daarom eerst op
  // relevantie, zodat ferryroutes en tankstations niet wegvallen achter een
  // grote hoeveelheid ferry-terminals of supermarkten.
  const prioriteit = (el: any): number => {
    const tags = el?.tags && typeof el.tags === 'object' ? el.tags : {};
    const route = tekst(tags.route).toLowerCase();
    const amenity = tekst(tags.amenity).toLowerCase();
    const shop = tekst(tags.shop).toLowerCase();
    if (route === 'ferry') return 0;
    if (amenity === 'fuel') return 1;
    if (shop === 'supermarket') return 2;
    if (amenity === 'ferry_terminal') return 3;
    return 4;
  };
  const gesorteerdeElementen = (Array.isArray(elements) ? [...elements] : [])
    .filter((el) => el && typeof el === 'object')
    .sort((a, b) => prioriteit(a) - prioriteit(b))
    .slice(0, 1200);

  for (const el of gesorteerdeElementen) {
    const element = el as Record<string, any>;
    const tags: Record<string, unknown> = element.tags && typeof element.tags === 'object' ? element.tags : {};
    const tag = (naam: string) => tekst(tags[naam]);
    const lat = Number(element.lat ?? element.center?.lat);
    const lng = Number(element.lon ?? element.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const isFerryRoute = tag('route').toLowerCase() === 'ferry';
    const isFerryTerminal = tag('amenity').toLowerCase() === 'ferry_terminal';
    const isFerry = isFerryRoute || isFerryTerminal;
    const isFuel = tag('amenity').toLowerCase() === 'fuel';
    const isSupermarkt = tag('shop').toLowerCase() === 'supermarket';
    if (!isFerry && !isFuel && !isSupermarkt) continue;
    // Voetgangers-/fietsveerboten zijn niet bruikbaar voor een camper.
    if (isFerryRoute && ['motor_vehicle', 'motorcar', 'vehicle'].some((sleutel) => tag(sleutel).toLowerCase() === 'no')) {
      continue;
    }

    const type: ReisvoorzieningType = isFerry ? 'ferry' : isFuel ? 'tankstation' : 'supermarkt';
    if (type === 'tankstation' && aantallen.tankstation >= 18) continue;
    if (type === 'supermarkt' && aantallen.supermarkt >= 14) continue;
    if (isFerryRoute && ferryRoutes >= 10) continue;
    if (isFerryTerminal && ferryTerminals >= 8) continue;

    const operator = tag('operator') || tag('brand');
    const brand = tag('brand');
    const from = tag('from') || tag('ferry:from') || tag('route:from');
    const to = tag('to') || tag('ferry:to') || tag('route:to');
    const plaats = tag('addr:city') || tag('addr:town') || tag('addr:village') || tag('addr:suburb');

    let naam = tag('name') || (isFerryRoute ? tag('ref') : '');
    if (!naam && isFerryRoute) {
      const routeNaam = [from, to].filter(Boolean).join(' – ');
      naam = routeNaam || (operator ? `Veerboot ${operator}` : '');
    }
    if (!naam && isFerryTerminal) {
      naam = operator ? `Veerterminal ${operator}` : 'Veerterminal';
    }
    if (!naam) naam = isFuel ? brand || operator || 'Tankstation' : brand || operator || 'Supermarkt';
    if (!naam) continue;
    if (isFerry && !tag('name') && !operator && !from && !to && !isFerryTerminal) continue;

    if (isFerry) {
      const ferrySleutel = isFerryTerminal
        ? `terminal|${naam.toLowerCase()}|${operator.toLowerCase()}|${lat.toFixed(2)}|${lng.toFixed(2)}`
        : `route|${naam.toLowerCase()}|${operator.toLowerCase()}|${from.toLowerCase()}|${to.toLowerCase()}`;
      if (ferrySleutels.has(ferrySleutel)) continue;
      ferrySleutels.add(ferrySleutel);
    }

    const typeSlug = type;
    const id = `osm-${typeSlug}-${element.type || 'node'}-${element.id}`;
    if (gezien.has(id)) continue;
    gezien.add(id);

    const website = geldigeWebsite(tag('website') || tag('contact:website') || tag('url'));
    const delen: string[] = [];
    if (isFerry) {
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (from || to) delen.push(`Route: ${[from, to].filter(Boolean).join(' → ')}`);
      if (tag('duration')) delen.push(`Vaartijd: ${tag('duration')}`);
      if (isFerryTerminal) delen.push('Veerterminal / opstapplaats');
    } else {
      const merk = brand || operator;
      if (merk && merk !== naam) delen.push(merk);
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
      const straat = tag('addr:street');
      if (straat) delen.push(`${straat} ${tag('addr:housenumber')}`.trim());
    }

    items.push({
      id,
      type,
      naam,
      lat,
      lng,
      ...(plaats ? { plaats } : {}),
      ...(delen.length > 0 ? { beschrijving: delen.join(' • ') } : {}),
      ...(website ? { website } : {}),
      ...(operator ? { operator } : {}),
    });
    if (isFerryRoute) ferryRoutes += 1;
    if (isFerryTerminal) ferryTerminals += 1;
    aantallen[type] += 1;
  }

  return items;
}

async function haalGroepVoorzieningen(
  punten: Punt[],
  radiusKm: number,
  db: ReturnType<typeof getD1>
): Promise<Reisvoorziening[]> {
  const bboxes = punten.map((p) => bboxVoorPunt(p, radiusKm));
  const cacheKey = `osm:voorzieningen:v3:${radiusKm}:${bboxes.map((b) => b.key).join('|')}`;
  const nu = Date.now();

  try {
    const cached = await db
      .prepare('SELECT payload, expires_at FROM media_cache WHERE cache_key = ?')
      .bind(cacheKey)
      .first<{ payload: string; expires_at: string }>();
    if (cached && new Date(cached.expires_at).getTime() > nu) {
      const parsed = JSON.parse(cached.payload);
      if (Array.isArray(parsed)) return parsed as Reisvoorziening[];
    }
  } catch {
    /* cache miss */
  }

  const regels: string[] = [];
  for (const { bbox } of bboxes) {
    regels.push(`nwr["amenity"="fuel"](${bbox});`);
    regels.push(`nwr["shop"="supermarket"](${bbox});`);
    regels.push(`nwr["route"="ferry"](${bbox});`);
    regels.push(`nwr["amenity"="ferry_terminal"](${bbox});`);
  }
  const query = `[out:json][timeout:20];(${regels.join('')});out center tags;`;

  try {
    const data = await fetchOverpassJson(query, 18_000);
    if (!data) return [];
    const items = leesOsmElementen(data?.elements);
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await db
      .prepare(`INSERT INTO media_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`)
      .bind(cacheKey, JSON.stringify(items), expires)
      .run()
      .catch(() => {});
    return items;
  } catch {
    return [];
  }
}

/**
 * Haal tankstations, supermarkten en ferryverbindingen uit OSM/Overpass.
 * De route wordt in kleine groepen rond routepunten bevraagd (geen enorme
 * landelijke bbox die Overpass laat time-outen) en resultaten worden in D1
 * `media_cache` gecachet.
 */
export async function haalOsmVoorzieningen(
  punten: Array<{ lat: number; lng: number }>,
  radiusKm = 12,
  opties: OsmVoorzieningenOpties = {}
): Promise<Reisvoorziening[]> {
  const basis = geldigePunten(punten);
  const extra = geldigePunten(opties.extraFerryPunten);
  if (basis.length === 0 && extra.length === 0) return [];

  const routePunten = kiesRoutePunten(basis, Math.max(2, opties.maxPunten || 20));
  const allePunten = ontdubbelPunten([...routePunten, ...extra], 2).slice(0, 25);
  if (allePunten.length === 0) return [];

  const groepen: Punt[][] = [];
  for (let i = 0; i < allePunten.length; i += MAX_PUNTEN_PER_OVERPASS_CALL) {
    groepen.push(allePunten.slice(i, i + MAX_PUNTEN_PER_OVERPASS_CALL));
  }

  const db = getD1();
  const resultaten = await Promise.all(
    groepen.map((groep) => haalGroepVoorzieningen(groep, radiusKm, db))
  );

  const out: Reisvoorziening[] = [];
  const gezienIds = new Set<string>();
  const gezienFerry = new Set<string>();
  const maxima: Record<ReisvoorzieningType, number> = {
    ferry: 45,
    tankstation: 90,
    supermarkt: 65,
    camping: 0,
    camperplaats: 0,
  };
  const tellers: Record<ReisvoorzieningType, number> = {
    ferry: 0,
    tankstation: 0,
    supermarkt: 0,
    camping: 0,
    camperplaats: 0,
  };

  for (const items of resultaten) {
    for (const v of items) {
      if (gezienIds.has(v.id)) continue;
      if (tellers[v.type] >= maxima[v.type]) continue;
      if (v.type === 'ferry') {
        const isTerminal = (v.beschrijving || '').includes('Veerterminal');
        const sleutel = isTerminal
          ? `terminal|${v.naam.toLowerCase()}|${(v.operator || '').toLowerCase()}|${v.lat.toFixed(1)}|${v.lng.toFixed(1)}`
          : `route|${v.naam.toLowerCase()}|${(v.operator || '').toLowerCase()}`;
        if (gezienFerry.has(sleutel)) continue;
        gezienFerry.add(sleutel);
      }
      gezienIds.add(v.id);
      tellers[v.type] += 1;
      out.push(v);
    }
  }

  return out;
}
