import { NextResponse } from 'next/server';
import { verrijkCoordinaten } from '@/lib/rex-media';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

export async function GET(request: Request) {
  try {
    const rate = await checkRateLimit('geo-enrich', getClientIp(request), 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }
    const q = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 240);
    if (q.length < 2) return NextResponse.json({ success: false, fout: 'Ongeldige zoekterm.' }, { status: 400 });
    const coordinaten = await verrijkCoordinaten([{ key: 'q', query: q }]);
    const coord = coordinaten?.q || null;
    return NextResponse.json({ success: true, coord, coordinaten }, {
      headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    });
  } catch (e) {
    console.error('Geocoding GET mislukt:', e);
    return NextResponse.json({ success: false, fout: 'Geocoding mislukt.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const rate = await checkRateLimit('geo-enrich', getClientIp(request), 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }
    const body = await leesJsonObject<{ items?: Array<{ key?: unknown; query?: unknown }> }>(request, 100_000);
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
    const items = Array.isArray(body?.items)
      ? body.items.slice(0, 20).map((i) => ({
          key: String(i?.key || '').slice(0, 160),
          query: String(i?.query || '').slice(0, 200),
        }))
      : [];
    const coordinaten = await verrijkCoordinaten(items);
    return NextResponse.json({ success: true, coordinaten });
  } catch (e) {
    console.error('Geocoding mislukt:', e);
    return NextResponse.json({ success: false, fout: 'Geocoding mislukt.' }, { status: 500 });
  }
}
