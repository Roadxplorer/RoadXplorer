import { NextResponse, NextRequest, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// Belgesprek tijdens samen plannen: geeft een Daily-meetingtoken uit voor de
// gedeelde reis achter deze deelcode en broadcast 'bel_actief' zodat
// reisgenoten zien dat er gebeld wordt. Zelfde token-validatie als de
// share-route (hash + vervaldatum); de Daily-sleutel blijft server-side.
// Hard €0: bij ontbrekende sleutel of BELLEN_UIT=1 weigeren we (fail-soft);
// het Daily-dashboard heeft daarnaast een uitgavenlimiet van $0. Een
// maandelijkse teller (tabel bel_verbruik) bewaakt de 10.000 deelnemer-minuten
// van de gratis laag: per hartslag tellen we één minuut, en nieuwe tokens
// worden geweigerd zodra de limiet bereikt is of de teller niet leesbaar is
// (fail-closed, zodat bellen nooit ongeteld kan doorlopen).

const DAILY_API = 'https://api.daily.co/v1';
const BEL_LIMIET_PER_MAAND = 10_000;

function belMaandKey(): string {
  return new Date().toISOString().slice(0, 7);
}

// Huidige maandteller; null als de teller niet leesbaar is (migratie ontbreekt
// of DB-fout) — de caller weigert dan fail-closed een token uit te geven.
async function leesBelTeller(admin: any, maand: string): Promise<number | null> {
  const { data, error } = await admin
    .from('bel_verbruik')
    .select('deelnemer_minuten')
    .eq('maand', maand)
    .maybeSingle();
  if (error) {
    console.error('Bel-teller lezen mislukt:', error.message);
    return null;
  }
  return typeof data?.deelnemer_minuten === 'number' ? data.deelnemer_minuten : 0;
}

// Tel één deelnemer-minuut bij (atomaire RPC-upsert). Een fout mag een lopend
// gesprek nooit breken; de limiet wordt bij tokenuitgifte bewaakt.
async function telBelMinuut(admin: any, maand: string): Promise<void> {
  const { error } = await admin.rpc('bel_minuten_toevoegen', { p_maand: maand, p_minuten: 1 });
  if (error) console.error('Bel-minuut tellen mislukt:', error.message);
}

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
  } catch {
    // Stil falen — gesprek werkt ook zonder de "er wordt gebeld"-indicatie.
  }
}

async function dailyRequest(apiKey: string, pad: string, init?: RequestInit): Promise<{ status: number; data: any }> {
  const res = await fetch(`${DAILY_API}${pad}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }
  if (process.env.BELLEN_UIT === '1') {
    return NextResponse.json({ success: false, fout: 'Bellen is tijdelijk uitgeschakeld.', code: 'BELLEN_UIT' }, { status: 503 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar.' }, { status: 503 });
  }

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
      // Hartslag van een deelnemer (~elke minuut, plus één direct bij joinen):
      // tel één deelnemer-minuut. Licht conservatieve benadering — bij twijfel
      // liever te vroeg op dan doorbetaald worden.
      if (aan) await telBelMinuut(admin, belMaandKey());
      after(async () => {
        await broadcastBelSignalering(token, { naam, aan, bronId });
      });
      return NextResponse.json({ success: true });
    }

    const apiKey = process.env.DAILY_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ success: false, fout: 'Bellen is niet ingesteld.', code: 'BELLEN_NIET_INGESTELD' }, { status: 503 });
    }

    // Harde maandlimiet van de gratis Daily-laag. Zonder leesbare teller geven
    // we géén token uit (fail-closed); lopende gesprekken worden hiermee niet
    // afgebroken, alleen nieuwe deelnemers tegengehouden.
    const verbruik = await leesBelTeller(admin, belMaandKey());
    if (verbruik === null) {
      return NextResponse.json({ success: false, fout: 'Bellen is niet ingesteld.', code: 'BEL_TELLER_NIET_INGESTELD' }, { status: 503 });
    }
    if (verbruik >= BEL_LIMIET_PER_MAAND) {
      return NextResponse.json({ success: false, fout: 'Bellen is deze maand op — de gratis limiet van 10.000 minuten is bereikt. De chat blijft gewoon werken.', code: 'BEL_LIMIET_BEREIKT' }, { status: 503 });
    }

    // Roomnaam uit een hash van de deelcode afleiden: de ruwe deelcode komt
    // nooit in een Daily-URL of log terecht. De room is 'private', dus zonder
    // geldig meetingtoken (alleen via deze endpoint-validatie) kom je er niet in.
    const roomNaam = `rx-${createHash('sha256').update(`bel:${token}`).digest('hex').slice(0, 20)}`;

    let kamer = await dailyRequest(apiKey, `/rooms/${roomNaam}`);
    if (kamer.status === 404) {
      kamer = await dailyRequest(apiKey, '/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: roomNaam,
          privacy: 'private',
          properties: { enable_recording: false, enable_screenshare: false },
        }),
      });
      if (kamer.status >= 400) {
        // Twee starters tegelijk: de ander heeft de room al aangemaakt.
        kamer = await dailyRequest(apiKey, `/rooms/${roomNaam}`);
      }
    }
    if (kamer.status >= 400 || !kamer.data?.url) {
      console.error('Daily room ophalen/aanmaken mislukt:', kamer.status);
      return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar. Probeer het later opnieuw.' }, { status: 502 });
    }

    const tokenRes = await dailyRequest(apiKey, '/meeting-tokens', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          room_name: roomNaam,
          user_name: naam,
          start_video_off: true,
          exp: Math.floor(Date.now() / 1000) + 2 * 60 * 60,
        },
      }),
    });
    if (tokenRes.status >= 400 || !tokenRes.data?.token) {
      console.error('Daily meetingtoken aanmaken mislukt:', tokenRes.status);
      return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar. Probeer het later opnieuw.' }, { status: 502 });
    }

    after(async () => {
      await broadcastBelSignalering(token, { naam, aan: true, bronId });
    });
    return NextResponse.json({ success: true, roomUrl: kamer.data.url as string, token: tokenRes.data.token as string });
  } catch (fout) {
    console.error('Bel-endpoint fout:', fout);
    return NextResponse.json({ success: false, fout: 'Bellen is nu niet beschikbaar. Probeer het later opnieuw.' }, { status: 500 });
  }
}
