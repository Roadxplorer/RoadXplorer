import { hashToken } from '../lib/tokens';

export async function handleReisKamerWebSocket(request: Request, env: any): Promise<Response> {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/api\/reisplannen\/share\/(\d{8})\/ws$/);
  if (!match) return new Response('Not found', { status: 404 });
  const token = match[1];
  const namespace = env?.REIS_KAMER;
  if (!namespace?.idFromName) return new Response('Realtime niet beschikbaar', { status: 503 });
  const ip = request.headers.get('cf-connecting-ip') || 'onbekend';
  try {
    const limiter = env?.RATE_LIMITER;
    if (limiter?.idFromName) {
      const stub = limiter.get(limiter.idFromName(`ws-upgrade:${ip}`));
      const res = await stub.fetch('https://rate-limit.internal/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 60, windowMs: 60_000 }),
      });
      if (res.ok) {
        const rate = await res.json() as { allowed?: boolean };
        if (rate.allowed === false) return new Response('Te veel verbindingen.', { status: 429 });
      }
    }
  } catch {
    return new Response('Realtime tijdelijk niet beschikbaar.', { status: 503 });
  }

  try {
    const tokenHash = await hashToken(token);
    const row = (await env.DB
      .prepare('SELECT id, share_role, expires_at FROM trips WHERE token_hash = ?')
      .bind(tokenHash)
      .first()) as { id?: string; share_role?: string; expires_at?: string | null } | null;
    if (!row) return new Response('Reis niet gevonden', { status: 404 });
    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return new Response('Deel-link verlopen', { status: 410 });
    }

    const stub = namespace.get(namespace.idFromName(tokenHash));
    const headers = new Headers(request.headers);
    headers.set('Upgrade', 'websocket');
    headers.set('x-rx-token-hash', tokenHash);
    headers.set('x-rx-role', row.share_role === 'view' ? 'view' : 'edit');
    const clientId = url.searchParams.get('clientId') || '';
    if (clientId) headers.set('x-rx-client-id', clientId.slice(0, 64));
    const naam = url.searchParams.get('naam') || '';
    if (naam) headers.set('x-rx-naam', naam.slice(0, 40));

    const doorgeef = new Request('https://reis-kamer.internal/ws', {
      method: 'GET',
      headers,
    });
    return await stub.fetch(doorgeef);
  } catch {
    return new Response('WebSocketfout', { status: 500 });
  }
}
