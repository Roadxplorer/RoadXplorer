import { NextRequest, NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';
import {
  HERSTEL_LINK_TTL_MS,
  HERSTEL_MAX_TRIPS_PER_EMAIL,
  genereerHerstelToken,
  hashHerstelEmail,
  hashHerstelToken,
  herstelMail,
  isGeldigHerstelEmail,
  maakHerstelUrl,
  normaliseerHerstelEmail,
  resendConfig,
  sendHerstelMail,
} from '@/lib/reis-herstel';

const GENERIEKE_MELDING = 'Als dit e-mailadres aan een reis gekoppeld en bevestigd is, ontvang je een herstelbericht.';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit('herstel-start-ip', ip, 15, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const body = await leesJsonObject<any>(request, 10_000);
    const email = normaliseerHerstelEmail(body?.email);
    if (!isGeldigHerstelEmail(email)) {
      return NextResponse.json({ success: false, fout: 'Vul een geldig e-mailadres in.' }, { status: 400 });
    }
    const emailHash = await hashHerstelEmail(email);
    const emailRate = await checkRateLimit('herstel-start-email', emailHash, 3, 15 * 60_000);
    if (!emailRate.allowed) {
      return NextResponse.json({ success: true, melding: GENERIEKE_MELDING });
    }

    const admin = createD1CompatClient();
    const { data: rijen } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, share_expires_at')
      .eq('recovery_email_hash', emailHash)
      .not('recovery_email_verified_at', 'is', null)
      .limit(20);
    const actieveRijen = (Array.isArray(rijen) ? rijen : []).filter((rij: any) => {
      const plan = rij.plan_data || {};
      const exp = rij.share_expires_at || plan._shareExpiresAt || null;
      return !exp || new Date(exp) >= new Date();
    }).slice(0, HERSTEL_MAX_TRIPS_PER_EMAIL);

    const resend = resendConfig();
    if (actieveRijen.length > 0 && resend) {
      const origin = new URL(request.url).origin;
      const links: { bestemming: string; url: string }[] = [];
      for (const rij of actieveRijen) {
        const herstelToken = genereerHerstelToken();
        const herstelHash = await hashHerstelToken(herstelToken);
        const expiresAt = new Date(Date.now() + HERSTEL_LINK_TTL_MS).toISOString();
        const { error } = await admin
          .from('reisplannen')
          .update({
            recovery_token_hash: herstelHash,
            recovery_token_expires_at: expiresAt,
          })
          .eq('id', rij.id);
        if (error) continue;
        links.push({
          bestemming: typeof rij.bestemming === 'string' ? rij.bestemming : '',
          url: maakHerstelUrl(origin, 'herstel', herstelToken),
        });
      }
      if (links.length > 0) {
        const mail = herstelMail({ origin, links });
        try {
          await sendHerstelMail(resend, email, mail.subject, mail.text, mail.html);
        } catch (mailFout: any) {
          console.warn('Herstelmail versturen mislukt:', mailFout?.message || mailFout);
        }
      }
    } else if (!resend) {
      console.warn('Herstelmail niet verstuurd: RESEND_API_KEY ontbreekt.');
    }

    return NextResponse.json({ success: true, melding: GENERIEKE_MELDING }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e: any) {
    console.error('Herstel start error:', e?.message || e);
    return NextResponse.json({ success: true, melding: GENERIEKE_MELDING }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
