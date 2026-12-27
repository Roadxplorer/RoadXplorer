'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Cloud, CloudRain, Snowflake, Compass, AlertCircle, X } from 'lucide-react';
import PremiumDashboardIcon from './premium-dashboard-icon';

interface WeatherData {
  temperature: number;
  windspeed: number;
  weathercode: number;
  time: string;
}

interface DailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  weathercode: number;
  precipProb: number | null;
}

interface WeatherCardProps {
  land: string;
  useGps: boolean;
  variant?: 'overview' | 'daily';
  targetDate?: string | null;
  forecastLabel?: string;
  donker?: boolean;
}

function weatherCodeToLabel(code: number): string {
  const codes: Record<number, string> = {
    0: 'Zonnig',
    1: 'Matig bewolkt',
    2: 'Bewolkt',
    3: 'Zeer bewolkt',
    45: 'Mist',
    48: 'Afzettingsmist',
    51: 'Lichte motregen',
    53: 'Matige motregen',
    55: 'Dichte motregen',
    56: 'Lichte ijzelregen',
    57: 'Dichte ijzelregen',
    61: 'Lichte regen',
    63: 'Matige regen',
    65: 'Zware regen',
    66: 'Lichte ijzelregen',
    67: 'Zware ijzelregen',
    71: 'Lichte sneeuwval',
    73: 'Matige sneeuwval',
    75: 'Zware sneeuwval',
    77: 'Sneeuwkorrels',
    80: 'Lichte regenbui',
    81: 'Matige regenbui',
    82: 'Zware regenbui',
    85: 'Lichte sneeuwbui',
    86: 'Zware sneeuwbui',
    95: 'Onweer',
    96: 'Onweer met hagel',
    99: 'Zwaar onweer',
  };
  return codes[code] || 'Onbekend';
}

function weatherCodeToIcon(code: number) {
  if (code === 0) return <Sun className="w-5 h-5 text-yellow-400" />;
  if (code <= 3) return <Cloud className="w-5 h-5 text-gray-400" />;
  if (code <= 48) return <Cloud className="w-5 h-5 text-slate-500" />;
  if (code <= 57) return <CloudRain className="w-5 h-5 text-[#0B7A7B]" />;
  if (code <= 77) return <Snowflake className="w-5 h-5 text-slate-400" />;
  if (code <= 86) return <CloudRain className="w-5 h-5 text-teal-600" />;
  return <CloudRain className="w-5 h-5 text-yellow-600" />;
}

function formatDate(isoDate: string): string {
  const d = new Date(isoDate + 'T00:00:00');
  const options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
  return d.toLocaleDateString('nl-NL', options);
}

function formatKorteDatum(isoDate: string): string {
  const d = new Date(isoDate + 'T00:00:00');
  const options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric' };
  return d.toLocaleDateString('nl-NL', options);
}

/* ---------- Weerkaart voor het overzicht of de geselecteerde etappe ---------- */
function WeatherCard({
  land,
  useGps,
  variant = 'overview',
  targetDate,
  forecastLabel = 'Geselecteerde etappe',
  donker = false,
}: WeatherCardProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<DailyForecast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locatieBron, setLocatieBron] = useState<'gps' | 'land' | null>(null);
  const [toonAlleDagen, setToonAlleDagen] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function fetchWeather() {
      if (!mounted) return;
      setLoading(true);
      setError(null);
      setWeather(null);
      setForecast([]);

      if (!land.trim() || land === 'Nog te kiezen') {
        setError('Kies een bestemming om het weer te bekijken.');
        setLoading(false);
        return;
      }

      let lat: number | null = null;
      let lng: number | null = null;

      // 1. GPS-locatie (alleen als useGps true)
      if (useGps) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
              resolve,
              reject,
              { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
            );
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          if (mounted) setLocatieBron('gps');
        } catch {
          // fallthrough naar land-geocode
        }
      }

      // 2. Geocode land via Open-Meteo
      if (lat === null || lng === null) {
        try {
          const geoResp = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(land)}&count=1&language=nl&format=json`
          );
          if (!geoResp.ok) throw new Error(`Geocoding request mislukt (${geoResp.status})`);
          const geoData = await geoResp.json();
          const result = geoData.results?.[0];
          if (typeof result?.latitude === 'number' && typeof result?.longitude === 'number') {
            lat = result.latitude;
            lng = result.longitude;
            if (mounted) setLocatieBron('land');
          } else {
            throw new Error('Geen locatie gevonden');
          }
        } catch (e) {
          if (mounted) {
            setError(e instanceof Error ? e.message : 'Kon locatie niet bepalen');
            setLoading(false);
          }
          return;
        }
      }

      // 3. Haal weer op via Open-Meteo
      if (lat === null || lng === null) {
        if (mounted) setError('Kon locatie niet bepalen');
        if (mounted) setLoading(false);
        return;
      }
      try {
        const resp = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_probability_max&timezone=auto&forecast_days=16`
        );
        if (!resp.ok) throw new Error(`Weeropvraag mislukt (${resp.status})`);
        const data = await resp.json();

        if (!mounted) return;
        if (!Array.isArray(data.daily?.time) || data.daily.time.length === 0) {
          throw new Error('Geen dagvoorspelling ontvangen');
        }

        if (data.current_weather) {
          setWeather({
            temperature: Math.round(data.current_weather.temperature),
            windspeed: Math.round(data.current_weather.windspeed),
            weathercode: data.current_weather.weathercode,
            time: data.current_weather.time,
          });
        }

        setForecast(
          data.daily.time.map((date: string, i: number) => ({
            date,
            tempMax: Math.round(data.daily.temperature_2m_max[i]),
            tempMin: Math.round(data.daily.temperature_2m_min[i]),
            weathercode: data.daily.weathercode[i],
            precipProb: typeof data.daily.precipitation_probability_max?.[i] === 'number'
              ? data.daily.precipitation_probability_max[i]
              : null,
          }))
        );
        setError(null);
      } catch (e) {
        if (mounted) setError(e instanceof Error ? e.message : 'Kon weerdata niet ophalen');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchWeather();
    return () => {
      mounted = false;
    };
  }, [land, useGps]);

  if (variant === 'daily') {
    const kaartStijl = 'relative overflow-hidden rounded-3xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-[#FCFEFE] to-[#EEF7F7] shadow-sm';
    if (loading) {
      return (
        <div className={`${kaartStijl} p-4 animate-pulse`}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B2735]/90 text-[#E9C16F]">
              <Compass className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Weer ophalen...</p>
              <p className="truncate text-[10px] text-gray-500">{land}</p>
            </div>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div role="status" className={`${kaartStijl} p-4`}>
          <div className="flex items-start gap-3">
            <PremiumDashboardIcon icon={AlertCircle} tone="rose" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold text-[#0B2735]">Weer niet beschikbaar</p>
              <p className="mt-0.5 break-words text-[10px] leading-snug text-gray-500">{error}</p>
            </div>
          </div>
        </div>
      );
    }

    const dagverwachting = targetDate ? forecast.find((dag) => dag.date === targetDate) : null;
    const eersteVoorspelling = forecast[0]?.date;
    const laatsteVoorspelling = forecast[forecast.length - 1]?.date;
    const datumVoorbij = Boolean(targetDate && eersteVoorspelling && targetDate < eersteVoorspelling);
    const komendeDagen = datumVoorbij ? forecast.slice(0, 4) : [];

    return (
      <div className={`${kaartStijl} p-4 space-y-3 min-w-0`}>
        <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[#D6A23A]/10 blur-2xl" aria-hidden="true" />

        {/* Header */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-sm">
              <Compass className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">
                {datumVoorbij ? 'Weer op je bestemming' : 'Weer op je etappe'}
              </p>
              <h4 className="mt-0.5 truncate text-sm font-black leading-tight text-[#0B2735]">
                {datumVoorbij ? 'Verwachting komende dagen' : forecastLabel}
              </h4>
              <p className="mt-0.5 truncate text-[10px] font-semibold text-gray-500">{land}</p>
            </div>
          </div>
          {dagverwachting && (
            <div className="shrink-0 text-right">
              <p className="text-2xl font-black leading-none text-[#0B2735]">{dagverwachting.tempMax}°</p>
              <p className="mt-1 text-[10px] font-bold text-gray-500">min {dagverwachting.tempMin}°</p>
            </div>
          )}
        </div>

        {dagverwachting ? (
          <div className="relative space-y-2.5 rounded-2xl border border-[#0B7A7B]/15 bg-white/85 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF8E8] to-[#F4DFB5] ring-1 ring-inset ring-[#D6A23A]/30 shadow-sm">
                {weatherCodeToIcon(dagverwachting.weathercode)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-black leading-tight text-[#0B2735]">
                  {weatherCodeToLabel(dagverwachting.weathercode)}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold text-gray-500">{formatDate(dagverwachting.date)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <div className="min-w-0 rounded-xl border border-gray-200/80 bg-[#F8FAFB] px-1.5 py-1.5 text-center">
                <p className="text-[8px] font-black uppercase tracking-wider text-gray-400">Max</p>
                <p className="truncate text-xs font-black text-[#0B2735]">{dagverwachting.tempMax}°</p>
              </div>
              <div className="min-w-0 rounded-xl border border-gray-200/80 bg-[#F8FAFB] px-1.5 py-1.5 text-center">
                <p className="text-[8px] font-black uppercase tracking-wider text-gray-400">Min</p>
                <p className="truncate text-xs font-black text-[#0B2735]">{dagverwachting.tempMin}°</p>
              </div>
              <div className="min-w-0 rounded-xl border border-[#0B7A7B]/15 bg-[#EEF9F9] px-1.5 py-1.5 text-center">
                <p className="text-[8px] font-black uppercase tracking-wider text-[#0B7A7B]/70">Neerslag</p>
                <p className="truncate text-xs font-black text-[#0B7A7B]">
                  {dagverwachting.precipProb === null ? '—' : `${dagverwachting.precipProb}%`}
                </p>
              </div>
            </div>
          </div>
        ) : datumVoorbij ? (
          <div className="grid grid-cols-2 gap-1.5">
            {komendeDagen.map((dag) => (
              <div
                key={dag.date}
                className="flex min-w-0 items-center gap-2 rounded-xl border border-gray-200/80 bg-white/90 px-2 py-1.5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFF8E8] to-[#F4DFB5] ring-1 ring-inset ring-[#D6A23A]/25">
                  {weatherCodeToIcon(dag.weathercode)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[9px] font-bold text-gray-500">{formatKorteDatum(dag.date)}</p>
                  <p className="truncate text-[11px] font-black text-[#0B2735]">
                    {dag.tempMax}° <span className="text-[9px] font-semibold text-gray-400">/ {dag.tempMin}°</span>
                  </p>
                  {dag.precipProb !== null && dag.precipProb > 0 && (
                    <p className="truncate text-[8px] font-bold text-[#0B7A7B]">{dag.precipProb}% regen</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-[#0B7A7B]/15 bg-white/80 p-3 text-[11px] leading-relaxed text-gray-600">
            {!targetDate
              ? 'Vul een reisdatum in om de verwachting voor deze etappe te bekijken.'
              : `Een betrouwbare verwachting is beschikbaar tot ${laatsteVoorspelling ? formatDate(laatsteVoorspelling) : '16 dagen vooruit'}. Kom dichter bij vertrek terug.`}
          </p>
        )}
        <p className="relative text-right text-[9px] font-semibold text-gray-400">Weerdata: Open-Meteo</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-4 border border-gray-200 shadow-sm flex items-center gap-3 animate-pulse">
        <PremiumDashboardIcon icon={Compass} tone="teal" size="sm" />
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold text-[#0B2735]">Weer ophalen...</p>
          <p className="text-[10px] text-gray-500">{land}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-3xl p-4 border border-rose-200 shadow-sm flex items-center gap-3">
        <PremiumDashboardIcon icon={AlertCircle} tone="rose" size="sm" />
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold text-[#0B2735]">Weer niet beschikbaar</p>
          <p className="text-[10px] text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  if (!weather) return null;

  const vandaag = forecast[0];
  const zichtbareDagen = forecast.slice(0, 5);
  const alleDagen = forecast.slice(0, 15);

  return (
    <div className="bg-white rounded-3xl p-4 border border-gray-200 shadow-sm flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <PremiumDashboardIcon icon={Compass} tone="teal" size="2xs" />
          <div>
            <p className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">
              {locatieBron === 'gps' ? 'Jouw live weer' : 'Weer op bestemming'}
            </p>
            <p className="text-[10px] font-bold text-[#0B2735] truncate">{land}</p>
            <p className="text-[9px] text-gray-500">{weather.temperature}°C • {weatherCodeToLabel(weather.weathercode)}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-black text-[#0B2735]">{weather.temperature}°</p>
          <p className="text-[9px] text-gray-500">{weather.windspeed} km/h wind</p>
        </div>
      </div>

      {/* Grote icoon + temperatuur */}
      <div className="flex items-center justify-between gap-2 bg-[#F8FAFB] rounded-2xl p-2.5 border border-gray-200">
        <div className="text-center flex-1">
          <div className="mx-auto mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF4E4] ring-1 ring-inset ring-[#D6A23A]/20">
            {weatherCodeToIcon(weather.weathercode)}
          </div>
          <p className="text-[9px] font-bold text-gray-600 uppercase">{weatherCodeToLabel(weather.weathercode)}</p>
        </div>
        <div className="flex items-center gap-1.5 text-right">
          <div className="text-center">
            <p className="text-sm font-bold text-[#0B2735]">{vandaag?.tempMax}°</p>
            <p className="text-[9px] text-gray-400">Max</p>
          </div>
          <div className="w-px h-3 bg-gray-300" />
          <div className="text-center">
            <p className="text-sm font-bold text-[#0B2735]">{vandaag?.tempMin}°</p>
            <p className="text-[9px] text-gray-400">Min</p>
          </div>
          {vandaag?.precipProb !== null && vandaag?.precipProb !== undefined && vandaag.precipProb > 0 && (
            <div className="w-px h-3 bg-gray-300" />
          )}
          {vandaag?.precipProb !== null && vandaag?.precipProb !== undefined && vandaag.precipProb > 0 && (
            <div className="text-center">
              <p className="text-sm font-bold text-[#0B7A7B]">{vandaag.precipProb}%</p>
              <p className="text-[9px] text-gray-400">neerslag</p>
            </div>
          )}
        </div>
      </div>

      {/* Eerste dagen + uitklapbare 15-daagse verwachting */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <p className="text-[9px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">Komende dagen in {land}</p>
          <span className="text-[9px] text-gray-400">15 dagen</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1">
          {zichtbareDagen.map((dag, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-[#F8FAFB] transition">
              <p className="text-[9px] font-bold text-gray-600">{formatDate(dag.date)}</p>
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FBF4E4]">{weatherCodeToIcon(dag.weathercode)}</div>
              <p className="text-[9px] font-extrabold text-[#0B2735]">{dag.tempMax}°</p>
              <p className="text-[8px] text-gray-500">{dag.tempMin}°</p>
              {dag.precipProb !== null && dag.precipProb > 0 && (
                <p className="text-[8px] text-[#0B7A7B] font-bold">{dag.precipProb}%</p>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setToonAlleDagen(true)}
          className="w-full rounded-xl border border-[#0B7A7B]/25 bg-[#F2FAF9] px-3 py-2 text-[10px] font-extrabold text-[#0B4455] hover:bg-[#E7F5F4] transition cursor-pointer"
        >
          Bekijk alle 15 dagen voor {land}
        </button>
        <p className="text-right text-[9px] text-gray-400">Weerdata: Open-Meteo</p>
      </div>

      {toonAlleDagen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#04151E]/65 px-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setToonAlleDagen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`15-daagse weersverwachting voor ${land}`}
            className="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#D6A23A]/35 bg-gradient-to-br from-white via-[#FCFEFE] to-[#EEF7F7] p-5 shadow-[0_30px_80px_-24px_rgba(4,21,30,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#0B2735]/10 pb-3">
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">15-daagse verwachting</p>
                <h4 className="mt-0.5 truncate text-lg font-black text-[#0B2735]">{land}</h4>
                <p className="text-[10px] font-semibold text-gray-500">Verwachting voor de geplande bestemming · {alleDagen.length} dagen vooruit</p>
              </div>
              <button
                type="button"
                onClick={() => setToonAlleDagen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 hover:text-[#0B2735] cursor-pointer"
                aria-label="Sluiten"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-5">
              {alleDagen.map((dag, i) => (
                <div key={i} className="flex flex-col items-center gap-1 rounded-2xl border border-gray-200 bg-white px-2 py-2.5">
                  <p className="text-[10px] font-bold text-gray-600">{formatDate(dag.date)}</p>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBF4E4]">{weatherCodeToIcon(dag.weathercode)}</div>
                  <p className="text-xs font-black text-[#0B2735]">{dag.tempMax}° <span className="text-[9px] font-semibold text-gray-400">/ {dag.tempMin}°</span></p>
                  <p className="text-[9px] font-semibold text-gray-500">{weatherCodeToLabel(dag.weathercode)}</p>
                  {dag.precipProb !== null && (
                    <p className="text-[9px] text-[#0B7A7B] font-bold">{dag.precipProb}% regen</p>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-right text-[9px] font-semibold text-gray-400">Weerdata: Open-Meteo</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Hoofdwidget: toont één kaart per gekozen land ---------- */
interface WeatherWidgetProps {
  landen: string[];          // Gekozen landen uit chatwizard (bijv. ['Noorwegen', 'Zweden'])
  useGpsFallback: boolean;   // Gebruik GPS als er geen landen zijn
}

export default function WeatherWidget({ landen, useGpsFallback = true }: WeatherWidgetProps) {
  // Als er geen landen zijn gekozen, toon één kaart met GPS of bestemming-fallback
  const lands = landen.length > 0 ? landen : ['onbekend'];

  return (
    <div className="w-full space-y-3">
      {lands.map((land, i) => (
        <WeatherCard key={i} land={land} useGps={useGpsFallback && lands.length === 1 && i === 0} />
      ))}
    </div>
  );
}

export function DailyWeatherForecastCard({
  location,
  date,
  label,
  donker = false,
  uitgeschakeld = false,
}: {
  location: string;
  date: string | null;
  label: string;
  donker?: boolean;
  uitgeschakeld?: boolean;
}) {
  if (uitgeschakeld) {
    return (
      <div className={`rounded-xl border p-3 text-[10px] font-semibold ${donker ? 'bg-white/[0.05] border-white/10 text-white/60' : 'bg-white border-gray-200 text-gray-500'}`}>
        {label}{location ? ` · ${location}` : ''} — weersverwachting niet live geladen voor een opgeslagen reis.
      </div>
    );
  }
  return (
    <WeatherCard
      land={location}
      useGps={false}
      variant="daily"
      targetDate={date}
      forecastLabel={label}
      donker={donker}
    />
  );
}
