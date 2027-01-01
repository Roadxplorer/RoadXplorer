// @ts-ignore `.open-next/worker.js` wordt gegenereerd door `opennextjs-cloudflare build`.
import { default as handler } from './.open-next/worker.js';
import { runCleanup } from './workers/cleanup';
import { handleReisKamerWebSocket } from './workers/ws-handler';
import { isCrossSitePost } from './lib/security';

export { ReisKamer, RateLimiter } from './workers/durable-objects';

const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com https://cdn.jsdelivr.net https://*.daily.co https://*.livekit.cloud",
  "style-src 'self' 'unsafe-inline' https://unpkg.com https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https: wss:",
  "media-src 'self' blob: https://*.daily.co https://*.livekit.cloud",
  "frame-src 'self' https://*.daily.co https://*.livekit.cloud",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function metBeveiligingsHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self), payment=()');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('Cross-Origin-Resource-Policy', 'same-site');
  headers.set('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY);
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
      }));
    }
    if (isCrossSitePost(request)) {
      return metBeveiligingsHeaders(new Response(JSON.stringify({ success: false, fout: 'Ongeldige origin.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }));
    }
    if (/^\/api\/reisplannen\/share\/\d{8}\/ws$/.test(url.pathname)) {
      if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
        return handleReisKamerWebSocket(request, env);
      }
      return metBeveiligingsHeaders(new Response('Expected WebSocket upgrade', { status: 426 }));
    }
    const response = await (handler as any).fetch(request, env, ctx);
    return metBeveiligingsHeaders(response);
  },
  async scheduled(_event: unknown, env: unknown, ctx: { waitUntil: (promise: Promise<unknown>) => void }) {
    ctx.waitUntil(runCleanup(env));
  },
};
