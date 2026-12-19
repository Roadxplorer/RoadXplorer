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

// In-memory store voor development zonder Supabase (gedeeld via globalThis met share/[token])
type DevShareEntry = { plan_data: any; bestemming: string; expiresAt: string };
const globalStore = globalThis as any;
if (!globalStore.__devShareStore) globalStore.__devShareStore = new Map<string, DevShareEntry>();
const devShareStore: Map<string, DevShareEntry> = globalStore.__devShareStore;

// POST /api/reisplannen/share-pay
// Maakt een gratis gedeelde reis aan met een 8-cijferige token.
// Vereist geen login/account en geen betaling.
// Body: { plan_data, bestemming? }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { plan_data, bestemming, share_role } = body || {};

    // 'view' = alleen bekijken; alles anders valt terug op 'edit'
    const shareRole = share_role === 'view' ? 'view' : 'edit';

    if (!plan_data || typeof plan_data !== 'object') {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }

    // Lege bestemming blijft leeg (geen placeholder in het plan); de oude
    // placeholder 'Gedeelde reis' normaliseren we naar leeg.
    const schoonBestemming = (v: unknown) => (typeof v === 'string' && v.trim() && v.trim() !== 'Gedeelde reis') ? v.trim() : '';
    const bestemmingResolved = schoonBestemming(bestemming) || schoonBestemming(plan_data.bestemming);

    // Genereer 8-cijferige token en hash
    const shareToken = generateSecureToken();
    const tokenHash = hashToken(shareToken);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();
    // Vervaldatum ook in plan_data bewaren zodat lookup werkt op schema's
    // zonder share_expires_at-kolom.
    const storedPlanData = { ...plan_data, bestemming: bestemmingResolved, shareToken, sharePaid: true, _reiscodeMode: 'shared', _shareExpiresAt: expiresAt, _activity: [] as any[] };

    // Maak share-record aan in Supabase (via service-role, werkt zonder login)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      // Development fallback: bewaar in memory
      console.warn('Supabase niet geconfigureerd - gebruik in-memory fallback voor share token');
      devShareStore.set(tokenHash, { plan_data: storedPlanData, bestemming: bestemmingResolved, expiresAt });
      return NextResponse.json({ success: true, token: shareToken, dev: true });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const now = new Date().toISOString();

    // Eerst de beveiligde kolommen proberen (share_token_hash/share_expires_at).
    // Als de secure-migratie nog niet is toegepast, terugvallen op de bestaande
    // share_token-kolom (met hash) + vervaldatum in plan_data.
    let { error: insertError } = await admin
      .from('reisplannen')
      .insert({
        user_id: null,
        bestemming: bestemmingResolved,
        plan_data: storedPlanData,
        share_token_hash: tokenHash,
        share_paid: true,
        share_expires_at: expiresAt,
        share_role: shareRole,
        created_at: now,
        updated_at: now,
      });

    if (insertError) {
      // Zonder share_role-kolom (secure-migratie nog niet toegepast):
      // probeer opnieuw zonder die kolom, daarna pas het legacy-schema.
      const secureZonderRol = await admin
        .from('reisplannen')
        .insert({
          user_id: null,
          bestemming: bestemmingResolved,
          plan_data: storedPlanData,
          share_token_hash: tokenHash,
          share_paid: true,
          share_expires_at: expiresAt,
          created_at: now,
          updated_at: now,
        });
      if (!secureZonderRol.error) {
        insertError = null;
      }
    }

    if (insertError) {
      const legacy = await admin
        .from('reisplannen')
        .insert({
          user_id: null,
          bestemming: bestemmingResolved,
          plan_data: storedPlanData,
          share_token: tokenHash,
          share_paid: true,
          created_at: now,
          updated_at: now,
        });
      insertError = legacy.error;
    }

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
