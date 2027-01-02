import { NextResponse, NextRequest } from 'next/server';
import { createHash } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { merkHeaderHtml, resendConfig } from '@/lib/reis-herstel';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
function escapeHtml(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
async function sendMail(cfg: { apiKey: string; from: string }, naar: string, onderwerp: string, text: string, html: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [naar], subject: onderwerp, text, html }),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw new Error(d?.message || res.statusText || 'mail_fout');
  }
}
function adminClient(): any {
  return createD1CompatClient();
}
async function zoekOpHash(admin: any, tokenHash: string): Promise<any | null> {
  const a = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token_hash, share_expires_at').eq('share_token_hash', tokenHash).maybeSingle();
  if (!a.error && a.data) return a.data;
  const b = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token, share_expires_at').eq('share_token', tokenHash).maybeSingle();
  if (!b.error && b.data) return b.data;
  return null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Globals = { __devReiscodeStore?: Map<string, any> };
const g = globalThis as unknown as Globals;
if (!g.__devReiscodeStore) g.__devReiscodeStore = new Map();
const devStore = g.__devReiscodeStore;

function mailHtml(opts: { origin: string; titel: string; intro: string; code: string; link: string; extra?: string }) {
  const codeGroep = `${opts.code.slice(0, 4)} ${opts.code.slice(4)}`;
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(opts.titel)}</title></head><body style="margin:0;padding:24px 12px;background-color:#F3EFE8;font-family:Arial,Helvetica,sans-serif;color:#123332;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3EFE8;"><tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #DCE7E5;box-shadow:0 12px 32px rgba(4,21,30,0.08);">
        ${merkHeaderHtml(opts.origin)}
        <tr><td align="center" style="padding:36px 34px 30px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:25px;line-height:1.25;color:#0B2735;">${escapeHtml(opts.titel)}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.65;color:#4a5d5c;">${escapeHtml(opts.intro)}</p>
          <div style="background-color:#FAF6EC;border:2px dashed #C9A86A;border-radius:16px;padding:18px 12px;text-align:center;">
            <div style="font-size:11px;letter-spacing:3px;color:#9A7F4C;font-weight:bold;">JULLIE REISCODE</div>
            <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:bold;letter-spacing:6px;margin-top:8px;color:#0B2735;">${escapeHtml(codeGroep)}</div>
          </div>
          <div style="text-align:center;margin-top:26px;">
            <a href="${escapeHtml(opts.link)}" style="display:inline-block;padding:15px 34px;background-color:#0B7A7B;color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:bold;letter-spacing:0.8px;font-size:14px;">Open de reisplanning</a>
          </div>
          <p style="margin:20px 0 0;text-align:center;font-size:12px;color:#5b6b6b;line-height:1.6;">Of open: <a href="${escapeHtml(opts.link)}" style="color:#0B7A7B;word-break:break-all;">${escapeHtml(opts.link)}</a></p>
          ${opts.extra ? `<p style="margin:16px 0 0;text-align:center;font-size:12px;color:#7a7162;line-height:1.6;">${escapeHtml(opts.extra)}</p>` : ''}
        </td></tr>
        <tr><td align="center" style="padding:18px 32px 26px;border-top:1px solid #EDF3F2;">
          <p style="margin:0;font-size:11px;line-height:1.65;color:#7A8A89;">Deze e-mail is verstuurd via RoadXplorer. Bewaar je reiscode goed en deel hem alleen met mensen die je vertrouwt.</p>
          <p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#9AA8A6;">RoadXplorer &middot; Travel smarter. Explore further.</p>
        </td></tr>
      </table>
    </td></tr></table></body></html>`;
}

// POST /api/reisplannen/reiscode/notify
// { token, emails: string[] } -> bevestigingsmails naar reizigers
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as any;
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
    const ipRate = await checkRateLimit('notify-ip', getClientIp(request), 15, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const resend = resendConfig();
    const admin = await adminClient();
    const origin = new URL(request.url).origin;

    if (body.herstelEmail !== undefined || body.ownerEmail !== undefined) {
      return NextResponse.json(
        { success: false, fout: 'Deze herstelroute is vervallen. Gebruik de hersteloptie op de reisplanner.' },
        { status: 410 },
      );
    }

    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!/^\d{8}$/.test(token)) return NextResponse.json({ success: false, fout: 'Ongeldige reiscode.' }, { status: 400 });
    const ruwe: string[] = Array.isArray(body.emails) ? body.emails.filter((x: any) => typeof x === 'string') : [];
    const emails = [...new Set(ruwe.map((e) => e.trim().toLowerCase()).filter(Boolean))];
    if (emails.length === 0 || emails.length > 5) return NextResponse.json({ success: false, fout: 'Vul 1 t/m 5 e-mailadressen in.' }, { status: 400 });
    if (emails.some((e) => e.length > 254 || !EMAIL_RE.test(e))) return NextResponse.json({ success: false, fout: 'Een of meer e-mailadressen zijn ongeldig.' }, { status: 400 });
    if (!resend) return NextResponse.json({ success: false, fout: 'E-mail versturen is niet geconfigureerd. Deel de code of link handmatig.' }, { status: 503 });

    const tokenHash = hashToken(token);
    let rij: any = null;
    if (admin) rij = await zoekOpHash(admin, tokenHash);
    else {
      const dev = devStore.get(tokenHash);
      if (dev) rij = { bestemming: dev.bestemming, plan_data: dev.plan_data, share_expires_at: dev.expiresAt };
    }
    if (!rij) return NextResponse.json({ success: false, fout: 'Reiscode niet gevonden.' }, { status: 404 });
    const plan = rij.plan_data || {};
    const exp = rij.share_expires_at || plan._shareExpiresAt || null;
    if (exp && new Date(exp) < new Date()) return NextResponse.json({ success: false, fout: 'Deze reiscode is verlopen.' }, { status: 410 });
    const mode: 'personal' | 'shared' = plan._reiscodeMode === 'shared' || plan.sharePaid === true || (Array.isArray(plan._participants) && plan._participants.length > 0) ? 'shared' : 'personal';
    const bestemming = String(rij.bestemming || plan.bestemming || '').trim();
    const link = `${origin}/reisplanner?${mode === 'shared' ? 't' : 'c'}=${token}`;

    const notifyRate = await checkRateLimit('notify', tokenHash, 1, 30_000);
    if (!notifyRate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Even geduld — er is zojuist al een bevestiging verstuurd.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((notifyRate.resetAt - Date.now()) / 1000))) } }
      );
    }

    const veiligeBestemming = bestemming.replace(/[\r\n]+/g, ' ').slice(0, 80);
    const titel = veiligeBestemming ? `Onze reis naar ${veiligeBestemming} staat klaar` : 'Onze reisplanning staat klaar';
    const intro = 'De reisplanning is opgeslagen. Open hem op elk apparaat met onderstaande reiscode of de knop hieronder.';
    const text = `${titel}\n\n${intro}\n\nReiscode: ${token}\nOpen: ${link}\n\nBewaar deze code goed. Reiscode kwijt? Vraag hem opnieuw op via de website met het e-mailadres dat je aan de reis hebt gekoppeld en bevestigd.`;
    const html = mailHtml({ origin, titel, intro, code: token, link, extra: 'Reiscode kwijt? Vraag hem opnieuw op via de website.' });

    const resultaten: { email: string; ok: boolean; fout?: string }[] = [];
    for (const email of emails) {
      try {
        await sendMail(resend, email, titel, text, html);
        resultaten.push({ email, ok: true });
      } catch (e: any) {
        resultaten.push({ email, ok: false, fout: e?.message || 'Versturen mislukt' });
      }
    }
    const verzonden = resultaten.filter((r) => r.ok).length;
    const mislukt = resultaten.length - verzonden;
    if (verzonden === 0) {
      return NextResponse.json({ success: false, fout: 'Versturen is mislukt. Probeer het later opnieuw of deel de code handmatig.', verzonden, mislukt }, { status: 502 });
    }
    return NextResponse.json({ success: true, verzonden, mislukt, mode, resultaten });
  } catch (e: any) {
    console.error('Reiscode notify error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
