export type ReisbudgetCategorie =
  | 'brandstof'
  | 'camping'
  | 'hotel'
  | 'eten'
  | 'tol'
  | 'veer'
  | 'activiteit'
  | 'overig';

export type ReisbudgetKosten = {
  id: string;
  omschrijving: string;
  bedrag: number;
  categorie: ReisbudgetCategorie;
  betaaldDoor: string;
  gedeeldMet: string[];
  datum?: string;
};

export type Reisbudget = {
  totaalBudget?: number | null;
  deelnemers: string[];
  kosten: ReisbudgetKosten[];
};

export const REISBUDGET_CATEGORIEEN: Array<{ id: ReisbudgetCategorie; label: string }> = [
  { id: 'brandstof', label: 'Brandstof' },
  { id: 'camping', label: 'Camping' },
  { id: 'hotel', label: 'Hotel' },
  { id: 'eten', label: 'Eten & drinken' },
  { id: 'tol', label: 'Tol & vignet' },
  { id: 'veer', label: 'Veerboot' },
  { id: 'activiteit', label: 'Activiteit' },
  { id: 'overig', label: 'Overig' },
];

const rondAf = (bedrag: number) => Math.round((Number(bedrag) || 0) * 100) / 100;

export function normaliseerReisbudget(input: any): Reisbudget {
  const deelnemers: string[] = [];
  (Array.isArray(input?.deelnemers) ? input.deelnemers : [])
    .map((n: any) => String(n || '').trim())
    .filter(Boolean)
    .forEach((naam: string) => {
      if (!deelnemers.some((d) => d.toLowerCase() === naam.toLowerCase())) deelnemers.push(naam);
    });
  const kosten: ReisbudgetKosten[] = (Array.isArray(input?.kosten) ? input.kosten : [])
    .map((k: any) => ({
      id: String(k?.id || ('k-' + Math.random().toString(36).slice(2, 10))),
      omschrijving: String(k?.omschrijving || '').trim(),
      bedrag: rondAf(Number(k?.bedrag)),
      categorie: REISBUDGET_CATEGORIEEN.some((c) => c.id === k?.categorie) ? k.categorie : 'overig',
      betaaldDoor: String(k?.betaaldDoor || '').trim(),
      gedeeldMet: (Array.isArray(k?.gedeeldMet) ? k.gedeeldMet : deelnemers)
        .map((n: any) => String(n || '').trim())
        .filter((n: string) => deelnemers.includes(n)),
      datum: typeof k?.datum === 'string' ? k.datum : undefined,
    }))
    .filter((k: ReisbudgetKosten) => k.omschrijving && k.bedrag > 0 && deelnemers.includes(k.betaaldDoor));
  const totaal = Number(input?.totaalBudget);
  return {
    totaalBudget: Number.isFinite(totaal) && totaal > 0 ? rondAf(totaal) : null,
    deelnemers,
    kosten,
  };
}

export type ReisbudgetDeelnemerSaldo = {
  naam: string;
  betaald: number;
  aandeel: number;
  saldo: number;
};

export type ReisbudgetOverdracht = {
  van: string;
  naar: string;
  bedrag: number;
};

export function berekenReisbudget(reisbudgetInput: any) {
  const reisbudget = normaliseerReisbudget(reisbudgetInput);
  const perDeelnemer: Record<string, { betaald: number; aandeel: number }> = {};
  reisbudget.deelnemers.forEach((naam) => { perDeelnemer[naam] = { betaald: 0, aandeel: 0 }; });
  const perCategorie: Record<string, number> = {};

  reisbudget.kosten.forEach((kost) => {
    perCategorie[kost.categorie] = rondAf((perCategorie[kost.categorie] || 0) + kost.bedrag);
    if (!perDeelnemer[kost.betaaldDoor]) perDeelnemer[kost.betaaldDoor] = { betaald: 0, aandeel: 0 };
    perDeelnemer[kost.betaaldDoor].betaald = rondAf(perDeelnemer[kost.betaaldDoor].betaald + kost.bedrag);
    const delers = kost.gedeeldMet.length > 0 ? kost.gedeeldMet : reisbudget.deelnemers;
    if (delers.length === 0) return;
    const deel = kost.bedrag / delers.length;
    delers.forEach((naam) => {
      if (!perDeelnemer[naam]) perDeelnemer[naam] = { betaald: 0, aandeel: 0 };
      perDeelnemer[naam].aandeel = rondAf(perDeelnemer[naam].aandeel + deel);
    });
  });

  const saldi: ReisbudgetDeelnemerSaldo[] = reisbudget.deelnemers.map((naam) => ({
    naam,
    betaald: rondAf(perDeelnemer[naam]?.betaald || 0),
    aandeel: rondAf(perDeelnemer[naam]?.aandeel || 0),
    saldo: rondAf((perDeelnemer[naam]?.betaald || 0) - (perDeelnemer[naam]?.aandeel || 0)),
  }));

  const schulden = saldi.filter((s) => s.saldo < -0.005).map((s) => ({ naam: s.naam, bedrag: -s.saldo }));
  const vorderingen = saldi.filter((s) => s.saldo > 0.005).map((s) => ({ naam: s.naam, bedrag: s.saldo }));
  const overdrachten: ReisbudgetOverdracht[] = [];
  let i = 0;
  let j = 0;
  let veiligheid = 0;
  while (i < schulden.length && j < vorderingen.length && veiligheid < 1000) {
    veiligheid += 1;
    const bedrag = Math.min(schulden[i].bedrag, vorderingen[j].bedrag);
    if (bedrag > 0.005) {
      overdrachten.push({ van: schulden[i].naam, naar: vorderingen[j].naam, bedrag: rondAf(bedrag) });
      schulden[i].bedrag = rondAf(schulden[i].bedrag - bedrag);
      vorderingen[j].bedrag = rondAf(vorderingen[j].bedrag - bedrag);
    }
    if (schulden[i].bedrag <= 0.005) i += 1;
    if (vorderingen[j].bedrag <= 0.005) j += 1;
  }

  const totaalUitgegeven = rondAf(reisbudget.kosten.reduce((som, k) => som + k.bedrag, 0));
  return {
    reisbudget,
    totaalUitgegeven,
    resterend: reisbudget.totaalBudget ? rondAf(reisbudget.totaalBudget - totaalUitgegeven) : null,
    perCategorie,
    saldi,
    overdrachten,
  };
}

export function maakReisbudgetKosten(input: Partial<ReisbudgetKosten> & { omschrijving: string; bedrag: number; betaaldDoor: string }): ReisbudgetKosten {
  return {
    id: 'k-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    omschrijving: String(input.omschrijving || '').trim(),
    bedrag: rondAf(Number(input.bedrag)),
    categorie: input.categorie || 'overig',
    betaaldDoor: String(input.betaaldDoor || '').trim(),
    gedeeldMet: Array.isArray(input.gedeeldMet) ? input.gedeeldMet : [],
    datum: input.datum,
  };
}
