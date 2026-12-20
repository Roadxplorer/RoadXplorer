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
  Maximize2,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Fuel,
  ShoppingCart,
  Ship,
  Route,
  Caravan,
  Mouse
} from 'lucide-react';
import PremiumDashboardIcon from './premium-dashboard-icon';
import { fallbackImage } from './destination-images';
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
  const n = (naam || '').toLowerCase().trim();
  if (!n) return false;
  const keys = ['extraHighlights', 'highlights', 'stops', 'activiteiten', 'bezienswaardigheden'];
  const inLijst = keys.some((k) => {
    const arr = dag?.[k];
    if (!Array.isArray(arr)) return false;
    return arr.some((it: any) => {
      const name = typeof it === 'string' ? it : it?.naam || it?.titel || it?.name;
      if (typeof name !== 'string') return false;
      const lower = name.toLowerCase();
      return lower === n || lower.includes(n) || (n.length >= 4 && n.includes(lower));
    });
  });
  if (inLijst) return true;
  // Ook highlights die alleen in de dagtekst/activiteiten genoemd worden tellen mee,
  // zodat de dag ook in de legenda verschijnt (gelijk aan het dashboard).
  const tekst = `${dag?.titel || ''} ${dag?.beschrijving || ''} ${dag?.ochtendActiviteit || ''} ${dag?.middagActiviteit || ''}`.toLowerCase();
  return n.length >= 4 && tekst.includes(n);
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

  // Probeer meerdere varianten: volledige query, zonder haakjes/komma-deel, en zonder "Camping"-prefix.
  const kandidaten = [q];
  const zonderDetail = q.split(/[(,/·–]|→/)[0].trim();
  if (zonderDetail && zonderDetail !== q) kandidaten.push(zonderDetail);
  const zonderPrefix = q.replace(/^(camping|campingplaats|camperplaats)\s+/i, '').trim();
  if (zonderPrefix && zonderPrefix !== q) kandidaten.push(zonderPrefix);

  for (const kandidaat of kandidaten) {
    const wait = Math.max(0, 1100 - (Date.now() - lastGeoCall));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastGeoCall = Date.now();
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=nl&q=${encodeURIComponent(kandidaat)}`
      );
      if (!res.ok) continue;
      const data = await res.json();
      const result: LatLng | null = data?.[0]
        ? [parseFloat(data[0].lat), parseFloat(data[0].lon)]
        : null;
      if (result) {
        geoCache.set(q, result);
        return result;
      }
    } catch {
      // volgende variant proberen
    }
  }

  geoCache.set(q, null);
  return null;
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
  reisvoorzieningen,
  onReisvoorzieningenChange,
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

  const [kaartStijl, setKaartStijl] = useState<'kaart' | 'satellite'>('satellite');
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [coordsMap, setCoordsMap] = useState<Record<string, LatLng | null>>({});
  const [routeLine, setRouteLine] = useState<LatLng[] | null>(null);
  const [added, setAdded] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);

  // AI gegenereerde routevoorzieningen (tankstations, supermarkten, ferries).
  // Standaard zichtbaar; de gebruiker kan ze per laag verbergen.
  const [showFerry, setShowFerry] = useState(true);
  const [showTankstation, setShowTankstation] = useState(true);
  const [showSupermarkt, setShowSupermarkt] = useState(true);
  const [showCamperplaats, setShowCamperplaats] = useState(true);
  const [showLegenda, setShowLegenda] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) setShowLegenda(true);
  }, []);
  const [voorzieningenBusy, setVoorzieningenBusy] = useState(false);
  const [scrollZoom, setScrollZoom] = useState(false);

  const voorzieningen = useMemo<Reisvoorziening[]>(
    () => parseReisvoorzieningen(reisvoorzieningen),
    [reisvoorzieningen]
  );

  const laadReisvoorzieningen = async () => {
    if (voorzieningenBusy) return;
    setVoorzieningenBusy(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'genereer_reisvoorzieningen',
          dagPlanningsLijst: dagLijst,
          bestemming,
          vertrekLocatie: vertrek,
          landen,
        }),
      });
      const data = await res.json();
      const nieuw = parseReisvoorzieningen(data?.reisvoorzieningen);
      if (nieuw.length > 0 && onReisvoorzieningenChange) {
        await onReisvoorzieningenChange(nieuw);
        setToast(`ReX vond ${nieuw.length} voorzieningen langs de route`);
      } else if (nieuw.length === 0) {
        setToast('Geen voorzieningen gevonden langs de route');
      }
    } catch {
      setToast('Kon voorzieningen niet laden');
    } finally {
      setVoorzieningenBusy(false);
    }
  };

  const zichtbareVoorzieningen = useMemo(
    () =>
      voorzieningen.filter((v) =>
        v.type === 'ferry'
          ? showFerry
          : v.type === 'tankstation'
          ? showTankstation
          : v.type === 'supermarkt'
          ? showSupermarkt
          : v.type === 'camping'
          ? true
          : v.type === 'camperplaats'
          ? showCamperplaats
          : true
      ),
    [voorzieningen, showFerry, showTankstation, showSupermarkt, showCamperplaats]
  );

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
      const isLaatsteDag = idx === dagLijst.length - 1;
      const camping = isLaatsteDag ? null : (dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie);
      const campingNaam =
        (camping && typeof camping === 'object'
          ? camping.naam || camping.name || camping.titel || camping.title
          : typeof camping === 'string'
          ? camping
          : '') || '';

      if (campingNaam) {
        const campingPlaats = camping && typeof camping === 'object' ? camping.plaats || camping.regio : '';
        list.push({
          key: `camping-${idx}`,
          kind: 'camping',
          dayIdx: idx,
          label: campingNaam,
          query: `${campingNaam} ${campingPlaats || bestemming}`,
          coords: pickCoords(camping) || pickCoords(dag),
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

  // Sorteer highlights: gepland (op dagnummer) eerst, daarna niet-gepland op naam.
  const highlightsGesorteerd = useMemo(() => {
    return [...highlightsResolved].sort((a, b) => {
      const da = planned[a.key];
      const db = planned[b.key];
      const pa = da !== undefined ? 0 : 1;
      const pb = db !== undefined ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (da !== undefined && db !== undefined && da !== db) return da - db;
      return a.naam.localeCompare(b.naam, 'nl');
    });
  }, [highlightsResolved, planned]);

  const dayLabels = useMemo(() => dagLijst.map((d, i) => dagLabel(d, i)), [dagLijst]);

  addRef.current = (h, dayIdx) => {
    setAdded((prev) => ({ ...prev, [h.key]: dayIdx }));
    onAddHighlight?.(dayIdx, h.raw);
    setToast(`${h.naam} toegevoegd aan ${dayLabels[dayIdx] ?? `Dag ${dayIdx + 1}`}`);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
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

    const map = L.map(mapRef.current, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      zoomAnimation: true,
      inertia: true,
    }).setView(destFallback, 6);
    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);
    setMapReady(true);

    // Houd de kaartgrootte synchroon met de container (voorkomt wegvallende tegelstukken).
    const invalidate = () => map.invalidateSize();
    const t1 = setTimeout(invalidate, 120);
    const t2 = setTimeout(invalidate, 450);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapRef.current) {
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(mapRef.current);
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ro?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leafletLoaded]);

  /* ---------- Tegels (kaart / satelliet) ---------- */
  useEffect(() => {
    if (!mapReady) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);

    let tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    if (kaartStijl === 'satellite') {
      tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    }
    tileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [mapReady, kaartStijl]);

  /* ---------- Scroll-zoom aan/uit (standaard uit zodat de pagina scrolt) ---------- */
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (scrollZoom) {
      map.scrollWheelZoom?.enable?.();
    } else {
      map.scrollWheelZoom?.disable?.();
    }
  }, [scrollZoom, mapReady]);

  /* ---------- Route, campings en highlights tekenen ---------- */
  useEffect(() => {
    if (!mapReady) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    group.clearLayers();
    markerRefs.current = {};

    const markerIcons = {
      home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M9.5 20v-6h5v6"/></svg>',
      destination: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z"/></svg>',
      tent: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 20 9-16 9 16H3Z"/><path d="m9 20 3-9 3 9"/><path d="M12 4v7"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
      star: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z"/></svg>',
      fuel: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h12"/><path d="M4 3h9a2 2 0 0 1 2 2v16H4V5a2 2 0 0 1 2-2Z"/><path d="M4 9h11"/><path d="M15 7h2.5a2 2 0 0 1 2 2v7a2 2 0 0 0 2 2 2 2 0 0 0 2-2v-6l-2.5-2.5"/></svg>',
      grocery: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h2.2l2.2 12.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H5"/></svg>',
      ferry: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"/><path d="M6 14 4 18V9a2 2 0 0 1 2-2h9"/><path d="M15 6v8H4"/><path d="M15 9h3l2 3"/></svg>',
      moon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    };

    /* Premium map-pin: gradient bol met lichte highlight en puntje */
    const premiumMarker = (
      bg: string,
      content: string,
      size = 34,
      border = '#fff',
      glow = 'rgba(11,39,53,0.35)',
      foreground = '#fff'
    ) => {
      const tail = Math.round(size * 0.42);
      const total = size + tail;
      return L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="position:relative;width:${size}px;height:${total}px;">
            <div style="position:absolute;left:50%;top:${Math.round(size - tail * 0.28)}px;transform:translateX(-50%);width:0;height:0;border-left:${Math.round(tail * 0.6)}px solid transparent;border-right:${Math.round(tail * 0.6)}px solid transparent;border-top:${tail}px solid ${adjustColor(bg, -14)};filter:drop-shadow(0 5px 5px ${glow});"></div>
            <div style="position:absolute;left:0;top:0;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle at 50% 30%, ${adjustColor(bg, 22)}, ${bg} 58%, ${adjustColor(bg, -20)} 100%);color:${foreground};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${Math.round(size * 0.44)}px;border:2.5px solid ${border};box-shadow:0 8px 18px ${glow}, inset 0 1px 1px rgba(255,255,255,0.5);">
              ${content}
            </div>
          </div>`,
        iconSize: [size, total],
        iconAnchor: [size / 2, total],
        popupAnchor: [0, -total + 4],
      });
    };

    const startMarker = () => premiumMarker('#0B2735', markerIcons.home, 36, '#F4F6F7');
    const destMarker = () => premiumMarker('#0B2735', markerIcons.destination, 36, '#F4F6F7');
    const campingMarker = () => premiumMarker('#10B981', markerIcons.tent, 34, '#F4F6F7');
    const dayMarker = (n: number) => premiumMarker('#0B7A7B', String(n), 32, '#F4F6F7');
    const highlightPlannedMarker = (dag?: number) =>
      premiumMarker(
        '#059669',
        `${markerIcons.star}${dag !== undefined ? `<span style="position:absolute;top:-7px;right:-7px;min-width:16px;height:16px;padding:0 4px;border-radius:9999px;background:#0B2735;color:#fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,0.3);">${dag}</span>` : ''}`,
        30,
        '#F4F6F7'
      );
    const highlightAvailableMarker = () => premiumMarker('#D6A23A', markerIcons.star, 30, '#F4F6F7', 'rgba(0,0,0,0.35)', '#0B2735');
    const tankstationMarker = () => premiumMarker('#DC2626', markerIcons.fuel, 30, '#F4F6F7');
    const supermarktMarker = () => premiumMarker('#7C3AED', markerIcons.grocery, 30, '#F4F6F7');
    const ferryMarker = () => premiumMarker('#0891B2', markerIcons.ferry, 32, '#F4F6F7');
    const campingSuggestieMarker = () => premiumMarker('#0E7490', markerIcons.tent, 30, '#F4F6F7');
    const camperplaatsMarker = () => premiumMarker('#16A34A', markerIcons.moon, 30, '#F4F6F7');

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
      // Bestemming krijgt geen marker op de kaart (wel gebruikt voor de route).
      if (s.kind === 'dest') return;
      let icon;
      let popup = '';
      if (s.kind === 'start') {
        icon = startMarker();
        popup = `<b style="color:#0B2735">Start:</b> ${esc(s.label)}`;
      } else if (s.kind === 'camping') {
        icon = campingMarker();
        const camping = (s.raw && typeof s.raw === 'object') ? s.raw : {};
        const dag = dagLijst[s.dayIdx ?? 0] || {};
        const campingNaam = s.label || camping.naam || 'Camping';
        const campingPlaats = camping.plaats || camping.regio || dag.eindpunt || '';
        const kenmerk = String(camping.kenmerk || '').trim();
        const nachten = dag.aantalNachten;
        const campingFoto = camping.foto || 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85';
        const kenmerkChips = kenmerk
          ? kenmerk
              .split(/•|\||,/)
              .map((t: string) => t.trim())
              .filter(Boolean)
              .slice(0, 5)
              .map(
                (t: string) =>
                  `<span style="display:inline-block;background:#ECFDF5;color:#065F46;font-weight:700;font-size:10px;padding:2px 7px;border-radius:9999px;margin:3px 4px 0 0;">${esc(t)}</span>`
              )
              .join('')
          : '';
        const acsiLink = camping.affiliateUrl
          ? `<a href="${esc(camping.affiliateUrl)}" target="_blank" rel="noreferrer" style="display:inline-block;background:#0B7A7B;color:#fff;font-weight:800;font-size:11px;padding:6px 10px;border-radius:8px;text-decoration:none;">Bekijk camping ↗</a>`
          : '';
        popup = `<div style="font-family:inherit;font-size:12px;min-width:230px;max-width:275px;">
            <img src="${esc(campingFoto)}" alt="${esc(campingNaam)}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85'" style="width:100%;height:108px;object-fit:cover;border-radius:10px;margin-bottom:8px;" />
            <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.05em;color:#0B7A7B;">
              ${esc(dayLabels[s.dayIdx ?? 0] || 'Overnachting')}${typeof nachten === 'number' ? ` · ${nachten} ${nachten === 1 ? 'nacht' : 'nachten'}` : ''}
            </div>
            <div style="font-weight:800;font-size:13px;color:#0B2735;margin-top:2px;line-height:1.2;">${esc(campingNaam)}</div>
            ${campingPlaats ? `<div style="color:#4B5563;font-size:11px;margin-top:3px;">📍 ${esc(campingPlaats)}</div>` : ''}
            ${kenmerkChips ? `<div style="margin-top:6px;">${kenmerkChips}</div>` : ''}
            <div style="display:flex;align-items:center;gap:8px;margin-top:9px;flex-wrap:wrap;">
              ${acsiLink}
              <a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(campingNaam + ' ' + campingPlaats)}" target="_blank" rel="noreferrer" style="display:inline-block;background:#0B2735;color:#fff;font-weight:800;font-size:11px;padding:6px 10px;border-radius:8px;text-decoration:none;">Navigeer ↗</a>
            </div>
          </div>`;
      } else {
        const isLaatsteDag = (s.dayIdx ?? -1) === dagLijst.length - 1;
        icon = isLaatsteDag
          ? premiumMarker('#0B7A7B', markerIcons.home, 32, '#F4F6F7')
          : dayMarker(s.dayIdx ?? 0);
        popup = `<b style="color:#0B2735">${esc(dayLabels[s.dayIdx ?? 0])}</b><br><span style="color:#4B5563;font-size:11px;">${esc(s.label)}</span>`;
      }
      const m = L.marker(s.pos, { icon }).addTo(group).bindPopup(popup).bindTooltip(esc(s.label), { direction: 'top', offset: [0, -12] });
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
      const icon = isPlanned ? highlightPlannedMarker(plannedDay !== undefined ? plannedDay + 1 : undefined) : highlightAvailableMarker();

      const el = document.createElement('div');
      el.style.minWidth = '260px';
      el.style.maxWidth = '310px';
      const options = dayLabels
        .map(
          (l, i) =>
            `<option value="${i}" ${i === (plannedDay ?? 0) ? 'selected' : ''}>${esc(l)}</option>`
        )
        .join('');
      const highlightImg = h.raw?.foto || fallbackImage(h.naam, 400, 375);
      const highlightFallback = fallbackImage(h.naam, 400, 375);
      el.innerHTML = `
        <div style="font-family: inherit; font-size:12px;">
          <div style="display:flex; gap:10px; align-items:flex-start; margin-bottom:8px;">
            <img src="${highlightImg}" onerror="this.onerror=null;this.src='${highlightFallback}'" style="width:80px; height:75px; object-fit:cover; border-radius:10px; shrink-0; box-shadow:0 1px 3px rgba(0,0,0,0.1);" alt="${esc(h.naam)}" />
            <div style="flex:1; min-width:0;">
              <div style="font-weight:800; font-size:13px; color:#0B2735; line-height:1.2;">${esc(h.naam)}</div>
              <div style="font-size:10px; font-weight:700; color:#0B7A7B; margin-top:2px;">${esc(h.raw?.categorie || 'Bezienswaardigheid')}</div>
              <div style="margin-top:4px;">
                <span style="display:inline-block; font-size:11px; font-weight:800; padding:2px 8px; border-radius:9999px; ${isPlanned ? 'background:#DCFCE7; color:#166534;' : 'background:#FEF3C7; color:#92400E;'}">
                  ${isPlanned ? `★ Gepland in ${esc(dayLabels[plannedDay] || `Dag ${plannedDay + 1}`)}` : '★ Voeg toe aan een dag'}
                </span>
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

      const m = L.marker(h.pos, { icon }).addTo(group).bindPopup(el).bindTooltip(esc(h.naam), { direction: 'top', offset: [0, -12] });
      markerRefs.current[`hl-${h.key}`] = m;
    });

    // AI routevoorzieningen: ferry / tankstation / supermarkt (per laag te verbergen)
    zichtbareVoorzieningen.forEach((v) => {
      const icon =
        v.type === 'tankstation'
          ? tankstationMarker()
          : v.type === 'supermarkt'
          ? supermarktMarker()
          : v.type === 'camping'
          ? campingSuggestieMarker()
          : v.type === 'camperplaats'
          ? camperplaatsMarker()
          : ferryMarker();
      const kleur =
        v.type === 'tankstation'
          ? '#DC2626'
          : v.type === 'supermarkt'
          ? '#7C3AED'
          : v.type === 'camping'
          ? '#0E7490'
          : v.type === 'camperplaats'
          ? '#16A34A'
          : '#0891B2';
      const label =
        v.type === 'tankstation'
          ? 'Tankstation'
          : v.type === 'supermarkt'
          ? 'Supermarkt'
          : v.type === 'camping'
          ? 'Camping (suggestie)'
          : v.type === 'camperplaats'
          ? (v.gratis ? 'Gratis camperplaats' : 'Camperplaats')
          : 'Ferry';
      const dag = typeof v.aanbevolenDag === 'number' && dayLabels[v.aanbevolenDag - 1]
        ? `<div style="color:#4B5563;font-size:11px;margin-top:3px;">${esc(dayLabels[v.aanbevolenDag - 1])}</div>`
        : '';
      const boekLink = v.type === 'ferry'
        ? `<a href="https://www.google.com/search?q=${encodeURIComponent('veerboot boeken ' + v.naam + ' ' + (v.plaats || ''))}" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:6px;margin-right:12px;background:#0891B2;color:#fff;font-weight:800;font-size:11px;padding:5px 9px;border-radius:8px;">Boek online ↗</a>`
        : '';
      const isKamperen = v.type === 'camping' || v.type === 'camperplaats';
      const kampeerFoto = isKamperen ? 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85' : '';
      const popup = `<div style="font-family:inherit;font-size:12px;min-width:210px;max-width:270px;">
          ${isKamperen ? `<img src="${esc(kampeerFoto)}" alt="${esc(v.naam)}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85'" style="width:100%;height:96px;object-fit:cover;border-radius:10px;margin-bottom:7px;" />` : ''}
          <b style="color:#0B2735;font-size:13px;">${esc(v.naam)}</b>
          <div style="color:${kleur};font-weight:800;font-size:10px;text-transform:uppercase;letter-spacing:0.04em;margin-top:1px;">${label}${v.gratis ? ' · Gratis' : ''}</div>
          ${v.plaats ? `<div style="color:#4B5563;font-size:11px;margin-top:2px;">📍 ${esc(v.plaats)}</div>` : ''}
          ${v.beschrijving ? `<div style="color:#4B5563;font-size:11px;line-height:1.35;margin-top:4px;">${esc(v.beschrijving)}</div>` : ''}
          ${dag}
          <div style="margin-top:7px;display:flex;align-items:center;flex-wrap:wrap;gap:8px;">
            ${boekLink}
            ${
              isKamperen
                ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(v.naam + ' ' + (v.plaats || ''))}" target="_blank" rel="noreferrer" style="display:inline-block;background:#0B2735;color:#fff;font-weight:800;font-size:11px;padding:6px 10px;border-radius:8px;text-decoration:none;">Navigeer ↗</a>`
                : `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.naam + ' ' + (v.plaats || ''))}" target="_blank" rel="noreferrer" style="color:#0B7A7B;font-weight:700;font-size:11px;">Open in Maps ↗</a>`
            }
          </div>
        </div>`;
      const m = L.marker([v.lat, v.lng], { icon }).addTo(group).bindPopup(popup).bindTooltip(esc(v.naam), { direction: 'top', offset: [0, -12] });
      markerRefs.current[`rv-${v.id}`] = m;
    });

    // Eenmalig inzoomen op de route zodra die verandert
    if (routePoints.length > 1 && lastFitKeyRef.current !== routeKey) {
      lastFitKeyRef.current = routeKey;
      map.fitBounds(L.latLngBounds(routePoints), { padding: [40, 40] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, routeLine, stopsResolved, highlightsResolved, planned, dayLabels, zichtbareVoorzieningen]);

  /* ---------- Acties ---------- */
  const focusMarker = (markerKey: string, pos: LatLng | null) => {
    const map = mapInstanceRef.current;
    if (!map || !pos) return;
    map.flyTo(pos, Math.max(map.getZoom(), 10), { duration: 0.8 });
    Object.values(markerRefs.current).forEach((mk: any) => {
      mk?.getElement?.()?.classList?.remove('marker-pulse');
    });
    const m = markerRefs.current[markerKey];
    if (m) {
      (m as any).getElement?.()?.classList?.add('marker-pulse');
      setTimeout(() => m.openPopup(), 850);
    }
  };

  // Toont een stop op de kaart; zoekt de locatie alsnog op als die nog ontbreekt.
  const focusStop = async (markerKey: string, pos: LatLng | null, query: string) => {
    if (pos) {
      focusMarker(markerKey, pos);
      return;
    }
    const q = (query || '').trim();
    if (!q) {
      setToast('Locatie van deze stop is niet gevonden');
      return;
    }
    setToast('Locatie zoeken…');
    const coords = await geocode(q);
    if (coords) {
      setCoordsMap((prev) => ({ ...prev, [q]: coords }));
      // Wacht tot de marker gerenderd is en focus dan.
      setTimeout(() => focusMarker(markerKey, coords), 350);
    } else {
      setToast('Locatie van deze stop is niet gevonden');
    }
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
  const onGeplandeCampings = voorzieningen.filter(
    (v) => v.type === 'camping' && !campingStops.some((c) => c.label.toLowerCase() === v.naam.toLowerCase())
  );

  /* ---------- Render ---------- */
  if (variant === 'dashboard') {
    return (
      <div className="relative isolate w-full h-[420px] sm:h-[540px] lg:h-[82vh] lg:min-h-[700px] lg:max-h-[1050px] rounded-xl overflow-hidden border border-white/20 shadow-xl bg-[#E5E9EC]">
        <div ref={mapRef} className="w-full h-full z-0" />

        {/* Top Left: gecombineerde balk (kaartstijl + legenda) */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-[400] w-[210px] sm:w-[248px] max-w-[62vw] sm:max-w-[70vw] pointer-events-auto">
            <div className="bg-white/75 backdrop-blur-md rounded-2xl shadow-lg border border-gray-200 text-[11px] font-bold text-[#0B2735] overflow-hidden">
            <div className="flex items-center justify-between gap-2 p-1.5">
              <div className="flex items-center bg-gray-100/80 rounded-lg p-0.5">
                {(['kaart', 'satellite'] as const).map((stijl) => (
                  <button
                    key={stijl}
                    type="button"
                    onClick={() => setKaartStijl(stijl)}
                    className={`px-2.5 py-1 rounded-md transition text-[11px] font-bold ${
                      kaartStijl === stijl ? 'bg-[#0B7A7B] text-white shadow-xs' : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    {stijl === 'kaart' ? 'Kaart' : 'Satelliet'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowLegenda((v) => !v)}
                aria-expanded={showLegenda}
                className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#0B2735] px-1.5 py-1 rounded-md hover:bg-gray-100 transition"
              >
                <PremiumDashboardIcon icon={Layers} tone="teal" size="2xs" /> Legenda
                <span className="text-gray-400">{showLegenda ? '▾' : '▸'}</span>
              </button>
            </div>

            {showLegenda && (
              <div className="p-2.5 border-t border-gray-100 max-h-[34dvh] sm:max-h-[60vh] overflow-y-auto">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 px-1 py-1 font-bold text-[#0B2735]">
                    <span className="w-4 h-4 rounded-md bg-[#0B7A7B] text-white flex items-center justify-center">
                      <Route className="w-2.5 h-2.5" />
                    </span>
                    Reis &amp; route
                  </div>
                </div>

                <div className="border-t border-gray-100 mt-1.5 pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setShowTankstation((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showTankstation ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showTankstation ? 'Tankstations verbergen' : 'Tankstations tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-[#DC2626] text-white' : 'bg-gray-200 text-gray-400'}`}>
                        <Fuel className="w-2.5 h-2.5" />
                      </span>
                      Tankstations
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'tankstation').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSupermarkt((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showSupermarkt ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showSupermarkt ? 'Supermarkten verbergen' : 'Supermarkten tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-[#7C3AED] text-white' : 'bg-gray-200 text-gray-400'}`}>
                        <ShoppingCart className="w-2.5 h-2.5" />
                      </span>
                      Supermarkten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'supermarkt').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFerry((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showFerry ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showFerry ? 'Ferries verbergen' : 'Ferries tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-[#0891B2] text-white' : 'bg-gray-200 text-gray-400'}`}>
                        <Ship className="w-2.5 h-2.5" />
                      </span>
                      Ferries
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'ferry').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCamperplaats((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showCamperplaats ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showCamperplaats ? 'Gratis camperplaatsen verbergen' : 'Gratis camperplaatsen tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-[#16A34A] text-white' : 'bg-gray-200 text-gray-400'}`}>
                        <Caravan className="w-2.5 h-2.5" />
                      </span>
                      Gratis overnachten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={laadReisvoorzieningen}
                    disabled={voorzieningenBusy}
                    className="mt-1 w-full bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] border border-teal-200 rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <PremiumDashboardIcon icon={Sparkles} tone="teal" size="2xs" />
                    {voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
                  </button>
                </div>

                {/* Campings: gepland (groen) + suggesties (teal) — gespiegeld aan de kaart */}
                <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Campings</span>
                    <span className="text-[10px] text-gray-400 font-bold">
                      {campingStops.length + onGeplandeCampings.length}
                    </span>
                  </div>
                  <div className="max-h-[100px] sm:max-h-[220px] overflow-y-auto space-y-0.5 pr-0.5">
                    {campingStops.length === 0 && onGeplandeCampings.length === 0 && (
                      <p className="text-[10px] text-gray-400 px-1">Geen campings gevonden.</p>
                    )}
                    {campingStops.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => focusStop(c.key, c.pos, c.query)}
                        className={`w-full flex items-center gap-2 px-1 py-1 rounded-md text-left transition cursor-pointer ${c.pos ? 'hover:bg-gray-50' : 'opacity-90'}`}
                        title={c.pos ? 'Gepland — klik om te tonen' : 'Gepland — klik om de locatie te zoeken'}
                      >
                        <span className="w-4 h-4 shrink-0 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Tent className="w-2.5 h-2.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[10px] font-bold text-[#0B2735]">{c.label}</span>
                          <span className="block text-[9px] font-bold text-emerald-700">
                            {c.dayIdx !== undefined
                              ? `Gepland · ${dayLabels[c.dayIdx] || `Dag ${c.dayIdx + 1}`}`
                              : 'Gepland'}
                          </span>
                        </span>
                      </button>
                    ))}
                    {onGeplandeCampings.map((v) => {
                      const vPos: LatLng | null = typeof v.lat === 'number' && typeof v.lng === 'number' ? [v.lat, v.lng] : null;
                      const vQuery = `${v.naam} ${v.plaats || bestemming}`;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => focusStop(`rv-${v.id}`, vPos, vQuery)}
                          className="w-full flex items-center gap-2 px-1 py-1 rounded-md text-left hover:bg-gray-50 transition cursor-pointer"
                          title="Suggestie — klik om te tonen"
                        >
                          <span className="w-4 h-4 shrink-0 rounded-full bg-[#0E7490] text-white flex items-center justify-center">
                            <Tent className="w-2.5 h-2.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[10px] font-bold text-[#0B2735]">{v.naam}</span>
                            <span className="block text-[9px] font-bold text-cyan-700">
                              Suggestie
                              {typeof v.aanbevolenDag === 'number' && dayLabels[v.aanbevolenDag - 1]
                                ? ` · ${dayLabels[v.aanbevolenDag - 1]}`
                                : v.plaats
                                  ? ` · ${v.plaats}`
                                  : ''}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Highlights: gepland vs. niet gepland */}
                <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Highlights</span>
                    <span className="text-[10px] text-gray-400 font-bold">{highlightsResolved.length}</span>
                  </div>
                  <div className="max-h-[180px] overflow-y-auto space-y-0.5 pr-0.5">
                    {highlightsResolved.length === 0 && (
                      <p className="text-[10px] text-gray-400 px-1">Geen highlights gevonden.</p>
                    )}
                    {highlightsGesorteerd.map((h) => {
                      const dayIdx = planned[h.key];
                      const isPlanned = dayIdx !== undefined;
                      return (
                        <button
                          key={h.key}
                          type="button"
                          disabled={!h.pos}
                          onClick={() => focusMarker(`hl-${h.key}`, h.pos)}
                          className="w-full flex items-center gap-2 px-1 py-1 rounded-md hover:bg-gray-50 text-left disabled:opacity-50 transition"
                        >
                          <span className={`w-4 h-4 shrink-0 rounded-full flex items-center justify-center ${isPlanned ? 'bg-emerald-600 text-white' : 'bg-[#D6A23A] text-[#0B2735]'}`}>
                            <Star className="w-2.5 h-2.5 fill-current" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[10px] font-bold text-[#0B2735]">{h.naam}</span>
                            <span className={`block text-[9px] font-bold ${isPlanned ? 'text-emerald-700' : 'text-amber-700'}`}>
                              {isPlanned ? `Gepland in ${dayLabels[dayIdx] || `Dag ${dayIdx + 1}`}` : 'Nog niet gepland'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Right: Zoom controls and Fullscreen */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col items-center gap-2 pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-gray-200 flex flex-col overflow-hidden text-sm font-bold text-gray-700">
            <button 
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()} 
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 transition border-b border-gray-150"
              aria-label="Inzoomen"
              title="Inzoomen"
            >
              <PremiumDashboardIcon icon={ZoomIn} tone="ink" size="2xs" />
            </button>
            <button 
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()} 
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 transition"
              aria-label="Uitzoomen"
              title="Uitzoomen"
            >
              <PremiumDashboardIcon icon={ZoomOut} tone="ink" size="2xs" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setScrollZoom((v) => !v)}
            className={`w-8 h-8 backdrop-blur-md rounded-xl shadow-md border flex items-center justify-center transition cursor-pointer ${scrollZoom ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-white/95 text-gray-700 border-gray-200 hover:bg-gray-100'}`}
            aria-label="Scroll om te zoomen aan/uit"
            title={scrollZoom ? 'Scroll om te zoomen: aan (klik om uit te zetten)' : 'Scroll om te zoomen: uit (klik om aan te zetten)'}
          >
            <Mouse className="w-4 h-4" />
          </button>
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
            aria-label="Volledig scherm"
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
          {(['kaart', 'satellite'] as const).map((stijl) => (
            <button
              key={stijl}
              onClick={() => setKaartStijl(stijl)}
              className={`px-3 py-1.5 rounded-lg transition ${
                kaartStijl === stijl ? 'bg-[#0B7A7B] text-white shadow' : 'text-gray-300 hover:text-white'
              }`}
            >
              {stijl === 'kaart' ? 'Kaart' : 'Satelliet'}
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

        {/* Legenda — Premium */}
        <aside className="bg-gradient-to-b from-[#0E2931]/75 to-[#0B2735]/75 border border-white/15 rounded-2xl text-xs max-h-[460px] overflow-y-auto font-sans shadow-xl">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 sticky top-0 bg-[#0E2931]/75 backdrop-blur z-10">
            <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[#D6A23A]">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <p className="font-extrabold text-[11px] text-white">Legenda</p>
              <p className="text-[9px] text-gray-400">{vertrek || 'Start'} → {bestemming || 'Bestemming'}</p>
            </div>
          </div>

          <div className="p-3 space-y-3">
            <section className="p-3 rounded-xl bg-white/5 border border-white/10">
              <p className="font-extrabold text-[10px] text-[#D6A23A] uppercase tracking-wider mb-3">Route</p>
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

            <section className="p-3 rounded-xl bg-white/5 border border-white/10">
              <p className="font-extrabold text-[10px] text-emerald-300 uppercase tracking-wider mb-3 flex items-center gap-1">
                <Tent className="w-3.5 h-3.5" /> Geselecteerde campings ({campingStops.length})
              </p>
              {campingStops.length === 0 && <p className="text-gray-400 text-[10px]">Nog geen campings geselecteerd.</p>}
              <ul className="space-y-1.5">
                {campingStops.map((s) => (
                  <li key={s.key}>
                    <button
                      onClick={() => focusStop(s.key, s.pos, s.query)}
                      className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5 cursor-pointer"
                    >
                      <PremiumDashboardIcon icon={Tent} tone="emerald" size="xs" />
                      <span className="min-w-0">
                        <span className="block font-bold truncate text-[10px]">{s.label}</span>
                        <span className="block text-[9px] text-gray-400">{s.dayIdx !== undefined ? dayLabels[s.dayIdx] : ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="p-3 rounded-xl bg-white/5 border border-white/10">
              <p className="font-extrabold text-[10px] text-amber-200 uppercase tracking-wider mb-3 flex items-center gap-1">
                <Star className="w-3.5 h-3.5" /> Highlights in de regio ({highlights.length})
              </p>
              {highlights.length === 0 && <p className="text-gray-400 text-[10px]">Geen highlights beschikbaar.</p>}
              <ul className="space-y-1.5">
                {highlightsGesorteerd.map((h) => {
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
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${
                            isPlanned ? 'bg-emerald-600 text-white' : 'bg-[#D6A23A] text-[#0B2735]'
                          }`}
                        >
                          <Star className="w-3 h-3 fill-current" />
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

            <section className="p-3 rounded-xl bg-white/5 border border-white/10">
              <p className="font-extrabold text-[10px] text-[#D6A23A] uppercase tracking-wider mb-2">Lagen</p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setShowTankstation((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showTankstation ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-[#DC2626] text-white' : 'bg-white/10 text-gray-400'}`}>
                      <Fuel className="w-2.5 h-2.5" />
                    </span>
                    Tankstations
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'tankstation').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSupermarkt((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showSupermarkt ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-[#7C3AED] text-white' : 'bg-white/10 text-gray-400'}`}>
                      <ShoppingCart className="w-2.5 h-2.5" />
                    </span>
                    Supermarkten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'supermarkt').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFerry((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showFerry ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-[#0891B2] text-white' : 'bg-white/10 text-gray-400'}`}>
                      <Ship className="w-2.5 h-2.5" />
                    </span>
                    Ferries
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'ferry').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCamperplaats((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showCamperplaats ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-gray-400'}`}>
                      <Caravan className="w-2.5 h-2.5" />
                    </span>
                    Gratis overnachten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                </button>
                <button
                  type="button"
                  onClick={laadReisvoorzieningen}
                  disabled={voorzieningenBusy}
                  className="mt-1 w-full bg-white/10 hover:bg-white/20 text-white rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 border border-white/15"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
                </button>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}
