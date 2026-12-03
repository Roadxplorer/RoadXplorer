'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  ExternalLink,
  MapPin,
  Layers,
  Star,
  Check,
  Tent,
  Flag,
  BedDouble,
  Fuel,
  Loader2,
  Maximize2,
  Route,
  RefreshCw,
  Ship,
  Sparkles,
  ShoppingCart,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import PremiumDashboardIcon from './premium-dashboard-icon';
import { parseReisvoorzieningen, type Reisvoorziening, type ReisvoorzieningType } from '../reisvoorzieningen';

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
  /** AI-gegenereerde ferry-, tankstation- en supermarktstops */
  reisvoorzieningen?: unknown;
  onReisvoorzieningenChange?: (reisvoorzieningen: Reisvoorziening[]) => Promise<void> | void;
  /**
   * Wordt aangeroepen als de gebruiker een highlight op de kaart aan een dag toevoegt.
   * Laat de parent (bv. de plek waar DagDetailModal z'n data vandaan haalt) de dagplanning bijwerken.
   */
  onAddHighlight?: (dagIndex: number, highlight: any) => void;
  variant?: 'standalone' | 'dashboard';
  /** Geselecteerde landencodes uit de chatwizard (bijv. ['NO', 'SE']) om highlights te filteren */
  landen?: string[];
}

type StopKind = 'start' | 'camping' | 'dag' | 'dest';
type Kaartlaag = 'route' | 'overnachting' | 'camping' | 'highlight' | ReisvoorzieningType;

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
  pos?: LatLng | null;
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

/* Land bounding boxes [minLat, minLng, maxLat, maxLng] voor filtering.
   Sleutels zijn zowel landcodes (NO) als landnamen (Noorwegen) omdat
   profiel.multiCountryLijst namen bevat. */
const LAND_BOUNDS: Record<string, [number, number, number, number]> = {
  NO: [57.5, 4.0, 71.5, 31.5],
  Noorwegen: [57.5, 4.0, 71.5, 31.5],
  SE: [55.0, 10.5, 69.5, 24.5],
  Zweden: [55.0, 10.5, 69.5, 24.5],
  FI: [59.5, 19.0, 70.5, 32.0],
  Finland: [59.5, 19.0, 70.5, 32.0],
  DK: [54.5, 7.5, 58.0, 15.5],
  Denemarken: [54.5, 7.5, 58.0, 15.5],
  DE: [47.0, 5.5, 55.5, 15.5],
  Duitsland: [47.0, 5.5, 55.5, 15.5],
  NL: [50.5, 3.0, 54.0, 7.5],
  Nederland: [50.5, 3.0, 54.0, 7.5],
  BE: [49.5, 2.5, 51.5, 6.5],
  België: [49.5, 2.5, 51.5, 6.5],
  FR: [41.0, -5.5, 51.5, 9.5],
  Frankrijk: [41.0, -5.5, 51.5, 9.5],
  ES: [36.0, -9.5, 44.0, 4.5],
  Spanje: [36.0, -9.5, 44.0, 4.5],
  PT: [36.5, -9.5, 42.5, -6.0],
  Portugal: [36.5, -9.5, 42.5, -6.0],
  IT: [35.5, 6.5, 47.5, 18.5],
  Italië: [35.5, 6.5, 47.5, 18.5],
  AT: [46.0, 9.5, 49.5, 17.5],
  Oostenrijk: [46.0, 9.5, 49.5, 17.5],
  CH: [45.5, 5.5, 48.0, 10.5],
  Zwitserland: [45.5, 5.5, 48.0, 10.5],
  HR: [42.0, 13.0, 46.5, 19.5],
  Kroatië: [42.0, 13.0, 46.5, 19.5],
  SI: [45.5, 13.0, 47.0, 16.5],
  Slovenië: [45.5, 13.0, 47.0, 16.5],
  PL: [49.0, 14.0, 55.0, 24.5],
  Polen: [49.0, 14.0, 55.0, 24.5],
  CZ: [48.5, 12.0, 51.0, 19.0],
  Tsjechië: [48.5, 12.0, 51.0, 19.0],
  HU: [45.5, 16.0, 48.5, 23.0],
  Hongarije: [45.5, 16.0, 48.5, 23.0],
  SK: [47.5, 16.5, 49.5, 22.5],
  Slowakije: [47.5, 16.5, 49.5, 22.5],
  RO: [43.5, 20.0, 48.5, 29.5],
  Roemenië: [43.5, 20.0, 48.5, 29.5],
  BG: [41.0, 22.0, 44.5, 28.5],
  Bulgarije: [41.0, 22.0, 44.5, 28.5],
  GR: [34.5, 19.0, 42.0, 29.5],
  Griekenland: [34.5, 19.0, 42.0, 29.5],
  EE: [57.5, 21.5, 60.0, 28.5],
  Estland: [57.5, 21.5, 60.0, 28.5],
  LV: [55.5, 20.5, 58.5, 28.5],
  Lettland: [55.5, 20.5, 58.5, 28.5],
  LT: [53.5, 20.5, 56.5, 27.0],
  Litouwen: [53.5, 20.5, 56.5, 27.0],
  IE: [51.0, -10.5, 55.5, -5.5],
  Ierland: [51.0, -10.5, 55.5, -5.5],
  GB: [49.5, -8.5, 61.0, 2.0],
  'Verenigd Koninkrijk': [49.5, -8.5, 61.0, 2.0],
};

/* Check of een lat/lng binnen een land valt */
const inLand = (lat: number, lng: number, landCode: string): boolean => {
  const bounds = LAND_BOUNDS[landCode];
  if (!bounds) return true; // onbekend land = toestaan
  const [minLat, minLng, maxLat, maxLng] = bounds;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
};

/* Filter highlights op geselecteerde landen */
const filterHighlightsByLanden = (highlights: HighlightItem[], landen: string[]): HighlightItem[] => {
  if (!landen || landen.length === 0) return highlights;
  return highlights.filter((h) => {
    if (!h.pos) return true; // geen coords = toestaan (wordt later wel opgezocht)
    return landen.some((land) => inLand(h.pos![0], h.pos![1], land));
  });
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function InteractieveKaart({
  vertrek,
  bestemming,
  dagLijst,
  bezienswaardigheden,
  onAddHighlight,
  variant = 'standalone',
  landen = [],
}: InteractieveKaartProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const markerRefs = useRef<Record<string, any>>({});
  const lastFitKeyRef = useRef<string>('');
  const addRef = useRef<(h: HighlightItem, dayIdx: number) => void>(() => {});

  const [kaartStijl, setKaartStijl] = useState<'kaart' | 'satellite' | '3d'>('satellite');
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [coordsMap, setCoordsMap] = useState<Record<string, LatLng | null>>({});
  const [routeLine, setRouteLine] = useState<LatLng[] | null>(null);
  const [added, setAdded] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  
  // AI gegenereerde POIs - standaard uitgeschakeld, gebruiker kan ze tonen
  const [showFerry, setShowFerry] = useState(false);
  const [showTankstation, setShowTankstation] = useState(false);
  const [showSupermarkt, setShowSupermarkt] = useState(false);
  const [showLegenda, setShowLegenda] = useState(true);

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

  /* Highlights filteren op geselecteerde landen */
  const filteredHighlights = useMemo(
    () => filterHighlightsByLanden(highlights, landen),
    [highlights, landen]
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
    () => filteredHighlights.map((h) => ({ ...h, pos: h.coords ?? coordsMap[h.query] ?? null })),
    [filteredHighlights, coordsMap]
  );

  /* ---------- Welke highlights zitten al in de planning? ---------- */
  const planned: Record<string, number> = useMemo(() => {
    const result: Record<string, number> = {};
    filteredHighlights.forEach((h) => {
      const idx = dagLijst.findIndex((d) => dagBevatHighlight(d, h.naam));
      if (idx >= 0) result[h.key] = idx;
    });
    return { ...result, ...added };
  }, [filteredHighlights, dagLijst, added]);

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

    const pin = (html: string, size = 34) =>
      L.divIcon({
        className: 'custom-div-icon',
        html,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2 + 4],
      });

    const markerIcons = {
      home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M9.5 20v-6h5v6"/></svg>',
      flag: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 5c5-3 9 3 14 0v9c-5 3-9-3-14 0"/></svg>',
      tent: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 20 9-16 9 16H3Z"/><path d="m9 20 3-9 3 9"/><path d="M12 4v7"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
      star: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z"/></svg>',
    };

    /* Premium marker: glassmorphism circle with crisp SVG core */
    const premiumMarker = (bg: string, content: string, size = 34, border = '#fff', glow = 'rgba(0,0,0,0.35)', foreground = '#fff') =>
      pin(
        `<div style="
          background: linear-gradient(135deg, ${bg}, ${adjustColor(bg, -20)});
          color:${foreground};width:${size}px;height:${size}px;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          font-size:${Math.round(size * 0.5)}px;
          box-shadow:0 4px 12px ${glow}, 0 0 0 3px ${border};
          border:2px solid ${border};
          font-weight:900;
        ">${content}</div>`,
        size
      );

    const startMarker = () => premiumMarker('#0B2735', markerIcons.home, 36, '#F4F6F7');
    const destMarker = () => premiumMarker('#0B2735', markerIcons.flag, 36, '#F4F6F7');
    const campingMarker = () => premiumMarker('#10B981', markerIcons.tent, 34, '#F4F6F7');
    const dayMarker = (n: number) => premiumMarker('#0B7A7B', String(n), 30, '#F4F6F7');
    const highlightPlannedMarker = () => premiumMarker('#059669', markerIcons.check, 30, '#F4F6F7');
    const highlightAvailableMarker = () => premiumMarker('#D6A23A', markerIcons.star, 30, '#F4F6F7', 'rgba(0,0,0,0.35)', '#0B2735');

    // Helper: make color slightly darker for gradient
    function adjustColor(hex: string, amount: number): string {
      if (!hex) return hex;
      const c = hex.replace('#', '');
      const r = Math.max(0, Math.min(255, parseInt(c.substring(0, 2), 16) + amount));
      const g = Math.max(0, Math.min(255, parseInt(c.substring(2, 4), 16) + amount));
      const b = Math.max(0, Math.min(255, parseInt(c.substring(4, 6), 16) + amount));
      return `rgb(${r},${g},${b})`;
    }

    // Route
    const line: LatLng[] = routeLine && routeLine.length > 1 ? routeLine : routePoints;
    if (line.length > 1) {
      L.polyline(line, {
        color: '#0B7A7B',
        weight: 6,
        opacity: 0.85,
        dashArray: routeLine ? undefined : '10, 10',
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);
    }

    // Start / camping / dag-eindpunt / bestemming
    stopsResolved.forEach((s) => {
      if (!s.pos) return;
      let icon;
      let popup = '';
      if (s.kind === 'start') {
        icon = startMarker();
        popup = `<b style="color:#0B2735">Start:</b> ${esc(s.label)}`;
      } else if (s.kind === 'dest') {
        icon = destMarker();
        popup = `<b style="color:#0B2735">Bestemming:</b> ${esc(s.label)}`;
      } else if (s.kind === 'camping') {
        icon = campingMarker();
        popup = `<b style="color:#0B2735">${esc(s.label)}</b><br><span style="color:#4B5563;font-size:11px;">${esc(dayLabels[s.dayIdx ?? 0])}${
          s.raw?.plaats ? `<br>${esc(s.raw.plaats)}` : ''
        }</span>`;
      } else {
        icon = dayMarker(s.dayIdx ?? 0);
        popup = `<b style="color:#0B2735">${esc(dayLabels[s.dayIdx ?? 0])}</b><br><span style="color:#4B5563;font-size:11px;">${esc(s.label)}</span>`;
      }
      const m = L.marker(s.pos, { icon }).addTo(group).bindPopup(popup);
      markerRefs.current[s.key] = m;
    });

    // Highlights (klikbaar + toevoegen aan dagplanning) - filter op AI POI types
    const filteredHighlightsResolved = highlightsResolved.filter((h) => {
      const cat = h.raw?.categorie?.toLowerCase() || '';
      if (cat.includes('ferry') && !showFerry) return false;
      if (cat.includes('tankstation') && !showTankstation) return false;
      if (cat.includes('supermarkt') && !showSupermarkt) return false;
      return true;
    });
    
    // Highlights (klikbaar + toevoegen aan dagplanning)
    filteredHighlightsResolved.forEach((h) => {
      if (!h.pos) return;
      const plannedDay = planned[h.key];
      const isPlanned = plannedDay !== undefined;
      const icon = isPlanned ? highlightPlannedMarker() : highlightAvailableMarker();

      const el = document.createElement('div');
      el.style.minWidth = '260px';
      el.style.maxWidth = '310px';
      const options = dayLabels
        .map(
          (l, i) =>
            `<option value="${i}" ${i === (plannedDay ?? 0) ? 'selected' : ''}>${esc(l)}</option>`
        )
        .join('');
      const highlightImg = h.raw?.foto || 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=400&q=80';
      el.innerHTML = `
        <div style="font-family: inherit; font-size:12px;">
          <div style="display:flex; gap:10px; align-items:flex-start; margin-bottom:8px;">
            <img src="${highlightImg}" style="width:80px; height:75px; object-fit:cover; border-radius:10px; shrink-0; box-shadow:0 1px 3px rgba(0,0,0,0.1);" alt="${esc(h.naam)}" />
            <div style="flex:1; min-width:0;">
              <div style="font-weight:800; font-size:13px; color:#0B2735; line-height:1.2;">${esc(h.naam)}</div>
              <div style="font-size:10px; font-weight:700; color:#0B7A7B; margin-top:2px;">${esc(h.raw?.categorie || 'Bezienswaardigheid')}</div>
              <div style="font-size:11px; color:${isPlanned ? '#059669' : '#D97706'}; font-weight:700; margin-top:3px;">
                ${isPlanned ? `✓ In route (${esc(dayLabels[plannedDay] || '')})` : '★ Beschikbaar voor planning'}
              </div>
            </div>
          </div>
          <div style="font-size:11px; color:#4B5563; line-height:1.35; margin-bottom:10px;">${esc(h.beschrijving || 'Mooie bezienswaardigheid op de bestemming.')}</div>
          <div style="display:flex; gap:6px; align-items:center;">
            <select data-role="day" style="flex:1; font-size:11px; padding:5px 6px; border:1px solid #d1d5db; border-radius:8px; background:#fff; font-weight:700; color:#0B2735;">${options}</select>
            <button data-role="add" style="background:#057A55; color:#fff; font-weight:700; font-size:11px; padding:6px 10px; border-radius:8px; border:none; cursor:pointer; white-space:nowrap;">
              ${isPlanned ? 'Verplaats' : '+ Voeg toe'}
            </button>
            <button data-role="info" style="background:#fff; color:#0B2735; font-weight:700; font-size:11px; padding:5px 8px; border-radius:8px; border:1px solid #d1d5db; cursor:pointer;" title="Maps">Maps ↗</button>
          </div>
        </div>`;
      const btnAdd = el.querySelector('[data-role="add"]') as HTMLButtonElement;
      const btnInfo = el.querySelector('[data-role="info"]') as HTMLButtonElement;
      const selDay = el.querySelector('[data-role="day"]') as HTMLSelectElement;
      btnAdd.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosenDay = parseInt(selDay.value, 10);
        addRef.current(h, isNaN(chosenDay) ? 0 : chosenDay);
        map.closePopup();
      });
      btnInfo.addEventListener('click', (e) => {
        e.stopPropagation();
        window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.naam + ' ' + bestemming)}`, '_blank');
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
  if (variant === 'dashboard') {
    return (
      <div className="relative isolate w-full h-[540px] lg:h-[72vh] lg:min-h-[600px] lg:max-h-[900px] rounded-3xl overflow-hidden border border-white/20 shadow-xl bg-[#E5E9EC]">
        <div ref={mapRef} className="w-full h-full z-0" />

        {/* Top Left: Segmented control + Layer Pill Box */}
        <div className="absolute top-3 left-3 z-[400] flex flex-col gap-2 pointer-events-auto">
          <div className="flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-gray-200 text-xs font-bold text-gray-700">
            {(['kaart', 'satellite', '3d'] as const).map((stijl) => (
              <button
                key={stijl}
                type="button"
                onClick={() => setKaartStijl(stijl)}
                className={`px-3 py-1 rounded-lg transition text-xs font-bold ${
                  kaartStijl === stijl ? 'bg-[#0B7A7B] text-white shadow-xs' : 'text-gray-600 hover:text-black hover:bg-gray-100'
                }`}
              >
                {stijl === 'kaart' ? 'Kaart' : stijl === 'satellite' ? 'Satelliet' : '3D'}
              </button>
            ))}
          </div>

          {/* Floating Layer Toggle Box */}
          <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-lg border border-gray-200 text-[11px] font-bold text-[#0B2735] flex flex-col gap-1 w-fit min-w-[125px]">
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-[#0B7A7B] font-extrabold">
              <PremiumDashboardIcon icon={Route} tone="teal" size="2xs" />
              <span>Route</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-gray-700 font-medium">
              <PremiumDashboardIcon icon={BedDouble} tone="ink" size="2xs" /> <span>Overnachting</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-emerald-700 font-medium">
              <PremiumDashboardIcon icon={Tent} tone="emerald" size="2xs" /> <span>Camping</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-amber-600 font-medium">
              <PremiumDashboardIcon icon={Star} tone="gold" size="2xs" /> <span>Highlight</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-teal-700 font-medium">
              <PremiumDashboardIcon icon={Ship} tone="teal" size="2xs" /> <span>Ferry</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-red-600 font-medium">
              <PremiumDashboardIcon icon={Fuel} tone="rose" size="2xs" /> <span>Tankstation</span>
            </div>
            <div className="flex items-center gap-1.5 px-1 py-0.5 text-purple-600 font-medium">
              <PremiumDashboardIcon icon={ShoppingCart} tone="ink" size="2xs" /> <span>Supermarkt</span>
            </div>
          </div>
        </div>

        {/* AI POI Toggle Controls */}
        <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-lg border border-gray-200 text-[11px] font-bold text-[#0B2735] flex flex-col gap-1.5 w-fit min-w-[140px]">
          <div className="flex items-center gap-1.5 px-1 py-0.5 text-[#0B7A7B] font-extrabold">
            <PremiumDashboardIcon icon={Sparkles} tone="gold" size="2xs" />
            <span>AI Locaties</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 px-1 py-0.5 text-teal-700 font-medium cursor-pointer">
              <input type="checkbox" checked={showFerry} onChange={(e) => setShowFerry(e.target.checked)} className="w-4 h-4 accent-teal-600" />
              <PremiumDashboardIcon icon={Ship} tone="teal" size="2xs" /> <span>Ferries</span>
            </label>
            <label className="flex items-center gap-2 px-1 py-0.5 text-red-600 font-medium cursor-pointer">
              <input type="checkbox" checked={showTankstation} onChange={(e) => setShowTankstation(e.target.checked)} className="w-4 h-4 accent-rose-600" />
              <PremiumDashboardIcon icon={Fuel} tone="rose" size="2xs" /> <span>Tankstations</span>
            </label>
            <label className="flex items-center gap-2 px-1 py-0.5 text-purple-600 font-medium cursor-pointer">
              <input type="checkbox" checked={showSupermarkt} onChange={(e) => setShowSupermarkt(e.target.checked)} className="w-4 h-4 accent-purple-600" />
              <PremiumDashboardIcon icon={ShoppingCart} tone="ink" size="2xs" /> <span>Supermarkten</span>
            </label>
          </div>
        </div>

        {/* AI POI Toggle Controls */}
        <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-lg border border-gray-200 text-[11px] font-bold text-[#0B2735] flex flex-col gap-1.5 w-fit min-w-[140px]">
          <div className="flex items-center gap-1.5 px-1 py-0.5 text-[#0B7A7B] font-extrabold">
            <PremiumDashboardIcon icon={Sparkles} tone="gold" size="2xs" />
            <span>AI Locaties</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 px-1 py-0.5 text-teal-700 font-medium cursor-pointer">
              <input type="checkbox" checked={showFerry} onChange={(e) => setShowFerry(e.target.checked)} className="w-4 h-4 accent-teal-600" />
              <PremiumDashboardIcon icon={Ship} tone="teal" size="2xs" /> <span>Ferries</span>
            </label>
            <label className="flex items-center gap-2 px-1 py-0.5 text-red-600 font-medium cursor-pointer">
              <input type="checkbox" checked={showTankstation} onChange={(e) => setShowTankstation(e.target.checked)} className="w-4 h-4 accent-rose-600" />
              <PremiumDashboardIcon icon={Fuel} tone="rose" size="2xs" /> <span>Tankstations</span>
            </label>
            <label className="flex items-center gap-2 px-1 py-0.5 text-purple-600 font-medium cursor-pointer">
              <input type="checkbox" checked={showSupermarkt} onChange={(e) => setShowSupermarkt(e.target.checked)} className="w-4 h-4 accent-purple-600" />
              <PremiumDashboardIcon icon={ShoppingCart} tone="ink" size="2xs" /> <span>Supermarkten</span>
            </label>
          </div>
        </div>

        {/* Top Right: Zoom controls and Fullscreen */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col items-center gap-2 pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-gray-200 flex flex-col overflow-hidden text-sm font-bold text-gray-700">
            <button 
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()} 
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 transition border-b border-gray-150"
              title="Inzoomen"
            >
              <PremiumDashboardIcon icon={ZoomIn} tone="ink" size="2xs" />
            </button>
            <button 
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()} 
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 transition"
              title="Uitzoomen"
            >
              <PremiumDashboardIcon icon={ZoomOut} tone="ink" size="2xs" />
            </button>
          </div>
          <button 
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) {
                mapRef.current?.parentElement?.requestFullscreen();
              } else {
                document.exitFullscreen();
              }
            }}
            className="w-8 h-8 bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-gray-200 flex items-center justify-center text-xs text-gray-700 hover:bg-gray-100 transition"
            title="Volledig scherm"
          >
            <PremiumDashboardIcon icon={Maximize2} tone="ink" size="2xs" />
          </button>
        </div>

        {/* Toast notification */}
        {toast && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xl flex items-center gap-2">
            <Check className="w-4 h-4" /> {toast}
          </div>
        )}

        {/* Bottom Bar: Scale / Tag Pills on left, Open in Google Maps on right */}
        <div className="absolute bottom-3 left-3 z-[400] flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-md border border-gray-200 text-[10px] font-bold text-gray-700 pointer-events-auto">
          <span className="text-gray-400 border-r border-gray-300 pr-2">50 km</span>
          <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-[#0B7A7B]"></span> Reis</span>
          {landen.length > 0 ? (
            landen.map((land) => (
              <span key={land} className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-amber-500"></span> {land}</span>
            ))
          ) : (
            <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-amber-500"></span> {bestemming || 'Bestemming'}</span>
          )}
          <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-amber-400"></span> Campings</span>
          <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-teal-500"></span> Punten</span>
          <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-[#0B7A7B]"></span> Reis</span>
          <span className="flex items-center gap-1 text-[#0B2735]"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Routewijzigingen</span>
        </div>

        <div className="absolute bottom-3 right-3 z-[400] pointer-events-auto">
          <button
            type="button"
            onClick={openGoogleMapsDirections}
            className="bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold px-3.5 py-2 rounded-xl text-xs shadow-xl flex items-center gap-2 transition border border-white/20 cursor-pointer"
          >
            <PremiumDashboardIcon icon={Compass} tone="glass" size="xs" />
            <span>Open in Google Maps</span>
          </button>
        </div>
      </div>
    );
  }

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

        {/* Legenda - Premium Look */ }
        <aside className="bg-white/10 border border-white/15 rounded-2xl p-4 text-xs space-y-5 max-h-[460px] overflow-y-auto font-sans">
          <section className="p-3 rounded-xl bg-white/10 border border-white/15">
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-3">Route</p>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 font-bold text-[11px]">
                <Flag className="w-4 h-4 text-[#0B7A7B]" /> {vertrek || 'Start'}
              </li>
              {dagStops.map((s) => (
                <li key={s.key}>
                  <button
                    onClick={() => focusMarker(s.key, s.pos)}
                    className="w-full text-left flex items-center gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#0B7A7B] text-[10px] font-extrabold flex items-center justify-center">
                      {(s.dayIdx ?? 0) + 1}
                    </span>
                    <span className="truncate text-[10px]">{s.label}</span>
                  </button>
                </li>
              ))}
              <li className="flex items-center gap-2 font-bold text-[11px]">
                <MapPin className="w-4 h-4 text-[#0B7A7B]" /> {bestemming || 'Bestemming'}
              </li>
            </ul>
          </section>

          <section className="p-3 rounded-xl bg-white/10 border border-white/15">
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1">
              <Tent className="w-3.5 h-3.5" /> Geselecteerde campings ({campingStops.length})
            </p>
            {campingStops.length === 0 && <p className="text-gray-400 text-[10px]">Nog geen campings geselecteerd.</p>}
            <ul className="space-y-1.5">
              {campingStops.map((s) => (
                <li key={s.key}>
                  <button
                    onClick={() => focusMarker(s.key, s.pos)}
                    className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5"
                  >
                    <PremiumDashboardIcon icon={Tent} tone="emerald" size="xs" />
                    <span className="min-w-0">
                      <span className="block font-bold truncate text-[10px]">{s.label}</span>
                      <span className="block text-[9px] text-gray-400">{dayLabels[s.dayIdx ?? 0]}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="p-3 rounded-xl bg-white/10 border border-white/15">
            <p className="font-extrabold text-[10px] text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1">
              <Star className="w-3.5 h-3.5" /> Highlights in de regio ({highlights.length})
            </p>
            {highlights.length === 0 && <p className="text-gray-400 text-[10px]">Geen highlights beschikbaar.</p>}
            <ul className="space-y-1.5">
              {highlightsResolved.map((h) => {
                const dayIdx = planned[h.key];
                const isPlanned = dayIdx !== undefined;
                return (
                  <li key={h.key}>
                    <button
                      onClick={() => focusMarker(`hl-${h.key}`, h.pos)}
                      disabled={!h.pos}
                      className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5 disabled:opacity-50"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] ${
                          isPlanned ? 'bg-emerald-600' : 'bg-[#D6A23A]'
                        }`}
                      >
                        {isPlanned ? '✓' : '★'}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold truncate text-[10px]">{h.naam}</span>
                        <span className="block text-[9px] text-gray-400">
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
