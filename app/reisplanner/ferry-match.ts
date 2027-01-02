import type { Reisvoorziening } from './reisvoorzieningen';

export interface FerryPlanHint {
  tokens: string[];
  lat?: number;
  lng?: number;
}

const FERRY_STOPWOORDEN = new Set([
  'veerboot', 'veerdienst', 'veerverbinding', 'overtocht', 'ferry', 'ferries', 'pont', 'boot',
  'naar', 'van', 'vanaf', 'richting', 'tussen', 'met', 'via', 'den', 'der', 'des', 'het', 'een',
  'the', 'and', 'from', 'to', 'eiland', 'island', 'haven', 'ferryhaven', 'veerhaven', 'terminal',
  'veerterminal', 'route', 'waddeneiland', 'wadden', 'bezienswaardigheid', 'highlight',
  'overnachting', 'overnachten', 'camping',
]);

function normaliseerWaarde(value: unknown): string {
  return typeof value === 'string'
    ? value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
    : '';
}

function ferryTokens(waarden: unknown[]): string[] {
  const tokens = new Set<string>();
  for (const waarde of waarden) {
    for (const token of normaliseerWaarde(waarde).split(' ')) {
      if (token.length >= 4 && !FERRY_STOPWOORDEN.has(token)) tokens.add(token);
    }
  }
  return [...tokens];
}

export function heeftFerryVerbinding(h: any): boolean {
  if (!h || typeof h !== 'object') return false;
  if (typeof h.ferryInfo === 'string' && h.ferryInfo.trim().length > 0) return true;
  const ferryNaam = typeof h.ferryNaam === 'string' ? h.ferryNaam.trim() : '';
  const ferryMaatschappij = typeof h.ferryMaatschappij === 'string' ? h.ferryMaatschappij.trim() : '';
  const vertrek = typeof h.ferryVertrekhaven === 'string' ? h.ferryVertrekhaven.trim() : '';
  const aankomst = typeof h.ferryAankomsthaven === 'string' ? h.ferryAankomsthaven.trim() : '';
  return Boolean(ferryNaam || ferryMaatschappij || (vertrek && aankomst));
}

export function toonFerryWaarschuwing(h: any): boolean {
  if (!h || typeof h !== 'object') return false;
  const gemarkeerd = h.ferryNodig === true || h.island === true || h.isEiland === true;
  return gemarkeerd && heeftFerryVerbinding(h);
}

export function maakFerryHints(dagLijst: unknown): FerryPlanHint[] {
  const hints: FerryPlanHint[] = [];
  const dagen = Array.isArray(dagLijst) ? dagLijst : [];
  for (const dag of dagen) {
    const highlights = Array.isArray((dag as { extraHighlights?: unknown })?.extraHighlights)
      ? ((dag as { extraHighlights?: unknown[] }).extraHighlights || [])
      : [];
    for (const highlight of highlights) {
      if (!highlight || typeof highlight !== 'object') continue;
      const h = highlight as Record<string, unknown>;
      const ferryVelden = [h.ferryNaam, h.ferryMaatschappij, h.ferryVertrekhaven, h.ferryAankomsthaven]
        .filter((v) => typeof v === 'string' && v.trim());
      const ferryInfo = typeof h.ferryInfo === 'string' ? h.ferryInfo.trim() : '';
      // Een AI-vlag alleen is onvoldoende: zonder echte ferrygegevens
      // (naam/maatschappij of vertrek- en aankomsthaven) geen ferryhint.
      const isFerryHighlight = ferryVelden.length > 0
        || ferryInfo.length > 0
        || /ferry|veerboot|overtocht|pont/i.test(`${String(h.categorie || '')} ${String(h.ferryNaam || '')}`);
      if (!isFerryHighlight) continue;
      const tokens = ferryTokens([
        ...ferryVelden,
        h.naam,
        h.titel,
        h.plaats,
        h.regio,
      ]);
      if (tokens.length === 0) continue;
      const lat = Number(h.lat);
      const lng = Number(h.lng ?? h.lon);
      hints.push({
        tokens,
        ...(Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
          ? { lat, lng }
          : {}),
      });
    }
  }
  return hints;
}

export function isGeplandeFerry(
  ferry: Pick<Reisvoorziening, 'naam' | 'plaats' | 'beschrijving' | 'operator'> & { lat?: number; lng?: number },
  hints: FerryPlanHint[]
): boolean {
  if (!hints || hints.length === 0) return false;
  const tekst = ` ${normaliseerWaarde([ferry.naam, ferry.operator, ferry.plaats, ferry.beschrijving].filter(Boolean).join(' '))} `;
  return hints.some((hint) =>
    hint.tokens.some((token) => tekst.includes(` ${token} `) || (token.length >= 5 && tekst.includes(token)))
  );
}
