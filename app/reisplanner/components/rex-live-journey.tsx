'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, CalendarDays, Car, Edit3, Gauge, MapPin, Moon, Route, Sparkles, Tent, Users, Wallet } from 'lucide-react';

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
    startDate: string | null;
    endDate: string | null;
    vehicleLabel: string | null;
    comfortLevel: string | null;
    vehiclePreferences: string | null;
    campingIncluded: boolean | null;
    mustHaves: string[];
    specificWishes: string | null;
    routeStyle: string | null;
  };
  stops: JourneyStop[];
  nextStop?: string;
}

export type JourneyEditSection =
  | 'destination'
  | 'dates'
  | 'travelers'
  | 'pace'
  | 'vehicle'
  | 'preferences'
  | 'routeStyle';

interface ReXLiveJourneyProps {
  data?: JourneyData | null;
  onEdit: (section: JourneyEditSection) => void;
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

const formatTripDate = (date: string | null): string | null => {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
};

export default function ReXLiveJourney({ data, onEdit }: ReXLiveJourneyProps) {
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
  const startDate = formatTripDate(journey?.trip.startDate || null);
  const endDate = formatTripDate(journey?.trip.endDate || null);
  const dateRange = startDate && endDate
    ? `${startDate} – ${endDate}`
    : startDate
      ? `Vertrek ${startDate}`
      : endDate
        ? `Tot ${endDate}`
        : null;
  const routeLineStops = [
    journey?.trip.origin.name || 'Vertrekpunt',
    ...(journey?.stops.filter((stop) => stop.type !== 'destination').slice(0, 2).map((stop) => stop.name) || []),
    journey?.trip.destination || 'Bestemming',
  ].filter((name, index, stops) => index === 0 || name !== stops[index - 1]);
  const ingevuldeOnderdelen = [
    heeftStartpunt,
    heeftBestemming,
    totalNights !== null,
    travelers !== null,
    Boolean(travelPace),
    Boolean(budgetLevel),
    Boolean(journey?.trip.vehicleLabel),
  ].filter(Boolean).length;
  const voorkeurTags = [
    journey?.trip.vehicleLabel
      ? { key: 'vehicle', label: journey.trip.vehicleLabel, section: 'vehicle' as const, icon: Car }
      : null,
    journey?.trip.comfortLevel
      ? { key: 'comfort', label: journey.trip.comfortLevel, section: 'vehicle' as const, icon: Sparkles }
      : null,
    journey?.trip.campingIncluded !== null && journey?.trip.campingIncluded !== undefined
      ? {
          key: 'camping',
          label: journey.trip.campingIncluded ? 'Camping in de planning' : 'Zonder campingovernachtingen',
          section: 'preferences' as const,
          icon: Tent,
        }
      : null,
    ...(journey?.trip.mustHaves.slice(0, 2).map((wish, index) => ({
      key: `wish-${index}`,
      label: wish,
      section: 'preferences' as const,
      icon: Sparkles,
    })) || []),
    journey?.trip.vehiclePreferences
      ? { key: 'vehicle-preferences', label: journey.trip.vehiclePreferences, section: 'vehicle' as const, icon: Car }
      : null,
    journey?.trip.specificWishes
      ? { key: 'specific-wishes', label: journey.trip.specificWishes, section: 'preferences' as const, icon: Sparkles }
      : null,
    journey?.trip.routeStyle
      ? { key: 'route-style', label: journey.trip.routeStyle, section: 'routeStyle' as const, icon: Route }
      : null,
  ].filter((tag): tag is NonNullable<typeof tag> => tag !== null);
  const zichtbareVoorkeurTags = voorkeurTags.slice(0, 4);
  const verborgenVoorkeuren = voorkeurTags.length - zichtbareVoorkeurTags.length;
  const mapBottomPadding = nextStop?.image ? 300 : 220;
  const stats = [
    {
      id: 'nights',
      icon: Moon,
      value: totalNights ?? '—',
      label: totalNights === 1 ? 'nacht' : 'nachten',
      detail: totalNights === null ? 'Reisdata kiezen' : 'totale reisduur',
      editSection: 'dates' as const,
    },
    {
      id: 'pace',
      icon: Gauge,
      value: paceLabel || '—',
      label: 'reistempo',
      detail: travelPace ? 'jullie gekozen ritme' : 'Tempo kiezen',
      editSection: 'pace' as const,
    },
    {
      id: 'travelers',
      icon: Users,
      value: travelers ?? '—',
      label: travelers === 1 ? 'reiziger' : 'reizigers',
      detail: travelers === null ? 'Gezelschap kiezen' : 'samen op avontuur',
      editSection: 'travelers' as const,
    },
    {
      id: 'budget',
      icon: Wallet,
      value: budgetLevel || '—',
      label: 'budget',
      detail: budgetRange,
      editSection: 'pace' as const,
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#092B38] shadow-2xl sm:rounded-[2rem]" style={{ height: '100%', minHeight: 520 }}>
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
        <div className="pointer-events-none absolute inset-x-0 top-[42%] z-[450] flex -translate-y-1/2 justify-center px-4 sm:px-6">
          <div className="max-w-sm rounded-2xl border border-white/20 bg-[#092B38]/85 p-5 text-center shadow-xl backdrop-blur-xl sm:p-6">
            <div className="mx-auto mb-2 w-fit rounded-full border border-[#D6A637]/35 bg-[#D6A637]/10 p-3 text-[#E9C16F]"><Route className="h-5 w-5" /></div>
            <p className="text-base font-extrabold text-white">
              {journey?.trip.destination ? `Route naar ${journey.trip.destination}` : 'Jullie reis krijgt vorm'}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              {heeftStartpunt && heeftBestemming
                ? 'We halen de route op voor jullie gekozen vertrekpunt en bestemming.'
                : heeftStartpunt
                  ? 'Voeg een bestemming toe om de routepreview te openen.'
                  : heeftBestemming
                    ? 'Kies een vertrekpunt om de routepreview te openen.'
                    : 'Kies jullie vertrekpunt en bestemming. De route verschijnt hier live.'}
            </p>
            <button
              type="button"
              onClick={() => onEdit('destination')}
              className="pointer-events-auto mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
            >
              Reisgegevens invullen <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] bg-gradient-to-b from-[#061923]/95 via-[#061923]/65 to-transparent p-4 pb-12 sm:p-5 sm:pb-14">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md sm:text-[11px]">
            <Sparkles className="h-3.5 w-3.5 text-[#E9C16F]" /> Live reisverslag
          </span>
          <span className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white backdrop-blur-md sm:text-[11px] ${heeftRoute ? 'border-emerald-200/30 bg-emerald-950/45' : 'border-white/15 bg-black/25'}`}>
            <span className={`h-2 w-2 rounded-full bg-[#55D8CE] ${heeftRoute ? 'animate-pulse' : ''}`} />
            {heeftRoute ? 'Route preview' : 'Reis in opbouw'}
          </span>
        </div>
        <div className="mt-4 min-w-0">
          <div className="min-w-0">
            <p className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#E9C16F] sm:text-xs">Jullie volgende avontuur</p>
            <h2 className="text-2xl font-black leading-tight text-white drop-shadow-lg sm:text-3xl">
              {journey?.trip.destination ? `Roadtrip door ${journey.trip.destination}` : 'Jullie reis, helemaal op maat'}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-semibold text-white/80 sm:text-sm">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate"><MapPin className="h-4 w-4 shrink-0 text-[#55D8CE]" />{journey?.trip.origin.name || 'Vertrekpunt kiezen'}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#E9C16F]" />
              {heeftBestemming ? (
                <button
                  type="button"
                  onClick={() => onEdit('destination')}
                  aria-label={`Bestemming ${journey?.trip.destination} aanpassen`}
                  className="pointer-events-auto inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg pr-1 text-left transition hover:text-[#55D8CE] hover:underline hover:underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55D8CE]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[#E9C16F]" />{journey?.trip.destination}
                </button>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0 text-[#E9C16F]" />Bestemming kiezen</span>
              )}
              {dateRange && <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/20 px-3 py-2 text-xs text-white/90 sm:text-sm"><CalendarDays className="h-4 w-4 text-[#E9C16F]" />{dateRange}</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[500] bg-gradient-to-t from-[#061923] via-[#061923]/95 to-transparent p-3 pt-12 sm:p-4 sm:pt-14">
        <div className="pointer-events-auto rounded-3xl border border-white/15 bg-[#092B38]/95 p-4 shadow-2xl backdrop-blur-2xl sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#E9C16F]">Jullie reisbrief</p>
              <p className="mt-1 text-sm font-semibold text-white/75">{ingevuldeOnderdelen} van 7 reisdetails ingevuld</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div className="h-1.5 w-10 overflow-hidden rounded-full bg-white/15 sm:w-16">
                <div className="h-full rounded-full bg-gradient-to-r from-[#55D8CE] to-[#D6A637] transition-all duration-500" style={{ width: `${(ingevuldeOnderdelen / 7) * 100}%` }} />
              </div>
              <button
                type="button"
                onClick={() => onEdit('destination')}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                Bewerken <Edit3 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((stat) => (
              <button
                key={stat.id}
                type="button"
                onClick={() => onEdit(stat.editSection)}
                aria-label={`${stat.detail} aanpassen`}
                className="group relative min-h-[84px] min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-3 text-left transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
              >
                <div className="flex items-center gap-2 text-white/80">
                  <stat.icon className={`h-[18px] w-[18px] shrink-0 text-[#55D8CE] ${stat.id === 'budget' ? 'text-[#E9C16F]' : ''}`} />
                  <span className="truncate text-xs font-extrabold uppercase tracking-[0.08em]">{stat.label}</span>
                </div>
                <div aria-live="polite" aria-atomic="true" className="mt-1 min-w-0 text-white">
                  <span key={`${stat.id}-${stat.value}`} className={`rex-metric-value block truncate font-black leading-tight ${stat.id === 'pace' || stat.id === 'budget' ? 'text-lg' : 'text-2xl'}`}>
                    {stat.value}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-white/65 group-hover:text-white/80">{stat.detail}</p>
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span className="shrink-0 text-xs font-extrabold uppercase tracking-[0.1em] text-white/65">Route</span>
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
              {routeLineStops.map((stop, index) => (
                <React.Fragment key={`${index}-${stop}`}>
                  <button
                    type="button"
                    onClick={() => onEdit('destination')}
                    title={stop}
                    className="min-h-11 max-w-[34%] truncate rounded-lg px-1 text-xs font-bold text-white/95 transition hover:bg-white/10 hover:text-[#55D8CE] sm:text-sm"
                  >
                    {stop}
                  </button>
                  {index < routeLineStops.length - 1 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#D6A637]" />}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="mt-2 flex items-start gap-2">
            <span className="shrink-0 pt-2 text-xs font-extrabold uppercase tracking-[0.1em] text-white/65">Wensen</span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {zichtbareVoorkeurTags.length > 0 ? (
                zichtbareVoorkeurTags.map((tag) => (
                  <button
                    key={tag.key}
                    type="button"
                    onClick={() => onEdit(tag.section)}
                    title={tag.label}
                    className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-white/12 bg-white/[0.07] px-3 py-2 text-xs font-bold text-white transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12] sm:max-w-[48%] sm:text-sm"
                  >
                    <tag.icon className="h-4 w-4 shrink-0 text-[#55D8CE]" />
                    <span className="truncate">{tag.label}</span>
                    <Edit3 className="h-4 w-4 shrink-0 text-white/60" />
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit('preferences')}
                  className="min-h-11 rounded-full border border-dashed border-white/25 px-3 text-xs font-semibold text-white/80 transition hover:border-[#55D8CE]/50 hover:text-white"
                >
                  Wensen toevoegen
                </button>
              )}
              {verborgenVoorkeuren > 0 && (
                <button
                  type="button"
                  onClick={() => onEdit('preferences')}
                  className="min-h-11 rounded-full border border-white/10 px-3 text-xs font-bold text-white/80 hover:text-white"
                >
                  +{verborgenVoorkeuren}
                </button>
              )}
            </div>
          </div>

          {nextStop?.image && (
            <button
              type="button"
              onClick={() => onEdit('routeStyle')}
              className="group relative mt-3 flex h-[72px] w-full items-center overflow-hidden rounded-2xl border border-white/15 text-left shadow-lg"
            >
              <img src={nextStop.image} alt="" className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-r from-[#061923]/90 via-[#061923]/55 to-[#061923]/10" />
              <span className="relative z-10 flex min-w-0 flex-1 items-center gap-2 px-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#E9C16F] backdrop-blur-sm"><MapPin className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold uppercase tracking-[0.1em] text-white/85">Volgende stop</span>
                  <span className="block truncate text-sm font-black text-white sm:text-base">{nextStop.name}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-white/75"><Sparkles className="h-4 w-4 text-[#E9C16F]" />Samengesteld met ReX AI</span>
            <span className="text-sm font-semibold leading-none text-[#E9C16F]" style={{ fontFamily: 'var(--font-caveat), cursive' }}>Your journey, alive.</span>
          </div>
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