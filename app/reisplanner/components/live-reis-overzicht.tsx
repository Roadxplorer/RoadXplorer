'use client';

import React from 'react';
import { Users, Calendar, MapPin, Van, Check, Sparkles } from 'lucide-react';

interface LiveReisOverzichtProps {
  profiel: any;
  displayVertrek?: string;
  displayBestemming?: string;
}

export default function LiveReisOverzicht({ profiel, displayVertrek, displayBestemming }: LiveReisOverzichtProps) {
  const heeftGezelschap = Boolean(profiel.gezelschap && profiel.gezelschap.trim() !== '');
  const personen = (Number(profiel.aantalPersonen) || 0) + (Number(profiel.aantalKinderen) || 0);
  const vertrek = displayVertrek || profiel.vertrekLocatie || 'Vertrek';
  const bestemming = displayBestemming || profiel.bestemming || 'Bestemming';
  const heeftRoute = Boolean(displayVertrek && displayBestemming);
  const datums = profiel.totaalNachten > 0
    ? `${profiel.startDatum} → ${profiel.eindDatum} · ${profiel.totaalNachten} nachten`
    : profiel.startDatum || 'Datums nog te kiezen';
  const voertuig = profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Voertuig nog te kiezen';

  return (
    <div className="relative overflow-hidden rounded-3xl border border-gray-200/90 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B] flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" /> Jouw Reis Overzicht
        </span>
        <span className="text-[10px] bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold px-2.5 py-1 rounded-full">Live</span>
      </div>

      {/* Kaart-sectie */}
      <div className="relative px-2 pb-1">
        <svg viewBox="0 0 360 200" className="w-full h-auto">
          <defs>
            <linearGradient id="liveRouteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0B7A7B" />
              <stop offset="100%" stopColor="#D6A23A" />
            </linearGradient>
          </defs>
          {/* Landmassa */}
          <path className="lo-land" d="M30,110 Q80,55 150,75 Q220,45 290,85 Q345,105 325,150 Q250,180 170,160 Q90,180 50,140 Z" fill="rgba(11,122,123,0.06)" stroke="rgba(11,122,123,0.15)" strokeWidth="1.5" />
          {/* Route */}
          {heeftRoute && (
            <path id="liveRoutePath" d="M80,140 Q170,80 285,105" fill="none" stroke="url(#liveRouteGrad)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1000" strokeDashoffset="1000" className="lo-route" />
          )}
          {/* Vertrek marker */}
          <circle cx="80" cy="140" r="6" fill="#0B7A7B" className="lo-marker" />
          {/* Bestemming marker */}
          <circle cx="285" cy="105" r="6" fill="#D6A23A" className="lo-marker lo-marker-dest" />
          {/* Camper over route */}
          {heeftRoute && (
            <g>
              <foreignObject x="-11" y="-11" width="22" height="22">
                <div className="w-[22px] h-[22px] rounded-md bg-white flex items-center justify-center shadow-md border border-gray-100">
                  <Van className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
              </foreignObject>
              <animateMotion dur="2.2s" begin="1.6s" fill="freeze" rotate="auto">
                <mpath href="#liveRoutePath" />
              </animateMotion>
            </g>
          )}
        </svg>
        {/* Labels onder kaart */}
        <div className="flex items-center justify-between px-3 -mt-1 pb-2">
          <span className="lo-label text-[10px] font-bold text-gray-600 flex items-center gap-1"><MapPin className="w-3 h-3 text-[#0B7A7B]" />{vertrek}</span>
          <span className="lo-label lo-label-dest text-[10px] font-bold text-gray-600 flex items-center gap-1">{bestemming}<MapPin className="w-3 h-3 text-[#D6A23A]" /></span>
        </div>
      </div>

      {/* Trip details chips */}
      <div className="px-4 pb-5 space-y-2">
        <div className="lo-chip lo-chip-1 flex items-center gap-3 bg-[#F8FAFB] rounded-2xl px-3.5 py-2.5 border border-gray-100">
          <Users className="w-4 h-4 text-[#0B7A7B]" />
          <span className="text-xs font-bold text-[#0B2735]">{heeftGezelschap ? `${personen} ${personen === 1 ? 'persoon' : 'personen'}${profiel.huisdierenMee ? ' · 🐾' : ''}` : 'Personen nog te kiezen'}</span>
        </div>
        <div className="lo-chip lo-chip-2 flex items-center gap-3 bg-[#F8FAFB] rounded-2xl px-3.5 py-2.5 border border-gray-100">
          <Calendar className="w-4 h-4 text-[#0B7A7B]" />
          <span className="text-xs font-bold text-[#0B2735] truncate">{datums}</span>
        </div>
        <div className="lo-chip lo-chip-3 flex items-center gap-3 bg-[#F8FAFB] rounded-2xl px-3.5 py-2.5 border border-gray-100">
          <Van className="w-4 h-4 text-[#D6A23A]" />
          <span className="text-xs font-bold text-[#0B2735] truncate">{voertuig}</span>
        </div>
        {heeftRoute && (
          <div className="lo-chip lo-chip-4 flex items-center gap-2 pt-1">
            <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
              <Check className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-extrabold text-emerald-600">Route uitgestippeld</span>
          </div>
        )}
      </div>
    </div>
  );
}