'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, ExternalLink, MapPin, Star, Check, Tent, Flag } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type LatLng = [number, number];

interface InteractieveKaartProps {
  vertrek: string;
  bestemming: string;
  /** Dezelfde dagLijst die DagDetailModal gebruikt (incl. acsiCamping per dag) */
  dagLijst: any[];
  /** Alle highlights in de regio */
  bezienswaardigheden: any[];
  /**
   * Wordt aangeroepen als de gebruiker een highlight op de kaart aan een dag toevoegt.
   * Laat de parent (bv. de plek waar DagDetailModal z'n data vandaan haalt) de dagplanning bijwerken.
   */
  onAddHighlight?: (dagIndex: number, highlight: any) => void;
}

type StopKind = 'start' | 'camping' | 'dag' | 'dest';

interface Stop {
  key: string;
  kind: StopKind;
  dayIdx?: number;
  label: string;
  query: string;
  coords: LatLng | null;
  raw?: any;
}

interface HighlightItem {
  key: string;
  naam: string;
  beschrijving?: string;
  query: string;
  coords: LatLng | null;
  raw: any;
}

/* ------------------------------------------------------------------ */
/*  Helpers (pas deze aan als jullie dag-datastructuur andere velden   */
/*  gebruikt)                                                          */
/* ------------------------------------------------------------------ */

const num = (v: any): number | null => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && isFinite(n) ? n : null;
};

const pickCoords = (o: any): LatLng | null => {
  if (!o) return null;
  const lat = num(o.lat ?? o.latitude ?? o.coords?.lat ?? o.coordinaten?.lat);
  const lng = num(o.lng ?? o.lon ?? o.longitude ?? o.coords?.lng ?? o.coordinaten?.lng);
  if (lat !== null && lng !== null) return [lat, lng];
  if (Array.isArray(o.coords) && o.coords.length === 2) {
    const a = num(o.coords[0]);
    const b = num(o.coords[1]);
    if (a !== null && b !== null) return [a, b];
  }
  return null;
};

const dagLabel = (dag: any, idx: number): string => {
  if (typeof dag?.dagNr === 'number') return `Dag ${dag.dagNr}`;
  if (dag?.dagNr) return String(dag.dagNr);
  return `Dag ${idx + 1}`;
};

/** Welk veld bevat de plaats waar de dag eindigt? */
const dagEindpuntQuery = (dag: any): string =>
  dag?.eindpunt || dag?.naar || dag?.bestemming || dag?.locatie || dag?.plaats || '';

/** Staat deze highlight al in de planning van een dag? */
const dagBevatHighlight = (dag: any, naam: string): boolean => {
  const keys = ['highlights', 'stops', 'activiteiten', 'bezienswaardigheden'];
  const n = naam.toLowerCase();
  return keys.some((k) => {
    const arr = dag?.[k];
    if (!Array.isArray(arr)) return false;
    return arr.some((it: any) => {
      const name = typeof it === 'string' ? it : it?.naam || it?.titel || it?.name;
      return typeof name === 'string' && name.toLowerCase() === n;
    });
  });
};

const esc = (s: any): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)
  );

/* Geocoding via Nominatim (max 1 request/sec), met cache */
const geoCache = new Map<string, LatLng | null>();
let lastGeoCall = 0;

async function geocode(q: string): Promise<LatLng | null> {
  if (!q.trim()) return null;
  if (geoCache.has(q)) return geoCache.get(q) ?? null;
  const wait = Math.max(0, 1100 - (Date.now() - lastGeoCall));
  if (wait) await new Promise((r) => setTimeout(r, wait));
  lastGeoCall = Date.now();
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=nl&q=${encodeURIComponent(q)}`
    );
    const data = await res.json();
    const result: LatLng | null = data?.[0] ? [parseFloat(data[0].lat), parseFloat(data[0].lon)] : null;
    geoCache.set(q, result);
    return result;
  } catch {
    return null;
  }
}

const UTRECHT: LatLng = [52.0907, 5.1214];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function InteractieveKaart({
  vertrek,
  bestemming,
  dagLijst,
  bezienswaardigheden,
  onAddHighlight,
}: InteractieveKaartProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const markerRefs = useRef<Record<string, any>>({});
  const lastFitKeyRef = useRef<string>('');
  const addRef = useRef<(h: HighlightItem, dayIdx: number) => void>(() => {});

  const [kaartStijl, setKaartStijl] = useState<'kaart' | 'satellite' | '3d'>('kaart');
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [coordsMap, setCoordsMap] = useState<Record<string, LatLng | null>>({});
  const [routeLine, setRouteLine] = useState<LatLng[] | null>(null);
  const [added, setAdded] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);

  const destFallback: LatLng = bestemming.toLowerCase().includes('noorwegen')
    ? [60.472, 8.4689]
    : [45.4642, 9.19];

  /* ---------- Leaflet dynamisch laden (SSR-veilig) ---------- */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).L) {
      setLeafletLoaded(true);
      return;
    }
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const existing = document.getElementById('leaflet-js') as HTMLScriptElement | null;
    if (!existing) {
      const script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => setLeafletLoaded(true);
      document.body.appendChild(script);
    } else {
      existing.addEventListener('load', () => setLeafletLoaded(true));
      if ((window as any).L) setLeafletLoaded(true);
    }
  }, []);

  /* ---------- Route-stops uit dagLijst (zelfde bron als DagDetailModal) ---------- */
  const stops: Stop[] = useMemo(() => {
    const list: Stop[] = [
      { key: 'start', kind: 'start', label: vertrek || 'Start', query: vertrek, coords: null },
    ];
    dagLijst.forEach((dag, idx) => {
      const camping = dag?.acsiCamping;
      if (camping?.naam) {
        list.push({
          key: `camping-${idx}`,
          kind: 'camping',
          dayIdx: idx,
          label: camping.naam,
          query: `${camping.naam} ${camping.plaats || camping.regio || bestemming}`,
          coords: pickCoords(camping),
          raw: camping,
        });
      } else {
        const q = dagEindpuntQuery(dag);
        const c = pickCoords(dag);
        if (q || c) {
          list.push({
            key: `dag-${idx}`,
            kind: 'dag',
            dayIdx: idx,
            label: q || dagLabel(dag, idx),
            query: q,
            coords: c,
            raw: dag,
          });
        }
      }
    });
    list.push({ key: 'dest', kind: 'dest', label: bestemming || 'Bestemming', query: bestemming, coords: null });
    return list;
  }, [dagLijst, vertrek, bestemming]);

  const highlights: HighlightItem[] = useMemo(
    () =>
      (bezienswaardigheden || [])
        .map((h: any) => {
          const naam = h?.naam || h?.titel || h?.name;
          if (!naam) return null;
          return {
            key: String(h.id ?? naam),
            naam,
            beschrijving: h.beschrijving || h.omschrijving || h.description,
            query: `${naam} ${h.plaats || h.regio || bestemming}`,
            coords: pickCoords(h),
            raw: h,
          } as HighlightItem;
        })
        .filter(Boolean) as HighlightItem[],
    [bezienswaardigheden, bestemming]
  );

  /* ---------- Ontbrekende coördinaten ophalen ---------- */
  useEffect(() => {
    let cancelled = false;
    const queries = Array.from(
      new Set(
        [...stops, ...highlights]
          .filter((x) => !x.coords && x.query && !(x.query in coordsMap))
          .map((x) => x.query)
      )
    );
    if (!queries.length) return;
    setGeoBusy(true);
    (async () => {
      for (const q of queries) {
        const c = await geocode(q);
        if (cancelled) return;
        setCoordsMap((prev) => ({ ...prev, [q]: c }));
      }
      if (!cancelled) setGeoBusy(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, highlights]);

  const stopsResolved = useMemo(
    () =>
      stops.map((s) => {
        let pos: LatLng | null = s.coords ?? coordsMap[s.query] ?? null;
        const attempted = s.query in coordsMap || !s.query;
        if (!pos && attempted) {
          if (s.kind === 'start') pos = UTRECHT;
          if (s.kind === 'dest') pos = destFallback;
        }
        return { ...s, pos };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stops, coordsMap, bestemming]
  );

  const highlightsResolved = useMemo(
    () => highlights.map((h) => ({ ...h, pos: h.coords ?? coordsMap[h.query] ?? null })),
    [highlights, coordsMap]
  );

  /* ---------- Welke highlights zitten al in de planning? ---------- */
  const planned: Record<string, number> = useMemo(() => {
    const result: Record<string, number> = {};
    highlights.forEach((h) => {
      const idx = dagLijst.findIndex((d) => dagBevatHighlight(d, h.naam));
      if (idx >= 0) result[h.key] = idx;
    });
    return { ...result, ...added };
  }, [highlights, dagLijst, added]);

  const dayLabels = useMemo(() => dagLijst.map((d, i) => dagLabel(d, i)), [dagLijst]);

  addRef.current = (h, dayIdx) => {
    setAdded((prev) => ({ ...prev, [h.key]: dayIdx }));
    onAddHighlight?.(dayIdx, h.raw);
    setToast(`${h.naam} toegevoegd aan ${dayLabels[dayIdx] ?? `dag ${dayIdx + 1}`}`);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  /* ---------- Route over de weg (OSRM), fallback = rechte lijn ---------- */
  const routePoints: LatLng[] = useMemo(
    () => stopsResolved.map((s) => s.pos).filter(Boolean) as LatLng[],
    [stopsResolved]
  );
  const routeKey = JSON.stringify(routePoints);

  useEffect(() => {
    if (routePoints.length < 2) {
      setRouteLine(null);
      return;
    }
    const ctrl = new AbortController();
    const coordStr = routePoints.map((p) => `${p[1]},${p[0]}`).join(';');
    fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=simplified&geometries=geojson`,
      { signal: ctrl.signal }
    )
      .then((r) => r.json())
      .then((d) => {
        const g = d?.routes?.[0]?.geometry?.coordinates;
        setRouteLine(g ? g.map(([lng, lat]: number[]) => [lat, lng] as LatLng) : null);
      })
      .catch(() => {});
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  /* ---------- Kaart initialiseren ---------- */
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current) return;
    const L = (window as any).L;
    if (!L || mapInstanceRef.current) return;

    const map = L.map(mapRef.current, { zoomControl: true, attributionControl: false }).setView(destFallback, 6);
    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);
    setMapReady(true);
    setTimeout(() => map.invalidateSize(), 250);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leafletLoaded]);

  /* ---------- Tegels (kaart / satelliet / 3D) ---------- */
  useEffect(() => {
    if (!mapReady) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);

    let tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    if (kaartStijl === 'satellite') {
      tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    } else if (kaartStijl === '3d') {
      tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    }
    tileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [mapReady, kaartStijl]);

  /* ---------- Route, campings en highlights tekenen ---------- */
  useEffect(() => {
    if (!mapReady) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    group.clearLayers();
    markerRefs.current = {};

    const pin = (html: string, size = 30) =>
      L.divIcon({
        className: 'custom-div-icon',
        html,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
      });
    const circle = (bg: string, content: string, size = 30) =>
      pin(
        `<div style="background:${bg};color:#fff;width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:${Math.round(
          size * 0.45
        )}px;box-shadow:0 2px 6px rgba(0,0,0,.35);border:2px solid #fff;">${content}</div>`,
        size
      );

    // Route
    const line: LatLng[] = routeLine && routeLine.length > 1 ? routeLine : routePoints;
    if (line.length > 1) {
      L.polyline(line, {
        color: '#0B7A7B',
        weight: 5,
        opacity: 0.85,
        dashArray: routeLine ? undefined : '8, 8',
      }).addTo(group);
    }

    // Start / camping / dag-eindpunt / bestemming
    stopsResolved.forEach((s) => {
      if (!s.pos) return;
      let icon;
      let popup = '';
      if (s.kind === 'start') {
        icon = circle('#0B2735', '🚩');
        popup = `<b>Start:</b> ${esc(s.label)}`;
      } else if (s.kind === 'dest') {
        icon = circle('#0B2735', '🏁');
        popup = `<b>Bestemming:</b> ${esc(s.label)}`;
      } else if (s.kind === 'camping') {
        icon = circle('#10B981', '🏕️', 28);
        popup = `<b>${esc(s.label)}</b><br>${esc(dayLabels[s.dayIdx ?? 0])}${
          s.raw?.plaats ? `<br>${esc(s.raw.plaats)}` : ''
        }`;
      } else {
        icon = circle('#0B7A7B', String((s.dayIdx ?? 0) + 1), 24);
        popup = `<b>${esc(dayLabels[s.dayIdx ?? 0])}</b><br>${esc(s.label)}`;
      }
      const m = L.marker(s.pos, { icon }).addTo(group).bindPopup(popup);
      markerRefs.current[s.key] = m;
    });

    // Highlights (klikbaar + toevoegen aan dagplanning)
    highlightsResolved.forEach((h) => {
      if (!h.pos) return;
      const plannedDay = planned[h.key];
      const isPlanned = plannedDay !== undefined;
      const icon = isPlanned ? circle('#059669', '✓', 26) : circle('#D6A23A', '★', 26);

      const el = document.createElement('div');
      el.style.minWidth = '210px';
      const options = dayLabels
        .map(
          (l, i) =>
            `<option value="${i}" ${i === (plannedDay ?? 0) ? 'selected' : ''}>${esc(l)}</option>`
        )
        .join('');
      el.innerHTML = `
        <div style="font-weight:800;font-size:13px">${esc(h.naam)}</div>
        ${h.beschrijving ? `<div style="margin-top:4px;font-size:12px;color:#444">${esc(h.beschrijving)}</div>` : ''}
        ${
          isPlanned
            ? `<div style="margin-top:8px;font-size:12px;color:#047857;font-weight:700">✓ In planning: ${esc(
                dayLabels[plannedDay] ?? ''
              )}</div>`
            : ''
        }
        <div style="margin-top:8px;display:flex;gap:6px;align-items:center">
          <select data-role="day" style="flex:1;font-size:12px;padding:4px;border:1px solid #ccc;border-radius:6px">${options}</select>
          <button data-role="add" style="background:#0B7A7B;color:#fff;font-weight:700;font-size:12px;padding:5px 10px;border-radius:6px;border:none;cursor:pointer">Toevoegen</button>
        </div>`;
      const btn = el.querySelector('[data-role="add"]') as HTMLButtonElement;
      const sel = el.querySelector('[data-role="day"]') as HTMLSelectElement;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        addRef.current(h, parseInt(sel.value, 10));
        map.closePopup();
      });

      const m = L.marker(h.pos, { icon }).addTo(group).bindPopup(el);
      markerRefs.current[`hl-${h.key}`] = m;
    });

    // Eenmalig inzoomen op de route zodra die verandert
    if (routePoints.length > 1 && lastFitKeyRef.current !== routeKey) {
      lastFitKeyRef.current = routeKey;
      map.fitBounds(L.latLngBounds(routePoints), { padding: [40, 40] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, routeLine, stopsResolved, highlightsResolved, planned, dayLabels]);

  /* ---------- Acties ---------- */
  const focusMarker = (markerKey: string, pos: LatLng | null) => {
    const map = mapInstanceRef.current;
    if (!map || !pos) return;
    map.flyTo(pos, Math.max(map.getZoom(), 10), { duration: 0.8 });
    const m = markerRefs.current[markerKey];
    if (m) setTimeout(() => m.openPopup(), 850);
  };

  const openGoogleMapsDirections = () => {
    const waypoints = stopsResolved
      .filter((s) => s.kind === 'camping' || s.kind === 'dag')
      .map((s) => (s.pos ? `${s.pos[0]},${s.pos[1]}` : s.label))
      .slice(0, 9)
      .join('|');
    const url =
      `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(vertrek)}` +
      `&destination=${encodeURIComponent(bestemming)}&travelmode=driving` +
      (waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : '');
    window.open(url, '_blank');
  };

  const campingStops = stopsResolved.filter((s) => s.kind === 'camping');
  const dagStops = stopsResolved.filter((s) => s.kind === 'dag');

  /* ---------- Render ---------- */
  return (
    <div className="bg-[#0B2735] rounded-3xl border border-[#0B7A7B]/40 shadow-2xl p-5 text-white space-y-4 relative overflow-hidden">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0B7A7B] flex items-center justify-center shadow">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-extrabold text-base tracking-wide">Interactieve Routekaart</h3>
            <p className="text-[11px] text-gray-300">
              {vertrek || 'Start'} &rarr; {bestemming || 'Bestemming'}
              {geoBusy && <span className="ml-2 text-[#D6A23A]">locaties laden…</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center bg-white/10 p-1 rounded-xl text-xs font-bold">
          {(['kaart', 'satellite', '3d'] as const).map((stijl) => (
            <button
              key={stijl}
              onClick={() => setKaartStijl(stijl)}
              className={`px-3 py-1.5 rounded-lg transition ${
                kaartStijl === stijl ? 'bg-[#0B7A7B] text-white shadow' : 'text-gray-300 hover:text-white'
              }`}
            >
              {stijl === 'kaart' ? 'Kaart' : stijl === 'satellite' ? 'Satellite' : '3D'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4">
        {/* Kaart */}
        <div className="relative w-full h-[460px] rounded-2xl overflow-hidden border border-white/15 shadow-inner bg-[#071922]">
          <div ref={mapRef} className="w-full h-full z-0" />

          {toast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xl flex items-center gap-2">
              <Check className="w-4 h-4" /> {toast}
            </div>
          )}

          <div className="absolute bottom-3 right-3 z-[400]">
            <button
              onClick={openGoogleMapsDirections}
              className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs shadow-xl flex items-center gap-2 transition border border-white/20"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legenda */}
        <aside className="bg-white/5 border border-white/10 rounded-2xl p-3 text-xs space-y-4 max-h-[460px] overflow-y-auto">
          <section>
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-2">Route</p>
            <ul className="space-y-1">
              <li className="flex items-center gap-2 font-bold">
                <Flag className="w-3.5 h-3.5 text-[#0B7A7B]" /> {vertrek || 'Start'}
              </li>
              {dagStops.map((s) => (
                <li key={s.key}>
                  <button
                    onClick={() => focusMarker(s.key, s.pos)}
                    className="w-full text-left flex items-center gap-2 hover:bg-white/10 rounded-lg px-1 py-1"
                  >
                    <span className="w-4 h-4 rounded-full bg-[#0B7A7B] text-[9px] font-extrabold flex items-center justify-center">
                      {(s.dayIdx ?? 0) + 1}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                </li>
              ))}
              <li className="flex items-center gap-2 font-bold">
                <MapPin className="w-3.5 h-3.5 text-[#0B7A7B]" /> {bestemming || 'Bestemming'}
              </li>
            </ul>
          </section>

          <section>
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Tent className="w-3 h-3" /> Geselecteerde campings ({campingStops.length})
            </p>
            {campingStops.length === 0 && <p className="text-gray-400">Nog geen campings geselecteerd.</p>}
            <ul className="space-y-1">
              {campingStops.map((s) => (
                <li key={s.key}>
                  <button
                    onClick={() => focusMarker(s.key, s.pos)}
                    className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-1 py-1"
                  >
                    <span className="text-sm leading-none">🏕️</span>
                    <span className="min-w-0">
                      <span className="block font-bold truncate">{s.label}</span>
                      <span className="block text-[10px] text-gray-400">{dayLabels[s.dayIdx ?? 0]}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Star className="w-3 h-3" /> Highlights in de regio ({highlights.length})
            </p>
            {highlights.length === 0 && <p className="text-gray-400">Geen highlights beschikbaar.</p>}
            <ul className="space-y-1">
              {highlightsResolved.map((h) => {
                const dayIdx = planned[h.key];
                const isPlanned = dayIdx !== undefined;
                return (
                  <li key={h.key}>
                    <button
                      onClick={() => focusMarker(`hl-${h.key}`, h.pos)}
                      disabled={!h.pos}
                      className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-1 py-1 disabled:opacity-50"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 shrink-0 rounded-full flex items-center justify-center text-[9px] ${
                          isPlanned ? 'bg-emerald-600' : 'bg-[#D6A23A]'
                        }`}
                      >
                        {isPlanned ? '✓' : '★'}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold truncate">{h.naam}</span>
                        <span className="block text-[10px] text-gray-400">
                          {isPlanned
                            ? `In planning · ${dayLabels[dayIdx] ?? ''}`
                            : h.pos
                            ? 'Klik om te bekijken en toe te voegen'
                            : 'Locatie wordt gezocht…'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
