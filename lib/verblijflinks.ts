import type { VerblijfType } from './verblijf';

export interface VerblijfLinks {
  directUrl: string | null;
  zoekUrl: string;
  mapsUrl: string;
  boekbaar: boolean;
}

function geldigeUrl(url?: string | null): string | null {
  const raw = String(url || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const lower = raw.toLowerCase();
    if (lower.includes('example.com') || lower.includes('placeholder') || lower.includes('affiliateurl')) return null;
    return raw;
  } catch {
    return null;
  }
}

export function getVerblijfLinks(
  naam: string,
  plaats: string,
  type: VerblijfType,
  websiteOfBoekUrl?: string | null
): VerblijfLinks {
  const naamSchoon = String(naam || '').trim();
  const plaatsSchoon = String(plaats || '').trim();
  const zoekterm = [naamSchoon, plaatsSchoon].filter(Boolean).join(' ');
  const direct = geldigeUrl(websiteOfBoekUrl);
  const isAnder = type === 'hotel' || type === 'bnb' || type === 'vakantiehuis';
  const bookingQuery = encodeURIComponent(zoekterm || naamSchoon || 'hotel');
  return {
    directUrl: direct,
    boekbaar: Boolean(direct),
    zoekUrl: isAnder
      ? `https://www.booking.com/searchresults.nl.html?ss=${bookingQuery}`
      : `https://www.google.com/search?q=${encodeURIComponent(`site:eurocampings.nl ${zoekterm}`)}`,
    mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(zoekterm)}`,
  };
}
