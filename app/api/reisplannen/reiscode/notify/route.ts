import { NextResponse, NextRequest } from 'next/server';
import { createHash } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { decryptToken } from '@/lib/tokens';
import { isGeldigeReiscode } from '@/lib/tokens';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
function escapeHtml(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function resendConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;
  return { apiKey, from: (process.env.RESEND_FROM || '').trim() || 'RoadXplorer <noreply@send.roadxplorer.com>' };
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
type Globals = { __reiscodeNotifyLast?: Map<string, number>; __devReiscodeStore?: Map<string, any> };
const g = globalThis as unknown as Globals;
if (!g.__reiscodeNotifyLast) g.__reiscodeNotifyLast = new Map();
if (!g.__devReiscodeStore) g.__devReiscodeStore = new Map();
const lastSend = g.__reiscodeNotifyLast;
const devStore = g.__devReiscodeStore;

function mailHtml(opts: { titel: string; intro: string; code: string; link: string; extra?: string }) {
  const codeGroep = `${opts.code.slice(0, 4)} ${opts.code.slice(4)}`;
  return `<!doctype html><html lang="nl"><body style="margin:0;padding:24px 12px;background:#F3EFE8;font-family:Arial,Helvetica,sans-serif;color:#123332;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #E0D8C3;">
        <tr><td align="center" style="background:#0C3B3D;padding:28px;color:#fff;font-family:Georgia,serif;font-size:20px;letter-spacing:4px;text-transform:uppercase;">RoadXplorer</td></tr>
        <tr><td align="center" style="padding:34px 32px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:24px;">${escapeHtml(opts.titel)}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4a5d5c;">${escapeHtml(opts.intro)}</p>
          <div style="background:#FAF6EC;border:2px dashed #C9A86A;border-radius:14px;padding:18px 12px;text-align:center;">
            <div style="font-size:11px;letter-spacing:3px;color:#9A7F4C;font-weight:bold;">JULLIE REISCODE</div>
            <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:bold;letter-spacing:6px;margin-top:8px;">${escapeHtml(codeGroep)}</div>
          </div>
          <div style="text-align:center;margin-top:26px;">
            <a href="${escapeHtml(opts.link)}" style="display:inline-block;padding:15px 34px;background:#0C3B3D;color:#fff;text-decoration:none;border-radius:999px;font-weight:bold;letter-spacing:1px;">Open de reisplanning</a>
          </div>
          <p style="margin:20px 0 0;text-align:center;font-size:13px;color:#5b6b6b;">Of open: <a href="${escapeHtml(opts.link)}" style="color:#0C3B3D;">${escapeHtml(opts.link)}</a></p>
          ${opts.extra ? `<p style="margin:16px 0 0;text-align:center;font-size:12px;color:#7a7162;">${escapeHtml(opts.extra)}</p>` : ''}
        </td></tr>
      </table>
    </td></tr></table></body></html>`;
}

// POST /api/reisplannen/reiscode/notify
// { token, emails: string[], ownerEmail? } -> bevestigingsmails naar reizigers
// { herstelEmail } -> stuurt alle reiscodes die aan dit e-mailadres gekoppeld zijn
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

    // --- Reiscode kwijt? Herstel via e-mail ---
    if (typeof body.herstelEmail === 'string' && body.herstelEmail.trim()) {
      const email = body.herstelEmail.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return NextResponse.json({ success: false, fout: 'Vul een geldig e-mailadres in.' }, { status: 400 });
      const herstelRate = await checkRateLimit('herstel', email, 1, 60_000);
      if (!herstelRate.allowed) return NextResponse.json({ success: true, verzonden: 0, melding: 'Er is zojuist al een e-mail verstuurd. Even geduld.' });
      const treffers: { code: string; mode: 'personal' | 'shared'; bestemming: string }[] = [];
      if (admin) {
        let records: any[] = [];
        try {
          const { data } = await admin.from('reisplannen').select('plan_data, bestemming, token_enc').not('share_token_hash', 'is', null).limit(500);
          records = data || [];
        } catch {
          const { data } = await admin.from('reisplannen').select('plan_data, bestemming').not('share_token_hash', 'is', null).limit(500);
          records = data || [];
        }
        for (const r of records) {
          const p = r.plan_data || {};
          const mails = Array.isArray(p._reiscodeOwnerEmails) ? p._reiscodeOwnerEmails.map((x: any) => String(x).toLowerCase()) : [];
          if (!mails.includes(email)) continue;
          let rawCode: string | null = typeof p.shareToken === 'string' && isGeldigeReiscode(p.shareToken) ? p.shareToken : null;
          if (!rawCode && typeof r.token_enc === 'string' && r.token_enc) {
            const gedecrypt = await decryptToken(r.token_enc);
            if (isGeldigeReiscode(gedecrypt)) rawCode = gedecrypt;
          }
          if (!rawCode) continue;
          const exp = p._shareExpiresAt;
          if (exp && new Date(exp) < new Date()) continue;
          treffers.push({ code: rawCode, mode: p._reiscodeMode === 'shared' || p.sharePaid ? 'shared' : 'personal', bestemming: String(r.bestemming || p.bestemming || '') });
          if (treffers.length >= 10) break;
        }
      } else {
        for (const [, dev] of devStore.entries()) {
          const p = dev.plan_data || {};
          const mails = Array.isArray(p._reiscodeOwnerEmails) ? p._reiscodeOwnerEmails.map((x: any) => String(x).toLowerCase()) : [];
          if (mails.includes(email) && p.shareToken) treffers.push({ code: p.shareToken, mode: p._reiscodeMode === 'shared' ? 'shared' : 'personal', bestemming: dev.bestemming || '' });
        }
      }
      // Altijd generieke respons (geen e-mail-enumeratie)
      if (resend && treffers.length > 0) {
        const regels = treffers.map((t) => `• ${t.bestemming ? `${t.bestemming} — ` : ''}reiscode ${t.code} (${t.mode === 'shared' ? 'samen plannen' : 'persoonlijke reis'}): ${origin}/reisplanner?${t.mode === 'shared' ? 't' : 'c'}=${t.code}`);
        await sendMail(
          resend,
          email,
          'Jullie reiscode(s) — RoadXplorer',
          `Hier zijn de reiscodes die aan dit e-mailadres gekoppeld zijn:\n\n${regels.join('\n')}`,
          mailHtml({ titel: 'Jullie reiscodes', intro: 'Hieronder staan de reizen die aan dit e-mailadres gekoppeld zijn.', code: treffers[0].code, link: `${origin}/reisplanner?${treffers[0].mode === 'shared' ? 't' : 'c'}=${treffers[0].code}`, extra: treffers.length > 1 ? regels.join(' · ') : 'Bewaar deze code goed.' })
        ).catch((e) => console.warn('Herstelmail mislukt:', e?.message || e));
      }
      return NextResponse.json({ success: true, melding: 'Als dit e-mailadres bekend is, ontvang je een e-mail met de reiscode(s).' });
    }

    // --- Bevestigingen naar reizigers ---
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

    // Optioneel eigenaar-email opslaan voor herstel
    const ownerEmail = typeof body.ownerEmail === 'string' && EMAIL_RE.test(body.ownerEmail.trim().toLowerCase()) ? body.ownerEmail.trim().toLowerCase() : null;
    if (ownerEmail) {
      if (admin && rij.id) {
        const mails = new Set<string>([...(Array.isArray(plan._reiscodeOwnerEmails) ? plan._reiscodeOwnerEmails : []), ownerEmail]);
        const nieuwPlan = { ...plan, _reiscodeMode: mode, _reiscodeOwnerEmails: [...mails] };
        await admin.from('reisplannen').update({ plan_data: nieuwPlan, updated_at: new Date().toISOString() }).eq('id', rij.id);
      } else {
        const dev = devStore.get(tokenHash);
        if (dev) {
          const mails = new Set<string>([...(Array.isArray(dev.plan_data?._reiscodeOwnerEmails) ? dev.plan_data._reiscodeOwnerEmails : []), ownerEmail]);
          dev.plan_data = { ...dev.plan_data, _reiscodeOwnerEmails: [...mails] };
        }
      }
    }

    const veiligeBestemming = bestemming.replace(/[\r\n]+/g, ' ').slice(0, 80);
    const titel = veiligeBestemming ? `Onze reis naar ${veiligeBestemming} staat klaar` : 'Onze reisplanning staat klaar';
    const intro = 'De reisplanning is opgeslagen. Open hem op elk apparaat met onderstaande reiscode of de knop hieronder.';
    const text = `${titel}\n\n${intro}\n\nReiscode: ${token}\nOpen: ${link}\n\nBewaar deze code goed. Reiscode kwijt? Vraag hem opnieuw op via de website met het e-mailadres waarop je deze mail ontvangt.`;
    const html = mailHtml({ titel, intro, code: token, link, extra: 'Reiscode kwijt? Vraag hem opnieuw op via de website.' });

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
    return NextResponse.json({ success: true, verzonden, mislukt, mode });
  } catch (e: any) {
    console.error('Reiscode notify error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
