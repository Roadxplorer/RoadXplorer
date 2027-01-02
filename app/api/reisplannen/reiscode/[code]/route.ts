import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { verwijderServerPlanVelden } from '@/lib/security';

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

function adminClient(): any {
  return createD1CompatClient();
}

async function zoekOpHash(admin: any, tokenHash: string): Promise<any | null> {
  const a = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token_hash, share_expires_at').eq('share_token_hash', tokenHash).maybeSingle();
  if (!a.error && a.data) return a.data;
  const b = await admin.from('reisplannen').select('id, bestemming, plan_data, share_token, share_expires_at').eq('share_token', tokenHash).maybeSingle();
  if (!b.error && b.data) return b.data;
  return null;
}

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    if (!/^\d{8}$/.test(code)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige code (8 cijfers).' }, { status: 400 });
    }
    const ip = getClientIp(request);
    const rate = await checkRateLimit('token-lookup', `${ip}:${code}`, 10, 60_000);
    const ipRate = await checkRateLimit('token-lookup-ip', ip, 60, 60_000);
    if (!rate.allowed || !ipRate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel pogingen. Probeer het later opnieuw.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil(((!rate.allowed ? rate.resetAt : ipRate.resetAt) - Date.now()) / 1000))) } }
      );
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
      plan_data: verwijderServerPlanVelden(plan),
    });
  } catch (e: any) {
    console.error('Reiscode lookup error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    if (!/^\d{8}$/.test(code)) {
      return NextResponse.json({ success: false, fout: 'Ongeldige code (8 cijfers).' }, { status: 400 });
    }
    const ip = getClientIp(request);
    const rate = await checkRateLimit('reiscode-delete', `${ip}:${code}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel pogingen. Probeer het later opnieuw.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } },
      );
    }
    const tokenHash = hashToken(code);
    const admin = await adminClient();
    const rij = await zoekOpHash(admin, tokenHash);
    if (!rij) {
      return NextResponse.json({ success: false, fout: 'Reis niet gevonden met deze reiscode.' }, { status: 404 });
    }
    const plan = rij.plan_data || {};
    const mode = plan._reiscodeMode === 'shared' || plan.sharePaid === true || (Array.isArray(plan._participants) && plan._participants.length > 0)
      ? 'shared'
      : 'personal';
    if (mode === 'shared') {
      return NextResponse.json(
        { success: false, fout: 'Gedeelde reizen kunnen niet via deze knop worden verwijderd.' },
        { status: 403 },
      );
    }
    const { error } = await admin.from('reisplannen').delete().eq('id', rij.id);
    if (error) {
      console.error('Reiscode verwijderen mislukt:', error.message);
      return NextResponse.json({ success: false, fout: 'Verwijderen mislukt. Probeer het later opnieuw.' }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error('Reiscode delete error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
