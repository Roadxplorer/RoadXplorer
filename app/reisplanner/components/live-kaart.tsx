'use client';

import React, { useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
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
  /** Gebruik de aangeleverde routeCoords als echte routeringsgeometrie (geen synthetische bochten). */
  isEchteRouteGeometrie?: boolean;
  routeStatsLabel?: string;
  statsBottom?: number;
  voertuigSoort?: 'camper' | 'auto' | 'caravan';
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
      <linearGradient id="rexCamperBody" x1="9" y1="12" x2="61" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFFDF7"/>
        <stop offset="0.5" stop-color="#F4F7F6"/>
        <stop offset="1" stop-color="#CBDDE2"/>
      </linearGradient>
      <linearGradient id="rexCamperGlass" x1="50" y1="15" x2="60" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#C8F6F7"/>
        <stop offset="0.55" stop-color="#55C6CF"/>
        <stop offset="1" stop-color="#1D6F7E"/>
      </linearGradient>
      <linearGradient id="rexCamperRoof" x1="16" y1="16" x2="48" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#163B4C"/>
        <stop offset="0.5" stop-color="#0B2735"/>
        <stop offset="1" stop-color="#081E29"/>
      </linearGradient>
      <linearGradient id="rexCamperSolar" x1="15" y1="16" x2="34" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#123A4A"/>
        <stop offset="1" stop-color="#061720"/>
      </linearGradient>
      <linearGradient id="rexCamperBeam" x1="60" y1="22" x2="72" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFF3C4" stop-opacity="0.7"/>
        <stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="rexCamperGold" x1="10" y1="14" x2="58" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#F5DC9C"/>
        <stop offset="0.5" stop-color="#D6A637"/>
        <stop offset="1" stop-color="#A97C1F"/>
      </linearGradient>
    </defs>
    <ellipse cx="35" cy="33.4" rx="27" ry="5.4" fill="#04151E" opacity="0.42"/>
    <path class="rex-camper-beam" d="M61 16.5 72 11v22L61 27.5Z" fill="url(#rexCamperBeam)"/>
    <rect x="16" y="11.3" width="9" height="3.4" rx="1.6" fill="#061923"/>
    <rect x="43" y="11.3" width="9" height="3.4" rx="1.6" fill="#061923"/>
    <rect x="16" y="29.3" width="9" height="3.4" rx="1.6" fill="#061923"/>
    <rect x="43" y="29.3" width="9" height="3.4" rx="1.6" fill="#061923"/>
    <rect x="7.5" y="12.6" width="53" height="18.8" rx="7.2" fill="url(#rexCamperBody)" stroke="#0B2735" stroke-width="1.7"/>
    <rect x="8.8" y="13.4" width="35" height="1.5" rx="0.75" fill="url(#rexCamperGold)" opacity="0.9"/>
    <rect x="8.8" y="29.1" width="35" height="1.5" rx="0.75" fill="url(#rexCamperGold)" opacity="0.9"/>
    <rect x="9.5" y="9.8" width="28" height="2.1" rx="1.05" fill="url(#rexCamperRoof)" opacity="0.9"/>
    <path d="M11 10.9h25" stroke="#55D8CE" stroke-opacity="0.55" stroke-width="0.6"/>
    <rect x="14.5" y="16.3" width="20" height="11.4" rx="2.2" fill="url(#rexCamperSolar)" stroke="#D6A637" stroke-width="0.65"/>
    <path d="M19 16.8v10.4M24.7 16.8v10.4M30.4 16.8v10.4M15 20v4M14.7 24.5h19.4" stroke="#4FBBC4" stroke-opacity="0.5" stroke-width="0.65"/>
    <rect x="37.4" y="17" width="7.4" height="9.8" rx="1.8" fill="url(#rexCamperGlass)" stroke="#0B2735" stroke-width="0.9"/>
    <path d="M39.2 18.6h3.8" stroke="#E6FFFF" stroke-opacity="0.65" stroke-width="0.7" stroke-linecap="round"/>
    <rect x="46.6" y="18.7" width="4.4" height="6.5" rx="1.3" fill="url(#rexCamperGlass)" stroke="#0B2735" stroke-width="0.8"/>
    <path d="M50.8 15.2h4.2c1.5 0 2.7 0.9 3.2 2.2l0.8 2.1v4.2l-0.8 2.1c-0.5 1.3-1.7 2.2-3.2 2.2h-4.2Z" fill="url(#rexCamperGlass)" stroke="#0B2735" stroke-width="1.1"/>
    <path d="M52.2 18.2h3.1" stroke="#E6FFFF" stroke-opacity="0.55" stroke-width="0.65" stroke-linecap="round"/>
    <rect x="59.2" y="15.7" width="1.9" height="3.1" rx="0.9" fill="#FFF3C4"/>
    <rect x="59.2" y="25.9" width="1.9" height="3.1" rx="0.9" fill="#FFF3C4"/>
    <circle cx="60.3" cy="17.3" r="2.2" fill="#FFE7AC" opacity="0.35" class="rex-camper-headlight"/>
    <circle cx="60.3" cy="27.5" r="2.2" fill="#FFE7AC" opacity="0.35" class="rex-camper-headlight"/>
    <path d="M50.2 10.5 49 12.4M50.2 33.5 49 31.6" stroke="#0B2735" stroke-width="1.3" stroke-linecap="round"/>
    <rect x="7.9" y="17" width="1.7" height="2.8" rx="0.8" fill="#E55B5B"/>
    <rect x="7.9" y="24.4" width="1.7" height="2.8" rx="0.8" fill="#E55B5B"/>
    <circle cx="24.7" cy="22" r="1.35" fill="#E9C16F" opacity="0.9"/>
    <rect x="10.2" y="19.6" width="2.2" height="4.8" rx="1" fill="#163B4C" opacity="0.85"/>
  </svg>
`;

const AUTO_SVG = `
  <svg viewBox="0 0 72 44" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rexAutoBody" x1="16" y1="12" x2="56" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFFDF7"/>
        <stop offset="0.55" stop-color="#F2F6F7"/>
        <stop offset="1" stop-color="#C6DAE0"/>
      </linearGradient>
      <linearGradient id="rexAutoGlass" x1="38" y1="14" x2="54" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#C8F6F7"/>
        <stop offset="0.6" stop-color="#55C6CF"/>
        <stop offset="1" stop-color="#1D6F7E"/>
      </linearGradient>
      <linearGradient id="rexAutoBeam" x1="56" y1="22" x2="72" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFF3C4" stop-opacity="0.7"/>
        <stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <ellipse cx="36" cy="32.5" rx="23" ry="4.6" fill="#04151E" opacity="0.4"/>
    <path class="rex-camper-beam" d="M57 17 72 12v20L57 27Z" fill="url(#rexAutoBeam)"/>
    <rect x="18" y="12.3" width="8" height="3" rx="1.5" fill="#061923"/>
    <rect x="39" y="12.3" width="8" height="3" rx="1.5" fill="#061923"/>
    <rect x="18" y="28.7" width="8" height="3" rx="1.5" fill="#061923"/>
    <rect x="39" y="28.7" width="8" height="3" rx="1.5" fill="#061923"/>
    <path d="M16 14c1.4-1.2 3.4-1.8 6-1.8h24c4.2 0 7.8 1.7 10 4.7l2.5 3.6c.6.9.9 1.9.9 3v1c0 1.9-1.3 3.4-3.1 3.8l-3 .7H20.7L17.5 28c-2-.4-3.5-2.1-3.5-4.2v-6.2c0-1.4.7-2.6 2-3.6Z" fill="url(#rexAutoBody)" stroke="#0B2735" stroke-width="1.7"/>
    <path d="M31 13.8h11.5c2.7 0 5.1 1 6.8 2.8l1.8 1.8H35.6l-2.2-3.1c-.7-.9-.2-1.5 -2.4-1.5Z" fill="url(#rexAutoGlass)" stroke="#0B2735" stroke-width="0.95"/>
    <path d="M35.6 28.4h15.5l-1.8 1.8c-1.7 1.8-4.1 2.8-6.8 2.8H31c2.2 0 1.7-.6 2.4-1.5l2.2-3.1Z" fill="url(#rexAutoGlass)" stroke="#0B2735" stroke-width="0.95"/>
    <rect x="29.2" y="18" width="6.4" height="8" rx="1.6" fill="#0B2735" opacity="0.9"/>
    <path d="M27.4 21.2h9.8" stroke="#55D8CE" stroke-opacity="0.5" stroke-width="0.7"/>
    <path d="M15.7 17.6H33M15.7 26.4H33" stroke="#D6A637" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>
    <rect x="53.7" y="16" width="1.8" height="2.7" rx="0.9" fill="#FFF3C4"/>
    <rect x="53.7" y="25.3" width="1.8" height="2.7" rx="0.9" fill="#FFF3C4"/>
    <path d="M48 11.7 46.8 13.2M48 32.3 46.8 30.8" stroke="#0B2735" stroke-width="1.2" stroke-linecap="round"/>
    <rect x="12.3" y="17.2" width="1.6" height="2.5" rx="0.8" fill="#E55B5B"/>
    <rect x="12.3" y="24.3" width="1.6" height="2.5" rx="0.8" fill="#E55B5B"/>
  </svg>
`;

const CARAVAN_SVG = `
  <svg viewBox="0 0 72 44" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rexCarBody" x1="4" y1="13" x2="34" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFFDF7"/>
        <stop offset="0.55" stop-color="#F4F7F6"/>
        <stop offset="1" stop-color="#C6DAE0"/>
      </linearGradient>
      <linearGradient id="rexCarGlass" x1="39" y1="14" x2="55" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#C8F6F7"/>
        <stop offset="0.6" stop-color="#55C6CF"/>
        <stop offset="1" stop-color="#1D6F7E"/>
      </linearGradient>
      <linearGradient id="rexCarBeam" x1="58" y1="22" x2="72" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFF3C4" stop-opacity="0.7"/>
        <stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <ellipse cx="36" cy="32.8" rx="30" ry="4.8" fill="#04151E" opacity="0.4"/>
    <path class="rex-camper-beam" d="M58 17 72 12v20L58 27Z" fill="url(#rexCarBeam)"/>
    <rect x="42" y="12.4" width="7.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="55" y="13" width="6.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="42" y="28.6" width="7.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="55" y="28" width="6.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="17" y="12.4" width="6.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="17" y="28.6" width="6.5" height="3" rx="1.5" fill="#061923"/>
    <rect x="3.2" y="12.6" width="30.3" height="18.8" rx="5" fill="url(#rexCarBody)" stroke="#0B2735" stroke-width="1.7"/>
    <rect x="5.2" y="21.3" width="26.3" height="1.5" rx="0.75" fill="#D6A637" opacity="0.9"/>
    <rect x="8.4" y="16.2" width="10.4" height="6.2" rx="1.4" fill="url(#rexCarGlass)" stroke="#0B2735" stroke-width="0.9"/>
    <rect x="21" y="16.8" width="5.3" height="7.4" rx="1.2" fill="url(#rexCarGlass)" stroke="#0B2735" stroke-width="0.85"/>
    <rect x="6" y="25.7" width="16" height="3.3" rx="1.1" fill="#0B2735" opacity="0.85"/>
    <path d="M8.5 13.1h16" stroke="#E9C16F" stroke-width="1.1" stroke-linecap="round"/>
    <rect x="5.4" y="17.4" width="1.6" height="2.5" rx="0.8" fill="#E55B5B"/>
    <rect x="5.4" y="24.1" width="1.6" height="2.5" rx="0.8" fill="#E55B5B"/>
    <path d="M33.7 22h8.2" stroke="#0B2735" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M35.8 14.3c1.2-1 2.9-1.5 5-1.5h9.4c3.9 0 7.2 1.5 9.4 4.3l2.6 3.2c.8 1 1.2 2 1.2 3.1v.8c0 1.8-1.2 3.1-2.9 3.5l-2.8.6H40.1L36 26.5c-1.7-.4-3-1.9-3-3.8v-5.2c0-1.3.9-2.5 2.8-3.2Z" fill="url(#rexCarBody)" stroke="#0B2735" stroke-width="1.7"/>
    <path d="M46.6 14h6.2c2.4 0 4.6.9 6.2 2.6l1.7 1.7H48.3l-1.7-2.8c-.6-.9-.2-1.5 0-1.5Z" fill="url(#rexCarGlass)" stroke="#0B2735" stroke-width="0.9"/>
    <path d="M48.3 28h11.4l-1.7 1.7c-1.6 1.7-3.8 2.6-6.2 2.6h-6.2c.2 0 .6-.6 0-1.5l1.7-2.8Z" fill="url(#rexCarGlass)" stroke="#0B2735" stroke-width="0.9"/>
    <rect x="54.3" y="16.2" width="1.7" height="2.6" rx="0.85" fill="#FFF3C4"/>
    <rect x="54.3" y="25.2" width="1.7" height="2.6" rx="0.85" fill="#FFF3C4"/>
    <path d="M49.2 11.8 48 13.4M49.2 32.2 48 30.6" stroke="#0B2735" stroke-width="1.2" stroke-linecap="round"/>
  </svg>
`;

type RouteArc = {
  points: [number, number][];
  cumulative: number[];
  total: number;
};

function afstandTussenCoords(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * 111320;
  const dLng = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * rad);
  return Math.hypot(dLat, dLng);
}

function bouwRouteArc(points: [number, number][]): RouteArc {
  const cumulative: number[] = new Array(points.length).fill(0);
  for (let i = 1; i < points.length; i += 1) {
    cumulative[i] = cumulative[i - 1] + afstandTussenCoords(points[i - 1], points[i]);
  }
  return { points, cumulative, total: cumulative[cumulative.length - 1] || 0 };
}

function positieOpAfstand(arc: RouteArc, afstand: number): [number, number] {
  const { points, cumulative } = arc;
  if (points.length === 0) return [0, 0];
  if (points.length === 1 || afstand <= 0) return points[0];
  const totaal = arc.total;
  if (afstand >= totaal) return points[points.length - 1];
  let laag = 0;
  let hoog = cumulative.length - 1;
  while (laag + 1 < hoog) {
    const midden = Math.floor((laag + hoog) / 2);
    if (cumulative[midden] <= afstand) laag = midden;
    else hoog = midden;
  }
  const segStart = cumulative[laag];
  const segLengte = Math.max(1e-9, cumulative[hoog] - segStart);
  const t = Math.min(1, Math.max(0, (afstand - segStart) / segLengte));
  const a = points[laag];
  const b = points[hoog];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function koersOpAfstand(arc: RouteArc, afstand: number, venster: number): number | null {
  const pA = positieOpAfstand(arc, Math.max(0, afstand - venster));
  const pB = positieOpAfstand(arc, Math.min(arc.total, afstand + venster));
  const gemiddeldeBreedte = ((pA[0] + pB[0]) / 2) * Math.PI / 180;
  const oost = (pB[1] - pA[1]) * Math.cos(gemiddeldeBreedte);
  const zuid = -(pB[0] - pA[0]);
  if (oost === 0 && zuid === 0) return null;
  return Math.atan2(zuid, oost) * 180 / Math.PI;
}

function MovingCamper({ routeCoords, voertuigSoort = 'camper' }: { routeCoords: [number, number][]; voertuigSoort?: 'camper' | 'auto' | 'caravan' }) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  // Geometrie/voortgang in refs: de parent maakt bij elke journeyData-herberekening
  // een nieuwe geometry-array aan. Zonder refs zou het effect dan steeds herstarten
  // (cleanup + progress=0) en de camper de route nooit afmaken.
  const geometrieRef = useRef<[number, number][]>(routeCoords);
  geometrieRef.current = routeCoords;
  const afstandRef = useRef(0);
  const hoekRef = useRef(0);
  const signatuurRef = useRef('');
  const arcRef = useRef<RouteArc | null>(null);
  const camperElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const startPositie = geometrieRef.current[0];
    if (!startPositie) return;
    const voertuigSvg = voertuigSoort === 'auto' ? AUTO_SVG : voertuigSoort === 'caravan' ? CARAVAN_SVG : CAMPER_SVG;
    const icon = L.divIcon({
      className: 'rex-camper-marker-icon',
      html: `<div class="rex-route-camper" style="width:64px;height:39px;position:relative;display:grid;place-items:center;transform-origin:center;transition:opacity 200ms ease;opacity:1;">
        <span class="rex-route-camper-aura" aria-hidden="true"></span>
        <span class="rex-route-camper-bob" aria-hidden="true">${voertuigSvg}</span>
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

        if (arcRef.current?.points !== geo) {
          arcRef.current = bouwRouteArc(geo);
        }
        const arc = arcRef.current;
        if (!arc || arc.total <= 0) {
          animatieId = requestAnimationFrame(frame);
          return;
        }

        // Alleen resetten als de route zelf wijzigt (nieuwe endpoints/lengte),
        // niet bij elke nieuwe array met dezelfde route.
        const eerste = geo[0];
        const laatste = geo[geo.length - 1];
        const signatuur = `${geo.length}|${arc.total.toFixed(1)}|${eerste[0].toFixed(4)},${eerste[1].toFixed(4)}|${laatste[0].toFixed(4)},${laatste[1].toFixed(4)}`;
        if (signatuur !== signatuurRef.current) {
          signatuurRef.current = signatuur;
          afstandRef.current = 0;
          hoekRef.current = 0;
          vorigeTijd = nu;
          marker.setLatLng(geo[0]);
        }

        // Constante snelheid over de werkelijke weglengte (niet per puntindex,
        // want routeringsgeometrie heeft wisselende puntdichtheden).
        const duurMs = Math.max(14000, Math.min(28000, 12000 + arc.total / 250));
        let afstand = afstandRef.current + (dt / duurMs) * arc.total;
        if (afstand >= arc.total) {
          // Zachte herstart: camper vervaagt kort bij de bestemming en komt
          // daarna weer op het vertrekpunt op.
          afstand = 0;
          const camperEl = camperElRef.current;
          if (camperEl) {
            camperEl.style.opacity = '0';
            if (fadeTimer) clearTimeout(fadeTimer);
            fadeTimer = setTimeout(() => {
              if (camperElRef.current) camperElRef.current.style.opacity = '1';
            }, 180);
          }
        }
        afstandRef.current = afstand;
        const [lat, lng] = positieOpAfstand(arc, afstand);
        marker.setLatLng([lat, lng]);

        // Camper-element lui (her)zoeken: getElement() kan direct na addTo nog null
        // zijn; wie dan eenmalig vastlegt roteert daarna nooit meer.
        if (camperElRef.current && !camperElRef.current.isConnected) camperElRef.current = null;
        if (!camperElRef.current) {
          camperElRef.current = marker.getElement()?.querySelector<HTMLElement>('.rex-route-camper') ?? null;
        }
        const camperElement = camperElRef.current;
        if (camperElement) {
          // Rijhoek op basis van een korte afstand voor/achter de camper, zodat
          // dicht opeengelegen routeringspunten geen trillende neus veroorzaken.
          const venster = Math.max(8, Math.min(35, arc.total * 0.01));
          const doelHoek = koersOpAfstand(arc, afstand, venster);
          if (doelHoek !== null) {
            const verschil = (((doelHoek - hoekRef.current) % 360) + 540) % 360 - 180;
            const demping = 1 - Math.exp(-dt / 120);
            hoekRef.current = (((hoekRef.current + verschil * demping) % 360) + 540) % 360 - 180;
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
  }, [map, voertuigSoort]);
  return null;
}

interface KaartLabelSpec {
  key: string;
  coords: [number, number];
  title: string;
  sub: string;
}

interface LabelRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function segmentRaaktRect(ax: number, ay: number, bx: number, by: number, rect: LabelRect): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  return clip(-dx, ax - rect.left)
    && clip(dx, rect.right - ax)
    && clip(-dy, ay - rect.top)
    && clip(dy, rect.bottom - ay);
}

function cirkelRaaktRect(cx: number, cy: number, straal: number, rect: LabelRect): boolean {
  const nx = Math.max(rect.left, Math.min(cx, rect.right));
  const ny = Math.max(rect.top, Math.min(cy, rect.bottom));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < straal * straal;
}

function KaartLabelsOverlay({
  origin,
  stops,
  routeGeometry,
  routeStats,
  toonAlleLabels,
  destinationLabel,
}: {
  origin?: { coords: [number, number]; naam: string };
  stops: { i: number; coords: [number, number]; naam: string; isDestination?: boolean }[];
  routeGeometry: [number, number][];
  routeStats: { distanceKm?: number | null; durationMin?: number | null; estimated?: boolean } | null;
  toonAlleLabels: boolean;
  destinationLabel?: string;
}) {
  const map = useMap();
  const labelEls = useRef<Record<string, HTMLDivElement | null>>({});
  const offsetsRef = useRef<Record<string, { dx: number; dy: number }>>({});

  const specs = useMemo<KaartLabelSpec[]>(() => {
    const out: KaartLabelSpec[] = [];
    if (origin?.coords) {
      out.push({
        key: 'origin',
        coords: origin.coords,
        title: `${origin.naam} — Start`,
        sub: routeStats?.distanceKm != null ? '0 km' : 'Startpunt',
      });
    }
    stops.forEach((s) => {
      if (!(s.isDestination || toonAlleLabels)) return;
      out.push({
        key: `stop-${s.i}`,
        coords: s.coords,
        title: `${toonAlleLabels ? s.naam : (destinationLabel || s.naam)} — Bestemming`,
        sub: toonAlleLabels && !s.isDestination
          ? `Bestemming ${s.i + 1} van ${stops.length}`
          : routeStats?.distanceKm != null
            ? `${routeStats.estimated ? '± ' : ''}${Math.round(routeStats.distanceKm)} km`
            : 'Eindpunt',
      });
    });
    return out;
  }, [origin, stops, toonAlleLabels, destinationLabel, routeStats]);

  const specsSignature = useMemo(() => JSON.stringify(specs), [specs]);

  useEffect(() => {
    let positieFrame: number | null = null;
    let layoutFrame: number | null = null;

    const pasPositiesToe = () => {
      specs.forEach((spec) => {
        const el = labelEls.current[spec.key];
        const offset = offsetsRef.current[spec.key];
        if (!el || !offset) return;
        const punt = map.latLngToContainerPoint(L.latLng(spec.coords[0], spec.coords[1]));
        el.style.transform = `translate3d(${Math.round(punt.x + offset.dx)}px, ${Math.round(punt.y + offset.dy)}px, 0)`;
      });
    };

    const herberekenLayout = () => {
      const size = map.getSize();
      if (!size.x || !size.y || specs.length === 0) return;
      const container = map.getContainer();
      const containerRect = container.getBoundingClientRect();
      const routePunten: Array<{ x: number; y: number }> = [];
      if (routeGeometry.length > 1) {
        const stap = Math.max(1, Math.floor(routeGeometry.length / 220));
        for (let i = 0; i < routeGeometry.length; i += stap) {
          const pt = map.latLngToContainerPoint(L.latLng(routeGeometry[i][0], routeGeometry[i][1]));
          routePunten.push({ x: pt.x, y: pt.y });
        }
        if (stap > 1) {
          const laatste = map.latLngToContainerPoint(L.latLng(routeGeometry[routeGeometry.length - 1][0], routeGeometry[routeGeometry.length - 1][1]));
          routePunten.push({ x: laatste.x, y: laatste.y });
        }
      }
      const markerPunten = Array.from(container.querySelectorAll<HTMLElement>('.leaflet-marker-icon'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.left - containerRect.left + r.width / 2,
            y: r.top - containerRect.top + r.height / 2,
            r: Math.max(r.width, r.height) / 2,
          };
        })
        .filter((m) => Number.isFinite(m.x) && Number.isFinite(m.y));

      const geplaatst: LabelRect[] = [];
      const offsets: Record<string, { dx: number; dy: number }> = {};

      specs.forEach((spec) => {
        const el = labelEls.current[spec.key];
        if (!el) return;
        const w = Math.max(80, el.offsetWidth);
        const h = Math.max(30, el.offsetHeight);
        const anker = map.latLngToContainerPoint(L.latLng(spec.coords[0], spec.coords[1]));
        const gap = 22;
        const kandidaten = [
          { dx: gap, dy: -h / 2 },
          { dx: gap * 0.55, dy: -gap - h },
          { dx: gap * 0.55, dy: gap },
          { dx: -gap - w, dy: -h / 2 },
          { dx: -gap * 0.55 - w, dy: -gap - h },
          { dx: -gap * 0.55 - w, dy: gap },
          { dx: -w / 2, dy: -gap - h },
          { dx: -w / 2, dy: gap },
        ];
        let beste = kandidaten[0];
        let besteScore = Number.POSITIVE_INFINITY;

        kandidaten.forEach((kandidaat, idx) => {
          const rect: LabelRect = {
            left: anker.x + kandidaat.dx,
            top: anker.y + kandidaat.dy,
            right: anker.x + kandidaat.dx + w,
            bottom: anker.y + kandidaat.dy + h,
          };
          let score = idx * 12;
          if (rect.left < 8) score += 1_000_000 + (8 - rect.left) * 1000;
          if (rect.top < 8) score += 1_000_000 + (8 - rect.top) * 1000;
          if (rect.right > size.x - 8) score += 1_000_000 + (rect.right - (size.x - 8)) * 1000;
          if (rect.bottom > size.y - 56) score += 400_000 + (rect.bottom - (size.y - 56)) * 800;

          const labelPad = 7;
          const rectMetPad: LabelRect = {
            left: rect.left - labelPad,
            top: rect.top - labelPad,
            right: rect.right + labelPad,
            bottom: rect.bottom + labelPad,
          };
          geplaatst.forEach((p) => {
            const overlapX = Math.max(0, Math.min(rectMetPad.right, p.right) - Math.max(rectMetPad.left, p.left));
            const overlapY = Math.max(0, Math.min(rectMetPad.bottom, p.bottom) - Math.max(rectMetPad.top, p.top));
            if (overlapX > 0 && overlapY > 0) score += 2_000_000 + overlapX * overlapY * 100;
          });

          const routePad = 9;
          const routeRect: LabelRect = {
            left: rect.left - routePad,
            top: rect.top - routePad,
            right: rect.right + routePad,
            bottom: rect.bottom + routePad,
          };
          let raaktRoute = false;
          for (let i = 0; i < routePunten.length; i += 1) {
            const p = routePunten[i];
            if (p.x >= routeRect.left && p.x <= routeRect.right && p.y >= routeRect.top && p.y <= routeRect.bottom) {
              raaktRoute = true;
              break;
            }
            if (i > 0) {
              const q = routePunten[i - 1];
              if (segmentRaaktRect(q.x, q.y, p.x, p.y, routeRect)) {
                raaktRoute = true;
                break;
              }
            }
          }
          if (raaktRoute) score += 120_000;

          markerPunten.forEach((m) => {
            if (cirkelRaaktRect(m.x, m.y, m.r + 4, rect)) score += 60_000;
          });

          if (score < besteScore) {
            besteScore = score;
            beste = kandidaat;
          }
        });

        offsets[spec.key] = { dx: Math.round(beste.dx), dy: Math.round(beste.dy) };
        geplaatst.push({
          left: anker.x + beste.dx,
          top: anker.y + beste.dy,
          right: anker.x + beste.dx + w,
          bottom: anker.y + beste.dy + h,
        });
        el.style.opacity = '1';
      });

      offsetsRef.current = offsets;
      pasPositiesToe();
    };

    const schedulePosities = () => {
      if (positieFrame !== null) return;
      positieFrame = requestAnimationFrame(() => {
        positieFrame = null;
        pasPositiesToe();
      });
    };
    const scheduleLayout = () => {
      if (layoutFrame !== null) cancelAnimationFrame(layoutFrame);
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = null;
        herberekenLayout();
      });
    };

    map.on('move zoom', schedulePosities);
    map.on('moveend zoomend resize', scheduleLayout);
    const timer1 = window.setTimeout(scheduleLayout, 40);
    const timer2 = window.setTimeout(scheduleLayout, 320);

    return () => {
      if (positieFrame !== null) cancelAnimationFrame(positieFrame);
      if (layoutFrame !== null) cancelAnimationFrame(layoutFrame);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      map.off('move zoom', schedulePosities);
      map.off('moveend zoomend resize', scheduleLayout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, specsSignature, routeGeometry]);

  return (
    <div className="rex-map-label-layer" aria-hidden="true">
      {specs.map((spec) => (
        <div
          key={spec.key}
          ref={(el) => { labelEls.current[spec.key] = el; }}
          className="rex-map-chip"
          style={{ opacity: 0 }}
        >
          <span className="rex-map-chip-title">{spec.title}</span>
          <span className="rex-map-chip-sub">{spec.sub}</span>
        </div>
      ))}
    </div>
  );
}

export default function LiveKaart({ routeCoords, stops, center, origin, zoom = 7, highlights = [], dagen = 0, topPadding = 64, bottomPadding = 128, isRoundTripPreview = false, toonAlleLabels = false, destinationLabel, routeStats = null, isEchteRouteGeometrie = false, routeStatsLabel, statsBottom = 12, voertuigSoort = 'camper' }: LiveKaartProps) {
  const routeLegs = useMemo(
    () => (isEchteRouteGeometrie && routeCoords.length >= 2
      ? [routeCoords]
      : createRouteLegs(routeCoords, isRoundTripPreview, !toonAlleLabels)),
    [routeCoords, isRoundTripPreview, toonAlleLabels, isEchteRouteGeometrie]
  );
  const routeGeometry = useMemo<[number, number][]>(
    () => routeLegs.flatMap((leg, index) => (index === 0 ? leg : leg.slice(1))),
    [routeLegs]
  );
  const tileUrl = '/api/tiles/esri/{z}/{x}/{y}';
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
          />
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
        {routeGeometry.length >= 2 && <MovingCamper routeCoords={routeGeometry} voertuigSoort={voertuigSoort} />}
        <KaartLabelsOverlay
          origin={origin}
          stops={stops}
          routeGeometry={routeGeometry}
          routeStats={routeStats}
          toonAlleLabels={toonAlleLabels}
          destinationLabel={destinationLabel}
        />
        <MapUI />
      </MapContainer>

      {(routeStats?.distanceKm != null || routeStats?.durationMin != null) && routeCoords.length >= 2 && (
        <div className="pointer-events-none absolute inset-x-3 z-[500] flex justify-start" style={{ bottom: statsBottom }}>
          <div
            className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#061923]/65 px-4 py-2 text-[11px] font-extrabold text-white shadow-[0_16px_36px_-16px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            title={routeStatsLabel === 'Directe route'
              ? 'Directe route vertrekpunt → bestemming'
              : routeStatsLabel === 'Totale route'
                ? 'Totale route over alle dagetappes'
                : undefined}
          >
            {routeStatsLabel && (
              <>
                <span className="whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider text-white/65">
                  {routeStatsLabel}
                </span>
                <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />
              </>
            )}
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
        .rex-map-label-layer {
          position: absolute;
          inset: 0;
          z-index: 640;
          overflow: hidden;
          pointer-events: none;
        }
        .rex-map-label-layer .rex-map-chip {
          position: absolute;
          top: 0;
          left: 0;
          will-change: transform;
          transition: none !important;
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
        @media (min-width: 1280px) {
          .rex-map-chip {
            padding: 5px 9px;
            border-radius: 10px;
            gap: 1px;
          }
          .rex-map-chip-title {
            font-size: 10px;
          }
          .rex-map-chip-sub {
            font-size: 8.5px;
          }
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