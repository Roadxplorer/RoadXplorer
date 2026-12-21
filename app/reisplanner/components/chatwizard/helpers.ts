import type { AndereAccommodatieType } from './types';

function normaleerAndereAccommodaties(value: unknown): AndereAccommodatieType[] {
  if (!Array.isArray(value)) return [];
  const geldig = value.filter((item): item is AndereAccommodatieType => item === 'hotel' || item === 'bnb' || item === 'vakantiehuis');
  return Array.from(new Set(geldig));
}

function normaleerCampingDagen(value: unknown, maxDagen: number): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(
    value
      .map((dag) => Number(dag))
      .filter((dag) => Number.isInteger(dag) && dag >= 1 && dag <= maxDagen)
  )).sort((a, b) => a - b);
}

function createFlyDriveRoundTripPreview(origin: [number, number], totalNights: number | null): [number, number][] {
  const [longitude, latitude] = origin;
  const latitudeRadius = Math.min(1.8, Math.max(0.45, 0.25 + (totalNights ?? 7) * 0.1));
  const longitudeRadius = latitudeRadius / Math.max(Math.cos(latitude * Math.PI / 180), 0.35);
  const route: [number, number][] = [[longitude, latitude]];

  for (let index = 0; index <= 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2;
    const radiusVariation = 1 + 0.05 * Math.sin(angle * 3) + 0.025 * Math.cos(angle * 5);
    route.push([
      Math.max(-179.5, Math.min(179.5, longitude + Math.cos(angle) * longitudeRadius * radiusVariation)),
      Math.max(-84.5, Math.min(84.5, latitude + Math.sin(angle) * latitudeRadius * radiusVariation)),
    ]);
  }

  route.push([longitude, latitude]);
  return route;
}

function zonderMatchPunten(tekst: string): string {
  return tekst.replace(/\s*\(\s*[+-]?\d+(?:[.,]\d+)?\s*\)/g, '');
}

async function geocodeLocatie(locatie: string, wereldwijd = false): Promise<{ lat: number; lng: number; countryCode?: string } | null> {
  if (!locatie || locatie.trim().length === 0) return null;
  const countryFilter = wereldwijd ? '' : '&countrycodes=nl,be,de,fr,at,ch,it,es,pt,dk,no,se,fi,pl,cz,hr,si,sk,hu,ro,bg,gr,ee,lv,lt,ie,gb';
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(locatie)}&limit=1${countryFilter}`);
    if (!response.ok) {
      console.warn(`Geocoding failed (HTTP ${response.status}).`);
      return null;
    }
    const data = await response.json();
    if (!Array.isArray(data) || !data[0]) return null;
    const lat = Number(data[0].lat);
    const lng = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    const countryCode = typeof data[0].address?.country_code === 'string'
      ? data[0].address.country_code.toUpperCase()
      : undefined;
    return { lat, lng, countryCode };
  } catch (error) {
    console.warn('Geocoding failed:', error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

export {
  normaleerAndereAccommodaties,
  normaleerCampingDagen,
  createFlyDriveRoundTripPreview,
  zonderMatchPunten,
  geocodeLocatie,
};
