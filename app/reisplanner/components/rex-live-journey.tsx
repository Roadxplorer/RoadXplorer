'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Gauge, Moon, Users, Wallet, Sparkles, Route } from 'lucide-react';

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
    origin: { name: string; coordinates?: [number, number] };
    destination: string;
    travelers: number | null;
    totalNights: number | null;
    travelPace: string | null;
    budgetLevel: string | null;
  };
  stops: JourneyStop[];
  nextStop?: string;
}

interface ReXLiveJourneyProps {
  data?: JourneyData | null;
}

const DEFAULT_MAP_CENTER: [number, number] = [50.5, 6.5];
const BUDGET_RANGES: Record<string, string> = {
  Budget: '€45-€75 p.d.',
  Comfort: '€90-€150 p.d.',
  Luxe: '€180+ p.d.',
};

const heeftCoordinaten = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  Number.isFinite(value[0]) &&
  Number.isFinite(value[1]);

export default function ReXLiveJourney({ data }: ReXLiveJourneyProps) {
  const journey = data || null;

  // Leaflet verwacht [lat, lng]
  const center = useMemo<[number, number] | null>(
    () => {
      if (journey && heeftCoordinaten(journey.trip.origin.coordinates)) {
        return [journey.trip.origin.coordinates[1], journey.trip.origin.coordinates[0]];
      }
      const firstStop = journey?.stops.find((s) => heeftCoordinaten(s.coordinates));
      return firstStop
        ? [firstStop.coordinates[1], firstStop.coordinates[0]]
        : DEFAULT_MAP_CENTER;
    },
    [journey]
  );
  const routeCoords: [number, number][] = useMemo(
    () => [
      ...(journey && heeftCoordinaten(journey.trip.origin.coordinates) && center ? [center] : []),
      ...(journey?.stops.filter((s) => heeftCoordinaten(s.coordinates)).map((s) => [s.coordinates[1], s.coordinates[0]] as [number, number]) || []),
    ],
    [journey, center]
  );
  const kaartStops = useMemo(
    () => {
      const stops = journey?.stops.filter((s) => heeftCoordinaten(s.coordinates)) || [];
      return stops.map((s, i) => ({
        i,
        coords: [s.coordinates[1], s.coordinates[0]] as [number, number],
        naam: s.name,
        isDestination: i === stops.length - 1,
      }));
    },
    [journey]
  );
  const originMarker = journey && heeftCoordinaten(journey.trip.origin.coordinates)
    ? {
        coords: [journey.trip.origin.coordinates[1], journey.trip.origin.coordinates[0]] as [number, number],
        naam: journey.trip.origin.name || 'Vertrek',
      }
    : undefined;

  const nextStop = journey?.stops.find((s) => s.name === journey.nextStop) || journey?.stops[0];

  const heeftRoute = routeCoords.length >= 2;
  const heeftStartpunt = Boolean(journey?.trip.origin.name);
  const heeftBestemming = Boolean(journey?.trip.destination);
  const totalNights = journey?.trip.totalNights ?? null;
  const travelers = journey?.trip.travelers ?? null;
  const travelPace = journey?.trip.travelPace || null;
  const paceLabel = travelPace?.split('(')[0].trim() || null;
  const budgetLevel = journey?.trip.budgetLevel || null;
  const budgetRange = budgetLevel
    ? BUDGET_RANGES[budgetLevel] || 'dagbudget gekozen'
    : 'Kies je budget';
  const mapBottomPadding = nextStop?.image ? 240 : 128;
  const stats = [
    {
      id: 'nights',
      icon: Moon,
      value: totalNights ?? '—',
      label: totalNights === 1 ? 'nacht' : 'nachten',
      detail: totalNights === null ? 'Kies je reisdata' : 'totale reisduur',
    },
    {
      id: 'pace',
      icon: Gauge,
      value: paceLabel || '—',
      label: 'reistempo',
      detail: travelPace ? 'jullie gekozen ritme' : 'Kies je reistempo',
    },
    {
      id: 'travelers',
      icon: Users,
      value: travelers ?? '—',
      label: travelers === 1 ? 'reiziger' : 'reizigers',
      detail: travelers === null ? 'Kies je gezelschap' : 'samen op avontuur',
    },
    {
      id: 'budget',
      icon: Wallet,
      value: budgetLevel || '—',
      label: 'budget',
      detail: budgetRange,
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lg bg-[#092B38]" style={{ height: '100%', minHeight: 520 }}>
      <div className="absolute inset-0">
        <LiveKaart
          routeCoords={routeCoords}
          stops={kaartStops}
          center={center || DEFAULT_MAP_CENTER}
          origin={originMarker}
          zoom={heeftRoute ? 6 : journey?.trip.destination ? 5 : 4}
          dagen={journey?.trip.totalNights || 0}
          bottomPadding={mapBottomPadding}
        />
      </div>

      {!heeftRoute && (
        <div className="absolute inset-0 z-[450] flex items-center justify-center px-6 pointer-events-none">
          <div className="max-w-xs rounded-2xl border border-white/15 bg-[#092B38]/75 p-4 text-center shadow-lg backdrop-blur-md">
            <div className="mx-auto mb-2 w-fit rounded-full border border-[#55D8CE]/30 bg-[#55D8CE]/10 p-3 text-[#55D8CE]"><Route className="h-6 w-6" /></div>
            <p className="text-sm font-extrabold text-white">
              {journey?.trip.destination ? `Route naar ${journey.trip.destination}` : 'Jullie route verschijnt hier'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/70">
              {heeftStartpunt && heeftBestemming
                ? 'Locaties ophalen om de routepreview te tonen.'
                : heeftStartpunt
                  ? 'Kies een bestemming om de routepreview te zien.'
                  : heeftBestemming
                    ? 'Vul een vertrekpunt in om de routepreview te zien.'
                    : 'Je gekozen vertrekpunt en bestemming verschijnen hier. ReX vult daarna de route aan met stops uit jullie reisplan.'}
            </p>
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
              {journey?.trip.origin.name
                ? (heeftRoute ? `Route vanuit ${journey.trip.origin.name}` : `Vertrek vanuit ${journey.trip.origin.name}`)
                : 'Persoonlijk samengesteld met ReX'}
            </p>
          </div>
          <span className={`flex items-center gap-1 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full pointer-events-auto ${heeftRoute ? 'bg-emerald-500/90' : 'bg-white/15'}`}>
            <span className={`w-1.5 h-1.5 rounded-full bg-white ${heeftRoute ? 'animate-pulse' : ''}`} />
            {heeftRoute ? 'ROUTE PREVIEW' : 'IN OPBOUW'}
          </span>
        </div>
      </div>

      {/* Info-paneel onderaan */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-3 bg-gradient-to-t from-[#092B38] via-[#092B38]/85 to-transparent pointer-events-none">
        <div className="grid grid-cols-4 gap-2 mb-2">
          {stats.map((stat) => (
            <div key={stat.id} className="relative min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-white/15 to-white/5 px-2 py-2.5 text-center shadow-lg backdrop-blur-xl">
              <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              <div className="flex items-center justify-center gap-1 text-[#55D8CE]">
                <stat.icon className={`h-3.5 w-3.5 shrink-0 ${stat.id === 'budget' ? 'text-[#D6A637]' : ''}`} />
                <span className="truncate text-[8px] font-extrabold uppercase tracking-[0.12em] text-white/65">{stat.label}</span>
              </div>
              <div aria-live="polite" aria-atomic="true" className="mt-1 min-w-0 text-white">
                <span key={`${stat.id}-${stat.value}`} className={`rex-metric-value block truncate font-black leading-tight ${stat.id === 'pace' || stat.id === 'budget' ? 'text-sm sm:text-base' : 'text-xl'}`}>
                  {stat.value}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[8px] font-semibold text-white/45">{stat.detail}</p>
            </div>
          ))}
        </div>
        {nextStop?.image && (
          <div className="group relative h-28 overflow-hidden rounded-2xl border border-white/20 shadow-lg md:h-32">
            <img
              src={nextStop.image}
              alt={`Uitzicht bij ${nextStop.name}`}
              className="h-full w-full object-cover object-center brightness-[1.06] contrast-[1.04] saturate-[1.12] transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#092B38]/65 via-[#092B38]/5 to-transparent" />
            <div className="absolute bottom-2.5 left-3 right-3">
              <span className="mb-0.5 block text-[8px] font-extrabold uppercase tracking-[0.18em] text-white/75">Volgende highlight</span>
              <span className="block truncate text-base font-black leading-tight text-white drop-shadow-lg md:text-lg">{nextStop.name}</span>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between mt-2">
          <span className="text-white/60 text-[9px] font-bold flex items-center gap-1"><Sparkles className="w-3 h-3 text-[#D6A637]" />Aangedreven door ReX AI</span>
          <span className="text-[#D6A637] text-base font-semibold leading-none" style={{ fontFamily: 'var(--font-caveat), cursive' }}>Your journey, alive.</span>
        </div>
      </div>
      <style jsx>{`
        .rex-metric-value {
          animation: rexMetricIn 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        @keyframes rexMetricIn {
          from { opacity: 0.35; transform: translateY(5px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
}