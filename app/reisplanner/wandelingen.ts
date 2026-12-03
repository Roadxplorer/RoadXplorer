export interface DagWandeling {
  naam: string;
  startpunt?: string;
  locatie?: string;
  beschrijving?: string;
  duur?: string;
  afstandKm?: number;
  intensiteit?: string;
  wandeltijd?: string;
  [key: string]: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function optionalDistance(value: unknown): number | undefined {
  const distance = typeof value === 'number'
    ? value
    : typeof value === 'string'
      ? Number.parseFloat(value)
      : Number.NaN;
  return Number.isFinite(distance) ? distance : undefined;
}

export function getConcreteWandelingen(value: unknown): DagWandeling[] {
  const items: unknown[] = Array.isArray(value) ? value : value ? [value] : [];
  const wandelingen: DagWandeling[] = [];

  for (const item of items) {
    if (!isRecord(item)) continue;

    const naam = optionalText(item.naam);
    if (!naam || /^(natuurwandeling|alternatieve wandelroute|alternatieve wandeling(?:\s+\d+)?)$/i.test(naam)) {
      continue;
    }

    wandelingen.push({
      ...item,
      naam,
      startpunt: optionalText(item.startpunt),
      locatie: optionalText(item.locatie),
      beschrijving: optionalText(item.beschrijving),
      duur: optionalText(item.duur),
      afstandKm: optionalDistance(item.afstandKm),
      intensiteit: optionalText(item.intensiteit),
      wandeltijd: optionalText(item.wandeltijd),
    });
  }

  return wandelingen;
}
