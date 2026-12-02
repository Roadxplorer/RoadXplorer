'use client';

import React, { useState, useEffect, useRef } from 'react';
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

function FitRoute({ routeCoords }: { routeCoords: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (routeCoords.length > 1) {
      map.fitBounds(routeCoords, { padding: [64, 64], maxZoom: 8 });
    } else if (routeCoords.length === 1) {
      map.setView(routeCoords[0], 7);
    }
  }, [map, routeCoords]);
  return null;
}

// Camper die langs de route beweegt
function MovingCamper({ routeCoords }: { routeCoords: [number, number][] }) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  useEffect(() => {
    if (routeCoords.length < 2) return;
    const icon = L.divIcon({
      className: '',
      html: `<div style="background:#fff;border:2px solid #0B7A7B;border-radius:8px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);font-size:14px;">🚐</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });
    markerRef.current = L.marker(routeCoords[0], { icon }).addTo(map);
    let seg = 0;
    let t = 0;
    const speed = 0.004;
    const timer = setInterval(() => {
      if (!markerRef.current) return;
      if (seg >= routeCoords.length - 1) { seg = 0; t = 0; }
      const a = routeCoords[seg];
      const b = routeCoords[seg + 1];
      t += speed;
      if (t >= 1) { t = 0; seg += 1; return; }
      const lat = a[0] + (b[0] - a[0]) * t;
      const lng = a[1] + (b[1] - a[1]) * t;
      markerRef.current.setLatLng([lat, lng]);
    }, 40);
    return () => { clearInterval(timer); markerRef.current?.remove(); };
  }, [routeCoords, map]);
  return null;
}

export default function LiveKaart({ routeCoords, stops, center, origin, zoom = 7, highlights = [], dagen = 0 }: LiveKaartProps) {
  const [mapType, setMapType] = useState<'map' | 'sat' | '3d'>('sat');
  const tileUrl = mapType === 'sat'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : mapType === '3d'
    ? 'https://tile.opentopomap.org/{z}/{x}/{y}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="absolute inset-0 overflow-hidden relative lo-mapreveal">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer key={mapType} url={tileUrl} attribution='&copy; OpenStreetMap' />
        <FitRoute routeCoords={routeCoords} />
        {routeCoords.length >= 2 && (
          <>
            <Polyline positions={routeCoords} pathOptions={{ color: '#062A36', opacity: 0.9, weight: 10, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={routeCoords} pathOptions={{ color: '#55D8CE', weight: 5, lineCap: 'round', lineJoin: 'round' }} className="lo-polyline" />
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
        {routeCoords.length >= 2 && <MovingCamper routeCoords={routeCoords} />}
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