export type BetalingRegel = {
  moment: string;
  bedrag: number;
  detail: string;
  /** Aantal dagen na acceptatie waarbinnen betaald moet worden (voor de 1e betaling). */
  deadlineDagen?: number;
};

export type BetalingSchema = {
  regels: BetalingRegel[];
  eersteBetaling: number;
  eersteDeadlineDagen: number;
  categorie: 'vroeg' | 'midden' | 'laat';
  momentVanBoeken: string;
};

function naarDatum(input: string | Date): Date | null {
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  const s = String(input || '').trim();
  if (!s) return null;
  const iso = new Date(s);
  if (!Number.isNaN(iso.getTime())) return iso;
  const m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function drieMaandenVoor(datum: Date): Date {
  const d = new Date(datum);
  d.setMonth(d.getMonth() - 3);
  return d;
}

function drieWekenVoor(datum: Date): Date {
  const d = new Date(datum);
  d.setDate(d.getDate() - 21);
  return d;
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
}

function euro(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/**
 * Berekent het betalingsschema op basis van het boekmoment (nu / moment van boeken)
 * t.o.v. de vertrekdatum:
 * - Binnen 72 uur na acceptatie moet de 1e betaling binnen zijn → boeking definitief.
 * - > 3 maanden voor vertrek: 25% huursom + boekingskosten; 25% (3 mnd voor vertrek);
 *   50% + borg (3 weken voor vertrek).
 * - 3 weken – 3 maanden voor vertrek: 50% + boekingskosten; 50% + borg (3 weken voor vertrek).
 * - < 3 weken voor vertrek: 100% (huursom + borg + boekingskosten) binnen 72 uur.
 */
export function berekenBetalingSchema({
  vertrekDatum,
  huursom,
  borg = 0,
  boekingskosten = 0,
  nu = new Date(),
}: {
  vertrekDatum: string | Date;
  huursom: number;
  borg?: number;
  boekingskosten?: number;
  nu?: Date;
}): BetalingSchema {
  const vertrek = naarDatum(vertrekDatum);
  const huur = euro(huursom);
  const borgBedrag = euro(borg);
  const kosten = euro(boekingskosten);
  const borgSuffix = borgBedrag > 0 ? ' + borg' : '';
  const volledigDetail = borgBedrag > 0
    ? '100% (volledige huursom + borg + boekingskosten)'
    : '100% (volledige huursom + boekingskosten)';

  if (!vertrek) {
    const totaal = euro(huur + borgBedrag + kosten);
    return {
      regels: [{ moment: 'Binnen 72 uur na acceptatie', bedrag: totaal, detail: volledigDetail, deadlineDagen: 3 }],
      eersteBetaling: totaal,
      eersteDeadlineDagen: 3,
      categorie: 'laat',
      momentVanBoeken: 'Vertrekdatum onbekend',
    };
  }

  const drieMnd = drieMaandenVoor(vertrek);
  const drieWkn = drieWekenVoor(vertrek);

  if (vertrek > drieMnd) {
    const eerste = euro(huur * 0.25 + kosten);
    return {
      regels: [
        { moment: 'Binnen 72 uur na acceptatie', bedrag: eerste, detail: '25% van de huursom + boekingskosten', deadlineDagen: 3 },
        { moment: `3 maanden voor vertrek (${fmtDate(drieMnd)})`, bedrag: euro(huur * 0.25), detail: '25% van de huursom' },
        { moment: `3 weken voor vertrek (${fmtDate(drieWkn)})`, bedrag: euro(huur * 0.5 + borgBedrag), detail: `50% van de huursom${borgSuffix}` },
      ],
      eersteBetaling: eerste,
      eersteDeadlineDagen: 3,
      categorie: 'vroeg',
      momentVanBoeken: 'Meer dan 3 maanden voor vertrek',
    };
  }

  if (vertrek > drieWkn) {
    const eerste = euro(huur * 0.5 + kosten);
    return {
      regels: [
        { moment: 'Binnen 72 uur na acceptatie', bedrag: eerste, detail: '50% van de huursom + boekingskosten', deadlineDagen: 3 },
        { moment: `3 weken voor vertrek (${fmtDate(drieWkn)})`, bedrag: euro(huur * 0.5 + borgBedrag), detail: `50% van de huursom${borgSuffix}` },
      ],
      eersteBetaling: eerste,
      eersteDeadlineDagen: 3,
      categorie: 'midden',
      momentVanBoeken: 'Tussen 3 weken en 3 maanden voor vertrek',
    };
  }

  const totaal = euro(huur + borgBedrag + kosten);
  return {
    regels: [{ moment: 'Binnen 72 uur na acceptatie', bedrag: totaal, detail: volledigDetail, deadlineDagen: 3 }],
    eersteBetaling: totaal,
    eersteDeadlineDagen: 3,
    categorie: 'laat',
    momentVanBoeken: 'Binnen 3 weken voor vertrek',
  };
}
