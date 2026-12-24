import { getOptionalEnv } from '@/lib/cloudflare';

export async function publishRealtimeEvent(
  tokenHash: string,
  event: string,
  payload: unknown
): Promise<void> {
  try {
    const env = getOptionalEnv();
    const namespace = env.REIS_KAMER as any;
    if (!namespace?.idFromName) return;
    const stub = namespace.get(namespace.idFromName(tokenHash));
    await stub.fetch('https://reis-kamer.internal/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, payload }),
    });
  } catch (e) {
    console.warn('Realtime broadcast overgeslagen:', (e as any)?.message || e);
  }
}

export function getReisKamerStub(tokenHash: string): any | null {
  try {
    const env = getOptionalEnv();
    const namespace = env.REIS_KAMER as any;
    if (!namespace?.idFromName) return null;
    return namespace.get(namespace.idFromName(tokenHash));
  } catch {
    return null;
  }
}
