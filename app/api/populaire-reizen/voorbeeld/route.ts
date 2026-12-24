import { NextResponse, NextRequest } from 'next/server';
import { getD1 } from '@/lib/cloudflare';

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

export async function GET(request: Request) {
  try {
    const land = (new URL(request.url).searchParams.get('land') || '').trim();
    if (!land) return NextResponse.json({ success: false, fout: 'land is verplicht.' }, { status: 400 });
    const db = getD1();
    const res = await db
      .prepare('SELECT land, plan_data FROM voorbeeldreizen WHERE lower(land) = lower(?) LIMIT 1')
      .bind(land)
      .all<any>();
    const rij = res.results?.[0];
    if (!rij) return NextResponse.json({ success: false, fout: 'Geen voorbeeldreis gevonden voor deze bestemming.' }, { status: 404 });
    let plan: any = {};
    try {
      plan = JSON.parse(rij.plan_data || '{}');
    } catch {
      plan = {};
    }
    return NextResponse.json(
      { success: true, land: plan?.bestemming || rij.land || land, plan_data: schoonVoorbeeldPlan(plan) },
      { headers: { 'Cache-Control': 'public, max-age=3600' } }
    );
  } catch (e: any) {
    console.error('Voorbeeldreis fout:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
