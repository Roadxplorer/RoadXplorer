import { NextResponse, NextRequest } from 'next/server';
import { createD1CompatClient } from '@/lib/d1-client';
import { genereerReiscode, hashToken } from '@/lib/tokens';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

const TOKEN_EXPIRY_DAYS = 30;

// POST /api/reisplannen/share-pay
// Maakt een gratis gedeelde reis aan met een 8-cijferige token.
// Vereist geen login/account en geen betaling.
// Body: { plan_data, bestemming?, share_role? }
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit('share-create', ip, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }

    const body = await leesJsonObject<any>(request, 1_000_000);
    const { plan_data: ruwePlanData, bestemming, share_role } = body || {};

    const shareRole = share_role === 'view' ? 'view' : 'edit';

    if (!ruwePlanData || typeof ruwePlanData !== 'object' || Array.isArray(ruwePlanData)) {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }
    const plan_data = Object.fromEntries(
      Object.entries(ruwePlanData).filter(([k]) => !k.startsWith('_') && k !== 'shareToken' && k !== 'sharePaid')
    ) as Record<string, any>;

    const schoonBestemming = (v: unknown) => (typeof v === 'string' && v.trim() && v.trim() !== 'Gedeelde reis') ? v.trim() : '';
    const bestemmingResolved = schoonBestemming(bestemming) || schoonBestemming(plan_data.bestemming);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const admin = createD1CompatClient();
    const now = new Date().toISOString();

    for (let poging = 0; poging < 8; poging += 1) {
      const shareToken = genereerReiscode();
      const tokenHash = await hashToken(shareToken);
      const storedPlanData = {
        ...plan_data,
        bestemming: bestemmingResolved,
        sharePaid: true,
        _reiscodeMode: 'shared',
        _shareExpiresAt: expiresAt,
        _activity: [] as any[],
      };

      const { error: insertError } = await admin
        .from('reisplannen')
        .insert({
          user_id: null,
          bestemming: bestemmingResolved,
          plan_data: storedPlanData,
          share_token: shareToken,
          share_token_hash: tokenHash,
          share_paid: true,
          share_expires_at: expiresAt,
          share_role: shareRole,
          created_at: now,
          updated_at: now,
        });

      if (!insertError) return NextResponse.json({ success: true, token: shareToken });
      if (!String(insertError.message || '').toLowerCase().includes('unique')) {
        console.error('Share-pay insert error:', insertError.message);
        return NextResponse.json({ success: false, fout: 'Kon reis niet opslaan.' }, { status: 500 });
      }
    }

    return NextResponse.json({ success: false, fout: 'Kon geen unieke reiscode genereren.' }, { status: 500 });
  } catch (error: any) {
    console.error('Share-pay error:', error);
    return NextResponse.json(
      { success: false, fout: 'Interne serverfout.' },
      { status: 500 }
    );
  }
}
