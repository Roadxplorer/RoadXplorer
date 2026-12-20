export type CampingLinks = {
  /** Alleen een echte, specifieke campingpagina/boeklink (nooit een generieke homepage). */
  directUrl: string | null;
  /** Zoeklink waarmee de gebruiker de camping bij ACSI/Eurocampings kan vinden en boeken. */
  zoekUrl: string;
  /** Routebeschrijving. */
  mapsUrl: string;
  /** True als er een specifieke boekbare campinglink beschikbaar is. */
  boekbaar: boolean;
};

const GENERIEKE_HOSTS = new Set([
  'acsi.eu',
  'www.acsi.eu',
  'eurocampings.nl',
  'www.eurocampings.nl',
  'pitchup.com',
  'www.pitchup.com',
]);

function isSpecifiekeCampingUrl(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    const lower = raw.toLowerCase();
    if (lower.includes('example.com') || lower.includes('placeholder') || lower.includes('affiliateurl')) return false;
    if (GENERIEKE_HOSTS.has(host)) {
      const pad = parsed.pathname.replace(/\/+$/, '');
      const isRootOrSearch = pad === '' || pad === '/nl' || pad === '/en' || pad.toLowerCase().includes('/search') || pad.toLowerCase().includes('/zoek');
      if (isRootOrSearch && !parsed.searchParams.get('id') && !parsed.searchParams.get('campingId')) return false;
    }
    // Een echte campingpagina heeft doorgaans een pad of een duidelijke id-parameter.
    const heeftPad = parsed.pathname.replace(/\/+$/, '').split('/').filter(Boolean).length >= 1;
    const heeftId = Array.from(parsed.searchParams.keys()).some((k) => /id|camping|accommodation|park/i.test(k));
    return heeftPad || heeftId;
  } catch {
    return false;
  }
}

export function getCampingLinks(naam: string, plaats: string, affiliateUrl?: string | null): CampingLinks {
  const campingNaam = String(naam || 'Camping').trim();
  const campingPlaats = String(plaats || '').trim();
  const zoekterm = [campingNaam, campingPlaats].filter(Boolean).join(' ');
  const direct = isSpecifiekeCampingUrl(affiliateUrl) ? String(affiliateUrl).trim() : null;

  return {
    directUrl: direct,
    boekbaar: Boolean(direct),
    zoekUrl: `https://www.google.com/search?q=${encodeURIComponent(`site:eurocampings.nl ${zoekterm}`)}`,
    mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(zoekterm)}`,
  };
}
