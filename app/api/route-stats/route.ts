import { NextResponse } from 'next/server';
import { cacheLife } from 'next/cache';

type Coord = { lat: number; lng: number };
type RouteStats = { distanceKm: number; durationMin: number; source: 'route' | 'estimate' };

const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const RIJ_SNELHEID_KM_U = 68;
const MAX_PUNTEN = 25;

function parseCoord(value: unknown): Coord | null {
  if (!value || typeof value !== 'object') return null;
  const lat = Number((value as { lat?: unknown }).lat);
  const lng = Number((value as { lng?: unknown }).lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

function haversineKm(a: Coord, b: Coord): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function schatRouteStats(punten: Coord[]): RouteStats {
  let totaalKm = 0;
  for (let i = 0; i < punten.length - 1; i += 1) {
    totaalKm += haversineKm(punten[i], punten[i + 1]);
  }
  const afstandKm = Math.max(1, Math.round(totaalKm * 1.22));
  const durationMin = Math.max(1, Math.round((afstandKm / RIJ_SNELHEID_KM_U) * 60));
  return { distanceKm: afstandKm, durationMin, source: 'estimate' };
}

async function haalRouteStatsOp(puntenKey: string): Promise<RouteStats> {
  'use cache';
  cacheLife('weeks');

  const coords = puntenKey
    .split(';')
    .map((paar) => {
      const [lat, lng] = paar.split(',').map(Number);
      return `${lng},${lat}`;
    })
    .join(';');
  const response = await fetch(
    `${OSRM_BASE_URL}/route/v1/driving/${coords}?overview=false&alternatives=false&steps=false`,
    {
      headers: { 'User-Agent': 'RoadXplorer route-stats' },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!response.ok) {
    throw new Error(`Route-service gaf status ${response.status}`);
  }
  const data = await response.json();
  const route = data?.routes?.[0];
  const distance = Number(route?.distance);
  const duration = Number(route?.duration);
  if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance <= 0 || duration <= 0) {
    throw new Error('Route-service gaf geen geldige afstand of duur');
  }
  return {
    distanceKm: Math.max(1, Math.round(distance / 1000)),
    durationMin: Math.max(1, Math.round(duration / 60)),
    source: 'route',
  };
}

export async function POST(request: Request) {
  let body: { origin?: unknown; destination?: unknown; points?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ongeldige aanvraag' }, { status: 400 });
  }

  let punten: Coord[] = Array.isArray(body?.points)
    ? body.points.map(parseCoord).filter((punt): punt is Coord => punt !== null)
    : [];

  if (punten.length < 2) {
    const origin = parseCoord(body?.origin);
    const destination = parseCoord(body?.destination);
    if (origin && destination) punten = [origin, destination];
  }
  if (punten.length < 2) {
    return NextResponse.json({ error: 'Ongeldige coördinaten' }, { status: 400 });
  }

  // Verwijder opeenvolgende dubbele punten en begrens de routelengte.
  const uniekePunten: Coord[] = [];
  for (const punt of punten.slice(0, MAX_PUNTEN)) {
    const vorige = uniekePunten[uniekePunten.length - 1];
    if (!vorige || vorige.lat !== punt.lat || vorige.lng !== punt.lng) {
      uniekePunten.push(punt);
    }
  }
  if (uniekePunten.length < 2) {
    return NextResponse.json({ distanceKm: 0, durationMin: 0, source: 'route' });
  }

  const puntenKey = uniekePunten.map((punt) => `${punt.lat},${punt.lng}`).join(';');
  try {
    const stats = await haalRouteStatsOp(puntenKey);
    return NextResponse.json(stats);
  } catch {
    return NextResponse.json(schatRouteStats(uniekePunten));
  }
}
