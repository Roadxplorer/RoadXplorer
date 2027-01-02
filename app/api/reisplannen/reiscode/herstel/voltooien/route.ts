import { NextRequest, NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';
import { decryptToken, isGeldigeReiscode } from '@/lib/tokens';
import { hashHerstelToken, isGeldigHerstelToken } from '@/lib/reis-herstel';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit('herstel-voltooien-ip', ip, 30, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const body = await leesJsonObject<any>(request, 10_000);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!isGeldigHerstelToken(token)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige of verlopen herstellink.' }, { status: 400 });
    }
    const tokenHash = await hashHerstelToken(token);
    const admin = createD1CompatClient();
    const { data: rij } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, token_enc, share_expires_at, recovery_email_verified_at, recovery_token_expires_at')
      .eq('recovery_token_hash', tokenHash)
      .maybeSingle();
    if (!rij || !rij.recovery_email_verified_at) {
      return NextResponse.json({ success: false, fout: 'Ongeldige of verlopen herstellink.' }, { status: 404 });
    }
    const expiresAt = typeof rij.recovery_token_expires_at === 'string' ? rij.recovery_token_expires_at : '';
    if (!expiresAt || new Date(expiresAt) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze herstellink is verlopen. Vraag een nieuwe aan.' }, { status: 410 });
    }
    const plan = rij.plan_data || {};
    const shareExp = rij.share_expires_at || plan._shareExpiresAt || null;
    if (shareExp && new Date(shareExp) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze reis is verlopen.' }, { status: 410 });
    }
    let reiscode: string | null = null;
    if (typeof rij.token_enc === 'string' && rij.token_enc) {
      const gedecrypt = await decryptToken(rij.token_enc);
      if (isGeldigeReiscode(gedecrypt)) reiscode = gedecrypt;
    }
    if (!reiscode && typeof plan.shareToken === 'string' && isGeldigeReiscode(plan.shareToken)) {
      reiscode = plan.shareToken;
    }
    if (!reiscode) {
      return NextResponse.json({ success: false, fout: 'Reiscode kon niet worden opgehaald.' }, { status: 500 });
    }
    const { error } = await admin
      .from('reisplannen')
      .update({
        recovery_token_hash: null,
        recovery_token_expires_at: null,
      })
      .eq('id', rij.id);
    if (error) {
      console.error('Hersteltoken wissen mislukt:', error.message);
      return NextResponse.json({ success: false, fout: 'Herstellen mislukt. Probeer het later opnieuw.' }, { status: 500 });
    }
    return NextResponse.json(
      {
        success: true,
        reiscode,
        bestemming: typeof rij.bestemming === 'string' ? rij.bestemming : '',
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e: any) {
    console.error('Herstel voltooien error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
