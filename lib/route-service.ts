import { cacheLife } from 'next/cache';
import {
  bepaalOrsProfiel,
  bouwOrsRestricties,
  maakRouteVoertuigContext,
  vermijdTolwegen,
  type RouteVoertuigContext,
} from './route-voertuig';

export interface RoutePoint {
  lat: number;
  lng: number;
  tussenpunt?: boolean;
}

export type RouteSource = 'ors' | 'osrm' | 'estimate';

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][];
  source: RouteSource;
  /** True als de route met een voertuigspecifiek profiel (HGV) is berekend. */
  voertuigSpecifiek: boolean;
}

// api.openrouteservice.org is sinds 24-11-2026 permanent uitgezet; HeiGIT
// host dezelfde API onder api.heigit.org/openrouteservice/v2.
const ORS_BASE_URL = process.env.ORS_BASE_URL || 'https://api.heigit.org/openrouteservice/v2/directions';
const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const RIJ_SNELHEID_KM_U = 68;
const MAX_PUNTEN = 200;
const ORS_MAX_WAYPOINTS = 50;
const ORS_SEGMENT_WAYPOINTS = 8;
const ORS_SEGMENT_MAX_DISTANCE_KM = 160;
const ORS_PARALLEL_SEGMENTS = 4;
const ORS_TOTAL_TIMEOUT_MS = 20_000;
const ORS_REQUEST_TIMEOUT_MS = 15_000;
const ORS_MAX_ATTEMPTS_PER_SEGMENT = 3;
const MAX_ROUTE_GEOMETRY_POINTS = 5000;
const ORS_AVOID_MAX_AFSTAND_KM = 140;
const ORS_LANGE_BEEN_MAX_KM = 150;
const ORS_ROUTE_CACHE_VERSION = 'ors-v4';

export function parseRoutePoint(value: unknown): RoutePoint | null {
  if (!value || typeof value !== 'object') return null;
  const lat = Number((value as { lat?: unknown }).lat);
  const lng = Number((value as { lng?: unknown }).lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

export function normaliseerRoutePunten(punten: RoutePoint[]): RoutePoint[] {
  const uniek: RoutePoint[] = [];
  for (const punt of punten.slice(0, MAX_PUNTEN)) {
    const vorige = uniek[uniek.length - 1];
    if (!vorige || vorige.lat !== punt.lat || vorige.lng !== punt.lng) {
      uniek.push(punt);
    }
  }
  return uniek;
}

function haversineKm(a: RoutePoint, b: RoutePoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function schatRoute(punten: RoutePoint[]): { distanceKm: number; durationMin: number } {
  let totaalKm = 0;
  for (let i = 0; i < punten.length - 1; i += 1) {
    totaalKm += haversineKm(punten[i], punten[i + 1]);
  }
  const distanceKm = Math.max(1, Math.round(totaalKm * 1.22));
  return {
    distanceKm,
    durationMin: Math.max(1, Math.round((distanceKm / RIJ_SNELHEID_KM_U) * 60)),
  };
}

function decodePolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);

    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

function decodeGeometry(value: unknown): [number, number][] {
  if (typeof value === 'string' && value.length > 0) {
    return decodePolyline(value);
  }
  let coords: unknown = value;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    coords = (value as { coordinates?: unknown }).coordinates;
  }
  if (!Array.isArray(coords)) return [];
  return coords
    .filter((pair): pair is [number, number] => Array.isArray(pair) && pair.length >= 2)
    .map(([lng, lat]) => [Number(lat), Number(lng)] as [number, number])
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
}

function beperkGeometrie(punten: [number, number][]): [number, number][] {
  if (punten.length <= MAX_ROUTE_GEOMETRY_POINTS) return punten;
  const resultaat: [number, number][] = [];
  const stap = (punten.length - 1) / (MAX_ROUTE_GEOMETRY_POINTS - 1);
  for (let i = 0; i < MAX_ROUTE_GEOMETRY_POINTS; i += 1) {
    resultaat.push(punten[Math.round(i * stap)]);
  }
  return resultaat;
}

function routeAfstandKm(punten: RoutePoint[]): number {
  let totaal = 0;
  for (let i = 0; i < punten.length - 1; i += 1) {
    totaal += haversineKm(punten[i], punten[i + 1]);
  }
  return totaal;
}

function voegTussenpuntenToe(punten: RoutePoint[]): RoutePoint[] {
  if (punten.length < 2) return punten;
  const resultaat: RoutePoint[] = [punten[0]];
  for (let i = 0; i < punten.length - 1; i += 1) {
    const van = punten[i];
    const naar = punten[i + 1];
    const afstand = haversineKm(van, naar);
    const delen = Math.ceil(afstand / ORS_LANGE_BEEN_MAX_KM);
    for (let deel = 1; deel < delen; deel += 1) {
      const t = deel / delen;
      resultaat.push({
        lat: Number((van.lat + (naar.lat - van.lat) * t).toFixed(4)),
        lng: Number((van.lng + (naar.lng - van.lng) * t).toFixed(4)),
        tussenpunt: true,
      });
    }
    resultaat.push(naar);
  }
  return resultaat;
}

function splitsOrsSegmenten(punten: RoutePoint[]): RoutePoint[][] {
  const maxPerSegment = Math.min(ORS_SEGMENT_WAYPOINTS, ORS_MAX_WAYPOINTS - 1);
  if (punten.length <= 2) return [punten];
  const segmenten: RoutePoint[][] = [];
  let start = 0;
  while (start < punten.length - 1) {
    let end = start + 1;
    let afstand = haversineKm(punten[start], punten[end]);
    while (end < punten.length - 1 && end - start + 1 < maxPerSegment) {
      const volgendeAfstand = afstand + haversineKm(punten[end], punten[end + 1]);
      if (volgendeAfstand > ORS_SEGMENT_MAX_DISTANCE_KM && end > start + 1) break;
      end += 1;
      afstand = volgendeAfstand;
    }
    const segment = punten.slice(start, end + 1);
    if (segment.length >= 2) segmenten.push(segment);
    start = end;
  }
  return segmenten;
}

async function haalOrsRoute(
  puntenKey: string,
  voertuigKey: string
): Promise<{ distanceKm: number; durationMin: number; geometry: [number, number][] }> {
  'use cache';
  cacheLife('weeks');

  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) throw new Error('ORS_API_KEY ontbreekt');

  const punten = puntenKey.split(';').map((paar) => {
    const [lat, lng] = paar.split(',').map(Number);
    return { lat, lng };
  });
  const voertuig = JSON.parse(voertuigKey) as RouteVoertuigContext;
  const profiel = bepaalOrsProfiel(voertuig);
  const restrictions = profiel === 'driving-hgv' ? bouwOrsRestricties(voertuig) : undefined;
  const avoidFeatures = vermijdTolwegen(voertuig) ? ['tollways'] : undefined;
  const deadline = Date.now() + ORS_TOTAL_TIMEOUT_MS;

  const postOrs = async (
    segmentPunten: RoutePoint[],
    segmentOptions: Record<string, unknown>,
    radiuses?: number[]
  ) => {
    const body: Record<string, unknown> = {
      coordinates: segmentPunten.map((punt) => [punt.lng, punt.lat]),
      instructions: false,
      geometry: true,
      preference: 'fastest',
      units: 'm',
    };
    if (Object.keys(segmentOptions).length > 0) body.options = segmentOptions;
    if (radiuses && radiuses.length === segmentPunten.length) body.radiuses = radiuses;
    else if (segmentPunten.some((punt) => punt.tussenpunt)) {
      body.radiuses = segmentPunten.map((punt) => (punt.tussenpunt ? 2000 : 350));
    }
    return fetch(`${ORS_BASE_URL}/${profiel}`, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(Math.max(500, Math.min(ORS_REQUEST_TIMEOUT_MS, deadline - Date.now()))),
    });
  };

  const segmenten = splitsOrsSegmenten(voegTussenpuntenToe(punten));
  if (segmenten.length === 0) throw new Error('OpenRouteService kreeg te weinig punten');

  const haalSegment = async (
    segmentIndex: number,
    segment: RoutePoint[]
  ): Promise<{ distance: number; duration: number; geometry: [number, number][] }> => {
    const segmentAfstand = routeAfstandKm(segment);
    const options: Record<string, unknown> = {};
    if (restrictions) {
      options.profile_params = { restrictions };
    }
    if (profiel === 'driving-hgv') {
      options.vehicle_type = 'hgv';
    }
    const gebruikAvoid = Boolean(avoidFeatures) && segmentAfstand <= ORS_AVOID_MAX_AFSTAND_KM;
    if (gebruikAvoid && avoidFeatures) {
      options.avoid_features = avoidFeatures;
    }

    let response: Response | null = null;
    let radiuses: number[] | undefined;
    let gebruikAvoidNu = gebruikAvoid;
    let laatsteFoutTekst = '';
    const segmentPunten = segment.slice();

    for (let poging = 0; poging < ORS_MAX_ATTEMPTS_PER_SEGMENT; poging += 1) {
      if (Date.now() >= deadline - 300) {
        throw new Error('OpenRouteService tijdslimiet bereikt; snelle fallback wordt gebruikt.');
      }
      const pogingOpties = { ...options };
      if (!gebruikAvoidNu) delete pogingOpties.avoid_features;
      try {
        response = await postOrs(segmentPunten, pogingOpties, radiuses);
      } catch (fout) {
        const melding = fout instanceof Error ? fout.message : String(fout);
        throw new Error(`OpenRouteService segment ${segmentIndex + 1}/${segmenten.length} mislukt: ${melding}`);
      }
      if (response.ok) break;

      laatsteFoutTekst = await response.text().catch(() => '');
      if ((response.status === 400 || response.status === 404) && gebruikAvoidNu) {
        gebruikAvoidNu = false;
        continue;
      }
      const coordMatch = laatsteFoutTekst.match(/coordinate\s+(\d+)/i);
      if (coordMatch) {
        const coordIndex = Number(coordMatch[1]);
        if (Number.isInteger(coordIndex) && coordIndex >= 0 && coordIndex < segmentPunten.length) {
          if (!radiuses) radiuses = segmentPunten.map(() => 350);
          if (radiuses[coordIndex] === -1) break;
          radiuses[coordIndex] = -1;
          continue;
        }
      }
      const tussenMatch = laatsteFoutTekst.match(/between points\s+(\d+)[^0-9]+(\d+)/i);
      if (tussenMatch) {
        const eerste = Number(tussenMatch[1]);
        const tweede = Number(tussenMatch[2]);
        if (Number.isInteger(eerste) && Number.isInteger(tweede)) {
          let verwijderIndex = -1;
          if (tweede > 0 && tweede < segmentPunten.length - 1) verwijderIndex = tweede;
          else if (eerste > 0 && eerste < segmentPunten.length - 1) verwijderIndex = eerste;
          else if (tweede > 0 && tweede < segmentPunten.length) verwijderIndex = tweede;
          else if (eerste > 0 && eerste < segmentPunten.length) verwijderIndex = eerste;
          if (verwijderIndex >= 0 && segmentPunten.length > 2) {
            segmentPunten.splice(verwijderIndex, 1);
            if (radiuses) radiuses.splice(verwijderIndex, 1);
            continue;
          }
        }
      }
      break;
    }

    if (!response || !response.ok) {
      const status = response?.status ?? 0;
      throw new Error(`OpenRouteService gaf status ${status} (segment ${segmentIndex + 1}/${segmenten.length})${laatsteFoutTekst ? `: ${laatsteFoutTekst.slice(0, 200)}` : ''}`);
    }
    const data = await response.json();
    const route = Array.isArray(data?.routes) ? data.routes[0] : null;
    const distance = Number(route?.summary?.distance);
    const duration = Number(route?.summary?.duration);
    const geometry = decodeGeometry(route?.geometry);
    if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance <= 0 || duration <= 0) {
      throw new Error(`OpenRouteService gaf geen geldige afstand of duur (segment ${segmentIndex + 1}/${segmenten.length})`);
    }
    if (geometry.length < 2) {
      throw new Error(`OpenRouteService gaf geen routegeometrie (segment ${segmentIndex + 1}/${segmenten.length})`);
    }
    return { distance, duration, geometry };
  };

  const resultaten: Array<{ distance: number; duration: number; geometry: [number, number][] }> = new Array(segmenten.length);
  let cursor = 0;
  const worker = async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= segmenten.length) return;
      resultaten[index] = await haalSegment(index, segmenten[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(ORS_PARALLEL_SEGMENTS, segmenten.length) }, () => worker())
  );

  let totaalAfstandM = 0;
  let totaalDuurS = 0;
  const volledigeGeometrie: [number, number][] = [];
  resultaten.forEach((resultaat) => {
    totaalAfstandM += resultaat.distance;
    totaalDuurS += resultaat.duration;
    const startIndex = volledigeGeometrie.length > 0 && resultaat.geometry.length > 1 ? 1 : 0;
    for (let i = startIndex; i < resultaat.geometry.length; i += 1) {
      volledigeGeometrie.push(resultaat.geometry[i]);
    }
  });

  if (volledigeGeometrie.length < 2) {
    throw new Error('OpenRouteService gaf geen routegeometrie');
  }
  return {
    distanceKm: Math.max(1, Math.round(totaalAfstandM / 1000)),
    durationMin: Math.max(1, Math.round(totaalDuurS / 60)),
    geometry: beperkGeometrie(volledigeGeometrie),
  };
}

async function haalOsrmRouteFallback(
  puntenKey: string
): Promise<{ distanceKm: number; durationMin: number; geometry: [number, number][] }> {
  'use cache';
  cacheLife('days');

  const punten = puntenKey.split(';').map((paar) => {
    const [lat, lng] = paar.split(',').map(Number);
    return [lat, lng] as [number, number];
  });

  // OSRM's publieke demo-server weigert lange routes met te veel waypoints.
  // Knip lange reizen in segmenten (max. 80 punten per request) en voeg de
  // geometrieën aaneen, zodat ook 20-30 daagse reizen een echte routelijn krijgen.
  const MAX_PUNTEN_PER_SEGMENT = 80;
  if (punten.length <= MAX_PUNTEN_PER_SEGMENT) {
    const coordStr = punten.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const response = await fetch(
      `${OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=full&geometries=geojson&alternatives=false&steps=false`,
      {
        headers: { 'User-Agent': 'RoadXplorer route-service' },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!response.ok) throw new Error(`OSRM gaf status ${response.status}`);
    const data = await response.json();
    const route = data?.routes?.[0];
    const distance = Number(route?.distance);
    const duration = Number(route?.duration);
    const geometry = decodeGeometry(route?.geometry);
    if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance <= 0 || duration <= 0 || geometry.length < 2) {
      throw new Error('OSRM gaf geen geldige route');
    }
    return {
      distanceKm: Math.max(1, Math.round(distance / 1000)),
      durationMin: Math.max(1, Math.round(duration / 60)),
      geometry: beperkGeometrie(geometry),
    };
  }

  let totaalAfstand = 0;
  let totaalDuur = 0;
  const volledigeGeometrie: [number, number][] = [];
  for (let start = 0; start < punten.length - 1; start += MAX_PUNTEN_PER_SEGMENT - 1) {
    const segment = punten.slice(start, Math.min(punten.length, start + MAX_PUNTEN_PER_SEGMENT));
    if (segment.length < 2) break;
    const coordStr = segment.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const response = await fetch(
      `${OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=full&geometries=geojson&alternatives=false&steps=false`,
      {
        headers: { 'User-Agent': 'RoadXplorer route-service' },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!response.ok) throw new Error(`OSRM gaf status ${response.status}`);
    const data = await response.json();
    const route = data?.routes?.[0];
    const distance = Number(route?.distance);
    const duration = Number(route?.duration);
    const geometry = decodeGeometry(route?.geometry);
    if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance <= 0 || duration <= 0 || geometry.length < 2) {
      throw new Error('OSRM gaf geen geldige route');
    }
    totaalAfstand += distance;
    totaalDuur += duration;
    const startIndex = volledigeGeometrie.length > 0 && geometry.length > 1 ? 1 : 0;
    for (let i = startIndex; i < geometry.length; i += 1) volledigeGeometrie.push(geometry[i]);
  }
  if (volledigeGeometrie.length < 2) throw new Error('OSRM gaf geen geldige route');
  return {
    distanceKm: Math.max(1, Math.round(totaalAfstand / 1000)),
    durationMin: Math.max(1, Math.round(totaalDuur / 60)),
    geometry: beperkGeometrie(volledigeGeometrie),
  };
}

export async function berekenVoertuigRoute(
  punten: RoutePoint[],
  voertuigInvoer?: RouteVoertuigContext | null,
  withGeometry = true
): Promise<RouteResult> {
  const schonePunten = normaliseerRoutePunten(punten);
  if (schonePunten.length < 2) {
    return {
      distanceKm: 0,
      durationMin: 0,
      geometry: withGeometry ? schonePunten.map((punt) => [punt.lat, punt.lng] as [number, number]) : [],
      source: 'estimate',
      voertuigSpecifiek: false,
    };
  }

  const puntenKey = schonePunten.map((punt) => `${punt.lat},${punt.lng}`).join(';');
  const genormaliseerdVoertuig = maakRouteVoertuigContext(voertuigInvoer);
  const voertuigKey = JSON.stringify({
    voertuigType: genormaliseerdVoertuig.voertuigType || '',
    camperType: genormaliseerdVoertuig.camperType || '',
    caravanType: genormaliseerdVoertuig.caravanType || '',
    lengteMeter: genormaliseerdVoertuig.lengteMeter || 0,
    hoogteMeter: genormaliseerdVoertuig.hoogteMeter || 0,
    breedteMeter: genormaliseerdVoertuig.breedteMeter || 0,
    gewichtKg: genormaliseerdVoertuig.gewichtKg || 0,
    maxTrekgewichtKg: genormaliseerdVoertuig.maxTrekgewichtKg || 0,
    tolwegenVoorkeur: genormaliseerdVoertuig.tolwegenVoorkeur || '',
    _routeCacheVersie: ORS_ROUTE_CACHE_VERSION,
  });

  if (process.env.ORS_API_KEY) {
    try {
      const ors = await haalOrsRoute(puntenKey, voertuigKey);
      return {
        distanceKm: ors.distanceKm,
        durationMin: ors.durationMin,
        geometry: withGeometry ? ors.geometry : [],
        source: 'ors',
        voertuigSpecifiek: bepaalOrsProfiel(genormaliseerdVoertuig) === 'driving-hgv',
      };
    } catch (fout) {
      console.warn(`[route] OpenRouteService mislukt; val terug op OSRM: ${fout instanceof Error ? fout.message : String(fout)}`);
    }
  }

  try {
    const osrm = await haalOsrmRouteFallback(puntenKey);
    return {
      distanceKm: osrm.distanceKm,
      durationMin: osrm.durationMin,
      geometry: withGeometry ? osrm.geometry : [],
      source: 'osrm',
      voertuigSpecifiek: false,
    };
  } catch {
    const schatting = schatRoute(schonePunten);
    return {
      ...schatting,
      geometry: withGeometry ? schonePunten.map((punt) => [punt.lat, punt.lng] as [number, number]) : [],
      source: 'estimate',
      voertuigSpecifiek: false,
    };
  }
}
