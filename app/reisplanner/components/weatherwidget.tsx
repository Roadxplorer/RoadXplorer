'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Cloud, CloudRain, Snowflake, Wind, Thermometer, Droplet, Compass, MapPin } from 'lucide-react';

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
  precipProb: number;
}

interface WeatherCardProps {
  land: string;
  useGps: boolean;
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
  if (code <= 48) return <Cloud className="w-5 h-5 text-gray-300" />;
  if (code <= 57) return <CloudRain className="w-5 h-5 text-blue-500" />;
  if (code <= 77) return <Snowflake className="w-5 h-5 text-blue-300" />;
  if (code <= 86) return <CloudRain className="w-5 h-5 text-blue-400" />;
  return <CloudRain className="w-5 h-5 text-yellow-600" />;
}

function formatDate(isoDate: string): string {
  const d = new Date(isoDate + 'T00:00:00');
  const options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
  return d.toLocaleDateString('nl-NL', options);
}

/* ---------- Eén weerkaart per land ---------- */
function WeatherCard({ land, useGps }: WeatherCardProps) {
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
      if (!lat || !lng) {
        try {
          const geoResp = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(land)}&count=1&language=nl&format=json`
          );
          const geoData = await geoResp.json();
          if (geoData.results?.[0]) {
            lat = geoData.results[0].latitude;
            lng = geoData.results[0].longitude;
            if (mounted) setLocatieBron('land');
          } else {
            throw new Error('Geen locatie gevonden');
          }
        } catch (e) {
          if (mounted) {
            setError('Kon locatie niet bepalen');
            setLoading(false);
          }
          return;
        }
      }

      // 3. Haal weer op via Open-Meteo
      if (!lat || !lng) {
        if (mounted) setError('Kon locatie niet bepalen');
        if (mounted) setLoading(false);
        return;
      }
      try {
        const resp = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_probability_sum&timezone=auto&forecast_days=15`
        );
        const data = await resp.json();

        if (!mounted) return;

        setWeather({
          temperature: Math.round(data.current_weather.temperature),
          windspeed: Math.round(data.current_weather.windspeed),
          weathercode: data.current_weather.weathercode,
          time: data.current_weather.time,
        });

        setForecast(
          data.daily.time.map((date: string, i: number) => ({
            date,
            tempMax: Math.round(data.daily.temperature_2m_max[i]),
            tempMin: Math.round(data.daily.temperature_2m_min[i]),
            weathercode: data.daily.weathercode[i],
            precipProb: data.daily.precipitation_probability_sum[i] || 0,
          }))
        );
        setError(null);
      } catch (e) {
        if (mounted) setError('Kon weerdata niet ophalen');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchWeather();
    return () => {
      mounted = false;
    };
  }, [land, useGps]);

  if (loading) {
    return (
      <div className="bg-[#0E2931] rounded-3xl p-4 border border-white/10 shadow-xl flex items-center gap-3 animate-pulse">
        <Compass className="w-5 h-5 text-[#0B7A7B] animate-spin" />
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold text-white">Weer ophalen...</p>
          <p className="text-[10px] text-gray-400">{land}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#0E2931] rounded-3xl p-4 border border-rose-200/50 shadow-xl flex items-center gap-3">
        <div className="w-5 h-5 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
          <span className="text-xs">⚠️</span>
        </div>
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold text-white">Weer niet beschikbaar</p>
          <p className="text-[10px] text-gray-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!weather) return null;

  const vandaag = forecast[0];

  return (
    <div className="bg-[#0E2931] rounded-3xl p-4 border border-white/10 shadow-xl flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-full bg-[#0B7A7B] flex items-center justify-center shrink-0">
            <Compass className="w-3 h-3 text-white" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold text-[#D6A23A] uppercase tracking-wider">
              {locatieBron === 'gps' ? 'Jouw live weer' : `Weer ${land}`}
            </p>
            <p className="text-[9px] text-gray-300">{weather.temperature}°C • {weatherCodeToLabel(weather.weathercode)}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-black text-white">{weather.temperature}°</p>
          <p className="text-[9px] text-gray-400">{weather.windspeed} km/h wind</p>
        </div>
      </div>

      {/* Grote icoon + temperatuur */}
      <div className="flex items-center justify-between gap-2 bg-[#0B2735]/40 rounded-2xl p-2.5 border border-white/10">
        <div className="text-center flex-1">
          <div className="text-2xl font-black text-white">{weatherCodeToIcon(weather.weathercode)}</div>
          <p className="text-[9px] font-bold text-gray-300 uppercase">{weatherCodeToLabel(weather.weathercode)}</p>
        </div>
        <div className="flex items-center gap-1.5 text-right">
          <div className="text-center">
            <p className="text-sm font-bold text-white">{vandaag?.tempMax}°</p>
            <p className="text-[9px] text-gray-400">Max</p>
          </div>
          <div className="w-px h-3 bg-white/20" />
          <div className="text-center">
            <p className="text-sm font-bold text-white">{vandaag?.tempMin}°</p>
            <p className="text-[9px] text-gray-400">Min</p>
          </div>
          {vandaag?.precipProb && vandaag.precipProb > 0 && (
            <div className="w-px h-3 bg-white/20" />
          )}
          {vandaag?.precipProb && vandaag.precipProb > 0 && (
            <div className="text-center">
              <p className="text-sm font-bold text-blue-300">{vandaag.precipProb}%</p>
              <p className="text-[9px] text-gray-400">neerslag</p>
            </div>
          )}
        </div>
      </div>

      {/* 15-daagse voorspelling */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <p className="text-[9px] font-extrabold text-[#D6A23A] uppercase tracking-wider">15-daagse voorspelling</p>
          <span className="text-[9px] text-gray-400">{forecast.length} dagen</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-1">
          {forecast.map((dag, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5 px-1 py-1 rounded-xl border border-white/10 bg-[#0B2735]/30 hover:bg-[#0B2735]/50 transition cursor-pointer group">
              <p className="text-[9px] font-bold text-gray-200">{formatDate(dag.date)}</p>
              <div className="text-[9px]">{weatherCodeToIcon(dag.weathercode)}</div>
              <p className="text-[9px] font-extrabold text-white">{dag.tempMax}°</p>
              <p className="text-[8px] text-gray-400">{dag.tempMin}°</p>
              {dag.precipProb > 0 && (
                <p className="text-[8px] text-blue-300 font-bold">{dag.precipProb}%</p>
              )}
            </div>
          ))}
        </div>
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
