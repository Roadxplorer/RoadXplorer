import type { LatLng } from './types';

/* Geocoding via Nominatim (max 1 request/sec), met cache */
const geoCache = new Map<string, LatLng | null>();
let lastGeoCall = 0;

export async function geocode(q: string): Promise<LatLng | null> {
  if (!q.trim()) return null;
  if (geoCache.has(q)) return geoCache.get(q) ?? null;

  // Probeer meerdere varianten: volledige query, zonder haakjes/komma-deel, en zonder "Camping"-prefix.
  const kandidaten = [q];
  const zonderDetail = q.split(/[(,/·–]|→/)[0].trim();
  if (zonderDetail && zonderDetail !== q) kandidaten.push(zonderDetail);
  const zonderPrefix = q.replace(/^(camping|campingplaats|camperplaats)\s+/i, '').trim();
  if (zonderPrefix && zonderPrefix !== q) kandidaten.push(zonderPrefix);

  for (const kandidaat of kandidaten) {
    const wait = Math.max(0, 1100 - (Date.now() - lastGeoCall));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastGeoCall = Date.now();
    try {
      const res = await fetch(`/api/geo?q=${encodeURIComponent(kandidaat)}`);
      if (!res.ok) continue;
      const data = await res.json();
      const coord = data?.coord;
      const result: LatLng | null = coord && Number.isFinite(Number(coord.lat)) && Number.isFinite(Number(coord.lng))
        ? [Number(coord.lat), Number(coord.lng)]
        : null;
      if (result) {
        geoCache.set(q, result);
        return result;
      }
    } catch {
      // volgende variant proberen
    }
  }

  geoCache.set(q, null);
  return null;
}
