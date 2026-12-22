import { NextResponse } from 'next/server';
import { berekenVoertuigRoute, normaliseerRoutePunten, parseRoutePoint, type RoutePoint } from '@/lib/route-service';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';

export async function POST(request: Request) {
  let body: { origin?: unknown; destination?: unknown; points?: unknown; voertuig?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ongeldige aanvraag' }, { status: 400 });
  }

  let ruwePunten: RoutePoint[] = Array.isArray(body?.points)
    ? body.points.map(parseRoutePoint).filter((punt): punt is RoutePoint => punt !== null)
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
  const resultaat = await berekenVoertuigRoute(punten, voertuig, false);
  return NextResponse.json({
    distanceKm: resultaat.distanceKm,
    durationMin: resultaat.durationMin,
    source: resultaat.source,
  });
}
