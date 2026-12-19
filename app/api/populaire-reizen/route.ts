import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getDestinationImage, fallbackImage } from '@/app/reisplanner/components/destination-images';

type Groep = {
  land: string;
  aantal: number;
  dagen: number[];
  stops: number[];
  tags: Map<string, number>;
};

const gemiddelde = (waarden: number[]) =>
  waarden.length ? Math.round(waarden.reduce((a, b) => a + b, 0) / waarden.length) : 0;

// GET /api/populaire-reizen?limit=3
// Aggregeert alle opgeslagen reizen (tabel: reisplannen) en geeft de bestemmingen
// (landen) terug die het vaakst zijn opgeslagen (standaard top 3).
export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const limiet = Math.min(
    50,
    Math.max(1, Number(new URL(request.url).searchParams.get('limit')) || 3)
  );

  if (!url || !serviceKey) {
    return NextResponse.json({ success: false, reizen: [] });
  }

  try {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin
      .from('reisplannen')
      .select('bestemming, plan_data');

    if (error) {
      const missingTable =
        (error.message || '').includes('Could not find the table') ||
        error.code === '42P01';
      if (!missingTable) {
        console.warn('Populaire reizen ophalen mislukt:', error.message);
      }
      return NextResponse.json({ success: false, reizen: [] });
    }

    const groepen = new Map<string, Groep>();

    for (const rij of data || []) {
      const plan = (rij.plan_data || {}) as Record<string, unknown>;
      const land = String(plan.bestemming || rij.bestemming || '').trim();
      if (!land) continue;
      // Sla generieke/lege werkgegevens over (drafts zonder gekozen bestemming).
      const landLower = land.toLowerCase();
      if (['gedeelde reis', 'reis', 'onbekend', 'mijn reis', 'draft', 'test'].includes(landLower)) continue;
      const heeftPlanning = Array.isArray(plan.dagPlanningsLijst) && plan.dagPlanningsLijst.length > 0;
      if (!heeftPlanning) continue;

      const sleutel = land.toLowerCase();
      if (!groepen.has(sleutel)) {
        groepen.set(sleutel, { land, aantal: 0, dagen: [], stops: [], tags: new Map() });
      }
      const groep = groepen.get(sleutel)!;
      groep.aantal += 1;

      const dagLijst = Array.isArray(plan.dagPlanningsLijst) ? plan.dagPlanningsLijst : [];
      const dagen = dagLijst.length || Number(plan.totaalNachten) || 0;
      if (dagen > 0) groep.dagen.push(dagen);

      const highlights = Array.isArray(plan.interessanteBezienswaardighedenKaart)
        ? plan.interessanteBezienswaardighedenKaart
        : [];
      if (highlights.length > 0) groep.stops.push(highlights.length);

      const interesses = Array.isArray(plan.specifiekeInteresses) ? plan.specifiekeInteresses : [];
      for (const interesse of interesses) {
        if (typeof interesse === 'string' && interesse.trim()) {
          const tag = interesse.trim();
          groep.tags.set(tag, (groep.tags.get(tag) || 0) + 1);
        }
      }
    }

    const reizen = Array.from(groepen.values())
      .sort((a, b) => b.aantal - a.aantal)
      .slice(0, limiet)
      .map((groep) => {
        const basisFoto = getDestinationImage(groep.land) || fallbackImage(groep.land);
        const foto = basisFoto.replace(/w=600/g, 'w=1200');
        return {
          land: groep.land,
          aantal: groep.aantal,
          dagen: gemiddelde(groep.dagen),
          stops: gemiddelde(groep.stops),
          foto,
          tags: Array.from(groep.tags.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([tag]) => tag),
        };
      });

    return NextResponse.json({ success: true, reizen });
  } catch (e) {
    console.warn('Onverwachte fout bij populaire reizen:', e);
    return NextResponse.json({ success: false, reizen: [] });
  }
}
