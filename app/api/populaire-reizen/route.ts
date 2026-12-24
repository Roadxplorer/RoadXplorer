import { NextResponse } from 'next/server';
import { getD1 } from '@/lib/cloudflare';
import { getDestinationImage, fallbackImage } from '@/app/reisplanner/components/destination-images';

const gemiddelde = (waarden: number[]) =>
  waarden.length ? Math.round(waarden.reduce((a, b) => a + b, 0) / waarden.length) : 0;

export async function GET(request: Request) {
  const limiet = Math.min(50, Math.max(1, Number(new URL(request.url).searchParams.get('limit')) || 3));
  try {
    const db = getD1();
    const res = await db
      .prepare(
        `SELECT land, aantal, dagen_totaal, stops_totaal, tags_json
         FROM destination_stats
         WHERE aantal > 0
         ORDER BY aantal DESC, updated_at DESC
         LIMIT ?`
      )
      .bind(limiet)
      .all<any>();

    const reizen = (res.results || []).map((groep: any) => {
      const basisFoto = getDestinationImage(groep.land) || fallbackImage(groep.land);
      const foto = basisFoto.replace(/w=600/g, 'w=1200');
      let tags: string[] = [];
      try {
        tags = JSON.parse(groep.tags_json || '[]');
      } catch {
        tags = [];
      }
      return {
        land: groep.land,
        aantal: groep.aantal,
        dagen: groep.aantal ? Math.round(groep.dagen_totaal / groep.aantal) : 0,
        stops: groep.aantal ? Math.round(groep.stops_totaal / groep.aantal) : 0,
        foto,
        tags: Array.isArray(tags) ? tags.slice(0, 3) : [],
      };
    });

    return NextResponse.json(
      { success: true, reizen },
      { headers: { 'Cache-Control': 'public, max-age=300' } }
    );
  } catch (e) {
    console.warn('Populaire reizen ophalen mislukt:', e);
    return NextResponse.json({ success: false, reizen: [] });
  }
}
