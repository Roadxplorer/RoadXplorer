import { envValue } from '@/lib/cloudflare';
import type { LodgingCandidate } from '@/lib/lodging-candidates';

export async function vraagGeminiMetFallback(apiKey: string, payload: any, timeoutMs = 60_000) {
  const primairModel = envValue('GEMINI_MODEL').trim() || 'gemini-3.5-flash-lite';
  const extraFallbacks = envValue('GEMINI_MODEL_FALLBACKS').split(',').map((m) => m.trim()).filter(Boolean);
  const modellen = [...new Set([primairModel, ...extraFallbacks, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])];
  let laatsteFout = 'Onbekende fout bij Gemini API';

  for (const model of modellen) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await res.json();
      if (res.ok) return data;
      laatsteFout = data.error?.message || `HTTP ${res.status}`;
      console.warn(`Gemini model ${model} gaf status ${res.status}: ${laatsteFout.slice(0, 160)}`);
      if (res.status === 400 || res.status === 401 || res.status === 403) break;
    } catch (err: any) {
      clearTimeout(timer);
      laatsteFout = err?.name === 'AbortError' ? 'Gemini-aanvraag duurde te lang.' : err.message;
    }
  }
  throw new Error(laatsteFout);
}

export function parseJSONSafe(text: string) {
  const trimmed = String(text || '').trim();
  const zonderFence = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
    : trimmed;
  const start = zonderFence.indexOf('{');
  const eind = zonderFence.lastIndexOf('}');
  const kandidaat = start >= 0 && eind > start ? zonderFence.slice(start, eind + 1) : zonderFence;
  try {
    return JSON.parse(kandidaat);
  } catch (err1) {
    try {
      const cleaned = kandidaat.replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001F]+/g, ' ');
      return JSON.parse(cleaned);
    } catch {
      throw new Error(`Kon JSON niet parsen: ${err1 instanceof Error ? err1.message : 'Onbekende fout'}`);
    }
  }
}

export interface OvernachtingSelectieDag {
  dagNr: string;
  startpunt?: string;
  eindpunt?: string;
  titel?: string;
  context?: string;
  kandidaten: LodgingCandidate[];
}

export interface OvernachtingKeuze {
  kandidaat: LodgingCandidate;
  reden: string;
  primair: boolean;
}

function fallbackKeuze(dag: OvernachtingSelectieDag): OvernachtingKeuze[] {
  return dag.kandidaten.slice(0, 2).map((k, i) => ({
    kandidaat: k,
    reden: i === 0 ? 'Dichtstbijzijnde geverifieerde optie bij het dag-eindpunt.' : 'Goed alternatief in de buurt van het dag-eindpunt.',
    primair: i === 0,
  }));
}

/**
 * Laat Gemini uitsluitend kiezen uit echte kandidaten. De server valideert elke
 * keuze en vult alle velden uit de kandidaatdata; AI mag geen ID's verzinnen.
 */
export async function kiesOvernachtingenUitKandidaten(
  apiKey: string,
  dagen: OvernachtingSelectieDag[]
): Promise<Array<{ dagNr: string; keuzes: OvernachtingKeuze[] }>> {
  if (dagen.length === 0) return [];
  const promptData = dagen.map((dag) => ({
    dagNr: dag.dagNr,
    titel: dag.titel || '',
    startpunt: dag.startpunt || '',
    eindpunt: dag.eindpunt || '',
    context: dag.context || '',
    kandidaten: dag.kandidaten.map((k) => ({
      kandidaatId: k.id,
      naam: k.naam,
      type: k.type,
      plaats: k.plaats || '',
      bron: k.bron,
      afstandKm: typeof k.afstandKm === 'number' ? Number(k.afstandKm.toFixed(1)) : null,
      prijs: k.offer?.price ?? null,
      valuta: k.offer?.currency ?? null,
    })),
  }));

  const prompt = `Je bent ReX, routeplanner voor camperreizen. Kies per overnachtingsdag de beste 2 overnachtingsopties UITSLUITEND uit de meegeleverde kandidatenlijst.

STRIKTE REGELS:
- Gebruik uitsluitend "kandidaatId"-waarden die in de lijst van de betreffende dag staan.
- Verzin NOOIT namen, adressen, faciliteiten, prijzen of coördinaten.
- Geef per dag precies 2 unieke kandidaten: de beste keuze (primair) en 1 geverifieerd alternatief.
- Kies bij voorkeur dicht bij het dag-eindpunt en passend bij het gekozen type/comfort.
- Schrijf per keuze één korte, zakelijke reden (max 140 tekens) op basis van de aangeleverde feiten.

KANDIDATEN PER DAG:
${JSON.stringify(promptData)}

Antwoord UITSLUITEND als JSON:
{"dagen":[{"dagNr":"Dag 1","keuzes":[{"kandidaatId":"...","reden":"..."}]}]}`;

  let parsed: any = null;
  try {
    const data = await vraagGeminiMetFallback(
      apiKey,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          maxOutputTokens: 4000,
        },
      },
      45_000
    );
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const match = text.match(/\{[\s\S]*\}/);
    if (match) parsed = parseJSONSafe(match[0]);
  } catch {
    parsed = null;
  }

  const aiDagen = Array.isArray(parsed?.dagen) ? parsed.dagen : [];
  const dagNummer = (waarde: unknown) => String(waarde ?? '').match(/\d+/)?.[0] || '';
  return dagen.map((dag) => {
    const perId = new Map(dag.kandidaten.map((k) => [k.id, k]));
    const aiDag = aiDagen.find((d: any) =>
      String(d?.dagNr || '') === String(dag.dagNr)
      || (dagNummer(d?.dagNr) && dagNummer(d?.dagNr) === dagNummer(dag.dagNr))
      || dagNummer(d?.dag) === dagNummer(dag.dagNr)
    );
    const ruweKeuzes = Array.isArray(aiDag?.keuzes)
      ? aiDag.keuzes
      : Array.isArray(aiDag?.opties)
        ? aiDag.opties
        : Array.isArray(aiDag?.kandidaten)
          ? aiDag.kandidaten
          : [];
    const keuzes: OvernachtingKeuze[] = [];
    const gezien = new Set<string>();
    for (const raw of ruweKeuzes) {
      const id = typeof raw?.kandidaatId === 'string' ? raw.kandidaatId : (typeof raw?.id === 'string' ? raw.id : '');
      if (!id || gezien.has(id)) continue;
      const kandidaat = perId.get(id);
      if (!kandidaat) continue;
      gezien.add(id);
      const reden = typeof raw?.reden === 'string' && raw.reden.trim()
        ? raw.reden.trim().slice(0, 180)
        : 'Geverifieerde optie dicht bij het dag-eindpunt.';
      keuzes.push({ kandidaat: { ...kandidaat }, reden, primair: keuzes.length === 0 });
      if (keuzes.length >= 2) break;
    }
    if (keuzes.length === 0) return { dagNr: dag.dagNr, keuzes: fallbackKeuze(dag) };
    // Vul aan tot 1 primaire keuze + 1 alternatief als er genoeg echte kandidaten zijn.
    for (const k of dag.kandidaten) {
      if (keuzes.length >= Math.min(2, dag.kandidaten.length)) break;
      if (gezien.has(k.id)) continue;
      gezien.add(k.id);
      keuzes.push({ kandidaat: { ...k }, reden: 'Geverifieerd alternatief dicht bij het dag-eindpunt.', primair: false });
    }
    return { dagNr: dag.dagNr, keuzes };
  });
}
