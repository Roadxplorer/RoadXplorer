'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, BedDouble, CalendarDays, Car, Edit3, Gauge, Loader2, MapPin, Moon, Route, Sparkles, Tent, Users, Wallet } from 'lucide-react';
import { ReisbriefStatKaart, ReisbriefVoortgang } from './reisbrief-stat';
import { bepaalAnimatieVoertuig, type RouteVoertuigContext } from '@/lib/route-voertuig';

const LiveKaart = dynamic(() => import('./live-kaart'), { ssr: false });

export interface JourneyStop {
  id: string;
  name: string;
  coordinates: [number, number]; // [lng, lat]
  type: 'destination' | 'camping' | 'stop';
  nights?: number;
  image?: string;
  /** Alleen een marker/bezienswaardigheid, geen waypoint voor de routeberekening. */
  isHighlight?: boolean;
}

export interface JourneyData {
  trip: {
    origin: { name: string; coordinates?: [number, number] };
    destination: string;
    routeEndName?: string;
    travelers: number | null;
    totalNights: number | null;
    travelPace: string | null;
    budgetLevel: string | null;
    datesFlexible: boolean;
    startDate: string | null;
    endDate: string | null;
    vehicleLabel: string | null;
    comfortLevel: string | null;
    vehiclePreferences: string | null;
    campingIncluded: boolean | null;
    hotelIncluded?: boolean | null;
    hotelComfortLevel?: string | null;
    andereAccommodaties?: string[];
    reistempo?: string | null;
    reistempoToepassing?: string | null;
    mustHaves: string[];
    specificWishes: string | null;
    routeStyle: string | null;
  };
  stops: JourneyStop[];
  reisStijl?: 'rijvakantie' | 'fly_drive';
  previewRouteCoordinates?: [number, number][];
  multiCountryPreview?: boolean;
  nextStop?: string;
  routeDistanceKm?: number;
  routeDurationMin?: number;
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
  isGenerating?: boolean;
  voertuig?: RouteVoertuigContext;
  voortgangsTekst?: string;
}

const DEFAULT_MAP_CENTER: [number, number] = [50.5, 6.5];
const BUDGET_RANGES: Record<string, string> = {
  Budget: '€20-€75 p.d.',
  Comfort: '€75-€150 p.d.',
};

const GENERATIE_FASEN = [
  'Route en rijafstanden berekenen…',
  'Campings en overnachtingen selecteren…',
  'Highlights en bezienswaardigheden inplannen…',
  'Dagplanning en etappes opbouwen…',
  'Reisbrief en tips samenstellen…',
];

const GENERATIE_FASEN_ZONDER_CAMPINGS = [
  'Route en rijafstanden berekenen…',
  'Overnachtingen selecteren…',
  'Highlights en bezienswaardigheden inplannen…',
  'Dagplanning en etappes opbouwen…',
  'Reisbrief en tips samenstellen…',
];

const GENERATIE_FASEN_ZONDER_OVERNACHTINGEN = [
  'Route en rijafstanden berekenen…',
  'Highlights en bezienswaardigheden inplannen…',
  'Dagplanning en etappes opbouwen…',
  'Reisbrief en tips samenstellen…',
];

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

export default function ReXLiveJourney({ data, onEdit, isGenerating = false, voertuig, voortgangsTekst }: ReXLiveJourneyProps) {
  const journey = data || null;
  const mapFrameRef = useRef<HTMLDivElement>(null);
  const headerContentRef = useRef<HTMLDivElement>(null);
  const bottomCardRef = useRef<HTMLDivElement>(null);
  const [mapPadding, setMapPadding] = useState({ top: 180, bottom: 360 });
  const [generatieFase, setGeneratieFase] = useState(0);

  const toontCampings = journey?.trip.campingIncluded !== false;
  const gekozenAndereTypes = Array.from(new Set(
    (Array.isArray(journey?.trip.andereAccommodaties) ? journey!.trip.andereAccommodaties! : [])
      .filter((t) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis')
  ));
  const andereTypeLabels: Record<string, string> = { hotel: 'hotels', bnb: 'B&B', vakantiehuis: 'vakantiehuizen' };
  const andereBadgeLabel = gekozenAndereTypes.length > 0
    ? gekozenAndereTypes.map((t) => andereTypeLabels[t] || t).join(' · ')
    : (journey?.trip.hotelIncluded === true ? 'hotels' : '');
  const toontAndereOvernachtingen = Boolean(andereBadgeLabel);
  const generatieFasen = toontCampings
    ? GENERATIE_FASEN
    : toontAndereOvernachtingen
      ? GENERATIE_FASEN_ZONDER_CAMPINGS
      : GENERATIE_FASEN_ZONDER_OVERNACHTINGEN;

  useEffect(() => {
    setGeneratieFase(0);
    if (!isGenerating) return;
    const timer = setInterval(() => {
      setGeneratieFase((fase) => (fase + 1) % generatieFasen.length);
    }, 1400);
    return () => clearInterval(timer);
  }, [isGenerating, generatieFasen.length]);

  useEffect(() => {
    const frame = mapFrameRef.current;
    const header = headerContentRef.current;
    const footer = bottomCardRef.current;
    if (!frame || !header || !footer) return;

    const observer = new ResizeObserver(() => {
      const frameRect = frame.getBoundingClientRect();
      const top = Math.ceil(header.getBoundingClientRect().bottom - frameRect.top + 12);
      const bottom = Math.ceil(frameRect.bottom - footer.getBoundingClientRect().top + 12);
      setMapPadding((current) => (
        current.top === top && current.bottom === bottom ? current : { top, bottom }
      ));
    });

    observer.observe(frame);
    observer.observe(header);
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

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
  const routeStops = useMemo(() => {
    const stops = journey?.stops || [];
    const nietHighlight = stops.filter((s) => !s.isHighlight);
    // Bij een reis met alleen highlights (zonder dagetappes) blijven die de route bepalen.
    return nietHighlight.length > 0 ? nietHighlight : stops;
  }, [journey]);
  const routeCoords: [number, number][] = useMemo(() => {
    if (journey?.previewRouteCoordinates?.length) {
      return journey.previewRouteCoordinates.map(
        ([longitude, latitude]): [number, number] => [latitude, longitude]
      );
    }

    return [
      ...(journey && heeftCoordinaten(journey.trip.origin.coordinates) && center ? [center] : []),
      ...(routeStops.filter((s) => heeftCoordinaten(s.coordinates)).map((s) => [s.coordinates[1], s.coordinates[0]] as [number, number]) || []),
    ];
  }, [journey, center, routeStops]);
  const isZelfRijdenPreview = Boolean(
    journey
    && journey.reisStijl !== 'fly_drive'
    && !journey.previewRouteCoordinates?.length
    && !journey.stops.some((s) => String(s.id).startsWith('day-')),
  );
  const kaartStops = useMemo(
    () => {
      const stops = journey?.previewRouteCoordinates?.length
        ? []
        : journey?.stops.filter((s) => heeftCoordinaten(s.coordinates)) || [];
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

  const routePoints = useMemo<[number, number][]>(() => {
    const punten: [number, number][] = [];
    const voegToe = (punt: [number, number] | null | undefined) => {
      if (!punt) return;
      const vorige = punten[punten.length - 1];
      if (!vorige || Math.abs(vorige[0] - punt[0]) > 0.00005 || Math.abs(vorige[1] - punt[1]) > 0.00005) {
        punten.push(punt);
      }
    };

    const preview = journey?.previewRouteCoordinates;
    if (preview?.length) {
      const geldigePreview = preview.filter((coord) => heeftCoordinaten(coord));
      const stap = Math.max(1, Math.ceil(geldigePreview.length / 20));
      for (let i = 0; i < geldigePreview.length; i += stap) {
        voegToe([geldigePreview[i][1], geldigePreview[i][0]]);
      }
      const laatste = geldigePreview[geldigePreview.length - 1];
      if (laatste) voegToe([laatste[1], laatste[0]]);
      return punten;
    }

    if (originMarker) voegToe(originMarker.coords);
    routeStops.forEach((stop) => {
      if (heeftCoordinaten(stop.coordinates)) {
        voegToe([stop.coordinates[1], stop.coordinates[0]]);
      }
    });
    return punten;
  }, [journey, originMarker, routeStops]);

  const [routeStats, setRouteStats] = useState<{ distanceKm: number; durationMin: number; estimated: boolean } | null>(null);
  const [previewGeometrie, setPreviewGeometrie] = useState<[number, number][] | null>(null);
  const routeStatsKey = routePoints.length >= 2
    ? routePoints.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join('|')
    : '';
  const heeftVasteRouteStats = journey?.routeDistanceKm != null && journey?.routeDurationMin != null;
  const voertuigSleutel = JSON.stringify(voertuig || {});

  useEffect(() => {
    if (heeftVasteRouteStats || !routeStatsKey) {
      setRouteStats(null);
      setPreviewGeometrie(null);
      return;
    }
    const coords = routeStatsKey.split('|').map((paar) => {
      const [lat, lng] = paar.split(',').map(Number);
      return { lat, lng };
    });
    if (coords.length < 2) {
      setRouteStats(null);
      return;
    }
    // Oude afstand/tijd niet laten staan terwijl de route voor de nieuwe punten wordt opgehaald.
    setRouteStats(null);
    setPreviewGeometrie(null);
    const controller = new AbortController();
    fetch('/api/route-stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        points: coords,
        voertuig: JSON.parse(voertuigSleutel),
        includeGeometry: isZelfRijdenPreview,
      }),
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data && Number.isFinite(Number(data.distanceKm)) && Number.isFinite(Number(data.durationMin))) {
          setRouteStats({
            distanceKm: Number(data.distanceKm),
            durationMin: Number(data.durationMin),
            estimated: data.source === 'estimate',
          });
        }
        if (
          isZelfRijdenPreview
          && (data?.source === 'ors' || data?.source === 'osrm')
          && Array.isArray(data?.geometry)
          && data.geometry.length >= 2
        ) {
          const geometrie = data.geometry
            .filter((pair: unknown): pair is [number, number] => Array.isArray(pair) && pair.length >= 2)
            .map(([lat, lng]: [number, number]) => [Number(lat), Number(lng)] as [number, number])
            .filter(([lat, lng]: [number, number]) => Number.isFinite(lat) && Number.isFinite(lng));
          setPreviewGeometrie(geometrie.length >= 2 ? geometrie : null);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [routeStatsKey, heeftVasteRouteStats, voertuigSleutel, isZelfRijdenPreview]);

  const zichtbareRouteStats = heeftVasteRouteStats
    ? { distanceKm: journey?.routeDistanceKm ?? null, durationMin: journey?.routeDurationMin ?? null, estimated: false }
    : routeStats;

  const nextStop = journey?.previewRouteCoordinates?.length
    ? undefined
    : journey?.stops.find((s) => s.name === journey.nextStop) || journey?.stops[0];

  const kaartRouteCoords = isZelfRijdenPreview ? (previewGeometrie || []) : routeCoords;
  const heeftEchtePreviewGeometrie = isZelfRijdenPreview && Boolean(previewGeometrie?.length);
  const heeftRoute = routeCoords.length >= 2;
  const heeftStartpunt = Boolean(journey?.trip.origin.name);
  const heeftBestemming = Boolean(journey?.trip.destination);
  const totalNights = journey?.trip.totalNights ?? null;
  const travelers = journey?.trip.travelers ?? null;
  const travelPace = journey?.trip.travelPace || null;
  const paceLabel = travelPace?.split('(')[0].trim() || null;
  const budgetLevel = journey?.trip.budgetLevel || null;
  const hotelComfortLevel = journey?.trip.hotelIncluded ? journey?.trip.hotelComfortLevel || null : null;
  const budgetRange = budgetLevel
    ? BUDGET_RANGES[budgetLevel] || 'dagbudget gekozen'
    : hotelComfortLevel
      ? `Hotels: ${hotelComfortLevel}`
      : 'Kies je budget';
  const startDate = formatTripDate(journey?.trip.startDate || null);
  const endDate = formatTripDate(journey?.trip.endDate || null);
  const dateRange = journey?.trip.datesFlexible
    ? `Flexibele data${totalNights !== null ? ` · circa ${totalNights} nachten` : ''}`
    : startDate && endDate
    ? `${startDate} – ${endDate}`
    : startDate
      ? `Vertrek ${startDate}`
      : endDate
        ? `Tot ${endDate}`
        : null;
  const routeLineStops = (
    journey?.previewRouteCoordinates?.length
      ? [journey.trip.origin.name || 'Vertrekpunt', 'Rondreis']
      : journey?.multiCountryPreview
        ? [journey.trip.origin.name || 'Vertrekpunt', ...journey.stops.map((stop) => stop.name)]
        : [
            journey?.trip.origin.name || 'Vertrekpunt',
            ...(journey?.stops.filter((stop) => stop.type !== 'destination').slice(0, 2).map((stop) => stop.name) || []),
            journey?.trip.routeEndName || journey?.trip.destination || 'Bestemming',
          ]
  ).filter((name, index, stops) => index === 0 || name !== stops[index - 1]);
  const ingevuldeOnderdelen = [
    heeftStartpunt,
    heeftBestemming,
    totalNights !== null,
    travelers !== null,
    Boolean(travelPace),
    Boolean(budgetLevel),
    Boolean(journey?.trip.vehicleLabel),
  ].filter(Boolean).length;
  const mustHavesTags = (journey?.trip.mustHaves || []).map((wish: string, index: number) => ({
    key: `wish-${index}`,
    label: wish,
    section: 'preferences' as const,
    icon: Sparkles,
  }));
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
    journey?.trip.hotelIncluded === true
      ? {
          key: 'hotel',
          label: `Hotels in de planning${journey.trip.hotelComfortLevel ? ` (${journey.trip.hotelComfortLevel})` : ''}`,
          section: 'preferences' as const,
          icon: BedDouble,
        }
      : null,
    ...mustHavesTags,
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
  const zichtbareVoorkeurTags = voorkeurTags;
  const verborgenVoorkeuren = 0;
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
      value: budgetLevel || (hotelComfortLevel ? 'Hotels' : '—'),
      label: 'budget',
      detail: budgetRange,
      editSection: 'pace' as const,
    },
  ];

  return (
    <div
      ref={mapFrameRef}
      aria-busy={isGenerating}
      className={`relative overflow-hidden rounded-3xl border border-white/15 bg-[#092B38] shadow-2xl sm:rounded-[2rem] ${isGenerating ? 'rex-generating' : ''}`}
      style={{ height: '100%', minHeight: 520 }}
    >
      <div className="absolute inset-0">
        <LiveKaart
          routeCoords={kaartRouteCoords}
          isEchteRouteGeometrie={heeftEchtePreviewGeometrie}
          stops={kaartStops}
          center={center || DEFAULT_MAP_CENTER}
          origin={originMarker}
          zoom={heeftRoute ? 6 : journey?.trip.destination ? 5 : 4}
          dagen={journey?.trip.totalNights || 0}
          topPadding={mapPadding.top}
          bottomPadding={mapPadding.bottom}
          isRoundTripPreview={Boolean(journey?.previewRouteCoordinates?.length)}
          toonAlleLabels={Boolean(journey?.multiCountryPreview)}
          destinationLabel={journey?.multiCountryPreview ? undefined : journey?.trip.destination || undefined}
          routeStats={zichtbareRouteStats}
          routeStatsLabel={isGenerating || !journey?.stops.some((s) => !s.isHighlight && s.id.startsWith('day-'))
            ? (journey?.multiCountryPreview ? 'Route-overzicht' : 'Directe route')
            : 'Totale route'}
          statsBottom={Math.max(12, mapPadding.bottom - 4)}
          voertuigSoort={bepaalAnimatieVoertuig(voertuig)}
        />
      </div>

      {!heeftRoute && !isGenerating && (
        <div className="pointer-events-none absolute inset-x-0 top-[39%] z-[450] hidden -translate-y-1/2 justify-center px-4 sm:flex">
          <div className="max-w-xs rounded-2xl border border-white/20 bg-[#092B38]/85 p-3 text-center shadow-xl backdrop-blur-xl sm:p-4">
            <div className="mx-auto mb-1.5 w-fit rounded-full border border-[#D6A637]/35 bg-[#D6A637]/10 p-2 text-[#E9C16F]"><Route className="h-4 w-4" /></div>
            <p className="text-sm font-extrabold text-white">
              {journey?.trip.destination ? `Route naar ${journey.trip.destination}` : 'Jullie reis krijgt vorm'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/75">
              {heeftStartpunt && heeftBestemming
                ? 'We halen de route op voor jullie gekozen vertrekpunt en bestemming.'
                : heeftStartpunt
                  ? 'Voeg een bestemming toe om de routepreview te openen.'
                  : heeftBestemming
                    ? 'Kies een vertrekpunt om de routepreview te openen.'
                    : 'Kies jullie vertrekpunt en bestemming. De route verschijnt hier live.'}
            </p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] bg-gradient-to-b from-[#061923]/95 via-[#061923]/65 to-transparent p-4 pb-12 sm:p-5 sm:pb-14">
        <div ref={headerContentRef}>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md sm:text-[11px]">
              <Sparkles className="h-3.5 w-3.5 text-[#E9C16F]" /> Live reisverslag
            </span>
            <span
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white backdrop-blur-md sm:text-[11px] ${isGenerating ? 'border-[#E9C16F]/40 bg-[#332910]/75' : heeftRoute ? 'border-emerald-200/30 bg-emerald-950/45' : 'border-white/15 bg-black/25'}`}
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E9C16F]" aria-hidden="true" />
              ) : (
                <span className={`h-2 w-2 rounded-full bg-[#55D8CE] ${heeftRoute ? 'animate-pulse' : ''}`} />
              )}
              {isGenerating ? 'ReX maakt de planning' : heeftRoute ? 'Route preview' : 'Reis in opbouw'}
            </span>
          </div>
          <div className={`mt-4 min-w-0 ${isGenerating ? 'hidden lg:block' : ''}`}>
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
                    disabled={isGenerating}
                    onClick={() => onEdit('destination')}
                    aria-label={`Bestemming ${journey?.trip.destination} aanpassen`}
                    className={`inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg pr-1 text-left transition hover:text-[#55D8CE] hover:underline hover:underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55D8CE] ${isGenerating ? 'pointer-events-none' : 'pointer-events-auto'}`}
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
          {isGenerating && (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="pointer-events-none mt-3 sm:mt-4 flex w-full max-w-xl items-center gap-2.5 sm:gap-3 rounded-2xl border border-[#E9C16F]/35 bg-[#092B38]/92 px-3 py-3 sm:px-4 shadow-[0_12px_40px_-12px_rgba(233,193,111,0.55)] backdrop-blur-xl"
            >
              <span className="relative flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full border border-[#E9C16F]/30 bg-[#E9C16F]/10">
                <span className="rex-planning-ring absolute inset-0 rounded-full border-2 border-transparent border-t-[#55D8CE] border-r-[#E9C16F]" aria-hidden="true" />
                <Car className="rex-planning-car h-5 w-5 text-[#E9C16F]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold text-white sm:text-base">
                  ReX maakt jullie complete reisplanning
                  <span className="rex-planning-dots ml-1 inline-flex items-center gap-0.5 align-middle" aria-hidden="true">
                    <span /><span /><span />
                  </span>
                </span>
                <span key={generatieFase} className="rex-planning-fase mt-0.5 block text-xs font-bold leading-relaxed text-[#BFEFEA]">
                  {voortgangsTekst?.trim() || generatieFasen[generatieFase % generatieFasen.length]}
                </span>
                <span className="rex-ai-progress-track" role="progressbar" aria-label="Reisplanning wordt opgebouwd">
                  <span className="rex-ai-progress-fill" />
                  <span className="rex-ai-progress-shimmer" aria-hidden="true" />
                </span>
                <span className="mt-1.5 hidden sm:flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/55">
                  <span className="inline-flex items-center gap-1"><Route className="h-3 w-3 text-[#55D8CE]" /> route</span>
                  {toontCampings && (
                    <>
                      <span className="h-1 w-1 rounded-full bg-white/25" />
                      <span className="inline-flex items-center gap-1"><Tent className="h-3 w-3 text-[#E9C16F]" /> campings</span>
                    </>
                  )}
                  {toontAndereOvernachtingen && (
                    <>
                      <span className="h-1 w-1 rounded-full bg-white/25" />
                      <span className="inline-flex items-center gap-1"><BedDouble className="h-3 w-3 text-[#E9C16F]" /> {andereBadgeLabel}</span>
                    </>
                  )}
                  <span className="h-1 w-1 rounded-full bg-white/25" />
                  <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3 text-[#8FE3DB]" /> highlights</span>
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-[500] bg-gradient-to-t from-[#061923] via-[#061923]/95 to-transparent p-3 pt-10 sm:p-4 sm:pt-12 ${isGenerating ? 'hidden lg:block' : ''}`}>
        <div ref={bottomCardRef} className={`rounded-3xl border border-white/15 bg-[#092B38]/95 p-3 shadow-2xl backdrop-blur-2xl sm:p-4 ${isGenerating ? 'pointer-events-none' : 'pointer-events-auto'}`}>
          <ReisbriefVoortgang
            label="Jullie reisbrief"
            detail={`${ingevuldeOnderdelen} van 7 reisdetails ingevuld`}
            waarde={(ingevuldeOnderdelen / 7) * 100}
            onEdit={isGenerating ? undefined : () => onEdit('destination')}
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((stat) => (
              <ReisbriefStatKaart
                key={stat.id}
                icon={stat.icon}
                label={stat.label}
                value={String(stat.value)}
                detail={stat.detail}
                accent={stat.id === 'budget' ? 'gold' : 'cyan'}
                onClick={isGenerating ? undefined : () => onEdit(stat.editSection)}
                ariaLabel={isGenerating ? undefined : `${stat.detail} aanpassen`}
              />
            ))}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white/55">Route</span>
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
              {routeLineStops.map((stop, index) => (
                <React.Fragment key={`${index}-${stop}`}>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={isGenerating ? undefined : () => onEdit('destination')}
                    title={isGenerating ? undefined : stop}
                    className={`min-h-10 max-w-[34%] truncate rounded-lg px-1 text-[11px] font-bold text-white/90 transition sm:text-xs ${isGenerating ? 'cursor-default' : 'hover:bg-white/10 hover:text-[#55D8CE]'}`}
                  >
                    {stop}
                  </button>
                  {index < routeLineStops.length - 1 && <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#D6A637]" />}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="mt-2 flex items-start gap-2">
            <span className="shrink-0 pt-2 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white/55">Wensen</span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {zichtbareVoorkeurTags.length > 0 ? (
                zichtbareVoorkeurTags.map((tag) => (
                  <button
                    key={tag.key}
                    type="button"
                    disabled={isGenerating}
                    onClick={isGenerating ? undefined : () => onEdit(tag.section)}
                    title={isGenerating ? undefined : tag.label}
                    className={`inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold text-white/90 transition sm:max-w-[48%] sm:text-[11px] ${isGenerating ? 'cursor-default' : 'hover:border-[#55D8CE]/50 hover:bg-white/[0.12]'}`}
                  >
                    <tag.icon className="h-3.5 w-3.5 shrink-0 text-[#55D8CE]" />
                    <span className="truncate">{tag.label}</span>
                    {!isGenerating && <Edit3 className="h-3.5 w-3.5 shrink-0 text-white/50" />}
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit('preferences')}
                  className="min-h-10 rounded-full border border-dashed border-white/25 px-3 text-[11px] font-semibold text-white/70 transition hover:border-[#55D8CE]/50 hover:text-white"
                >
                  Wensen toevoegen
                </button>
              )}
              {verborgenVoorkeuren > 0 && (
                <button
                  type="button"
                  onClick={() => onEdit('preferences')}
                  className="min-h-10 rounded-full border border-white/10 px-3 text-[11px] font-bold text-white/70 hover:text-white"
                >
                  +{verborgenVoorkeuren}
                </button>
              )}
            </div>
          </div>

          {nextStop?.image && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={isGenerating ? undefined : () => onEdit('routeStyle')}
              className={`group relative mt-2 flex h-16 w-full items-center overflow-hidden rounded-2xl border border-white/15 text-left shadow-lg ${isGenerating ? 'cursor-default' : ''}`}
            >
              <img src={nextStop.image} alt="" className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-r from-[#061923]/90 via-[#061923]/55 to-[#061923]/10" />
              <span className="relative z-10 flex min-w-0 flex-1 items-center gap-2 px-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#E9C16F] backdrop-blur-sm"><MapPin className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/75">Volgende stop</span>
                  <span className="block truncate text-xs font-black text-white sm:text-sm">{nextStop.name}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          )}

          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-white/60"><Sparkles className="h-3.5 w-3.5 text-[#E9C16F]" />Samengesteld met ReX AI (ReX AI kan fouten maken)</span>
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

        .rex-generating .leaflet-control-attribution,
        .rex-generating .leaflet-control-scale,
        .rex-generating .leaflet-control-container {
          display: none !important;
        }

        .rex-planning-progress {
          width: 38%;
          animation: rexPlanningProgress 1.6s cubic-bezier(0.45, 0, 0.25, 1) infinite;
        }

        @keyframes rexPlanningProgress {
          from { transform: translateX(-110%); }
          to { transform: translateX(390%); }
        }

        .rex-planning-shimmer {
          background: linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.38) 48%, transparent 76%);
          background-size: 220% 100%;
          animation: rexPlanningShimmer 1.4s linear infinite;
        }

        @keyframes rexPlanningShimmer {
          from { background-position: 180% 0; }
          to { background-position: -80% 0; }
        }

        .rex-planning-ring {
          animation: rexPlanningRing 1.2s linear infinite;
        }

        @keyframes rexPlanningRing {
          to { transform: rotate(360deg); }
        }

        .rex-planning-car {
          animation: rexPlanningCar 1.3s ease-in-out infinite;
        }

        @keyframes rexPlanningCar {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-2px) scale(1.06); }
        }

        .rex-planning-fase {
          animation: rexPlanningFase 360ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes rexPlanningFase {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .rex-planning-dots span {
          width: 4px;
          height: 4px;
          border-radius: 9999px;
          background: #E9C16F;
          display: inline-block;
          animation: rexPlanningDot 1s ease-in-out infinite;
        }
        .rex-planning-dots span:nth-child(2) { animation-delay: 0.18s; }
        .rex-planning-dots span:nth-child(3) { animation-delay: 0.36s; }

        @keyframes rexPlanningDot {
          0%, 100% { opacity: 0.25; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-2px); }
        }
      `}</style>
    </div>
  );
}