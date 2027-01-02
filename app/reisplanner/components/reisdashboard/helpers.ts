export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export function formatDatum(iso?: string, metJaar = false): string {
  if (!iso) return '';
  const maanden = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dag = d.getDate();
  const maand = maanden[d.getMonth()];
  return metJaar ? `${dag} ${maand} ${d.getFullYear()}` : `${dag} ${maand}`;
}

export function afstandKmTussen(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function voegDagHighlightsSamen(highlights: any[], dagen: any[]): any[] {
  const uit: any[] = [];
  const gezien = new Set<string>();
  const voegToe = (hl: any) => {
    if (!hl || typeof hl !== 'object') return;
    const key = String(hl.naam || hl.titel || '').trim().toLowerCase();
    if (!key || gezien.has(key)) return;
    gezien.add(key);
    uit.push(hl);
  };
  (Array.isArray(highlights) ? highlights : []).forEach(voegToe);
  (Array.isArray(dagen) ? dagen : []).forEach((dag: any) => {
    (Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : []).forEach(voegToe);
  });
  return uit;
}

export function downloadBlob(bestandsnaam: string, inhoud: string, mime: string): void {
  const blob = new Blob([inhoud], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = bestandsnaam;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function coordsVan(obj: any): { lat: number; lng: number } | null {
  if (!obj) return null;
  const lat = Number(obj.lat ?? obj.latitude ?? (Array.isArray(obj.coords) ? obj.coords[1] : NaN));
  const lng = Number(obj.lng ?? obj.lon ?? obj.longitude ?? (Array.isArray(obj.coords) ? obj.coords[0] : NaN));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function xmlEscape(v: any): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
