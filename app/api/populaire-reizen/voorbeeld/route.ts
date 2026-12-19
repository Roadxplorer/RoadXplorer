import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 20;

function schoonVoorbeeldPlan(plan: any) {
  const schoon = JSON.parse(JSON.stringify(plan || {}));
  delete schoon.username;
  delete schoon.notities;
  delete schoon._wizardChat;
  delete schoon._chat;
  delete schoon._participants;
  delete schoon._session;
  delete schoon._activity;
  delete schoon._lastChange;
  delete schoon._reiscodeOwnerEmails;
  delete schoon._reiscodeMode;
  delete schoon._reiscodeCreatedAt;
  delete schoon.shareToken;
  delete schoon.sharePaid;
  delete schoon.shareTokenHash;
  delete schoon.reisId;
  delete schoon._generation;
  delete schoon._stepConfirmations;
  delete schoon._fieldConfirmations;
  delete schoon.specifiekeWensen;
  delete schoon.draft;
  delete schoon.updated_at;
  schoon.username = 'Reiziger';
  return schoon;
}

// GET /api/populaire-reizen/voorbeeld?land=Frankrijk
// Geeft een geschoonde voorbeeld-reisplanning van een opgeslagen reis voor dat land.
export async function GET(request: NextRequest) {
  try {
    const land = (request.nextUrl.searchParams.get('land') || '').trim();
    if (!land) return NextResponse.json({ success: false, fout: 'land is verplicht.' }, { status: 400 });
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return NextResponse.json({ success: false, fout: 'Geen databaseconfiguratie.' }, { status: 503 });
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin
      .from('reisplannen')
      .select('id, bestemming, plan_data, updated_at')
      .order('updated_at', { ascending: false })
      .limit(250);
    if (error) return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
    const landLower = land.toLowerCase();
    const rij = (data || []).find((r: any) => {
      const p = r.plan_data || {};
      const best = String(p.bestemming || r.bestemming || '').trim().toLowerCase();
      const heeftDagen = Array.isArray(p.dagPlanningsLijst) && p.dagPlanningsLijst.length > 0;
      return best === landLower && heeftDagen;
    });
    if (!rij) return NextResponse.json({ success: false, fout: 'Geen voorbeeldreis gevonden voor deze bestemming.' }, { status: 404 });
    const plan = schoonVoorbeeldPlan(rij.plan_data);
    return NextResponse.json({ success: true, land: rij.plan_data?.bestemming || rij.bestemming || land, plan_data: plan });
  } catch (e: any) {
    console.error('Voorbeeldreis fout:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
