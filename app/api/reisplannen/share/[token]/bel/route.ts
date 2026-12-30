import { NextResponse, NextRequest } from 'next/server';
import { createHash } from 'crypto';
import { AccessToken } from 'livekit-server-sdk';
import type { VideoGrant } from 'livekit-server-sdk';
import { createD1CompatClient } from '@/lib/d1-client';
import { envValue } from '@/lib/cloudflare';
import { publishRealtimeEvent } from '@/lib/realtime-server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isVerlopen(rij: any): boolean {
  const exp = rij?.share_expires_at || rij?.plan_data?._shareExpiresAt || null;
  return !!exp && new Date(exp) < new Date();
}

async function zoekRij(admin: any, tokenHash: string, kolommen: string) {
  const secure = await admin
    .from('reisplannen')
    .select(`${kolommen},share_expires_at`)
    .eq('share_token_hash', tokenHash)
    .maybeSingle();
  if (!secure.error && secure.data) return secure.data;

  const legacy = await admin
    .from('reisplannen')
    .select(kolommen)
    .eq('share_token', tokenHash)
    .maybeSingle();
  if (!legacy.error && legacy.data) return legacy.data;
  return null;
}

async function broadcastBelSignalering(token: string, payload: Record<string, any>): Promise<void> {
  await publishRealtimeEvent(hashToken(token), 'bel_actief', payload);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }
  if (envValue('BELLEN_UIT') === '1') {
    return NextResponse.json({ success: false, fout: 'Bellen is tijdelijk uitgeschakeld.', code: 'BELLEN_UIT' }, { status: 503 });
  }
  const ipRate = await checkRateLimit('bel-ip', getClientIp(request), 30, 60_000);
  const tokenRate = await checkRateLimit('bel-token', hashToken(token), 30, 60_000);
  if (!ipRate.allowed || !tokenRate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken.' }, { status: 429 });
  }

  const apiKey = envValue('LIVEKIT_API_KEY');
  const apiSecret = envValue('LIVEKIT_API_SECRET');
  if (!apiKey || !apiSecret) {
    return NextResponse.json({ success: false, fout: 'Bellen is niet ingesteld.', code: 'BELLEN_NIET_INGESTELD' }, { status: 503 });
  }

  const body = (await leesJsonObject<any>(request, 20_000)) || {};
  const actie = body?.actie === 'signaal' ? 'signaal' : 'token';
  const naam = typeof body?.naam === 'string' && body.naam.trim() ? body.naam.trim().slice(0, 40) : 'Reisgenoot';
  const bronId = typeof body?.clientId === 'string' && body.clientId.trim() ? body.clientId.trim().slice(0, 64) : null;
  const aan = body?.aan === true;

  try {
    const admin = createD1CompatClient();
    const bestaand = await zoekRij(admin, hashToken(token), 'id');
    if (!bestaand) {
      return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    }
    if (isVerlopen(bestaand)) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }

    if (actie === 'signaal') {
      await broadcastBelSignalering(token, { naam, aan, bronId });
      return NextResponse.json({ success: true });
    }

    const roomNaam = `rx-${createHash('sha256').update(`bel:${token}`).digest('hex').slice(0, 20)}`;
    const uniekeIdentiteit = `${naam}-${(bronId || Math.random().toString(36).slice(2, 8)).slice(0, 48)}`;
    const at = new AccessToken(apiKey, apiSecret, {
      identity: uniekeIdentiteit,
      name: naam,
      ttl: 2 * 60 * 60,
    });
    at.addGrant({ room: roomNaam, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false } as VideoGrant);
    const tokenStr = await at.toJwt();

    await broadcastBelSignalering(token, { naam, aan: true, bronId });
    return NextResponse.json({ success: true, roomName: roomNaam, token: tokenStr });
  } catch (fout: any) {
    console.error('Bel-endpoint fout:', fout?.message || fout);
    return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar. Probeer het later opnieuw.' }, { status: 500 });
  }
}
