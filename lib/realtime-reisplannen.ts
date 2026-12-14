import { supabase } from '@/lib/supabase';

// Live-updates voor gedeelde reizen via Supabase Realtime Broadcast.
// De API-route (/api/reisplannen/share/[token]) verstuurt na elke save een
// 'plan_gewijzigd'-bericht op kanaal `reisplan:<token>`; alle openstaande
// tabs van reisgenoten ontvangen dit direct en vernieuwen hun weergave.

export type DeelWaarschuwing = {
  // Wie de wijziging maakte (weergavenaam, of 'Reisgenoot')
  by: string;
  // ISO-tijdstip van de wijziging
  at: string;
  // Leesbare labels van gewijzigde velden, bijv. ['Bestemming', 'Dagplanning aangepast']
  changes: string[];
  // Alleen aanwezigheid/step bijgewerkt (geen planinhoud)
  presenceOnly: boolean;
  // Tab-id van de afzender; eigen berichten worden genegeerd
  bronId: string | null;
  // Volledige (kleine) planstand als de server die heeft meegestuurd:
  // direct lokaal mergen, zonder extra GET nodig. null = zelf ophalen.
  plan_data: Record<string, unknown> | null;
};

export function deelkanaalNaam(token: string): string {
  return `reisplan:${token}`;
}

// Stabiele id per tab (sessionStorage is per tab), zodat een tab zijn eigen
// broadcasts kan herkennen en negeren.
export function getClientId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const bestaand = window.sessionStorage.getItem('rx_client_id');
    if (bestaand) return bestaand;
    const nieuw = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('rx_client_id', nieuw);
    return nieuw;
  } catch {
    return 'anoniem';
  }
}

/**
 * Abonneer op live-updates van een gedeelde reis.
 * Roept `onUpdate` aan bij elke broadcast van een andere tab/gebruiker en
 * geeft een unsubscribe-functie terug. `onStatus` meldt de verbindingsstatus
 * ('SUBSCRIBED' = live verbonden).
 */
export function abonneerOpDeelUpdates(
  token: string,
  onUpdate: (waarschuwing: DeelWaarschuwing) => void,
  onStatus?: (status: string) => void
): () => void {
  const clientId = getClientId();
  const channel = supabase
    .channel(deelkanaalNaam(token))
    .on('broadcast', { event: 'plan_gewijzigd' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId) return;
      onUpdate({
        by: typeof payload.by === 'string' ? payload.by : 'Reisgenoot',
        at: typeof payload.at === 'string' ? payload.at : new Date().toISOString(),
        changes: Array.isArray(payload.changes) ? payload.changes.filter((c: unknown) => typeof c === 'string') : [],
        presenceOnly: payload.presenceOnly === true,
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
        plan_data: payload.plan_data && typeof payload.plan_data === 'object' && !Array.isArray(payload.plan_data)
          ? (payload.plan_data as Record<string, unknown>)
          : null,
      });
    })
    .subscribe((status) => onStatus?.(status));

  return () => {
    void supabase.removeChannel(channel);
  };
}
