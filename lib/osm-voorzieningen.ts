import { getD1 } from '@/lib/cloudflare';
import { fetchOverpassJson } from '@/lib/overpass';
import { isGeplandeFerry, type FerryPlanHint } from '@/app/reisplanner/ferry-match';
import type { Reisvoorziening, ReisvoorzieningType } from '@/app/reisplanner/reisvoorzieningen';

type Punt = { lat: number; lng: number };

interface OsmVoorzieningenOpties {
  /** Extra punten waar sowieso naar ferries/veerhavens gezocht moet worden. */
  extraFerryPunten?: Punt[];
  maxPunten?: number;
  ferryHints?: FerryPlanHint[];
  /** Gratis legale overnachtingsplekken (tourism=caravan_site/camp_site met fee=no) meenemen. */
  includeGratisOvernachten?: boolean;
  /** Sanitaire dumpstations voor campers/caravans meenemen. */
  includeDumpstations?: boolean;
  /** Openbare toiletten langs de route meenemen. */
  includeToilets?: boolean;
  /** Openbare parkeerplaatsen (met camper/caravan-tagmarkering) meenemen. */
  includeParking?: boolean;
  /** Parkeergarages (multi-storey/underground) meenemen; alleen bij expliciete auto-keuze. */
  parkeergaragesToegestaan?: boolean;
  /** Vertrekpunt; praktische voorzieningen te dicht bij het vertrek worden overgeslagen. */
  vertrekPunt?: Punt;
  minAfstandVertrekKm?: number;
}

interface OsmKandidaat {
  item: Reisvoorziening;
  isFerryRoute: boolean;
  isFerryTerminal: boolean;
  puntIdx: number;
  afstand: number;
}

const AARD_RADIUS_KM = 6371;
const MAX_PUNTEN_PER_OVERPASS_CALL = 5;
const MAX_PARALLELE_OVERPASS_CALLS = 2;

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

  const aantal = Math.max(2, Math.min(maxPunten, Math.ceil(totaal / 75) + 1));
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

function dichtstbijzijndePunt(lat: number, lng: number, punten: Punt[]): { idx: number; afstand: number } {
  let idx = 0;
  let afstand = Number.POSITIVE_INFINITY;
  punten.forEach((punt, index) => {
    const d = afstandKm({ lat, lng }, punt);
    if (d < afstand) {
      afstand = d;
      idx = index;
    }
  });
  return { idx, afstand: Number.isFinite(afstand) ? afstand : 0 };
}

function leesOsmElementen(
  elements: unknown,
  punten: Punt[],
  ferryHints: FerryPlanHint[],
  includeGratisOvernachten: boolean,
  includeDumpstations: boolean,
  includeToilets: boolean,
  includeParking: boolean,
  parkeergaragesToegestaan: boolean
): Reisvoorziening[] {
  const kandidaten: OsmKandidaat[] = [];
  const gezienIds = new Set<string>();
  const ferrySleutels = new Set<string>();
  const includeFerries = ferryHints.length > 0;

  for (const el of Array.isArray(elements) ? elements : []) {
    if (!el || typeof el !== 'object') continue;
    const element = el as Record<string, unknown>;
    const tags: Record<string, unknown> = element.tags && typeof element.tags === 'object'
      ? element.tags as Record<string, unknown>
      : {};
    const center = element.center && typeof element.center === 'object'
      ? element.center as Record<string, unknown>
      : null;
    const tag = (naam: string) => tekst(tags[naam]);
    const lat = Number(element.lat ?? center?.lat);
    const lng = Number(element.lon ?? center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

    const amenity = tag('amenity').toLowerCase();
    const tourism = tag('tourism').toLowerCase();
    const access = tag('access').toLowerCase();
    const feeWaarde = (tag('fee') || tag('charge')).toLowerCase();
    const isFerryRoute = tag('route').toLowerCase() === 'ferry';
    const isFerryTerminal = amenity === 'ferry_terminal';
    const isFerry = isFerryRoute || isFerryTerminal;
    const idBestaand = element.id !== undefined && element.id !== null && String(element.id).trim() !== '';
    const locatieOnzeker = /(location|locatie|exact|unknown|onbekend|approximate|benader)/i.test(tag('fixme'));
    const isFuel = amenity === 'fuel' && idBestaand && !locatieOnzeker;
    const isSupermarkt = tag('shop').toLowerCase() === 'supermarket' && idBestaand && !locatieOnzeker;
    const isDumpstation = amenity === 'sanitary_dump_station'
      && tag('fixme') === ''
      && idBestaand;
    const isGratisOvernachten = includeGratisOvernachten
      && (tourism === 'caravan_site' || tourism === 'camp_site')
      && idBestaand
      && !locatieOnzeker
      && /^(no|0|false)$/.test(feeWaarde);
    const isToilet = includeToilets
      && amenity === 'toilets'
      && !['private', 'no', 'customers'].includes(access)
      && tag('fixme') === ''
      && idBestaand;
    const parkingType = tag('parking').toLowerCase();
    const isParking = includeParking
      && amenity === 'parking'
      && !['private', 'no', 'customers'].includes(access)
      && (parkeergaragesToegestaan || !['multi-storey', 'underground'].includes(parkingType))
      && tag('fixme') === ''
      && idBestaand;
    if (!isFerry && !isFuel && !isSupermarkt && !isDumpstation && !isGratisOvernachten && !isToilet && !isParking) continue;
    if (isFerry && !includeFerries) continue;
    if (isDumpstation && !includeDumpstations) continue;
    if (isFerryRoute && ['motor_vehicle', 'motorcar', 'vehicle'].some((sleutel) => tag(sleutel).toLowerCase() === 'no')) {
      continue;
    }

    const type: ReisvoorzieningType = isFerry
      ? 'ferry'
      : isFuel
        ? 'tankstation'
        : isSupermarkt
          ? 'supermarkt'
          : isDumpstation
            ? 'dumpstation'
            : isToilet
              ? 'toilet'
              : isParking
                ? 'parkeerplaats'
                : 'camperplaats';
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
      naam = operator ? `Veerterminal ${operator}` : '';
    }
    if (!naam && isFuel) naam = brand || operator;
    if (!naam && isSupermarkt) naam = brand || operator;
    if (!naam && isDumpstation) naam = operator ? `Dumpstation ${operator}` : 'Dumpstation';
    if (!naam && isToilet) naam = operator ? `Openbaar toilet ${operator}` : 'Openbaar toilet';
    if (!naam && isParking) naam = operator ? `Parkeerplaats ${operator}` : 'Parkeerplaats';
    if (!naam && isGratisOvernachten) naam = operator ? `Gratis camperplaats ${operator}` : 'Gratis camperplaats';
    if (!naam) continue;

    if (isFerry) {
      const ferrySleutel = isFerryTerminal
        ? `terminal|${naam.toLowerCase()}|${operator.toLowerCase()}|${lat.toFixed(2)}|${lng.toFixed(2)}`
        : `route|${naam.toLowerCase()}|${operator.toLowerCase()}|${from.toLowerCase()}|${to.toLowerCase()}`;
      if (ferrySleutels.has(ferrySleutel)) continue;
      ferrySleutels.add(ferrySleutel);
    }

    const elementType = typeof element.type === 'string' ? element.type : 'node';
    const id = `osm-${type}-${elementType}-${String(element.id ?? '')}`;
    if (gezienIds.has(id)) continue;

    const website = type === 'toilet' ? undefined : geldigeWebsite(tag('website') || tag('contact:website') || tag('url'));
    const delen: string[] = [];
    const isGeschikt = (waarde: string) => ['yes', 'designated', 'official', 'permissive'].includes(waarde.toLowerCase());
    const capaciteitMotorhome = Number(tag('capacity:motorhome'));
    const capaciteitCaravan = Number(tag('capacity:caravan'));
    const camperGeschikt = isParking && (
      isGeschikt(tag('motorhome')) || isGeschikt(tag('parking:motorhome')) || isGeschikt(tag('hgv')) || capaciteitMotorhome > 0
    );
    const caravanGeschikt = isParking && (
      isGeschikt(tag('caravan')) || isGeschikt(tag('parking:caravan')) || capaciteitCaravan > 0
    );
    const capaciteitRuw = Number(tag('capacity'));
    const maxHoogteRuw = Number.parseFloat(tag('maxheight'));
    const maxLengteRuw = Number.parseFloat(tag('maxlength'));
    if (isFerry) {
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (from || to) delen.push(`Route: ${[from, to].filter(Boolean).join(' – ')}`);
      if (tag('duration')) delen.push(`Vaartijd: ${tag('duration')}`);
      if (isFerryTerminal) delen.push('Veerterminal / opstapplaats');
    } else if (isDumpstation) {
      delen.push('Sanitair dumpstation voor campers en caravans');
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
      if (feeWaarde) delen.push(`Kosten: ${feeWaarde}`);
    } else if (isToilet) {
      delen.push('Openbaar toilet');
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
      if (feeWaarde) delen.push(`Kosten: ${feeWaarde}`);
      if (tag('wheelchair')) delen.push(`Rolstoeltoegankelijk: ${tag('wheelchair')}`);
    } else if (isGratisOvernachten) {
      delen.push('Gratis overnachten');
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (tag('maxstay')) delen.push(`Max. verblijf: ${tag('maxstay')}`);
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
    } else if (isParking) {
      if (operator && operator !== naam) delen.push(`Exploitant: ${operator}`);
      if (tag('parking')) delen.push(`Type: ${tag('parking')}`);
      if (Number.isFinite(capaciteitRuw) && capaciteitRuw > 0) delen.push(`Capaciteit: ${capaciteitRuw} plaatsen`);
      if (capaciteitMotorhome > 0) delen.push(`Camperplaatsen: ${capaciteitMotorhome}`);
      if (capaciteitCaravan > 0) delen.push(`Caravanplaatsen: ${capaciteitCaravan}`);
      if (Number.isFinite(maxHoogteRuw) && maxHoogteRuw > 0) delen.push(`Max. hoogte: ${maxHoogteRuw} m`);
      if (Number.isFinite(maxLengteRuw) && maxLengteRuw > 0) delen.push(`Max. lengte: ${maxLengteRuw} m`);
      if (camperGeschikt) delen.push('Geschikt voor campers');
      if (caravanGeschikt) delen.push('Geschikt voor caravans');
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
      if (feeWaarde) delen.push(`Kosten: ${feeWaarde}`);
    } else {
      const merk = brand || operator;
      if (merk && merk !== naam) delen.push(merk);
      if (tag('opening_hours')) delen.push(`Openingstijden: ${tag('opening_hours')}`);
      const straat = tag('addr:street');
      if (straat) delen.push(`${straat} ${tag('addr:housenumber')}`.trim());
    }

    const item: Reisvoorziening = {
      id,
      type,
      naam,
      lat,
      lng,
      ...(plaats ? { plaats } : {}),
      ...(delen.length > 0 ? { beschrijving: delen.join(' • ') } : {}),
      ...(website ? { website } : {}),
      ...(operator ? { operator } : {}),
      ...((isGratisOvernachten || type === 'camperplaats') ? { gratis: true } : {}),
      ...(camperGeschikt ? { camperGeschikt: true } : {}),
      ...(caravanGeschikt ? { caravanGeschikt: true } : {}),
      ...(Number.isFinite(capaciteitRuw) && capaciteitRuw > 0 ? { capaciteit: capaciteitRuw } : {}),
      ...(Number.isFinite(maxHoogteRuw) && maxHoogteRuw > 0 ? { maxHoogteM: maxHoogteRuw } : {}),
      ...(Number.isFinite(maxLengteRuw) && maxLengteRuw > 0 ? { maxLengteM: maxLengteRuw } : {}),
    };

    if (isFerry && !isGeplandeFerry(item, ferryHints)) continue;

    gezienIds.add(id);
    const dichtstbij = dichtstbijzijndePunt(lat, lng, punten);
    kandidaten.push({
      item,
      isFerryRoute,
      isFerryTerminal,
      puntIdx: dichtstbij.idx,
      afstand: dichtstbij.afstand,
    });
  }

  const items: Reisvoorziening[] = [];
  let ferryRoutes = 0;
  let ferryTerminals = 0;
  for (const kandidaat of kandidaten) {
    if (kandidaat.item.type !== 'ferry') continue;
    if (kandidaat.isFerryRoute && ferryRoutes >= 10) continue;
    if (kandidaat.isFerryTerminal && ferryTerminals >= 8) continue;
    if (kandidaat.isFerryRoute) ferryRoutes += 1;
    if (kandidaat.isFerryTerminal) ferryTerminals += 1;
    items.push(kandidaat.item);
  }

  const puntAantal = Math.max(1, punten.length);
  for (const type of ['tankstation', 'supermarkt', 'camperplaats', 'dumpstation', 'toilet', 'parkeerplaats'] as const) {
    const buckets: OsmKandidaat[][] = Array.from({ length: puntAantal }, () => []);
    for (const kandidaat of kandidaten) {
      if (kandidaat.item.type !== type) continue;
      const bucket = buckets[kandidaat.puntIdx];
      if (bucket) bucket.push(kandidaat);
    }
    for (const bucket of buckets) {
      bucket.sort((a, b) => a.afstand - b.afstand);
      if (bucket[0]) items.push(bucket[0].item);
    }
  }

  return items;
}

interface GroepVoorzieningenResultaat {
  items: Reisvoorziening[];
  gelukt: boolean;
}

async function haalGroepVoorzieningen(
  punten: Punt[],
  radiusKm: number,
  db: ReturnType<typeof getD1>,
  includeFerries: boolean,
  ferryHints: FerryPlanHint[],
  includeGratisOvernachten: boolean,
  includeDumpstations: boolean,
  includeToilets: boolean,
  includeParking: boolean,
  parkeergaragesToegestaan: boolean
): Promise<GroepVoorzieningenResultaat> {
  const bboxes = punten.map((p) => bboxVoorPunt(p, radiusKm));
  const ferrySig = includeFerries
    ? ferryHints.map((hint) => hint.tokens.join('-')).join('|')
    : 'geen-ferry';
  const parkingSig = includeParking
    ? (parkeergaragesToegestaan ? 'parking-garage-ja' : 'parking-garage-nee')
    : 'geen-parking';
  const cacheKey = `osm:voorzieningen:v12:${radiusKm}:${includeGratisOvernachten ? 'gratis' : 'geen-gratis'}:${includeDumpstations ? 'dump' : 'geen-dump'}:${includeToilets ? 'toilet' : 'geen-toilet'}:${parkingSig}:${ferrySig}:${bboxes.map((b) => b.key).join('|')}`;
  const nu = Date.now();

  try {
    const cached = await db
      .prepare('SELECT payload, expires_at FROM media_cache WHERE cache_key = ?')
      .bind(cacheKey)
      .first<{ payload: string; expires_at: string }>();
    if (cached && new Date(cached.expires_at).getTime() > nu) {
      const parsed = JSON.parse(cached.payload);
      if (Array.isArray(parsed)) return { items: parsed as Reisvoorziening[], gelukt: true };
    }
  } catch {
    /* cache miss */
  }

  const regels: string[] = [];
  const amenityWaarden = ['fuel'];
  if (includeDumpstations) amenityWaarden.push('sanitary_dump_station');
  if (includeToilets) amenityWaarden.push('toilets');
  if (includeParking) amenityWaarden.push('parking');
  if (includeFerries) amenityWaarden.push('ferry_terminal');
  const amenityRegex = `^(${amenityWaarden.join('|')})$`;
  for (const { bbox } of bboxes) {
    regels.push(`nwr["amenity"~"${amenityRegex}"](${bbox});`);
    regels.push(`nwr["shop"="supermarket"](${bbox});`);
    if (includeFerries) {
      regels.push(`nwr["route"="ferry"](${bbox});`);
    }
    if (includeGratisOvernachten) {
      regels.push(`nwr["tourism"~"^(caravan_site|camp_site)$"]["fee"~"^(no|0|false)$"](${bbox});`);
      regels.push(`nwr["tourism"~"^(caravan_site|camp_site)$"]["charge"~"^(no|0|false)$"](${bbox});`);
    }
  }
  const query = `[out:json][timeout:20];(${regels.join('')});out center tags;`;

  let data: Awaited<ReturnType<typeof fetchOverpassJson>> = null;
  for (let poging = 0; poging < 2 && !data; poging += 1) {
    if (poging > 0) await new Promise((resolve) => setTimeout(resolve, 650));
    try {
      data = await fetchOverpassJson(query, 18_000);
    } catch {
      data = null;
    }
  }
  if (!data) {
    console.warn(`[voorzieningen] Overpass-groep mislukt na retry (${punten.length} punten)`);
    return { items: [], gelukt: false };
  }
  try {
    const items = leesOsmElementen(data?.elements, punten, ferryHints, includeGratisOvernachten, includeDumpstations, includeToilets, includeParking, parkeergaragesToegestaan);
    if (items.length > 0) {
      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await db
        .prepare(`INSERT INTO media_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
                  ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`)
        .bind(cacheKey, JSON.stringify(items), expires)
        .run()
        .catch(() => {});
    }
    return { items, gelukt: true };
  } catch {
    return { items: [], gelukt: false };
  }
}

export interface OsmVoorzieningenResultaat {
  reisvoorzieningen: Reisvoorziening[];
  volledig: boolean;
  gelukteGroepen: number;
  totaalGroepen: number;
}

/**
 * Haal tankstations, supermarkten en ferryverbindingen uit OSM/Overpass.
 * De route wordt in kleine groepen rond routepunten bevraagd (geen enorme
 * landelijke bbox die Overpass laat time-outen) en resultaten worden in D1
 * `media_cache` gecachet.
 */
export async function haalOsmVoorzieningenMetStatus(
  punten: Array<{ lat: number; lng: number }>,
  radiusKm = 12,
  opties: OsmVoorzieningenOpties = {}
): Promise<OsmVoorzieningenResultaat> {
  const basis = geldigePunten(punten);
  const extra = geldigePunten(opties.extraFerryPunten);
  if (basis.length === 0 && extra.length === 0) {
    return { reisvoorzieningen: [], volledig: true, gelukteGroepen: 0, totaalGroepen: 0 };
  }

  const ferryHints = opties.ferryHints || [];
  const includeFerries = ferryHints.length > 0;
  const includeGratisOvernachten = opties.includeGratisOvernachten === true;
  const includeDumpstations = opties.includeDumpstations === true;
  const includeToilets = opties.includeToilets === true;
  const includeParking = opties.includeParking !== false;
  const parkeergaragesToegestaan = opties.parkeergaragesToegestaan === true;
  const vertrekPunt = opties.vertrekPunt || basis[0] || null;
  const minAfstandVertrekKm = opties.minAfstandVertrekKm ?? 25;
  const routePunten = kiesRoutePunten(basis, Math.max(2, opties.maxPunten || 20));
  const allePunten = ontdubbelPunten([...routePunten, ...extra], 2).slice(0, 25);
  if (allePunten.length === 0) {
    return { reisvoorzieningen: [], volledig: true, gelukteGroepen: 0, totaalGroepen: 0 };
  }

  const groepen: Punt[][] = [];
  for (let i = 0; i < allePunten.length; i += MAX_PUNTEN_PER_OVERPASS_CALL) {
    groepen.push(allePunten.slice(i, i + MAX_PUNTEN_PER_OVERPASS_CALL));
  }

  const db = getD1();
  const resultaten: Reisvoorziening[][] = [];
  let gelukteGroepen = 0;
  for (let i = 0; i < groepen.length; i += MAX_PARALLELE_OVERPASS_CALLS) {
    const batch = groepen.slice(i, i + MAX_PARALLELE_OVERPASS_CALLS);
    const deel = await Promise.all(
      batch.map((groep) => haalGroepVoorzieningen(groep, radiusKm, db, includeFerries, ferryHints, includeGratisOvernachten, includeDumpstations, includeToilets, includeParking, parkeergaragesToegestaan))
    );
    for (const resultaat of deel) {
      if (resultaat.gelukt) gelukteGroepen += 1;
      resultaten.push(resultaat.items);
    }
  }
  const volledig = gelukteGroepen === groepen.length;
  if (!volledig) {
    console.warn(`[voorzieningen] gedeeltelijk resultaat: ${gelukteGroepen}/${groepen.length} groepen gelukt (${allePunten.length} punten)`);
  }

  const out: Reisvoorziening[] = [];
  const gezienIds = new Set<string>();
  const gezienFerry = new Set<string>();
  const maxima: Record<ReisvoorzieningType, number> = {
    ferry: 45,
    tankstation: 30,
    supermarkt: 30,
    camping: 0,
    camperplaats: 24,
    dumpstation: 24,
    toilet: 24,
    parkeerplaats: 24,
  };
  const tellers: Record<ReisvoorzieningType, number> = {
    ferry: 0,
    tankstation: 0,
    supermarkt: 0,
    camping: 0,
    camperplaats: 0,
    dumpstation: 0,
    toilet: 0,
    parkeerplaats: 0,
  };

  const maxLengte = resultaten.reduce((max, items) => Math.max(max, items.length), 0);
  for (let i = 0; i < maxLengte; i += 1) {
    for (const items of resultaten) {
      const v = items[i];
      if (!v) continue;
      if (gezienIds.has(v.id)) continue;
      if (tellers[v.type] >= maxima[v.type]) continue;
      if (
        vertrekPunt
        && minAfstandVertrekKm > 0
        && ['tankstation', 'supermarkt', 'toilet', 'camping', 'camperplaats', 'parkeerplaats'].includes(v.type)
        && afstandKm(vertrekPunt, { lat: v.lat, lng: v.lng }) < minAfstandVertrekKm
      ) {
        continue;
      }
      if (v.type === 'ferry') {
        if (!isGeplandeFerry(v, ferryHints)) continue;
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

  return {
    reisvoorzieningen: out,
    volledig,
    gelukteGroepen,
    totaalGroepen: groepen.length,
  };
}

export async function haalOsmVoorzieningen(
  punten: Array<{ lat: number; lng: number }>,
  radiusKm = 12,
  opties: OsmVoorzieningenOpties = {}
): Promise<Reisvoorziening[]> {
  return (await haalOsmVoorzieningenMetStatus(punten, radiusKm, opties)).reisvoorzieningen;
}
