export type ReisvoorzieningType = 'ferry' | 'tankstation' | 'supermarkt' | 'camping' | 'camperplaats' | 'dumpstation' | 'toilet' | 'parkeerplaats';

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
  website?: string;
  operator?: string;
  camperGeschikt?: boolean;
  caravanGeschikt?: boolean;
  capaciteit?: number;
  maxHoogteM?: number;
  maxLengteM?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function websiteUrl(value: unknown): string | undefined {
  const raw = text(value)?.split(';')[0]?.trim();
  if (!raw) return undefined;
  const metProtocol = /^https?:\/\//i.test(raw)
    ? raw
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(raw)
      ? `https://${raw}`
      : '';
  if (!metProtocol) return undefined;
  try {
    const url = new URL(metProtocol);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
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
    case 'dumpstation':
    case 'dump_station':
    case 'sanitary_dump_station':
    case 'sanitair':
    case 'afvalwater':
      return 'dumpstation';
    case 'toilet':
    case 'toiletten':
    case 'openbaar toilet':
    case 'openbare toiletten':
    case 'public_toilet':
    case 'wc':
    case 'restroom':
      return 'toilet';
    case 'parking':
    case 'parkeerplaats':
    case 'parkeerplaatsen':
    case 'parkeerterrein':
    case 'car_parking':
    case 'car-parking':
      return 'parkeerplaats';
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
    const ruweBeschrijving = text(item.beschrijving);
    const beschrijving = ruweBeschrijving
      ?.replace(/Bron:\s*OpenStreetMap\s*\([^)]*\)\s*•?\s*/gi, '')
      .replace(/volgens OpenStreetMap\s*\(fee=no\)/gi, '')
      .replace(/^\s*•\s*|\s*•\s*$/g, '')
      .trim() || undefined;
    const website = type === 'toilet' ? undefined : websiteUrl(item.website ?? item.url);
    const operator = text(item.operator) || text(item.maatschappij);
    const gratis = item.gratis === true || type === 'camperplaats';
    const getal = (value: unknown) => {
      const n = Number(value);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    const capaciteit = getal(item.capaciteit ?? item.capacity);
    const maxHoogteM = getal(item.maxHoogteM ?? item.maxheight);
    const maxLengteM = getal(item.maxLengteM ?? item.maxlength);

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
      ...(website ? { website } : {}),
      ...(operator ? { operator } : {}),
      ...(item.camperGeschikt === true ? { camperGeschikt: true } : {}),
      ...(item.caravanGeschikt === true ? { caravanGeschikt: true } : {}),
      ...(capaciteit !== undefined ? { capaciteit } : {}),
      ...(maxHoogteM !== undefined ? { maxHoogteM } : {}),
      ...(maxLengteM !== undefined ? { maxLengteM } : {}),
    });
  });

  return voorzieningen;
}
