import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateSecureToken(): string {
  return String(Math.floor(10000000 + Math.random() * 90000000));
}

const TOKEN_EXPIRY_DAYS = 30;

// POST /api/reisplannen/share-pay
// Maakt een gratis gedeelde reis aan met een 8-cijferige token.
// Vereist geen login/account.
// Body: { plan_data, bestemming }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { plan_data, bestemming } = body || {};

    if (!plan_data || !bestemming) {
      return NextResponse.json({ success: false, fout: 'plan_data en bestemming zijn verplicht.' }, { status: 400 });
    }

    // Genereer 8-cijferige token en hash
    const shareToken = generateSecureToken();
    const tokenHash = hashToken(shareToken);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

    // Maak share-record aan in Supabase (via service-role, werkt zonder login)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const now = new Date().toISOString();
    const { error: insertError } = await admin
      .from('reisplannen')
      .insert({
        user_id: null,
        bestemming,
        plan_data: { ...plan_data, shareToken, sharePaid: true },
        share_token_hash: tokenHash,
        share_paid: true,
        share_expires_at: expiresAt,
        created_at: now,
        updated_at: now,
      });

    if (insertError) {
      return NextResponse.json({ success: false, fout: `Kon reis niet opslaan: ${insertError.message}` }, { status: 500 });
    }

    return NextResponse.json({ success: true, token: shareToken });
  } catch (error: any) {
    console.error('Share-pay error:', error);
    return NextResponse.json(
      { success: false, fout: error.message || 'Interne serverfout.' },
      { status: 500 }
    );
  }
}