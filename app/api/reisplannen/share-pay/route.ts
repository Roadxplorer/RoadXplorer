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

// In-memory fallback voor development zonder Supabase
const devShareStore = new Map<string, { plan_data: any; bestemming: string; expiresAt: string }>();

// POST /api/reisplannen/share-pay
// Maakt een gratis gedeelde reis aan met een 8-cijferige token.
// Vereist geen login/account.
// Body: { plan_data, bestemming? }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { plan_data, bestemming } = body || {};

    if (!plan_data || typeof plan_data !== 'object') {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }

    const bestemmingResolved = (typeof bestemming === 'string' && bestemming.trim())
      ? bestemming.trim()
      : (typeof plan_data.bestemming === 'string' && plan_data.bestemming.trim())
        ? plan_data.bestemming.trim()
        : 'Gedeelde reis';

    // Genereer 8-cijferige token en hash
    const shareToken = generateSecureToken();
    const tokenHash = hashToken(shareToken);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

    // Maak share-record aan in Supabase (via service-role, werkt zonder login)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !serviceKey) {
      // Development fallback: bewaar in memory
      console.warn('Supabase niet geconfigureerd - gebruik in-memory fallback voor share token');
      devShareStore.set(tokenHash, { plan_data: { ...plan_data, shareToken, sharePaid: true }, bestemming: bestemmingResolved, expiresAt });
      return NextResponse.json({ success: true, token: shareToken, dev: true });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const now = new Date().toISOString();
    const { error: insertError } = await admin
      .from('reisplannen')
      .insert({
        user_id: null,
        bestemming: bestemmingResolved,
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