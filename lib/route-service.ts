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

const ORS_BASE_URL = 'https://api.openrouteservice.org/v2/directions';
const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const RIJ_SNELHEID_KM_U = 68;
const MAX_PUNTEN = 200;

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

  const body: Record<string, unknown> = {
    coordinates: punten.map((punt) => [punt.lng, punt.lat]),
    instructions: false,
    geometry: true,
    preference: 'fastest',
    units: 'm',
  };
  if (restrictions) {
    body.profile_params = { restrictions };
  }
  if (avoidFeatures) {
    body.options = { avoid_features: avoidFeatures };
  }

  const response = await fetch(`${ORS_BASE_URL}/${profiel}`, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`OpenRouteService gaf status ${response.status}`);
  }
  const data = await response.json();
  const route = Array.isArray(data?.routes) ? data.routes[0] : null;
  const distance = Number(route?.summary?.distance);
  const duration = Number(route?.summary?.duration);
  const geometry = decodeGeometry(route?.geometry);
  if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance <= 0 || duration <= 0) {
    throw new Error('OpenRouteService gaf geen geldige afstand of duur');
  }
  if (geometry.length < 2) {
    throw new Error('OpenRouteService gaf geen routegeometrie');
  }
  return {
    distanceKm: Math.max(1, Math.round(distance / 1000)),
    durationMin: Math.max(1, Math.round(duration / 60)),
    geometry,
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
      geometry,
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
    geometry: volledigeGeometrie,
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
    } catch {
      // Val terug op OSRM/schatting zodat de kaart en statistieken blijven werken.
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
