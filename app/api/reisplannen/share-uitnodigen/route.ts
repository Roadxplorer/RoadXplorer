import { NextResponse, NextRequest } from 'next/server';
import { createHash } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

// POST /api/reisplannen/share-uitnodigen — verstuur deelcode-uitnodiging per e-mail (server-side via Resend-API).
// E-mailadressen worden niet opgeslagen of gelogd; alleen aantallen/status worden bijgehouden.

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

async function zoekRij(admin: any, tokenHash: string, kolommen: string): Promise<ReisRij | null> {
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
  const apiKey = (envValue('RESEND_API_KEY') || '').trim();
  if (!apiKey) return null;
  const fromEnv = (envValue('RESEND_FROM') || '').trim();
  const from = fromEnv || 'RoadXplorer <noreply@send.roadxplorer.com>';
  return { apiKey, from };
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
  const ipRate = await checkRateLimit('share-invite-ip', getClientIp(request), 10, 60_000);
  if (!ipRate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
  }
  const body = await leesJsonObject<{ token?: unknown; emails?: unknown }>(request, 50_000);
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

  try {
    const admin = createD1CompatClient();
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
    console.error('Share-uitnodigen database error:', e);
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

  const rate = await checkRateLimit('share-invite', tokenHash, 1, RATE_LIMIT_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, fout: 'Even geduld — er is zojuist al een uitnodiging verstuurd.' },
      { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
    );
  }

  const origin = new URL(request.url).origin;
  const link = `${origin}/reisplanner?t=${token}`;
  const onderwerpBestemming = bestemming.replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
  const onderwerp = onderwerpBestemming
    ? `Uitnodiging: onze reis naar ${onderwerpBestemming} — RoadXplorer`
    : 'Je bent uitgenodigd voor een gedeelde reis — RoadXplorer';
  const vervalTekst = expiresRaw
    ? ` De link is geldig tot ${new Date(expiresRaw).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}.`
    : '';

  const text = [
    `Bekijk en vul onze reis in met code ${token}`,
    '',
    `Open de reis: ${link}`,
    `Code: ${token}`,
    vervalTekst,
  ].join('\n');

  const codeGroep = `${token.slice(0, 4)} ${token.slice(4)}`;
  const titelHtml = 'Je bent uitgenodigd voor een gedeelde reis';
  const introHtml = 'De reis staat klaar om samen verder te plannen.';
  const vervalHtml = expiresRaw
    ? `<p style="margin:18px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#5b6b6b;">Let op: deze link is geldig tot <strong>${escapeHtml(new Date(expiresRaw).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }))}</strong>.</p>`
    : '';

  const html = `<!doctype html>
<html lang="nl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#F3EFE8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3EFE8;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #E0D8C3;box-shadow:0 12px 32px rgba(12,59,61,.10);">
        <tr><td align="center" style="background-color:#0C3B3D;padding:36px 28px 32px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#ffffff;letter-spacing:5px;text-transform:uppercase;">RoadXplorer</div>
          <div style="width:48px;height:2px;background-color:#C9A86A;margin:16px auto 0;"></div>
        </td></tr>
        <tr><td align="center" style="padding:40px 40px 36px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:25px;line-height:1.35;color:#123332;">${titelHtml}</h1>
          <p style="margin:0 auto 28px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;color:#4a5d5c;max-width:440px;">${introHtml} Gebruik je persoonlijke deelcode of de knop hieronder.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td align="center" style="background-color:#FAF6EC;border:2px dashed #C9A86A;border-radius:14px;padding:20px 12px;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:3px;color:#9A7F4C;font-weight:bold;">JE DEELCODE</div>
              <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:bold;letter-spacing:6px;color:#123332;margin-top:8px;">${escapeHtml(codeGroep)}</div>
            </td></tr>
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:30px;">
            <tr><td align="center">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr><td align="center" bgcolor="#0C3B3D" style="border-radius:999px;">
                  <a href="${escapeHtml(link)}" target="_blank" style="display:inline-block;padding:16px 38px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:999px;">Open de gedeelde reis</a>
                </td></tr>
              </table>
            </td></tr>
          </table>
          <p style="margin:22px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#5b6b6b;">Werkt de knop niet? Kopieer deze link:<br><a href="${escapeHtml(link)}" style="color:#0C3B3D;text-decoration:underline;word-break:break-all;">${escapeHtml(link)}</a></p>
          ${vervalHtml}
        </td></tr>
        <tr><td align="center" style="padding:26px 36px 32px;border-top:1px solid #E7DEC9;background-color:#FAF8F2;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#0C3B3D;">RoadXplorer</div>
          <p style="margin:10px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#8a8171;max-width:420px;">Je ontvangt deze mail omdat iemand je heeft uitgenodigd voor een gedeelde reis. Deel je code alleen met je reisgenoten.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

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
        fout: `Versturen is mislukt (code ${foutCode}). Probeer het later opnieuw of deel de code handmatig.`,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ success: true, verzonden, mislukt });
}
