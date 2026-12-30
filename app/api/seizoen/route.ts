import { NextResponse } from 'next/server';
import { getD1 } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

type Blok = {
  land_code: string;
  label: string;
  start_maand: number | null;
  eind_maand: number | null;
  waarschuwing: string;
  sortering: number;
};

const ISO_DATUM = /^\d{4}-\d{2}-\d{2}$/;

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

function blokGeldt(blok: Blok, maanden: number[]): boolean {
  if (blok.start_maand == null || blok.eind_maand == null) return true;
  const { start_maand: van, eind_maand: tot } = blok;
  return maanden.some((m) => (van <= tot ? m >= van && m <= tot : m >= van || m <= tot));
}

export async function GET(request: Request) {
  const rate = await checkRateLimit('seizoen', getClientIp(request), 120, 60_000);
  if (!rate.allowed) return NextResponse.json({ success: true, landen: [] }, { status: 429 });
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

  try {
    const db = getD1();
    const placeholders = codes.map(() => '?').join(', ');
    const [landenRes, blokkenRes] = await db.batch<any>([
      db.prepare(`SELECT code, naam FROM landen WHERE code IN (${placeholders})`).bind(...codes),
      db.prepare(
        `SELECT land_code, label, start_maand, eind_maand, waarschuwing, sortering
         FROM seizoenswaarschuwingen
         WHERE land_code IN (${placeholders})
         ORDER BY land_code ASC, sortering ASC`
      ).bind(...codes),
    ]);

    const namen = new Map((landenRes.results || []).map((l: any) => [l.code, l.naam]));
    const maanden = maandenInRange(start, eind);

    const landen = codes.map((code) => ({
      landCode: code,
      landNaam: namen.get(code) || code,
      blokken: ((blokkenRes.results || []) as Blok[])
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
