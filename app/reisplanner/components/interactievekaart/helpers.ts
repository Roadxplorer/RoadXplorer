import type { HighlightItem, LatLng } from './types';

export const num = (v: any): number | null => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && isFinite(n) ? n : null;
};

export const pickCoords = (o: any): LatLng | null => {
  if (!o) return null;
  const lat = num(o.lat ?? o.latitude ?? o.coords?.lat ?? o.coordinaten?.lat);
  const lng = num(o.lng ?? o.lon ?? o.longitude ?? o.coords?.lng ?? o.coordinaten?.lng);
  if (lat !== null && lng !== null) return [lat, lng];
  if (Array.isArray(o.coords) && o.coords.length === 2) {
    const a = num(o.coords[0]);
    const b = num(o.coords[1]);
    if (a !== null && b !== null) return [a, b];
  }
  return null;
};

export const dagLabel = (dag: any, idx: number): string => {
  if (typeof dag?.dagNr === 'number') return `Dag ${dag.dagNr}`;
  if (dag?.dagNr) return String(dag.dagNr);
  return `Dag ${idx + 1}`;
};

/** Welk veld bevat de plaats waar de dag eindigt? */
export const dagEindpuntQuery = (dag: any): string =>
  dag?.eindpunt || dag?.naar || dag?.bestemming || dag?.locatie || dag?.plaats || '';

export const dagEindpuntCoords = (dag: any): LatLng | null => {
  const lat = num(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
  const lng = num(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
  return lat !== null && lng !== null ? [lat, lng] : null;
};

/** Staat deze highlight al in de planning van een dag? */
export const dagBevatHighlight = (dag: any, naam: string): boolean => {
  const n = (naam || '').toLowerCase().trim();
  if (!n) return false;
  const keys = ['extraHighlights', 'highlights', 'stops', 'activiteiten', 'bezienswaardigheden'];
  const inLijst = keys.some((k) => {
    const arr = dag?.[k];
    if (!Array.isArray(arr)) return false;
    return arr.some((it: any) => {
      const name = typeof it === 'string' ? it : it?.naam || it?.titel || it?.name;
      if (typeof name !== 'string') return false;
      const lower = name.toLowerCase();
      return lower === n || lower.includes(n) || (n.length >= 4 && n.includes(lower));
    });
  });
  if (inLijst) return true;
  // Ook highlights die alleen in de dagtekst/activiteiten genoemd worden tellen mee,
  // zodat de dag ook in de legenda verschijnt (gelijk aan het dashboard).
  const tekst = `${dag?.titel || ''} ${dag?.beschrijving || ''} ${dag?.ochtendActiviteit || ''} ${dag?.middagActiviteit || ''}`.toLowerCase();
  return n.length >= 4 && tekst.includes(n);
};

export const esc = (s: any): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)
  );

export const UTRECHT: LatLng = [52.0907, 5.1214];

/* Land bounding boxes [minLat, minLng, maxLat, maxLng] voor filtering.
   Sleutels zijn zowel landcodes (NO) als landnamen (Noorwegen) omdat
   profiel.multiCountryLijst namen bevat. */
export const LAND_BOUNDS: Record<string, [number, number, number, number]> = {
  NO: [57.5, 4.0, 71.5, 31.5],
  Noorwegen: [57.5, 4.0, 71.5, 31.5],
  SE: [55.0, 10.5, 69.5, 24.5],
  Zweden: [55.0, 10.5, 69.5, 24.5],
  FI: [59.5, 19.0, 70.5, 32.0],
  Finland: [59.5, 19.0, 70.5, 32.0],
  DK: [54.5, 7.5, 58.0, 15.5],
  Denemarken: [54.5, 7.5, 58.0, 15.5],
  DE: [47.0, 5.5, 55.5, 15.5],
  Duitsland: [47.0, 5.5, 55.5, 15.5],
  NL: [50.5, 3.0, 54.0, 7.5],
  Nederland: [50.5, 3.0, 54.0, 7.5],
  BE: [49.5, 2.5, 51.5, 6.5],
  België: [49.5, 2.5, 51.5, 6.5],
  FR: [41.0, -5.5, 51.5, 9.5],
  Frankrijk: [41.0, -5.5, 51.5, 9.5],
  ES: [36.0, -9.5, 44.0, 4.5],
  Spanje: [36.0, -9.5, 44.0, 4.5],
  PT: [36.5, -9.5, 42.5, -6.0],
  Portugal: [36.5, -9.5, 42.5, -6.0],
  IT: [35.5, 6.5, 47.5, 18.5],
  Italië: [35.5, 6.5, 47.5, 18.5],
  AT: [46.0, 9.5, 49.5, 17.5],
  Oostenrijk: [46.0, 9.5, 49.5, 17.5],
  CH: [45.5, 5.5, 48.0, 10.5],
  Zwitserland: [45.5, 5.5, 48.0, 10.5],
  HR: [42.0, 13.0, 46.5, 19.5],
  Kroatië: [42.0, 13.0, 46.5, 19.5],
  SI: [45.5, 13.0, 47.0, 16.5],
  Slovenië: [45.5, 13.0, 47.0, 16.5],
  PL: [49.0, 14.0, 55.0, 24.5],
  Polen: [49.0, 14.0, 55.0, 24.5],
  CZ: [48.5, 12.0, 51.0, 19.0],
  Tsjechië: [48.5, 12.0, 51.0, 19.0],
  HU: [45.5, 16.0, 48.5, 23.0],
  Hongarije: [45.5, 16.0, 48.5, 23.0],
  SK: [47.5, 16.5, 49.5, 22.5],
  Slowakije: [47.5, 16.5, 49.5, 22.5],
  RO: [43.5, 20.0, 48.5, 29.5],
  Roemenië: [43.5, 20.0, 48.5, 29.5],
  BG: [41.0, 22.0, 44.5, 28.5],
  Bulgarije: [41.0, 22.0, 44.5, 28.5],
  GR: [34.5, 19.0, 42.0, 29.5],
  Griekenland: [34.5, 19.0, 42.0, 29.5],
  EE: [57.5, 21.5, 60.0, 28.5],
  Estland: [57.5, 21.5, 60.0, 28.5],
  LV: [55.5, 20.5, 58.5, 28.5],
  Lettland: [55.5, 20.5, 58.5, 28.5],
  LT: [53.5, 20.5, 56.5, 27.0],
  Litouwen: [53.5, 20.5, 56.5, 27.0],
  IE: [51.0, -10.5, 55.5, -5.5],
  Ierland: [51.0, -10.5, 55.5, -5.5],
  GB: [49.5, -8.5, 61.0, 2.0],
  'Verenigd Koninkrijk': [49.5, -8.5, 61.0, 2.0],
};

/* Check of een lat/lng binnen een land valt */
export const inLand = (lat: number, lng: number, landCode: string): boolean => {
  const bounds = LAND_BOUNDS[landCode];
  if (!bounds) return true; // onbekend land = toestaan
  const [minLat, minLng, maxLat, maxLng] = bounds;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
};

/* Filter highlights op geselecteerde landen */
export const filterHighlightsByLanden = (highlights: HighlightItem[], landen: string[]): HighlightItem[] => {
  if (!landen || landen.length === 0) return highlights;
  return highlights.filter((h) => {
    if (!h.pos) return true; // geen coords = toestaan (wordt later wel opgezocht)
    return landen.some((land) => inLand(h.pos![0], h.pos![1], land));
  });
};
