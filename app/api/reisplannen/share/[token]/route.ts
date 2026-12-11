import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// Helper: hash token voor opslag
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Helper: genereer veilige token (24 bytes = 48 hex chars)
function generateSecureToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

const TOKEN_EXPIRY_DAYS = 30;

// GET /api/reisplannen/share/[token] — lees gedeelde reisplan (geen login vereist, maar betaald-check)
// POST /api/reisplannen/share/[token] — werk gedeeld reisplan bij (enkel als betaald)
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
  }

  // Valideer token formaat (alleen hex, 48 chars)
  if (!/^[a-f0-9]{48}$/i.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data, error } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, share_paid, share_token_hash, share_expires_at')
      .eq('share_token_hash', tokenHash)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    }

    // Check vervaldatum
    if (data.share_expires_at && new Date(data.share_expires_at) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }

    // Server-side betaald-check
    if (!data.share_paid) {
      return NextResponse.json({ success: false, fout: 'Deze reis is niet betaald voor delen.' }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      bestemming: data.bestemming,
      plan_data: data.plan_data || {},
      share_paid: Boolean(data.share_paid),
    });
  } catch (e) {
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
  }

  if (!/^[a-f0-9]{48}$/i.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    // Check of de token betaald is en niet verlopen
    const { data: bestaand, error: checkError } = await admin
      .from('reisplannen')
      .select('id, share_paid, share_expires_at')
      .eq('share_token_hash', tokenHash)
      .maybeSingle();

    if (checkError || !bestaand) {
      return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
    }

    if (!bestaand.share_paid) {
      return NextResponse.json({ success: false, fout: 'Deze reis is niet betaald voor delen.' }, { status: 403 });
    }

    if (bestaand.share_expires_at && new Date(bestaand.share_expires_at) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }

    const body = await request.json();
    const { plan_data } = body || {};
    if (!plan_data || typeof plan_data !== 'object') {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const { error } = await admin
      .from('reisplannen')
      .update({ plan_data, updated_at: now })
      .eq('id', bestaand.id);

    if (error) {
      return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e.message || 'Interne serverfout.' }, { status: 500 });
  }
}
