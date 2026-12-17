import { supabase } from '@/lib/supabase';

// Live-updates voor gedeelde reizen via Supabase Realtime Broadcast.
// De API-route (/api/reisplannen/share/[token]) verstuurt na elke save een
// 'plan_gewijzigd'-bericht op kanaal `reisplan:<token>`; alle openstaande
// tabs van reisgenoten ontvangen dit direct en vernieuwen hun weergave.
// Chatberichten van reisgenoten lopen via hetzelfde kanaal (event
// 'chat_bericht') met alleen het bericht zelf — bewust lichtgewicht.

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

// Eén chatbericht van een reisgenoot (server-side opgeslagen in plan_data._chat).
export type DeelChatBericht = {
  id: string;
  by: string;
  tekst: string;
  at: string;
};

// Live chatbericht van een andere tab/gebruiker, met afzender-tab-id erbij.
export type DeelChatWaarschuwing = DeelChatBericht & {
  // Tab-id van de afzender; eigen berichten worden genegeerd
  bronId: string | null;
};

// Signaal dat een reisgenoot een belgesprek in de gedeelde reis start/stopt
// (event 'bel_actief' via de bel-endpoint). Alleen een indicatie om mee te
// doen; het gesprek zelf loopt via Daily.
export type DeelBelSignalering = {
  // Wie belt (weergavenaam, of 'Reisgenoot')
  naam: string;
  // true = gesprek gestart/actief (heartbeat), false = gesprek gestopt
  aan: boolean;
  // Tab-id van de afzender; eigen signalen worden genegeerd
  bronId: string | null;
};

// Signaal dat een reisgenoot door de kalendermaanden bladert.
export type DeelKalenderMaand = {
  // Zichtbare maand (eerste dag van de maand, als ISO-string)
  maand: string;
  // Tab-id van de afzender; eigen signalen worden genegeerd
  bronId: string | null;
};

// Signaal dat ReX bij een deelnemer typt (live typindicator voor medereizigers).
export type DeelTyptSignalering = {
  // true = ReX is aan het typen, false = klaar
  typt: boolean;
  // Huidige getypte tekst (alleen bij typt === true, incrementeel)
  tekst?: string;
  // Tab-id van de afzender; eigen signalen worden genegeerd
  bronId: string | null;
};

// Signaal dat de penhouder scrolt (viewers volgen de scroll-positie).
export type DeelScrollSignalering = {
  // Nieuwe scrollTop van de container (px)
  scrollTop: number;
  // Maximale scroll (scrollHeight - clientHeight), voor clamping
  maxScroll: number;
  // Tab-id van de afzender; eigen signalen worden genegeerd
  bronId: string | null;
};

// Signaal van een interactie (klik, bestemming-selectie, panel openen/close).
export type DeelInteractieWaarde = {
  // Naam van de interactie (uniek per type, bv. 'stap_wijziging', 'panelde_openen', 'bestemming_selectie')
  interactieNaam: string;
  // Waarde van de interactie (afhankelijk van het type; bv. { stap: 'datums' } of { geopend: true })
  waarde: any;
  // Tab-id van de afzender; eigen signalen worden genegeerd
  bronId: string | null;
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
  onStatus?: (status: string) => void,
  onChatBerichten?: (waarschuwing: DeelChatWaarschuwing) => void,
  onBelSignalering?: (signalering: DeelBelSignalering) => void,
  onKalenderMaand?: (signalering: DeelKalenderMaand) => void,
  onTyptWijziging?: (signalering: DeelTyptSignalering) => void,
  onScrollWijziging?: (signalering: DeelScrollSignalering) => void,
  onInteractieWaarde?: (signalering: DeelInteractieWaarde) => void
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
    .on('broadcast', { event: 'chat_bericht' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onChatBerichten) return;
      const bericht = payload.bericht;
      if (!bericht || typeof bericht !== 'object' || typeof bericht.id !== 'string' || typeof bericht.tekst !== 'string') return;
      onChatBerichten({
        id: bericht.id,
        by: typeof bericht.by === 'string' ? bericht.by : 'Reisgenoot',
        tekst: bericht.tekst,
        at: typeof bericht.at === 'string' ? bericht.at : new Date().toISOString(),
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .on('broadcast', { event: 'bel_actief' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onBelSignalering) return;
      onBelSignalering({
        naam: typeof payload.naam === 'string' ? payload.naam.slice(0, 40) : 'Reisgenoot',
        aan: payload.aan === true,
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .on('broadcast', { event: 'kalender_maand' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onKalenderMaand) return;
      onKalenderMaand({
        maand: typeof payload.maand === 'string' ? payload.maand : new Date().toISOString(),
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .on('broadcast', { event: 'typt_wijziging' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onTyptWijziging) return;
      onTyptWijziging({
        typt: payload.typt === true,
        tekst: typeof payload.tekst === 'string' ? payload.tekst : undefined,
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .on('broadcast', { event: 'scroll_waarde' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onScrollWijziging) return;
      onScrollWijziging({
        scrollTop: typeof payload.scrollTop === 'number' ? payload.scrollTop : 0,
        maxScroll: typeof payload.maxScroll === 'number' ? payload.maxScroll : 0,
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .on('broadcast', { event: 'interactie_waarde' }, ({ payload }) => {
      if (!payload || payload.bronId === clientId || !onInteractieWaarde) return;
      onInteractieWaarde({
        interactieNaam: typeof payload.interactieNaam === 'string' ? payload.interactieNaam : '',
        waarde: payload.waarde && typeof payload.waarde === 'object' ? payload.waarde : {},
        bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      });
    })
    .subscribe((status) => onStatus?.(status));

  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * Stuurt een kalendermaand-wijziging naar alle andere tabs van deze gedeelde
 * reis, zodat de kalender bij medereizigers meeverschuift.
 */
export async function broadcastKalenderMaand(token: string, maand: Date): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      type: 'broadcast',
      event: 'kalender_maand',
      payload: { maand: maand.toISOString(), bronId: getClientId() },
    }),
  });
}

/**
 * Stuurt een typt-wijziging (ReX typindicator) naar alle andere tabs van deze
 * gedeelde reis, zodat medereizigers live zien dat ReX bezig is.
 */
export async function broadcastTypt(token: string, typt: boolean, tekst?: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      type: 'broadcast',
      event: 'typt_wijziging',
      payload: { typt, tekst, bronId: getClientId() },
    }),
  });
}

/**
 * Stuurt een scroll-wijziging (penhouder-scrolpositie) naar alle andere tabs
 * van deze gedeelde reis, zodat kijkers hun container meeverschuift.
 */
export async function broadcastScroll(token: string, scrollTop: number, maxScroll: number): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      type: 'broadcast',
      event: 'scroll_waarde',
      payload: { scrollTop, maxScroll, bronId: getClientId() },
    }),
  });
}

// Broadcast een interactie (klik, bestemming-selectie, panel openen/close, etc.)
// met de interactie-naam en waarde. Alleen de penhouder stuurt deze (isPenHolder).
export async function broadcastInteractie(token: string, interactieNaam: string, waarde: any): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      type: 'broadcast',
      event: 'interactie_waarde',
      payload: { interactieNaam, waarde, bronId: getClientId() },
    }),
  });
}
