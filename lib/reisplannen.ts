import { supabase } from '@/lib/supabase';

export const MAX_FREE_TRIPS = 3;

export type ReisPlan = Record<string, unknown> & {
  reisId?: string;
  bestemming?: string;
};

type Foutmelding = { message?: string; code?: string } | null | undefined;
type ReisplanRij = { id: string; plan_data: ReisPlan | null };

/** Genereer een stabiele, unieke identificatie voor één reis. */
export function generateReisId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // valt terug op onderstaande
  }
  return `reis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isMissingTable(error: Foutmelding): boolean {
  const msg = String(error?.message || '');
  return (
    msg.includes('Could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist')) ||
    error?.code === '42P01'
  );
}

export type SaveReisplanResult = {
  id: string | null;
  reisId: string;
  created: boolean;
  blocked: boolean;
  error: string | null;
};

// Serialiseer saves per (gebruiker, reisId) zodat gelijktijdige autosaves niet
// allebei een nieuwe rij aanmaken. Elke taak wacht op de vorige.
const saveChains = new Map<string, Promise<unknown>>();

function metSaveSlot<T>(key: string, taak: () => Promise<T>): Promise<T> {
  const vorige = saveChains.get(key) ?? Promise.resolve();
  const volgende = vorige.then(taak, taak);
  saveChains.set(
    key,
    volgende.then(
      () => undefined,
      () => undefined
    )
  );
  return volgende;
}

async function doeSave({
  userId,
  planData,
  bestemming,
  reisId,
  limit,
  isPremium,
  shareToken,
  sharePaid,
}: {
  userId: string;
  planData: object;
  bestemming?: string;
  reisId: string;
  limit: number;
  isPremium: boolean;
  shareToken?: string;
  sharePaid?: boolean;
}): Promise<SaveReisplanResult> {
  const input = (planData || {}) as ReisPlan;
  const plan: ReisPlan = {
    ...input,
    reisId,
    ...(shareToken ? { shareToken } : {}),
    ...(sharePaid !== undefined ? { sharePaid } : {}),
  };
  const titel = bestemming || input.bestemming || 'Mijn reis';
  const now = new Date().toISOString();

  const { data: rijen, error: leesFout } = await supabase
    .from('reisplannen')
    .select('id, plan_data')
    .eq('user_id', userId);

  if (leesFout && !isMissingTable(leesFout)) {
    return { id: null, reisId, created: false, blocked: false, error: leesFout.message ?? null };
  }

  const rows = Array.isArray(rijen) ? (rijen as ReisplanRij[]) : [];
  const bestaand = rows.find((r) => r?.plan_data?.reisId === reisId);

  // Bestaat de reis al → bijwerken (geen duplicaat).
  if (bestaand) {
    const { error } = await supabase
      .from('reisplannen')
      .update({ bestemming: titel, plan_data: plan, updated_at: now })
      .eq('id', bestaand.id);
    return { id: bestaand.id, reisId, created: false, blocked: false, error: error?.message ?? null };
  }

  // Nieuwe reis: respecteer de limiet voor free-accounts.
  if (!isPremium && rows.length >= limit) {
    return { id: null, reisId, created: false, blocked: true, error: null };
  }

  const { data: inserted, error } = await supabase
    .from('reisplannen')
    .insert({ user_id: userId, bestemming: titel, plan_data: plan, updated_at: now })
    .select('id')
    .maybeSingle();

  return {
    id: inserted?.id ?? null,
    reisId,
    created: !error,
    blocked: false,
    error: error?.message ?? null,
  };
}

/**
 * Sla een reisplan op zonder duplicaten.
 *
 * Elke reis krijgt een stabiele `reisId` die in `plan_data` wordt bewaard.
 * Bestaat er al een reis van deze gebruiker met hetzelfde `reisId`, dan wordt
 * die rij bijgewerkt in plaats van dat er een nieuwe rij (duplicaat) komt.
 * Gelijktijdige aanroepen voor dezelfde reis worden geserialiseerd.
 */
export async function saveReisplan({
  userId,
  planData,
  bestemming,
  limit = MAX_FREE_TRIPS,
  isPremium = false,
  shareToken,
  sharePaid,
}: {
  userId: string;
  planData: object;
  bestemming?: string;
  limit?: number;
  isPremium?: boolean;
  shareToken?: string;
  sharePaid?: boolean;
}): Promise<SaveReisplanResult> {
  const input = (planData || {}) as ReisPlan;
  const reisId: string = input.reisId || generateReisId();
  const key = `${userId}:${reisId}`;
  return metSaveSlot(key, () => doeSave({ userId, planData, bestemming, reisId, limit, isPremium, shareToken, sharePaid }));
}
