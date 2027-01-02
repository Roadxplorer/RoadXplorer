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
  Droplets,
  Bath,
  Route,
  Caravan,
  BedDouble,
  Mouse,
  Eye,
  EyeOff,
  ChevronDown,
  AlertTriangle,
  Settings as SettingsIcon
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import PremiumDashboardIcon from './premium-dashboard-icon';
import { getCampingLinks } from '@/lib/campinglinks';
import { bepaalVerblijfType, isHotelVerblijf, verblijfTypeLabel, type VerblijfType } from '@/lib/verblijf';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { fallbackImage } from './destination-images';
import { parseReisvoorzieningen, type Reisvoorziening, type ReisvoorzieningType } from '../reisvoorzieningen';
import { isGeplandeFerry, maakFerryHints } from '../ferry-match';
import { normaliseerHighlightCategorie } from '../highlight-categorie';
import { normaliseerVeiligeFotoUrl, proxyBeeldUrl } from '@/lib/veilige-media';
import type { RouteVoertuigContext } from '@/lib/route-voertuig';
import NavigatieKeuzeModal, { useNavigatieVoorkeur, type NavigatieContext } from './navigatie-keuzemodal';
import {
  bouwNavigatieUrl,
  heeftVoertuigBeperkingen,
  navigatieAppInfo,
  voertuigAfmetingenSamenvatting,
  type NavigatieAppId,
  type NavigatieDoel,
  type NavigatiePunt,
} from '@/lib/navigatie-apps';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type LatLng = [number, number];

export interface InteractieveKaartProps {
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
  /** Voertuiggegevens voor de voertuiggeoptimaliseerde route (ORS/OSRM) */
  voertuig?: RouteVoertuigContext;
  /** Minimale profielcontext voor routevoorzieningen (voertuig, campings, landen). */
  reisProfiel?: {
    voertuigType?: string;
    reisStijl?: string;
    gekozenHuurVoertuig?: unknown;
    campingStrategie?: string;
    campingOvernachtingen?: boolean;
    multiCountryLijst?: unknown;
    bestemming?: string;
    [key: string]: unknown;
  };
  /** Bij een geopende opgeslagen reis: geen route-/geocode-API-calls. */
  /** Opgeslagen reis: gebruik bewaarde data en vul alleen ontbrekende onderdelen eenmalig aan. */
  isOpgeslagenReis?: boolean;
  /** ReX-knoppen/interacties uitschakelen (bijv. bij een voorbeeldreis). */
  rexUitgeschakeld?: boolean;
  /** Eerder opgeslagen routegeometrie uit de database. */
  opgeslagenRoute?: {
    source?: string | null;
    geometry?: [number, number][] | null;
    routeKey?: string;
    start?: [number, number] | null;
    dest?: [number, number] | null;
    voertuigSpecifiek?: boolean;
  } | null;
  onRouteCalculated?: (route: {
    source: string | null;
    geometry: [number, number][] | null;
    routeKey: string;
    start?: [number, number] | null;
    dest?: [number, number] | null;
    voertuigSpecifiek?: boolean;
  }) => void;
  onExportGpx?: () => void;
}

type StopKind = 'start' | 'camping' | 'verblijf' | 'dag' | 'dest';
type Kaartlaag = 'route' | 'overnachting' | 'camping' | 'highlight' | ReisvoorzieningType;

interface Stop {
  key: string;
  kind: StopKind;
  dayIdx?: number;
  label: string;
  query: string;
  coords: LatLng | null;
  raw?: any;
  verblijfType?: VerblijfType;
  alternatief?: boolean;
}

interface HighlightItem {
  key: string;
  naam: string;
  beschrijving?: string;
  query: string;
  coords: LatLng | null;
  pos?: LatLng | null;
  raw: any;
  dagIdx?: number;
  source?: 'algemeen' | 'dag';
  island?: boolean;
  ferryNodig?: boolean;
  ferryInfo?: string;
}

type MapLaagKey = 'geplandeHighlights' | 'nietGeplandeHighlights' | 'campings' | 'accommodaties';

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

const dagEindpuntCoords = (dag: any): LatLng | null => {
  const lat = num(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
  const lng = num(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
  return lat !== null && lng !== null ? [lat, lng] : null;
};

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
      const res = await fetch(`/api/geo?q=${encodeURIComponent(kandidaat)}`);
      if (!res.ok) continue;
      const data = await res.json();
      const coord = data?.coord;
      const result: LatLng | null = coord && Number.isFinite(Number(coord.lat)) && Number.isFinite(Number(coord.lng))
        ? [Number(coord.lat), Number(coord.lng)]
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
  voertuig,
  reisProfiel,
  rexUitgeschakeld = false,
  isOpgeslagenReis = false,
  opgeslagenRoute = null,
  onRouteCalculated,
  onExportGpx,
}: InteractieveKaartProps) {
  const voertuigSleutel = JSON.stringify(voertuig || {});
  const savedVoorzieningenVersieSleutel = `rx_voorzieningen_dataset_versie_v13:${String(bestemming || '').toLowerCase()}`;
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
  const [routeBezig, setRouteBezig] = useState(() => !(
    opgeslagenRoute
    && Array.isArray(opgeslagenRoute.geometry)
    && opgeslagenRoute.geometry.length > 1
  ));
  const [coordsMap, setCoordsMap] = useState<Record<string, LatLng | null>>({});
  const [routeLine, setRouteLine] = useState<LatLng[] | null>(() =>
    Array.isArray(opgeslagenRoute?.geometry) && opgeslagenRoute!.geometry!.length > 1
      ? (opgeslagenRoute!.geometry as LatLng[])
      : null
  );
  const [routeSource, setRouteSource] = useState<'ors' | 'osrm' | 'estimate' | null>(() =>
    opgeslagenRoute?.source === 'ors' || opgeslagenRoute?.source === 'osrm' || opgeslagenRoute?.source === 'estimate'
      ? opgeslagenRoute.source
      : null
  );
  const onRouteCalculatedRef = useRef(onRouteCalculated);
  onRouteCalculatedRef.current = onRouteCalculated;
  const osrmOpnieuwGeprobeerdRef = useRef<Set<string>>(new Set());
  const [routeVoertuigSpecifiek, setRouteVoertuigSpecifiek] = useState<boolean>(Boolean(opgeslagenRoute?.voertuigSpecifiek));
  const { standaard: navStandaard, wijzigStandaard: wijzigNavStandaard } = useNavigatieVoorkeur();
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalModus, setNavModalModus] = useState<'keuze' | 'instellingen'>('keuze');
  const [navContext, setNavContext] = useState<NavigatieContext | null>(null);
  const openStopNavigatieRef = useRef<(punt: NavigatiePunt) => void>(() => {});
  const [added, setAdded] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);

  // OSM-routevoorzieningen (tankstations, supermarkten, ferries).
  // Standaard zichtbaar; de gebruiker kan ze per laag verbergen.
  const [showFerry, setShowFerry] = useState(true);
  const [showTankstation, setShowTankstation] = useState(true);
  const [showSupermarkt, setShowSupermarkt] = useState(true);
  const [showCamperplaats, setShowCamperplaats] = useState(true);
  const [showDumpstation, setShowDumpstation] = useState(true);
  const [showToilet, setShowToilet] = useState(true);
  const [showParkeerplaatsen, setShowParkeerplaatsen] = useState(true);
  const [showLegenda, setShowLegenda] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) setShowLegenda(true);
  }, []);
  const [voorzieningenBusy, setVoorzieningenBusy] = useState(false);
  const [scrollZoom, setScrollZoom] = useState(false);

  // Kaartlagen, individueel verborgen markers en dagfilter. Alleen markers en
  // legenda worden gefilterd; de routelijn blijft altijd de volledige reis.
  const [laagZichtbaar, setLaagZichtbaar] = useState<Record<MapLaagKey, boolean>>({
    geplandeHighlights: true,
    nietGeplandeHighlights: true,
    campings: true,
    accommodaties: true,
  });
  const [verborgenMarkers, setVerborgenMarkers] = useState<Record<string, boolean>>({});
  const [kaartDag, setKaartDag] = useState<'alle' | number>('alle');
  const [filtersHersteld, setFiltersHersteld] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('rx_kaart_filters');
      if (raw) {
        const opgeslagen = JSON.parse(raw);
        if (opgeslagen?.laagZichtbaar) {
          setLaagZichtbaar({
            geplandeHighlights: opgeslagen.laagZichtbaar.geplandeHighlights !== false,
            nietGeplandeHighlights: opgeslagen.laagZichtbaar.nietGeplandeHighlights !== false,
            campings: opgeslagen.laagZichtbaar.campings !== false,
            accommodaties: opgeslagen.laagZichtbaar.accommodaties !== false,
          });
        }
        if (opgeslagen?.verborgenMarkers && typeof opgeslagen.verborgenMarkers === 'object') {
          setVerborgenMarkers(opgeslagen.verborgenMarkers);
        }
      }
    } catch {
      /* localStorage niet beschikbaar */
    } finally {
      setFiltersHersteld(true);
    }
  }, []);

  useEffect(() => {
    if (!filtersHersteld) return;
    try {
      window.localStorage.setItem('rx_kaart_filters', JSON.stringify({ laagZichtbaar, verborgenMarkers }));
    } catch {
      /* localStorage niet beschikbaar */
    }
  }, [laagZichtbaar, verborgenMarkers, filtersHersteld]);

  const toggleMarkerVerborgen = (key: string) => {
    setVerborgenMarkers((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = true;
      return next;
    });
  };
  const toonAllesOpKaart = () => {
    setLaagZichtbaar({ geplandeHighlights: true, nietGeplandeHighlights: true, campings: true, accommodaties: true });
    setVerborgenMarkers({});
    setShowFerry(true);
    setShowTankstation(true);
    setShowSupermarkt(true);
    setShowCamperplaats(true);
    setShowDumpstation(true);
    setShowToilet(true);
    setShowParkeerplaatsen(true);
    setKaartDag('alle');
  };
  const verbergAllesOpKaart = () => {
    setLaagZichtbaar({ geplandeHighlights: false, nietGeplandeHighlights: false, campings: false, accommodaties: false });
    setShowFerry(false);
    setShowTankstation(false);
    setShowSupermarkt(false);
    setShowCamperplaats(false);
    setShowDumpstation(false);
    setShowToilet(false);
    setShowParkeerplaatsen(false);
  };
  const alleVoorzieningenZichtbaar = showFerry && showTankstation && showSupermarkt && showCamperplaats && showDumpstation && showToilet && showParkeerplaatsen;
  const toggleAlleVoorzieningen = () => {
    const doel = !alleVoorzieningenZichtbaar;
    setShowFerry(doel);
    setShowTankstation(doel);
    setShowSupermarkt(doel);
    setShowCamperplaats(doel);
    setShowDumpstation(doel);
    setShowToilet(doel);
    setShowParkeerplaatsen(doel);
  };

  const voorzieningen = useMemo<Reisvoorziening[]>(() => {
    const parsed = parseReisvoorzieningen(reisvoorzieningen);
    const vLat = num(reisProfiel?.vertrekLat);
    const vLng = num(reisProfiel?.vertrekLng);
    if (vLat === null || vLng === null) return parsed;
    const afstandKm = (lat: number, lng: number) => {
      const rad = (g: number) => (g * Math.PI) / 180;
      const dLat = rad(lat - vLat);
      const dLng = rad(lng - vLng);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(vLat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
      return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
    };
    return parsed.filter((v) => !(
      ['tankstation', 'supermarkt', 'toilet', 'camping', 'camperplaats'].includes(v.type)
      && afstandKm(v.lat, v.lng) < 25
    ));
  }, [reisvoorzieningen, reisProfiel?.vertrekLat, reisProfiel?.vertrekLng]);
  const geplandeFerryHints = useMemo(() => maakFerryHints(dagLijst), [dagLijst]);
  const ferryVoorzieningen = useMemo(
    () => voorzieningen.filter((v) => v.type === 'ferry' && isGeplandeFerry(v, geplandeFerryHints)),
    [voorzieningen, geplandeFerryHints]
  );
  const savedVoorzieningenCompleet = isOpgeslagenReis
    && voorzieningen.some((v) => v.type === 'tankstation')
    && voorzieningen.some((v) => v.type === 'supermarkt');
  const [savedVoorzieningenBijwerken, setSavedVoorzieningenBijwerken] = useState(() => {
    if (!isOpgeslagenReis || typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(savedVoorzieningenVersieSleutel) !== 'v13';
    } catch {
      return false;
    }
  });

  type LaadVoorzieningenOpties = {
    stil?: boolean;
    alleenPraktisch?: boolean;
    punten?: LatLng[];
  };

  const laadReisvoorzieningen = async (opties: LaadVoorzieningenOpties = {}) => {
    if (rexUitgeschakeld) {
      if (!opties.stil) setToast('ReX is niet beschikbaar bij voorbeeldreizen');
      return;
    }
    if (savedVoorzieningenCompleet && !savedVoorzieningenBijwerken) {
      if (!opties.stil) setToast('Deze opgeslagen reis gebruikt de bewaarde voorzieningen');
      return;
    }
    if (voorzieningenBusy) return;
    setVoorzieningenBusy(true);
    try {
      const bronPunten = opties.punten ?? routeLine ?? [];
      const stap = Math.max(1, Math.ceil(bronPunten.length / 300));
      const routeVoorApi = bronPunten.filter((_, i) => i % stap === 0 || i === bronPunten.length - 1);
      const maxPogingen = 4;
      let laatsteNieuw: ReturnType<typeof parseReisvoorzieningen> = [];
      let laatsteVolledig = false;
      for (let poging = 0; poging < maxPogingen; poging += 1) {
        if (poging > 0) await new Promise((resolve) => setTimeout(resolve, 900 * poging));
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
              ...(reisProfiel ? { profiel: { ...reisProfiel, bestemming: reisProfiel.bestemming || bestemming } } : {}),
              ...(routeVoorApi.length > 0 ? { routePunten: routeVoorApi } : {}),
              ...(opties.alleenPraktisch ? { alleenPraktisch: true } : {}),
            }),
          });
          if (!res.ok) continue;
          const data = await res.json();
          const nieuw = parseReisvoorzieningen(data?.reisvoorzieningen);
          const volledig = data?.volledig !== false;
          if (nieuw.length >= laatsteNieuw.length) laatsteNieuw = nieuw;
          if (volledig) {
            laatsteNieuw = nieuw;
            laatsteVolledig = true;
            break;
          }
          console.warn(`[voorzieningen] onvolledige respons (poging ${poging + 1}/${maxPogingen}): ${nieuw.length} items, groepen ${data?.gelukteGroepen ?? '?'}/${data?.totaalGroepen ?? '?'}`);
        } catch {
          /* volgende poging */
        }
      }
      if (laatsteNieuw.length === 0) {
        if (!opties.stil) setToast(laatsteVolledig ? 'Geen voorzieningen gevonden langs de route' : 'Voorzieningen konden nog niet volledig worden geladen. Probeer het zo opnieuw.');
        return;
      }
      const bestaand = parseReisvoorzieningen(reisvoorzieningen);
      const samen = opties.alleenPraktisch
        ? [
            ...bestaand.filter((v) => v.type === 'camping' || v.type === 'camperplaats'),
            ...laatsteNieuw,
          ]
        : laatsteNieuw;
      if (onReisvoorzieningenChange) {
        await onReisvoorzieningenChange(samen);
        if (laatsteVolledig) {
          if (savedVoorzieningenBijwerken) {
            try { window.localStorage.setItem(savedVoorzieningenVersieSleutel, 'v13'); } catch { /* ignore */ }
            setSavedVoorzieningenBijwerken(false);
          }
          if (!opties.stil) setToast(`ReX vond ${laatsteNieuw.length} voorzieningen langs de route`);
        } else if (!opties.stil) {
          setToast('Sommige voorzieningen konden nog niet worden geladen; probeer het later opnieuw.');
        }
      }
    } catch {
      if (!opties.stil) setToast('Kon voorzieningen niet laden');
    } finally {
      setVoorzieningenBusy(false);
    }
  };
  const laadReisvoorzieningenRef = useRef(laadReisvoorzieningen);
  laadReisvoorzieningenRef.current = laadReisvoorzieningen;
  const autoVoorzieningenRef = useRef('');

  const zichtbareVoorzieningen = useMemo(
    () =>
      voorzieningen.filter((v) => {
        if (v.type === 'ferry' && (!showFerry || !isGeplandeFerry(v, geplandeFerryHints))) return false;
        if (v.type === 'tankstation' && !showTankstation) return false;
        if (v.type === 'supermarkt' && !showSupermarkt) return false;
        if (v.type === 'dumpstation' && !showDumpstation) return false;
        if (v.type === 'toilet' && !showToilet) return false;
        if (v.type === 'parkeerplaats' && !showParkeerplaatsen) return false;
        if ((v.type === 'camping' || v.type === 'camperplaats') && !laagZichtbaar.campings) return false;
        if (v.type === 'camperplaats' && !showCamperplaats) return false;
        if (verborgenMarkers[`rv-${v.id}`]) return false;
        if (kaartDag !== 'alle' && (v.type === 'camping' || v.type === 'camperplaats')) {
          if (typeof v.aanbevolenDag !== 'number' || v.aanbevolenDag !== kaartDag + 1) return false;
        }
        return true;
      }),
    [voorzieningen, geplandeFerryHints, showFerry, showTankstation, showSupermarkt, showCamperplaats, showDumpstation, showToilet, showParkeerplaatsen, laagZichtbaar.campings, verborgenMarkers, kaartDag]
  );

  const laatsteDagCoordVoorWeergave = (() => {
    const laatsteDag = dagLijst[dagLijst.length - 1];
    const coord = pickCoords(laatsteDag) || dagEindpuntCoords(laatsteDag);
    if (coord) return coord;
    const vLat = num(reisProfiel?.vertrekLat);
    const vLng = num(reisProfiel?.vertrekLng);
    if (vLat !== null && vLng !== null) return [vLat, vLng] as LatLng;
    return bestemming.toLowerCase().includes('noorwegen') ? [60.472, 8.4689] as LatLng : [52.0907, 5.1214] as LatLng;
  })();
  const destFallback: LatLng = laatsteDagCoordVoorWeergave;

  /* ---------- Leaflet lokaal/self-hosted laden (SSR-veilig) ---------- */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).L) {
      setLeafletLoaded(true);
      return;
    }
    let actief = true;
    void (async () => {
      try {
        const moduleLeaflet = await import('leaflet');
        if (!actief) return;
        (window as any).L = (moduleLeaflet as any).default || moduleLeaflet;
        setLeafletLoaded(true);
      } catch {
        if (actief) setLeafletLoaded(false);
      }
    })();
    return () => { actief = false; };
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
        const verblijfType: VerblijfType = camping && typeof camping === 'object'
          ? bepaalVerblijfType(camping)
          : 'camping';
        const eindpuntCoord: LatLng | null = (() => {
          const lat = num(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
          const lng = num(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
          return lat !== null && lng !== null ? [lat, lng] : null;
        })();
        list.push({
          key: `camping-${idx}`,
          kind: isHotelVerblijf(verblijfType) ? 'verblijf' : 'camping',
          dayIdx: idx,
          label: campingNaam,
          query: `${campingNaam} ${campingPlaats || bestemming}`,
          coords: pickCoords(camping) || eindpuntCoord || pickCoords(dag),
          raw: camping,
          verblijfType,
        });
        // Alternatieve geverifieerde overnachtingen (TradeTracker/OSM) als
        // markers tonen, zonder ze als route-waypoints te gebruiken.
        const opties = Array.isArray(dag?.overnachtingOpties) ? dag.overnachtingOpties : [];
        for (const opt of opties) {
          if (!opt?.naam || opt.naam === campingNaam) continue;
          const optLat = Number(opt.lat);
          const optLon = Number(opt.lon ?? opt.lng);
          if (!Number.isFinite(optLat) || !Number.isFinite(optLon)) continue;
          const optType = bepaalVerblijfType({ verblijfType: opt.type, type: opt.type, naam: opt.naam, kenmerk: opt.bron });
          list.push({
            key: `opt-${idx}-${opt.id || opt.naam}`,
            kind: isHotelVerblijf(optType) ? 'verblijf' : 'camping',
            dayIdx: idx,
            label: opt.naam,
            query: `${opt.naam} ${opt.plaats || bestemming}`,
            coords: [optLat, optLon],
            raw: {
              ...opt,
              verblijfType: opt.type,
              affiliateUrl: opt.bron === 'tradetracker' ? (opt.directUrl || opt.offer?.affiliateUrl || null) : null,
              website: opt.bron === 'osm' ? null : opt.website,
            },
            verblijfType: optType,
            alternatief: true,
          });
        }
      } else {
        const q = dagEindpuntQuery(dag);
        const c = pickCoords(dag) || dagEindpuntCoords(dag);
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
    return list;
  }, [dagLijst, vertrek, bestemming]);

  const highlights: HighlightItem[] = useMemo(() => {
    // (corridor filtering gebeurt in het dashboard en via routepunten hieronder)
    const perNaam = new Map<string, HighlightItem>();
    const voegToe = (h: any, dagIdx?: number) => {
      const naam = String(h?.naam || h?.titel || h?.name || '').trim();
      if (!naam) return;
      const norm = naam.toLowerCase();
      const coords = pickCoords(h);
      const island = h?.island === true || h?.isEiland === true || h?.ferryNodig === true;
      const ferryInfo = [h?.ferryNaam, h?.ferryMaatschappij, h?.ferryVertrekhaven && h?.ferryAankomsthaven ? `${h.ferryVertrekhaven} → ${h.ferryAankomsthaven}` : null]
        .filter(Boolean)
        .join(' · ');
      const bestaand = perNaam.get(norm);
      if (bestaand) {
        if (!bestaand.coords && coords) bestaand.coords = coords;
        if (bestaand.dagIdx === undefined && dagIdx !== undefined) bestaand.dagIdx = dagIdx;
        if (island) { bestaand.island = true; bestaand.ferryNodig = true; }
        if (ferryInfo && !bestaand.ferryInfo) bestaand.ferryInfo = ferryInfo;
        const bestaandRaw = bestaand.raw || {};
        bestaand.raw = {
          ...h,
          ...bestaandRaw,
          lat: bestaandRaw.lat ?? h?.lat,
          lng: bestaandRaw.lng ?? h?.lng,
          foto: bestaandRaw.foto || h?.foto,
        };
        return;
      }
      const key = String(h.id ?? (dagIdx !== undefined ? `dag-${dagIdx + 1}-${norm.replace(/[^a-z0-9]+/g, '-')}` : naam));
      perNaam.set(norm, {
        key,
        naam,
        beschrijving: h?.beschrijving || h?.omschrijving || h?.description,
        query: `${naam} ${h?.plaats || h?.regio || bestemming}`,
        coords,
        raw: h,
        dagIdx,
        source: dagIdx !== undefined ? 'dag' : 'algemeen',
        island,
        ferryNodig: island,
        ferryInfo: ferryInfo || undefined,
      });
    };
    (bezienswaardigheden || []).forEach((h: any) => voegToe(h));
    (dagLijst || []).forEach((dag: any, idx: number) => {
      if (Array.isArray(dag?.extraHighlights)) dag.extraHighlights.forEach((h: any) => voegToe(h, idx));
    });
    return [...perNaam.values()];
  }, [bezienswaardigheden, dagLijst, bestemming]);

  /* Highlights filteren op geselecteerde landen; highlights uit de dagplanning
     zijn leidend en blijven altijd zichtbaar. */
  const filteredHighlights = useMemo(
    () => highlights.filter((h) => {
      if (h.dagIdx !== undefined || h.source === 'dag') return true;
      if (!h.coords) return true;
      if (!landen || landen.length === 0) return true;
      return landen.some((land) => inLand(h.coords![0], h.coords![1], land));
    }),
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
      // Batchgewijs via de D1-geocache; alleen bij falen terugvallen op de
      // langzame Nominatim-fallback.
      for (let i = 0; i < queries.length; i += 5) {
        const chunk = queries.slice(i, i + 5);
        let opgelost = false;
        try {
          const res = await fetch('/api/geo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: chunk.map((q) => ({ key: q, query: q })) }),
          });
          if (res.ok) {
            const data = await res.json();
            const resultaat = data?.coordinaten || {};
            if (cancelled) return;
            setCoordsMap((prev) => {
              const next = { ...prev };
              chunk.forEach((q) => {
                const c = resultaat[q];
                next[q] = c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng))
                  ? [Number(c.lat), Number(c.lng)]
                  : null;
              });
              return next;
            });
            opgelost = true;
          }
        } catch {
          opgelost = false;
        }
        if (!opgelost) {
          for (const q of chunk) {
            const c = await geocode(q);
            if (cancelled) return;
            setCoordsMap((prev) => ({ ...prev, [q]: c }));
          }
        }
      }
      if (!cancelled) setGeoBusy(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, highlights]);

  const stopsResolved = useMemo(() => {
    const bewaardeStart: LatLng | null = Array.isArray(opgeslagenRoute?.start)
      ? (opgeslagenRoute!.start as LatLng)
      : Array.isArray(opgeslagenRoute?.geometry) && opgeslagenRoute!.geometry!.length > 1
        ? (opgeslagenRoute!.geometry![0] as LatLng)
        : null;
    const laatsteDagCoord: LatLng | null = (() => {
      const laatste = dagLijst[dagLijst.length - 1];
      const lat = num(laatste?.eindpuntLat ?? laatste?.eindpuntCoords?.lat ?? laatste?.eindpunt_coords?.lat);
      const lng = num(laatste?.eindpuntLng ?? laatste?.eindpuntCoords?.lng ?? laatste?.eindpunt_coords?.lng);
      return lat !== null && lng !== null ? [lat, lng] : null;
    })();
    const bewaardeDest: LatLng | null = Array.isArray(opgeslagenRoute?.dest)
      ? (opgeslagenRoute!.dest as LatLng)
      : Array.isArray(opgeslagenRoute?.geometry) && opgeslagenRoute!.geometry!.length > 1
        ? (opgeslagenRoute!.geometry![opgeslagenRoute!.geometry!.length - 1] as LatLng)
        : laatsteDagCoord;
    return stops.map((s) => {
      let pos: LatLng | null = s.coords ?? coordsMap[s.query] ?? null;
      const attempted = s.query in coordsMap || !s.query;
      if (!pos && s.kind === 'start') pos = bewaardeStart || (attempted ? UTRECHT : null);
      if (!pos && s.kind === 'dest') pos = bewaardeDest || (attempted ? destFallback : null);
      return { ...s, pos };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, coordsMap, bestemming, opgeslagenRoute]);

  const highlightsResolved = useMemo(
    () => filteredHighlights.map((h) => ({ ...h, pos: h.coords ?? coordsMap[h.query] ?? null })),
    [filteredHighlights, coordsMap]
  );

  /* ---------- Welke highlights zitten al in de planning? ---------- */
  const planned: Record<string, number> = useMemo(() => {
    const result: Record<string, number> = {};
    filteredHighlights.forEach((h) => {
      const idx = h.dagIdx !== undefined ? h.dagIdx : dagLijst.findIndex((d) => dagBevatHighlight(d, h.naam));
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
  const routePoints: LatLng[] = useMemo(() => {
    const punten: LatLng[] = [];
    const voegToe = (punt: LatLng | null | undefined) => {
      if (!punt) return;
      const vorige = punten[punten.length - 1];
      if (vorige && Math.abs(vorige[0] - punt[0]) <= 0.00005 && Math.abs(vorige[1] - punt[1]) <= 0.00005) return;
      punten.push(punt);
    };

    // Neem ALLE geplande highlights (ook globale highlights die aan een dag
    // gekoppeld zijn) op als waypoint, geordend per dag via nearest-neighbour.
    // Zo heeft elk highlight met een dagbadge ook daadwerkelijk een route.
    const highlightsPerDag = new Map<number, LatLng[]>();
    highlightsResolved.forEach((h) => {
      const dagIdx = planned[h.key];
      if (dagIdx === undefined || !h.pos) return;
      if (h.island || h.ferryNodig) return;
      const lijst = highlightsPerDag.get(dagIdx) || [];
      lijst.push(h.pos);
      highlightsPerDag.set(dagIdx, lijst);
    });

    const afstand = (a: LatLng, b: LatLng) => {
      const dLat = a[0] - b[0];
      const dLng = (a[1] - b[1]) * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180));
      return dLat * dLat + dLng * dLng;
    };

    stopsResolved.forEach((stop) => {
      if (stop.alternatief) return;
      if (stop.kind === 'start') {
        voegToe(stop.pos);
        return;
      }
      if (stop.kind === 'dest') {
        voegToe(stop.pos);
        return;
      }
      if (stop.dayIdx !== undefined) {
        const kandidaten = [...(highlightsPerDag.get(stop.dayIdx) || [])];
        let huidig = punten[punten.length - 1] || stop.pos;
        while (kandidaten.length > 0) {
          let besteIdx = 0;
          let besteAfstand = Number.POSITIVE_INFINITY;
          for (let i = 0; i < kandidaten.length; i += 1) {
            const d = huidig ? afstand(huidig, kandidaten[i]) : i;
            if (d < besteAfstand) {
              besteAfstand = d;
              besteIdx = i;
            }
          }
          const volgende = kandidaten.splice(besteIdx, 1)[0];
          voegToe(volgende);
          huidig = volgende;
        }
      }
      voegToe(stop.pos);
    });

    return punten;
  }, [stopsResolved, highlightsResolved, planned]);
  const routeKey = JSON.stringify({ v: 2, punten: routePoints });

  // Tankstations, supermarkten en ferries worden automatisch geladen zodra
  // een reis een dagplanning heeft. Handmatig verversen blijft mogelijk via
  // de knop in de legenda. Bij voorbeeldreizen (ReX uitgeschakeld) niet.
  const autoRouteFingerprint = useMemo(() => {
    const bron = routeLine && routeLine.length > 1 ? routeLine : routePoints;
    const stap = Math.max(1, Math.ceil(bron.length / 24));
    return bron
      .filter((_, i) => i % stap === 0 || i === bron.length - 1)
      .map(([lat, lng]) => `${lat.toFixed(2)},${lng.toFixed(2)}`)
      .join('|');
  }, [routeLine, routePoints]);
  const autoVoorzieningenSleutel = `${bestemming}|${dagLijst.length}|${dagLijst[dagLijst.length - 1]?.eindpunt || ''}|${autoRouteFingerprint}|${JSON.stringify(geplandeFerryHints)}`;
  useEffect(() => {
    if (rexUitgeschakeld || (savedVoorzieningenCompleet && !savedVoorzieningenBijwerken) || !onReisvoorzieningenChange || dagLijst.length === 0 || voorzieningenBusy) return;
    if (routeBezig || geoBusy) return;
    if ((!routeLine || routeLine.length < 2) && routePoints.length < 2) return;
    if (autoVoorzieningenRef.current === autoVoorzieningenSleutel) return;
    autoVoorzieningenRef.current = autoVoorzieningenSleutel;
    void laadReisvoorzieningenRef.current({
      stil: true,
      alleenPraktisch: true,
      punten: routeLine && routeLine.length > 1 ? routeLine : routePoints,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rexUitgeschakeld, savedVoorzieningenCompleet, savedVoorzieningenBijwerken, onReisvoorzieningenChange, dagLijst, voorzieningenBusy, autoVoorzieningenSleutel, routeLine, routePoints, routeBezig, geoBusy]);

  useEffect(() => {
    if (routePoints.length < 2) {
      setRouteLine(null);
      setRouteSource(null);
      setRouteBezig(false);
      return;
    }
    const bewaarde = opgeslagenRoute
      && Array.isArray(opgeslagenRoute.geometry)
      && opgeslagenRoute.geometry.length > 1
      ? opgeslagenRoute
      : null;
    const bewaardeBruikbaar = Boolean(bewaarde && (
      (bewaarde.routeKey === routeKey && (bewaarde.source !== 'osrm' || osrmOpnieuwGeprobeerdRef.current.has(routeKey))) ||
      (!bewaarde.routeKey && bewaarde.source === 'ors' && bewaarde.voertuigSpecifiek)
    ));
    if (bewaarde && bewaardeBruikbaar) {
      setRouteLine(bewaarde.geometry as LatLng[]);
      setRouteSource(
        bewaarde.source === 'ors' || bewaarde.source === 'osrm' || bewaarde.source === 'estimate'
          ? bewaarde.source
          : null
      );
      setRouteVoertuigSpecifiek(Boolean(bewaarde.voertuigSpecifiek));
      setRouteBezig(false);
      return;
    }
    osrmOpnieuwGeprobeerdRef.current.add(routeKey);
    const ctrl = new AbortController();
    let timeOut = false;
    setRouteLine(null);
    setRouteSource(null);
    setRouteBezig(true);
    const startTimer = window.setTimeout(() => {
      const requestTimer = window.setTimeout(() => {
        timeOut = true;
        ctrl.abort();
      }, 35_000);
      fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          points: routePoints.map(([lat, lng]) => ({ lat, lng })),
          voertuig: JSON.parse(voertuigSleutel),
        }),
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (ctrl.signal.aborted || !d) return;
          const geometrie = Array.isArray(d.geometry) && d.geometry.length > 1
            ? (d.geometry as [number, number][])
            : null;
          const bron = d.source === 'ors' || d.source === 'osrm' || d.source === 'estimate' ? d.source : null;
          const voertuigSpecifiek = Boolean(d.voertuigSpecifiek);
          setRouteSource(bron);
          setRouteLine(d.source === 'estimate' ? null : geometrie);
          setRouteVoertuigSpecifiek(voertuigSpecifiek);
          if (bron) {
            onRouteCalculatedRef.current?.({
              source: bron,
              geometry: d.source === 'estimate' ? null : (Array.isArray(geometrie) && geometrie.length > 1 ? geometrie : null),
              routeKey,
              start: routePoints[0] || null,
              dest: routePoints[routePoints.length - 1] || null,
              voertuigSpecifiek,
            });
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted || timeOut) {
            setRouteLine(null);
            setRouteSource(null);
          }
        })
        .finally(() => {
          window.clearTimeout(requestTimer);
          if (!ctrl.signal.aborted || timeOut) setRouteBezig(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(startTimer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, voertuigSleutel, isOpgeslagenReis, opgeslagenRoute]);

  /* ---------- Kaart initialiseren ---------- */
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current) return;
    const L = (window as any).L;
    if (!L || mapInstanceRef.current) return;

    const map = L.map(mapRef.current, {
      zoomControl: false,
      attributionControl: true,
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

    let tileUrl = '/api/tiles/osm/{z}/{x}/{y}';
    let attribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';
    if (kaartStijl === 'satellite') {
      tileUrl = '/api/tiles/esri/{z}/{x}/{y}';
      attribution = `Tiles &copy; Esri &mdash; ${attribution}`;
    }
    tileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19, attribution }).addTo(map);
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
      dump: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M6 7v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7"/><path d="M9 4h6l1 3H8l1-3Z"/><path d="M10 12h4"/><path d="M12 12v4"/></svg>',
      toilet: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="4" r="1.6"/><path d="M5.5 21v-7H4.2v-4.2a3.2 3.2 0 0 1 6.4 0V14H9.3v7"/><circle cx="17" cy="4" r="1.6"/><path d="M14.5 21v-6h-1.2v-4.2l2-2.2 2 2.2V15h-1.2v6"/></svg>',
      parking: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M9 17V7h3.2a2.8 2.8 0 0 1 0 5.6H9"/></svg>',
      bed: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 18h20"/><path d="M8 10h8"/></svg>',
    };

    /* Premium map-pin: gelaagde glasbol met gouden ring, zachte glans en schaduw */
    const premiumMarker = (
      bg: string,
      content: string,
      size = 34,
      border = 'rgba(255,255,255,0.92)',
      glow = 'rgba(2,15,22,0.45)',
      foreground = '#fff',
      ring = 'rgba(233,193,111,0.72)'
    ) => {
      const tail = Math.round(size * 0.42);
      const total = size + tail;
      return L.divIcon({
        className: 'custom-div-icon',
        html: `<div class="rex-map-pin" style="position:relative;width:${size}px;height:${total}px;--rex-pin-size:${size}px;">
            <div style="position:absolute;left:50%;top:${Math.round(size - tail * 0.3)}px;transform:translateX(-50%);width:0;height:0;border-left:${Math.round(tail * 0.58)}px solid transparent;border-right:${Math.round(tail * 0.58)}px solid transparent;border-top:${tail}px solid ${adjustColor(bg, -18)};filter:drop-shadow(0 5px 5px ${glow});"></div>
            <div style="position:absolute;left:0;top:0;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle at 32% 24%, ${adjustColor(bg, 26)}, ${bg} 55%, ${adjustColor(bg, -24)} 100%);color:${foreground};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${Math.round(size * 0.42)}px;border:2px solid ${border};box-shadow:0 10px 22px ${glow}, 0 0 0 2px ${ring}, inset 0 1px 2px rgba(255,255,255,0.55), inset 0 -3px 7px rgba(0,0,0,0.28);">
              <span style="position:absolute;inset:3px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);pointer-events:none;"></span>
              ${content}
            </div>
          </div>`,
        iconSize: [size, total],
        iconAnchor: [size / 2, total],
        popupAnchor: [0, -total + 4],
      });
    };

    const startMarker = () => premiumMarker('#0B2735', markerIcons.home, 36, 'rgba(243,213,138,0.9)', 'rgba(2,15,22,0.5)', '#F3D58A', 'rgba(233,193,111,0.85)');
    const destMarker = () => premiumMarker('#0B2735', markerIcons.destination, 36, 'rgba(243,213,138,0.9)', 'rgba(2,15,22,0.5)', '#F3D58A', 'rgba(233,193,111,0.85)');
    const dagBadge = (dag?: number) => dag !== undefined
      ? `<span style="position:absolute;top:-7px;right:-7px;min-width:17px;height:17px;padding:0 4px;border-radius:9999px;background:#0B2735;color:#F3D58A;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid rgba(233,193,111,0.8);box-shadow:0 3px 6px rgba(0,0,0,0.35);">${dag}</span>`
      : '';
    const campingMarker = (dag?: number) => premiumMarker('#0E7C66', `${markerIcons.tent}${dagBadge(dag)}`, 34, 'rgba(255,255,255,0.92)', 'rgba(2,15,22,0.45)', '#FFF8E7', 'rgba(233,193,111,0.65)');
    const verblijfMarker = (dag?: number) => premiumMarker('#6D4C2E', `${markerIcons.bed}${dagBadge(dag)}`, 34, 'rgba(255,248,232,0.95)', 'rgba(2,15,22,0.45)', '#FFF8E7', 'rgba(233,193,111,0.8)');
    const highlightPlannedMarker = (dag?: number) =>
      premiumMarker(
        '#D6A23A',
        `${markerIcons.star}${dagBadge(dag)}`,
        30,
        'rgba(255,249,232,0.95)',
        'rgba(2,15,22,0.45)',
        '#0B2735',
        'rgba(255,255,255,0.55)'
      );
    const highlightAvailableMarker = () => premiumMarker('#0B2735', markerIcons.star, 30, 'rgba(233,193,111,0.85)', 'rgba(0,0,0,0.4)', '#E9C16F', 'rgba(233,193,111,0.5)');
    const tankstationMarker = () => premiumMarker('#B4533A', markerIcons.fuel, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#FFF3E8', 'rgba(255,255,255,0.28)');
    const supermarktMarker = () => premiumMarker('#5B5470', markerIcons.grocery, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F5F0FF', 'rgba(255,255,255,0.25)');
    const ferryMarker = () => premiumMarker('#0E7490', markerIcons.ferry, 26, 'rgba(255,255,255,0.88)', 'rgba(2,15,22,0.4)', '#ECFEFF', 'rgba(233,193,111,0.45)');
    const campingSuggestieMarker = (dag?: number) => premiumMarker('#0E7490', `${markerIcons.tent}${dagBadge(dag)}`, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F0FDFA', 'rgba(255,255,255,0.25)');
    const alternatiefCampingMarker = () => premiumMarker('#0E7490', markerIcons.tent, 26, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F0FDFA', 'rgba(255,255,255,0.28)');
    const alternatiefVerblijfMarker = () => premiumMarker('#6B5B4B', markerIcons.bed, 26, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#FFF8E7', 'rgba(255,255,255,0.28)');
    const camperplaatsMarker = () => premiumMarker('#167A5B', markerIcons.moon, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F0FDF4', 'rgba(255,255,255,0.25)');
    const dumpstationMarker = () => premiumMarker('#4B6B7A', markerIcons.dump, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#EFF8FB', 'rgba(255,255,255,0.25)');
    const toiletMarker = () => premiumMarker('#3D7EA6', markerIcons.toilet, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F0F8FF', 'rgba(255,255,255,0.25)');
    const parkeerplaatsMarker = () => premiumMarker('#4F5D75', markerIcons.parking, 24, 'rgba(255,255,255,0.82)', 'rgba(2,15,22,0.35)', '#F4F7FB', 'rgba(255,255,255,0.25)');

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
    const line: LatLng[] = !routeBezig && routeLine && routeLine.length > 1 ? routeLine : [];
    if (line.length > 1) {
      L.polyline(line, {
        color: '#0B7A7B',
        weight: 6,
        opacity: 0.85,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);
    }

    const markerObjects: L.Marker[] = [];

    // Start / camping / dag-eindpunt / bestemming
    stopsResolved.forEach((s) => {
      if (!s.pos) return;
      // Start, campings, accommodaties én de eindbestemming altijd als marker tonen.
      if (s.kind !== 'start' && s.kind !== 'dest' && s.kind !== 'camping' && s.kind !== 'verblijf') return;
      if (s.kind === 'camping' && !laagZichtbaar.campings) return;
      if (s.kind === 'verblijf' && !laagZichtbaar.accommodaties) return;
      if (s.alternatief && !laagZichtbaar.nietGeplandeHighlights) return;
      if (s.kind !== 'start' && s.kind !== 'dest' && verborgenMarkers[s.key]) return;
      if (s.kind !== 'start' && s.kind !== 'dest' && s.dayIdx !== undefined && kaartDag !== 'alle' && s.dayIdx !== kaartDag) return;
      let icon;
      let popup = '';
      if (s.kind === 'start') {
        icon = startMarker();
        popup = `<div class="rex-popup-kicker">Startpunt</div><div class="rex-popup-title">${esc(s.label)}</div>`;
      } else if (s.kind === 'dest') {
        icon = destMarker();
        popup = `<div class="rex-popup-kicker">Bestemming</div><div class="rex-popup-title">${esc(s.label)}</div>`;
      } else if (s.kind === 'camping' || s.kind === 'verblijf') {
        const isHotel = s.kind === 'verblijf';
        icon = s.alternatief
          ? (isHotel ? alternatiefVerblijfMarker() : alternatiefCampingMarker())
          : (isHotel ? verblijfMarker((s.dayIdx ?? 0) + 1) : campingMarker((s.dayIdx ?? 0) + 1));
        const camping = (s.raw && typeof s.raw === 'object') ? s.raw : {};
        const dag = dagLijst[s.dayIdx ?? 0] || {};
        const campingNaam = s.label || camping.naam || (isHotel ? 'Accommodatie' : 'Camping');
        const campingPlaats = camping.plaats || camping.regio || dag.eindpunt || '';
        const kenmerk = String(camping.kenmerk || '').trim();
        const nachten = dag.aantalNachten;
        const verblijfType = s.verblijfType || (isHotel ? bepaalVerblijfType(camping) : 'camping');
        const typeLabel = verblijfTypeLabel(verblijfType);
        const hotelFallbackFoto = proxyBeeldUrl('https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=85');
        const campingFallbackFoto = proxyBeeldUrl('https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85');
        const campingFoto = proxyBeeldUrl(camping.foto) || (isHotel ? hotelFallbackFoto : campingFallbackFoto);
        const kenmerkChips = kenmerk
          ? kenmerk
              .split(/•|\||,/)
              .map((t: string) => t.trim())
              .filter(Boolean)
              .slice(0, 5)
              .map((t: string) => `<span class="rex-popup-chip">${esc(t)}</span>`)
              .join('')
          : '';
        const links = isHotel
          ? getVerblijfLinks(campingNaam, campingPlaats, verblijfType, camping.affiliateUrl || camping.website || camping.boekingsUrl || camping.url)
          : getCampingLinks(campingNaam, campingPlaats, camping.affiliateUrl);
        const boekLabel = isHotel
          ? `Bekijk &amp; boek ${typeLabel.toLowerCase()} ↗`
          : 'Zoek &amp; boek camping ↗';
        const boekLink = links.directUrl
          ? `<a class="rex-popup-btn rex-popup-btn--gold" href="${esc(links.directUrl)}" target="_blank" rel="noreferrer">${isHotel ? `Bekijk ${typeLabel.toLowerCase()} ↗` : 'Boek camping ↗'}</a>`
          : `<a class="rex-popup-btn rex-popup-btn--gold" href="${esc(links.zoekUrl)}" target="_blank" rel="noreferrer">${boekLabel}</a>`;
        const extraZoek = links.directUrl && !isHotel
          ? `<a class="rex-popup-btn" href="${esc(links.zoekUrl)}" target="_blank" rel="noreferrer">ACSI zoeken ↗</a>`
          : '';
        popup = `<div style="font-family:inherit;font-size:12px;width:268px;max-width:100%;">
            <img class="rex-popup-photo" src="${esc(campingFoto)}" alt="${esc(campingNaam)}" onerror="this.onerror=null;this.src='${esc(isHotel ? hotelFallbackFoto : campingFallbackFoto)}'" />
            <div class="rex-popup-kicker">
              ${s.alternatief ? `Niet gepland · alternatief ${esc(typeLabel.toLowerCase())}` : esc(typeLabel)}${s.dayIdx !== undefined ? ` · ${esc(dayLabels[s.dayIdx] || 'Overnachting')}` : ''}${typeof nachten === 'number' && !isHotel ? ` · ${nachten} ${nachten === 1 ? 'nacht' : 'nachten'}` : ''}
            </div>
            <div class="rex-popup-title">${esc(campingNaam)}</div>
            ${campingPlaats ? `<div class="rex-popup-sub">📍 ${esc(campingPlaats)}</div>` : ''}
            ${kenmerkChips ? `<div style="margin-top:5px;">${kenmerkChips}</div>` : ''}
            <div class="rex-popup-actions">
              ${boekLink}
              ${extraZoek}
              <a class="rex-popup-btn" href="${esc(links.mapsUrl)}" data-rex-nav data-nav-query="${esc(campingNaam + ' ' + (campingPlaats || ''))}" data-nav-label="${esc(campingNaam)}" target="_blank" rel="noreferrer">Navigeer ↗</a>
            </div>
            <div class="rex-popup-sub" style="margin-top:7px;font-weight:600;">
              ${links.boekbaar ? 'Beschikbaarheid en prijzen bij de partner.' : isHotel ? 'Zoek en boek via Booking.com of de accommodatie.' : 'Zoek de camping op ACSI/Eurocampings en boek bij de aanbieder.'}
            </div>
          </div>`;
      }
      const m = L.marker(s.pos, { icon }).addTo(group).bindPopup(popup).bindTooltip(esc(s.label), { direction: 'top', offset: [0, -12] });
      markerRefs.current[s.key] = m;
      markerObjects.push(m);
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
      if (isPlanned && !laagZichtbaar.geplandeHighlights) return;
      if (!isPlanned && !laagZichtbaar.nietGeplandeHighlights) return;
      if (kaartDag !== 'alle' && (!isPlanned || plannedDay !== kaartDag)) return;
      if (verborgenMarkers[`hl-${h.key}`]) return;
      const icon = isPlanned ? highlightPlannedMarker(plannedDay !== undefined ? plannedDay + 1 : undefined) : highlightAvailableMarker();
      const ferryNodig = Boolean(h.island || h.ferryNodig);
      const ferryWarning = ferryNodig
        ? `<div style="margin-top:7px;padding:6px 8px;border-radius:8px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#FDE68A;font-size:10px;font-weight:800;">⚠ Eilandhighlight – veerboot nodig${h.ferryInfo ? ` · ${esc(h.ferryInfo)}` : ''}</div>`
        : '';
      const ferryWebsite = typeof h.raw?.ferryWebsite === 'string' && /^https?:\/\//i.test(h.raw.ferryWebsite)
        ? h.raw.ferryWebsite
        : '';
      const ferryBoekQuery = [
        'veerboot boeken',
        h.raw?.ferryNaam,
        h.raw?.ferryMaatschappij,
        h.raw?.ferryVertrekhaven && h.raw?.ferryAankomsthaven
          ? `${h.raw.ferryVertrekhaven} ${h.raw.ferryAankomsthaven}`
          : h.raw?.ferryVertrekhaven,
      ].filter(Boolean).join(' ') || `veerboot ${h.naam}`;
      const ferryBoekUrl = ferryWebsite
        || `https://www.google.com/search?q=${encodeURIComponent(ferryBoekQuery)}`;
      const ferryBoekLink = ferryNodig
        ? `<div style="margin-top:6px;"><a class="rex-popup-btn rex-popup-btn--teal" href="${esc(ferryBoekUrl)}" target="_blank" rel="noreferrer" style="display:inline-flex;">${ferryWebsite ? 'Website / boeken ↗' : 'Veerboot zoeken / boeken ↗'}</a></div>`
        : '';

      const el = document.createElement('div');
      el.style.minWidth = '260px';
      el.style.maxWidth = '310px';
      const options = dayLabels
        .map(
          (l, i) =>
            `<option value="${i}" ${i === (plannedDay ?? 0) ? 'selected' : ''}>${esc(l)}</option>`
        )
        .join('');
      const highlightImg = proxyBeeldUrl(normaliseerVeiligeFotoUrl(h.raw?.foto)) || proxyBeeldUrl(fallbackImage(h.naam, 400, 375));
      const highlightFallback = proxyBeeldUrl(fallbackImage(h.naam, 400, 375));
      el.innerHTML = `
        <div style="font-family: inherit; font-size:12px;">
          <div style="display:flex; gap:11px; align-items:flex-start; margin-bottom:8px;">
            <img src="${esc(highlightImg)}" onerror="this.onerror=null;this.src='${esc(highlightFallback)}'" style="width:84px; height:84px; object-fit:cover; border-radius:14px; flex-shrink:0; border:1px solid rgba(255,255,255,0.14);" alt="${esc(h.naam)}" />
            <div style="flex:1; min-width:0;">
              <div class="rex-popup-kicker">${esc(
                normaliseerHighlightCategorie(h.raw?.categorie, { naam: h.raw?.naam, beschrijving: h.raw?.beschrijving }) === 'Overig'
                  ? (h.raw?.categorie || 'Bezienswaardigheid')
                  : normaliseerHighlightCategorie(h.raw?.categorie, { naam: h.raw?.naam, beschrijving: h.raw?.beschrijving })
              )}</div>
              <div class="rex-popup-title">${esc(h.naam)}</div>
              <div style="margin-top:6px;">
                <span class="rex-popup-chip" style="${isPlanned ? 'background:rgba(233,193,111,0.18);border-color:rgba(233,193,111,0.5);color:#F7E7B8;' : ''}">
                  ${isPlanned ? `★ Gepland in ${esc(dayLabels[plannedDay] || `Dag ${plannedDay + 1}`)}` : '★ Voeg toe aan een dag'}
                </span>
              </div>
            </div>
          </div>
          ${h.beschrijving ? `<div class="rex-popup-text">${esc(h.beschrijving)}</div>` : ''}
          ${ferryWarning}
          <div style="display:flex; gap:6px; align-items:center; margin-top:9px;">
            <select class="rex-popup-select" data-role="day">${options}</select>
            <button class="rex-popup-btn rex-popup-btn--gold" data-role="add" style="white-space:nowrap;">
              ${isPlanned ? 'Verplaats' : '+ Voeg toe'}
            </button>
            <button class="rex-popup-btn" data-role="info" title="Maps">Maps ↗</button>
          </div>
          ${ferryBoekLink}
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
        openStopNavigatieRef.current({
          ...(h.coords ? { lat: h.coords[0], lng: h.coords[1] } : {}),
          query: `${h.naam} ${bestemming}`,
          label: h.naam,
        });
      });

      const m = L.marker(h.pos, { icon }).addTo(group).bindPopup(el).bindTooltip(esc(h.naam), { direction: 'top', offset: [0, -12] });
      markerRefs.current[`hl-${h.key}`] = m;
      markerObjects.push(m);
    });

    // AI routevoorzieningen: ferry / tankstation / supermarkt (per laag te verbergen)
    zichtbareVoorzieningen.forEach((v) => {
      const icon =
        v.type === 'tankstation'
          ? tankstationMarker()
          : v.type === 'supermarkt'
          ? supermarktMarker()
          : v.type === 'camping'
          ? campingSuggestieMarker(typeof v.aanbevolenDag === 'number' ? v.aanbevolenDag : undefined)
          : v.type === 'camperplaats'
          ? camperplaatsMarker()
          : v.type === 'dumpstation'
          ? dumpstationMarker()
          : v.type === 'toilet'
          ? toiletMarker()
          : v.type === 'parkeerplaats'
          ? parkeerplaatsMarker()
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
          : v.type === 'dumpstation'
          ? '#4B6B7A'
          : v.type === 'toilet'
          ? '#3D7EA6'
          : v.type === 'parkeerplaats'
          ? '#4F5D75'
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
          : v.type === 'dumpstation'
          ? 'Dumpstation'
          : v.type === 'toilet'
          ? 'Openbaar toilet'
          : v.type === 'parkeerplaats'
          ? 'Parkeerplaats'
          : 'Veerboot / overtocht';
      const dag = typeof v.aanbevolenDag === 'number' && dayLabels[v.aanbevolenDag - 1]
        ? `<div class="rex-popup-sub" style="margin-top:4px;">${esc(dayLabels[v.aanbevolenDag - 1])}</div>`
        : '';
      const isKamperen = v.type === 'camping' || v.type === 'camperplaats';
      const vLinks = isKamperen
        ? getCampingLinks(v.naam, v.plaats || '', v.website || null)
        : null;
      const vWebsite = typeof v.website === 'string' && /^https?:\/\//i.test(v.website) ? v.website : '';
      const ferryBoekUrl = vWebsite
        || `https://www.google.com/search?q=${encodeURIComponent('veerboot boeken ' + v.naam + ' ' + (v.plaats || ''))}`;
      const boekLink = v.type === 'ferry'
        ? `<a class="rex-popup-btn rex-popup-btn--teal" href="${esc(ferryBoekUrl)}" target="_blank" rel="noreferrer">${vWebsite ? 'Website / boeken ↗' : 'Zoek &amp; boek ↗'}</a>`
        : vLinks
          ? `<a class="rex-popup-btn rex-popup-btn--gold" href="${esc(vLinks.directUrl || vLinks.zoekUrl)}" target="_blank" rel="noreferrer">${vLinks.directUrl ? 'Boek camping ↗' : 'Zoek &amp; boek ↗'}</a>`
          : '';
      const websiteLink = vWebsite && !isKamperen && v.type !== 'ferry'
        ? `<a class="rex-popup-btn" href="${esc(vWebsite)}" target="_blank" rel="noreferrer">Website ↗</a>`
        : '';
      const operatorRegel = v.operator && !(v.beschrijving || '').toLowerCase().includes(v.operator.toLowerCase())
        ? `<div class="rex-popup-sub">Exploitant: ${esc(v.operator)}</div>`
        : '';
      const kampeerFallback = proxyBeeldUrl('https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=85');
      const kampeerFoto = isKamperen ? kampeerFallback : '';
      const mapsUrl = (v.type === 'dumpstation' || v.type === 'toilet' || v.type === 'parkeerplaats')
        ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`
        : vLinks
          ? vLinks.mapsUrl
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.naam + ' ' + (v.plaats || ''))}`;
      const popup = `<div style="font-family:inherit;font-size:12px;width:250px;max-width:100%;">
          ${isKamperen ? `<img class="rex-popup-photo" src="${esc(kampeerFoto)}" alt="${esc(v.naam)}" onerror="this.onerror=null;this.src='${esc(kampeerFallback)}'" />` : ''}
          <div class="rex-popup-kicker" style="color:#E9C16F;">${label}${v.gratis ? ' · Gratis' : ''}</div>
          <div class="rex-popup-title">${esc(v.naam)}</div>
          ${v.plaats ? `<div class="rex-popup-sub">📍 ${esc(v.plaats)}</div>` : ''}
          ${operatorRegel}
          ${v.beschrijving ? `<div class="rex-popup-text">${esc(v.beschrijving)}</div>` : ''}
          ${dag}
          <div class="rex-popup-actions">
            ${boekLink}
            ${websiteLink}
            <a class="rex-popup-btn" href="${esc(mapsUrl)}" data-rex-nav data-nav-query="${esc(v.naam + ' ' + (v.plaats || ''))}" data-nav-label="${esc(v.naam)}" ${Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)) ? `data-nav-lat="${Number(v.lat)}" data-nav-lng="${Number(v.lng)}"` : ''} target="_blank" rel="noreferrer">${isKamperen ? 'Navigeer ↗' : 'Open in Maps ↗'}</a>
          </div>
        </div>`;
      const m = L.marker([v.lat, v.lng], { icon }).addTo(group).bindPopup(popup).bindTooltip(esc(v.naam), { direction: 'top', offset: [0, -12] });
      markerRefs.current[`rv-${v.id}`] = m;
      markerObjects.push(m);
    });

    // Eenmalig inzoomen op de route zodra die verandert
    if (routePoints.length > 1 && lastFitKeyRef.current !== routeKey) {
      lastFitKeyRef.current = routeKey;
      map.fitBounds(L.latLngBounds(routePoints), { padding: [40, 40] });
    }

    // Geen cluster/spiderfy: overlappende markers krijgen alleen een kleine
    // lokale mini-spreiding (max. ~18 px) rond hun echte punt, met ankerstip
    // en korte verbindingslijn. Niet-overlappende markers blijven exact staan.
    const ankerLaag = (L as any).layerGroup().addTo(map);
    const originelePosities = new Map<L.Marker, L.LatLng>();
    markerObjects.forEach((marker) => {
      originelePosities.set(marker, marker.getLatLng());
      marker.on('mouseover', () => marker.setZIndexOffset(1200));
      marker.on('mouseout', () => marker.setZIndexOffset(0));
    });
    const bouwLokaleFanout = () => {
      ankerLaag.clearLayers();
      markerObjects.forEach((marker) => {
        const origineel = originelePosities.get(marker);
        if (origineel) marker.setLatLng(origineel);
      });
      if (markerObjects.length < 2) return;
      const drempel = 14;
      const punten = markerObjects.map((marker, index) => ({
        marker,
        index,
        punt: map.latLngToContainerPoint(originelePosities.get(marker)!),
      }));
      const gebruikt = new Set<number>();
      const groepen: typeof punten[] = [];
      for (const punt of punten) {
        if (gebruikt.has(punt.index)) continue;
        const groep = [punt];
        gebruikt.add(punt.index);
        for (const ander of punten) {
          if (gebruikt.has(ander.index)) continue;
          if (groep.every((lid) => lid.punt.distanceTo(ander.punt) <= drempel)) {
            groep.push(ander);
            gebruikt.add(ander.index);
          }
        }
        if (groep.length > 1) groepen.push(groep);
      }
      for (const groep of groepen) {
        const midden = groep
          .reduce((som, item) => som.add(item.punt), L.point(0, 0))
          .divideBy(groep.length);
        const straal = Math.min(18, 9 + groep.length * 2);
        const centerLatLng = map.containerPointToLatLng(midden);
        L.circleMarker(centerLatLng, {
          radius: 2.2,
          color: '#D6A23A',
          weight: 1.2,
          opacity: 0.95,
          fillColor: '#0B2735',
          fillOpacity: 1,
          interactive: false,
        }).addTo(ankerLaag);
        groep.forEach((item, index) => {
          const hoek = (-Math.PI / 2) + (2 * Math.PI * index) / groep.length;
          const nieuwPunt = midden.add(L.point(Math.cos(hoek) * straal, Math.sin(hoek) * straal));
          const nieuwLatLng = map.containerPointToLatLng(nieuwPunt);
          item.marker.setLatLng(nieuwLatLng);
          L.polyline([centerLatLng, nieuwLatLng], {
            color: '#D6A23A',
            weight: 1.2,
            opacity: 0.75,
            interactive: false,
          }).addTo(ankerLaag);
        });
      }
    };
    map.off('zoomend', bouwLokaleFanout);
    map.on('zoomend', bouwLokaleFanout);
    bouwLokaleFanout();
    return () => {
      map.off('zoomend', bouwLokaleFanout);
      ankerLaag.clearLayers();
      ankerLaag.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, routeLine, routeBezig, stopsResolved, highlightsResolved, planned, dayLabels, zichtbareVoorzieningen, laagZichtbaar, verborgenMarkers, kaartDag]);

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

  const maakVolledigeRouteDoel = (): NavigatieDoel => {
    const startStop = stopsResolved.find((s) => s.kind === 'start');
    const destStop = [...stopsResolved].reverse().find((s) => s.kind === 'dag' || s.kind === 'camping' || s.kind === 'verblijf');
    const naarPunt = (stop: { pos?: LatLng | null; query?: string; label?: string } | undefined, fallback: string): NavigatiePunt => ({
      ...(stop?.pos ? { lat: stop.pos[0], lng: stop.pos[1] } : {}),
      query: stop?.query || stop?.label || fallback,
      label: stop?.label || fallback,
    });
    return {
      origin: naarPunt(startStop, vertrek || 'Start'),
      destination: naarPunt(destStop, bestemming || 'Eindbestemming'),
      waypoints: stopsResolved
        .filter((s) => (s.kind === 'camping' || s.kind === 'dag') && !s.alternatief)
        .map((s) => naarPunt(s, s.label))
        .slice(0, 9),
      volledigeRoute: true,
    };
  };

  const openNavigatieApp = (app: NavigatieAppId, doel: NavigatieDoel) => {
    const url = bouwNavigatieUrl(app, doel);
    if (!url) {
      setToast('Geen geldige bestemming voor navigatie');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openRouteNavigatie = (forceerKeuze = false) => {
    const doel = maakVolledigeRouteDoel();
    const waarschuwing = routeVoertuigSpecifiek || heeftVoertuigBeperkingen(reisProfiel);
    const context: NavigatieContext = {
      titel: `${vertrek || 'Start'} → ${bestemming || 'eindbestemming'}`,
      doel,
      voertuigSamenvatting: voertuigAfmetingenSamenvatting(reisProfiel),
      voertuigWaarschuwing: waarschuwing,
      gpxBeschikbaar: Boolean(onExportGpx),
    };
    setNavContext(context);
    if (!forceerKeuze && navStandaard && (!waarschuwing || navStandaard === 'osmand')) {
      openNavigatieApp(navStandaard, doel);
      return;
    }
    setNavModalModus('keuze');
    setNavModalOpen(true);
  };

  const openStopNavigatie = (punt: NavigatiePunt) => {
    const doel: NavigatieDoel = { destination: punt, volledigeRoute: false };
    const waarschuwing = heeftVoertuigBeperkingen(reisProfiel);
    const context: NavigatieContext = {
      titel: punt.label || punt.query || 'bestemming',
      doel,
      voertuigSamenvatting: voertuigAfmetingenSamenvatting(reisProfiel),
      voertuigWaarschuwing: waarschuwing,
      gpxBeschikbaar: false,
    };
    setNavContext(context);
    if (navStandaard && (!waarschuwing || navStandaard === 'osmand')) {
      openNavigatieApp(navStandaard, doel);
      return;
    }
    setNavModalModus('keuze');
    setNavModalOpen(true);
  };

  useEffect(() => {
    openStopNavigatieRef.current = openStopNavigatie;
  });

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const doelElement = (event.target as HTMLElement | null)?.closest('[data-rex-nav]') as HTMLElement | null;
      if (!doelElement) return;
      event.preventDefault();
      event.stopPropagation();
      const lat = Number(doelElement.dataset.navLat);
      const lng = Number(doelElement.dataset.navLng);
      const query = doelElement.dataset.navQuery || doelElement.dataset.navLabel || '';
      const label = doelElement.dataset.navLabel || query;
      openStopNavigatieRef.current({
        ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
        query,
        label,
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const campingStops = stopsResolved.filter((s) => s.kind === 'camping' && !s.alternatief);
  const verblijfStops = stopsResolved.filter((s) => s.kind === 'verblijf' && !s.alternatief);
  const alternatieveStops = stopsResolved.filter((s) => Boolean(s.alternatief));
  const alleLodgingNamen = new Set(
    stopsResolved
      .filter((s) => s.kind === 'camping' || s.kind === 'verblijf')
      .map((s) => s.label.toLowerCase())
  );
  const onGeplandeCampings = voorzieningen.filter(
    (v) => v.type === 'camping' && !alleLodgingNamen.has(v.naam.toLowerCase())
  );

  /* ---------- Render ---------- */
  if (variant === 'dashboard') {
    return (
      <div className="relative isolate w-full h-[420px] sm:h-[540px] lg:h-[82vh] lg:min-h-[700px] lg:max-h-[1050px] rounded-xl overflow-hidden border border-white/20 shadow-xl bg-[#E5E9EC]">
        <div ref={mapRef} className="w-full h-full z-0" />
        {routeBezig && (
          <div className="pointer-events-none absolute inset-0 z-[350] flex items-center justify-center bg-[#0B2735]/10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D6A23A]/40 bg-[#0B2735]/90 px-4 py-2 text-[11px] font-extrabold text-[#F4D28A] shadow-xl backdrop-blur-md">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F4D28A] border-t-transparent" />
              Route wordt berekend…
            </div>
          </div>
        )}
        {routeSource && !routeBezig && (
          <div className={`pointer-events-none absolute top-2.5 right-2.5 z-[400] max-w-[190px] rounded-xl border px-2.5 py-1.5 text-[9px] font-extrabold leading-tight backdrop-blur-md ${
            routeSource === 'ors'
              ? 'border-[#55D8CE]/30 bg-[#0B2735]/75 text-[#BFEFEA]'
              : 'border-[#D6A63A]/40 bg-[#FFF8E6]/90 text-[#7A5514]'
          }`}>
            {routeSource === 'ors'
              ? 'Route via ORS met voertuigprofiel'
              : routeSource === 'osrm'
                ? 'Route berekend'
                : 'Route-indicatie'}
          </div>
        )}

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

            <div className="flex items-center gap-1.5 border-t border-gray-100 px-1.5 py-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0B7A7B]" />
              <select
                value={kaartDag === 'alle' ? 'alle' : String(kaartDag)}
                onChange={(e) => setKaartDag(e.target.value === 'alle' ? 'alle' : Number(e.target.value))}
                className="min-w-0 flex-1 rounded-md border border-gray-200 bg-white/90 px-1.5 py-1 text-[10px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                aria-label="Filter kaart op dag"
                title="Filter kaart op dag"
              >
                <option value="alle">Alle dagen</option>
                {dayLabels.map((label, idx) => (
                  <option key={idx} value={idx}>{label}</option>
                ))}
              </select>
            </div>

            {showLegenda && (
              <div className="p-2.5 border-t border-gray-100 max-h-[34dvh] sm:max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-1 pb-2 mb-2 border-b border-gray-100">
                  {([
                    ['geplandeHighlights', 'Geplande highlights'],
                    ['nietGeplandeHighlights', 'Niet-gepland'],
                    ['campings', 'Campings'],
                    ['accommodaties', 'Accommodaties'],
                  ] as Array<[MapLaagKey, string]>).map(([key, label]) => {
                    const zichtbaar = laagZichtbaar[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setLaagZichtbaar((prev) => ({ ...prev, [key]: !prev[key] }))}
                        aria-pressed={zichtbaar}
                        className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                          zichtbaar ? 'bg-[#EEF9F9] text-[#0B2735] border border-[#0B7A7B]/25' : 'bg-gray-100 text-gray-400 border border-transparent'
                        }`}
                      >
                        {zichtbaar ? <Eye className="w-3 h-3 shrink-0 text-[#0B7A7B]" /> : <EyeOff className="w-3 h-3 shrink-0" />}
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                  <button type="button" onClick={toonAllesOpKaart} className="rounded-md border border-gray-200 px-1.5 py-1 text-[9px] font-extrabold text-[#0B2735] hover:bg-gray-50 col-span-1">Alles tonen</button>
                  <button type="button" onClick={verbergAllesOpKaart} className="rounded-md border border-gray-200 px-1.5 py-1 text-[9px] font-extrabold text-gray-600 hover:bg-gray-50 col-span-1">Alles verbergen</button>
                </div>
                <div className="border-t border-gray-100 mt-1.5 pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setShowTankstation((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showTankstation ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showTankstation ? 'Tankstations verbergen' : 'Tankstations tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-gradient-to-br from-[#C9664B] to-[#9A4330] text-[#FFF3E8] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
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
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-gradient-to-br from-[#756D8C] to-[#4E4762] text-[#F5F0FF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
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
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Ship className="w-2.5 h-2.5" />
                      </span>
                      Ferries
                    </span>
                    <span className="text-gray-400 font-medium">{ferryVoorzieningen.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCamperplaats((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showCamperplaats ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showCamperplaats ? 'Gratis camperplaatsen verbergen' : 'Gratis camperplaatsen tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-gradient-to-br from-[#1D906C] to-[#135F48] text-[#F0FDF4] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Caravan className="w-2.5 h-2.5" />
                      </span>
                      Gratis overnachten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDumpstation((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showDumpstation ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showDumpstation ? 'Dumpstations verbergen' : 'Dumpstations tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showDumpstation ? 'bg-gradient-to-br from-[#5F8494] to-[#3F5B68] text-[#EFF8FB] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Droplets className="w-2.5 h-2.5" />
                      </span>
                      Dumpstations
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'dumpstation').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowToilet((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showToilet ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showToilet ? 'Openbare toiletten verbergen' : 'Openbare toiletten tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showToilet ? 'bg-gradient-to-br from-[#5B9BC4] to-[#326786] text-[#F0F8FF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Bath className="w-2.5 h-2.5" />
                      </span>
                      Openbare toiletten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'toilet').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowParkeerplaatsen((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showParkeerplaatsen ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showParkeerplaatsen ? 'Parkeerplaatsen verbergen' : 'Parkeerplaatsen tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showParkeerplaatsen ? 'bg-gradient-to-br from-[#6B7A94] to-[#3F4C63] text-[#F4F7FB] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <span className="text-[8px] font-black leading-none">P</span>
                      </span>
                      Parkeerplaatsen
                    </span>
                    <span className="text-gray-400 font-medium">
                      {voorzieningen.filter((v) => v.type === 'parkeerplaats').length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleAlleVoorzieningen}
                    className="w-full rounded-lg border border-[#0B2735]/15 bg-white px-2 py-1.5 text-[10px] font-extrabold text-[#0B2735] hover:bg-gray-50 transition cursor-pointer"
                  >
                    {alleVoorzieningenZichtbaar ? 'Alle voorzieningen verbergen' : 'Alle voorzieningen tonen'}
                  </button>
                  <p className="px-1 pt-1 text-[8px] text-gray-400">
                    Voorzieningen: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center underline hover:text-gray-600">© OpenStreetMap contributors</a>
                  </p>

                  <button
                    type="button"
                    onClick={() => { void laadReisvoorzieningen(); }}
                    disabled={voorzieningenBusy || rexUitgeschakeld || savedVoorzieningenCompleet}
                    title={rexUitgeschakeld ? 'ReX is niet beschikbaar bij voorbeeldreizen' : savedVoorzieningenCompleet ? 'Opgeslagen reis: bewaarde voorzieningen worden getoond' : undefined}
                    className="mt-1 w-full bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] border border-teal-200 rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                  >
                    <PremiumDashboardIcon icon={Sparkles} tone="teal" size="2xs" />
                  {rexUitgeschakeld ? 'ReX niet beschikbaar bij voorbeeldreis' : savedVoorzieningenCompleet ? 'Opgeslagen voorzieningen' : voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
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
                      <p className="text-[10px] text-gray-400 px-1">
                        Geen campings in deze planning. Kies in de wizard een campingoptie of ververs de voorzieningen.
                      </p>
                    )}
                    {campingStops.map((c) => {
                      const verborgen = Boolean(verborgenMarkers[c.key]);
                      return (
                        <div key={c.key} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            onClick={() => focusStop(c.key, c.pos, c.query)}
                            className={`min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left transition cursor-pointer ${c.pos ? '' : 'opacity-90'}`}
                            title={c.pos ? 'Gepland — klik om te tonen' : 'Gepland — klik om de locatie te zoeken'}
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#14836B] to-[#0B5446] text-[#F7E7B8] ring-1 ring-[#E9C16F]/65 shadow-sm">
                              <Tent className="w-2.5 h-2.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">{c.label}</span>
                              <span className="block text-[9px] font-bold text-[#0B7A7B]">
                                {c.dayIdx !== undefined
                                  ? `Gepland · ${dayLabels[c.dayIdx] || `Dag ${c.dayIdx + 1}`}`
                                  : 'Gepland'}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(c.key)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Camping op kaart tonen' : 'Camping op kaart verbergen'}
                            aria-label={verborgen ? 'Camping op kaart tonen' : 'Camping op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                    {onGeplandeCampings.map((v) => {
                      const vPos: LatLng | null = typeof v.lat === 'number' && typeof v.lng === 'number' ? [v.lat, v.lng] : null;
                      const vQuery = `${v.naam} ${v.plaats || bestemming}`;
                      const markerKey = `rv-${v.id}`;
                      const verborgen = Boolean(verborgenMarkers[markerKey]);
                      return (
                        <div key={v.id} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            onClick={() => focusStop(markerKey, vPos, vQuery)}
                            className="min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left transition cursor-pointer"
                            title="Suggestie — klik om te tonen"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/30 shadow-sm">
                              <Tent className="w-2.5 h-2.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">{v.naam}</span>
                              <span className="block text-[9px] font-bold text-[#0B6F89]">
                                Suggestie
                                {typeof v.aanbevolenDag === 'number' && dayLabels[v.aanbevolenDag - 1]
                                  ? ` · ${dayLabels[v.aanbevolenDag - 1]}`
                                  : v.plaats
                                    ? ` · ${v.plaats}`
                                    : ''}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(markerKey)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Campingsuggestie op kaart tonen' : 'Campingsuggestie op kaart verbergen'}
                            aria-label={verborgen ? 'Campingsuggestie op kaart tonen' : 'Campingsuggestie op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hotels, B&B en vakantiehuizen uit de dagplanning */}
                {verblijfStops.length > 0 && (
                  <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Hotels &amp; accommodaties</span>
                      <span className="text-[10px] text-gray-400 font-bold">{verblijfStops.length}</span>
                    </div>
                    <div className="max-h-[100px] sm:max-h-[160px] overflow-y-auto space-y-0.5 pr-0.5">
                      {verblijfStops.map((h) => {
                        const verblijfType = h.verblijfType || 'hotel';
                        const plaats = String(h.raw?.plaats || h.raw?.regio || '').trim();
                        const links = getVerblijfLinks(h.label, plaats, verblijfType, h.raw?.affiliateUrl || h.raw?.website);
                        const verborgen = Boolean(verborgenMarkers[h.key]);
                        return (
                          <div key={h.key} className={`flex items-center gap-1 rounded-md px-1 py-1 hover:bg-gray-50 ${verborgen ? 'opacity-45' : ''}`}>
                            <button
                              type="button"
                              onClick={() => focusStop(h.key, h.pos, h.query)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                              title="Klik om te tonen"
                            >
                              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6D4C2E] to-[#3E2A19] text-[#FFF8E7] ring-1 ring-[#E9C16F]/70 shadow-sm">
                                <BedDouble className="w-2.5 h-2.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10px] font-bold text-[#0B2735]">{h.label}</span>
                                <span className="block text-[9px] font-bold text-[#8A602F]">
                                  {verblijfTypeLabel(verblijfType)}{h.dayIdx !== undefined ? ` · ${dayLabels[h.dayIdx] || `Dag ${h.dayIdx + 1}`}` : ''}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMarkerVerborgen(h.key)}
                              className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                              title={verborgen ? 'Accommodatie op kaart tonen' : 'Accommodatie op kaart verbergen'}
                              aria-label={verborgen ? 'Accommodatie op kaart tonen' : 'Accommodatie op kaart verbergen'}
                            >
                              {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <a
                              href={links.directUrl || links.zoekUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#FFF8E6] px-1.5 py-0.5 text-[9px] font-black text-[#7A5514] hover:bg-[#FFF1CC]"
                              title={`Bekijk & boek ${verblijfTypeLabel(verblijfType).toLowerCase()}`}
                            >
                              Boek ↗
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Alternatieve accommodaties: niet gepland, individueel te verbergen */}
                {alternatieveStops.length > 0 && (
                  <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Nog niet gepland · accommodaties</span>
                      <span className="text-[10px] text-gray-400 font-bold">{alternatieveStops.length}</span>
                    </div>
                    <div className="max-h-[110px] overflow-y-auto space-y-0.5 pr-0.5">
                      {alternatieveStops.map((s) => {
                        const isHotel = s.kind === 'verblijf';
                        const verblijfType = s.verblijfType || (isHotel ? 'hotel' : 'camping');
                        const plaats = String(s.raw?.plaats || s.raw?.regio || '').trim();
                        const links = isHotel
                          ? getVerblijfLinks(s.label, plaats, verblijfType, s.raw?.affiliateUrl || s.raw?.website)
                          : getCampingLinks(s.label, plaats, s.raw?.affiliateUrl || null);
                        const verborgen = Boolean(verborgenMarkers[s.key]);
                        return (
                          <div key={s.key} className={`flex items-center gap-0.5 rounded-md px-1 py-1 hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                            <button
                              type="button"
                              onClick={() => focusStop(s.key, s.pos, s.query)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                              title="Niet gepland — klik om te tonen"
                            >
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full shadow-sm ${isHotel ? 'bg-gradient-to-br from-[#6B5B4B] to-[#3E2A19] text-[#FFF8E7]' : 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF]'} ring-1 ring-white/30`}>
                                {isHotel ? <BedDouble className="w-2.5 h-2.5" /> : <Tent className="w-2.5 h-2.5" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10px] font-bold text-[#0B2735]">{s.label}</span>
                                <span className="block text-[9px] font-bold text-[#0B6F89]">
                                  Niet gepland{s.dayIdx !== undefined ? ` · ${dayLabels[s.dayIdx] || `Dag ${s.dayIdx + 1}`}` : ''} · {verblijfTypeLabel(verblijfType)}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMarkerVerborgen(s.key)}
                              className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                              title={verborgen ? 'Alternatief op kaart tonen' : 'Alternatief op kaart verbergen'}
                              aria-label={verborgen ? 'Alternatief op kaart tonen' : 'Alternatief op kaart verbergen'}
                            >
                              {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <a
                              href={links.directUrl || links.zoekUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#FFF8E6] px-1.5 py-0.5 text-[9px] font-black text-[#7A5514] hover:bg-[#FFF1CC]"
                              title={isHotel ? `Bekijk & boek ${verblijfTypeLabel(verblijfType).toLowerCase()}` : 'Zoek & boek camping'}
                            >
                              {links.directUrl ? 'Boek ↗' : 'Zoek ↗'}
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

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
                      const markerKey = `hl-${h.key}`;
                      const verborgen = Boolean(verborgenMarkers[markerKey]);
                      return (
                        <div key={h.key} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            disabled={!h.pos}
                            onClick={() => focusMarker(markerKey, h.pos)}
                            className="min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left disabled:opacity-50 cursor-pointer"
                          >
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full shadow-sm ${isPlanned ? 'bg-gradient-to-br from-[#F1CE7E] to-[#D6A23A] text-[#0B2735] ring-1 ring-white/50' : 'bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#E9C16F] ring-1 ring-[#E9C16F]/70'}`}>
                              <Star className="w-2.5 h-2.5 fill-current" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">
                                {h.naam}
                                {(h.island || h.ferryNodig) && <span title="Eilandhighlight – veerboot nodig"> ⚠</span>}
                              </span>
                              <span className={`block text-[9px] font-bold ${isPlanned ? 'text-[#9A6B18]' : 'text-[#0B4455]'}`}>
                                {isPlanned ? `Gepland in ${dayLabels[dayIdx] || `Dag ${dayIdx + 1}`}` : 'Nog niet gepland'}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(markerKey)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                            aria-label={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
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

        <div className="absolute bottom-12 right-3 z-[400] pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openRouteNavigatie(false)}
            className="bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold px-3.5 py-2 rounded-xl text-xs shadow-xl flex items-center gap-2 transition border border-white/20 cursor-pointer"
          >
            <PremiumDashboardIcon icon={Compass} tone="glass" size="xs" />
            <span>{navStandaard ? `Navigeer met ${navigatieAppInfo(navStandaard).label}` : 'Navigeer'}</span>
          </button>
          <button
            type="button"
            onClick={() => openRouteNavigatie(true)}
            aria-label="Kies navigatie-app"
            title="Kies navigatie-app"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0E2931] text-white shadow-xl border border-white/20 hover:bg-[#0B7A7B] transition cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => { setNavModalModus('instellingen'); setNavModalOpen(true); }}
            aria-label="Navigatie-instellingen"
            title="Navigatie-instellingen"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[#0B2735] shadow-xl border border-gray-200 hover:bg-white transition cursor-pointer"
          >
            <SettingsIcon className="h-4 w-4" />
          </button>
        </div>

        <NavigatieKeuzeModal
          open={navModalOpen}
          modus={navModalModus}
          context={navContext}
          standaard={navStandaard}
          onStandaardChange={wijzigNavStandaard}
          onNavigeer={(app) => {
            if (navContext) openNavigatieApp(app, navContext.doel);
            setNavModalOpen(false);
          }}
          onGpx={() => {
            setNavModalOpen(false);
            onExportGpx?.();
          }}
          onOpenInstellingen={() => setNavModalModus('instellingen')}
          onClose={() => setNavModalOpen(false)}
        />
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

          <div className="absolute bottom-3 right-3 z-[400] flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openRouteNavigatie(false)}
              className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs shadow-xl flex items-center gap-2 transition border border-white/20 cursor-pointer"
            >
              <span>{navStandaard ? `Navigeer met ${navigatieAppInfo(navStandaard).label}` : 'Navigeer'}</span>
              <ExternalLink className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openRouteNavigatie(true)}
              aria-label="Kies navigatie-app"
              title="Kies navigatie-app"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B7A7B] text-white shadow-xl border border-white/20 hover:bg-teal-700 transition cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => { setNavModalModus('instellingen'); setNavModalOpen(true); }}
              aria-label="Navigatie-instellingen"
              title="Navigatie-instellingen"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/95 text-[#0B2735] shadow-xl border border-gray-200 hover:bg-white transition cursor-pointer"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
          <NavigatieKeuzeModal
            open={navModalOpen}
            modus={navModalModus}
            context={navContext}
            standaard={navStandaard}
            onStandaardChange={wijzigNavStandaard}
            onNavigeer={(app) => {
              if (navContext) openNavigatieApp(app, navContext.doel);
              setNavModalOpen(false);
            }}
            onGpx={() => {
              setNavModalOpen(false);
              onExportGpx?.();
            }}
            onOpenInstellingen={() => setNavModalModus('instellingen')}
            onClose={() => setNavModalOpen(false)}
          />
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
            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10 space-y-2">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em]">Kaartfilters</p>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D6A23A]" />
                <select
                  value={kaartDag === 'alle' ? 'alle' : String(kaartDag)}
                  onChange={(e) => setKaartDag(e.target.value === 'alle' ? 'alle' : Number(e.target.value))}
                  className="min-w-0 flex-1 rounded-md border border-white/20 bg-[#0B2735]/80 px-2 py-1 text-[10px] font-bold text-white outline-none"
                  aria-label="Filter kaart op dag"
                >
                  <option value="alle">Alle dagen</option>
                  {dayLabels.map((label, idx) => (
                    <option key={idx} value={idx}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {([
                  ['geplandeHighlights', 'Geplande highlights'],
                  ['nietGeplandeHighlights', 'Niet-gepland'],
                  ['campings', 'Campings'],
                  ['accommodaties', 'Accommodaties'],
                ] as Array<[MapLaagKey, string]>).map(([key, label]) => {
                  const zichtbaar = laagZichtbaar[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLaagZichtbaar((prev) => ({ ...prev, [key]: !prev[key] }))}
                      aria-pressed={zichtbaar}
                      className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[9px] font-bold transition cursor-pointer ${
                        zichtbaar ? 'bg-white/10 text-white border border-white/15' : 'bg-white/5 text-gray-500 border border-transparent'
                      }`}
                    >
                      {zichtbaar ? <Eye className="w-3 h-3 shrink-0 text-[#D6A23A]" /> : <EyeOff className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={toonAllesOpKaart} className="flex-1 rounded-md border border-white/15 bg-white/10 px-1.5 py-1 text-[9px] font-extrabold text-white hover:bg-white/20">Alles tonen</button>
                <button type="button" onClick={verbergAllesOpKaart} className="flex-1 rounded-md border border-white/15 bg-white/5 px-1.5 py-1 text-[9px] font-extrabold text-gray-300 hover:bg-white/10">Alles verbergen</button>
              </div>
            </section>

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3">Route</p>
              <ul className="space-y-2">
                <li className="flex items-center gap-2 font-bold text-[11px]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#F3D58A] ring-2 ring-[#E9C16F]/70 shadow-sm">
                    <Flag className="w-2.5 h-2.5" />
                  </span>
                  {vertrek || 'Start'}
                </li>
                <li className="flex items-center gap-2 font-bold text-[11px]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#F3D58A] ring-2 ring-[#E9C16F]/70 shadow-sm">
                    <MapPin className="w-2.5 h-2.5" />
                  </span>
                  {bestemming || 'Bestemming'}
                </li>
              </ul>
            </section>

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                <Tent className="w-3.5 h-3.5 text-[#55D8CE]" /> Geselecteerde campings ({campingStops.length})
              </p>
              {campingStops.length === 0 && <p className="text-gray-400 text-[10px]">Geen campings in deze planning.</p>}
              <ul className="space-y-1.5">
                {campingStops.map((s) => (
                  <li key={s.key}>
                    <button
                      onClick={() => focusStop(s.key, s.pos, s.query)}
                      className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5 cursor-pointer"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#14836B] to-[#0B5446] text-[#F7E7B8] ring-1 ring-[#E9C16F]/65 shadow-sm">
                        <Tent className="w-3 h-3" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold truncate text-[10px]">{s.label}</span>
                        <span className="block text-[9px] text-gray-400">{s.dayIdx !== undefined ? dayLabels[s.dayIdx] : ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {verblijfStops.length > 0 && (
              <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
                <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                  <BedDouble className="w-3.5 h-3.5 text-[#E9C16F]" /> Hotels &amp; accommodaties ({verblijfStops.length})
                </p>
                <ul className="space-y-1.5">
                  {verblijfStops.map((s) => {
                    const verblijfType = s.verblijfType || 'hotel';
                    const plaats = String(s.raw?.plaats || s.raw?.regio || '').trim();
                    const links = getVerblijfLinks(s.label, plaats, verblijfType, s.raw?.affiliateUrl || s.raw?.website);
                    return (
                      <li key={s.key} className="flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => focusStop(s.key, s.pos, s.query)}
                          className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6D4C2E] to-[#3E2A19] text-[#FFF8E7] ring-1 ring-[#E9C16F]/70 shadow-sm">
                            <BedDouble className="w-3 h-3" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold truncate text-[10px]">{s.label}</span>
                            <span className="block text-[9px] text-gray-400">
                              {verblijfTypeLabel(verblijfType)}{s.dayIdx !== undefined ? ` · ${dayLabels[s.dayIdx]}` : ''}
                            </span>
                          </span>
                        </button>
                        <a
                          href={links.directUrl || links.zoekUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#D6A23A]/15 px-2 py-1 text-[9px] font-black text-[#F4D28A] hover:bg-[#D6A23A]/25"
                        >
                          Boek ↗
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-[#E9C16F]" /> Highlights in de regio ({highlights.length})
              </p>
              {highlights.length === 0 && <p className="text-gray-400 text-[10px]">Geen highlights beschikbaar.</p>}
              <ul className="space-y-1.5">
                {highlightsGesorteerd.map((h) => {
                  const dayIdx = planned[h.key];
                  const isPlanned = dayIdx !== undefined;
                  const markerKey = `hl-${h.key}`;
                  const verborgen = Boolean(verborgenMarkers[markerKey]);
                  return (
                    <li key={h.key} className={`flex items-start gap-0.5 rounded-lg hover:bg-white/10 ${verborgen ? 'opacity-45' : ''}`}>
                      <button
                        onClick={() => focusMarker(markerKey, h.pos)}
                        disabled={!h.pos}
                        className="min-w-0 flex-1 text-left flex items-start gap-2 px-2 py-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ring-1 shadow-sm ${
                            isPlanned
                              ? 'bg-gradient-to-br from-[#F1CE7E] to-[#D6A23A] text-[#0B2735] ring-white/40'
                              : 'bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#E9C16F] ring-[#E9C16F]/70'
                          }`}
                        >
                          <Star className="w-3 h-3 fill-current" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold truncate text-[10px]">
                            {h.naam}
                            {(h.island || h.ferryNodig) && <span title="Eilandhighlight – veerboot nodig"> ⚠</span>}
                          </span>
                          <span className="block text-[9px] text-gray-400">
                            {isPlanned
                              ? `In planning · ${dayLabels[dayIdx] ?? ''}`
                              : h.pos
                              ? 'Klik om te bekijken en toe te voegen'
                              : 'Locatie wordt gezocht…'}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMarkerVerborgen(markerKey)}
                        className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                        aria-label={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                      >
                        {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-gradient-to-br from-[#C9664B] to-[#9A4330] text-[#FFF3E8] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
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
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-gradient-to-br from-[#756D8C] to-[#4E4762] text-[#F5F0FF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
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
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Ship className="w-2.5 h-2.5" />
                    </span>
                    Ferries
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{ferryVoorzieningen.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCamperplaats((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showCamperplaats ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-gradient-to-br from-[#1D906C] to-[#135F48] text-[#F0FDF4] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Caravan className="w-2.5 h-2.5" />
                    </span>
                    Gratis overnachten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDumpstation((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showDumpstation ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showDumpstation ? 'bg-gradient-to-br from-[#5F8494] to-[#3F5B68] text-[#EFF8FB] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Droplets className="w-2.5 h-2.5" />
                    </span>
                    Dumpstations
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'dumpstation').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowToilet((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showToilet ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showToilet ? 'bg-gradient-to-br from-[#5B9BC4] to-[#326786] text-[#F0F8FF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Bath className="w-2.5 h-2.5" />
                    </span>
                    Openbare toiletten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'toilet').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowParkeerplaatsen((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showParkeerplaatsen ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showParkeerplaatsen ? 'bg-gradient-to-br from-[#6B7A94] to-[#3F4C63] text-[#F4F7FB] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <span className="text-[8px] font-black leading-none">P</span>
                    </span>
                    Parkeerplaatsen
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">
                    {voorzieningen.filter((v) => v.type === 'parkeerplaats').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleAlleVoorzieningen}
                  className="w-full rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[10px] font-extrabold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  {alleVoorzieningenZichtbaar ? 'Alle voorzieningen verbergen' : 'Alle voorzieningen tonen'}
                </button>
                <p className="px-2 pt-1 text-[8px] text-gray-400">
                  Voorzieningen: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center underline hover:text-white/70">© OpenStreetMap contributors</a>
                </p>
                <button
                  type="button"
                  onClick={() => { void laadReisvoorzieningen(); }}
                disabled={voorzieningenBusy || rexUitgeschakeld || savedVoorzieningenCompleet}
                  title={rexUitgeschakeld ? 'ReX is niet beschikbaar bij voorbeeldreizen' : savedVoorzieningenCompleet ? 'Opgeslagen reis: bewaarde voorzieningen worden getoond' : undefined}
                  className="mt-1 w-full bg-white/10 hover:bg-white/20 text-white rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default border border-white/15"
                >
                  {rexUitgeschakeld ? 'ReX niet beschikbaar bij voorbeeldreis' : savedVoorzieningenCompleet ? 'Opgeslagen voorzieningen' : voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
                </button>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}
