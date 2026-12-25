import { envValue } from '@/lib/cloudflare';

const STANDAARD_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

/**
 * Bevraag Overpass met meerdere publieke endpoints als fallback. Cloudflare
 * Workers kan sommige endpoints blokkeren (406) of rate-limiten (429).
 */
export async function fetchOverpassJson(query: string, timeoutMs = 25_000): Promise<any | null> {
  const configured = envValue('OVERPASS_URL').trim();
  const endpoints = [...new Set([configured, ...STANDAARD_ENDPOINTS].filter(Boolean))];
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        console.warn(`Overpass ${endpoint} gaf status ${res.status}`);
        continue;
      }
      return await res.json();
    } catch (e: any) {
      clearTimeout(timer);
      console.warn(`Overpass ${endpoint} mislukt:`, e?.message || e);
    }
  }
  return null;
}
