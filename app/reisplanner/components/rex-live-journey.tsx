'use client';

import React, { useMemo, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Moon, Users, Navigation, Sparkles } from 'lucide-react';

const LiveKaart = dynamic(() => import('./live-kaart'), { ssr: false });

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
  reisverslag?: string[];
}

// Demo-data (Baarlo -> Annecy) alleen zonder echte data
const DEMO_DATA: JourneyData = {
  trip: { origin: { name: 'Baarlo', coordinates: [5.94, 51.33] }, travelers: 2, totalNights: 17 },
  stops: [
    { id: 'stop-1', name: 'Annecy', coordinates: [6.1294, 45.8992], type: 'destination', nights: 3, image: 'https://picsum.photos/seed/annecy/800/400' },
  ],
  nextStop: 'Annecy',
};

export default function ReXLiveJourney({ data, reisverslag = [] }: ReXLiveJourneyProps) {
  const hasRealData = Boolean(data && (data.trip?.origin?.name || data.stops?.length));
  const journey = hasRealData ? (data as JourneyData) : DEMO_DATA;

  const [countNights, setCountNights] = useState(0);

  // Leaflet verwacht [lat, lng]
  const center: [number, number] = [journey.trip.origin.coordinates[1], journey.trip.origin.coordinates[0]];
  const routeCoords: [number, number][] = useMemo(
    () => [center, ...journey.stops.map((s) => [s.coordinates[1], s.coordinates[0]] as [number, number])],
    [journey]
  );
  const kaartStops = useMemo(
    () => journey.stops.map((s, i) => ({ i, coords: [s.coordinates[1], s.coordinates[0]] as [number, number], naam: s.name })),
    [journey]
  );

  const stopsCount = journey.stops.length;
  const nextStopName = journey.nextStop || journey.stops[journey.stops.length - 1]?.name || '';
  const nextStop = journey.stops.find((s) => s.name === nextStopName) || journey.stops[journey.stops.length - 1];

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

  const heeftRoute = routeCoords.length >= 2;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lg bg-[#092B38]" style={{ height: '100%', minHeight: 520 }}>
      {/* Kaart (Leaflet - betrouwbaar, geen WebGL nodig) */}
      <div className="absolute inset-0">
        <LiveKaart routeCoords={routeCoords} stops={kaartStops} center={center} zoom={heeftRoute ? 6 : 5} dagen={journey.trip.totalNights} />
      </div>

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

      {/* Reisverslag - live updates per beantwoorde vraag */}
      {reisverslag.length > 0 && (
        <div className="absolute left-3 top-20 z-10 max-w-[60%] pointer-events-none">
          <div className="bg-[#092B38]/80 backdrop-blur-md border border-white/10 rounded-xl p-2 space-y-1">
            <p className="text-[8px] font-extrabold uppercase tracking-wider text-[#55D8CE] flex items-center gap-1"><Sparkles className="w-2.5 h-2.5" />Reisverslag</p>
            {reisverslag.slice(-3).map((r, i) => (
              <p key={i} className="text-[9px] font-bold text-white/80 leading-tight truncate rex-logitem">{r}</p>
            ))}
          </div>
        </div>
      )}

      {/* Info-paneel onderaan */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-3 bg-gradient-to-t from-[#092B38] via-[#092B38]/85 to-transparent pointer-events-none">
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
            <span className="text-white font-extrabold text-[10px] leading-tight text-center truncate w-full">{nextStopName || '—'}</span>
            <span className="text-white/50 text-[8px] font-bold uppercase">volgende</span>
          </div>
        </div>
        {nextStop?.image && (
          <div className="relative h-20 rounded-xl overflow-hidden border border-white/15">
            <img src={nextStop.image} alt={nextStop.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#092B38]/90 to-transparent" />
            <span className="absolute bottom-1.5 left-2 text-white font-extrabold text-xs drop-shadow">{nextStop.name}</span>
          </div>
        )}
        <div className="flex items-center justify-between mt-2">
          <span className="text-white/60 text-[9px] font-bold flex items-center gap-1"><Sparkles className="w-3 h-3 text-[#D6A637]" />Aangedreven door ReX AI</span>
          <span className="text-white/40 text-[9px] font-bold italic">Your journey, alive.</span>
        </div>
      </div>
    </div>
  );
}