import { NextRequest, NextResponse } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';
import { hashHerstelToken, isGeldigHerstelToken } from '@/lib/reis-herstel';
import { decryptToken, isGeldigeReiscode } from '@/lib/tokens';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit('herstel-email-bevestig-ip', ip, 30, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const body = await leesJsonObject<any>(request, 10_000);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!isGeldigHerstelToken(token)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige of verlopen verificatielink.' }, { status: 400 });
    }
    const tokenHash = await hashHerstelToken(token);
    const admin = createD1CompatClient();
    const { data: rij } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, token_enc, share_expires_at, recovery_verify_expires_at')
      .eq('recovery_verify_token_hash', tokenHash)
      .maybeSingle();
    if (!rij) {
      return NextResponse.json({ success: false, fout: 'Ongeldige of verlopen verificatielink.' }, { status: 404 });
    }
    const expiresAt = typeof rij.recovery_verify_expires_at === 'string' ? rij.recovery_verify_expires_at : '';
    if (!expiresAt || new Date(expiresAt) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze verificatielink is verlopen. Vraag een nieuwe aan.' }, { status: 410 });
    }
    const plan = rij.plan_data || {};
    const shareExp = rij.share_expires_at || plan._shareExpiresAt || null;
    if (shareExp && new Date(shareExp) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze reis is verlopen.' }, { status: 410 });
    }
    const { error } = await admin
      .from('reisplannen')
      .update({
        recovery_email_verified_at: new Date().toISOString(),
        recovery_verify_token_hash: null,
        recovery_verify_expires_at: null,
      })
      .eq('id', rij.id);
    if (error) {
      console.error('Herstel e-mail bevestigen mislukt:', error.message);
      return NextResponse.json({ success: false, fout: 'Bevestigen mislukt. Probeer het later opnieuw.' }, { status: 500 });
    }
    let reiscode: string | null = null;
    if (typeof rij.token_enc === 'string' && rij.token_enc) {
      const gedecrypt = await decryptToken(rij.token_enc);
      if (isGeldigeReiscode(gedecrypt)) reiscode = gedecrypt;
    }
    if (!reiscode && typeof plan.shareToken === 'string' && isGeldigeReiscode(plan.shareToken)) {
      reiscode = plan.shareToken;
    }
    const mode = plan._reiscodeMode === 'shared' || plan.sharePaid === true || (Array.isArray(plan._participants) && plan._participants.length > 0)
      ? 'shared'
      : 'personal';
    return NextResponse.json({
      success: true,
      bestemming: typeof rij.bestemming === 'string' ? rij.bestemming : '',
      reiscode,
      mode,
      melding: 'Je e-mailadres is bevestigd. Je reis wordt geopend…',
    });
  } catch (e: any) {
    console.error('Herstel e-mail bevestigen error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
