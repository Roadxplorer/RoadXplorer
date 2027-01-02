import { NextRequest, NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isGeldigeReiscode, hashToken } from '@/lib/tokens';
import { leesJsonObject } from '@/lib/security';
import {
  HERSTEL_EMAIL_VERIFY_TTL_MS,
  genereerHerstelToken,
  hashHerstelEmail,
  hashHerstelToken,
  isGeldigHerstelEmail,
  maakHerstelUrl,
  normaliseerHerstelEmail,
  resendConfig,
  sendHerstelMail,
  verificatieMail,
} from '@/lib/reis-herstel';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit('herstel-email-ip', ip, 20, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const body = await leesJsonObject<any>(request, 20_000);
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige aanvraag.' }, { status: 400 });
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const email = normaliseerHerstelEmail(body.email);
    if (!isGeldigeReiscode(token)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige reiscode.' }, { status: 400 });
    }
    if (!isGeldigHerstelEmail(email)) {
      return NextResponse.json({ success: false, fout: 'Vul een geldig e-mailadres in.' }, { status: 400 });
    }
    const tokenHash = await hashToken(token);
    const tokenRate = await checkRateLimit('herstel-email-token', tokenHash, 5, 60_000);
    if (!tokenRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const resend = resendConfig();
    if (!resend) {
      return NextResponse.json({ success: false, fout: 'E-mail versturen is niet geconfigureerd.' }, { status: 503 });
    }

    const admin = createD1CompatClient();
    const { data: rij } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, share_expires_at, recovery_email_hash, recovery_email_verified_at')
      .eq('share_token_hash', tokenHash)
      .maybeSingle();
    if (!rij) {
      return NextResponse.json({ success: false, fout: 'Reiscode niet gevonden.' }, { status: 404 });
    }
    const plan = rij.plan_data || {};
    const exp = rij.share_expires_at || plan._shareExpiresAt || null;
    if (exp && new Date(exp) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze reiscode is verlopen.' }, { status: 410 });
    }

    const emailHash = await hashHerstelEmail(email);
    if (rij.recovery_email_hash === emailHash && typeof rij.recovery_email_verified_at === 'string' && rij.recovery_email_verified_at) {
      return NextResponse.json({
        success: true,
        alBevestigd: true,
        melding: 'Dit e-mailadres is al bevestigd voor herstel.',
      });
    }

    const verificatieToken = genereerHerstelToken();
    const verificatieHash = await hashHerstelToken(verificatieToken);
    const verificatieExpiresAt = new Date(Date.now() + HERSTEL_EMAIL_VERIFY_TTL_MS).toISOString();
    const { error } = await admin
      .from('reisplannen')
      .update({
        recovery_email_hash: emailHash,
        recovery_email_verified_at: null,
        recovery_verify_token_hash: verificatieHash,
        recovery_verify_expires_at: verificatieExpiresAt,
        recovery_token_hash: null,
        recovery_token_expires_at: null,
      })
      .eq('id', rij.id);
    if (error) {
      console.error('Herstel e-mail opslaan mislukt:', error.message);
      return NextResponse.json({ success: false, fout: 'Opslaan mislukt. Probeer het later opnieuw.' }, { status: 500 });
    }

    const origin = new URL(request.url).origin;
    const mail = verificatieMail(maakHerstelUrl(origin, 'verifieer', verificatieToken));
    try {
      await sendHerstelMail(resend, email, mail.subject, mail.text, mail.html);
    } catch (mailFout: any) {
      console.warn('Verificatiemail versturen mislukt:', mailFout?.message || mailFout);
      return NextResponse.json({ success: false, fout: 'Verificatiemail versturen is mislukt. Probeer het later opnieuw.' }, { status: 502 });
    }
    return NextResponse.json({
      success: true,
      melding: 'Check je inbox om je e-mailadres te bevestigen. De link is 24 uur geldig.',
    });
  } catch (e: any) {
    console.error('Herstel e-mail error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
