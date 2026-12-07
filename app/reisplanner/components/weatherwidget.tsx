'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Cloud, CloudRain, Snowflake, Compass, AlertCircle } from 'lucide-react';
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
    const kKaart = donker ? 'bg-white/5 border-white/10 backdrop-blur-sm' : 'bg-white border-gray-200/90';
    const kTitel = donker ? 'text-white' : 'text-[#0B2735]';
    const kSub = donker ? 'text-white/60' : 'text-gray-500';
    const kLaden = donker ? 'bg-white/5 border-white/10 backdrop-blur-sm' : 'bg-white border-gray-200';
    if (loading) {
      return (
        <div className={`${kLaden} rounded-3xl p-4 flex items-center gap-3 animate-pulse`}>
          <PremiumDashboardIcon icon={Compass} tone="teal" size="sm" />
          <div className="space-y-1">
            <p className={`text-[10px] font-extrabold ${kTitel}`}>Echte weersverwachting ophalen...</p>
            <p className={`text-[10px] ${kSub}`}>{land}</p>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div role="status" className={`${kLaden} rounded-3xl p-4 flex items-center gap-3`}>
          <PremiumDashboardIcon icon={AlertCircle} tone="rose" size="sm" />
          <div className="space-y-1">
            <p className={`text-[10px] font-extrabold ${kTitel}`}>Weer niet beschikbaar</p>
            <p className={`text-[10px] ${kSub}`}>{error}</p>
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
      <div className={`${kKaart} rounded-3xl shadow-sm p-4 space-y-3`}>
        <div className="flex items-center gap-3">
          <PremiumDashboardIcon icon={Compass} tone="teal" size="sm" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-[#0B7A7B] uppercase tracking-wider">
              {datumVoorbij ? 'Weer op je bestemming' : 'Weer op je etappe'}
            </p>
            <h4 className={`font-extrabold text-sm ${kTitel} truncate`}>
              {datumVoorbij ? 'Verwachting komende dagen' : forecastLabel}
            </h4>
            <p className={`text-[11px] ${kSub} truncate`}>{land}</p>
          </div>
        </div>

        {dagverwachting ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FBF4E4] ring-1 ring-inset ring-[#D6A23A]/20">
                {weatherCodeToIcon(dagverwachting.weathercode)}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0B2735]">{weatherCodeToLabel(dagverwachting.weathercode)}</p>
                <p className="text-[10px] text-gray-500">{formatDate(dagverwachting.date)}</p>
                <p className="text-[10px] text-gray-500">
                  Neerslagkans {dagverwachting.precipProb === null ? 'onbekend' : `${dagverwachting.precipProb}%`}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xl font-black text-[#0B2735]">{dagverwachting.tempMax}°</p>
              <p className="text-[10px] font-semibold text-gray-500">max</p>
              <p className="text-xs font-bold text-gray-600">{dagverwachting.tempMin}° min</p>
            </div>
          </div>
        ) : datumVoorbij ? (
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-gray-200 bg-[#F8FAFB] p-2">
            {komendeDagen.map((dag) => (
              <div key={dag.date} className="min-w-0 rounded-xl bg-white px-1 py-2 text-center">
                <p className="truncate text-[9px] font-bold text-gray-500">{formatDate(dag.date)}</p>
                <div className="my-1 flex justify-center">{weatherCodeToIcon(dag.weathercode)}</div>
                <p className="text-xs font-extrabold text-[#0B2735]">{dag.tempMax}°</p>
                <p className="text-[9px] font-semibold text-gray-500">{dag.tempMin}°</p>
                {dag.precipProb !== null && dag.precipProb > 0 && (
                  <p className="text-[8px] font-bold text-[#0B7A7B]">{dag.precipProb}% neerslag</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3 text-[11px] leading-relaxed text-gray-600">
            {!targetDate
              ? 'Vul een reisdatum in om de verwachting voor deze etappe te bekijken.'
              : `Een betrouwbare verwachting is beschikbaar tot ${laatsteVoorspelling ? formatDate(laatsteVoorspelling) : '16 dagen vooruit'}. Kom dichter bij vertrek terug.`}
          </p>
        )}
        <p className={`text-right text-[9px] ${donker ? 'text-white/50' : 'text-gray-400'}`}>Weerdata: Open-Meteo</p>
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

  return (
    <div className="bg-white rounded-3xl p-4 border border-gray-200 shadow-sm flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <PremiumDashboardIcon icon={Compass} tone="teal" size="2xs" />
          <div>
            <p className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">
              {locatieBron === 'gps' ? 'Jouw live weer' : `Weer ${land}`}
            </p>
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

      {/* 16-daagse voorspelling */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <p className="text-[9px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">16-daagse voorspelling</p>
          <span className="text-[9px] text-gray-400">{forecast.length} dagen</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-1">
          {forecast.map((dag, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5 px-1 py-1 rounded-xl border border-gray-200 bg-white hover:bg-[#F8FAFB] transition cursor-pointer group">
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
        <p className="text-right text-[9px] text-gray-400">Weerdata: Open-Meteo</p>
      </div>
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
}: {
  location: string;
  date: string | null;
  label: string;
  donker?: boolean;
}) {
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
