import { NextResponse } from 'next/server';
import { verrijkFotos } from '@/lib/rex-media';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

export async function POST(request: Request) {
  try {
    const rate = await checkRateLimit('media-enrich', getClientIp(request), 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }
    const body = await leesJsonObject<{ items?: Array<{ key?: unknown; naam?: unknown }> }>(request, 100_000);
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
    const items = Array.isArray(body?.items)
      ? body.items.slice(0, 12).map((i) => ({
          key: String(i?.key || '').slice(0, 160),
          naam: String(i?.naam || '').slice(0, 160),
        }))
      : [];
    const fotos = await verrijkFotos(items);
    return NextResponse.json({ success: true, fotos });
  } catch (e) {
    console.error('Media-verrijking mislukt:', e);
    return NextResponse.json({ success: false, fout: 'Verrijking mislukt.' }, { status: 500 });
  }
}
