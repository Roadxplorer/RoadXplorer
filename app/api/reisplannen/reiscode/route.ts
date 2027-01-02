import { NextResponse, NextRequest } from 'next/server';
import { createHash, randomInt } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

type DevEntry = { plan_data: any; bestemming: string; expiresAt: string };
type Globals = { __devReiscodeStore?: Map<string, DevEntry> };
const g = globalThis as unknown as Globals;
if (!g.__devReiscodeStore) g.__devReiscodeStore = new Map<string, DevEntry>();
const devStore: Map<string, DevEntry> = g.__devReiscodeStore;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function nieuweCode(): string {
  return String(randomInt(10000000, 100000000));
}

function isVerlopen(plan: any, expiresAt?: string | null): boolean {
  const exp = expiresAt || plan?._shareExpiresAt || null;
  return !!exp && new Date(exp) < new Date();
}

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

// POST /api/reisplannen/reiscode
// Maakt een reiscode aan of werkt een bestaande code bij.
// Body: { token?: string, plan_data: object, bestemming?: string, mode?: 'personal'|'shared', ownerEmail?: string }
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit('reiscode-post-ip', ip, 40, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
    }
    const body = await leesJsonObject<any>(request, 1_000_000);
    if (!body || typeof body.plan_data !== 'object' || !body.plan_data) {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }
    if (body.plan_data?._voorbeeldReis === true) {
      return NextResponse.json(
        { success: false, fout: 'Voorbeeldreizen kunnen niet worden opgeslagen.' },
        { status: 403 },
      );
    }
    const mode = body.mode === 'shared' ? 'shared' : 'personal';
    const bestemming = String(body.bestemming || body.plan_data?.bestemming || '').trim().slice(0, 120);
    const ownerEmail = typeof body.ownerEmail === 'string' && body.ownerEmail.includes('@')
      ? body.ownerEmail.trim().toLowerCase().slice(0, 254)
      : null;
    const admin = await adminClient();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    if (typeof body.token === 'string' && /^\d{8}$/.test(body.token)) {
      const token = body.token.trim();
      const tokenHash = hashToken(token);
      const tokenRate = await checkRateLimit('reiscode-update-token', tokenHash, 30, 60_000);
      if (!tokenRate.allowed) {
        return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
      }
      if (!admin) {
        const bestaand = devStore.get(tokenHash);
        if (!bestaand) return NextResponse.json({ success: false, fout: 'Reiscode niet gevonden.' }, { status: 404 });
        const mails = new Set<string>(Array.isArray(bestaand.plan_data?._reiscodeOwnerEmails) ? bestaand.plan_data._reiscodeOwnerEmails : []);
        const schoneClientPlan = Object.fromEntries(Object.entries(body.plan_data || {}).filter(([k]) => !k.startsWith('_') && k !== 'shareToken'));
        const bewaardeMode = bestaand.plan_data?._reiscodeMode === 'shared' ? 'shared' : (bestaand.plan_data?._reiscodeMode === 'personal' ? 'personal' : mode);
        bestaand.plan_data = {
          ...bestaand.plan_data,
          ...schoneClientPlan,
          bestemming,
          _reiscodeMode: bewaardeMode,
          _reiscodeOwnerEmails: [...mails],
          _shareExpiresAt: bestaand.expiresAt || expiresAt,
        };
        bestaand.bestemming = bestemming;
        bestaand.expiresAt = bestaand.expiresAt || expiresAt;
        return NextResponse.json({ success: true, token, mode: bewaardeMode, bijgewerkt: true });
      }
      const bestaand = await zoekOpHash(admin, tokenHash);
      if (!bestaand) return NextResponse.json({ success: false, fout: 'Reiscode niet gevonden.' }, { status: 404 });
      const oudPlan = bestaand.plan_data || {};
      const mails = new Set<string>(Array.isArray(oudPlan._reiscodeOwnerEmails) ? oudPlan._reiscodeOwnerEmails : []);
      const schoneClientPlan = Object.fromEntries(Object.entries(body.plan_data || {}).filter(([k]) => !k.startsWith('_') && k !== 'shareToken' && k !== 'sharePaid'));
      const behouden: Record<string, any> = {};
      for (const k of ['sharePaid', '_participants', '_session', '_chat', '_wizardChat', '_wizardChatVersie', '_generation', '_stepConfirmations', '_fieldConfirmations', '_activity', '_lastChange', '_shareExpiresAt']) {
        if (oudPlan[k] !== undefined) behouden[k] = oudPlan[k];
      }
      const bewaardeMode = oudPlan._reiscodeMode === 'shared' ? 'shared' : (oudPlan._reiscodeMode === 'personal' ? 'personal' : mode);
      const bewaardeExpiry = bestaand.share_expires_at || oudPlan._shareExpiresAt || expiresAt;
      const nieuwPlan = {
        ...oudPlan,
        ...schoneClientPlan,
        ...behouden,
        bestemming,
        _reiscodeMode: bewaardeMode,
        _reiscodeOwnerEmails: [...mails],
        _shareExpiresAt: bewaardeExpiry,
      };
      delete nieuwPlan.shareToken;
      const { error } = await admin.from('reisplannen').update({
        bestemming,
        plan_data: nieuwPlan,
        share_expires_at: bewaardeExpiry,
        updated_at: now,
      }).eq('id', bestaand.id);
      if (error) {
        console.error('Reiscode update error:', error.message);
        return NextResponse.json({ success: false, fout: 'Opslaan mislukt.' }, { status: 500 });
      }
      return NextResponse.json({ success: true, token, mode: bewaardeMode, bijgewerkt: true });
    }

    // Nieuwe reiscode genereren (uniek)
    for (let poging = 0; poging < 8; poging++) {
      const token = nieuweCode();
      const tokenHash = hashToken(token);
      const schoneClientPlan = Object.fromEntries(Object.entries(body.plan_data || {}).filter(([k]) => !k.startsWith('_') && k !== 'shareToken' && k !== 'sharePaid'));
      const storedPlan = {
        ...schoneClientPlan,
        bestemming,
        sharePaid: false,
        _reiscodeMode: mode,
        _reiscodeCreatedAt: now,
        _reiscodeOwnerEmails: ownerEmail ? [ownerEmail] : [],
        _shareExpiresAt: expiresAt,
      };
      if (!admin) {
        if (devStore.has(tokenHash)) continue;
        devStore.set(tokenHash, { plan_data: storedPlan, bestemming, expiresAt });
        return NextResponse.json({ success: true, token, mode });
      }
      const bestaand = await zoekOpHash(admin, tokenHash);
      if (bestaand) continue;
      const { error } = await admin.from('reisplannen').insert({
        user_id: null,
        bestemming,
        plan_data: storedPlan,
        share_token: token,
        share_token_hash: tokenHash,
        share_paid: false,
        share_role: 'edit',
        share_expires_at: expiresAt,
        created_at: now,
        updated_at: now,
      });
      if (!error) return NextResponse.json({ success: true, token, mode });
      // Legacy schema fallback zonder share_token_hash/expires kolommen
      const legacy = await admin.from('reisplannen').insert({
        user_id: null,
        bestemming,
        plan_data: storedPlan,
        share_token: tokenHash,
        share_paid: false,
        created_at: now,
        updated_at: now,
      });
      if (!legacy.error) return NextResponse.json({ success: true, token, mode });
    }
    return NextResponse.json({ success: false, fout: 'Kon geen reiscode genereren.' }, { status: 500 });
  } catch (e: any) {
    console.error('Reiscode save error:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
