const TOEGESTANE_FOTO_DOMEINEN = [
  'wikimedia.org',
  'wikipedia.org',
  'unsplash.com',
  'pexels.com',
  'pixabay.com',
  'openstreetmap.org',
  'tile.openstreetmap.org',
  'arcgisonline.com',
  'mapbox.com',
];

const MAX_DATA_URL_LENGTE = 2_500_000;

export function isVeiligeFotoUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const waarde = url.trim();
  if (!waarde) return false;
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(waarde)) {
    return waarde.length <= MAX_DATA_URL_LENGTE;
  }
  if (waarde.startsWith('/')) {
    return !waarde.startsWith('//') && !/["'<>\s\\]/.test(waarde);
  }
  try {
    const parsed = new URL(waarde);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return TOEGESTANE_FOTO_DOMEINEN.some((domein) => host === domein || host.endsWith(`.${domein}`));
  } catch {
    return false;
  }
}

export function normaliseerVeiligeFotoUrl(url: unknown): string {
  return isVeiligeFotoUrl(url) ? url.trim() : '';
}

/** Laat externe afbeeldingen via ons eigen domein en cache lopen. */
export function proxyBeeldUrl(url: unknown): string {
  const veilig = normaliseerVeiligeFotoUrl(url);
  if (!veilig) return '';
  if (veilig.startsWith('/') || veilig.startsWith('data:') || veilig.startsWith('blob:')) return veilig;
  return `/api/media/afbeelding?url=${encodeURIComponent(veilig)}`;
}
