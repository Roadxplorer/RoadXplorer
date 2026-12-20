import { NextResponse, NextRequest, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { AccessToken } from 'livekit-server-sdk';
import type { VideoGrant } from 'livekit-server-sdk';

// Belgesprek tijdens samen plannen: geeft een LiveKit-meetingtoken uit voor de
// gedeelde reis achter deze deelcode en broadcast 'bel_actief' zodat
// reisgenoten zien dat er gebeld wordt. Zelfde token-validatie als de
// share-route (hash + vervaldatum); de LiveKit-sleutels blijven server-side.
// Hard €0: bij ontbrekende sleutel of BELLEN_UIT=1 weigeren we (fail-soft);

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

// Zelfde realtime-broadcast als in de share-route: HTTP-API van Realtime,
// mislukken mag het bellen nooit laten falen (client valt terug op de knop).
async function broadcastBelSignalering(token: string, payload: Record<string, any>): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;
  try {
    console.log('[BEL-ROUTE] Sending supabase broadcast', { topic: `reisplan:${token}`, event: 'bel_actief', payload });
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        messages: [{ topic: `reisplan:${token}`, event: 'bel_actief', payload }],
      }),
    });
    console.log('[BEL-ROUTE] Supabase broadcast sent successfully');
  } catch (fout: any) {
    // Stil falen — gesprek werkt ook zonder de "er wordt gebeld"-indicatie.
    console.error('[BEL-ROUTE] Supabase broadcast failed:', fout?.message || fout);
  }
}

// Export van de POST-handler
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }
  if (process.env.BELLEN_UIT === '1') {
    console.log('[BEL-ROUTE] BELLEN_UIT=1, rejecting');
    return NextResponse.json({ success: false, fout: 'Bellen is tijdelijk uitgeschakeld.', code: 'BELLEN_UIT' }, { status: 503 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.log('[BEL-ROUTE] Supabase env missing, rejecting');
    return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar.' }, { status: 503 });
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!apiKey || !apiSecret) {
    console.log('[BEL-ROUTE] LiveKit env missing, rejecting');
    return NextResponse.json({ success: false, fout: 'Bellen is niet ingesteld.', code: 'BELLEN_NIET_INGESTELD' }, { status: 503 });
  }

  console.log('[BEL-ROUTE] Request received', { token, hasUrl: !!url, hasServiceKey: !!serviceKey, hasLiveKitKey: !!apiKey, hasLiveKitSecret: !!apiSecret });

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const actie = body?.actie === 'signaal' ? 'signaal' : 'token';
  const naam = typeof body?.naam === 'string' && body.naam.trim() ? body.naam.trim().slice(0, 40) : 'Reisgenoot';
  const bronId = typeof body?.clientId === 'string' && body.clientId.trim() ? body.clientId.trim().slice(0, 64) : null;
  const aan = body?.aan === true;

  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const bestaand = await zoekRij(admin, hashToken(token), 'id');
    if (!bestaand) {
      return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    }
    if (isVerlopen(bestaand)) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }

    if (actie === 'signaal') {
      // Hartslag van een deelnemer: de bel-status zit al in de realtime-broadcast.
      console.log('[BEL-ROUTE] signaal actie', { naam, aan, bronId });
      after(async () => {
        console.log('[BEL-ROUTE] broadcasting bel_actief via after', { naam, aan, bronId });
        await broadcastBelSignalering(token, { naam, aan, bronId });
      });
      return NextResponse.json({ success: true });
    }

    // LiveKit-token: identiteit is de deelnamer, kamer is gekoppeld aan het
    // share-token (zelfde hash als in de share-route).
    const roomNaam = `rx-${createHash('sha256').update(`bel:${token}`).digest('hex').slice(0, 20)}`;
    const uniekeIdentiteit = `${naam}-${(bronId || Math.random().toString(36).slice(2, 8)).slice(0, 48)}`;
    const at = new AccessToken(apiKey, apiSecret, {
      identity: uniekeIdentiteit,
      name: naam,
      ttl: 2 * 60 * 60,
    });
    at.addGrant({ room: roomNaam, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false } as VideoGrant);
    const tokenStr = await at.toJwt();
    console.log('🎫 LiveKit token generated, room:', roomNaam, '| token preview:', tokenStr?.slice(0, 40) + '…');

    after(async () => {
      console.log('[BEL-ROUTE] broadcasting bel_actief via after (token)', { naam, bronId });
      await broadcastBelSignalering(token, { naam, aan: true, bronId });
    });
    return NextResponse.json({ success: true, roomName: roomNaam, token: tokenStr });
  } catch (fout: any) {
    console.error('Bel-endpoint fout:', fout?.message || fout, '| code:', fout?.code);
    return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar. Probeer het later opnieuw.' }, { status: 500 });
  }
}
