import { NextResponse } from 'next/server';
import { getD1 } from '@/lib/cloudflare';
import { getDestinationImage, fallbackImage } from '@/app/reisplanner/components/destination-images';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

function isTestBestemming(naam: string): boolean {
  return /^(test|voorbeeldtest|pers\/test|perstest|promisetest|gedeelde test)/i.test(naam.trim());
}

export async function GET(request: Request) {
  const rate = await checkRateLimit('populaire-reizen', getClientIp(request), 60, 60_000);
  if (!rate.allowed) return NextResponse.json({ success: false, reizen: [] }, { status: 429 });
  const limiet = Math.min(50, Math.max(1, Number(new URL(request.url).searchParams.get('limit')) || 3));
  try {
    const db = getD1();
    const nu = new Date().toISOString();
    const res = await db
      .prepare(
        `SELECT bestemming, plan_data, updated_at
         FROM trips
         WHERE (expires_at IS NULL OR expires_at > ?)
         ORDER BY updated_at DESC
         LIMIT 500`
      )
      .bind(nu)
      .all<any>();

    const groepen = new Map<string, {
      land: string;
      aantal: number;
      dagenTotaal: number;
      stopsTotaal: number;
      tags: Map<string, number>;
      laatsteUpdate: string;
    }>();

    for (const rij of res.results || []) {
      let plan: any = {};
      try {
        plan = JSON.parse(rij.plan_data || '{}');
      } catch {
        continue;
      }
      const dagen = Array.isArray(plan?.dagPlanningsLijst) ? plan.dagPlanningsLijst : [];
      if (dagen.length === 0) continue;
      const land = String(rij.bestemming || plan?.bestemming || '').trim();
      if (!land || land.toLowerCase() === 'gedeelde reis' || isTestBestemming(land)) continue;

      const extraStops = Array.isArray(plan?.interessanteBezienswaardighedenKaart)
        ? plan.interessanteBezienswaardighedenKaart.length
        : 0;

      let groep = groepen.get(land.toLowerCase());
      if (!groep) {
        groep = { land, aantal: 0, dagenTotaal: 0, stopsTotaal: 0, tags: new Map(), laatsteUpdate: String(rij.updated_at || '') };
        groepen.set(land.toLowerCase(), groep);
      }
      groep.aantal += 1;
      groep.dagenTotaal += dagen.length;
      groep.stopsTotaal += dagen.length + extraStops;
      if (String(rij.updated_at || '') > groep.laatsteUpdate) groep.laatsteUpdate = String(rij.updated_at || '');
      const interesses = Array.isArray(plan?.specifiekeInteresses) ? plan.specifiekeInteresses : [];
      for (const tag of interesses) {
        const schoon = String(tag || '').trim();
        if (schoon) groep.tags.set(schoon, (groep.tags.get(schoon) || 0) + 1);
      }
    }

    let resultaat = [...groepen.values()]
      .sort((a, b) => b.aantal - a.aantal || b.laatsteUpdate.localeCompare(a.laatsteUpdate))
      .slice(0, limiet);

    // Fallback naar geseede voorbeeldreizen als er nog geen opgeslagen reizen zijn.
    if (resultaat.length === 0) {
      const vb = await db.prepare('SELECT land, plan_data FROM voorbeeldreizen LIMIT ?').bind(limiet).all<any>();
      resultaat = (vb.results || []).map((rij: any) => {
        let plan: any = {};
        try { plan = JSON.parse(rij.plan_data || '{}'); } catch { plan = {}; }
        const dagen = Array.isArray(plan?.dagPlanningsLijst) ? plan.dagPlanningsLijst : [];
        return {
          land: String(rij.land || plan?.bestemming || ''),
          aantal: 1,
          dagenTotaal: dagen.length,
          stopsTotaal: dagen.length + (Array.isArray(plan?.interessanteBezienswaardighedenKaart) ? plan.interessanteBezienswaardighedenKaart.length : 0),
          tags: new Map((Array.isArray(plan?.specifiekeInteresses) ? plan.specifiekeInteresses : []).map((t: any) => [String(t), 1])),
          laatsteUpdate: '',
        };
      });
    }

    const reizen = resultaat.map((groep) => {
      const basisFoto = getDestinationImage(groep.land) || fallbackImage(groep.land);
      const foto = basisFoto.replace(/w=600/g, 'w=1200');
      const tags = [...groep.tags.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([tag]) => tag);
      return {
        land: groep.land,
        aantal: groep.aantal,
        dagen: groep.aantal ? Math.round(groep.dagenTotaal / groep.aantal) : 0,
        stops: groep.aantal ? Math.round(groep.stopsTotaal / groep.aantal) : 0,
        foto,
        tags,
      };
    });

    return NextResponse.json(
      { success: true, reizen },
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' } }
    );
  } catch (e) {
    console.warn('Populaire reizen ophalen mislukt:', e);
    return NextResponse.json({ success: false, reizen: [] });
  }
}
