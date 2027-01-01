import type { LodgingCandidate } from '@/lib/lodging-candidates';

export interface VerrijkteDag {
  dagNr?: string;
  acsiCamping?: any;
  overnachtingOpties?: LodgingCandidate[];
  [key: string]: any;
}

function isFlyDriveProfiel(profiel: any): boolean {
  return String(profiel?.reisStijl || '') === 'fly_drive' || String(profiel?.voertuigType || '') === 'fly_drive';
}

async function vraagVoorstellen(profiel: any, dagen: any[]): Promise<any[] | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), isFlyDriveProfiel(profiel) ? 35_000 : 75_000);
  try {
    const res = await fetch('/api/lodging/voorstellen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ profiel, dagen }),
    });
    clearTimeout(timeoutId);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !Array.isArray(data.dagen)) return null;
    return data.dagen;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Vervangt eventuele AI-overnachtingen door geverifieerde D1/TradeTracker +
 * OSM-kandidaten. Werkt in kleine dag-batches zodat elke HTTP-request onder de
 * Cloudflare-limiet blijft. Bij falen blijft de dag bewust zonder verzonnen
 * overnachting.
 */
export async function verrijkOvernachtingenMetEchteData<T extends Record<string, any>>(
  profiel: any,
  dagen: T[],
  opties?: {
    batchGrootte?: number;
    onVoortgang?: (verwerkt: number, totaal: number) => void;
    onUpdate?: (dagen: Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }>) => void;
  }
): Promise<Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }>> {
  if (!Array.isArray(dagen) || dagen.length === 0) return [];
  const schoon = dagen.map((dag) => {
    const { acsiCamping: _a, camping: _b, overnachting: _c, accommodatie: _d, overnachtingOpties: _e, ...rest } = dag;
    return rest;
  });
  // Eén dag per request houdt elke call ruim onder de Cloudflare-requestlimiet;
  // meerdere dagen parallel vullen het dashboard geleidelijk.
  const batchGrootte = Math.max(1, Math.min(6, opties?.batchGrootte || 4));
  const resultaat: Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }> = new Array(schoon.length);
  const batches: Array<{ start: number; eind: number }> = [];
  for (let start = 0; start < schoon.length; start += batchGrootte) {
    batches.push({ start, eind: Math.min(schoon.length, start + batchGrootte) });
  }
  let verwerkt = 0;
  let volgendeBatch = 0;
  const verwerkBatch = async ({ start, eind }: { start: number; eind: number }) => {
    const batch = schoon.slice(start, eind).map((dag, i) => ({
      ...dag,
      dagNr: (dag as any).dagNr || `Dag ${start + i + 1}`,
      isLaatsteDag: start + i === schoon.length - 1,
    }));
    let antwoord = await vraagVoorstellen(profiel, batch);
    if (!antwoord && !isFlyDriveProfiel(profiel)) antwoord = await vraagVoorstellen(profiel, batch);
    for (let i = start; i < eind; i += 1) {
      const bronDag = schoon[i];
      const voorstel = antwoord?.[i - start] || null;
      resultaat[i] = {
        ...(bronDag as any),
        ...(voorstel?.acsiCamping ? { acsiCamping: voorstel.acsiCamping } : {}),
        overnachtingOpties: Array.isArray(voorstel?.overnachtingOpties) ? voorstel.overnachtingOpties : [],
        ...(!voorstel?.acsiCamping && !(start + i === schoon.length - 1)
          ? { _overnachtingMelding: voorstel?.melding || 'Geen geverifieerde overnachting gevonden.' }
          : {}),
      };
    }
    verwerkt += eind - start;
    opties?.onVoortgang?.(verwerkt, schoon.length);
    // Geef een tussentijdse snapshot door zodat het dashboard alvast bijwerkt.
    const snapshot = schoon.map((orig, idx) => resultaat[idx] || (orig as any));
    opties?.onUpdate?.(snapshot);
  };
  const worker = async () => {
    for (;;) {
      const idx = volgendeBatch;
      volgendeBatch += 1;
      if (idx >= batches.length) return;
      await verwerkBatch(batches[idx]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, batches.length) }, () => worker()));
  return resultaat;
}

/**
 * Vult uitsluitend dagen zonder overnachting aan (bestaande overnachtingen
 * blijven staan). Gebruikt voor het herstellen van eerder opgeslagen reizen
 * waarvan sommige dagen door een tijdelijke OSM/Overpass-storing leeg bleven.
 */
export async function vulOntbrekendeOvernachtingenAan<T extends Record<string, any>>(
  profiel: any,
  dagen: T[],
  opties?: { onUpdate?: (dagen: Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }>) => void }
): Promise<Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }>> {
  const resultaat: Array<T & { acsiCamping?: any; overnachtingOpties?: LodgingCandidate[] }> = (Array.isArray(dagen) ? dagen : []).map((dag) => ({ ...dag }));
  const ontbrekend: Array<{ dagIndex: number; dag: any }> = [];
  resultaat.forEach((dag: any, idx: number) => {
    if (idx >= resultaat.length - 1) return;
    if (String(dag?.acsiCamping?.naam || '').trim()) return;
    ontbrekend.push({ dagIndex: idx, dag: { ...dag, dagNr: dag?.dagNr || `Dag ${idx + 1}`, isLaatsteDag: false } });
  });
  if (ontbrekend.length === 0) return resultaat;

  let cursor = 0;
  const verwerk = async () => {
    for (;;) {
      const mijn = cursor;
      cursor += 1;
      if (mijn >= ontbrekend.length) return;
      const { dagIndex, dag } = ontbrekend[mijn];
      let voorstel: any = null;
      const maxPogingen = isFlyDriveProfiel(profiel) ? 1 : 3;
      for (let poging = 0; poging < maxPogingen; poging += 1) {
        const antwoord = await vraagVoorstellen(profiel, [dag]);
        voorstel = antwoord?.[0] || null;
        if (voorstel?.acsiCamping) break;
        if (poging < maxPogingen - 1) await new Promise((resolve) => setTimeout(resolve, 900 * (poging + 1)));
      }
      if (voorstel?.acsiCamping) {
        resultaat[dagIndex] = {
          ...resultaat[dagIndex],
          acsiCamping: voorstel.acsiCamping,
          overnachtingOpties: Array.isArray(voorstel.overnachtingOpties) ? voorstel.overnachtingOpties : [],
        };
      } else if (voorstel) {
        resultaat[dagIndex] = {
          ...resultaat[dagIndex],
          overnachtingOpties: Array.isArray(voorstel.overnachtingOpties) ? voorstel.overnachtingOpties : [],
          ...(voorstel.melding ? { _overnachtingMelding: voorstel.melding } : {}),
        } as any;
      }
      opties?.onUpdate?.([...resultaat] as any);
    }
  };
  await Promise.all(Array.from({ length: Math.min(2, ontbrekend.length) }, () => verwerk()));
  return resultaat;
}
