export async function leesJsonObject<T = Record<string, unknown>>(
  request: Request,
  maxBytes = 1_000_000
): Promise<T | null> {
  const lengteHeader = Number(request.headers.get('content-length'));
  if (Number.isFinite(lengteHeader) && lengteHeader > maxBytes) return null;
  try {
    const tekst = await request.text();
    if (tekst.length > maxBytes) return null;
    const parsed = JSON.parse(tekst);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : null;
  } catch {
    return null;
  }
}

export function veiligeFoutmelding(fallback = 'Er ging iets mis. Probeer het later opnieuw.'): string {
  return fallback;
}

export function constanteTijdGelijk(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  let verschil = aa.length ^ bb.length;
  const lengte = Math.max(aa.length, bb.length);
  for (let i = 0; i < lengte; i += 1) {
    verschil |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return verschil === 0;
}

export function isCrossSitePost(request: Request): boolean {
  if (request.method.toUpperCase() !== 'POST') return false;
  const secFetchSite = (request.headers.get('sec-fetch-site') || '').toLowerCase();
  if (secFetchSite === 'cross-site') return true;
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return origin === 'null';
  try {
    const originUrl = new URL(origin);
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host') || requestUrl.host;
    return originUrl.host.toLowerCase() !== forwardedHost.split(',')[0].trim().toLowerCase();
  } catch {
    return true;
  }
}

export function verwijderServerPlanVelden<T extends Record<string, unknown>>(plan: T): Record<string, unknown> {
  const uit: Record<string, unknown> = { ...(plan || {}) };
  for (const key of [
    'shareToken',
    'shareTokenHash',
    'sharePaid',
    '_reiscodeOwnerEmails',
    '_reiscodeOwnerEmail',
    '_reiscodeCreatedAt',
    '_reiscodeMode',
    '_shareExpiresAt',
  ]) {
    delete uit[key];
  }
  return uit;
}

export function begrensPromptTekst(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}
