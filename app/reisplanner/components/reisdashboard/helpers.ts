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

function oklabNaarRgbString(L: number, a: number, b: number, alpha: number): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const rLin = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  const gamma = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * (c ** (1 / 2.4)) - 0.055;
  };
  const r = Math.round(gamma(rLin) * 255);
  const g = Math.round(gamma(gLin) * 255);
  const bl = Math.round(gamma(bLin) * 255);
  if (Number.isFinite(alpha) && alpha < 0.999) {
    return `rgba(${r}, ${g}, ${bl}, ${Math.max(0, Math.min(1, alpha)).toFixed(3).replace(/\.?0+$/, '')})`;
  }
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * html2canvas begrijpt geen Tailwind v4 `oklab()`/`oklch()` kleuren.
 * Zet die kleurfuncties om naar sRGB en haalt de moderne `in oklab`-
 * interpolatie uit gradients, zodat de PDF-export niet meer crasht.
 */
export function normaliseerPdfKleuren(waarde: string): string {
  if (!waarde || !/(oklab|oklch)\(|\bin\s+(?:oklab|oklch)\b/i.test(waarde)) return waarde;
  let uit = waarde.replace(/ok(?:lab|ch)\(([^()]*)\)/gi, (match, inhoud: string) => {
    try {
      const isLch = /^oklch/i.test(match);
      const [hoofdDeel, alphaDeel] = inhoud.split('/').map((d) => d.trim());
      const delen = hoofdDeel.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
      if (delen.length < 3) return match;
      const naarGetal = (v: string, percentageFactor = 1) => {
        const n = parseFloat(v);
        if (!Number.isFinite(n)) throw new Error('ongeldig getal');
        return v.trim().endsWith('%') ? (n / 100) * percentageFactor : n;
      };
      const L = naarGetal(delen[0]);
      let a: number;
      let b: number;
      if (isLch) {
        const C = naarGetal(delen[1], 0.4);
        let H = parseFloat(delen[2]);
        if (!Number.isFinite(H)) throw new Error('ongeldige hoek');
        if (delen[2].includes('rad')) H = (H * 180) / Math.PI;
        else if (delen[2].includes('turn')) H *= 360;
        else if (delen[2].includes('grad')) H *= 0.9;
        const rad = (H * Math.PI) / 180;
        a = C * Math.cos(rad);
        b = C * Math.sin(rad);
      } else {
        a = naarGetal(delen[1], 0.4);
        b = naarGetal(delen[2], 0.4);
      }
      const alpha = alphaDeel ? naarGetal(alphaDeel) : 1;
      return oklabNaarRgbString(L, a, b, alpha);
    } catch {
      return match;
    }
  });
  uit = uit.replace(/\bin\s+(?:oklab|oklch)\b\s*,?/gi, '');
  return uit;
}

export function xmlEscape(v: any): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
