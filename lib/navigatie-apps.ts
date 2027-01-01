export type NavigatieAppId = 'google' | 'apple' | 'waze' | 'osmand';
export type NavigatieKeuze = NavigatieAppId | 'gpx';

export interface NavigatiePunt {
  lat?: number | null;
  lng?: number | null;
  query: string;
  label?: string;
}

export interface NavigatieDoel {
  origin?: NavigatiePunt | null;
  destination: NavigatiePunt;
  waypoints?: NavigatiePunt[];
  volledigeRoute: boolean;
}

export interface NavigatieAppInfo {
  id: NavigatieAppId;
  label: string;
  korteUitleg: string;
  ondersteuntAfmetingen: boolean;
  platformHint: string;
  kleur: string;
  beginLetter: string;
}

export const NAVIGATIE_OPSLAG_SLEUTEL = 'roadxplorer_navigatie_app';
export const NAVIGATIE_EVENT = 'roadxplorer-navigatie-voorkeur';

export const NAVIGATIE_APPS: NavigatieAppInfo[] = [
  {
    id: 'google',
    label: 'Google Maps',
    korteUitleg: 'Volledige route of enkele bestemming',
    ondersteuntAfmetingen: false,
    platformHint: 'Web, Android, iPhone',
    kleur: '#1A73E8',
    beginLetter: 'G',
  },
  {
    id: 'apple',
    label: 'Apple Maps',
    korteUitleg: 'Volledige route of enkele bestemming',
    ondersteuntAfmetingen: false,
    platformHint: 'iPhone, iPad, Mac',
    kleur: '#1C1C1E',
    beginLetter: 'A',
  },
  {
    id: 'waze',
    label: 'Waze',
    korteUitleg: 'Eerstvolgende stop of enkele bestemming',
    ondersteuntAfmetingen: false,
    platformHint: 'Android, iPhone',
    kleur: '#33CCFF',
    beginLetter: 'W',
  },
  {
    id: 'osmand',
    label: 'OsmAnd',
    korteUitleg: 'Route via OsmAnd met jouw voertuigprofiel',
    ondersteuntAfmetingen: true,
    platformHint: 'Android, iPhone (offline OSM)',
    kleur: '#FF8800',
    beginLetter: 'O',
  },
];

export function isNavigatieAppId(waarde: unknown): waarde is NavigatieAppId {
  return waarde === 'google' || waarde === 'apple' || waarde === 'waze' || waarde === 'osmand';
}

export function navigatieAppInfo(id: NavigatieAppId): NavigatieAppInfo {
  return NAVIGATIE_APPS.find((app) => app.id === id) || NAVIGATIE_APPS[0];
}

export function laadNavigatieStandaard(): NavigatieAppId | null {
  if (typeof window === 'undefined') return null;
  try {
    const waarde = window.localStorage.getItem(NAVIGATIE_OPSLAG_SLEUTEL);
    return isNavigatieAppId(waarde) ? waarde : null;
  } catch {
    return null;
  }
}

export function bewaarNavigatieStandaard(app: NavigatieAppId | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (app) window.localStorage.setItem(NAVIGATIE_OPSLAG_SLEUTEL, app);
    else window.localStorage.removeItem(NAVIGATIE_OPSLAG_SLEUTEL);
  } catch {
    /* localStorage kan geblokkeerd zijn */
  }
  try {
    window.dispatchEvent(new Event(NAVIGATIE_EVENT));
  } catch {
    /* negeren */
  }
}

function coordinatenTekst(punt: NavigatiePunt | null | undefined): string {
  if (!punt) return '';
  const lat = Number(punt.lat);
  const lng = Number(punt.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) return `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return String(punt.query || punt.label || '').trim();
}

export function naarGoogleMapsUrl(doel: NavigatieDoel): string {
  const origin = coordinatenTekst(doel.origin);
  const destination = coordinatenTekst(doel.destination);
  const waypoints = (doel.waypoints || [])
    .map(coordinatenTekst)
    .filter(Boolean)
    .slice(0, 9);
  const params = new URLSearchParams({ api: '1', destination, travelmode: 'driving' });
  if (origin) params.set('origin', origin);
  if (waypoints.length > 0) params.set('waypoints', waypoints.join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function naarAppleMapsUrl(doel: NavigatieDoel): string {
  const origin = coordinatenTekst(doel.origin);
  const destination = coordinatenTekst(doel.destination);
  const stops = [
    ...(doel.volledigeRoute ? (doel.waypoints || []).map(coordinatenTekst).filter(Boolean).slice(0, 8) : []),
    destination,
  ].filter(Boolean);
  const daddr = stops.map((stop) => encodeURIComponent(stop)).join('+to:');
  return `https://maps.apple.com/?dirflg=d${origin ? `&saddr=${encodeURIComponent(origin)}` : ''}&daddr=${daddr}`;
}

export function kiesWazeDoelPunt(doel: NavigatieDoel): NavigatiePunt {
  if (doel.volledigeRoute) {
    const eersteStop = (doel.waypoints || []).find((punt) => Boolean(coordinatenTekst(punt)));
    if (eersteStop) return eersteStop;
  }
  return doel.destination;
}

export function naarWazeUrl(doel: NavigatieDoel): string {
  const punt = kiesWazeDoelPunt(doel);
  const lat = Number(punt.lat);
  const lng = Number(punt.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
    return `https://www.waze.com/ul?ll=${encodeURIComponent(`${lat.toFixed(6)},${lng.toFixed(6)}`)}&navigate=yes&zoom=17`;
  }
  return `https://www.waze.com/ul?q=${encodeURIComponent(String(punt.query || punt.label || ''))}&navigate=yes`;
}

export function kiesOsmAndDoelPunt(doel: NavigatieDoel): NavigatiePunt {
  if (doel.volledigeRoute) {
    const eersteStop = (doel.waypoints || []).find((punt) => Boolean(coordinatenTekst(punt)));
    if (eersteStop) return eersteStop;
  }
  return doel.destination;
}

/**
 * OsmAnd ondersteunt voertuigafmetingen via het voertuigprofiel in de app.
 * De afmetingen zelf kunnen niet via deze URL worden meegestuurd; de app
 * gebruikt het profiel dat de gebruiker eenmalig in OsmAnd heeft ingesteld.
 */
export function naarOsmAndUrl(doel: NavigatieDoel): string {
  const punt = kiesOsmAndDoelPunt(doel);
  const lat = Number(punt.lat);
  const lng = Number(punt.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
    const coord = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    return `https://osmand.net/map/?end=${coord}&finish=${coord}#15/${lat.toFixed(6)}/${lng.toFixed(6)}`;
  }
  return `https://osmand.net/map/?finish=${encodeURIComponent(String(punt.query || punt.label || ''))}`;
}

export function bouwNavigatieUrl(app: NavigatieAppId, doel: NavigatieDoel): string {
  if (app === 'apple') return naarAppleMapsUrl(doel);
  if (app === 'waze') return naarWazeUrl(doel);
  if (app === 'osmand') return naarOsmAndUrl(doel);
  return naarGoogleMapsUrl(doel);
}

export function heeftVoertuigBeperkingen(profiel: unknown): boolean {
  if (!profiel || typeof profiel !== 'object') return false;
  const p = profiel as Record<string, unknown>;
  const type = String(p.voertuigType || p.voertuig || '').toLowerCase();
  const camperType = String(p.camperType || '').toLowerCase();
  const caravanType = String(p.caravanType || '').toLowerCase();
  if (type.includes('camper') || type.includes('caravan') || /camper|caravan/.test(`${camperType} ${caravanType}`)) return true;
  if (type.includes('auto')) return false;
  return false;
}

export function voertuigAfmetingenSamenvatting(profiel: unknown): string {
  if (!profiel || typeof profiel !== 'object') return '';
  const p = profiel as Record<string, unknown>;
  const type = String(p.voertuigType || '').toLowerCase();
  const naam = type.includes('caravan') ? 'Caravan' : type.includes('camper') ? 'Camper' : type.includes('auto') ? 'Auto' : 'Voertuig';
  const delen: string[] = [];
  const lengte = Number(p.lengteMeter);
  const hoogte = Number(p.hoogteMeter);
  const breedte = Number(p.breedteMeter);
  const gewicht = Number(p.gewichtKg);
  if (Number.isFinite(lengte) && lengte > 0) delen.push(`${lengte.toFixed(1).replace('.', ',')} m lang`);
  if (Number.isFinite(hoogte) && hoogte > 0) delen.push(`${hoogte.toFixed(2).replace('.', ',')} m hoog`);
  if (Number.isFinite(breedte) && breedte > 0) delen.push(`${breedte.toFixed(2).replace('.', ',')} m breed`);
  if (Number.isFinite(gewicht) && gewicht > 0) delen.push(`${Math.round(gewicht)} kg`);
  return [naam, ...delen].join(' · ');
}
