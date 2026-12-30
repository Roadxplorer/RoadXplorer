import { NextResponse } from 'next/server';
import { berekenVoertuigRoute, normaliseerRoutePunten, parseRoutePoint, type RoutePoint } from '@/lib/route-service';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

export async function POST(request: Request) {
  const rate = await checkRateLimit('route-api', getClientIp(request), 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
  }
  const body = await leesJsonObject<{ points?: unknown; voertuig?: unknown }>(request, 250_000);
  if (!body) {
    return NextResponse.json({ error: 'Ongeldige aanvraag' }, { status: 400 });
  }

  const punten = Array.isArray(body?.points)
    ? normaliseerRoutePunten(body.points.slice(0, 250).map(parseRoutePoint).filter((punt): punt is RoutePoint => punt !== null))
    : [];
  if (punten.length < 2) {
    return NextResponse.json({ error: 'Minimaal twee geldige routepunten nodig' }, { status: 400 });
  }

  const voertuig = maakRouteVoertuigContext(body?.voertuig);
  const resultaat = await berekenVoertuigRoute(punten, voertuig, true);
  return NextResponse.json(resultaat);
}
