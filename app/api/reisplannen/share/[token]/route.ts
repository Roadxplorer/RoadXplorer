import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// Helper: hash token voor opslag
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// In-memory fallback voor development zonder Supabase (gedeeld met share-pay route)
type DevShareEntry = { plan_data: any; bestemming: string; expiresAt: string };
const globalStore = globalThis as any;
if (!globalStore.__devShareStore) globalStore.__devShareStore = new Map<string, DevShareEntry>();
const devShareStore: Map<string, DevShareEntry> = globalStore.__devShareStore;

// Vervaldatum kan in de kolom share_expires_at staan (secure-schema) of in
// plan_data._shareExpiresAt (legacy-schema zonder secure-migratie).
function isVerlopen(rij: any): boolean {
  const exp = rij?.share_expires_at || rij?.plan_data?._shareExpiresAt || null;
  return !!exp && new Date(exp) < new Date();
}

// Zoek rij eerst via beveiligde kolom (share_token_hash), daarna via legacy-kolom (share_token).
async function zoekRij(admin: any, tokenHash: string, kolommen: string) {
  const secure = await admin
    .from('reisplannen')
    .select(`${kolommen},share_expires_at`)
    .eq('share_token_hash', tokenHash)
    .maybeSingle();
  if (!secure.error && secure.data) return secure.data;

  const legacy = await admin
    .from('reisplannen')
    .select(kolommen)
    .eq('share_token', tokenHash)
    .maybeSingle();
  if (!legacy.error && legacy.data) return legacy.data;

  return null;
}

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

      const data = await zoekRij(admin, tokenHash, 'id, bestemming, plan_data');
      if (data) {
        if (isVerlopen(data)) {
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

      const bestaand = await zoekRij(admin, tokenHash, 'id, plan_data');
      if (bestaand) {
        if (isVerlopen(bestaand)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }

        const body = await request.json();
        const { plan_data } = body || {};
        if (!plan_data || typeof plan_data !== 'object') {
          return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
        }

        // Behoud token + vervaldatum uit de bestaande rij
        const oud = bestaand.plan_data || {};
        const mergedPlan = { ...plan_data, sharePaid: true };
        if (oud._shareExpiresAt) mergedPlan._shareExpiresAt = oud._shareExpiresAt;
        if (oud.shareToken) mergedPlan.shareToken = oud.shareToken;

        const now = new Date().toISOString();
        const { error } = await admin
          .from('reisplannen')
          .update({ plan_data: mergedPlan, updated_at: now })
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

  devShareStore.set(tokenHash, { ...devData, plan_data: { ...plan_data, _shareExpiresAt: devData.expiresAt } });
  return NextResponse.json({ success: true });
}
