'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapPin, Moon, Users, Navigation, Sparkles } from 'lucide-react';

export interface JourneyStop {
  id: string;
  name: string;
  coordinates: [number, number]; // [lng, lat]
  type: 'destination' | 'camping' | 'stop';
  nights?: number;
  image?: string;
}

export interface JourneyData {
  trip: {
    origin: { name: string; coordinates: [number, number] };
    travelers: number;
    totalNights: number;
  };
  stops: JourneyStop[];
  nextStop?: string;
}

interface ReXLiveJourneyProps {
  data?: JourneyData | null;
}

const COLORS = {
  navy: '#092B38',
  teal: '#0B4550',
  lightTeal: '#55D8CE',
  white: '#FFFFFF',
  gold: '#D6A637',
};

// Demo-data (Baarlo -> Annecy) volgens spec
const DEMO_DATA: JourneyData = {
  trip: { origin: { name: 'Baarlo', coordinates: [5.94, 51.33] }, travelers: 2, totalNights: 17 },
  stops: [
    { id: 'stop-1', name: 'Annecy', coordinates: [6.1294, 45.8992], type: 'destination', nights: 3, image: 'https://picsum.photos/seed/annecy/800/400' },
  ],
  nextStop: 'Annecy',
};

const LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const SATELLITE_STYLE = {
  version: 8 as const,
  sources: {
    satellite: {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: '&copy; Esri',
    },
  },
  layers: [{ id: 'satellite', type: 'raster' as const, source: 'satellite' }],
};

type LayerMode = 'map' | 'sat' | '3d';

export default function ReXLiveJourney({ data }: ReXLiveJourneyProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const camperRef = useRef<maplibregl.Marker | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const animRef = useRef<number | null>(null);
  const [mode, setMode] = useState<LayerMode>('map');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [countNights, setCountNights] = useState(0);

  // Alleen demo-data gebruiken wanneer er nog GEEN enkele echte data is
  const hasRealData = Boolean(data && (data.trip?.origin?.name || data.stops?.length));
  const journey = hasRealData ? (data as JourneyData) : DEMO_DATA;

  // Init map (eenmalig) - defensief tegen WebGL/style fouten
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: LIBERTY_STYLE,
        center: journey.trip.origin.coordinates,
        zoom: 5,
        pitch: 0,
        bearing: 0,
        attributionControl: { compact: true },
      });
      mapRef.current = map;
      map.on('load', () => {
        try {
          map?.addControl(new maplibregl.ScaleControl({ maxWidth: 80, unit: 'metric' }), 'bottom-right');
        } catch {}
        setReady(true);
      });
      map.on('error', () => { /* voorkom page-crash */ });
    } catch (e) {
      setFailed(true);
    }
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      try { map?.remove(); } catch {}
      mapRef.current = null;
    };
  }, []);

  // Update stijl bij layer-mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    try {
      if (mode === 'sat') {
        map.setStyle(SATELLITE_STYLE as any);
      } else {
        map.setStyle(LIBERTY_STYLE);
      }
      const onStyle = () => {
        try {
          if (mode === '3d') { map.setPitch(55); map.setBearing(-15); }
          else { map.setPitch(0); map.setBearing(0); }
          drawRoute();
        } catch {}
      };
      map.once('style.load', onStyle);
    } catch {}
  }, [mode, ready]);

  const drawRoute = useCallback(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    try {
      const coords = [journey.trip.origin.coordinates, ...journey.stops.map((s) => s.coordinates)];

      ['route-glow', 'route-line'].forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); });

      map.addSource('route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } },
      });
      map.addLayer({ id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COLORS.lightTeal, 'line-width': 10, 'line-opacity': 0.25, 'line-blur': 8 } });
      map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COLORS.lightTeal, 'line-width': 3.5, 'line-opacity': 0.95 } });

      animateRoute(coords);
      const last = coords[coords.length - 1];
      map.flyTo({ center: last, zoom: 6, pitch: mode === '3d' ? 55 : 0, bearing: mode === '3d' ? -15 : 0, duration: 1600 });
    } catch {}
  }, [ready, journey, mode]);

  const animateRoute = useCallback((coords: [number, number][]) => {
    const map = mapRef.current;
    if (!map) return;
    if (animRef.current) cancelAnimationFrame(animRef.current);
    if (camperRef.current) { camperRef.current.remove(); camperRef.current = null; }
    if (coords.length < 2) return;

    // Bouw segments met cumulatieve afstand
    const segs: { a: [number, number]; b: [number, number]; len: number; cum: number }[] = [];
    let total = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i], b = coords[i + 1];
      const len = haversine(a, b);
      segs.push({ a, b, len, cum: total });
      total += len;
    }

    const camperEl = document.createElement('div');
    camperEl.className = 'rex-camper-marker';
    camperEl.innerHTML = '🚐';
    const camper = new maplibregl.Marker({ element: camperEl, rotationAlignment: 'map' }).setLngLat(coords[0]).addTo(map);
    camperRef.current = camper;

    let start: number | null = null;
    const duration = Math.min(6000, Math.max(3500, total / 8)); // subtiel, niet te snel
    const step = (ts: number) => {
      if (start === null) start = ts;
      let progress = (ts - start) / duration;
      if (progress > 1) progress = 1;
      const target = progress * total;
      // vind segment
      let s = segs[segs.length - 1];
      for (const seg of segs) { if (target <= seg.cum + seg.len) { s = seg; break; } }
      const localT = s.len === 0 ? 0 : (target - s.cum) / s.len;
      const lng = s.a[0] + (s.b[0] - s.a[0]) * localT;
      const lat = s.a[1] + (s.b[1] - s.a[1]) * localT;
      const bearing = (Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]) * 180) / Math.PI;
      camper.setLngLat([lng, lat]);
      camper.setRotation(bearing);
      if (progress < 1) animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);
  }, []);

  // Markers + route bijwerken wanneer journey verandert
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    try {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      journey.stops.forEach((s, i) => {
        const el = document.createElement('div');
        el.className = 'rex-stop-marker';
        el.innerHTML = s.type === 'camping' ? '⛺' : `<span>${i + 1}</span>`;
        const m = new maplibregl.Marker({ element: el }).setLngLat(s.coordinates).addTo(map);
        const popup = new maplibregl.Popup({ offset: 18 }).setText(`${s.name}${s.nights ? ` · ${s.nights} nachten` : ''}`);
        m.setPopup(popup);
        markersRef.current.push(m);
      });

      drawRoute();
    } catch {}
  }, [ready, journey, drawRoute]);

  // Count-up nachten
  useEffect(() => {
    const target = journey.trip.totalNights || 0;
    setCountNights(0);
    let cur = 0;
    const t = setInterval(() => {
      cur += 1;
      setCountNights(cur);
      if (cur >= target) clearInterval(t);
    }, 40);
    return () => clearInterval(t);
  }, [journey.trip.totalNights]);

  const stopsCount = journey.stops.length;
  const nextStopName = journey.nextStop || journey.stops[journey.stops.length - 1]?.name || journey.trip.origin.name;
  const nextStop = journey.stops.find((s) => s.name === nextStopName) || journey.stops[journey.stops.length - 1];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lg bg-[#092B38]" style={{ height: '100%', minHeight: 520 }}>
      {/* Kaart */}
      <div ref={containerRef} className="absolute inset-0" />

      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0B4550] to-[#092B38]">
          <div className="text-center px-6">
            <MapPin className="w-8 h-8 text-[#55D8CE] mx-auto mb-2" />
            <p className="text-white font-extrabold text-sm">Jullie roadtrip{nextStopName ? ` naar ${nextStopName}` : ''}</p>
            <p className="text-white/60 text-[11px] font-bold mt-1">{journey.trip.travelers} reizigers · {journey.trip.totalNights} nachten</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-[#092B38]/90 to-transparent pointer-events-none">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-white font-black text-lg leading-tight drop-shadow">Jullie roadtrip{nextStopName ? ` door ${nextStopName}` : ' door Europa'}</h2>
            <p className="text-white/70 text-[11px] font-bold">Route in opbouw…</p>
          </div>
          <span className="flex items-center gap-1 bg-emerald-500/90 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full pointer-events-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
          </span>
        </div>
      </div>

      {/* Layer-switch linksboven (onder header) */}
      <div className="absolute left-3 top-20 z-10 flex gap-1 bg-white/90 backdrop-blur-sm rounded-lg p-0.5 shadow pointer-events-auto">
        {([['map', 'Kaart'], ['sat', 'Satelliet'], ['3d', '3D']] as const).map(([id, lbl]) => (
          <button key={id} onClick={() => setMode(id)} className={`px-2.5 py-1 rounded-md text-[9px] font-extrabold transition ${mode === id ? 'bg-[#0B4550] text-white' : 'text-[#092B38]'}`}>{lbl}</button>
        ))}
      </div>

      {/* Zoom-knoppen rechts */}
      <div className="absolute right-3 top-20 z-10 flex flex-col gap-1 pointer-events-auto">
        <button onClick={() => mapRef.current?.zoomIn()} className="w-8 h-8 rounded-lg bg-white shadow text-[#092B38] flex items-center justify-center active:scale-90 transition text-lg font-black">+</button>
        <button onClick={() => mapRef.current?.zoomOut()} className="w-8 h-8 rounded-lg bg-white shadow text-[#092B38] flex items-center justify-center active:scale-90 transition text-lg font-black">−</button>
      </div>

      {/* Info-paneel onderaan */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-3 bg-gradient-to-t from-[#092B38] via-[#092B38]/85 to-transparent">
        <div className="grid grid-cols-4 gap-2 mb-2">
          {[
            { icon: Moon, val: countNights, label: 'nachten' },
            { icon: Navigation, val: stopsCount, label: 'stops' },
            { icon: Users, val: journey.trip.travelers, label: 'reizigers' },
          ].map((s) => (
            <div key={s.label} className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl py-2 flex flex-col items-center gap-0.5">
              <s.icon className="w-3.5 h-3.5 text-[#55D8CE]" />
              <span className="text-white font-extrabold text-sm leading-none">{s.val}</span>
              <span className="text-white/50 text-[8px] font-bold uppercase">{s.label}</span>
            </div>
          ))}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl py-2 flex flex-col items-center justify-center gap-0.5 px-1">
            <MapPin className="w-3.5 h-3.5 text-[#D6A637]" />
            <span className="text-white font-extrabold text-[10px] leading-tight text-center truncate w-full">{nextStopName}</span>
            <span className="text-white/50 text-[8px] font-bold uppercase">volgende</span>
          </div>
        </div>
        {/* Sfeerfoto volgende bestemming */}
        {nextStop?.image && (
          <div className="relative h-20 rounded-xl overflow-hidden border border-white/15">
            <img src={nextStop.image} alt={nextStop.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#092B38]/90 to-transparent" />
            <span className="absolute bottom-1.5 left-2 text-white font-extrabold text-xs drop-shadow">{nextStop.name}</span>
          </div>
        )}
        {/* Branding */}
        <div className="flex items-center justify-between mt-2">
          <span className="text-white/60 text-[9px] font-bold flex items-center gap-1"><Sparkles className="w-3 h-3 text-[#D6A637]" />Aangedreven door ReX AI</span>
          <span className="text-white/40 text-[9px] font-bold italic">Your journey, alive.</span>
        </div>
      </div>

      <style jsx global>{`
        .rex-camper-marker { font-size: 22px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4)); transition: transform 0.05s linear; }
        .rex-stop-marker { width: 24px; height: 24px; border-radius: 50%; background: #0B4550; color: #fff; border: 2px solid #55D8CE; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 11px; animation: rexMarkerIn 0.5s cubic-bezier(0.34,1.56,0.64,1), rexPulse 1.8s ease-out infinite 0.5s; }
        @keyframes rexMarkerIn { 0% { opacity: 0; transform: scale(0); } 100% { opacity: 1; transform: scale(1); } }
        @keyframes rexPulse { 0% { box-shadow: 0 0 0 0 rgba(85,216,206,0.6); } 70% { box-shadow: 0 0 0 10px rgba(85,216,206,0); } 100% { box-shadow: 0 0 0 0 rgba(85,216,206,0); } }
        .maplibregl-ctrl-scale { background: rgba(255,255,255,0.85) !important; border-color: #0B4550 !important; color: #092B38 !important; font-weight: 700 !important; }
      `}</style>
    </div>
  );
}

function haversine(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}