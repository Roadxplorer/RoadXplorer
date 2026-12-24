// Live-updates voor gedeelde reizen via Cloudflare Durable Object WebSockets.
// De API-route (/api/reisplannen/share/[token]) publiceert events via de DO
// `ReisKamer`; alle open tabbladen ontvangen ze direct. Bij geen verbinding
// valt de bestaande polling-fallback in de UI terug.

export type DeelWaarschuwing = {
  by: string;
  at: string;
  changes: string[];
  presenceOnly: boolean;
  bronId: string | null;
  plan_data: Record<string, unknown> | null;
};

export type DeelChatBericht = {
  id: string;
  by: string;
  tekst: string;
  at: string;
};

export type DeelChatWaarschuwing = DeelChatBericht & {
  bronId: string | null;
};

export type DeelBelSignalering = {
  naam: string;
  aan: boolean;
  bronId: string | null;
};

export type DeelKalenderMaand = {
  maand: string;
  bronId: string | null;
};

export type DeelTyptSignalering = {
  typt: boolean;
  tekst?: string;
  bronId: string | null;
};

export type DeelScrollSignalering = {
  scrollTop: number;
  maxScroll: number;
  bronId: string | null;
};

export type DeelInteractieWaarde = {
  interactieNaam: string;
  waarde: any;
  bronId: string | null;
};

type HandlerMap = {
  plan: (payload: any) => void;
  chat?: (payload: any) => void;
  bel?: (payload: any) => void;
  kalender?: (payload: any) => void;
  typt?: (payload: any) => void;
  scroll?: (payload: any) => void;
  interactie?: (payload: any) => void;
};

const actieveVerbindingen = new Map<string, { socket: WebSocket | null; handlers: HandlerMap; clientId: string }>();

export function deelkanaalNaam(token: string): string {
  return `reisplan:${token}`;
}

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

function wsUrl(token: string, clientId: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams({ clientId });
  return `${protocol}//${window.location.host}/api/reisplannen/share/${encodeURIComponent(token)}/ws?${params.toString()}`;
}

function dispatch(token: string, message: string, clientId: string) {
  let parsed: { event?: string; payload?: any };
  try {
    parsed = JSON.parse(message);
  } catch {
    return;
  }
  const event = parsed?.event;
  const payload = parsed?.payload;
  if (!event || !payload || payload.bronId === clientId) return;
  const handlers = actieveVerbindingen.get(token)?.handlers;
  if (!handlers) return;

  if (event === 'plan_gewijzigd') {
    handlers.plan({
      by: typeof payload.by === 'string' ? payload.by : 'Reisgenoot',
      at: typeof payload.at === 'string' ? payload.at : new Date().toISOString(),
      changes: Array.isArray(payload.changes) ? payload.changes.filter((c: unknown) => typeof c === 'string') : [],
      presenceOnly: payload.presenceOnly === true,
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
      plan_data: payload.plan_data && typeof payload.plan_data === 'object' && !Array.isArray(payload.plan_data)
        ? (payload.plan_data as Record<string, unknown>)
        : null,
    });
  } else if (event === 'chat_bericht' && handlers.chat) {
    const bericht = payload.bericht;
    if (!bericht || typeof bericht !== 'object' || typeof bericht.id !== 'string' || typeof bericht.tekst !== 'string') return;
    handlers.chat({
      id: bericht.id,
      by: typeof bericht.by === 'string' ? bericht.by : 'Reisgenoot',
      tekst: bericht.tekst,
      at: typeof bericht.at === 'string' ? bericht.at : new Date().toISOString(),
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  } else if (event === 'bel_actief' && handlers.bel) {
    handlers.bel({
      naam: typeof payload.naam === 'string' ? payload.naam.slice(0, 40) : 'Reisgenoot',
      aan: payload.aan === true,
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  } else if (event === 'kalender_maand' && handlers.kalender) {
    handlers.kalender({
      maand: typeof payload.maand === 'string' ? payload.maand : new Date().toISOString(),
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  } else if (event === 'typt_wijziging' && handlers.typt) {
    handlers.typt({
      typt: payload.typt === true,
      tekst: typeof payload.tekst === 'string' ? payload.tekst : undefined,
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  } else if (event === 'scroll_waarde' && handlers.scroll) {
    handlers.scroll({
      scrollTop: typeof payload.scrollTop === 'number' ? payload.scrollTop : 0,
      maxScroll: typeof payload.maxScroll === 'number' ? payload.maxScroll : 0,
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  } else if (event === 'interactie_waarde' && handlers.interactie) {
    handlers.interactie({
      interactieNaam: typeof payload.interactieNaam === 'string' ? payload.interactieNaam : '',
      waarde: payload.waarde && typeof payload.waarde === 'object' ? payload.waarde : {},
      bronId: typeof payload.bronId === 'string' ? payload.bronId : null,
    });
  }
}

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
  if (typeof window === 'undefined' || !token) return () => {};
  const clientId = getClientId();
  const handlers: HandlerMap = {
    plan: onUpdate,
    chat: onChatBerichten,
    bel: onBelSignalering,
    kalender: onKalenderMaand,
    typt: onTyptWijziging,
    scroll: onScrollWijziging,
    interactie: onInteractieWaarde,
  };

  let gesloten = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let poging = 0;

  const verbind = () => {
    if (gesloten) return;
    try {
      socket = new WebSocket(wsUrl(token, clientId));
    } catch {
      onStatus?.('CHANNEL_ERROR');
      planReconnect();
      return;
    }
    const entry = { socket, handlers, clientId };
    actieveVerbindingen.set(token, entry);

    socket.onopen = () => {
      poging = 0;
      onStatus?.('SUBSCRIBED');
    };
    socket.onmessage = (event) => {
      if (typeof event.data === 'string') dispatch(token, event.data, clientId);
    };
    socket.onerror = () => {
      onStatus?.('CHANNEL_ERROR');
    };
    socket.onclose = () => {
      if (actieveVerbindingen.get(token)?.socket === socket) actieveVerbindingen.delete(token);
      onStatus?.('CLOSED');
      planReconnect();
    };
  };

  const planReconnect = () => {
    if (gesloten) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    poging += 1;
    const delay = Math.min(30_000, 800 * 2 ** Math.min(poging, 5));
    reconnectTimer = setTimeout(verbind, delay);
  };

  verbind();

  return () => {
    gesloten = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    const entry = actieveVerbindingen.get(token);
    if (entry && entry.socket === socket) actieveVerbindingen.delete(token);
    try {
      socket?.close(1000, 'unsubscribe');
    } catch {
      /* ignore */
    }
  };
}

async function broadcastRealtimeEvent(
  token: string,
  event: string,
  payload: Record<string, any>,
): Promise<void> {
  if (!token) return;
  const clientId = getClientId();
  const data = { event, payload: { ...payload, bronId: payload.bronId ?? clientId } };
  const actieve = actieveVerbindingen.get(token)?.socket;
  if (actieve && actieve.readyState === WebSocket.OPEN) {
    try {
      actieve.send(JSON.stringify(data));
      return;
    } catch {
      /* val terug op HTTP-signaalroute */
    }
  }
  try {
    await fetch(`/api/reisplannen/share/${encodeURIComponent(token)}/signaal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {
    // Stil falen: polling-fallback vangt gemiste events op.
  }
}

export async function broadcastKalenderMaand(token: string, maand: Date): Promise<void> {
  await broadcastRealtimeEvent(token, 'kalender_maand', {
    maand: maand.toISOString(),
    bronId: getClientId(),
  });
}

export async function broadcastTypt(token: string, typt: boolean, tekst?: string): Promise<void> {
  await broadcastRealtimeEvent(token, 'typt_wijziging', {
    typt,
    tekst,
    bronId: getClientId(),
  });
}

export async function broadcastScroll(token: string, scrollTop: number, maxScroll: number): Promise<void> {
  await broadcastRealtimeEvent(token, 'scroll_waarde', {
    scrollTop,
    maxScroll,
    bronId: getClientId(),
  });
}

export async function broadcastInteractie(token: string, interactieNaam: string, waarde: any): Promise<void> {
  await broadcastRealtimeEvent(token, 'interactie_waarde', {
    interactieNaam,
    waarde,
    bronId: getClientId(),
  });
}
