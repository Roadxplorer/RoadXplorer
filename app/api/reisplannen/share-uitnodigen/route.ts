import { NextResponse, NextRequest } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// POST /api/reisplannen/share-uitnodigen — verstuur deelcode-uitnodiging per e-mail (server-side via Resend-API).
// E-mailadressen worden niet opgeslagen of gelogd; alleen aantallen/status worden bijgehouden.

export const maxDuration = 60;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// In-memory fallback voor development zonder Supabase (gedeeld met share-routes)
type DevShareEntry = { plan_data: { bestemming?: string } & Record<string, unknown>; bestemming: string; expiresAt: string };
type ReisRij = {
  share_expires_at?: string | null;
  bestemming?: string | null;
  plan_data?: { _shareExpiresAt?: string; bestemming?: string } & Record<string, unknown>;
};
type ShareGlobals = {
  __devShareStore?: Map<string, DevShareEntry>;
  __shareMailLastSend?: Map<string, number>;
};
const globalStore = globalThis as unknown as ShareGlobals;
if (!globalStore.__devShareStore) globalStore.__devShareStore = new Map<string, DevShareEntry>();
const devShareStore: Map<string, DevShareEntry> = globalStore.__devShareStore;

// Best-effort rate-limit per token (in-memory; serverless instances zijn niet gedeeld)
if (!globalStore.__shareMailLastSend) globalStore.__shareMailLastSend = new Map<string, number>();
const lastSendStore: Map<string, number> = globalStore.__shareMailLastSend;

function isVerlopen(rij: ReisRij | null | undefined): boolean {
  const exp = rij?.share_expires_at || rij?.plan_data?._shareExpiresAt || null;
  return !!exp && new Date(exp) < new Date();
}

async function zoekRij(admin: SupabaseClient, tokenHash: string, kolommen: string): Promise<ReisRij | null> {
  const secure = (await admin
    .from('reisplannen')
    .select(`${kolommen},share_expires_at`)
    .eq('share_token_hash', tokenHash)
    .maybeSingle()) as unknown as { data: ReisRij | null; error: unknown };
  if (!secure.error && secure.data) return secure.data;

  const legacy = (await admin
    .from('reisplannen')
    .select(kolommen)
    .eq('share_token', tokenHash)
    .maybeSingle()) as unknown as { data: ReisRij | null; error: unknown };
  if (!legacy.error && legacy.data) return legacy.data;

  return null;
}

function escapeHtml(tekst: string): string {
  return tekst
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ONTVANGERS = 5;
const RATE_LIMIT_MS = 60_000;

// Resend-configuratie uit env (strikt server-only, nooit NEXT_PUBLIC_).
// RESEND_API_KEY (verplicht), RESEND_FROM (optioneel; standaard afzender op
// het geverifieerde subdomein send.roadxplorer.com).
function resendConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;
  const fromEnv = (process.env.RESEND_FROM || '').trim();
  const from = fromEnv || 'RoadXplorer <noreply@send.roadxplorer.com>';
  const keyHash6 = createHash('sha256').update(apiKey).digest('hex').slice(0, 6);
  const diag = `[resend-v6] from=${from} keyLen=${apiKey.length} hash=${keyHash6}`;
  console.log('[share-uitnodigen] resend', { from, keyLen: apiKey.length, keyHash6 });
  return { apiKey, from, diag };
}

async function verstuurViaResend(
  cfg: { apiKey: string; from: string },
  naar: string,
  onderwerp: string,
  text: string,
  html: string
): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [naar], subject: onderwerp, text, html }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
    const detail = [data?.name, data?.message].filter(Boolean).join(': ') || res.statusText;
    const err = new Error(detail) as Error & { responseCode?: number };
    err.responseCode = res.status;
    throw err;
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; emails?: unknown } | null;
  if (!body) {
    return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
  }

  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldige deelcode.' }, { status: 400 });
  }

  const ruweEmails: string[] = Array.isArray(body?.emails)
    ? body.emails.filter((e: unknown) => typeof e === 'string')
    : [];
  const emails = [...new Set(ruweEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (emails.length === 0 || emails.length > MAX_ONTVANGERS) {
    return NextResponse.json(
      { success: false, fout: `Vul 1 t/m ${MAX_ONTVANGERS} e-mailadressen in.` },
      { status: 400 }
    );
  }
  if (emails.some((e) => e.length > 254 || !EMAIL_RE.test(e))) {
    return NextResponse.json(
      { success: false, fout: 'Een of meer e-mailadressen zijn ongeldig.' },
      { status: 400 }
    );
  }

  const tokenHash = hashToken(token);
  let bestemming = '';
  let expiresRaw: string | null = null;
  let gevonden = false;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    try {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const data = await zoekRij(admin, tokenHash, 'id,bestemming,plan_data');
      if (data) {
        if (isVerlopen(data)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }
        gevonden = true;
        bestemming = String(data.bestemming || data.plan_data?.bestemming || '').slice(0, 80);
        expiresRaw = data.share_expires_at || data.plan_data?._shareExpiresAt || null;
      }
    } catch (e) {
      console.error('Share-uitnodigen Supabase error:', e);
    }
  }

  if (!gevonden) {
    const devData = devShareStore.get(tokenHash);
    if (devData) {
      if (devData.expiresAt && new Date(devData.expiresAt) < new Date()) {
        return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
      }
      gevonden = true;
      bestemming = String(devData.bestemming || devData.plan_data?.bestemming || '').slice(0, 80);
      expiresRaw = devData.expiresAt || null;
    }
  }

  if (!gevonden) {
    return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
  }

  const resend = resendConfig();
  if (!resend) {
    return NextResponse.json(
      { success: false, fout: 'E-mail versturen is nog niet beschikbaar. Deel de code handmatig.' },
      { status: 503 }
    );
  }

  const nu = Date.now();
  const laatste = lastSendStore.get(tokenHash) || 0;
  if (nu - laatste < RATE_LIMIT_MS) {
    return NextResponse.json(
      { success: false, fout: 'Even geduld — er is zojuist al een uitnodiging verstuurd.' },
      { status: 429 }
    );
  }
  lastSendStore.set(tokenHash, nu);

  const origin = new URL(request.url).origin;
  const link = `${origin}/reisplanner?t=${token}`;
  const onderwerp = bestemming
    ? `Uitnodiging: onze reis naar ${bestemming} — RoadXplorer`
    : 'Uitnodiging: onze camperreis op RoadXplorer';
  const vervalTekst = expiresRaw
    ? ` De link is geldig tot ${new Date(expiresRaw).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}.`
    : '';

  const text = [
    `Bekijk en vul onze camperreis in met code ${token}`,
    '',
    `Open de reis: ${link}`,
    `Code: ${token}`,
    vervalTekst,
  ].join('\n');

  const html = [
    `<p>Bekijk en vul onze camperreis in met code <strong>${escapeHtml(token)}</strong></p>`,
    `<p><a href="${escapeHtml(link)}">Open de gedeelde reis</a></p>`,
    `<p>Code: ${escapeHtml(token)}${vervalTekst ? escapeHtml(vervalTekst) : ''}</p>`,
  ].join('\n');

  let verzonden = 0;
  let mislukt = 0;
  let foutCode = '';
  for (const email of emails) {
    try {
      await verstuurViaResend(resend, email, onderwerp, text, html);
      verzonden += 1;
    } catch (e) {
      mislukt += 1;
      const err = e as { code?: string; responseCode?: number; message?: string };
      const code = err.responseCode ? String(err.responseCode) : (err.code || 'onbekend');
      if (!foutCode) foutCode = code;
      console.error('Share-uitnodigen Resend error:', code, err.message);
    }
  }

  if (verzonden === 0) {
    return NextResponse.json(
      {
        success: false,
        verzonden: 0,
        mislukt,
        foutCode,
        fout: `Versturen is mislukt (code ${foutCode}). [diag ${resend.diag}] Deel de code handmatig.`,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ success: true, verzonden, mislukt });
}
