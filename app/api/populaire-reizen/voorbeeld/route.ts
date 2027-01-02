import { NextResponse } from 'next/server';
import { getD1 } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { verwijderServerPlanVelden } from '@/lib/security';

function schoonVoorbeeldPlan(plan: any) {
  const schoon = JSON.parse(JSON.stringify(plan || {}));
  delete schoon.username;
  delete schoon.notities;
  delete schoon._wizardChat;
  delete schoon._wizardChatVersie;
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
  delete schoon.reiscode;
  delete schoon.reisCode;
  delete schoon.eigenReiscode;
  delete schoon.shareId;
  delete schoon._voorbeeldReis;
  delete schoon.reisId;
  delete schoon._generation;
  delete schoon._stepConfirmations;
  delete schoon._fieldConfirmations;
  delete schoon.specifiekeWensen;
  delete schoon.draft;
  delete schoon.updated_at;
  delete schoon.checklist;
  schoon.username = 'Reiziger';
  const resultaat = verwijderServerPlanVelden(schoon);
  resultaat._voorbeeldReis = true;
  return resultaat;
}

function parsePlan(raw: unknown): any | null {
  try {
    const plan = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return plan && typeof plan === 'object' ? plan : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const rate = await checkRateLimit('populaire-voorbeeld', getClientIp(request), 60, 60_000);
    if (!rate.allowed) return NextResponse.json({ success: false, fout: 'Te veel verzoeken.' }, { status: 429 });
    const land = (new URL(request.url).searchParams.get('land') || '').trim();
    if (!land) return NextResponse.json({ success: false, fout: 'land is verplicht.' }, { status: 400 });
    const db = getD1();
    // Eerst de geseede voorbeeldreizen, daarna een echte opgeslagen reis voor
    // dezelfde bestemming (populaire reizen komen uit de trips-tabel).
    let plan: any = null;
    let landNaam = land;
    const res = await db
      .prepare('SELECT land, plan_data FROM voorbeeldreizen WHERE lower(land) = lower(?) LIMIT 1')
      .bind(land)
      .all<any>();
    const rij = res.results?.[0];
    if (rij) {
      plan = parsePlan(rij.plan_data);
      landNaam = plan?.bestemming || rij.land || land;
    }

    if (!plan) {
      const nu = new Date().toISOString();
      const tripRes = await db
        .prepare(
          `SELECT bestemming, plan_data FROM trips
           WHERE lower(bestemming) = lower(?) AND (expires_at IS NULL OR expires_at > ?)
           ORDER BY updated_at DESC LIMIT 10`
        )
        .bind(land, nu)
        .all<any>();
      for (const trip of tripRes.results || []) {
        const kandidaat = parsePlan(trip.plan_data);
        if (kandidaat && Array.isArray(kandidaat.dagPlanningsLijst) && kandidaat.dagPlanningsLijst.length > 0) {
          plan = kandidaat;
          landNaam = kandidaat.bestemming || trip.bestemming || land;
          break;
        }
      }
    }

    if (!plan) {
      return NextResponse.json(
        { success: false, fout: 'Geen voorbeeldreis gevonden voor deze bestemming.' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: true, land: landNaam, plan_data: schoonVoorbeeldPlan(plan) },
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' } }
    );
  } catch (e: any) {
    console.error('Voorbeeldreis fout:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Interne serverfout.' }, { status: 500 });
  }
}
