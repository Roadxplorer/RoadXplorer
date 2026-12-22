import { NextResponse } from 'next/server';
import { berekenVoertuigRoute, normaliseerRoutePunten, parseRoutePoint, type RoutePoint } from '@/lib/route-service';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';

export async function POST(request: Request) {
  let body: { points?: unknown; voertuig?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ongeldige aanvraag' }, { status: 400 });
  }

  const punten = Array.isArray(body?.points)
    ? normaliseerRoutePunten(body.points.map(parseRoutePoint).filter((punt): punt is RoutePoint => punt !== null))
    : [];
  if (punten.length < 2) {
    return NextResponse.json({ error: 'Minimaal twee geldige routepunten nodig' }, { status: 400 });
  }

  const voertuig = maakRouteVoertuigContext(body?.voertuig);
  const resultaat = await berekenVoertuigRoute(punten, voertuig, true);
  return NextResponse.json(resultaat);
}
