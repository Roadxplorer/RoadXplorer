'use client';

import React, { useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus, Navigation, Clock } from 'lucide-react';

interface LiveKaartProps {
  routeCoords: [number, number][];
  stops: { i: number; coords: [number, number]; naam: string; isDestination?: boolean }[];
  center: [number, number];
  origin?: { coords: [number, number]; naam: string };
  zoom?: number;
  highlights?: { i: number; coords: [number, number]; naam: string }[];
  dagen?: number;
  topPadding?: number;
  bottomPadding?: number;
  isRoundTripPreview?: boolean;
  toonAlleLabels?: boolean;
  destinationLabel?: string;
  routeStats?: { distanceKm?: number | null; durationMin?: number | null; estimated?: boolean } | null;
  statsBottom?: number;
}

const MAP_MARKER_SVG = {
  home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M9.5 20v-6h5v6"/></svg>',
  destination: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z"/></svg>',
};

function premiumMarker(color: string, content: string, size: number, foreground = '#fff') {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border:2px solid rgba(255,255,255,.96);border-radius:50%;background:linear-gradient(145deg,rgba(255,255,255,.22),rgba(255,255,255,0) 48%),${color};box-shadow:0 5px 14px rgba(0,0,0,.42),0 0 0 3px rgba(255,255,255,.16),inset 0 1px 2px rgba(255,255,255,.45);color:${foreground};font-size:12px;font-weight:800;">${content}<span style="position:absolute;inset:3px;border:1px solid rgba(255,255,255,.2);border-radius:50%;pointer-events:none;"></span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function medallionMarker(content: string, size: number, pulseDelayMs = 0) {
  return L.divIcon({
    className: '',
    html: `<div class="rex-medaille rex-map-medaille" style="position:relative;width:${size}px;height:${size}px;--rex-pulse-delay:${pulseDelayMs}ms;"><span class="rex-medaille-inner" style="font-size:${Math.round(size * 0.4)}px;">${content}</span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// Zoom-knoppen rechtsboven + schaal rechtsonder
function MapUI() {
  const map = useMap();
  useEffect(() => {
    const scale = L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);
    return () => { scale.remove(); };
  }, [map]);
  return (
    <div className="absolute right-3 top-24 z-[500] flex flex-col gap-2">
      <button type="button" onClick={() => map.zoomIn()} aria-label="Inzoomen op de kaart" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#0B2735] shadow-lg transition active:scale-90"><Plus className="h-5 w-5" /></button>
      <button type="button" onClick={() => map.zoomOut()} aria-label="Uitzoomen op de kaart" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#0B2735] shadow-lg transition active:scale-90"><Minus className="h-5 w-5" /></button>
    </div>
  );
}

function FitRoute({ routeCoords, topPadding, bottomPadding }: { routeCoords: [number, number][]; topPadding: number; bottomPadding: number }) {
  const map = useMap();
  useEffect(() => {
    if (routeCoords.length > 1) {
      const size = map.getSize();
      const rightPadding = Math.min(170, Math.max(56, size.x * 0.36));
      map.fitBounds(routeCoords, {
        paddingTopLeft: [56, topPadding],
        paddingBottomRight: [rightPadding, bottomPadding],
        maxZoom: 8,
      });
    } else if (routeCoords.length === 1) {
      map.setView(routeCoords[0], 7);
    }
  }, [map, routeCoords, topPadding, bottomPadding]);
  return null;
}

function hashRouteSeed(start: [number, number], end: [number, number], salt: number): number {
  const text = `${start[0].toFixed(3)},${start[1].toFixed(3)}|${end[0].toFixed(3)},${end[1].toFixed(3)}|${salt}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function catmullRom(points: [number, number][], stepsPerSegment: number): [number, number][] {
  if (points.length < 3) return points;
  const result: [number, number][] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    for (let step = 0; step < stepsPerSegment; step += 1) {
      const t = step / stepsPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const lat = 0.5 * (
        2 * p1[0]
        + (-p0[0] + p2[0]) * t
        + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
      );
      const lng = 0.5 * (
        2 * p1[1]
        + (-p0[1] + p2[1]) * t
        + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
      );
      result.push([lat, lng]);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

function createNaturalLeg(
  start: [number, number],
  end: [number, number],
  seed: number,
  curvature: number
): [number, number][] {
  const longitudeScale = Math.max(Math.cos(((start[0] + end[0]) / 2) * Math.PI / 180), 0.2);
  const dx = (end[1] - start[1]) * longitudeScale;
  const dy = end[0] - start[0];
  const distance = Math.hypot(dx, dy);
  if (distance < 0.02) return [start, end];

  if (curvature <= 0) {
    return catmullRom([start, end], 1);
  }

  const random = mulberry32(seed);
  const maxAmplitude = Math.min(0.5, distance * 0.085) * curvature;
  const normalLat = dx / distance;
  const normalLng = -dy / distance / longitudeScale;
  const waypointCount = Math.min(5, Math.max(3, Math.round(distance * 0.8) + 3));
  const waypoints: [number, number][] = [start];
  let drift = (random() * 2 - 1) * 0.45;

  for (let index = 1; index <= waypointCount; index += 1) {
    const t = index / (waypointCount + 1);
    const taper = Math.sin(Math.PI * t);
    drift = drift * 0.5 + (random() * 2 - 1) * 0.85;
    const offset = Math.max(-1, Math.min(1, drift)) * maxAmplitude * taper;
    waypoints.push([
      start[0] + (end[0] - start[0]) * t + normalLat * offset,
      start[1] + (end[1] - start[1]) * t + normalLng * offset,
    ]);
  }
  waypoints.push(end);

  return catmullRom(waypoints, 22);
}

function createRouteLegs(points: [number, number][], isRoundTripPreview: boolean, decorativeWinding = true): [number, number][][] {
  if (points.length < 2) return [];

  if (isRoundTripPreview || !decorativeWinding) {
    return [catmullRom(points, isRoundTripPreview ? 1 : 18)];
  }

  const legs: [number, number][][] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const seed = hashRouteSeed(start, end, index);
    const leg = createNaturalLeg(start, end, seed, points.length === 2 ? 1 : 0.75);
    legs.push(leg);
  }
  return legs;
}

function formatReistijd(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  const uren = Math.floor(total / 60);
  const minuten = total % 60;
  if (uren <= 0) return `${minuten}m`;
  return `${uren}u ${String(minuten).padStart(2, '0')}m`;
}

const ROUTE_LEG_KLEUREN = ['#FFE7AC', '#F7DB92', '#FFF1CC', '#EAC97B', '#FBE3A4'];

const CAMPER_SVG = `
  <svg viewBox="0 0 72 44" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rexCamperBody" x1="12" y1="12" x2="58" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFFDF7"/>
        <stop offset="0.5" stop-color="#F4F7F6"/>
        <stop offset="1" stop-color="#CBDDE2"/>
      </linearGradient>
      <linearGradient id="rexCamperGlass" x1="44" y1="15" x2="58" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#B6F3F5"/>
        <stop offset="0.55" stop-color="#55C6CF"/>
        <stop offset="1" stop-color="#1D6F7E"/>
      </linearGradient>
      <linearGradient id="rexCamperRoof" x1="16" y1="17" x2="44" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#163B4C"/>
        <stop offset="0.5" stop-color="#0B2735"/>
        <stop offset="1" stop-color="#081E29"/>
      </linearGradient>
      <linearGradient id="rexCamperBeam" x1="60" y1="22" x2="72" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFF3C4" stop-opacity="0.7"/>
        <stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="rexCamperGold" x1="10" y1="15" x2="58" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#F5DC9C"/>
        <stop offset="0.5" stop-color="#D6A637"/>
        <stop offset="1" stop-color="#A97C1F"/>
      </linearGradient>
    </defs>
    <ellipse cx="35" cy="33.4" rx="25" ry="5.2" fill="#04151E" opacity="0.42"/>
    <path class="rex-camper-beam" d="M60 16.5 72 11v22L60 27.5Z" fill="url(#rexCamperBeam)"/>
    <rect x="17" y="11.6" width="8.5" height="3.2" rx="1.6" fill="#061923"/>
    <rect x="40" y="11.6" width="8.5" height="3.2" rx="1.6" fill="#061923"/>
    <rect x="17" y="29.2" width="8.5" height="3.2" rx="1.6" fill="#061923"/>
    <rect x="40" y="29.2" width="8.5" height="3.2" rx="1.6" fill="#061923"/>
    <rect x="10" y="13.6" width="49" height="17.2" rx="5.6" fill="url(#rexCamperBody)" stroke="#0B2735" stroke-width="1.7"/>
    <rect x="11.8" y="21.3" width="45.4" height="1.6" rx="0.8" fill="url(#rexCamperGold)"/>
    <rect x="13.2" y="15" width="27.5" height="5" rx="1.5" fill="url(#rexCamperRoof)"/>
    <path d="M15.6 16.4h22.7M15.6 18.6h22.7M21.6 15.4v4.2M30.6 15.4v4.2M36.7 15.4v4.2" stroke="#4FBBC4" stroke-opacity="0.45" stroke-width="0.7"/>
    <rect x="19.8" y="23.9" width="12.8" height="5.6" rx="1.4" fill="url(#rexCamperRoof)"/>
    <circle cx="26.2" cy="26.7" r="1.5" fill="#E9C16F" opacity="0.9"/>
    <rect x="34.2" y="23.9" width="5.6" height="5.6" rx="1.2" fill="#BFEFF1" stroke="#0B2735" stroke-width="0.9"/>
    <path d="M49.4 15.2 56.9 16.1c1 .1 1.8.9 2 1.9l.4 2.1H49.4Z" fill="url(#rexCamperGlass)" stroke="#0B2735" stroke-width="1"/>
    <path d="M49.4 24.1h9.9l-.4 2.1c-.2 1-1 1.8-2 1.9l-7.5.9Z" fill="url(#rexCamperGlass)" stroke="#0B2735" stroke-width="1"/>
    <path d="M42.8 15.6h4.2M42.8 28.9h4.2" stroke="#55D8CE" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="57.6" y="15.9" width="2.1" height="3.2" rx="1" fill="#FFF3C4"/>
    <rect x="57.6" y="25.9" width="2.1" height="3.2" rx="1" fill="#FFF3C4"/>
    <circle cx="59.1" cy="17.5" r="2.2" fill="#FFE7AC" opacity="0.35" class="rex-camper-headlight"/>
    <circle cx="59.1" cy="27.5" r="2.2" fill="#FFE7AC" opacity="0.35" class="rex-camper-headlight"/>
    <rect x="9.2" y="16.7" width="1.7" height="2.7" rx="0.8" fill="#E55B5B"/>
    <rect x="9.2" y="25.6" width="1.7" height="2.7" rx="0.8" fill="#E55B5B"/>
    <path d="M15.2 13.6h7.2" stroke="#E9C16F" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>
  </svg>
`;

function MovingCamper({ routeCoords }: { routeCoords: [number, number][] }) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  // Geometrie/voortgang in refs: de parent maakt bij elke journeyData-herberekening
  // een nieuwe geometry-array aan. Zonder refs zou het effect dan steeds herstarten
  // (cleanup + progress=0) en de camper de route nooit afmaken.
  const geometrieRef = useRef<[number, number][]>(routeCoords);
  geometrieRef.current = routeCoords;
  const voortgangRef = useRef(0);
  const hoekRef = useRef(0);
  const signatuurRef = useRef('');
  const camperElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const startPositie = geometrieRef.current[0];
    if (!startPositie) return;
    const icon = L.divIcon({
      className: 'rex-camper-marker-icon',
      html: `<div class="rex-route-camper" style="width:64px;height:39px;position:relative;display:grid;place-items:center;transform-origin:center;transition:transform 90ms linear,opacity 200ms ease;opacity:1;">
        <span class="rex-route-camper-aura" aria-hidden="true"></span>
        <span class="rex-route-camper-bob" aria-hidden="true">${CAMPER_SVG}</span>
      </div>`,
      iconSize: [64, 39],
      iconAnchor: [32, 20],
    });
    markerRef.current = L.marker(startPositie, { icon, zIndexOffset: 900 }).addTo(map);
    let animatieId = 0;
    let vorigeTijd = performance.now();
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;

    const frame = (nu: number) => {
      const marker = markerRef.current;
      const geo = geometrieRef.current;
      if (marker && geo.length >= 2) {
        const dt = Math.min(48, Math.max(0, nu - vorigeTijd));
        vorigeTijd = nu;
        const maxProgress = geo.length - 1;

        // Alleen resetten als de route zelf wijzigt (nieuwe endpoints), niet bij
        // elke nieuwe geometry-array met dezelfde route.
        const eerste = geo[0];
        const laatste = geo[geo.length - 1];
        const signatuur = `${eerste[0].toFixed(4)},${eerste[1].toFixed(4)}|${laatste[0].toFixed(4)},${laatste[1].toFixed(4)}`;
        if (signatuur !== signatuurRef.current) {
          signatuurRef.current = signatuur;
          voortgangRef.current = 0;
          hoekRef.current = 0;
          vorigeTijd = nu;
        }

        const duurMs = Math.max(12000, Math.min(24000, maxProgress * 200));
        let progress = voortgangRef.current + (dt / duurMs) * maxProgress;
        if (progress >= maxProgress) {
          // Zachte herstart: camper vervaagt kort bij de bestemming en komt
          // daarna weer op het vertrekpunt op.
          progress = 0;
          const camperEl = camperElRef.current;
          if (camperEl) {
            camperEl.style.opacity = '0';
            if (fadeTimer) clearTimeout(fadeTimer);
            fadeTimer = setTimeout(() => {
              if (camperElRef.current) camperElRef.current.style.opacity = '1';
            }, 180);
          }
        }
        voortgangRef.current = progress;
        const segment = Math.min(Math.floor(progress), maxProgress - 1);
        const t = progress - segment;
        const a = geo[segment];
        const b = geo[segment + 1];
        const lat = a[0] + (b[0] - a[0]) * t;
        const lng = a[1] + (b[1] - a[1]) * t;
        marker.setLatLng([lat, lng]);

        // Camper-element lui (her)zoeken: getElement() kan direct na addTo nog null
        // zijn; wie dan eenmalig vastlegt roteert daarna nooit meer.
        if (camperElRef.current && !camperElRef.current.isConnected) camperElRef.current = null;
        if (!camperElRef.current) {
          camperElRef.current = marker.getElement()?.querySelector<HTMLElement>('.rex-route-camper') ?? null;
        }
        const camperElement = camperElRef.current;
        if (camperElement) {
          // Rijhoek uit de lokale wegtangens (±2 segmenten, licht gesmootht):
          // de camper volgt de getekende weg ook in haarspeldbochten. Een brede
          // chord (±12% van de route) wees daarentegen tot >90° af van de lokale
          // rijrichting, waardoor de camper achteruit leek te rijden. De sprite
          // is een bovenaanzicht met de voorkant naar rechts (+x), dus elke
          // rijhoek oogt correct — een zijaanzicht oogde bij westelijke koersen
          // onderste boven. In schermcoördinaten is x = oost en y = zuid
          // (omgekeerd aan latitude), dus de rijhoek is atan2(zuid, oost):
          // oost = 0 graden, zuid = 90, west = 180, noord = -90.
          const idxA = Math.max(0, segment - 2);
          const idxB = Math.min(geo.length - 1, segment + 3);
          const pA = geo[idxA];
          const pB = geo[idxB];
          const gemiddeldeBreedte = ((pA[0] + pB[0]) / 2) * Math.PI / 180;
          const oost = (pB[1] - pA[1]) * Math.cos(gemiddeldeBreedte);
          const zuid = -(pB[0] - pA[0]);
          if (oost !== 0 || zuid !== 0) {
            const doelHoek = Math.atan2(zuid, oost) * 180 / Math.PI;
            const verschil = (((doelHoek - hoekRef.current) % 360) + 540) % 360 - 180;
            hoekRef.current += verschil;
            camperElement.style.transform = `rotate(${hoekRef.current}deg)`;
          }
        }
      } else {
        vorigeTijd = nu;
      }
      animatieId = requestAnimationFrame(frame);
    };

    animatieId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animatieId);
      if (fadeTimer) clearTimeout(fadeTimer);
      markerRef.current?.remove();
      markerRef.current = null;
      camperElRef.current = null;
    };
  }, [map]);
  return null;
}

export default function LiveKaart({ routeCoords, stops, center, origin, zoom = 7, highlights = [], dagen = 0, topPadding = 64, bottomPadding = 128, isRoundTripPreview = false, toonAlleLabels = false, destinationLabel, routeStats = null, statsBottom = 12 }: LiveKaartProps) {
  const routeLegs = useMemo(
    () => createRouteLegs(routeCoords, isRoundTripPreview, !toonAlleLabels),
    [routeCoords, isRoundTripPreview, toonAlleLabels]
  );
  const routeGeometry = useMemo<[number, number][]>(
    () => routeLegs.flatMap((leg, index) => (index === 0 ? leg : leg.slice(1))),
    [routeLegs]
  );
  const tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  // Cache divIcons per marker-signatuur zodat re-renders (bijv. na een
  // bevestiging in de wizard) de markers niet opnieuw hoeven aan te maken.
  const iconCacheRef = useRef<Record<string, L.DivIcon>>({});
  const cachedIcon = (key: string, maak: () => L.DivIcon) => {
    const cache = iconCacheRef.current;
    if (!cache[key]) cache[key] = maak();
    return cache[key];
  };

  return (
    <div className="absolute inset-0 overflow-hidden lo-mapreveal">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} zoomControl={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer url={tileUrl} attribution='Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community' />
        <FitRoute routeCoords={routeGeometry} topPadding={topPadding} bottomPadding={bottomPadding} />
        {routeLegs.length > 0 && (
          <>
            {routeLegs.map((leg, index) => {
              return (
              <React.Fragment key={`leg-${index}`}>
                <Polyline positions={leg} className={`lo-route-seg lo-route-seg-${index}`} pathOptions={{ color: '#D6A23A', opacity: 0.36, weight: 20, lineCap: 'round', lineJoin: 'round' }} />
                <Polyline positions={leg} className={`lo-route-seg lo-route-seg-${index}`} pathOptions={{ color: '#092B38', opacity: 0.96, weight: 10, lineCap: 'round', lineJoin: 'round' }} />
                <Polyline positions={leg} className={`lo-route-seg lo-route-seg-${index}`} pathOptions={{ color: ROUTE_LEG_KLEUREN[index % ROUTE_LEG_KLEUREN.length], weight: 4, lineCap: 'round', lineJoin: 'round' }} />
                <Polyline positions={leg} className={`lo-route-flow lo-route-flow-${index}`} pathOptions={{ color: '#FFF8E4', opacity: 0.92, weight: 2.2, dashArray: '1 18', lineCap: 'round', lineJoin: 'round' }} />
              </React.Fragment>
              );
            })}
          </>
        )}
        {origin && (
          <Marker
            position={origin.coords}
            icon={cachedIcon(`origin-${origin.naam}`, () => premiumMarker('#0B2735', MAP_MARKER_SVG.home, 36))}
          >
            <Tooltip permanent direction="right" offset={[26, 0]} className="rex-map-chip-root">
              <div className="rex-map-chip">
                <span className="rex-map-chip-title">{origin.naam} — Start</span>
                <span className="rex-map-chip-sub">{routeStats?.distanceKm != null ? '0 km' : 'Startpunt'}</span>
              </div>
            </Tooltip>
          </Marker>
        )}
        {stops.map((s) => (
          <Marker
            key={s.i}
            position={s.coords}
            icon={cachedIcon(`stop-${s.i}-${s.isDestination ? 'dest' : 'stop'}-${s.naam}`, () => medallionMarker(
              s.isDestination ? MAP_MARKER_SVG.destination : String(s.i + 1),
              s.isDestination ? 38 : 34,
              s.i * 450
            ))}
          >
            <Popup><span className="text-xs font-bold text-[#0B2735]">{s.naam}</span></Popup>
            {s.isDestination ? (
              <Tooltip permanent direction="right" offset={[27, 0]} className="rex-map-chip-root">
                <div className="rex-map-chip">
                  <span className="rex-map-chip-title">{destinationLabel || s.naam} — Bestemming</span>
                  <span className="rex-map-chip-sub">
                    {routeStats?.distanceKm != null ? `${routeStats.estimated ? '± ' : ''}${Math.round(routeStats.distanceKm)} km` : 'Eindpunt'}
                  </span>
                </div>
              </Tooltip>
            ) : toonAlleLabels && (
              <Tooltip permanent direction="top" offset={[0, -10]} className="!rounded-full !border-white/20 !bg-[#092B38]/90 !px-2 !py-1 !text-[10px] !font-extrabold !text-white">
                {s.naam}
              </Tooltip>
            )}
          </Marker>
        ))}
        {highlights.map((h) => (
          <Marker
            key={`h-${h.i}`}
            position={h.coords}
            icon={cachedIcon(`hl-${h.i}-${h.naam}`, () => medallionMarker(MAP_MARKER_SVG.star, 30))}
          >
            <Popup><span className="text-xs font-bold text-[#0B2735]">★ {h.naam}</span></Popup>
          </Marker>
        ))}
        {routeGeometry.length >= 2 && <MovingCamper routeCoords={routeGeometry} />}
        <MapUI />
      </MapContainer>

      {(routeStats?.distanceKm != null || routeStats?.durationMin != null) && routeCoords.length >= 2 && (
        <div className="pointer-events-none absolute inset-x-3 z-[500] flex justify-center" style={{ bottom: statsBottom }}>
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#061923]/65 px-4 py-2 text-[11px] font-extrabold text-white shadow-[0_16px_36px_-16px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            {routeStats?.durationMin != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Clock className="h-3.5 w-3.5 text-[#E9C16F]" />{routeStats.estimated ? '± ' : ''}{formatReistijd(routeStats.durationMin)} rijden</span>
            )}
            {routeStats?.distanceKm != null && routeStats?.durationMin != null && (
              <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />
            )}
            {routeStats?.distanceKm != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Navigation className="h-3.5 w-3.5 text-[#55D8CE]" />{routeStats.estimated ? '± ' : ''}{Math.round(routeStats.distanceKm)} km</span>
            )}
          </div>
        </div>
      )}

      {/* Live badges rechtsonder boven schaal */}
      <div className="absolute right-2 bottom-8 z-[500] flex flex-col gap-1 items-end">
        {dagen > 0 && (
          <span className="flex items-center gap-1 bg-white/90 backdrop-blur-sm rounded-full px-2 py-0.5 shadow text-[9px] font-extrabold text-[#0B2735]"><Clock className="w-3 h-3 text-[#0B7A7B]" />{dagen} dagen</span>
        )}
        {routeCoords.length >= 2 && (
          <span className="flex items-center gap-1 bg-emerald-500/90 backdrop-blur-sm rounded-full px-2 py-0.5 shadow text-[9px] font-extrabold text-white"><Navigation className="w-3 h-3" />Route actief</span>
        )}
      </div>

      <style jsx global>{`
        .rex-map-chip-root {
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
          padding: 0 !important;
          white-space: normal !important;
        }
        .rex-map-chip-root::before {
          display: none !important;
        }
        .rex-map-chip {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 7px 11px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: rgba(6, 25, 35, 0.72);
          backdrop-filter: blur(14px) saturate(140%);
          -webkit-backdrop-filter: blur(14px) saturate(140%);
          box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.65);
          color: #fff;
          text-align: left;
          white-space: nowrap;
        }
        .rex-map-chip-title {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.01em;
          line-height: 1.2;
        }
        .rex-map-chip-sub {
          font-size: 9.5px;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.65);
          line-height: 1.2;
        }

        @keyframes loPinPulse {
          0% { box-shadow: 0 0 0 0 rgba(34,211,238,0.6); }
          70% { box-shadow: 0 0 0 10px rgba(34,211,238,0); }
          100% { box-shadow: 0 0 0 0 rgba(34,211,238,0); }
        }
      `}</style>
    </div>
  );
}