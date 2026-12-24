import { NextResponse } from 'next/server';
import { verrijkCoordinaten } from '@/lib/rex-media';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const rate = await checkRateLimit('geo-enrich', getClientIp(request), 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }
    const body = (await request.json()) as { items?: Array<{ key?: unknown; query?: unknown }> };
    const items = Array.isArray(body?.items)
      ? body.items.map((i) => ({ key: String(i?.key || ''), query: String(i?.query || '') }))
      : [];
    const coordinaten = await verrijkCoordinaten(items);
    return NextResponse.json({ success: true, coordinaten });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e?.message || 'Geocoding mislukt.' }, { status: 500 });
  }
}
