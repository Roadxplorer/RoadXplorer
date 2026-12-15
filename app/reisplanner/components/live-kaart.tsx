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
      map.fitBounds(routeCoords, {
        paddingTopLeft: [56, topPadding],
        paddingBottomRight: [56, bottomPadding],
        maxZoom: 8,
      });
    } else if (routeCoords.length === 1) {
      map.setView(routeCoords[0], 7);
    }
  }, [map, routeCoords, topPadding, bottomPadding]);
  return null;
}

function getRouteWindingOffset(
  start: [number, number],
  end: [number, number],
  t: number,
  halfWaves: number,
  maxAmplitude: number,
  amplitudeRatio: number
): [number, number] {
  const longitudeScale = Math.max(Math.cos(((start[0] + end[0]) / 2) * Math.PI / 180), 0.2);
  const dx = (end[1] - start[1]) * longitudeScale;
  const dy = end[0] - start[0];
  const distance = Math.hypot(dx, dy);
  if (distance < 0.02) return [0, 0];

  const amplitude = Math.min(maxAmplitude, distance * amplitudeRatio);
  const normalX = -dy / distance;
  const normalY = dx / distance;
  const offset = Math.sin(halfWaves * Math.PI * t) * Math.sin(Math.PI * t) * amplitude;
  return [normalY * offset, normalX * offset / longitudeScale];
}

function createRouteGeometry(points: [number, number][], isRoundTripPreview: boolean): [number, number][] {
  if (points.length < 2) return points;

  const geometry: [number, number][] = [points[0]];

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];

    if (points.length === 2) {
      // Keep endpoint-only previews visual; generated stop coordinates remain the route anchors.
      const longitudeScale = Math.max(Math.cos(((start[0] + end[0]) / 2) * Math.PI / 180), 0.2);
      const dx = (end[1] - start[1]) * longitudeScale;
      const dy = end[0] - start[0];
      if (Math.hypot(dx, dy) < 0.02) return points;

      for (let step = 1; step <= 120; step += 1) {
        const t = step / 120;
        const [latitudeOffset, longitudeOffset] = getRouteWindingOffset(start, end, t, 10, 0.45, 0.11);
        geometry.push([
          start[0] + dy * t + latitudeOffset,
          start[1] + dx * t / longitudeScale + longitudeOffset,
        ]);
      }
      continue;
    }

    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 2)];
    const controlOne: [number, number] = [
      start[0] + (end[0] - previous[0]) / 6,
      start[1] + (end[1] - previous[1]) / 6,
    ];
    const controlTwo: [number, number] = [
      end[0] - (next[0] - start[0]) / 6,
      end[1] - (next[1] - start[1]) / 6,
    ];

    for (let step = 1; step <= 40; step += 1) {
      const t = step / 40;
      const inverseT = 1 - t;
      const startWeight = inverseT ** 3;
      const controlOneWeight = 3 * inverseT ** 2 * t;
      const controlTwoWeight = 3 * inverseT * t ** 2;
      const endWeight = t ** 3;
      const [latitudeOffset, longitudeOffset] = isRoundTripPreview
        ? [0, 0]
        : getRouteWindingOffset(start, end, t, 8, 0.1, 0.18);
      geometry.push([
        startWeight * start[0] + controlOneWeight * controlOne[0] + controlTwoWeight * controlTwo[0] + endWeight * end[0] + latitudeOffset,
        startWeight * start[1] + controlOneWeight * controlOne[1] + controlTwoWeight * controlTwo[1] + endWeight * end[1] + longitudeOffset,
      ]);
    }
  }

  return geometry;
}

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
      html: `<div class="rex-route-camper" style="width:48px;height:34px;display:grid;place-items:center;transform-origin:center;transition:transform 140ms ease-out;filter:drop-shadow(0 3px 4px rgba(0,0,0,.45));">
        <svg viewBox="0 0 56 34" width="48" height="34" fill="none" aria-hidden="true">
          <rect x="12" y="4" width="7" height="4.5" rx="1.6" fill="#092B38"/>
          <rect x="12" y="25.5" width="7" height="4.5" rx="1.6" fill="#092B38"/>
          <rect x="39" y="4" width="7" height="4.5" rx="1.6" fill="#092B38"/>
          <rect x="39" y="25.5" width="7" height="4.5" rx="1.6" fill="#092B38"/>
          <rect x="7" y="8" width="42" height="18" rx="5" fill="#F8FAFC" stroke="#092B38" stroke-width="2"/>
          <path d="M37 10.5h6.2c1.2 0 2.3.7 3 1.8l1.6 2.7H37Z" fill="#65C7D0"/>
          <path d="M37 23.5h6.2c1.2 0 2.3-.7 3-1.8l1.6-2.7H37Z" fill="#65C7D0"/>
          <rect x="12" y="11" width="7" height="3.4" rx="1.2" fill="#9AE6EB"/>
          <rect x="21" y="11" width="7" height="3.4" rx="1.2" fill="#9AE6EB"/>
          <rect x="12" y="19.6" width="7" height="3.4" rx="1.2" fill="#9AE6EB"/>
          <rect x="21" y="19.6" width="7" height="3.4" rx="1.2" fill="#9AE6EB"/>
          <path d="M10 17h39" stroke="#55D8CE" stroke-width="1.6"/>
          <rect x="30.5" y="13.5" width="5" height="7" rx="1.4" fill="#C7D6DC"/>
        </svg>
      </div>`,
      iconSize: [48, 34],
      iconAnchor: [24, 17],
    });
    markerRef.current = L.marker(startPositie, { icon }).addTo(map);
    const timer = setInterval(() => {
      const marker = markerRef.current;
      if (!marker) return;
      const geo = geometrieRef.current;
      if (geo.length < 2) return;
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
      }

      let progress = voortgangRef.current + maxProgress * 0.0016;
      if (progress >= maxProgress) progress = 0;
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
          // Hoek continu bijhouden met genormaliseerd verschil ([-180, 180]):
          // de camper draait altijd de kortste kant op en maakt nooit een looping.
          const verschil = (((doelHoek - hoekRef.current) % 360) + 540) % 360 - 180;
          hoekRef.current += verschil;
          camperElement.style.transform = `rotate(${hoekRef.current}deg)`;
        }
      }
    }, 40);
    return () => {
      clearInterval(timer);
      markerRef.current?.remove();
      markerRef.current = null;
      camperElRef.current = null;
    };
  }, [map]);
  return null;
}

export default function LiveKaart({ routeCoords, stops, center, origin, zoom = 7, highlights = [], dagen = 0, topPadding = 64, bottomPadding = 128, isRoundTripPreview = false }: LiveKaartProps) {
  const routeGeometry = useMemo(
    () => createRouteGeometry(routeCoords, isRoundTripPreview),
    [routeCoords, isRoundTripPreview]
  );
  const tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

  return (
    <div className="absolute inset-0 overflow-hidden lo-mapreveal">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} zoomControl={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer url={tileUrl} attribution='Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community' />
        <FitRoute routeCoords={routeGeometry} topPadding={topPadding} bottomPadding={bottomPadding} />
        {routeCoords.length >= 2 && (
          <>
            <Polyline positions={routeGeometry} pathOptions={{ color: '#D6A23A', opacity: 0.38, weight: 20, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={routeGeometry} pathOptions={{ color: '#092B38', opacity: 0.96, weight: 10, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={routeGeometry} pathOptions={{ color: '#FFE7AC', weight: 4, lineCap: 'round', lineJoin: 'round' }} className="lo-polyline" />
          </>
        )}
        {origin && (
          <Marker
            position={origin.coords}
            icon={premiumMarker('#0B2735', MAP_MARKER_SVG.home, 36)}
          >
            <Tooltip permanent direction="top" offset={[0, -13]} className="!rounded-full !border-white/20 !bg-[#092B38]/90 !px-2 !py-1 !text-[10px] !font-extrabold !text-white">
              {origin.naam}
            </Tooltip>
          </Marker>
        )}
        {stops.map((s) => (
          <Marker
            key={s.i}
            position={s.coords}
            icon={premiumMarker(
              s.isDestination ? '#D6A637' : '#0B7A7B',
              s.isDestination ? MAP_MARKER_SVG.destination : String(s.i + 1),
              s.isDestination ? 36 : 32,
              s.isDestination ? '#0B2735' : '#fff'
            )}
          >
            <Popup><span className="text-xs font-bold text-[#0B2735]">{s.naam}</span></Popup>
            {s.isDestination && (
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
            icon={premiumMarker('#D6A637', MAP_MARKER_SVG.star, 28, '#0B2735')}
          >
            <Popup><span className="text-xs font-bold text-[#0B2735]">★ {h.naam}</span></Popup>
          </Marker>
        ))}
        {routeGeometry.length >= 2 && <MovingCamper routeCoords={routeGeometry} />}
        <MapUI />
      </MapContainer>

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
        @keyframes loPinPulse {
          0% { box-shadow: 0 0 0 0 rgba(34,211,238,0.6); }
          70% { box-shadow: 0 0 0 10px rgba(34,211,238,0); }
          100% { box-shadow: 0 0 0 0 rgba(34,211,238,0); }
        }
      `}</style>
    </div>
  );
}