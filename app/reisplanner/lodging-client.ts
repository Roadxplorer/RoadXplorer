import type { LodgingCandidate } from '@/lib/lodging-candidates';

export interface VerrijkteDag {
  dagNr?: string;
  acsiCamping?: any;
  overnachtingOpties?: LodgingCandidate[];
  [key: string]: any;
}

async function vraagVoorstellen(profiel: any, dagen: any[]): Promise<any[] | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 75_000);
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
  const batchGrootte = Math.max(1, Math.min(4, opties?.batchGrootte || 1));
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
    if (!antwoord) antwoord = await vraagVoorstellen(profiel, batch);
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
  await Promise.all(Array.from({ length: Math.min(3, batches.length) }, () => worker()));
  return resultaat;
}
