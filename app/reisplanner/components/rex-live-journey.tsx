'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Moon, Users, Navigation, Sparkles, Route } from 'lucide-react';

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
    destination: string;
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

const heeftCoordinaten = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  Number.isFinite(value[0]) &&
  Number.isFinite(value[1]);

export default function ReXLiveJourney({ data, reisverslag = [] }: ReXLiveJourneyProps) {
  const journey = data && heeftCoordinaten(data.trip?.origin?.coordinates) ? data : null;

  // Leaflet verwacht [lat, lng]
  const center = useMemo<[number, number] | null>(
    () => journey ? [journey.trip.origin.coordinates[1], journey.trip.origin.coordinates[0]] : null,
    [journey]
  );
  const routeCoords: [number, number][] = useMemo(
    () => journey && center
      ? [center, ...journey.stops.filter((s) => heeftCoordinaten(s.coordinates)).map((s) => [s.coordinates[1], s.coordinates[0]] as [number, number])]
      : [],
    [journey, center]
  );
  const kaartStops = useMemo(
    () => journey
      ? journey.stops.filter((s) => heeftCoordinaten(s.coordinates)).map((s, i) => ({ i, coords: [s.coordinates[1], s.coordinates[0]] as [number, number], naam: s.name }))
      : [],
    [journey]
  );

  const stopsCount = kaartStops.length;
  const nextStop = journey?.stops.find((s) => s.name === journey.nextStop) || journey?.stops[0];
  const nextStopName = nextStop?.name || '';

  const heeftRoute = routeCoords.length >= 2;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lg bg-[#092B38]" style={{ height: '100%', minHeight: 520 }}>
      {/* Kaart (Leaflet - betrouwbaar, geen WebGL nodig) */}
      {journey && center ? (
        <div className="absolute inset-0">
          <LiveKaart routeCoords={routeCoords} stops={kaartStops} center={center} zoom={heeftRoute ? 6 : 5} dagen={journey.trip.totalNights} />
        </div>
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_45%,rgba(34,211,238,0.2),transparent_38%),linear-gradient(145deg,#164251,#092B38_58%,#061D27)]">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)', backgroundSize: '36px 36px' }} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="rounded-full border border-[#55D8CE]/30 bg-[#55D8CE]/10 p-4 text-[#55D8CE]"><Route className="h-7 w-7" /></div>
            <p className="text-sm font-extrabold text-white">Jouw route verschijnt hier</p>
            <p className="max-w-xs text-xs leading-relaxed text-white/60">Kies je vertrekpunt en bestemming. ReX vult de kaart aan met stops uit jullie reisplan.</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-[#092B38]/90 to-transparent pointer-events-none">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-white font-black text-lg leading-tight drop-shadow">
              {journey?.trip.destination ? `Jullie roadtrip door ${journey.trip.destination}` : 'Jullie roadtrip'}
            </h2>
            <p className="text-white/70 text-[11px] font-bold">
              {journey?.trip.origin.name ? `Vertrek vanuit ${journey.trip.origin.name}` : 'Persoonlijk samengesteld met ReX'}
            </p>
          </div>
          <span className={`flex items-center gap-1 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full pointer-events-auto ${journey && stopsCount > 0 ? 'bg-emerald-500/90' : 'bg-white/15'}`}>
            <span className={`w-1.5 h-1.5 rounded-full bg-white ${journey && stopsCount > 0 ? 'animate-pulse' : ''}`} />
            {journey && stopsCount > 0 ? 'LIVE' : 'IN OPBOUW'}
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
            { icon: Moon, val: journey?.trip.totalNights ?? '—', label: 'nachten' },
            { icon: Navigation, val: stopsCount, label: 'stops' },
            { icon: Users, val: journey?.trip.travelers ?? '—', label: 'reizigers' },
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
            <span className="text-white/50 text-[8px] font-bold uppercase">volgende stop</span>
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