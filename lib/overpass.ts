import { envValue } from '@/lib/cloudflare';

// overpass.osm.ch heeft alleen Zwitserse data en gaf lege resultaten voor
// andere landen; maps.mail.ru/kumi gaven structureel 504.
const STANDAARD_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

export interface OverpassResponse {
  elements?: unknown;
}

export async function fetchOverpassJson(query: string, timeoutMs = 12_000): Promise<OverpassResponse | null> {
  const configured = envValue('OVERPASS_URL').trim();
  const endpoints = [...new Set([configured, ...STANDAARD_ENDPOINTS].filter(Boolean))];
  const deadline = Date.now() + Math.max(2000, timeoutMs);
  for (const endpoint of endpoints) {
    const resterend = deadline - Date.now();
    if (resterend < 600) break;
    const perEndpointTimeout = Math.max(1500, Math.min(resterend, 9_000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), perEndpointTimeout);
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
      const data = await res.json() as OverpassResponse;
      if (data && typeof data === 'object' && Array.isArray(data.elements)) {
        return data;
      }
    } catch (e: unknown) {
      clearTimeout(timer);
      console.warn(`Overpass ${endpoint} mislukt:`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}
