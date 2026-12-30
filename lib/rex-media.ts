import { getD1 } from '@/lib/cloudflare';
import { normaliseerVeiligeFotoUrl, isVeiligeFotoUrl } from '@/lib/veilige-media';

const WIKI_HEADERS = {
  'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
  Accept: 'application/json',
};

export function optimaliseerUnsplashFoto(foto: unknown): string | undefined {
  if (typeof foto !== 'string' || !foto.trim()) return undefined;
  if (/picsum\.photos|photo-1506744038136-46273834b3fb/i.test(foto)) return undefined;
  if (!isVeiligeFotoUrl(foto)) return undefined;
  const vraagteken = foto.indexOf('?');
  const basis = vraagteken < 0 ? foto : foto.slice(0, vraagteken);
  if (!/^https:\/\/images\.unsplash\.com\//i.test(basis)) return normaliseerVeiligeFotoUrl(foto) || undefined;
  const parameters = new URLSearchParams(vraagteken < 0 ? '' : foto.slice(vraagteken + 1));
  parameters.set('auto', 'format');
  parameters.set('fit', 'crop');
  parameters.set('w', '1600');
  parameters.set('q', '85');
  return normaliseerVeiligeFotoUrl(`${basis}?${parameters.toString()}`) || undefined;
}

const WIKI_THUMB_BREEDTES = [320, 640, 800, 1024, 1280, 1920];

export function vergrootWikiThumb(url: string, breedte = 1280): string {
  if (!isVeiligeFotoUrl(url)) return '';
  if (!/\/thumb\//.test(url)) return normaliseerVeiligeFotoUrl(url);
  const doelBreedte = WIKI_THUMB_BREEDTES.includes(breedte)
    ? breedte
    : breedte >= 1600
      ? 1920
      : 1280;
  return normaliseerVeiligeFotoUrl(url.replace(/\/(\d{2,4})px-/, `/${doelBreedte}px-`));
}

export function pasFallbackFotosToe(dagen: any[], highlights: any[]): { dagen: any[]; highlights: any[] } {
  const gemapteHighlights = Array.isArray(highlights)
    ? highlights.map((h) => ({ ...h, foto: optimaliseerUnsplashFoto(h?.foto) || normaliseerVeiligeFotoUrl(h?.foto) }))
    : [];
  const gemapteDagen = Array.isArray(dagen)
    ? dagen.map((dag) => {
        const extra = Array.isArray(dag?.extraHighlights)
          ? dag.extraHighlights.map((eh: any) => ({
              ...eh,
              foto: optimaliseerUnsplashFoto(eh?.foto) || normaliseerVeiligeFotoUrl(eh?.foto),
            }))
          : dag?.extraHighlights;
        return {
          ...dag,
          foto: optimaliseerUnsplashFoto(dag?.foto) || normaliseerVeiligeFotoUrl(dag?.foto),
          ...(extra ? { extraHighlights: extra } : {}),
        };
      })
    : [];
  return { dagen: gemapteDagen, highlights: gemapteHighlights };
}

export type FotoVerrijkingItem = { key: string; naam: string };

function wikiTitlesVoor(item: FotoVerrijkingItem): string[] {
  const raw = (item.naam || '').trim();
  const cleaned = raw.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return [...new Set([cleaned, raw].filter((v) => v.length > 1))];
}

function pageFoto(pages: Record<string, any>, titel: string): string | null {
  const norm = titel.trim().toLowerCase();
  for (const page of Object.values(pages || {})) {
    const pageTitel = String(page?.title || '').trim().toLowerCase();
    if (norm && pageTitel !== norm) continue;
    const thumb = page?.thumbnail?.source;
    const original = page?.original?.source;
    const src = thumb || original;
    if (typeof src === 'string' && src) return vergrootWikiThumb(src);
  }
  return null;
}

async function haalWikiBatch(
  items: FotoVerrijkingItem[],
  taal: 'nl' | 'en'
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (items.length === 0) return out;
  const titelNaarKeys = new Map<string, string[]>();
  for (const item of items) {
    for (const titel of wikiTitlesVoor(item)) {
      const key = titel.toLowerCase();
      titelNaarKeys.set(key, [...(titelNaarKeys.get(key) || []), item.key]);
    }
  }
  const titels = [...new Set([...titelNaarKeys.keys()])].slice(0, 40);
  if (titels.length === 0) return out;
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      redirects: '1',
      titles: titels.join('|'),
      prop: 'pageimages',
      piprop: 'thumbnail|original',
      pithumbsize: '1280',
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://${taal}.wikipedia.org/w/api.php?${params.toString()}`, {
      signal: controller.signal,
      headers: WIKI_HEADERS,
    });
    clearTimeout(timer);
    if (!res.ok) return out;
    const data = await res.json();
    const pages = data?.query?.pages || {};
    for (const page of Object.values<any>(pages)) {
      const foto = page?.thumbnail?.source || page?.original?.source;
      if (typeof foto !== 'string' || !foto) continue;
      const pageTitel = String(page?.title || '').toLowerCase();
      const doelKeys = titelNaarKeys.get(pageTitel) || [];
      for (const key of doelKeys) {
        if (!out.has(key)) out.set(key, vergrootWikiThumb(foto));
      }
      const redirects = data?.query?.redirects;
      if (Array.isArray(redirects)) {
        for (const r of redirects) {
          if (String(r?.to || '').toLowerCase() === pageTitel) {
            const from = String(r?.from || '').toLowerCase();
            for (const key of titelNaarKeys.get(from) || []) {
              if (!out.has(key)) out.set(key, vergrootWikiThumb(foto));
            }
          }
        }
      }
    }
  } catch {
    /* stil falen; caller gebruikt fallback */
  }
  return out;
}

export async function verrijkFotos(
  items: FotoVerrijkingItem[]
): Promise<Record<string, string | null>> {
  const schoon = items
    .map((item) => ({
      key: String(item.key || '').slice(0, 120),
      naam: String(item.naam || '').trim().slice(0, 200),
    }))
    .filter((item) => item.key && item.naam)
    .slice(0, 12);
  const resultaat: Record<string, string | null> = {};
  if (schoon.length === 0) return resultaat;

  const db = getD1();
  const now = Date.now();
  const keys = schoon.map((i) => i.key);
  const placeholders = keys.map(() => '?').join(', ');
  let cached: any[] = [];
  try {
    const res = await db
      .prepare(`SELECT cache_key, payload, expires_at FROM media_cache WHERE cache_key IN (${placeholders})`)
      .bind(...keys)
      .all<any>();
    cached = res.results || [];
  } catch {
    cached = [];
  }
  const nogNodig: FotoVerrijkingItem[] = [];
  for (const item of schoon) {
    const hit = cached.find((c) => c.cache_key === item.key && new Date(c.expires_at).getTime() > now);
    if (hit) {
      try {
        const parsed = JSON.parse(hit.payload);
        resultaat[item.key] = typeof parsed?.foto === 'string' ? (vergrootWikiThumb(parsed.foto, 1280) || null) : null;
        continue;
      } catch {
        /* opnieuw ophalen */
      }
    }
    nogNodig.push(item);
  }

  if (nogNodig.length > 0) {
    const nl = await haalWikiBatch(nogNodig, 'nl');
    const missing = nogNodig.filter((i) => !nl.has(i.key));
    const en = missing.length > 0 ? await haalWikiBatch(missing, 'en') : new Map<string, string>();
    const expires = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
    const writes = [];
    for (const item of nogNodig) {
      const foto = nl.get(item.key) || en.get(item.key) || null;
      const veiligeFoto = normaliseerVeiligeFotoUrl(foto) || null;
      resultaat[item.key] = veiligeFoto;
      writes.push(
        db.prepare(
          `INSERT INTO media_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`
        ).bind(item.key, JSON.stringify({ foto: veiligeFoto }), expires)
      );
    }
    try {
      if (writes.length > 0) await db.batch(writes);
    } catch {
      /* cache-write mag request niet laten falen */
    }
  }

  return resultaat;
}

export type GeoVerrijkingItem = { key: string; query: string };

export async function verrijkCoordinaten(
  items: GeoVerrijkingItem[]
): Promise<Record<string, { lat: number; lng: number } | null>> {
  const schoon = items
    .map((item) => ({
      key: String(item.key || '').slice(0, 120),
      query: String(item.query || '').trim().slice(0, 240),
    }))
    .filter((item) => item.key && item.query.length >= 3)
    .slice(0, 5);
  const resultaat: Record<string, { lat: number; lng: number } | null> = {};
  if (schoon.length === 0) return resultaat;

  const db = getD1();
  const now = Date.now();
  const queryKeys = schoon.map((i) => i.query.toLowerCase());
  const placeholders = queryKeys.map(() => '?').join(', ');
  const cacheMap = new Map<string, { lat: number; lng: number }>();
  try {
    const res = await db
      .prepare(`SELECT query_key, lat, lng, expires_at FROM geo_cache WHERE query_key IN (${placeholders})`)
      .bind(...queryKeys)
      .all<any>();
    for (const row of res.results || []) {
      if (new Date(row.expires_at).getTime() > now) {
        cacheMap.set(row.query_key, { lat: Number(row.lat), lng: Number(row.lng) });
      }
    }
  } catch {
    /* cache miss */
  }

  const writes = [];
  let laatsteGeoTs = 0;
  for (const item of schoon) {
    const qKey = item.query.toLowerCase();
    const hit = cacheMap.get(qKey);
    if (hit) {
      resultaat[item.key] = hit;
      continue;
    }
    const wacht = Math.max(0, 1100 - (Date.now() - laatsteGeoTs));
    if (laatsteGeoTs > 0 && wacht > 0) await new Promise((r) => setTimeout(r, wacht));
    laatsteGeoTs = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(item.query)}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
          Accept: 'application/json',
        },
      });
      clearTimeout(timer);
      let coords: { lat: number; lng: number } | null = null;
      if (res.ok) {
        const data = await res.json();
        const first = Array.isArray(data) ? data[0] : null;
        const lat = Number(first?.lat);
        const lng = Number(first?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) coords = { lat, lng };
      }
      resultaat[item.key] = coords;
      if (coords) {
        const expires = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
        writes.push(
          db.prepare(
            `INSERT INTO geo_cache (query_key, lat, lng, expires_at) VALUES (?, ?, ?, ?)
             ON CONFLICT(query_key) DO UPDATE SET lat = excluded.lat, lng = excluded.lng, expires_at = excluded.expires_at`
          ).bind(qKey, coords.lat, coords.lng, expires)
        );
      }
    } catch {
      resultaat[item.key] = null;
    }
  }

  try {
    if (writes.length > 0) await db.batch(writes);
  } catch {
    /* cache-write mag request niet laten falen */
  }

  return resultaat;
}
