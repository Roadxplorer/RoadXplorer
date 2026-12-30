type SocketAttachment = {
  clientId?: string;
  role?: 'edit' | 'view';
  naam?: string;
};

type Env = Record<string, unknown>;

function broadcastToRoom(state: any, event: string, payload: unknown, sender?: any) {
  const sockets: any[] = state.getWebSockets();
  const data = JSON.stringify({ event, payload });
  for (const ws of sockets) {
    if (sender && ws === sender) continue;
    try {
      ws.send(data);
    } catch {
      try {
        ws.close(1011, 'send_failed');
      } catch {
        /* ignore */
      }
    }
  }
  return sockets.length;
}

export class ReisKamer {
  private ctx: any;

  constructor(ctx: any, _env: Env) {
    this.ctx = ctx;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/ws') {
      const upgrade = request.headers.get('Upgrade');
      if (upgrade?.toLowerCase() !== 'websocket') {
        return new Response('Expected websocket upgrade', { status: 426 });
      }
      const WebSocketPairCtor = (globalThis as any).WebSocketPair;
      if (!WebSocketPairCtor) return new Response('WebSocketPair niet beschikbaar', { status: 500 });
      const pair = new WebSocketPairCtor();
      const client = pair[0];
      const server = pair[1];
      const attachment: SocketAttachment = {
        clientId: request.headers.get('x-rx-client-id') || undefined,
        role: request.headers.get('x-rx-role') === 'view' ? 'view' : 'edit',
        naam: request.headers.get('x-rx-naam') || undefined,
      };
      try {
        server.serializeAttachment?.(attachment);
      } catch {
        /* hibernation attachment is optioneel */
      }
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client } as any);
    }

    if (url.pathname === '/publish') {
      try {
        const body = (await request.json()) as { event?: string; payload?: unknown };
        if (!body?.event) return Response.json({ ok: false, fout: 'event ontbreekt' }, { status: 400 });
        const delivered = broadcastToRoom(this.ctx, body.event, body.payload ?? {});
        return Response.json({ ok: true, delivered });
      } catch (e: any) {
        return Response.json({ ok: false, fout: e?.message || 'publish_fout' }, { status: 400 });
      }
    }

    if (url.pathname === '/state') {
      const sockets: any[] = this.ctx.getWebSockets();
      const deelnemers = sockets
        .map((ws) => {
          try {
            return ws.deserializeAttachment?.();
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      return Response.json({ ok: true, verbonden: sockets.length, deelnemers });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: any, message: string | ArrayBuffer) {
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      const parsed = JSON.parse(text) as { event?: string; payload?: any };
      if (!parsed?.event) return;
      if (parsed.event === 'ping') {
        ws.send(JSON.stringify({ event: 'pong', payload: { at: Date.now() } }));
        return;
      }
      const attachment: SocketAttachment = ws.deserializeAttachment?.() || {};
      const payload = parsed.payload && typeof parsed.payload === 'object' ? { ...parsed.payload } : {};
      const veiligeEvents = new Set(['kalender_maand', 'typt_wijziging', 'scroll_waarde', 'interactie_waarde', 'chat_bericht', 'bel_actief', 'pong']);
      const viewEvents = new Set(['typt_wijziging', 'scroll_waarde', 'interactie_waarde', 'bel_actief']);
      if (attachment.role === 'view' && !viewEvents.has(parsed.event)) return;
      if (parsed.event === 'plan_gewijzigd' && attachment.role !== 'edit') return;
      if (parsed.event !== 'plan_gewijzigd' && !veiligeEvents.has(parsed.event)) return;
      if (JSON.stringify(payload).length > 180_000) return;
      payload.bronId = attachment.clientId || payload.bronId;
      broadcastToRoom(this.ctx, parsed.event, payload, ws);
    } catch {
      /* ongeldig bericht negeren */
    }
  }

  async webSocketClose(ws: any, code: number, reason: string) {
    try {
      ws.close(code, reason);
    } catch {
      /* ignore */
    }
  }

  async webSocketError(ws: any) {
    try {
      ws.close(1011, 'error');
    } catch {
      /* ignore */
    }
  }
}

type RateState = { hits: number[] };

export class RateLimiter {
  private ctx: any;

  constructor(ctx: any, _env: Env) {
    this.ctx = ctx;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    try {
      const body = (await request.json()) as { limit?: number; windowMs?: number };
      const limit = Math.max(1, Math.floor(Number(body?.limit) || 10));
      const windowMs = Math.max(1000, Math.floor(Number(body?.windowMs) || 60_000));
      const now = Date.now();
      const current = ((await this.ctx.storage.get('rate')) || { hits: [] }) as RateState;
      const hits = (current.hits || []).filter((t: number) => typeof t === 'number' && now - t < windowMs);
      if (hits.length >= limit) {
        const resetAt = hits[0] + windowMs;
        await this.ctx.storage.put('rate', { hits });
        return Response.json({ allowed: false, remaining: 0, resetAt });
      }
      hits.push(now);
      await this.ctx.storage.put('rate', { hits });
      return Response.json({ allowed: true, remaining: Math.max(0, limit - hits.length), resetAt: now + windowMs });
    } catch {
      return Response.json({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 }, { status: 500 });
    }
  }
}
