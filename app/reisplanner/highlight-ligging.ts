/* eslint-disable @typescript-eslint/no-explicit-any */
export type Coord = [number, number];

function coordVan(obj: any): Coord | null {
  if (!obj) return null;
  const lat = Number(obj.lat ?? obj.latitude ?? obj.eindpuntLat ?? obj.coords?.lat);
  const lng = Number(obj.lng ?? obj.lon ?? obj.longitude ?? obj.eindpuntLng ?? obj.coords?.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? [lat, lng]
    : null;
}

function afstandKm(a: Coord, b: Coord): number {
  const rad = (graden: number) => (graden * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function afstandPuntTotSegmentKm(p: Coord, a: Coord, b: Coord): number {
  const gemLat = ((a[0] + b[0]) / 2) * (Math.PI / 180);
  const kx = 111.32 * Math.cos(gemLat);
  const ky = 110.57;
  const ax = a[1] * kx;
  const ay = a[0] * ky;
  const bx = b[1] * kx;
  const by = b[0] * ky;
  const px = p[1] * kx;
  const py = p[0] * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const lengte2 = dx * dx + dy * dy;
  const t = lengte2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengte2)) : 0;
  const nx = ax + dx * t;
  const ny = ay + dy * t;
  return Math.hypot(px - nx, py - ny);
}

export function bouwDagRouteLijn(dagen: any[], vertrek?: { vertrekLat?: unknown; vertrekLng?: unknown } | null): Coord[] {
  const punten: Coord[] = [];
  const vLat = Number(vertrek?.vertrekLat);
  const vLng = Number(vertrek?.vertrekLng);
  if (Number.isFinite(vLat) && Number.isFinite(vLng)) punten.push([vLat, vLng]);
  (Array.isArray(dagen) ? dagen : []).forEach((dag) => {
    const camping = dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie;
    const coord = coordVan(camping) || (Number.isFinite(Number(dag?.eindpuntLat)) && Number.isFinite(Number(dag?.eindpuntLng))
      ? [Number(dag.eindpuntLat), Number(dag.eindpuntLng)] as Coord
      : null);
    if (!coord) return;
    const vorige = punten[punten.length - 1];
    if (vorige && afstandKm(vorige, coord) < 0.2) return;
    punten.push(coord);
  });
  return punten;
}

export function afstandHighlightTotRouteKm(coord: Coord, lijn: Coord[]): number {
  if (lijn.length === 0) return Number.POSITIVE_INFINITY;
  if (lijn.length === 1) return afstandKm(coord, lijn[0]);
  let min = Number.POSITIVE_INFINITY;
  for (let i = 1; i < lijn.length; i += 1) {
    min = Math.min(min, afstandPuntTotSegmentKm(coord, lijn[i - 1], lijn[i]));
  }
  return min;
}

export function filterHighlightsOpRoute(
  highlights: any[],
  dagen: any[],
  opties?: { vertrekLat?: unknown; vertrekLng?: unknown; maxAfstandKm?: number }
): any[] {
  const lijst = Array.isArray(highlights) ? highlights : [];
  const lijn = bouwDagRouteLijn(dagen, opties);
  if (lijn.length < 2) return lijst;
  const maxAfstand = Number.isFinite(Number(opties?.maxAfstandKm)) ? Number(opties?.maxAfstandKm) : 45;
  const geplandeNamen = new Set<string>();
  (Array.isArray(dagen) ? dagen : []).forEach((dag) => {
    const extra = Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [];
    extra.forEach((h: any) => {
      const naam = String(h?.naam || h?.titel || '').trim().toLowerCase();
      if (naam) geplandeNamen.add(naam);
    });
  });
  return lijst.filter((h) => {
    const naam = String(h?.naam || h?.titel || '').trim().toLowerCase();
    if (naam && geplandeNamen.has(naam)) return true;
    const coord = coordVan(h);
    if (!coord) return false;
    return afstandHighlightTotRouteKm(coord, lijn) <= maxAfstand;
  });
}
