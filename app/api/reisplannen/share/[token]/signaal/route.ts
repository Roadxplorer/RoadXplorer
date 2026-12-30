import { NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { hashToken } from '@/lib/tokens';
import { publishRealtimeEvent } from '@/lib/realtime-server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { verwijderServerPlanVelden } from '@/lib/security';

const TOEGESTANE_EVENTS = new Set(['kalender_maand', 'typt_wijziging', 'scroll_waarde', 'interactie_waarde', 'chat_bericht', 'bel_actief']);
const VIEW_TOEGESTANE_EVENTS = new Set(['typt_wijziging', 'scroll_waarde', 'interactie_waarde', 'bel_actief']);

async function zoekToken(token: string) {
  const admin = createD1CompatClient();
  const tokenHash = await hashToken(token);
  const secure = await admin
    .from('reisplannen')
    .select('id, bestemming, plan_data, share_role, share_expires_at, updated_at')
    .eq('share_token_hash', tokenHash)
    .maybeSingle();
  if (!secure.error && secure.data) return secure.data;
  const legacy = await admin
    .from('reisplannen')
    .select('id, bestemming, plan_data, share_role, updated_at')
    .eq('share_token', tokenHash)
    .maybeSingle();
  return !legacy.error ? legacy.data : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^\d{8}$/.test(token)) return NextResponse.json({ success: false, fout: 'Ongeldig token.' }, { status: 400 });
  const rate = await checkRateLimit('signaal-get-ip', getClientIp(request), 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ success: false, fout: 'Te veel verzoeken.' }, { status: 429 });
  try {
    const data = await zoekToken(token);
    if (!data) return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    const exp = data.share_expires_at || data.plan_data?._shareExpiresAt || null;
    if (exp && new Date(exp) < new Date()) return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    return NextResponse.json({
      success: true,
      bestemming: data.bestemming,
      plan_data: verwijderServerPlanVelden(data.plan_data || {}),
      share_role: data.share_role || 'edit',
    });
  } catch {
    return NextResponse.json({ success: false, fout: 'Signaal ophalen mislukt.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^\d{8}$/.test(token)) return NextResponse.json({ success: false, fout: 'Ongeldig token.' }, { status: 400 });
  const ipRate = await checkRateLimit('signaal-post-ip', getClientIp(request), 60, 60_000);
  const tokenRate = await checkRateLimit('signaal-post-token', await hashToken(token), 120, 60_000);
  if (!ipRate.allowed || !tokenRate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken.' }, { status: 429 });
  }
  try {
    const body = (await request.json()) as { event?: unknown; payload?: unknown };
    if (typeof body?.event !== 'string' || !TOEGESTANE_EVENTS.has(body.event)) {
      return NextResponse.json({ success: false, fout: 'Onbekend event.' }, { status: 400 });
    }
    const payloadTekst = JSON.stringify(body.payload ?? {});
    if (payloadTekst.length > 10_000) {
      return NextResponse.json({ success: false, fout: 'Payload te groot.' }, { status: 413 });
    }
    const data = await zoekToken(token);
    if (!data) return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    const exp = data.share_expires_at || data.plan_data?._shareExpiresAt || null;
    if (exp && new Date(exp) < new Date()) return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    if ((data.share_role || 'edit') === 'view' && !VIEW_TOEGESTANE_EVENTS.has(body.event)) {
      return NextResponse.json({ success: false, fout: 'Alleen bekijken: signaal niet toegestaan.' }, { status: 403 });
    }
    await publishRealtimeEvent(await hashToken(token), body.event, body.payload ?? {});
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, fout: 'Signaal mislukt.' }, { status: 500 });
  }
}
