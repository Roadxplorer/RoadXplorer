/** Genereer een stabiele, unieke identificatie voor één reis. */
export function generateReisId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // valt terug op onderstaande
  }
  return `reis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
