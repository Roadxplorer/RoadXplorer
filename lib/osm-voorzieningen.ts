import { getD1 } from '@/lib/cloudflare';
import { fetchOverpassJson } from '@/lib/overpass';
import type { Reisvoorziening } from '@/app/reisplanner/reisvoorzieningen';

/**
 * Haal tankstations, supermarkten en ferryverbindingen uit OSM/Overpass.
 * Geen AI-coördinaten; resultaten worden in D1 `media_cache` gecachet.
 */
export async function haalOsmVoorzieningen(
  punten: Array<{ lat: number; lng: number }>,
  radiusKm = 12
): Promise<Reisvoorziening[]> {
  const geldig = (punten || []).filter((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng)));
  if (geldig.length === 0) return [];
  const latMin = Math.min(...geldig.map((p) => Number(p.lat))) - radiusKm / 110.57;
  const latMax = Math.max(...geldig.map((p) => Number(p.lat))) + radiusKm / 110.57;
  const gemLat = geldig.reduce((s, p) => s + Number(p.lat), 0) / geldig.length;
  const lonDelta = radiusKm / Math.max(10, 111.32 * Math.cos((gemLat * Math.PI) / 180));
  const lonMin = Math.min(...geldig.map((p) => Number(p.lng))) - lonDelta;
  const lonMax = Math.max(...geldig.map((p) => Number(p.lng))) + lonDelta;
  const bbox = `${latMin.toFixed(3)},${lonMin.toFixed(3)},${latMax.toFixed(3)},${lonMax.toFixed(3)}`;
  const cacheKey = `osm:voorzieningen:${bbox}`;
  const db = getD1();
  const nu = Date.now();

  try {
    const cached = await db
      .prepare('SELECT payload, expires_at FROM media_cache WHERE cache_key = ?')
      .bind(cacheKey)
      .first<{ payload: string; expires_at: string }>();
    if (cached && new Date(cached.expires_at).getTime() > nu) {
      const parsed = JSON.parse(cached.payload);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* cache miss */
  }

  const query = `[out:json][timeout:25];(
    node["amenity"="fuel"](${bbox});
    node["shop"="supermarket"](${bbox});
    way["route"="ferry"](${bbox});
  );out center tags;`;
  const out: Reisvoorziening[] = [];
  try {
    const data = await fetchOverpassJson(query, 25_000);
    if (!data) return [];
    for (const el of Array.isArray(data?.elements) ? data.elements.slice(0, 120) : []) {
      const tags: Record<string, any> = el?.tags || {};
      const lat = Number(el?.lat ?? el?.center?.lat);
      const lng = Number(el?.lon ?? el?.center?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const isFerry = String(tags.route || '').toLowerCase() === 'ferry';
      const isFuel = String(tags.amenity || '').toLowerCase() === 'fuel';
      const type: Reisvoorziening['type'] = isFerry ? 'ferry' : isFuel ? 'tankstation' : 'supermarkt';
      const naam = String(
        tags.name || tags.brand || tags.operator || (isFuel ? 'Tankstation' : isFerry ? 'Veerverbinding' : 'Supermarkt')
      ).trim();
      if (!naam) continue;
      out.push({
        id: `osm-${type}-${el.type || 'node'}-${el.id}`,
        type,
        naam,
        plaats: tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || undefined,
        lat,
        lng,
        beschrijving: tags.brand && tags.name && tags.brand !== tags.name ? tags.brand : undefined,
      });
    }
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await db
      .prepare(`INSERT INTO media_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`)
      .bind(cacheKey, JSON.stringify(out), expires)
      .run()
      .catch(() => {});
    return out;
  } catch {
    return [];
  }
}
