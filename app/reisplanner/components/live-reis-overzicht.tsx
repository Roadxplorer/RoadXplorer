'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  Users, Sparkles, Tent, Star, Route, Calendar, Check, MapPin, Van,
} from 'lucide-react';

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

  const routeCoords = useMemo(() => stops.filter((s: { coords: [number, number] | null }) => s.coords).map((s: { coords: [number, number] | null }) => s.coords as [number, number]), [stops]);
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

  const flagUrl = landCode ? `https://flagcdn.com/w80/${landCode.toLowerCase()}.png` : '';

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
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="flex items-center gap-2 mb-1">
            {flagUrl && <img src={flagUrl} alt="" className="w-6 h-4 object-cover rounded-sm shadow" />}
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

      {/* KAART - toont zodra bestemming gekozen (satelliet-optie beschikbaar) */}
      {heeftBestemming && (
        <div className="relative z-10 px-4 pt-3">
          <LiveKaart routeCoords={routeCoords} stops={stops.filter((s: { coords: [number, number] | null }) => s.coords) as any} center={center} zoom={heeftRoute ? 7 : 5} />
        </div>
      )}

      {/* STATISTIEK-KAARTEN */}
      <div className="relative z-10 p-4 grid grid-cols-4 gap-2">
        {[
          { icon: Calendar, val: dagen || '—', label: 'dagen' },
          { icon: Tent, val: campings || '—', label: 'campings' },
          { icon: Route, val: kilometers || '—', label: 'km' },
          { icon: Star, val: highlights || '—', label: 'highlights' },
        ].map((s) => (
          <div key={s.label} className="lo-stat bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl py-2.5 flex flex-col items-center gap-1">
            <s.icon className="w-4 h-4 text-[#D6A23A]" />
            <span className="text-white font-extrabold text-sm leading-none">{s.val}</span>
            <span className="text-white/50 text-[9px] font-bold uppercase">{s.label}</span>
          </div>
        ))}
      </div>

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

      {/* CAMPER die onderaan over de weg rijdt */}
      <div className="relative z-10 h-14 overflow-hidden bg-gradient-to-b from-[#0A3A44] to-[#082A33]">
        {/* Weg */}
        <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#1f2937]">
          <div className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 lo-roadline" style={{ backgroundImage: 'repeating-linear-gradient(90deg, #D6A23A 0 16px, transparent 16px 32px)' }} />
        </div>
        {/* Camper */}
        <div className="absolute bottom-3 lo-camper">
          <Van className="w-8 h-8 text-[#D6A23A] drop-shadow-lg" />
        </div>
      </div>
    </div>
  );
}