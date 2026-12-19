import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

export const maxDuration = 20;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

type Globals = {
  __devReiscodeStore?: Map<string, any>;
  __reiscodeLookup?: Map<string, number[]>;
};
const g = globalThis as unknown as Globals;
if (!g.__devReiscodeStore) g.__devReiscodeStore = new Map();
if (!g.__reiscodeLookup) g.__reiscodeLookup = new Map();
const devStore = g.__devReiscodeStore;
const lookupLimits = g.__reiscodeLookup;

async function adminClient(): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function zoekOpHash(admin: SupabaseClient, tokenHash: string): Promise<any | null> {
  const a = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token_hash, share_expires_at').eq('share_token_hash', tokenHash).maybeSingle();
  if (!a.error && a.data) return a.data;
  const b = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token, share_expires_at').eq('share_token', tokenHash).maybeSingle();
  if (!b.error && b.data) return b.data;
  return null;
}

function magOpzoeken(ip: string, code: string): boolean {
  const sleutel = `${ip}:${code}`;
  const nu = Date.now();
  const recent = (lookupLimits.get(sleutel) || []).filter((t) => nu - t < 60_000);
  if (recent.length >= 10) return false;
  recent.push(nu);
  lookupLimits.set(sleutel, recent);
  return true;
}

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    if (!/^\d{8}$/.test(code)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige reiscode (8 cijfers).' }, { status: 400 });
    }
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    if (!magOpzoeken(ip, code)) {
      return NextResponse.json({ success: false, fout: 'Te veel pogingen. Probeer het later opnieuw.' }, { status: 429 });
    }
    const tokenHash = hashToken(code);
    const admin = await adminClient();
    let rij: any = null;
    if (admin) {
      rij = await zoekOpHash(admin, tokenHash);
    } else {
      const dev = devStore.get(tokenHash);
      if (dev) rij = { bestemming: dev.bestemming, plan_data: dev.plan_data, share_expires_at: dev.expiresAt };
    }
    if (!rij) return NextResponse.json({ success: false, fout: 'Reis niet gevonden met deze reiscode.' }, { status: 404 });
    const plan = rij.plan_data || {};
    const exp = rij.share_expires_at || plan._shareExpiresAt || null;
    if (exp && new Date(exp) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deze reiscode is verlopen.' }, { status: 410 });
    }
    const mode = plan._reiscodeMode === 'shared' || plan.sharePaid === true || (Array.isArray(plan._participants) && plan._participants.length > 0)
      ? 'shared'
      : 'personal';
    return NextResponse.json({
      success: true,
      mode,
      bestemming: rij.bestemming || plan.bestemming || '',
      plan_data: plan,
    });
  } catch (e: any) {
    console.error('Reiscode lookup error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
