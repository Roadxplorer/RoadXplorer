'use client';

import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus } from 'lucide-react';

interface LiveKaartProps {
  routeCoords: [number, number][];
  stops: { i: number; coords: [number, number]; naam: string }[];
  center: [number, number];
}

function MapControls() {
  const map = useMap();
  return (
    <div className="absolute right-2 top-2 z-[500] flex flex-col gap-1">
      <button onClick={() => map.zoomIn()} className="w-7 h-7 rounded-lg bg-white shadow text-[#0B2735] flex items-center justify-center"><Plus className="w-4 h-4" /></button>
      <button onClick={() => map.zoomOut()} className="w-7 h-7 rounded-lg bg-white shadow text-[#0B2735] flex items-center justify-center"><Minus className="w-4 h-4" /></button>
    </div>
  );
}

export default function LiveKaart({ routeCoords, stops, center }: LiveKaartProps) {
  const [mapType, setMapType] = useState<'map' | 'sat' | '3d'>('map');
  const tileUrl = mapType === 'sat'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : mapType === '3d'
    ? 'https://tile.opentopomap.org/{z}/{x}/{y}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="rounded-2xl overflow-hidden border border-white/10 relative" style={{ height: 260 }}>
      <MapContainer center={center} zoom={7} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer url={tileUrl} attribution='&copy; OpenStreetMap' />
        <Polyline positions={routeCoords} pathOptions={{ color: '#22D3EE', weight: 4 }} />
        {stops.map((s) => (
          <Marker key={s.i} position={s.coords} icon={L.divIcon({ className: '', html: `<div style="background:#0B7A7B;color:#fff;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;border:2px solid #22D3EE;">${s.i + 1}</div>`, iconSize: [22, 22] })}>
            <Popup><span className="text-xs font-bold text-[#0B2735]">{s.naam}</span></Popup>
          </Marker>
        ))}
        <MapControls />
      </MapContainer>
      <div className="absolute left-2 top-2 z-[500] flex gap-1 bg-white/90 backdrop-blur-sm rounded-lg p-0.5 shadow">
        {([['map', 'Kaart'], ['sat', 'Satelliet'], ['3d', '3D']] as const).map(([id, lbl]) => (
          <button key={id} onClick={() => setMapType(id)} className={`px-2 py-1 rounded-md text-[9px] font-extrabold transition ${mapType === id ? 'bg-[#0B7A7B] text-white' : 'text-[#0B2735]'}`}>{lbl}</button>
        ))}
      </div>
    </div>
  );
}