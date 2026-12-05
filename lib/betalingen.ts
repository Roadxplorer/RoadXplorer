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
};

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
 * Berekent het betalingsschema volgens de RoadXplorer-regels:
 * - Binnen 72 uur na acceptatie moet de 1e betaling binnen zijn → boeking definitief.
 * - > 3 maanden voor vertrek: 25% huursom + boekingskosten; daarna 25% (3 mnd voor
 *   vertrek) en 50% + borg (3 weken voor vertrek).
 * - 3 weken – 3 maanden voor vertrek: 50% + boekingskosten; daarna 50% + borg (3 weken voor vertrek).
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
  const vertrek = new Date(vertrekDatum);
  const huur = euro(huursom);
  const borgBedrag = euro(borg);
  const kosten = euro(boekingskosten);

  if (Number.isNaN(vertrek.getTime())) {
    return {
      regels: [{ moment: 'Bij acceptatie', bedrag: euro(huur + borgBedrag + kosten), detail: 'Volledige betaling', deadlineDagen: 3 }],
      eersteBetaling: euro(huur + borgBedrag + kosten),
      eersteDeadlineDagen: 3,
      categorie: 'laat',
    };
  }

  const drieMnd = drieMaandenVoor(vertrek);
  const drieWkn = drieWekenVoor(vertrek);

  if (vertrek > drieMnd) {
    const eerste = euro(huur * 0.25 + kosten);
    const regels: BetalingRegel[] = [
      { moment: 'Binnen 72 uur na acceptatie', bedrag: eerste, detail: '25% van de huursom + boekingskosten', deadlineDagen: 3 },
      { moment: `3 maanden voor vertrek (${fmtDate(drieMnd)})`, bedrag: euro(huur * 0.25), detail: '25% van de huursom' },
      { moment: `3 weken voor vertrek (${fmtDate(drieWkn)})`, bedrag: euro(huur * 0.5 + borgBedrag), detail: '50% van de huursom + borg' },
    ];
    return { regels, eersteBetaling: eerste, eersteDeadlineDagen: 3, categorie: 'vroeg' };
  }

  if (vertrek > drieWkn) {
    const eerste = euro(huur * 0.5 + kosten);
    const regels: BetalingRegel[] = [
      { moment: 'Binnen 72 uur na acceptatie', bedrag: eerste, detail: '50% van de huursom + boekingskosten', deadlineDagen: 3 },
      { moment: `3 weken voor vertrek (${fmtDate(drieWkn)})`, bedrag: euro(huur * 0.5 + borgBedrag), detail: '50% van de huursom + borg' },
    ];
    return { regels, eersteBetaling: eerste, eersteDeadlineDagen: 3, categorie: 'midden' };
  }

  const totaal = euro(huur + borgBedrag + kosten);
  return {
    regels: [{ moment: 'Binnen 72 uur na acceptatie', bedrag: totaal, detail: '100% (volledige huursom + borg + boekingskosten)', deadlineDagen: 3 }],
    eersteBetaling: totaal,
    eersteDeadlineDagen: 3,
    categorie: 'laat',
  };
}
