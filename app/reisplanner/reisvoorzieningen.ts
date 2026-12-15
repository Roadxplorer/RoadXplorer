export type ReisvoorzieningType = 'ferry' | 'tankstation' | 'supermarkt' | 'camping' | 'camperplaats';

export interface Reisvoorziening {
  id: string;
  type: ReisvoorzieningType;
  naam: string;
  plaats?: string;
  lat: number;
  lng: number;
  aanbevolenDag?: number;
  beschrijving?: string;
  gratis?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function coordinate(value: unknown, min: number, max: number): number | undefined {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string'
      ? Number.parseFloat(value)
      : Number.NaN;
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : undefined;
}

function typeOf(value: unknown): ReisvoorzieningType | undefined {
  switch (typeof value === 'string' ? value.trim().toLowerCase() : '') {
    case 'ferry':
    case 'veerboot':
    case 'veerpont':
      return 'ferry';
    case 'tankstation':
    case 'fuel':
    case 'brandstof':
      return 'tankstation';
    case 'supermarkt':
    case 'grocery':
    case 'boodschappen':
      return 'supermarkt';
    case 'camping':
    case 'campingplaats':
      return 'camping';
    case 'camperplaats':
    case 'camperplaatsen':
    case 'gratis camperplaats':
    case 'aire':
    case 'stellplatz':
    case 'gratis':
    case 'overnachting':
      return 'camperplaats';
    default:
      return undefined;
  }
}

export function parseReisvoorzieningen(value: unknown): Reisvoorziening[] {
  const items: unknown[] = Array.isArray(value) ? value : [];
  const voorzieningen: Reisvoorziening[] = [];

  items.forEach((item, index) => {
    if (!isRecord(item)) return;

    const type = typeOf(item.type || item.categorie);
    const naam = text(item.naam);
    const lat = coordinate(item.lat, -90, 90);
    const lng = coordinate(item.lng, -180, 180);
    if (
      !type
      || !naam
      || /^(naam van|bestaande locatie|vul hier)/i.test(naam)
      || lat === undefined
      || lng === undefined
      || (lat === 0 && lng === 0)
    ) {
      return;
    }

    const id = text(item.id) || `${type}-${index}-${lat}-${lng}`;
    const aanbevolenDag = typeof item.aanbevolenDag === 'number' && Number.isInteger(item.aanbevolenDag)
      ? item.aanbevolenDag
      : undefined;
    const plaats = text(item.plaats);
    const beschrijving = text(item.beschrijving);
    const gratis = item.gratis === true || type === 'camperplaats';

    voorzieningen.push({
      id,
      type,
      naam,
      lat,
      lng,
      ...(plaats ? { plaats } : {}),
      ...(aanbevolenDag ? { aanbevolenDag } : {}),
      ...(beschrijving ? { beschrijving } : {}),
      ...(gratis ? { gratis: true } : {}),
    });
  });

  return voorzieningen;
}
