import { getOptionalEnv } from '@/lib/cloudflare';

const fallbackStore = new Map<string, number[]>();
const MAX_FALLBACK_KEYS = 5000;

function opgeschoondFallback(now: number) {
  for (const [key, hits] of fallbackStore) {
    const recent = hits.filter((t) => now - t < 5 * 60_000);
    if (recent.length === 0) fallbackStore.delete(key);
    else fallbackStore.set(key, recent);
  }
  while (fallbackStore.size > MAX_FALLBACK_KEYS) {
    const eersteSleutel = fallbackStore.keys().next().value;
    if (eersteSleutel === undefined) break;
    fallbackStore.delete(eersteSleutel);
  }
}

export async function checkRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const safeKey = `${bucket}:${key}`;
  const now = Date.now();
  const env = getOptionalEnv();
  const namespace = env?.RATE_LIMITER as any;
  if (namespace?.idFromName) {
    try {
      const stub = namespace.get(namespace.idFromName(safeKey));
      const res = await stub.fetch('https://rate-limit.internal/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit, windowMs }),
      });
      if (res.ok) return await res.json();
      if (process.env.NODE_ENV === 'production') {
        return { allowed: false, remaining: 0, resetAt: now + windowMs };
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        return { allowed: false, remaining: 0, resetAt: now + windowMs };
      }
    }
  }
  if (fallbackStore.size > MAX_FALLBACK_KEYS) opgeschoondFallback(now);
  const recent = (fallbackStore.get(safeKey) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    return { allowed: false, remaining: 0, resetAt: recent[0] + windowMs };
  }
  recent.push(now);
  fallbackStore.set(safeKey, recent);
  return { allowed: true, remaining: Math.max(0, limit - recent.length), resetAt: now + windowMs };
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp;
  if (process.env.NODE_ENV !== 'production') {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  }
  return 'onbekend';
}
