import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// Helper: hash token voor opslag
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const TOKEN_EXPIRY_DAYS = 30;

// In-memory fallback voor development zonder Supabase (gedeeld met share-pay route)
// Note: in production with serverless functions, dit werkt niet cross-instance. 
// Voor dev is het prima; productie heeft Supabase.
let devShareStore: Map<string, { plan_data: any; bestemming: string; expiresAt: string }>;
if (typeof globalThis !== 'undefined' && !(globalThis as any).__devShareStore) {
  (globalThis as any).__devShareStore = new Map();
}
devShareStore = (globalThis as any).__devShareStore;

// GET /api/reisplannen/share/[token] — lees gedeelde reisplan (geen login vereist, gratis)
// POST /api/reisplannen/share/[token] — werk gedeeld reisplan bij (gratis, geen betalingscheck)
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Valideer token formaat (8 cijfers)
  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  // Probeer Supabase eerst
  if (url && serviceKey) {
    try {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

      const { data, error } = await admin
        .from('reisplannen')
        .select('id, bestemming, plan_data, share_token_hash, share_expires_at')
        .eq('share_token_hash', tokenHash)
        .maybeSingle();

      if (error || !data) {
        // Fallback naar in-memory store
      } else {
        if (data.share_expires_at && new Date(data.share_expires_at) < new Date()) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }
        return NextResponse.json({
          success: true,
          bestemming: data.bestemming,
          plan_data: data.plan_data || {},
          share_paid: true,
        });
      }
    } catch (e) {
      console.error('Share GET Supabase error:', e);
      // Fallback naar in-memory
    }
  }

  // Development fallback: in-memory store
  const devData = devShareStore.get(tokenHash);
  if (devData) {
    if (devData.expiresAt && new Date(devData.expiresAt) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }
    return NextResponse.json({
      success: true,
      bestemming: devData.bestemming,
      plan_data: devData.plan_data || {},
      share_paid: true,
      dev: true,
    });
  }

  return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  // Probeer Supabase eerst
  if (url && serviceKey) {
    try {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

      const { data: bestaand, error: checkError } = await admin
        .from('reisplannen')
        .select('id, share_expires_at')
        .eq('share_token_hash', tokenHash)
        .maybeSingle();

      if (checkError || !bestaand) {
        // Fallback naar in-memory
      } else {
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
      }
    } catch (e) {
      console.error('Share POST Supabase error:', e);
      // Fallback naar in-memory
    }
  }

  // Development fallback: in-memory store
  const devData = devShareStore.get(tokenHash);
  if (!devData) {
    return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
  }
  if (devData.expiresAt && new Date(devData.expiresAt) < new Date()) {
    return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
  }

  const body = await request.json();
  const { plan_data } = body || {};
  if (!plan_data || typeof plan_data !== 'object') {
    return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
  }

  devShareStore.set(tokenHash, { ...devData, plan_data });
  return NextResponse.json({ success: true });
}