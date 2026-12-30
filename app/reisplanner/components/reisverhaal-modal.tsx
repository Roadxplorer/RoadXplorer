'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudRain,
  Fuel,
  ImagePlus,
  Loader2,
  MapPin,
  PenLine,
  Plus,
  Route,
  Snowflake,
  Sparkles,
  Sun,
  Sunset,
  Tent,
  Trash2,
  X,
} from 'lucide-react';
import {
  verplaatsDagboekFoto,
  verwijderDagboekFoto,
  voegDagboekFotosToe,
  wisExifGegevensVoorDag,
  type DagboekData,
  type DagboekFoto,
  type DagboekItem,
  type DagboekMoment,
  type VerhaalBron,
} from '../dagboek-opslag';
import {
  bepaalVerhaalBron,
  bouwDagChips,
  bouwDagRouteData,
  bouwDagStatistieken,
  bouwDagVerhaal,
  bouwFotoMatch,
  formatDatumNl,
  formatEuro,
  formatKm,
  formatUren,
  maakFotoFeiten,
  type DagRouteData,
  type RouteCoord,
} from '../reisverhaal';

type DagRecord = Record<string, unknown>;

interface ReisverhaalModalProps {
  open: boolean;
  dagen: DagRecord[];
  startIndex: number;
  reisSleutel: string;
  profiel?: unknown;
  dagboek: DagboekData;
  routeGeometry?: Array<[number, number]> | null;
  effectiefVerbruik: number;
  brandstofPrijs: number;
  onDagboekWijzigen: (sleutel: string, wijziging: (huidig: DagboekItem) => DagboekItem) => void;
  onActiveDagChange?: (index: number) => void;
  onVerwijderDag?: (index: number) => void;
  onClose: () => void;
}

function isObject(waarde: unknown): waarde is DagRecord {
  return Boolean(waarde) && typeof waarde === 'object' && !Array.isArray(waarde);
}

function objectVan(waarde: unknown): DagRecord {
  return isObject(waarde) ? waarde : {};
}

function tekstVan(waarde: unknown): string {
  return typeof waarde === 'string' ? waarde.trim() : '';
}

function getalVan(waarde: unknown): number | null {
  if (typeof waarde === 'number' && Number.isFinite(waarde)) return waarde;
  if (typeof waarde === 'string' && waarde.trim()) {
    const parsed = Number(waarde.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function dagSleutelVan(dag: unknown, index: number): string {
  return tekstVan(objectVan(dag).dagNr) || `dag-${index + 1}`;
}

function datumVanDag(dag: unknown, index: number, profiel: unknown): string | null {
  const obj = objectVan(dag);
  const eigenDatum = tekstVan(obj.datum);
  const match = eigenDatum.match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const startDatum = tekstVan(objectVan(profiel).startDatum);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDatum)) return null;
  const datum = new Date(`${startDatum}T00:00:00Z`);
  if (Number.isNaN(datum.getTime())) return null;
  datum.setUTCDate(datum.getUTCDate() + index);
  return datum.toISOString().slice(0, 10);
}

function stripFotoExif(foto: DagboekFoto): DagboekFoto {
  const kopie: DagboekFoto = { ...foto };
  delete kopie.genomenOp;
  delete kopie.locatieNaam;
  delete kopie.locatieDagIdx;
  return kopie;
}

function fotoMomentLabel(foto: DagboekFoto): string {
  const delen: string[] = [];
  if (foto.genomenOp) {
    const [datum, tijd] = foto.genomenOp.split('T');
    delen.push(`${formatDatumNl(datum)}${tijd ? ` · ${tijd}` : ''}`);
  }
  if (foto.locatieNaam) delen.push(foto.locatieNaam);
  return delen.join(' · ');
}

function maakMomentId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // fallback hieronder
  }
  return `moment-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function initialenIndex(startIndex: number, lengte: number): number {
  if (lengte <= 0) return 0;
  return Math.min(Math.max(0, startIndex), lengte - 1);
}

/* ---------- Optionele weerchip (alleen bij exacte forecast) ---------- */

function weerLabel(code: number): string {
  if (code === 0) return 'Zonnig';
  if (code <= 3) return 'Bewolkt';
  if (code <= 48) return 'Mist';
  if (code <= 57) return 'Motregen';
  if (code <= 67) return 'Regen';
  if (code <= 77) return 'Sneeuw';
  if (code <= 82) return 'Buien';
  if (code <= 86) return 'Sneeuwbuien';
  return 'Onweer';
}

function WeerIcoon({ code, className }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={className} />;
  if (code <= 3) return <Cloud className={className} />;
  if (code <= 77) return <Snowflake className={className} />;
  return <CloudRain className={className} />;
}

function DagWeerChipInner({
  plaats,
  datum,
  coord,
}: {
  plaats: string;
  datum: string;
  coord: RouteCoord | null;
}) {
  const [weer, setWeer] = useState<{ temp: number; code: number } | null>(null);

  useEffect(() => {
    let actief = true;
    const controller = new AbortController();
    (async () => {
      try {
        let lat = coord?.lat ?? null;
        let lng = coord?.lng ?? null;
        if (lat === null || lng === null) {
          const geo = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(plaats)}&count=1&language=nl&format=json`,
            { signal: controller.signal }
          );
          if (!geo.ok) return;
          const geoData: unknown = await geo.json();
          const results = Array.isArray(objectVan(geoData).results) ? objectVan(geoData).results : [];
          const eerste = objectVan(Array.isArray(results) ? results[0] : null);
          const gLat = getalVan(eerste.latitude);
          const gLng = getalVan(eerste.longitude);
          if (gLat === null || gLng === null) return;
          lat = gLat;
          lng = gLng;
        }
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto&forecast_days=16`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data: unknown = await res.json();
        const daily = objectVan(objectVan(data).daily);
        const tijden = Array.isArray(daily.time) ? daily.time : [];
        const index = tijden.findIndex((tijd) => tijd === datum);
        if (index < 0) return;
        const max = getalVan(Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[index] : null);
        const min = getalVan(Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[index] : null);
        const code = getalVan(Array.isArray(daily.weathercode) ? daily.weathercode[index] : null) ?? 0;
        if (!actief || (max === null && min === null)) return;
        const temp = Math.round(((max ?? min ?? 0) + (min ?? max ?? 0)) / 2);
        setWeer({ temp, code });
      } catch {
        // geen exacte verwachting beschikbaar: chip weglaten
      }
    })();
    return () => {
      actief = false;
      controller.abort();
    };
  }, [plaats, datum, coord]);

  if (!weer) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/90">
      <WeerIcoon code={weer.code} className="h-3.5 w-3.5 text-[#E9C16F]" />
      {weer.temp > 0 ? `+${weer.temp}` : weer.temp}°C · {weerLabel(weer.code)}
    </span>
  );
}

/* ---------- Route-illustratie ---------- */

function DagWeerChip({
  plaats,
  datum,
  coord,
}: {
  plaats: string;
  datum: string | null;
  coord: RouteCoord | null;
}) {
  if (!plaats || !datum) return null;
  return (
    <DagWeerChipInner
      key={`${plaats}|${datum}|${coord?.lat ?? ''}|${coord?.lng ?? ''}`}
      plaats={plaats}
      datum={datum}
      coord={coord}
    />
  );
}

function padNaarSvg(punten: Array<{ x: number; y: number }>): string {
  if (punten.length < 2) return '';
  const punt = (p: { x: number; y: number }) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  let d = `M ${punt(punten[0])}`;
  for (let i = 0; i < punten.length - 1; i += 1) {
    const p0 = punten[Math.max(0, i - 1)];
    const p1 = punten[i];
    const p2 = punten[i + 1];
    const p3 = punten[Math.min(punten.length - 1, i + 2)];
    const cp1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const cp2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C ${punt(cp1)}, ${punt(cp2)}, ${punt(p2)}`;
  }
  return d;
}

function RouteIllustratie({
  route,
  dagNr,
}: {
  route: DagRouteData;
  dagNr: string;
}) {
  const breedte = 620;
  const hoogte = 320;
  const links = 64;
  const rechts = 556;
  const boven = 66;
  const onder = 252;

  const punten = useMemo(() => {
    const coordPunten: Array<{ coord: RouteCoord; label: string; soort: 'start' | 'eind' | 'stop' }> = [];
    if (route.startCoord) coordPunten.push({ coord: route.startCoord, label: route.startLabel, soort: 'start' });
    route.stops.forEach((stop) => coordPunten.push({ coord: stop.coord, label: stop.label, soort: 'stop' }));
    if (route.eindCoord) coordPunten.push({ coord: route.eindCoord, label: route.eindLabel, soort: 'eind' });
    const routePad = route.pad.length > 1 ? route.pad : coordPunten.map((punt) => punt.coord);
    if (routePad.length > 1 && coordPunten.length > 1) {
      const alle = [...routePad, ...coordPunten.map((punt) => punt.coord)];
      const minLat = Math.min(...alle.map((coord) => coord.lat));
      const maxLat = Math.max(...alle.map((coord) => coord.lat));
      const minLng = Math.min(...alle.map((coord) => coord.lng));
      const maxLng = Math.max(...alle.map((coord) => coord.lng));
      const latBereik = Math.max(0.02, maxLat - minLat);
      const lngBereik = Math.max(0.02, maxLng - minLng);
      const project = (coord: RouteCoord) => ({
        x: links + ((coord.lng - minLng) / lngBereik) * (rechts - links),
        y: onder - ((coord.lat - minLat) / latBereik) * (onder - boven),
      });
      return {
        pad: routePad.map(project),
        markers: coordPunten.map((punt) => ({ ...punt, ...project(punt.coord) })),
        heeftRoute: true,
      };
    }
    const markers: Array<{ label: string; soort: 'start' | 'eind' | 'stop'; x: number; y: number }> = [
      { label: route.startLabel, soort: 'start', x: 84, y: 222 },
      ...route.stops.map((stop, index) => ({
        label: stop.label,
        soort: 'stop' as const,
        x: 188 + (route.stops.length > 1 ? index * (236 / Math.max(1, route.stops.length - 1)) : 130),
        y: index % 2 === 0 ? 122 : 172,
      })),
      { label: route.eindLabel, soort: 'eind', x: 534, y: 92 },
    ];
    return {
      pad: markers,
      markers,
      heeftRoute: false,
    };
  }, [route]);

  const pad = useMemo(() => padNaarSvg(punten.pad), [punten]);
  const zichtbareMarkers = useMemo(() => punten.markers.slice(0, 6), [punten]);
  const markerLayout = useMemo(() => {
    const bezet: Array<{ x: number; y: number; w: number; h: number }> = [];
    const raakt = (x: number, y: number, w: number, h: number) => bezet.some((r) => (
      x < r.x + r.w + 4 && x + w + 4 > r.x && y < r.y + r.h + 4 && y + h + 4 > r.y
    ));
    return zichtbareMarkers.map((marker) => {
      const labelBreedte = Math.min(172, Math.max(66, marker.label.length * 5.6 + 22));
      const kandidaten = [
        { x: marker.x - labelBreedte / 2, y: marker.y - 36 },
        { x: marker.x - labelBreedte / 2, y: marker.y + 18 },
        { x: marker.x + 13, y: marker.y - 11 },
        { x: marker.x - labelBreedte - 13, y: marker.y - 11 },
        { x: marker.x - labelBreedte / 2, y: marker.y - 62 },
        { x: marker.x - labelBreedte / 2, y: marker.y + 44 },
      ];
      let gekozen = kandidaten[0];
      for (const kandidaat of kandidaten) {
        const x = Math.min(breedte - labelBreedte - 8, Math.max(8, kandidaat.x));
        const y = Math.min(hoogte - 30, Math.max(8, kandidaat.y));
        if (!raakt(x, y, labelBreedte, 22)) {
          gekozen = { x, y };
          break;
        }
      }
      const x = Math.min(breedte - labelBreedte - 8, Math.max(8, gekozen.x));
      const y = Math.min(hoogte - 30, Math.max(8, gekozen.y));
      bezet.push({ x, y, w: labelBreedte, h: 22 });
      return { ...marker, labelBreedte, labelX: x, labelY: y };
    });
  }, [zichtbareMarkers]);
  const midden = punten.pad.length > 2 ? punten.pad[Math.floor(punten.pad.length * 0.48)] : { x: 310, y: 185 };

  return (
    <div className="relative overflow-hidden rounded-[22px] border border-[#D9CBB0] bg-[#F7F1E3] p-2 shadow-[0_16px_40px_-24px_rgba(11,39,53,0.55)]">
      <div className="pointer-events-none absolute inset-0 opacity-[0.35]" style={{
        backgroundImage: 'radial-gradient(#c7b593 0.7px, transparent 0.7px), radial-gradient(#fffaf0 0.7px, transparent 0.7px)',
        backgroundSize: '11px 11px, 11px 11px',
        backgroundPosition: '0 0, 5px 5px',
      }} />
      <div className="relative flex items-center justify-between px-2 pt-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#806b4b]">
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-3 w-3" /> Routekaart</span>
        <span>{dagNr}</span>
      </div>
      <svg viewBox={`0 0 ${breedte} ${hoogte}`} className="relative h-auto w-full" role="img" aria-label={`Route-illustratie van ${route.startLabel} naar ${route.eindLabel}`}>
        <defs>
          <filter id="reisverhaal-schaduw" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#6d5c40" floodOpacity="0.16" />
          </filter>
          <linearGradient id="reisverhaal-land" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EDE3CF" />
            <stop offset="100%" stopColor="#E4D5B8" />
          </linearGradient>
        </defs>

        {/* Zachte landschapsvlakken */}
        <path d="M0 246 C90 196 160 224 238 196 C320 166 384 214 470 174 C534 144 580 162 620 140 L620 320 L0 320 Z" fill="url(#reisverhaal-land)" />
        <path d="M0 274 C110 232 188 264 286 238 C382 212 438 252 520 224 C566 208 596 218 620 206 L620 320 L0 320 Z" fill="#DDE9E4" opacity="0.82" />
        <path d="M0 294 C126 262 208 290 322 268 C438 246 512 278 620 248 L620 320 L0 320 Z" fill="#C9DDD5" opacity="0.72" />

        {/* Zachte heuvels en bomen */}
        <path d="M42 218 Q88 158 138 208 Q166 178 204 216 Z" fill="#B9CCB7" opacity="0.7" />
        <path d="M432 148 Q476 92 522 144 Q548 114 588 146 Z" fill="#AFC4B1" opacity="0.65" />
        {[[80, 208], [112, 218], [486, 150], [516, 158], [548, 172]].map(([x, y], index) => (
          <g key={index} transform={`translate(${x} ${y})`}>
            <rect x="-1" y="4" width="2.4" height="9" fill="#8B7959" />
            <path d="M0 0 L-6 7 L6 7 Z M0 4 L-5 10 L5 10 Z" fill="#6F8F72" />
          </g>
        ))}

        {/* Route */}
        {pad ? (
          <>
            <path d={pad} fill="none" stroke="#FDFBF5" strokeWidth="10" strokeLinecap="round" opacity="0.9" />
            <path d={pad} fill="none" stroke="#B98222" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="1 9" />
          </>
        ) : null}

        {/* Originele camper-illustratie */}
        <g transform={`translate(${midden.x - 28} ${Math.min(276, midden.y + 42)}) rotate(-4)`} filter="url(#reisverhaal-schaduw)">
          <rect x="0" y="12" width="64" height="25" rx="8" fill="#F2E6CD" stroke="#355d4f" strokeWidth="1.6" />
          <path d="M14 12 L20 3 L49 3 L56 12 Z" fill="#F8EEDB" stroke="#355d4f" strokeWidth="1.6" />
          <rect x="22" y="6" width="23" height="5" rx="1.5" fill="#7FAFA4" opacity="0.9" />
          <rect x="6" y="18" width="12" height="8" rx="2" fill="#9BC1B7" />
          <rect x="49" y="18" width="10" height="8" rx="2" fill="#9BC1B7" />
          <path d="M2 32 L62 32 L66 28" stroke="#355d4f" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="16" cy="39" r="6.5" fill="#273f3b" />
          <circle cx="16" cy="39" r="2.6" fill="#F2E6CD" />
          <circle cx="50" cy="39" r="6.5" fill="#273f3b" />
          <circle cx="50" cy="39" r="2.6" fill="#F2E6CD" />
          <circle cx="64" cy="26" r="1.8" fill="#D6A23A" />
        </g>

        {/* Stopmarkers en labels */}
        {markerLayout.map((marker, index) => {
          const isStart = marker.soort === 'start';
          const isEind = marker.soort === 'eind';
          const { labelBreedte, labelX, labelY } = marker;
          const kleur = isStart ? '#357B75' : isEind ? '#B98222' : '#F7F1E3';
          const rand = isStart || isEind ? '#FDFBF5' : '#B98222';
          return (
            <g key={`${marker.label}-${index}`}>
              <circle cx={marker.x} cy={marker.y} r={isStart || isEind ? 9 : 6} fill={kleur} stroke={rand} strokeWidth="3" />
              <circle cx={marker.x} cy={marker.y} r="2.2" fill="#FDFBF5" />
              <g transform={`translate(${labelX} ${labelY})`}>
                <rect width={labelBreedte} height="22" rx="11" fill="#FDFBF5" opacity="0.94" stroke="#D9CBB0" strokeWidth="1" />
                <text x={labelBreedte / 2} y="14.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0B2735">
                  {marker.label.length > 25 ? `${marker.label.slice(0, 23)}…` : marker.label}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <div className="relative flex items-center gap-2 px-2 pb-1 text-[9px] font-semibold text-[#806b4b]">
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#357B75]" /> Start</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#B98222]" /> Aankomst</span>
        <span className="ml-auto">Gebaseerd op jullie dagplanning</span>
      </div>
    </div>
  );
}

/* ---------- Hoofdmodal ---------- */

export default function ReisverhaalModal({
  open,
  dagen,
  startIndex,
  reisSleutel,
  profiel,
  dagboek,
  routeGeometry,
  effectiefVerbruik,
  brandstofPrijs,
  onDagboekWijzigen,
  onActiveDagChange,
  onVerwijderDag,
  onClose,
}: ReisverhaalModalProps) {
  const [weergaveIdx, setWeergaveIdx] = useState(() => initialenIndex(startIndex, dagen.length));
  const [flipRichting, setFlipRichting] = useState<'volgende' | 'vorige' | null>(null);
  const [verhaalTekst, setVerhaalTekst] = useState('');
  const [verhaalBron, setVerhaalBron] = useState<VerhaalBron>('auto');
  const [aiBezig, setAiBezig] = useState(false);
  const [aiFout, setAiFout] = useState<string | null>(null);
  const [fotoBezig, setFotoBezig] = useState(false);
  const [fotoFout, setFotoFout] = useState<string | null>(null);
  const [nieuwMomentType, setNieuwMomentType] = useState<'hoogtepunt' | 'anekdote' | null>(null);
  const [nieuwMomentTekst, setNieuwMomentTekst] = useState('');
  const [nieuwMomentTitel, setNieuwMomentTitel] = useState('');
  const [opslaanMelding, setOpslaanMelding] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const flipTimerRef = useRef<number | null>(null);
  const geladenDagRef = useRef<string | null>(null);
  const verhaalDagRef = useRef<string | null>(null);

  const dag = useMemo<DagRecord>(() => dagen[weergaveIdx] || {}, [dagen, weergaveIdx]);
  const dagSleutel = dagSleutelVan(dag, weergaveIdx);
  const dagNr = tekstVan(dag.dagNr) || `Dag ${weergaveIdx + 1}`;
  const item = dagboek[dagSleutel] || { notitie: '', fotos: [] };
  const fotos = useMemo<DagboekFoto[]>(() => (Array.isArray(item.fotos) ? item.fotos : []), [item.fotos]);
  const momenten = Array.isArray(item.momenten) ? item.momenten : [];
  const exifGebruik = item.exifGebruik === true;
  const fotosVoorVerhaal = useMemo<DagboekFoto[]>(() => (exifGebruik ? fotos : []), [exifGebruik, fotos]);
  const fotoFeiten = useMemo(() => maakFotoFeiten(fotosVoorVerhaal), [fotosVoorVerhaal]);
  const verhaalBronType = useMemo(() => bepaalVerhaalBron(fotosVoorVerhaal), [fotosVoorVerhaal]);
  const fotoMatch = useMemo(
    () => bouwFotoMatch({ fotos: fotosVoorVerhaal, dag, dagIndex: weergaveIdx, dagen, profiel }),
    [fotosVoorVerhaal, dag, weergaveIdx, dagen, profiel]
  );

  const startpunt = tekstVan(dag.startpunt) || tekstVan(objectVan(dagen[weergaveIdx - 1]).eindpunt);
  const eindpunt = tekstVan(dag.eindpunt);
  const titel = tekstVan(dag.titel);
  const campingRuw = dag.acsiCamping ?? dag.overnachting ?? dag.accommodatie;
  const camping = typeof campingRuw === 'string' ? { naam: campingRuw } : objectVan(campingRuw);
  const campingNaam = tekstVan(camping.naam) || tekstVan(camping.name);
  const campingPlaats = tekstVan(camping.plaats) || tekstVan(camping.regio);
  const campingPrijs = getalVan(camping.prijs);
  const campingWebsite = tekstVan(camping.website) || tekstVan(camping.url) || tekstVan(camping.boekingsUrl);
  const campingZoekUrl = `https://www.google.com/search?q=${encodeURIComponent(`${campingNaam || eindpunt || 'camping'} ${campingPlaats || eindpunt || ''} camping`.trim())}`;
  const campingHref = /^https?:\/\//i.test(campingWebsite) ? campingWebsite : campingZoekUrl;

  const extraHighlights = (Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [])
    .map((highlight) => objectVan(highlight))
    .filter((highlight) => tekstVan(highlight.naam) || tekstVan(highlight.titel));
  const ochtend = tekstVan(dag.ochtendActiviteit);
  const middag = tekstVan(dag.middagActiviteit);

  const autoVerhaal = useMemo(
    () => bouwDagVerhaal({ dag, dagIndex: weergaveIdx, dagen, profiel, fotos: fotosVoorVerhaal }),
    [dag, weergaveIdx, dagen, profiel, fotosVoorVerhaal]
  );
  const chips = useMemo(
    () => bouwDagChips({ dag, dagIndex: weergaveIdx, profiel }),
    [dag, weergaveIdx, profiel]
  );
  const statistieken = useMemo(
    () => bouwDagStatistieken({ dag, effectiefVerbruik, brandstofPrijs }),
    [dag, effectiefVerbruik, brandstofPrijs]
  );
  const routeData = useMemo(
    () => bouwDagRouteData({
      dag,
      dagIndex: weergaveIdx,
      dagen,
      profiel,
      routeGeometry: routeGeometry || null,
    }),
    [dag, weergaveIdx, dagen, profiel, routeGeometry]
  );
  const dagDatum = useMemo(
    () => datumVanDag(dag, weergaveIdx, profiel),
    [dag, weergaveIdx, profiel]
  );

  const wisFlipTimer = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => wisFlipTimer(), [wisFlipTimer]);

  // Synchroniseer bij openen met de actieve dag van het dashboard.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setWeergaveIdx(initialenIndex(startIndex, dagen.length));
      setFlipRichting(null);
      geladenDagRef.current = null;
      verhaalDagRef.current = null;
      setNieuwMomentType(null);
      setNieuwMomentTekst('');
      setNieuwMomentTitel('');
      setAiFout(null);
      setFotoFout(null);
      setOpslaanMelding(null);
    }
    wasOpenRef.current = open;
  }, [open, startIndex, dagen.length]);

  // Als de dagenlijst krimpt (dag verwijderen), blijf binnen bereik.
  useEffect(() => {
    if (!open) return;
    if (dagen.length === 0) {
      onClose();
      return;
    }
    if (weergaveIdx > dagen.length - 1) {
      const nieuw = Math.max(0, dagen.length - 1);
      setWeergaveIdx(nieuw);
      onActiveDagChange?.(nieuw);
    }
  }, [open, dagen.length, weergaveIdx, onActiveDagChange, onClose]);

  // Houd automatisch gegenereerde tekst actueel zolang de gebruiker hem niet heeft aangepast.
  // Staat vóór de laad-effect hieronder, zodat bij een dagwissel nooit de oude dagtekst
  // de nieuwe dag kan overschrijven voordat die geladen is.
  useEffect(() => {
    if (!open) return;
    const laadSleutel = `${dagSleutel}:${weergaveIdx}`;
    if (verhaalDagRef.current !== laadSleutel) return;
    if (verhaalBron !== 'auto' || !autoVerhaal || autoVerhaal === verhaalTekst) return;
    setVerhaalTekst(autoVerhaal);
    onDagboekWijzigen(dagSleutel, (huidig) => ({ ...huidig, notitie: autoVerhaal, verhaalBron: 'auto' }));
  }, [autoVerhaal, open, dagSleutel, weergaveIdx, verhaalBron, verhaalTekst, onDagboekWijzigen]);

  // Laad verhaal van de dag; genereer en bewaar een concept als er nog niets staat.
  useEffect(() => {
    if (!open) return;
    const laadSleutel = `${dagSleutel}:${weergaveIdx}`;
    if (geladenDagRef.current === laadSleutel) return;
    geladenDagRef.current = laadSleutel;
    const lokaal = dagboek[dagSleutel];
    if (lokaal?.notitie && lokaal.notitie.trim()) {
      const bron: VerhaalBron = lokaal.verhaalBron === 'auto' || lokaal.verhaalBron === 'ai' || lokaal.verhaalBron === 'gebruiker'
        ? lokaal.verhaalBron
        : 'gebruiker';
      verhaalDagRef.current = laadSleutel;
      setVerhaalTekst(lokaal.notitie);
      setVerhaalBron(bron);
      return;
    }
    const concept = bouwDagVerhaal({
      dag,
      dagIndex: weergaveIdx,
      dagen,
      profiel,
      fotos: lokaal?.exifGebruik === true ? (lokaal.fotos || []) : [],
    });
    verhaalDagRef.current = laadSleutel;
    setVerhaalTekst(concept);
    setVerhaalBron('auto');
    if (concept) {
      onDagboekWijzigen(dagSleutel, (huidig) => ({ ...huidig, notitie: concept, verhaalBron: 'auto' }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dagSleutel, weergaveIdx]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const gaNaarDag = (nieuwIdx: number, richting: 'volgende' | 'vorige') => {
    if (flipRichting || nieuwIdx < 0 || nieuwIdx >= dagen.length || nieuwIdx === weergaveIdx) return;
    const reduceMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setWeergaveIdx(nieuwIdx);
      onActiveDagChange?.(nieuwIdx);
      return;
    }
    setFlipRichting(richting);
    setWeergaveIdx(nieuwIdx);
    onActiveDagChange?.(nieuwIdx);
    wisFlipTimer();
    flipTimerRef.current = window.setTimeout(() => {
      setFlipRichting(null);
      flipTimerRef.current = null;
    }, 520);
  };

  const bewaarVerhaal = (tekst: string, bron: VerhaalBron) => {
    setVerhaalTekst(tekst);
    setVerhaalBron(bron);
    onDagboekWijzigen(dagSleutel, (huidig) => ({ ...huidig, notitie: tekst, verhaalBron: bron }));
  };

  const huidigVerhaalBewerken = (tekst: string) => {
    bewaarVerhaal(tekst, 'gebruiker');
  };

  const genereerAiVerhaal = async () => {
    if (aiBezig) return;
    if (verhaalBron === 'gebruiker' && verhaalTekst.trim()) {
      if (typeof window !== 'undefined' && !window.confirm('De AI-assistent overschrijft je eigen tekst. Wil je doorgaan?')) return;
    }
    setAiBezig(true);
    setAiFout(null);
    try {
      const input = {
        dag: {
          dagNr,
          titel,
          startpunt,
          eindpunt,
          rijAfstandKm: statistieken.km,
          rijUren: statistieken.uren,
          beschrijving: tekstVan(dag.beschrijving).slice(0, 600),
          ochtendActiviteit: ochtend.slice(0, 400),
          middagActiviteit: middag.slice(0, 400),
          highlights: extraHighlights.slice(0, 6).map((highlight) => ({
            naam: tekstVan(highlight.naam) || tekstVan(highlight.titel),
            categorie: tekstVan(highlight.categorie),
          })),
          overnachting: campingNaam ? {
            naam: campingNaam,
            plaats: campingPlaats,
            prijs: campingPrijs,
          } : null,
        },
        profiel: {
          reisStijl: tekstVan(objectVan(profiel).reisStijl),
          seizoen: tekstVan(objectVan(profiel).seizoen),
          bestemming: tekstVan(objectVan(profiel).bestemming),
        },
        fotoFeiten: fotoFeiten.slice(0, 4).map((feit) => ({
          datum: feit.datum,
          tijd: feit.tijd,
          locatie: feit.locatieNaam || '',
        })),
        huidigVerhaal: verhaalTekst.slice(0, 1400),
      };
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'dag_verhaal', dagVerhaalInput: input }),
      });
      const data: unknown = await res.json();
      const dataObj = objectVan(data);
      const verhaal = tekstVan(dataObj.verhaal);
      if (!res.ok || dataObj.success !== true || !verhaal) {
        throw new Error(tekstVan(dataObj.fout) || 'De AI-assistent gaf geen verhaal terug.');
      }
      bewaarVerhaal(verhaal.slice(0, 1400), 'ai');
    } catch (fout) {
      setAiFout(fout instanceof Error ? fout.message : 'De AI-assistent is niet bereikbaar.');
    } finally {
      setAiBezig(false);
    }
  };

  const voegFotosToe = async (files: FileList | null) => {
    if (!files || files.length === 0 || fotoBezig) return;
    setFotoBezig(true);
    setFotoFout(null);
    try {
      const resultaat = await voegDagboekFotosToe(reisSleutel, dagSleutel, files, fotos.length, {
        exifGebruik,
        dagen,
        profiel,
        huidigeDagIdx: weergaveIdx,
      });
      if (resultaat.fotos.length > 0) {
        onDagboekWijzigen(dagSleutel, (huidig) => ({
          ...huidig,
          fotos: [...(huidig.fotos || []), ...resultaat.fotos],
        }));
      }
      if (resultaat.fouten.length > 0) setFotoFout(resultaat.fouten.join(' '));
    } catch {
      setFotoFout('De foto kon niet lokaal worden opgeslagen.');
    } finally {
      setFotoBezig(false);
    }
  };

  const verwijderFoto = async (fotoIndex: number) => {
    const foto = fotos[fotoIndex];
    if (!foto) return;
    try {
      if (foto.id) await verwijderDagboekFoto(foto.id);
      onDagboekWijzigen(dagSleutel, (huidig) => ({
        ...huidig,
        fotos: (huidig.fotos || []).filter((_, index) => index !== fotoIndex),
      }));
    } catch {
      setFotoFout('De foto kon niet worden verwijderd.');
    }
  };

  const wijzigExifGebruik = async (aan: boolean) => {
    onDagboekWijzigen(dagSleutel, (huidig) => ({
      ...huidig,
      exifGebruik: aan,
      ...(aan ? {} : { fotos: (huidig.fotos || []).map(stripFotoExif) }),
    }));
    if (!aan && fotos.some((foto) => foto.genomenOp || foto.locatieNaam)) {
      try {
        await wisExifGegevensVoorDag(reisSleutel, dagSleutel);
      } catch {
        setFotoFout('De foto-metadata kon niet worden verwijderd.');
      }
    }
  };

  const verplaatsMismatchFotos = async () => {
    const doelIdx = fotoMatch.voorgesteldeDagIdx;
    if (doelIdx === null || doelIdx < 0 || doelIdx >= dagen.length) return;
    const doelDag = dagen[doelIdx];
    const doelSleutel = dagSleutelVan(doelDag, doelIdx);
    const doelDatum = datumVanDag(doelDag, doelIdx, profiel);
    const doelAantal = dagboek[doelSleutel]?.fotos?.length || 0;
    const teVerplaatsen = fotos.filter((foto) => {
      if (foto.locatieDagIdx === doelIdx) return true;
      if (foto.genomenOp && doelDatum && foto.genomenOp.slice(0, 10) === doelDatum) return true;
      return false;
    });
    if (teVerplaatsen.length === 0) {
      setFotoFout('Geen foto gevonden die bij de voorgestelde dag past.');
      return;
    }
    if (doelAantal + teVerplaatsen.length > 4) {
      setFotoFout('De voorgestelde dag heeft niet genoeg ruimte (max. 4 foto\'s).');
      return;
    }
    const verplaatst: DagboekFoto[] = [];
    for (const foto of teVerplaatsen) {
      if (!foto.id) continue;
      try {
        const resultaat = await verplaatsDagboekFoto(foto.id, reisSleutel, doelSleutel);
        if (resultaat.ok) verplaatst.push({ ...foto, locatieDagIdx: doelIdx });
        else setFotoFout(resultaat.fout || 'De foto kon niet worden verplaatst.');
      } catch {
        setFotoFout('De foto kon niet worden verplaatst.');
      }
    }
    if (verplaatst.length === 0) return;
    const verplaatsteIds = new Set(verplaatst.map((foto) => foto.id));
    onDagboekWijzigen(dagSleutel, (huidig) => ({
      ...huidig,
      fotos: (huidig.fotos || []).filter((foto) => !verplaatsteIds.has(foto.id)),
    }));
    const verplaatstHeeftExif = verplaatst.some((foto) => Boolean(foto.genomenOp || foto.locatieNaam));
    onDagboekWijzigen(doelSleutel, (huidig) => ({
      ...huidig,
      ...(verplaatstHeeftExif ? { exifGebruik: true } : {}),
      fotos: [...(huidig.fotos || []), ...verplaatst],
    }));
    setFotoFout(null);
  };

  const voegMomentToe = () => {
    const tekst = nieuwMomentTekst.trim();
    if (!nieuwMomentType || !tekst) return;
    const titelMoment = nieuwMomentTitel.trim();
    const nieuw: DagboekMoment = {
      id: maakMomentId(),
      type: nieuwMomentType,
      tekst: tekst.slice(0, 1200),
      ...(titelMoment ? { titel: titelMoment.slice(0, 120) } : {}),
    };
    onDagboekWijzigen(dagSleutel, (huidig) => ({
      ...huidig,
      momenten: [...(huidig.momenten || []), nieuw],
    }));
    setNieuwMomentTekst('');
    setNieuwMomentTitel('');
    setNieuwMomentType(null);
  };

  const verwijderMoment = (momentId: string) => {
    onDagboekWijzigen(dagSleutel, (huidig) => ({
      ...huidig,
      momenten: (huidig.momenten || []).filter((moment) => moment.id !== momentId),
    }));
  };

  const opslaanEnVolgende = () => {
    if (verhaalTekst.trim()) bewaarVerhaal(verhaalTekst, verhaalBron);
    if (weergaveIdx < dagen.length - 1) {
      gaNaarDag(weergaveIdx + 1, 'volgende');
      setOpslaanMelding('Opgeslagen — volgende dag');
      window.setTimeout(() => setOpslaanMelding(null), 1600);
      return;
    }
    onClose();
  };

  const sluit = () => {
    if (verhaalTekst.trim()) bewaarVerhaal(verhaalTekst, verhaalBron);
    onClose();
  };

  if (!open) return null;

  const bronLabel = verhaalBron === 'auto'
    ? 'Automatisch samengesteld'
    : verhaalBron === 'ai'
      ? 'Herschreven door ReX'
      : 'Eigen tekst';
  const bronTypeLabel = verhaalBronType === 'fotos'
    ? 'Foto\'s leidend'
    : verhaalBronType === 'fotos+planning'
      ? 'Foto\'s + planning'
      : 'Planning';
  const bronTypeUitleg = verhaalBronType === 'fotos'
    ? 'op basis van datum, tijd en locatie uit jullie foto\'s'
    : verhaalBronType === 'fotos+planning'
      ? 'fotogegevens met dagplanning als aanvulling'
      : 'op basis van jullie dagplanning en route';
  const dagLabel = `${dagNr}${startpunt && eindpunt ? ` - ${startpunt} → ${eindpunt}` : titel ? ` - ${titel}` : ''}`;
  const kanVorige = weergaveIdx > 0;
  const kanVolgende = weergaveIdx < dagen.length - 1;
  const voltooideDagen = dagen.filter((d, idx) => {
    const s = dagSleutelVan(d, idx);
    return Boolean(dagboek[s]?.notitie?.trim() || dagboek[s]?.fotos?.length || dagboek[s]?.momenten?.length);
  }).length;

  return (
    <div
      className="fixed inset-0 z-[10000] overflow-y-auto bg-black/75 p-2 backdrop-blur-md sm:p-5 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reisverhaal-titel"
      data-html2canvas-ignore="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) sluit();
      }}
    >
      <div className="relative mx-auto w-full max-w-[1180px] overflow-hidden rounded-[26px] border border-white/15 bg-[#F6F0E2] shadow-[0_35px_100px_-30px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="relative overflow-hidden bg-[#0B2735] px-4 py-4 text-white sm:px-7 sm:py-5">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#D6A23A]/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-44 w-44 rounded-full bg-[#0B7A7B]/25 blur-3xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#E9C16F]">Etappe bewerken</p>
              <h2 id="reisverhaal-titel" className="mt-1 truncate text-lg font-black leading-tight sm:text-2xl">{dagLabel}</h2>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {chips.map((chip) => (
                  <span key={chip.id} className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/90">
                    {chip.label}
                  </span>
                ))}
                <DagWeerChip plaats={eindpunt || campingPlaats} datum={dagDatum} coord={routeData.eindCoord} />
                {dagDatum ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/90">
                    <Clock className="h-3 w-3 text-[#E9C16F]" /> {dagDatum}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => gaNaarDag(weergaveIdx - 1, 'vorige')}
                disabled={!kanVorige || Boolean(flipRichting)}
                aria-label="Vorige dag"
                title="Vorige dag"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30 sm:flex cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => gaNaarDag(weergaveIdx + 1, 'volgende')}
                disabled={!kanVolgende || Boolean(flipRichting)}
                aria-label="Volgende dag"
                title="Volgende dag"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30 sm:flex cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={sluit}
                aria-label="Reisverhaal sluiten"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="relative mt-3 flex items-center justify-between gap-3 text-[10px] font-semibold text-white/65">
            <span>{dagNr} van {dagen.length} {dagen.length === 1 ? 'dag' : 'dagen'}</span>
            <span>{voltooideDagen} van {dagen.length} dagverhalen lokaal opgeslagen</span>
          </div>
        </div>

        {/* Pagina-inhoud met bladzijde-flip */}
        <div className="relative overflow-hidden p-3 sm:p-6">
          {flipRichting ? (
            <div
              key={`${flipRichting}-${weergaveIdx}`}
              className={`reisverhaal-flip-sheet ${flipRichting === 'volgende' ? 'reisverhaal-flip-sheet-next' : 'reisverhaal-flip-sheet-vorige'}`}
              aria-hidden="true"
            />
          ) : null}
          <div
            key={weergaveIdx}
            className={`relative space-y-4 ${flipRichting === 'volgende' ? 'reisverhaal-page-next' : flipRichting === 'vorige' ? 'reisverhaal-page-vorige' : ''}`}
          >
            {/* Bovenste rij */}
            <div className="grid gap-4 lg:grid-cols-[1.04fr_0.96fr]">
              <RouteIllustratie route={routeData} dagNr={dagNr} />

              <section className="relative overflow-hidden rounded-[22px] border border-[#D9CBB0] bg-[#FCF8EE] p-4 shadow-[0_16px_40px_-26px_rgba(11,39,53,0.55)] sm:p-5">
                <div className="pointer-events-none absolute right-4 top-4 h-16 w-16 rounded-full border border-[#D6A23A]/25" />
                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <p className="font-script text-2xl leading-none text-[#0B4455] sm:text-3xl">Mijn reisverhaal &amp; avontuur</p>
                    <h3 className="mt-2 text-sm font-black text-[#0B2735]">Het verhaal van vandaag</h3>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D6A23A]/30 bg-[#F5E7C7] px-2 py-1 text-[9px] font-extrabold text-[#7B5A15]">
                      <PenLine className="h-3 w-3" />
                      {verhaalBron === 'auto' ? 'Concept' : verhaalBron === 'ai' ? 'AI' : 'Eigen'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#0B7A7B]/20 bg-[#EAF4F1] px-2 py-1 text-[9px] font-extrabold text-[#0B4455]">
                      {bronTypeLabel}
                    </span>
                  </div>
                </div>
                <textarea
                  value={verhaalTekst}
                  onChange={(event) => huidigVerhaalBewerken(event.target.value)}
                  rows={8}
                  placeholder="Schrijf hier het verhaal van vandaag..."
                  aria-label="Het verhaal van vandaag"
                  className="relative mt-3 w-full resize-y rounded-2xl border border-[#E4D7BF] bg-[#FFFDF8]/85 p-3.5 text-[12px] font-medium leading-[1.7] text-[#25372F] shadow-inner outline-none transition placeholder:text-[#9B8D75] focus:border-[#0B7A7B] focus:ring-2 focus:ring-[#0B7A7B]/15"
                />
                <div className="relative mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold text-[#806b4b]">{bronLabel} · {bronTypeUitleg}</p>
                  <span className="text-[10px] font-semibold text-[#9B8D75]">{verhaalTekst.trim().length} tekens</span>
                </div>
              </section>
            </div>

            {/* Onderste rij */}
            <div className="grid gap-4 lg:grid-cols-[1.04fr_0.96fr]">
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0B7A7B]">Belevenissen &amp; hoogtepunten</p>
                    <h3 className="mt-0.5 text-sm font-black text-[#0B2735]">Wat maakt deze dag bijzonder?</h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setNieuwMomentType(nieuwMomentType === 'hoogtepunt' ? null : 'hoogtepunt'); setNieuwMomentTitel(''); setNieuwMomentTekst(''); }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D6A23A]/40 bg-[#F5E7C7] px-2.5 py-1.5 text-[10px] font-extrabold text-[#7B5A15] transition hover:bg-[#F0DDB2] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Hoogtepunt
                    </button>
                    <button
                      type="button"
                      onClick={() => { setNieuwMomentType(nieuwMomentType === 'anekdote' ? null : 'anekdote'); setNieuwMomentTitel(''); setNieuwMomentTekst(''); }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#0B7A7B]/25 bg-[#EAF4F1] px-2.5 py-1.5 text-[10px] font-extrabold text-[#0B4455] transition hover:bg-[#DDEDE8] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Route-anekdote
                    </button>
                  </div>
                </div>

                {nieuwMomentType ? (
                  <div className="rounded-2xl border border-[#D9CBB0] bg-[#FFFDF8] p-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">
                        {nieuwMomentType === 'hoogtepunt' ? 'Nieuw hoogtepunt' : 'Route-anekdote'}
                      </p>
                      <button type="button" onClick={() => setNieuwMomentType(null)} aria-label="Sluiten" className="text-gray-400 hover:text-gray-700 cursor-pointer">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {nieuwMomentType === 'hoogtepunt' ? (
                      <input
                        value={nieuwMomentTitel}
                        onChange={(event) => setNieuwMomentTitel(event.target.value)}
                        placeholder="Titel (bijv. Koffiestop in de Ardennen)"
                        className="mt-2 w-full rounded-xl border border-[#E4D7BF] bg-white px-3 py-2 text-xs font-semibold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      />
                    ) : null}
                    <textarea
                      value={nieuwMomentTekst}
                      onChange={(event) => setNieuwMomentTekst(event.target.value)}
                      rows={2}
                      placeholder={nieuwMomentType === 'hoogtepunt' ? 'Wat maakte dit moment bijzonder?' : 'Een leuk verhaal of anekdote van onderweg...'}
                      className="mt-2 w-full resize-y rounded-xl border border-[#E4D7BF] bg-white px-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                    />
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={voegMomentToe}
                        disabled={!nieuwMomentTekst.trim()}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0B2735] px-3 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-[#0B4455] disabled:opacity-40 cursor-pointer"
                      >
                        <Check className="h-3 w-3" /> Toevoegen
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2">
                  {ochtend ? (
                    <div className="rounded-2xl border border-[#E4D7BF] bg-[#FFFDF8] p-3 shadow-xs">
                      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#B98222]">
                        <Sun className="h-3.5 w-3.5" /> Ochtend
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-[#3E4E47] whitespace-pre-line">{ochtend}</p>
                    </div>
                  ) : null}
                  {middag ? (
                    <div className="rounded-2xl border border-[#E4D7BF] bg-[#FFFDF8] p-3 shadow-xs">
                      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">
                        <Sunset className="h-3.5 w-3.5" /> Middag &amp; avond
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-[#3E4E47] whitespace-pre-line">{middag}</p>
                    </div>
                  ) : null}
                  {extraHighlights.slice(0, 3).map((highlight, index) => (
                    <div key={`highlight-${index}`} className="rounded-2xl border border-[#E4D7BF] bg-[#FFFDF8] p-3 shadow-xs">
                      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">
                        <MapPin className="h-3.5 w-3.5" /> {tekstVan(highlight.categorie) || 'Hoogtepunt'}
                      </p>
                      <p className="mt-1 text-xs font-extrabold text-[#0B2735]">{tekstVan(highlight.naam) || tekstVan(highlight.titel)}</p>
                      {tekstVan(highlight.beschrijving) ? (
                        <p className="mt-1 line-clamp-3 text-[10px] font-medium leading-relaxed text-[#63726B]">{tekstVan(highlight.beschrijving)}</p>
                      ) : null}
                    </div>
                  ))}
                  {momenten.map((moment) => (
                    <div key={moment.id} className="group relative rounded-2xl border border-[#D9CBB0] bg-[#FAF3E4] p-3 shadow-xs">
                      <button
                        type="button"
                        onClick={() => verwijderMoment(moment.id)}
                        aria-label="Moment verwijderen"
                        className="absolute right-2 top-2 rounded-full p-1 text-[#A89578] opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <p className="flex items-center gap-1.5 pr-5 text-[10px] font-black uppercase tracking-wider text-[#7B5A15]">
                        {moment.type === 'hoogtepunt' ? <Sparkles className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                        {moment.titel || (moment.type === 'hoogtepunt' ? 'Hoogtepunt' : 'Route-anekdote')}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-[11px] font-medium leading-relaxed text-[#3E4E47]">{moment.tekst}</p>
                    </div>
                  ))}
                </div>
                {!ochtend && !middag && extraHighlights.length === 0 && momenten.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D9CBB0] bg-[#FFFDF8]/60 p-4 text-[11px] font-medium text-[#806b4b]">
                    Deze dag heeft nog geen activiteiten of hoogtepunten in de planning. Voeg hierboven een eigen herinnering toe.
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: 'Gereden', waarde: formatKm(statistieken.km), icon: Route },
                    { label: 'Rijtijd', waarde: formatUren(statistieken.uren), icon: Clock },
                    { label: 'Camping', waarde: formatEuro(statistieken.campingKosten), icon: Tent },
                    { label: 'Diesel (geschat)', waarde: formatEuro(statistieken.brandstofKosten), icon: Fuel },
                  ].map(({ label, waarde, icon: Icoon }) => (
                    <div key={label} className="rounded-2xl border border-[#E4D7BF] bg-[#FFFDF8] px-3 py-2.5 shadow-xs">
                      <p className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-[#8B7A60]">
                        <Icoon className="h-3 w-3 text-[#B98222]" /> {label}
                      </p>
                      <p className="mt-1 text-sm font-black text-[#0B2735]">{waarde}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0B7A7B]">Fotoalbum &amp; herinneringen</p>
                    <h3 className="mt-0.5 text-sm font-black text-[#0B2735]">Alleen op dit apparaat</h3>
                  </div>
                  <span className="text-[10px] font-bold text-[#806b4b]">{fotos.length}/4</span>
                </div>

                <label className="flex items-start gap-2 rounded-xl border border-[#D9CBB0] bg-[#FFFDF8]/85 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={exifGebruik}
                    onChange={(event) => { void wijzigExifGebruik(event.target.checked); }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#0B7A7B]"
                  />
                  <span>
                    <span className="block text-[10px] font-extrabold text-[#0B2735]">Gebruik datum en locatie uit deze foto&apos;s voor het verhaal</span>
                    <span className="mt-0.5 block text-[9px] font-medium leading-relaxed text-[#806b4b]">
                      Alleen lokaal: datum, tijd en de dichtstbijzijnde bekende reisplaats worden bewaard. Exacte GPS en ruwe EXIF worden niet opgeslagen of verstuurd. Alleen nieuwe foto&apos;s die je hierna toevoegt kunnen worden uitgelezen; bestaande foto&apos;s hebben geen EXIF meer.
                    </span>
                  </span>
                </label>

                {(fotoMatch.datumMismatch || fotoMatch.locatieMismatch) ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
                      <AlertCircle className="h-3.5 w-3.5" /> Foto-informatie wijkt af van deze dag
                    </p>
                    <div className="mt-1.5 space-y-1 text-[10px] font-semibold leading-relaxed text-amber-900">
                      {fotoMatch.datumMismatch ? (
                        <p>
                          {fotoMatch.verwachteDatum ? `Deze dag staat gepland op ${formatDatumNl(fotoMatch.verwachteDatum)}; ` : ''}
                          de foto&apos;s zijn gemaakt op {fotoMatch.fotoDatums.map(formatDatumNl).join(', ')}.
                        </p>
                      ) : null}
                      {fotoMatch.locatieMismatch ? (
                        <p>
                          De fotolocatie wijst naar een andere dag dan de gekozen dag
                          {fotoMatch.fotoLocaties.length > 0 ? ` (${fotoMatch.fotoLocaties.join(', ')})` : ''}.
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {fotoMatch.voorgesteldeDagIdx !== null && fotoMatch.voorgesteldeDagLabel ? (
                        <button
                          type="button"
                          onClick={() => { void verplaatsMismatchFotos(); }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2735] px-3 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-[#0B4455] cursor-pointer"
                        >
                          Verplaats naar {fotoMatch.voorgesteldeDagLabel}
                        </button>
                      ) : null}
                      <span className="text-[9px] font-semibold text-amber-800">De foto&apos;s blijven in deze dag totdat je ze verplaatst of verwijdert.</span>
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-2">
                  {fotos.map((foto, index) => (
                    <div key={foto.id || `${foto.naam}-${index}`} className="group relative overflow-hidden rounded-2xl border-4 border-white bg-[#E9DFCC] shadow-[0_10px_24px_-14px_rgba(11,39,53,0.5)]">
                      {/* Lokale dataURL uit IndexedDB; geen externe bron. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={foto.dataUrl} alt={foto.naam || `Foto ${index + 1}`} className="h-32 w-full object-cover sm:h-36" />
                      {exifGebruik && fotoMomentLabel(foto) ? (
                        <span
                          title={fotoMomentLabel(foto)}
                          className="absolute left-2 top-2 max-w-[78%] truncate rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-bold text-white backdrop-blur"
                        >
                          {fotoMomentLabel(foto)}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => { void verwijderFoto(index); }}
                        aria-label={`${foto.naam || `Foto ${index + 1}`} verwijderen`}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-80 backdrop-blur transition hover:bg-rose-600 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5 text-[9px] font-bold text-white backdrop-blur">{foto.naam || `Foto ${index + 1}`}</span>
                    </div>
                  ))}
                  {fotos.length < 4 ? (
                    <label className={`flex min-h-[128px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#CDBB9B] bg-[#FFFDF8]/70 p-3 text-center transition hover:border-[#0B7A7B] hover:bg-white ${fotoBezig ? 'pointer-events-none opacity-60' : ''}`}>
                      {fotoBezig ? <Loader2 className="h-6 w-6 animate-spin text-[#0B7A7B]" /> : <ImagePlus className="h-6 w-6 text-[#0B7A7B]" />}
                      <span className="text-[11px] font-extrabold text-[#0B2735]">Voeg foto toe</span>
                      <span className="text-[9px] font-medium leading-snug text-[#806b4b]">JPG, PNG of WebP · max. 4 per dag</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        disabled={fotoBezig}
                        onChange={(event) => {
                          void voegFotosToe(event.target.files);
                          event.target.value = '';
                        }}
                      />
                    </label>
                  ) : null}
                </div>
                {fotoFout ? <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-semibold text-rose-700">{fotoFout}</p> : null}
                <p className="flex items-start gap-1.5 rounded-xl border border-[#D9CBB0] bg-[#FFFDF8]/80 px-3 py-2 text-[10px] font-medium leading-relaxed text-[#6E604B]">
                  <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B7A7B]" />
                  Foto&apos;s blijven lokaal op dit apparaat, worden verkleind en ontdaan van ruwe EXIF/GPS en gaan niet mee in een gedeelde reislink. Gebruik alleen eigen foto&apos;s of foto&apos;s waarvoor je toestemming hebt.
                </p>

                {/* Overnachting */}
                <div className="rounded-2xl border border-[#D9CBB0] bg-[#FFFDF8] p-3.5 shadow-xs">
                  <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">
                    <Tent className="h-3.5 w-3.5" /> Overnachting
                  </p>
                  {campingNaam ? (
                    <div className="mt-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-[#0B2735]">{campingNaam}</p>
                        <p className="mt-0.5 text-[10px] font-semibold text-[#806b4b]">
                          {[campingPlaats || eindpunt, campingPrijs ? `${formatEuro(campingPrijs)} per nacht` : null].filter(Boolean).join(' · ') || 'Overnachting gekoppeld'}
                        </p>
                      </div>
                      <a
                        href={campingHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#0B7A7B]/25 bg-[#EAF4F1] px-2.5 py-1.5 text-[10px] font-extrabold text-[#0B4455] transition hover:bg-[#DDEDE8]"
                      >
                        Bekijk <ArrowRight className="h-3 w-3" />
                      </a>
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] font-medium text-[#806b4b]">Nog geen overnachting gekoppeld aan deze dag.</p>
                  )}
                </div>

                {/* AI-assistent */}
                <div className="relative overflow-hidden rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-[#0B2735] via-[#123D47] to-[#0B4455] p-3.5 text-white shadow-sm">
                  <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#D6A23A]/20 blur-2xl" />
                  <div className="relative flex items-start gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#E9C16F]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black">Reisverhaal AI-assistent</p>
                      <p className="mt-0.5 text-[10px] font-medium leading-snug text-white/70">
                        Laat ReX het verhaal herschrijven op basis van jullie dagplanning en de gekozen fotogegevens. Alleen tekstgegevens worden gebruikt; foto&apos;s en exacte GPS blijven lokaal.
                      </p>
                      <button
                        type="button"
                        onClick={() => { void genereerAiVerhaal(); }}
                        disabled={aiBezig}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6A23A] to-[#E9C16F] px-3 py-2 text-[10px] font-black text-[#0B2735] shadow-sm transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        {aiBezig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        {aiBezig ? 'ReX schrijft...' : 'Herschrijf met ReX'}
                      </button>
                      {aiFout ? <p className="mt-2 text-[10px] font-semibold text-rose-200">{aiFout}</p> : null}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9CBB0] bg-[#FBF7EE] px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              geladenDagRef.current = null;
              verhaalDagRef.current = null;
              onVerwijderDag?.(weergaveIdx);
            }}
            disabled={dagen.length <= 1}
            className="inline-flex items-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-extrabold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" /> Verwijder dag
          </button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => gaNaarDag(weergaveIdx - 1, 'vorige')}
              disabled={!kanVorige || Boolean(flipRichting)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9CBB0] bg-white px-3 py-2 text-[11px] font-extrabold text-[#0B2735] transition hover:bg-[#F5EFE2] disabled:opacity-35 sm:hidden cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Vorige
            </button>
            <button
              type="button"
              onClick={sluit}
              className="rounded-xl border border-[#D9CBB0] bg-white px-3.5 py-2 text-[11px] font-extrabold text-[#0B2735] transition hover:bg-[#F5EFE2] cursor-pointer"
            >
              Klaar
            </button>
            <button
              type="button"
              onClick={opslaanEnVolgende}
              disabled={Boolean(flipRichting)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A7B] px-4 py-2 text-[11px] font-black text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
            >
              {opslaanMelding || (kanVolgende ? 'Opslaan & volgende dag' : 'Opslaan & afronden')}
              {kanVolgende ? <ArrowRight className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
