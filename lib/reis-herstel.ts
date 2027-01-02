import { bytesToHex, hashToken } from './tokens';

export const HERSTEL_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const HERSTEL_EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const HERSTEL_LINK_TTL_MS = 20 * 60 * 1000;
export const HERSTEL_MAX_TRIPS_PER_EMAIL = 10;

export function normaliseerHerstelEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '';
}

export function isGeldigHerstelEmail(email: string): boolean {
  return email.length > 3 && email.length <= 254 && HERSTEL_EMAIL_RE.test(email);
}

function envWaarde(key: string): string {
  return String(process.env[key] || '').trim();
}

async function herstelHmacKey(): Promise<CryptoKey> {
  const raw = envWaarde('RECOVERY_EMAIL_HMAC_KEY') || envWaarde('TOKEN_ENC_KEY');
  if (!raw && process.env.NODE_ENV === 'production') {
    throw new Error('RECOVERY_EMAIL_HMAC_KEY ontbreekt in productie.');
  }
  const secret = raw || 'roadxplorer-dev-only-recovery-key';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey(
    'raw',
    digest as unknown as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function hashHerstelEmail(email: string): Promise<string> {
  const genormaliseerd = normaliseerHerstelEmail(email);
  const key = await herstelHmacKey();
  const handtekening = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(genormaliseerd) as unknown as BufferSource,
  );
  return bytesToHex(new Uint8Array(handtekening));
}

export function genereerHerstelToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isGeldigHerstelToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

export async function hashHerstelToken(token: string): Promise<string> {
  return hashToken(token);
}

export function maakHerstelUrl(origin: string, type: 'verifieer' | 'herstel', token: string): string {
  const basis = origin.replace(/\/+$/, '');
  return `${basis}/reisplanner/herstel?type=${type}&token=${encodeURIComponent(token)}`;
}

export function escapeHerstelHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STANDAARD_RESEND_FROM = 'RoadXplorer <noreply@send.roadxplorer.com>';

export function normaliseerResendFrom(raw: string): string {
  const schoon = String(raw || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const alleenEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
  const metNaam = /^[^<>]+<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>$/;
  if (alleenEmail.test(schoon) || metNaam.test(schoon)) return schoon;
  if (schoon) console.warn('RESEND_FROM heeft een ongeldig formaat; standaard afzender wordt gebruikt.');
  return STANDAARD_RESEND_FROM;
}

export function resendConfig(): { apiKey: string; from: string } | null {
  const apiKey = envWaarde('RESEND_API_KEY');
  if (!apiKey) return null;
  return { apiKey, from: normaliseerResendFrom(envWaarde('RESEND_FROM')) };
}

export async function sendHerstelMail(
  cfg: { apiKey: string; from: string },
  naar: string,
  onderwerp: string,
  text: string,
  html: string,
): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [naar], subject: onderwerp, text, html }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || res.statusText || 'mail_fout');
  }
}

export function merkHeaderHtml(origin: string): string {
  const logoUrl = `${String(origin || '').replace(/\/+$/, '')}/logo.png`;
  return `<tr><td style="background-color:#04151E;background-image:linear-gradient(135deg,#04151E 0%,#0B2735 58%,#0B7A7B 135%);padding:26px 30px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="60" valign="middle" style="width:60px;">
          <img src="${escapeHerstelHtml(logoUrl)}" width="56" height="56" alt="RoadXplorer" style="display:block;width:56px;height:56px;border:0;outline:none;border-radius:14px;background-color:#0B2735;">
        </td>
        <td valign="middle" style="padding-left:14px;font-family:Arial,Helvetica,sans-serif;">
          <div style="font-size:22px;font-weight:800;color:#FFFFFF;letter-spacing:-0.3px;line-height:1.1;">Road<span style="color:#55D8CE;">X</span>plorer</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.68);margin-top:5px;letter-spacing:0.2px;font-weight:500;">Travel smarter. Explore further.</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="height:4px;line-height:4px;font-size:0;background-color:#0B7A7B;background-image:linear-gradient(90deg,#0B7A7B 0%,#55D8CE 52%,#D6A23A 100%);">&nbsp;</td></tr>`;
}

function herstelMailLayout(origin: string, titel: string, intro: string, inhoud: string, voetnoot: string): string {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHerstelHtml(titel)}</title></head><body style="margin:0;padding:24px 12px;background-color:#F3EFE8;font-family:Arial,Helvetica,sans-serif;color:#123332;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3EFE8;"><tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #DCE7E5;box-shadow:0 12px 32px rgba(4,21,30,0.08);">
        ${merkHeaderHtml(origin)}
        <tr><td align="center" style="padding:36px 34px 30px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:25px;line-height:1.25;color:#0B2735;">${escapeHerstelHtml(titel)}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.65;color:#4a5d5c;">${escapeHerstelHtml(intro)}</p>
          ${inhoud}
        </td></tr>
        <tr><td align="center" style="padding:18px 32px 26px;border-top:1px solid #EDF3F2;">
          <p style="margin:0;font-size:11px;line-height:1.65;color:#7A8A89;">${escapeHerstelHtml(voetnoot)}</p>
          <p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#9AA8A6;">RoadXplorer &middot; Travel smarter. Explore further.</p>
        </td></tr>
      </table>
    </td></tr></table></body></html>`;
}

export function verificatieMail(link: string): { subject: string; text: string; html: string } {
  let origin = '';
  try { origin = new URL(link).origin; } catch { origin = ''; }
  const inhoud = `<div style="text-align:center;margin-top:26px;">
      <a href="${escapeHerstelHtml(link)}" style="display:inline-block;padding:15px 34px;background-color:#0B7A7B;color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:bold;letter-spacing:0.8px;font-size:14px;">E-mailadres bevestigen</a>
    </div>
    <p style="margin:20px 0 0;text-align:center;font-size:12px;color:#5b6b6b;line-height:1.6;">Of open: <a href="${escapeHerstelHtml(link)}" style="color:#0B7A7B;word-break:break-all;">${escapeHerstelHtml(link)}</a></p>`;
  return {
    subject: 'Bevestig je e-mailadres voor je RoadXplorer-reis',
    text: `Bevestig je e-mailadres voor je RoadXplorer-reis via deze link (24 uur geldig):\n\n${link}\n\nHeb je dit niet aangevraagd? Negeer deze e-mail.`,
    html: herstelMailLayout(
      origin,
      'Bevestig je e-mailadres',
      'Je hebt dit e-mailadres gekoppeld aan je reis om je reiscode later te kunnen herstellen. Bevestig je adres via onderstaande knop. De link is 24 uur geldig en eenmalig.',
      inhoud,
      'Heb je dit niet aangevraagd? Negeer deze e-mail. We bewaren alleen een beveiligde hash van je e-mailadres, niet je adres in platte tekst.',
    ),
  };
}

export function herstelMail(params: {
  origin: string;
  links: Array<{ bestemming: string; url: string }>;
}): { subject: string; text: string; html: string } {
  const links = params.links.slice(0, HERSTEL_MAX_TRIPS_PER_EMAIL);
  const inhoud = `<div style="margin-top:20px;text-align:left;">${links.map((item) => `
    <div style="border:1px solid #DCE7E5;border-radius:16px;padding:16px;margin:0 0 12px;text-align:center;background-color:#F8FBFA;">
      ${item.bestemming ? `<div style="font-size:13px;font-weight:bold;color:#0B2735;margin-bottom:10px;">${escapeHerstelHtml(item.bestemming)}</div>` : ''}
      <a href="${escapeHerstelHtml(item.url)}" style="display:inline-block;padding:12px 26px;background-color:#0B7A7B;color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:bold;letter-spacing:0.5px;font-size:13px;">Reiscode herstellen</a>
    </div>`).join('')}</div>
    <p style="margin:16px 0 0;text-align:center;font-size:12px;color:#5b6b6b;line-height:1.6;">Deze links zijn 20 minuten geldig en eenmalig. In de e-mail staat bewust geen reiscode.</p>`;
  const textRegels = links.map((item) => `${item.bestemming ? `${item.bestemming}: ` : ''}${item.url}`).join('\n');
  return {
    subject: 'Herstel je RoadXplorer-reiscode',
    text: `Je vroeg een herstel aan voor je RoadXplorer-reiscode. Open een van deze eenmalige links (20 minuten geldig):\n\n${textRegels}\n\nHeb je dit niet aangevraagd? Negeer deze e-mail.`,
    html: herstelMailLayout(
      params.origin,
      'Herstel je reiscode',
      'Je vroeg een herstel aan voor je RoadXplorer-reiscode. Gebruik een van de onderstaande knoppen om je reis weer te openen.',
      inhoud,
      'Heb je dit niet aangevraagd? Negeer deze e-mail. De link is 20 minuten geldig en kan maar één keer worden gebruikt.',
    ),
  };
}
