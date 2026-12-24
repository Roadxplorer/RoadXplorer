import { getOptionalEnv } from '@/lib/cloudflare';

const fallbackStore = new Map<string, number[]>();

export async function checkRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const safeKey = `${bucket}:${key}`;
  try {
    const env = getOptionalEnv();
    const namespace = env.RATE_LIMITER as any;
    if (namespace?.idFromName) {
      const stub = namespace.get(namespace.idFromName(safeKey));
      const res = await stub.fetch('https://rate-limit.internal/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit, windowMs }),
      });
      if (res.ok) return await res.json();
    }
  } catch {
    /* val terug op lokale limiter */
  }
  const now = Date.now();
  const recent = (fallbackStore.get(safeKey) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    return { allowed: false, remaining: 0, resetAt: recent[0] + windowMs };
  }
  recent.push(now);
  fallbackStore.set(safeKey, recent);
  return { allowed: true, remaining: Math.max(0, limit - recent.length), resetAt: now + windowMs };
}

export function getClientIp(request: Request): string {
  const headers = request.headers;
  return (
    headers.get('cf-connecting-ip') ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'local'
  );
}
