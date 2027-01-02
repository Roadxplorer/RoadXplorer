import { NextResponse } from 'next/server';
import { berekenVoertuigRoute, normaliseerRoutePunten, parseRoutePoint, type RoutePoint } from '@/lib/route-service';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

export async function POST(request: Request) {
  const rate = await checkRateLimit('route-stats-api', getClientIp(request), 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
  }
  const body = await leesJsonObject<{ origin?: unknown; destination?: unknown; points?: unknown; voertuig?: unknown; includeGeometry?: unknown }>(request, 250_000);
  if (!body) {
    return NextResponse.json({ error: 'Ongeldige aanvraag' }, { status: 400 });
  }

  let ruwePunten: RoutePoint[] = Array.isArray(body?.points)
    ? body.points.slice(0, 250).map(parseRoutePoint).filter((punt): punt is RoutePoint => punt !== null)
    : [];

  if (ruwePunten.length < 2) {
    const origin = parseRoutePoint(body?.origin);
    const destination = parseRoutePoint(body?.destination);
    if (origin && destination) ruwePunten = [origin, destination];
  }
  if (ruwePunten.length < 2) {
    return NextResponse.json({ error: 'Ongeldige coördinaten' }, { status: 400 });
  }

  const punten = normaliseerRoutePunten(ruwePunten);
  if (punten.length < 2) {
    return NextResponse.json({ distanceKm: 0, durationMin: 0, source: 'ors' });
  }

  const voertuig = maakRouteVoertuigContext(body?.voertuig);
  const includeGeometry = body?.includeGeometry === true;
  const resultaat = await berekenVoertuigRoute(punten, voertuig, includeGeometry);
  return NextResponse.json({
    distanceKm: resultaat.distanceKm,
    durationMin: resultaat.durationMin,
    source: resultaat.source,
    ...(includeGeometry ? { geometry: resultaat.geometry } : {}),
  });
}
