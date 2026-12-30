// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

export interface OfflineBundelInput {
  bestemming: string;
  vertrek: string;
  startDatum: string;
  eindDatum: string;
  voertuigNaam: string;
  dagen: AnyRecord[];
  highlights: AnyRecord[];
  campingBoekingen: AnyRecord[];
  boekingenStatus: Record<string, boolean>;
  checklist: AnyRecord[];
  notities: string;
  dagboek: Record<string, { notitie: string; fotos: { naam: string; dataUrl: string }[] }>;
  routeGeometry: [number, number][] | null;
  dagSleutel: (idx: number) => string;
  coverFoto?: string | null;
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isHttpUrl(value: unknown): boolean {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

const OFFLINE_FOTO_DOMEINEN = ['wikimedia.org', 'wikipedia.org', 'unsplash.com', 'pexels.com', 'pixabay.com'];

function isToegestaneOfflineFotoUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const waarde = url.trim();
  if (!waarde) return false;
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(waarde)) return waarde.length <= 2_500_000;
  if (waarde.startsWith('/')) return !waarde.startsWith('//') && !/["'<>\s\\]/.test(waarde);
  if (!isHttpUrl(waarde)) return false;
  try {
    const parsed = new URL(waarde);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFLINE_FOTO_DOMEINEN.some((domein) => host === domein || host.endsWith(`.${domein}`));
  } catch {
    return false;
  }
}

async function naarDataUrl(url: string | null | undefined): Promise<string> {
  if (!url) return '';
  if (/^data:/i.test(url)) return isToegestaneOfflineFotoUrl(url) ? url : '';
  if (!isToegestaneOfflineFotoUrl(url)) return '';
  if (url.startsWith('/')) {
    try {
      const res = await fetch(url);
      if (!res.ok) return '';
      const blob = await res.blob();
      return await blobNaarDataUrl(blob);
    } catch {
      return '';
    }
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { signal: controller.signal, mode: 'cors', referrerPolicy: 'no-referrer' });
    clearTimeout(timer);
    if (!res.ok) return url;
    const blob = await res.blob();
    if (blob.size > 2_500_000) return url;
    return await blobNaarDataUrl(blob);
  } catch {
    return url;
  }
}

function blobNaarDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    } catch {
      resolve('');
    }
  });
}

function fotoVanHighlight(hl: AnyRecord): string | null {
  if (typeof hl?.foto === 'string' && isHttpUrl(hl.foto)) return hl.foto;
  if (typeof hl?.foto === 'string' && hl.foto.startsWith('data:')) return hl.foto;
  return null;
}

function coordsVan(obj: AnyRecord | null | undefined): { lat: number; lng: number } | null {
  if (!obj || typeof obj !== 'object') return null;
  const lat = Number(obj.lat ?? obj.latitude);
  const lng = Number(obj.lng ?? obj.lon ?? obj.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

interface KaartMarker {
  lat: number;
  lng: number;
  label: string;
  soort: 'start' | 'dag' | 'highlight' | 'einde';
}

function bouwKaartSvg(
  routeGeometry: [number, number][] | null,
  dagen: AnyRecord[],
  highlights: AnyRecord[]
): string {
  const markers: KaartMarker[] = [];
  const lijnPunten: [number, number][] = [];

  if (Array.isArray(routeGeometry) && routeGeometry.length > 1) {
    const stap = Math.max(1, Math.ceil(routeGeometry.length / 260));
    routeGeometry.forEach((pt, idx) => {
      if (idx === 0 || idx === routeGeometry.length - 1 || idx % stap === 0) {
        const lat = Number(pt?.[0]);
        const lng = Number(pt?.[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) lijnPunten.push([lat, lng]);
      }
    });
  }

  dagen.forEach((dag, idx) => {
    const camping = dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie;
    const campingCoords = coordsVan(camping);
    const eindCoords = coordsVan({ lat: dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat, lng: dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng });
    const c = campingCoords || eindCoords || coordsVan(dag);
    if (c) markers.push({ ...c, label: `D${idx + 1}`, soort: 'dag' });
    if (Array.isArray(dag?.extraHighlights)) {
      dag.extraHighlights.forEach((hl: AnyRecord) => {
        const hc = coordsVan(hl);
        if (hc) markers.push({ ...hc, label: String(hl?.naam || hl?.titel || 'Highlight'), soort: 'highlight' });
      });
    }
  });

  highlights.forEach((hl) => {
    const hc = coordsVan(hl);
    if (hc) markers.push({ ...hc, label: String(hl?.naam || hl?.titel || 'Highlight'), soort: 'highlight' });
  });

  if (lijnPunten.length === 0 && markers.length > 0) {
    markers.forEach((m) => lijnPunten.push([m.lat, m.lng]));
  }
  if (lijnPunten.length < 2) {
    return '<div class="map-empty">Geen routecoördinaten beschikbaar in deze bundel.</div>';
  }

  const alleLat = [...lijnPunten.map((p) => p[0]), ...markers.map((m) => m.lat)];
  const alleLng = [...lijnPunten.map((p) => p[1]), ...markers.map((m) => m.lng)];
  const minLat = Math.min(...alleLat);
  const maxLat = Math.max(...alleLat);
  const minLng = Math.min(...alleLng);
  const maxLng = Math.max(...alleLng);
  const midLat = (minLat + maxLat) / 2;
  const cos = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));
  const W = 1000;
  const H = 520;
  const pad = 55;
  const xSpan = Math.max(0.0001, (maxLng - minLng) * cos);
  const ySpan = Math.max(0.0001, maxLat - minLat);
  const schaal = Math.min((W - pad * 2) / xSpan, (H - pad * 2) / ySpan);
  const offsetX = (W - xSpan * schaal) / 2;
  const offsetY = (H - ySpan * schaal) / 2;
  const project = (lat: number, lng: number): [number, number] => [
    offsetX + (lng - minLng) * cos * schaal,
    H - (offsetY + (lat - minLat) * schaal),
  ];

  const pad2 = (n: number) => Number(n.toFixed(1));
  const routePad = lijnPunten
    .map(([lat, lng], idx) => {
      const [x, y] = project(lat, lng);
      return `${idx === 0 ? 'M' : 'L'}${pad2(x)} ${pad2(y)}`;
    })
    .join(' ');

  const uniekeHighlights = new Set<string>();
  const markersSvg = markers.map((m) => {
    const [x, y] = project(m.lat, m.lng);
    if (m.soort === 'highlight') {
      const key = `${m.lat.toFixed(2)},${m.lng.toFixed(2)}`;
      if (uniekeHighlights.has(key)) return '';
      uniekeHighlights.add(key);
      return `<g><circle cx="${pad2(x)}" cy="${pad2(y)}" r="5.5" fill="#D6A23A" stroke="#FFF8E7" stroke-width="2"/><circle cx="${pad2(x)}" cy="${pad2(y)}" r="9" fill="none" stroke="#D6A23A" stroke-opacity=".35" stroke-width="1.5"/></g>`;
    }
    if (m.soort === 'dag') {
      return `<g><circle cx="${pad2(x)}" cy="${pad2(y)}" r="14" fill="#0B2735" stroke="#F1CE7E" stroke-width="2.5"/><text x="${pad2(x)}" y="${pad2(y + 4)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="800" fill="#F3D58A">${esc(m.label)}</text></g>`;
    }
    return `<g><circle cx="${pad2(x)}" cy="${pad2(y)}" r="12" fill="#0B7A7B" stroke="#FFF" stroke-width="2.5"/><text x="${pad2(x)}" y="${pad2(y + 4)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="800" fill="#FFF">${esc(m.label)}</text></g>`;
  }).join('');

  const grid = Array.from({ length: 9 }, (_, i) => {
    const x = 60 + i * 110;
    const y = 50 + i * 52;
    return `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#0B2735" stroke-opacity=".045"/><line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#0B2735" stroke-opacity=".045"/>`;
  }).join('');

  return `<svg class="route-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Offline routekaart">
    <defs>
      <linearGradient id="mapBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#F7F4EC"/>
        <stop offset="1" stop-color="#E7EFEF"/>
      </linearGradient>
      <filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0B2735" flood-opacity=".25"/>
      </filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#mapBg)"/>
    ${grid}
    <path d="${routePad}" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>
    <path d="${routePad}" fill="none" stroke="#0B7A7B" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>
    <g filter="url(#pinShadow)">${markersSvg}</g>
    <g transform="translate(925 40)">
      <circle cx="0" cy="0" r="22" fill="#0B2735"/>
      <path d="M0 -13 L6 5 L0 2 L-6 5 Z" fill="#F3D58A"/>
      <text x="0" y="17" text-anchor="middle" font-family="Arial, sans-serif" font-size="7.5" font-weight="800" fill="#F3D58A">N</text>
    </g>
  </svg>`;
}

function pakKaartDagen(dagen: AnyRecord[]): string {
  const dagItems = dagen.map((dag, idx) => ({ dag, idx })).filter(({ dag }) => {
    const c = coordsVan(dag?.acsiCamping || dag?.camping) || coordsVan({ lat: dag?.eindpuntLat, lng: dag?.eindpuntLng });
    return Boolean(c);
  });
  if (dagItems.length === 0) return '';
  return dagItems.map(({ dag, idx }) => {
    const camping = dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie;
    const c = coordsVan(camping) || coordsVan({ lat: dag?.eindpuntLat, lng: dag?.eindpuntLng });
    const naam = camping?.naam || dag?.eindpunt || dag?.titel || `Dag ${idx + 1}`;
    return `<li><span class="dot"></span><strong>Dag ${idx + 1}</strong> · ${esc(naam)}${c ? ` <span class="muted">(${c.lat.toFixed(3)}, ${c.lng.toFixed(3)})</span>` : ''}</li>`;
  }).join('');
}

export async function bouwOfflineBundelHtml(input: OfflineBundelInput): Promise<string> {
  const {
    bestemming,
    vertrek,
    startDatum,
    eindDatum,
    voertuigNaam,
    dagen,
    highlights,
    campingBoekingen,
    boekingenStatus,
    checklist,
    notities,
    dagboek,
    routeGeometry,
    dagSleutel,
    coverFoto,
  } = input;

  const uniekeFotos = new Map<string, string>();
  const verzamelFoto = (url: string | null | undefined) => {
    if (!url || uniekeFotos.has(url)) return;
    uniekeFotos.set(url, url);
  };
  highlights.forEach((hl) => verzamelFoto(fotoVanHighlight(hl)));
  dagen.forEach((dag) => {
    if (Array.isArray(dag?.extraHighlights)) {
      dag.extraHighlights.forEach((hl: AnyRecord) => verzamelFoto(fotoVanHighlight(hl)));
    }
  });
  verzamelFoto(coverFoto);

  const fotoUrls = [...uniekeFotos.keys()].slice(0, 36);
  const embedResultaten = await Promise.all(fotoUrls.map(async (url) => [url, await naarDataUrl(url)] as const));
  const embedMap = new Map<string, string>();
  embedResultaten.forEach(([orig, data]) => embedMap.set(orig, data || orig));
  const embed = (url: string | null | undefined): string => {
    if (!url) return '';
    return embedMap.get(url) || url;
  };

  const logoDataUrl = await naarDataUrl('/logo.png');
  const heroFoto = embed(coverFoto || fotoUrls.find((url) => !/logo\.png/i.test(url)) || '');
  const highlightsMetFoto: AnyRecord[] = highlights.map((hl) => ({ ...hl, foto: embed(fotoVanHighlight(hl)) }));
  const dagenMetFoto: AnyRecord[] = dagen.map((dag) => ({
    ...dag,
    extraHighlights: Array.isArray(dag?.extraHighlights)
      ? dag.extraHighlights.map((hl: AnyRecord) => ({ ...hl, foto: embed(fotoVanHighlight(hl)) }))
      : [],
  }));

  const totaalKm = dagen.reduce((som, dag) => som + (Number(dag?.rijAfstandKm) || 0), 0);
  const overnachtingen = campingBoekingen.length;

  const dagHtml = dagenMetFoto.map((dag, idx) => {
    const sleutel = dagSleutel(idx);
    const dagboekItem = dagboek[sleutel];
    const camping = dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie;
    const campingNaam = typeof camping === 'string' ? camping : camping?.naam;
    const campingSleutel = campingNaam ? `${idx}-${campingNaam}` : '';
    const gereserveerd = campingSleutel ? Boolean(boekingenStatus[campingSleutel]) : false;
    const dagboekFotos = dagboekItem?.fotos?.length
      ? `<div class="photo-strip">${dagboekItem.fotos.map((f) => `<img src="${esc(f.dataUrl)}" alt="${esc(f.naam)}">`).join('')}</div>`
      : '';
    const extraHtml = (dag.extraHighlights || []).map((hl: AnyRecord) => `
      <div class="mini-highlight">
        ${hl.foto ? `<img src="${esc(hl.foto)}" alt="${esc(hl.naam || hl.titel || 'Highlight')}" loading="lazy">` : '<div class="photo-fallback">RX</div>'}
        <div>
          <div class="chips"><span class="chip">${esc(hl.categorie || 'Highlight')}</span>${hl.bezoektijd ? `<span class="chip chip-soft">${esc(hl.bezoektijd)}</span>` : ''}</div>
          <h4>${esc(hl.naam || hl.titel || 'Highlight')}</h4>
          ${hl.beschrijving ? `<p>${esc(hl.beschrijving)}</p>` : ''}
          ${hl.plaats ? `<p class="muted small">${esc(hl.plaats)}</p>` : ''}
        </div>
      </div>`).join('');

    const campingHtml = campingNaam ? `
      <div class="stay-card">
        <div class="stay-head">
          <div>
            <span class="eyebrow">Overnachting</span>
            <h4>${esc(campingNaam)}</h4>
          </div>
          <span class="status ${gereserveerd ? 'status-ok' : 'status-wait'}">${gereserveerd ? 'Gereserveerd' : 'Nog reserveren'}</span>
        </div>
        <div class="stay-grid">
          ${camping?.plaats || camping?.regio || dag?.eindpunt ? `<p><span>Plaats</span>${esc(camping?.plaats || camping?.regio || dag?.eindpunt)}</p>` : ''}
          ${camping?.adres || camping?.straat ? `<p><span>Adres</span>${esc(camping?.adres || `${camping?.straat || ''} ${camping?.huisnummer || ''}`.trim())}</p>` : ''}
          ${camping?.prijs ? `<p><span>Prijs</span>€ ${esc(camping.prijs)}</p>` : ''}
          ${camping?.telefoon ? `<p><span>Telefoon</span>${esc(camping.telefoon)}</p>` : ''}
          ${camping?.website ? `<p><span>Website</span>${esc(camping.website)}</p>` : ''}
        </div>
      </div>` : '';

    return `<article class="day-card">
      <div class="day-head">
        <div class="day-number"><span>Dag</span><strong>${idx + 1}</strong></div>
        <div class="day-title">
          <div class="eyebrow">${esc(dag?.datum || '')}${dag?.etappeType ? ` · ${esc(dag.etappeType)}` : ''}</div>
          <h3>${esc(dag?.titel || `Dag ${idx + 1}`)}</h3>
          <div class="route-line">
            <span>${esc(dag?.startpunt || '')}</span>
            <span class="arrow">→</span>
            <span>${esc(dag?.eindpunt || '')}</span>
          </div>
        </div>
        <div class="day-stats">
          <strong>${Number(dag?.rijAfstandKm) || 0}</strong><span>km</span>
          <strong>${Number(dag?.rijUren) || 0}</strong><span>uur</span>
        </div>
      </div>
      <div class="day-body">
        <div class="day-main">
          ${dag?.beschrijving ? `<p class="lead">${esc(dag.beschrijving)}</p>` : ''}
          ${dag?.ochtendActiviteit ? `<div class="activity"><span class="activity-label">Ochtend</span><p>${esc(dag.ochtendActiviteit)}</p></div>` : ''}
          ${dag?.middagActiviteit ? `<div class="activity"><span class="activity-label">Middag &amp; avond</span><p>${esc(dag.middagActiviteit)}</p></div>` : ''}
          ${extraHtml ? `<div class="mini-highlights">${extraHtml}</div>` : ''}
          ${dagboekItem?.notitie ? `<div class="diary"><span class="eyebrow">Reisdagboek</span><p>${esc(dagboekItem.notitie)}</p>${dagboekFotos}</div>` : ''}
        </div>
        <aside class="day-aside">
          ${campingHtml}
          ${dag?.wandeling ? `<div class="walk-card"><span class="eyebrow">Wandeling</span><pre>${esc(typeof dag.wandeling === 'string' ? dag.wandeling : JSON.stringify(dag.wandeling, null, 2))}</pre></div>` : ''}
        </aside>
      </div>
    </article>`;
  }).join('\n');

  const highlightsHtml = highlightsMetFoto.map((hl) => `
    <article class="highlight-card">
      <div class="highlight-photo">
        ${hl.foto ? `<img src="${esc(hl.foto)}" alt="${esc(hl.naam || hl.titel || 'Highlight')}" loading="lazy">` : `<div class="photo-fallback photo-fallback-lg">RX</div>`}
      </div>
      <div class="highlight-content">
        <span class="chip">${esc(hl.categorie || 'Highlight')}</span>
        <h3>${esc(hl.naam || hl.titel || 'Highlight')}</h3>
        ${hl.beschrijving ? `<p>${esc(hl.beschrijving)}</p>` : ''}
        <div class="highlight-meta">
          ${hl.plaats ? `<span>${esc(hl.plaats)}</span>` : ''}
          ${hl.bezoektijd ? `<span>${esc(hl.bezoektijd)}</span>` : ''}
        </div>
      </div>
    </article>`).join('\n');

  const checklistHtml = checklist.length > 0
    ? `<ul class="checklist">${checklist.map((item: AnyRecord) => `<li class="${item?.completed ? 'done' : ''}"><span class="check">${item?.completed ? '✓' : ''}</span>${esc(item?.tekst || item?.text || item?.titel || item?.naam || item?.label || '')}</li>`).join('')}</ul>`
    : '<p class="muted">Geen checklist-items opgeslagen.</p>';

  const boekingenHtml = campingBoekingen.length > 0
    ? `<div class="booking-list">${campingBoekingen.map((c: AnyRecord) => `<div class="booking-row"><div><strong>${esc(c.naam)}</strong><span class="muted">${esc(c.dagLabel || '')}${c.prijs ? ` · € ${esc(c.prijs)}` : ''}</span></div><span class="status ${boekingenStatus[c.sleutel] ? 'status-ok' : 'status-wait'}">${boekingenStatus[c.sleutel] ? 'Gereserveerd' : 'Nog reserveren'}</span></div>`).join('')}</div>`
    : '<p class="muted">Geen overnachtingen geregistreerd.</p>';

  const kaartSvg = bouwKaartSvg(routeGeometry, dagenMetFoto, highlightsMetFoto);
  const kaartLijst = pakKaartDagen(dagenMetFoto);
  const gegenereerd = new Date().toLocaleString('nl-NL', { dateStyle: 'long', timeStyle: 'short' });

  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline reisbundel · ${esc(bestemming)}</title>
<meta name="theme-color" content="#0B2735">
<style>
  :root{--navy:#0B2735;--navy-2:#0B4455;--teal:#0B7A7B;--teal-2:#17A2A3;--gold:#D6A23A;--gold-2:#F1CE7E;--cream:#F7F4EC;--paper:#FBF9F4;--white:#fff;--ink:#0B2735;--muted:#627785;--line:rgba(11,39,53,.10);--ok:#0E7C66;--wait:#A46A16;}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:var(--cream);color:var(--ink)}
  body{font-family:"Segoe UI",system-ui,-apple-system,BlinkMacSystemFont,Arial,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
  .page{max-width:1080px;margin:0 auto;padding:24px 18px 64px}
  .cover{position:relative;overflow:hidden;border-radius:28px;background:linear-gradient(135deg,#0B2735 0%,#0B4455 62%,#0B7A7B 100%);color:#fff;box-shadow:0 24px 70px -30px rgba(11,39,53,.65);isolation:isolate}
  .cover::before{content:"";position:absolute;inset:0;background-image:radial-gradient(circle at 15% 15%,rgba(241,206,126,.22),transparent 42%),radial-gradient(circle at 85% 20%,rgba(23,162,163,.35),transparent 45%);z-index:-1}
  .cover-photo{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.34;z-index:-1}
  .cover-photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,39,53,.15),rgba(11,39,53,.85))}
  .cover-inner{padding:42px 42px 36px;display:flex;flex-direction:column;gap:28px;min-height:460px;justify-content:space-between}
  .brand{display:flex;align-items:center;justify-content:space-between;gap:16px}
  .brand img{height:42px;width:auto;display:block;filter:brightness(0) invert(1);opacity:.95}
  .brand-mark{font-weight:900;letter-spacing:.24em;font-size:11px;color:var(--gold-2);text-transform:uppercase}
  .badge{display:inline-flex;align-items:center;gap:8px;width:fit-content;border:1px solid rgba(241,206,126,.45);background:rgba(241,206,126,.12);color:var(--gold-2);border-radius:999px;padding:6px 14px;font-size:10px;font-weight:900;letter-spacing:.16em;text-transform:uppercase}
  .cover h1{font-family:Georgia,"Times New Roman",serif;font-size:clamp(34px,6vw,62px);line-height:1.03;letter-spacing:-.02em;margin:16px 0 10px;font-weight:700}
  .cover-route{font-size:15px;color:rgba(255,255,255,.82);font-weight:600}
  .meta-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
  .meta-chip{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);border-radius:999px;padding:8px 14px;font-size:12px;font-weight:700;color:#F7FAFA;backdrop-filter:blur(6px)}
  .cover-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding-top:18px;border-top:1px solid rgba(255,255,255,.14);font-size:11px;color:rgba(255,255,255,.74)}
  .print-btn{cursor:pointer;border:0;border-radius:999px;background:var(--gold);color:var(--navy);font-weight:900;font-size:11px;padding:10px 16px;letter-spacing:.02em;box-shadow:0 10px 25px -12px rgba(0,0,0,.5)}
  .section{margin-top:26px;background:var(--paper);border:1px solid var(--line);border-radius:24px;padding:26px;box-shadow:0 16px 44px -34px rgba(11,39,53,.45)}
  .section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:18px;flex-wrap:wrap}
  .eyebrow{font-size:10px;font-weight:900;letter-spacing:.18em;text-transform:uppercase;color:var(--teal)}
  .section h2{font-family:Georgia,"Times New Roman",serif;font-size:26px;margin:4px 0 0;letter-spacing:-.01em}
  .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:18px}
  .stat{background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px}
  .stat strong{display:block;font-size:24px;font-family:Georgia,"Times New Roman",serif}
  .stat span{font-size:10px;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);font-weight:800}
  .route-map{width:100%;height:auto;display:block;border-radius:18px;border:1px solid var(--line);background:#EEF3F3}
  .map-empty{background:#EEF3F3;border-radius:18px;padding:30px;text-align:center;color:var(--muted);font-size:13px;font-weight:600}
  .map-legend{display:flex;flex-wrap:wrap;gap:16px;margin-top:14px;font-size:11px;color:var(--muted);font-weight:700}
  .legend-dot{display:inline-block;width:10px;height:10px;border-radius:999px;margin-right:6px;vertical-align:middle}
  .day-card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:22px;margin-top:16px;box-shadow:0 12px 32px -30px rgba(11,39,53,.5)}
  .day-head{display:flex;gap:16px;align-items:flex-start;border-bottom:1px solid var(--line);padding-bottom:16px}
  .day-number{flex:0 0 58px;width:58px;height:58px;border-radius:18px;background:linear-gradient(145deg,var(--navy),var(--navy-2));color:var(--gold-2);display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid rgba(241,206,126,.35);box-shadow:0 10px 22px -14px rgba(11,39,53,.55)}
  .day-number span{font-size:8px;text-transform:uppercase;letter-spacing:.14em;font-weight:800;opacity:.75}
  .day-number strong{font-size:22px;line-height:1;font-family:Georgia,"Times New Roman",serif}
  .day-title{flex:1;min-width:0}
  .day-title h3{font-family:Georgia,"Times New Roman",serif;font-size:22px;margin:2px 0 6px;line-height:1.2}
  .route-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;color:var(--muted);font-size:12px;font-weight:700}
  .arrow{color:var(--gold)}
  .day-stats{text-align:right;display:grid;grid-template-columns:auto auto;gap:2px 6px;align-items:baseline}
  .day-stats strong{font-size:18px;font-family:Georgia,"Times New Roman",serif;display:block}
  .day-stats span{font-size:10px;color:var(--muted);font-weight:800;text-transform:uppercase}
  .day-body{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(240px,.85fr);gap:20px;padding-top:18px}
  .lead{font-size:14px;margin:0 0 12px}
  .activity{margin:10px 0;padding:12px 14px;background:#F5F8F7;border-radius:14px;border-left:3px solid var(--teal)}
  .activity-label{font-size:9px;text-transform:uppercase;letter-spacing:.14em;color:var(--teal);font-weight:900}
  .activity p{margin:3px 0 0;font-size:13px}
  .mini-highlights{display:grid;gap:10px;margin-top:14px}
  .mini-highlight{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px;padding:10px;border:1px solid var(--line);border-radius:16px;background:#fff}
  .mini-highlight img{width:88px;height:74px;object-fit:cover;border-radius:12px;display:block}
  .mini-highlight h4{margin:4px 0;font-size:14px}
  .mini-highlight p{margin:2px 0;font-size:12px;color:#344B58}
  .chip{display:inline-flex;align-items:center;border-radius:999px;background:rgba(11,122,123,.12);color:var(--teal);padding:3px 9px;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.08em}
  .chip-soft{background:rgba(11,39,53,.06);color:var(--muted)}
  .chips{display:flex;flex-wrap:wrap;gap:5px}
  .stay-card,.walk-card{background:linear-gradient(160deg,#F8F5EC,#F1F5F2);border:1px solid var(--line);border-radius:18px;padding:16px}
  .stay-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:12px}
  .stay-head h4{margin:3px 0 0;font-size:16px;font-family:Georgia,"Times New Roman",serif}
  .status{font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.1em;border-radius:999px;padding:5px 9px;white-space:nowrap}
  .status-ok{background:rgba(14,124,102,.14);color:var(--ok)}
  .status-wait{background:rgba(164,106,22,.14);color:var(--wait)}
  .stay-grid{display:grid;gap:6px}
  .stay-grid p{margin:0;font-size:12px;font-weight:700;word-break:break-word}
  .stay-grid span{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:var(--muted)}
  .diary{margin-top:14px;padding:14px;border-radius:16px;background:#FFF8E7;border:1px solid rgba(214,162,58,.28)}
  .diary p{margin:5px 0 0;font-size:13px;white-space:pre-wrap}
  .photo-strip{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .photo-strip img{width:120px;height:90px;object-fit:cover;border-radius:12px}
  .highlights-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .highlight-card{background:#fff;border:1px solid var(--line);border-radius:20px;overflow:hidden;box-shadow:0 12px 30px -28px rgba(11,39,53,.5);break-inside:avoid}
  .highlight-photo{height:170px;background:#E7EFEF}
  .highlight-photo img{width:100%;height:100%;object-fit:cover;display:block}
  .highlight-content{padding:16px}
  .highlight-content h3{font-family:Georgia,"Times New Roman",serif;font-size:18px;margin:7px 0 6px}
  .highlight-content p{margin:0;font-size:12.5px;color:#344B58}
  .highlight-meta{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;color:var(--muted);font-size:11px;font-weight:700}
  .photo-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#0B2735,#0B7A7B);color:var(--gold-2);font-family:Georgia,serif;font-weight:700;letter-spacing:.08em;font-size:18px}
  .photo-fallback-lg{font-size:28px}
  .two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .info-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px}
  .info-card h3{margin:4px 0 10px;font-family:Georgia,"Times New Roman",serif;font-size:18px}
  .checklist{list-style:none;margin:0;padding:0;display:grid;gap:8px}
  .checklist li{display:flex;gap:10px;align-items:flex-start;font-size:12.5px;font-weight:600;padding:9px 11px;border-radius:12px;background:#F5F8F7}
  .checklist li.done{color:var(--muted);text-decoration:line-through}
  .check{flex:0 0 16px;width:16px;height:16px;border-radius:5px;border:1.5px solid rgba(11,39,53,.25);display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff;background:var(--ok)}
  .checklist li:not(.done) .check{background:#fff}
  .booking-list{display:grid;gap:8px}
  .booking-row{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 12px;background:#F5F8F7;border-radius:12px}
  .booking-row strong{display:block;font-size:12.5px}
  .booking-row .muted{display:block;font-size:10.5px}
  .muted{color:var(--muted)}
  .small{font-size:10.5px}
  .notes{white-space:pre-wrap;font-size:13px;margin:0}
  .offline-note{margin-top:22px;text-align:center;font-size:11px;color:var(--muted)}
  .footer{margin-top:26px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-top:16px;border-top:1px solid var(--line);font-size:10.5px;color:var(--muted);font-weight:700}
  pre{white-space:pre-wrap;font-family:inherit;font-size:11.5px;margin:5px 0 0}
  @media (max-width:820px){.day-body,.highlights-grid,.two-col{grid-template-columns:1fr}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.cover-inner{padding:28px 22px}.section{padding:18px}}
  @media print{body{background:#fff}.page{padding:0}.cover{box-shadow:none;border-radius:0}.section,.day-card,.highlight-card{box-shadow:none;break-inside:avoid}.print-btn{display:none}}
</style>
</head>
<body>
<div class="page">
  <header class="cover">
    ${heroFoto ? `<div class="cover-photo" style="background-image:url('${esc(heroFoto)}')"></div>` : ''}
    <div class="cover-inner">
      <div>
        <div class="brand">
          ${logoDataUrl ? `<img src="${esc(logoDataUrl)}" alt="RoadXplorer">` : '<span class="brand-mark">RoadXplorer</span>'}
          <span class="brand-mark">Offline reisdossier</span>
        </div>
        <div class="badge">Premium offline bundel</div>
        <h1>${esc(bestemming)}</h1>
        <div class="cover-route">${esc(vertrek)} <span style="color:#F1CE7E">→</span> ${esc(bestemming)} · ${esc(startDatum)} – ${esc(eindDatum)}</div>
        <div class="meta-chips">
          <span class="meta-chip">${dagen.length} dagen</span>
          <span class="meta-chip">${Math.round(totaalKm)} km</span>
          <span class="meta-chip">${overnachtingen} overnachtingen</span>
          <span class="meta-chip">${highlights.length} highlights</span>
          ${voertuigNaam ? `<span class="meta-chip">${esc(voertuigNaam)}</span>` : ''}
        </div>
      </div>
      <div class="cover-foot">
        <span>Samengesteld op ${esc(gegenereerd)} · werkt volledig zonder internet</span>
        <button class="print-btn" type="button" onclick="window.print()">Print of bewaar als PDF</button>
      </div>
    </div>
  </header>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">Routeoverzicht</div>
        <h2>Jullie reis in één oogopslag</h2>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><strong>${dagen.length}</strong><span>Reisdagen</span></div>
      <div class="stat"><strong>${Math.round(totaalKm)}</strong><span>Kilometers</span></div>
      <div class="stat"><strong>${overnachtingen}</strong><span>Overnachtingen</span></div>
      <div class="stat"><strong>${highlights.length}</strong><span>Highlights</span></div>
    </div>
    <div style="margin-top:18px">${kaartSvg}</div>
    <div class="map-legend">
      <span><i class="legend-dot" style="background:#0B7A7B"></i>Route</span>
      <span><i class="legend-dot" style="background:#0B2735"></i>Dagbestemming / overnachting</span>
      <span><i class="legend-dot" style="background:#D6A23A"></i>Highlight</span>
    </div>
    ${kaartLijst ? `<ul class="route-list">${kaartLijst}</ul>` : ''}
  </section>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">Bestemmingsgids</div>
        <h2>Absolute highlights</h2>
      </div>
      <span class="chip">${highlights.length} plekken</span>
    </div>
    <div class="highlights-grid">${highlightsHtml || '<p class="muted">Geen highlights opgeslagen.</p>'}</div>
  </section>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">Dag tot dag</div>
        <h2>Volledige reisplanning</h2>
      </div>
      <span class="chip">${dagen.length} dagen</span>
    </div>
    ${dagHtml || '<p class="muted">Geen dagplanning opgeslagen.</p>'}
  </section>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">Praktisch</div>
        <h2>Boekingen, checklist &amp; notities</h2>
      </div>
    </div>
    <div class="two-col">
      <div class="info-card">
        <h3>Overnachtingen &amp; boekingen</h3>
        ${boekingenHtml}
      </div>
      <div class="info-card">
        <h3>Checklist</h3>
        ${checklistHtml}
      </div>
    </div>
    <div class="info-card" style="margin-top:16px">
      <h3>Reisnotities</h3>
      <p class="notes">${esc(notities || 'Geen notities opgeslagen.')}</p>
    </div>
  </section>

  <p class="offline-note">Bewaar dit bestand op je telefoon, tablet of laptop. Open het zonder internetverbinding in je browser. Foto's zijn ingesloten waar mogelijk; externe links en kaarttegels zijn niet nodig voor deze bundel.</p>
  <div class="footer">
    <span>RoadXplorer · Offline reisdossier</span>
    <span>Momentopname · prijzen, openingstijden en routes kunnen wijzigen</span>
  </div>
</div>
</body>
</html>`;
}
