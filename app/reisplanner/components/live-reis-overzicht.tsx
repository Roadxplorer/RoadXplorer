'use client';

import React, { useMemo, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  Users, Sparkles, Tent, Star, Route, Calendar, Check, MapPin,
} from 'lucide-react';
import { IMAGE_MAP, getDestinationImage, fallbackImage } from './destination-images';

const LiveKaart = dynamic(() => import('./live-kaart'), { ssr: false });

interface LiveReisOverzichtProps {
  profiel: any;
  displayVertrek?: string;
  displayBestemming?: string;
  backgroundImage?: string;
  landCode?: string;
}

const num = (v: any): number | null => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const pickCoords = (o: any): [number, number] | null => {
  if (!o) return null;
  const lat = num(o.lat ?? o.latitude ?? o.coords?.lat ?? o.coordinaten?.lat);
  const lng = num(o.lng ?? o.lon ?? o.longitude ?? o.coords?.lng ?? o.coordinaten?.lng);
  return lat !== null && lng !== null ? [lat, lng] : null;
};

const COUNTRY_CENTER: Record<string, [number, number]> = {
  NO: [65.0, 11.0], FR: [46.6, 2.4], IT: [42.8, 12.5], ES: [40.0, -3.7], AT: [47.6, 14.1],
  DE: [51.1, 10.4], CH: [46.8, 8.2], HR: [45.1, 15.5], SE: [62.0, 15.0], DK: [56.0, 10.0],
  PT: [39.5, -8.0], BE: [50.6, 4.6], FI: [64.0, 26.0], IS: [65.0, -19.0], IE: [53.2, -8.0],
  PL: [52.0, 19.4], CZ: [49.8, 15.5], HU: [47.2, 19.5], GR: [39.0, 22.0], TR: [39.0, 35.0],
  CA: [56.0, -106.0], US: [39.0, -98.0], BR: [-14.0, -52.0], AR: [-34.0, -64.0], CL: [-33.0, -71.0],
  PE: [-10.0, -76.0], CO: [4.0, -73.0], EC: [-1.5, -78.0], AU: [-25.0, 134.0], NZ: [-41.0, 174.0],
  ZA: [-29.0, 25.0], NA: [-22.0, 17.0], MA: [32.0, -6.0], EG: [26.0, 30.0], KE: [0.0, 38.0],
  TZ: [-6.0, 35.0], BW: [-22.0, 24.0], MW: [-13.0, 34.0], TH: [15.0, 101.0], JP: [36.0, 138.0],
  IN: [22.0, 79.0], VN: [16.0, 108.0], ID: [-2.0, 118.0], MY: [4.0, 102.0], LK: [7.8, 80.7],
  NP: [28.0, 84.0],
};

export default function LiveReisOverzicht({ profiel, displayVertrek, displayBestemming, backgroundImage, landCode }: LiveReisOverzichtProps) {
  const heeftGezelschap = Boolean(profiel.gezelschap && profiel.gezelschap.trim() !== '');
  const vertrek = displayVertrek || profiel.vertrekLocatie || 'Vertrek';
  const heeftBestemming = Boolean((profiel.bestemming && profiel.bestemming.trim() !== '') || (Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 0));
  const bestemming = displayBestemming || profiel.bestemming || 'Bestemming';
  const heeftPeriode = Boolean(profiel.startDatum && profiel.totaalNachten > 0);
  const dagen = profiel.totaalNachten || 0;

  const stops = useMemo(() => {
    const lijst = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    return lijst.map((d: any, i: number) => ({ i, coords: pickCoords(d), naam: d.titel || d.naam || `Dag ${i + 1}` }));
  }, [profiel.dagPlanningsLijst]);

  // Geocode bestemming voor route-lijn vóór generatie
  const [bestemmingCoords, setBestemmingCoords] = useState<[number, number] | null>(null);
  useEffect(() => {
    let cancelled = false;
    const q = (displayBestemming || profiel.bestemming || '').trim();
    if (!q || !heeftBestemming) { setBestemmingCoords(null); return; }
    setBestemmingCoords(null);
    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.[0]) setBestemmingCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [displayBestemming, profiel.bestemming, heeftBestemming]);

  const vertrekCoords: [number, number] | null = (profiel.vertrekLat != null && profiel.vertrekLng != null)
    ? [Number(profiel.vertrekLat), Number(profiel.vertrekLng)]
    : null;

  // Route: dagPlanningsLijst coords, of [vertrek, bestemming] zodra beide bekend
  const routeCoords = useMemo(() => {
    const planned = stops.filter((s: { coords: [number, number] | null }) => s.coords).map((s: { coords: [number, number] | null }) => s.coords as [number, number]);
    if (planned.length >= 2) return planned;
    if (vertrekCoords && bestemmingCoords) return [vertrekCoords, bestemmingCoords];
    return planned;
  }, [stops, vertrekCoords, bestemmingCoords]);
  const heeftRoute = heeftBestemming && routeCoords.length >= 2;

  const campings = heeftBestemming
    ? ((Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length) || (dagen ? Math.max(1, Math.ceil(dagen / 2)) : 0))
    : 0;
  const highlights = (Array.isArray(profiel.interessanteBezienswaardighedenKaart) && profiel.interessanteBezienswaardighedenKaart.length) || 0;
  const kilometers = profiel.totaalKm || profiel.afstandKm || (heeftRoute ? routeCoords.length * 80 : 0);

  const center = (routeCoords[0] || (landCode && COUNTRY_CENTER[landCode]) || [46.8182, 8.2275]) as [number, number];
  const isklaar = heeftRoute || (heeftBestemming && heeftPeriode && heeftGezelschap);

  const checklist = [
    { label: 'Gezelschap', klaar: heeftGezelschap },
    { label: 'Reisperiode', klaar: heeftPeriode },
    { label: 'Bestemming', klaar: heeftBestemming },
    { label: 'Route', klaar: heeftRoute || isklaar },
    { label: 'Reisplan klaar', klaar: isklaar },
  ];

  const timeline = [
    { label: 'Gezelschap', klaar: heeftGezelschap, icon: Users },
    { label: 'Periode', klaar: heeftPeriode, icon: Calendar },
    { label: 'Bestemming', klaar: heeftBestemming, icon: MapPin },
    { label: 'Route', klaar: heeftRoute, icon: Route },
    { label: 'Reisplan klaar', klaar: isklaar, icon: Check },
  ];

  // Gebruik unieke natuur/stedelijke landmark foto ipv vlag
  const destImage = getDestinationImage(bestemming) || (landCode ? IMAGE_MAP[landCode] : null) || fallbackImage(bestemming);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-gray-200/90 bg-[#0B2735] shadow-lg">
      {/* HERO */}
      <div className="relative h-44 w-full overflow-hidden">
        {backgroundImage ? (
          <img src={backgroundImage} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover opacity-50 lo-bgfade lo-herozoom" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B7A7B] to-[#0B2735]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B2735] via-[#0B2735]/40 to-transparent" />
        {/* Zwevende deeltjes */}
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="lo-particle"
            style={{
              left: `${8 + i * 12}%`,
              bottom: '10%',
              width: `${3 + (i % 3)}px`,
              height: `${3 + (i % 3)}px`,
              animationDuration: `${4 + (i % 4)}s`,
              animationDelay: `${i * 0.4}s`,
            }}
          />
        ))}
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="flex items-center gap-2 mb-1">
            {destImage && <img src={destImage} alt="" className="w-6 h-4 object-cover rounded-sm shadow" />}
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-emerald-300 flex items-center gap-1"><Sparkles className="w-2.5 h-2.5" />Jouw Reis Overzicht</span>
          </div>
          <h2 className="text-white font-black text-2xl leading-tight drop-shadow-lg lo-dest-title">
            {heeftBestemming ? bestemming : 'Jouw volgende avontuur'}
          </h2>
          <p className="text-white/70 text-[10px] font-bold mt-0.5">
            {heeftBestemming ? `${vertrek} → ${bestemming} · door ReX samengesteld` : 'Vul je reis in en zie het hier tot leven komen'}
          </p>
        </div>
      </div>

      {/* VOORTGANGSPANEEL */}
      <div className="relative z-10 px-4 pt-3">
        <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-3">
          <p className="text-white/90 text-[11px] font-extrabold flex items-center gap-1.5 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            ReX is je reis aan het bouwen…
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {checklist.map((c, i) => (
              <div key={c.label} className="flex flex-col items-center gap-1">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all duration-500 ${c.klaar ? 'bg-emerald-500 border-emerald-400 scale-100' : 'bg-white/5 border-white/15 scale-90'}`}>
                  {c.klaar ? <Check className="w-3.5 h-3.5 text-white" /> : <span className="text-white/40 text-[9px] font-bold">{i + 1}</span>}
                </div>
                <span className={`text-[8px] font-bold text-center leading-tight ${c.klaar ? 'text-emerald-300' : 'text-white/40'}`}>{c.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KAART - 3D tilt continue beweging */}
      {heeftBestemming && (
        <div className="relative z-10 px-4 pt-3 lo-3dtilt">
          <LiveKaart
            routeCoords={routeCoords}
            stops={stops.filter((s: { coords: [number, number] | null }) => s.coords) as any}
            center={center}
            zoom={heeftRoute ? 7 : 5}
            dagen={dagen}
            highlights={(profiel.interessanteBezienswaardighedenKaart || []).filter((h: any) => pickCoords(h)).map((h: any, i: number) => ({ i, coords: pickCoords(h) as [number, number], naam: h.naam || h.titel || `Highlight ${i + 1}` }))}
          />
        </div>
      )}

      {/* STATISTIEK: dagen */}
      <div className="relative z-10 p-4">
        <div className="lo-stat bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl py-3 flex items-center justify-center gap-2">
          <Calendar className="w-4 h-4 text-[#D6A23A]" />
          <span className="text-white font-extrabold text-base leading-none">{dagen || '—'}</span>
          <span className="text-white/50 text-[10px] font-bold uppercase">dagen</span>
        </div>
      </div>

      {/* REISTEMPO & BUDGET */}
      {(profiel.reisritme || profiel.budgetNiveau || profiel.maxRijUrenHeenreis || profiel.maxRijUrenOpBestemming) ? (
        <div className="relative z-10 px-4 pb-2">
          <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-3 space-y-1.5">
            <p className="text-white/90 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5"><Sparkles className="w-3 h-3 text-[#D6A23A]" />Reistempo &amp; Budget</p>
            <div className="flex flex-wrap gap-1.5">
              {profiel.budgetNiveau && <span className="text-[10px] font-bold text-white bg-[#0B7A7B]/30 border border-[#0B7A7B]/40 rounded-full px-2.5 py-0.5">{profiel.budgetNiveau}</span>}
              {profiel.reisritme && <span className="text-[10px] font-bold text-white bg-emerald-500/20 border border-emerald-400/30 rounded-full px-2.5 py-0.5">{profiel.reisritme}</span>}
              {profiel.maxRijUrenHeenreis ? <span className="text-[10px] font-bold text-white/80 bg-white/5 border border-white/10 rounded-full px-2.5 py-0.5">Heen max {profiel.maxRijUrenHeenreis}u</span> : null}
              {profiel.maxRijUrenOpBestemming ? <span className="text-[10px] font-bold text-white/80 bg-white/5 border border-white/10 rounded-full px-2.5 py-0.5">Lokaal max {profiel.maxRijUrenOpBestemming}u</span> : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* ONDERBALK: tijdlijn */}
      <div className="relative z-10 px-4 pb-4">
        <div className="flex items-center justify-between gap-1">
          {timeline.map((t) => (
            <div key={t.label} className="flex-1 flex flex-col items-center gap-1">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all duration-500 ${t.klaar ? 'bg-emerald-500/20 border-emerald-400/40' : 'bg-white/5 border-white/10'}`}>
                <t.icon className={`w-4 h-4 ${t.klaar ? 'text-emerald-300' : 'text-white/30'}`} />
              </div>
              <span className={`text-[8px] font-bold text-center leading-tight ${t.klaar ? 'text-emerald-300' : 'text-white/30'}`}>{t.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CAMPER die onderaan door het landschap rijdt */}
      <div className="relative z-10 h-24 overflow-hidden bg-gradient-to-b from-[#0A3A44] to-[#082A33]">
        {/* Lucht / wolken */}
        <div className="absolute top-2 left-0 right-0 h-10">
          <div className="lo-cloud lo-cloud-1 absolute top-1 w-10 h-4 bg-white/20 rounded-full blur-[1px]" />
          <div className="lo-cloud lo-cloud-2 absolute top-3 w-14 h-5 bg-white/15 rounded-full blur-[1px]" />
          <div className="lo-sun absolute top-1 right-4 w-6 h-6 rounded-full bg-gradient-to-br from-yellow-300 to-[#D6A23A] shadow-[0_0_16px_4px_rgba(214,162,58,0.5)]" />
        </div>
        {/* Bergen parallax */}
        <svg className="absolute bottom-8 left-0 w-[200%] h-12 lo-mountains-move" viewBox="0 0 800 60" preserveAspectRatio="none">
          <path d="M0,60 L80,20 L140,45 L220,10 L300,50 L380,15 L460,45 L540,20 L620,50 L700,15 L800,45 L800,60 Z" fill="rgba(255,255,255,0.08)" />
        </svg>
        {/* Bomen parallax */}
        <div className="absolute bottom-8 left-0 w-[200%] h-8 lo-trees-move flex items-end gap-6 px-4">
          {Array.from({ length: 16 }).map((_, i) => (
            <div key={i} className="w-3 h-6 bg-emerald-600/40 rounded-t-full shrink-0" style={{ height: `${16 + (i % 3) * 6}px` }} />
          ))}
        </div>
        {/* Weg */}
        <div className="absolute bottom-0 left-0 right-0 h-9 bg-[#1f2937]">
          <div className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 lo-roadline" style={{ backgroundImage: 'repeating-linear-gradient(90deg, #D6A23A 0 16px, transparent 16px 32px)' }} />
        </div>
        {/* Camper met draaiende wielen */}
        <div className="absolute bottom-3 lo-camper">
          <div className="relative lo-camper-bounce">
            {/* Camper body */}
            <div className="relative w-16 h-9 bg-gradient-to-b from-[#D6A23A] to-[#B8892F] rounded-md shadow-lg">
              {/* Dak */}
              <div className="absolute -top-1 left-1 right-1 h-2 bg-[#0B7A7B] rounded-t-md" />
              {/* Raam */}
              <div className="absolute top-1.5 left-2 w-5 h-3 bg-[#0B2735]/70 rounded-sm" />
              <div className="absolute top-1.5 right-2 w-4 h-3 bg-[#0B2735]/70 rounded-sm" />
              {/* Wielen */}
              <div className="lo-wheel absolute -bottom-2 left-2 w-4 h-4 rounded-full bg-[#111827] border-2 border-gray-400 flex items-center justify-center">
                <div className="w-2 h-0.5 bg-gray-400" />
              </div>
              <div className="lo-wheel absolute -bottom-2 right-2 w-4 h-4 rounded-full bg-[#111827] border-2 border-gray-400 flex items-center justify-center">
                <div className="w-2 h-0.5 bg-gray-400" />
              </div>
            </div>
            {/* Uitlaatrook */}
            <div className="lo-smoke absolute -left-2 bottom-1 w-2 h-2 rounded-full bg-white/30" />
          </div>
        </div>
      </div>
    </div>
  );
}