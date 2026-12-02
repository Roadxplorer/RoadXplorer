'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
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
  bottomPadding?: number;
}

// Zoom-knoppen links & rechts + schaal rechtsonder
function MapUI() {
  const map = useMap();
  useEffect(() => {
    const scale = L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);
    return () => { scale.remove(); };
  }, [map]);
  return (
    <>
      <div className="absolute left-2 top-14 z-[500] flex flex-col gap-1">
        <button onClick={() => map.zoomIn()} className="w-8 h-8 rounded-lg bg-white shadow text-[#0B2735] flex items-center justify-center active:scale-90 transition"><Plus className="w-4 h-4" /></button>
      </div>
      <div className="absolute right-2 top-14 z-[500] flex flex-col gap-1">
        <button onClick={() => map.zoomOut()} className="w-8 h-8 rounded-lg bg-white shadow text-[#0B2735] flex items-center justify-center active:scale-90 transition"><Minus className="w-4 h-4" /></button>
      </div>
    </>
  );
}

function FitRoute({ routeCoords, bottomPadding }: { routeCoords: [number, number][]; bottomPadding: number }) {
  const map = useMap();
  useEffect(() => {
    if (routeCoords.length > 1) {
      map.fitBounds(routeCoords, {
        paddingTopLeft: [56, 64],
        paddingBottomRight: [56, bottomPadding],
        maxZoom: 8,
      });
    } else if (routeCoords.length === 1) {
      map.setView(routeCoords[0], 7);
    }
  }, [map, routeCoords, bottomPadding]);
  return null;
}

function createRouteGeometry(points: [number, number][]): [number, number][] {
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
      const distance = Math.hypot(dx, dy);
      if (distance < 0.02) return points;

      const amplitude = Math.min(0.45, distance * 0.11);
      const normalX = -dy / distance;
      const normalY = dx / distance;
      for (let step = 1; step <= 48; step += 1) {
        const t = step / 48;
        const offset = Math.sin(3 * Math.PI * t) * Math.sin(Math.PI * t) * amplitude;
        geometry.push([
          start[0] + dy * t + normalY * offset,
          start[1] + (dx * t + normalX * offset) / longitudeScale,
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

    for (let step = 1; step <= 8; step += 1) {
      const t = step / 8;
      const inverseT = 1 - t;
      const startWeight = inverseT ** 3;
      const controlOneWeight = 3 * inverseT ** 2 * t;
      const controlTwoWeight = 3 * inverseT * t ** 2;
      const endWeight = t ** 3;
      geometry.push([
        startWeight * start[0] + controlOneWeight * controlOne[0] + controlTwoWeight * controlTwo[0] + endWeight * end[0],
        startWeight * start[1] + controlOneWeight * controlOne[1] + controlTwoWeight * controlTwo[1] + endWeight * end[1],
      ]);
    }
  }

  return geometry;
}

function MovingCamper({ routeCoords }: { routeCoords: [number, number][] }) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  useEffect(() => {
    if (routeCoords.length < 2) return;
    const icon = L.divIcon({
      className: 'rex-camper-marker-icon',
      html: `<div class="rex-route-camper" style="width:48px;height:34px;display:grid;place-items:center;transform-origin:center;transition:transform 140ms ease-out;filter:drop-shadow(0 3px 4px rgba(0,0,0,.45));">
        <svg viewBox="0 0 56 34" width="48" height="34" fill="none" aria-hidden="true">
          <path d="M5 24.5V12a3.5 3.5 0 0 1 3.5-3.5H34c3.1 0 5 1.2 6.7 3.6l4.8 6.7h3.2a2.8 2.8 0 0 1 2.8 2.8v3.8H5Z" fill="#F8FAFC" stroke="#092B38" stroke-width="2"/>
          <path d="M11 11h19v7H11z" fill="#9AE6EB"/>
          <path d="M33 11h1c2.1 0 3.4.8 4.6 2.5l3.2 4.5H33V11Z" fill="#65C7D0"/>
          <path d="M8 22h41" stroke="#55D8CE" stroke-width="2"/>
          <circle cx="16" cy="26" r="4.3" fill="#092B38" stroke="#F8FAFC" stroke-width="1.5"/>
          <circle cx="16" cy="26" r="1.4" fill="#A8BBC0"/>
          <circle cx="41" cy="26" r="4.3" fill="#092B38" stroke="#F8FAFC" stroke-width="1.5"/>
          <circle cx="41" cy="26" r="1.4" fill="#A8BBC0"/>
        </svg>
      </div>`,
      iconSize: [48, 34],
      iconAnchor: [24, 17],
    });
    markerRef.current = L.marker(routeCoords[0], { icon }).addTo(map);
    const camperElement = markerRef.current.getElement()?.querySelector<HTMLElement>('.rex-route-camper');
    let progress = 0;
    const maxProgress = routeCoords.length - 1;
    const progressStep = maxProgress * 0.0016;
    const timer = setInterval(() => {
      if (!markerRef.current) return;
      progress += progressStep;
      if (progress >= maxProgress) progress = 0;
      const segment = Math.floor(progress);
      const t = progress - segment;
      const a = routeCoords[segment];
      const b = routeCoords[segment + 1];
      const lat = a[0] + (b[0] - a[0]) * t;
      const lng = a[1] + (b[1] - a[1]) * t;
      markerRef.current.setLatLng([lat, lng]);
      if (camperElement) {
        const averageLatitude = ((a[0] + b[0]) / 2) * Math.PI / 180;
        const east = (b[1] - a[1]) * Math.cos(averageLatitude);
        const north = -(b[0] - a[0]);
        camperElement.style.transform = `rotate(${Math.atan2(north, east) * 180 / Math.PI}deg)`;
      }
    }, 40);
    return () => {
      clearInterval(timer);
      markerRef.current?.remove();
      markerRef.current = null;
    };
  }, [routeCoords, map]);
  return null;
}

export default function LiveKaart({ routeCoords, stops, center, origin, zoom = 7, highlights = [], dagen = 0, bottomPadding = 128 }: LiveKaartProps) {
  const [mapType, setMapType] = useState<'map' | 'sat' | '3d'>('sat');
  const routeGeometry = useMemo(() => createRouteGeometry(routeCoords), [routeCoords]);
  const tileUrl = mapType === 'sat'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : mapType === '3d'
    ? 'https://tile.opentopomap.org/{z}/{x}/{y}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="absolute inset-0 overflow-hidden lo-mapreveal">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer key={mapType} url={tileUrl} attribution='&copy; OpenStreetMap' />
        <FitRoute routeCoords={routeGeometry} bottomPadding={bottomPadding} />
        {routeCoords.length >= 2 && (
          <>
            <Polyline positions={routeGeometry} pathOptions={{ color: '#55D8CE', opacity: 0.24, weight: 18, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={routeGeometry} pathOptions={{ color: '#062A36', opacity: 0.92, weight: 9, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={routeGeometry} pathOptions={{ color: '#74FFF0', weight: 4, lineCap: 'round', lineJoin: 'round' }} className="lo-polyline" />
          </>
        )}
        {origin && (
          <Marker
            position={origin.coords}
            icon={L.divIcon({
              className: '',
              html: '<div style="background:#0B2735;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #55D8CE;box-shadow:0 2px 8px rgba(0,0,0,.4);font-size:15px;">⌂</div>',
              iconSize: [30, 30],
              iconAnchor: [15, 15],
            })}
          >
            <Tooltip permanent direction="top" offset={[0, -13]} className="!rounded-full !border-white/20 !bg-[#092B38]/90 !px-2 !py-1 !text-[10px] !font-extrabold !text-white">
              {origin.naam}
            </Tooltip>
          </Marker>
        )}
        {stops.map((s) => (
          <Marker key={s.i} position={s.coords} icon={L.divIcon({ className: '', html: `<div style="background:${s.isDestination ? '#D6A637' : '#0B7A7B'};color:${s.isDestination ? '#0B2735' : '#fff'};width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;border:2px solid #22D3EE;animation:loPinPulse 1.8s ease-out infinite;">${s.isDestination ? '&#9873;' : s.i + 1}</div>`, iconSize: [24, 24] })}>
            <Popup><span className="text-xs font-bold text-[#0B2735]">{s.naam}</span></Popup>
            {s.isDestination && (
              <Tooltip permanent direction="top" offset={[0, -10]} className="!rounded-full !border-white/20 !bg-[#092B38]/90 !px-2 !py-1 !text-[10px] !font-extrabold !text-white">
                {s.naam}
              </Tooltip>
            )}
          </Marker>
        ))}
        {highlights.map((h) => (
          <Marker key={`h-${h.i}`} position={h.coords} icon={L.divIcon({ className: '', html: `<div style="background:#D6A23A;color:#0B2735;width:20px;height:20px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;border:2px solid #fff;animation:loPinPulse 1.8s ease-out infinite;">★</div>`, iconSize: [20, 20] })}>
            <Popup><span className="text-xs font-bold text-[#0B2735]">★ {h.naam}</span></Popup>
          </Marker>
        ))}
        {routeGeometry.length >= 2 && <MovingCamper routeCoords={routeGeometry} />}
        <MapUI />
      </MapContainer>

      {/* Kaartlaag-switch linksboven */}
      <div className="absolute left-2 top-2 z-[500] flex gap-1 bg-white/90 backdrop-blur-sm rounded-lg p-0.5 shadow">
        {([['map', 'Kaart'], ['sat', 'Satelliet'], ['3d', '3D']] as const).map(([id, lbl]) => (
          <button key={id} onClick={() => setMapType(id)} className={`px-2.5 py-1 rounded-md text-[9px] font-extrabold transition ${mapType === id ? 'bg-[#0B7A7B] text-white' : 'text-[#0B2735]'}`}>{lbl}</button>
        ))}
      </div>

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