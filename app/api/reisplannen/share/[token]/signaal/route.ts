import { NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { hashToken } from '@/lib/tokens';
import { publishRealtimeEvent } from '@/lib/realtime-server';

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^\d{8}$/.test(token)) return NextResponse.json({ success: false, fout: 'Ongeldig token.' }, { status: 400 });
  const admin = createD1CompatClient();
  const tokenHash = await hashToken(token);
  const { data, error } = await admin
    .from('reisplannen')
    .select('id, bestemming, plan_data, share_role, share_expires_at, updated_at')
    .eq('share_token_hash', tokenHash)
    .maybeSingle();
  if (error) return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
  const exp = data.share_expires_at || data.plan_data?._shareExpiresAt || null;
  if (exp && new Date(exp) < new Date()) return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
  return NextResponse.json({ success: true, bestemming: data.bestemming, plan_data: data.plan_data || {}, share_role: data.share_role || 'edit' });
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^\d{8}$/.test(token)) return NextResponse.json({ success: false, fout: 'Ongeldig token.' }, { status: 400 });
  try {
    const body = (await request.json()) as { event?: string; payload?: unknown };
    if (!body?.event || typeof body.event !== 'string') {
      return NextResponse.json({ success: false, fout: 'event ontbreekt' }, { status: 400 });
    }
    await publishRealtimeEvent(await hashToken(token), body.event, body.payload ?? {});
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e?.message || 'signaal mislukt' }, { status: 500 });
  }
}
