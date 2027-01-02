// @ts-ignore `.open-next/worker.js` wordt gegenereerd door `opennextjs-cloudflare build`.
import { default as handler } from './.open-next/worker.js';
import { runCleanup } from './workers/cleanup';
import { handleReisKamerWebSocket } from './workers/ws-handler';
import { isCrossSitePost } from './lib/security';

export { ReisKamer, RateLimiter } from './workers/durable-objects';

function bouwCsp(host: string): string {
  const eigenWs = host ? `wss://${host}` : '';
  const eigenHttp = host ? `https://${host}` : '';
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://*.daily.co https://*.livekit.cloud",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://upload.wikimedia.org https://*.wikipedia.org https://images.unsplash.com https://images.pexels.com https://images.pixabay.com",
    "font-src 'self' data:",
    `connect-src 'self' ${eigenWs} ${eigenHttp} https://*.daily.co wss://*.daily.co https://*.livekit.cloud wss://*.livekit.cloud https://*.wikipedia.org https://nominatim.openstreetmap.org`,
    "media-src 'self' blob: https://*.daily.co https://*.livekit.cloud",
    "frame-src 'self' https://*.daily.co https://*.livekit.cloud",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].filter(Boolean).join('; ');
}

function metBeveiligingsHeaders(response: Response, host = ''): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self), payment=()');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('Cross-Origin-Resource-Policy', 'same-site');
  headers.set('Content-Security-Policy', bouwCsp(host));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: any, ctx: any) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      return metBeveiligingsHeaders(new Response(null, {
        status: 308,
        headers: { Location: url.toString() },
      }), url.host);
    }
    if (isCrossSitePost(request)) {
      return metBeveiligingsHeaders(new Response(JSON.stringify({ success: false, fout: 'Ongeldige origin.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }), url.host);
    }
    if (/^\/api\/reisplannen\/share\/\d{8}\/ws$/.test(url.pathname)) {
      if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
        return handleReisKamerWebSocket(request, env);
      }
      return metBeveiligingsHeaders(new Response('Expected WebSocket upgrade', { status: 426 }), url.host);
    }
    const response = await (handler as any).fetch(request, env, ctx);
    return metBeveiligingsHeaders(response, url.host);
  },
  async scheduled(_event: unknown, env: unknown, ctx: { waitUntil: (promise: Promise<unknown>) => void }) {
    ctx.waitUntil(runCleanup(env));
  },
};
