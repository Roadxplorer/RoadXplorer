// @ts-ignore `.open-next/worker.js` wordt gegenereerd door `opennextjs-cloudflare build`.
import { default as handler } from './.open-next/worker.js';
import { runCleanup } from './workers/cleanup';
import { handleReisKamerWebSocket } from './workers/ws-handler';

export { ReisKamer, RateLimiter } from './workers/durable-objects';

export default {
  async fetch(request: Request, env: any, ctx: any) {
    const url = new URL(request.url);
    if (/^\/api\/reisplannen\/share\/\d{8}\/ws$/.test(url.pathname)) {
      if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
        return handleReisKamerWebSocket(request, env);
      }
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    return (handler as any).fetch(request, env, ctx);
  },
  async scheduled(_event: unknown, env: unknown, ctx: { waitUntil: (promise: Promise<unknown>) => void }) {
    ctx.waitUntil(runCleanup(env));
  },
};
