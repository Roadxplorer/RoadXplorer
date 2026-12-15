import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

type Blok = {
  land_code: string;
  label: string;
  start_maand: number | null;
  eind_maand: number | null;
  waarschuwing: string;
  sortering: number;
};

const ISO_DATUM = /^\d{4}-\d{2}-\d{2}$/;

// Maanden (1-12) die de reisperiode raakt, inclusief jaaroverschrijding (dec -> jan).
function maandenInRange(start: string, eind: string): number[] {
  const maanden = new Set<number>();
  const cursor = new Date(`${start}T00:00:00Z`);
  const laatste = new Date(`${eind}T00:00:00Z`);
  let stappen = 0;
  while (cursor <= laatste && stappen < 36) {
    maanden.add(cursor.getUTCMonth() + 1);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    stappen += 1;
  }
  return [...maanden];
}

// Blok geldt altijd (geen periode in de DB) of raakt een maand uit de reisperiode.
// start_maand > eind_maand betekent een periode over de jaargrens heen (bijv. nov t/m mrt).
function blokGeldt(blok: Blok, maanden: number[]): boolean {
  if (blok.start_maand == null || blok.eind_maand == null) return true;
  const { start_maand: van, eind_maand: tot } = blok;
  return maanden.some((m) => (van <= tot ? m >= van && m <= tot : m >= van || m <= tot));
}

// GET /api/seizoen?landen=NO,SE&start=2027-01-15&eind=2027-01-22
// Leest de seizoenswaarschuwingen uit Supabase (tabel: seizoenswaarschuwingen)
// en geeft per land de blokken die bij de gekozen reisdata horen.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const landenParam = params.get('landen') || '';
  const start = params.get('start') || '';
  const eind = params.get('eind') || '';

  const codes = [...new Set(
    landenParam.split(',').map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c))
  )];
  if (codes.length === 0 || !ISO_DATUM.test(start) || !ISO_DATUM.test(eind) || eind < start) {
    return NextResponse.json({ success: true, landen: [] });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ success: true, landen: [] });
  }

  try {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [landenRes, blokkenRes] = await Promise.all([
      admin.from('landen').select('code, naam').in('code', codes),
      admin
        .from('seizoenswaarschuwingen')
        .select('land_code, label, start_maand, eind_maand, waarschuwing, sortering')
        .in('land_code', codes)
        .order('land_code', { ascending: true })
        .order('sortering', { ascending: true }),
    ]);

    const missingTable = (msg?: string, code?: string) =>
      code === '42P01' || code === 'PGRST205' || (msg || '').includes('Could not find the table');

    if (landenRes.error || blokkenRes.error) {
      const fout = landenRes.error || blokkenRes.error!;
      if (!missingTable(fout.message, fout.code)) {
        console.warn('Seizoenswaarschuwingen ophalen mislukt:', fout.message);
      }
      return NextResponse.json({ success: true, landen: [] });
    }

    const namen = new Map((landenRes.data || []).map((l: { code: string; naam: string }) => [l.code, l.naam]));
    const maanden = maandenInRange(start, eind);

    const landen = codes.map((code) => ({
      landCode: code,
      landNaam: namen.get(code) || code,
      blokken: (blokkenRes.data as Blok[] | null || [])
        .filter((blok) => blok.land_code === code && blokGeldt(blok, maanden))
        .map((blok) => ({
          label: blok.label,
          waarschuwing: blok.waarschuwing,
          startMaand: blok.start_maand,
          eindMaand: blok.eind_maand,
        })),
    }));

    return NextResponse.json(
      { success: true, landen },
      { headers: { 'Cache-Control': 'public, max-age=86400' } }
    );
  } catch (e) {
    console.warn('Seizoenswaarschuwingen ophalen mislukt:', e);
    return NextResponse.json({ success: true, landen: [] });
  }
}
