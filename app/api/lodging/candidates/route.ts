import { NextResponse } from 'next/server';
import { haalLodgingKandidaten, OSM_ATTRIBUTION, type LodgingType } from '@/lib/lodging-candidates';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

const TYPES = new Set<LodgingType>(['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis', 'overig']);

function veiligePunten(raw: unknown): Array<{ lat: number; lng: number }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p: any) => ({ lat: Number(p?.lat), lng: Number(p?.lng ?? p?.lon) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180)
    .slice(0, 200);
}

export async function POST(request: Request) {
  try {
    const rate = await checkRateLimit('lodging-candidates', getClientIp(request), 90, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }
    const body = await leesJsonObject<any>(request, 250_000);
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
    const routePunten = veiligePunten(body?.routePunten);
    const dagEindpunten = veiligePunten(body?.dagEindpunten);
    const types = Array.isArray(body?.types)
      ? body.types.map((t: unknown) => String(t)).filter((t: string): t is LodgingType => TYPES.has(t as LodgingType))
      : [];
    const kandidaten = await haalLodgingKandidaten({
      routePunten,
      dagEindpunten,
      dagNr: Number.isInteger(Number(body?.dagNr)) ? Number(body.dagNr) : undefined,
      types,
      maxAfstandDagKm: Math.min(60, Math.max(5, Number(body?.maxAfstandDagKm) || 20)),
      maxAfstandRouteKm: Math.min(60, Math.max(5, Number(body?.maxAfstandRouteKm) || 25)),
      maxKandidaten: Math.min(40, Math.max(3, Number(body?.maxKandidaten) || 24)),
      minKandidaten: Math.min(20, Math.max(1, Number(body?.minKandidaten) || 8)),
    });
    return NextResponse.json({ success: true, kandidaten, attribution: OSM_ATTRIBUTION });
  } catch (e: any) {
    console.error('Lodging kandidaten fout:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Kandidaten ophalen mislukt.' }, { status: 500 });
  }
}
