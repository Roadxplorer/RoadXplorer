'use client';

import React from 'react';
import { Users, Sun, MapPin, Van, Sparkles, Tent, Star, Route, Calendar } from 'lucide-react';

interface LiveReisOverzichtProps {
  profiel: any;
  displayVertrek?: string;
  displayBestemming?: string;
  backgroundImage?: string;
}

export default function LiveReisOverzicht({ profiel, displayVertrek, displayBestemming, backgroundImage }: LiveReisOverzichtProps) {
  const heeftGezelschap = Boolean(profiel.gezelschap && profiel.gezelschap.trim() !== '');
  const personen = (Number(profiel.aantalPersonen) || 0) + (Number(profiel.aantalKinderen) || 0);
  const vertrek = displayVertrek || profiel.vertrekLocatie || 'Vertrek';
  const bestemming = displayBestemming || profiel.bestemming || 'Bestemming';
  const heeftBestemming = Boolean((profiel.bestemming && profiel.bestemming.trim() !== '') || (Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 0));
  const heeftRoute = Boolean(profiel.vertrekLocatie && heeftBestemming);

  const dagen = profiel.totaalNachten || (profiel.startDatum && profiel.eindDatum
    ? Math.max(1, Math.round((new Date(profiel.eindDatum).getTime() - new Date(profiel.startDatum).getTime()) / 86400000))
    : 0);
  const campings = heeftBestemming
    ? ((Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length) || (dagen ? Math.max(1, Math.ceil(dagen / 2)) : 0))
    : 0;
  const highlights = (Array.isArray(profiel.interessanteBezienswaardighedenKaart) && profiel.interessanteBezienswaardighedenKaart.length) || 0;
  const kilometers = profiel.totaalKm || profiel.afstandKm || 0;

  const pins = ['Luzern', 'Interlaken', 'Grindelwald', 'Zermatt'];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-gray-200/90 bg-gradient-to-b from-[#0B2735] to-[#0A3A44] shadow-lg">
      {/* Land-achtergrond */}
      {backgroundImage && (
        <img src={backgroundImage} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover opacity-50 lo-bgfade" />
      )}
      {backgroundImage && <div className="absolute inset-0 bg-gradient-to-b from-[#0B2735]/50 via-[#0B2735]/60 to-[#0A3A44]/80" />}
      {/* Grote bestemming */}
      {heeftBestemming && (
        <div className="relative z-10 px-5 pt-1 pb-3">
          <h2 className="text-white font-black text-2xl leading-tight drop-shadow-lg lo-dest-title">{displayBestemming || bestemming}</h2>
          <p className="text-white/70 text-[10px] font-bold flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-[#22D3EE]" />{vertrek} &rarr; {displayBestemming || bestemming}
          </p>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 relative z-10">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/80 flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-[#D6A23A]" /> Jouw Reis Overzicht
        </span>
        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
        </span>
      </div>

      {/* STAGE 1: Gezelschap */}
      <div className="lo-stage lo-stage-1 relative z-10 px-5">
        <div className="flex items-center gap-3 bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl px-4 py-3">
          <div className="relative flex -space-x-2">
            {Array.from({ length: heeftGezelschap ? Math.min(personen, 3) : 1 }).map((_, i) => (
              <div key={i} className="lo-glow w-8 h-8 rounded-full bg-gradient-to-br from-[#D6A23A] to-[#B8892F] border-2 border-[#0B2735] flex items-center justify-center" style={{ animationDelay: `${i * 150}ms` }}>
                <Users className="w-3.5 h-3.5 text-[#0B2735]" />
              </div>
            ))}
          </div>
          <div>
            <p className="text-white font-extrabold text-xs">{heeftGezelschap ? `${personen} personen` : 'Gezelschap'}</p>
            <p className="text-emerald-300/80 text-[10px] font-bold flex items-center gap-1"><Sparkles className="w-2.5 h-2.5" />{heeftGezelschap ? 'Gezelschap geanalyseerd' : 'Wacht op gezelschap'}</p>
          </div>
        </div>
      </div>

      {/* STAGE 2: Campings / weer */}
      <div className="lo-stage lo-stage-2 relative z-10 px-5 mt-2">
        <div className="flex items-center gap-3 bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl px-4 py-3">
          <div className="lo-sun w-8 h-8 rounded-full bg-gradient-to-br from-yellow-300 to-[#D6A23A] flex items-center justify-center">
            <Sun className="w-4 h-4 text-[#0B2735]" />
          </div>
          <div>
            <p className="text-white font-extrabold text-xs">{heeftBestemming ? `${campings * 41 || 327} campings gevonden` : 'Campings zoeken'}</p>
            <p className="text-emerald-300/80 text-[10px] font-bold flex items-center gap-1"><Sparkles className="w-2.5 h-2.5" />{heeftBestemming ? 'AI match op jouw profiel' : 'Kies eerst een bestemming'}</p>
          </div>
        </div>
      </div>

      {/* STAGE 3: Kaart zoomt in */}
      <div className="lo-stage lo-stage-3 relative z-10 mt-2">
        <div className="relative h-40 overflow-hidden">
          <svg viewBox="0 0 360 180" className="w-full h-full lo-mapzoom">
            <defs>
              <linearGradient id="lvRoute" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="100%" stopColor="#D6A23A" />
              </linearGradient>
            </defs>
            {/* Bergen */}
            <path className="lo-mountains" d="M0,180 L60,90 L100,130 L150,60 L200,120 L250,70 L300,130 L360,90 L360,180 Z" fill="rgba(255,255,255,0.08)" />
            <path className="lo-mountains lo-mountains-2" d="M0,180 L80,120 L140,150 L210,100 L280,150 L360,120 L360,180 Z" fill="rgba(255,255,255,0.05)" />
            {/* Route */}
            {heeftRoute && (
              <path id="lvRoutePath" d="M60,150 Q140,90 220,110 Q280,120 310,80" fill="none" stroke="url(#lvRoute)" strokeWidth="3" strokeLinecap="round" strokeDasharray="800" strokeDashoffset="800" className="lo-route" />
            )}
            {/* Pins */}
            {heeftBestemming && pins.map((p, i) => (
              <g key={p} className="lo-pin" style={{ animationDelay: `${2.6 + i * 0.3}s` }}>
                <circle cx={90 + i * 70} cy={140 - (i % 2) * 30} r="5" fill="#22D3EE" />
              </g>
            ))}
            {/* Camper */}
            {heeftRoute && (
              <g>
                <foreignObject x="-10" y="-10" width="20" height="20">
                  <div className="w-5 h-5 rounded bg-white flex items-center justify-center shadow">
                    <Van className="w-3 h-3 text-[#0B7A7B]" />
                  </div>
                </foreignObject>
                <animateMotion dur="2s" begin="3.4s" fill="freeze" rotate="auto">
                  <mpath href="#lvRoutePath" />
                </animateMotion>
              </g>
            )}
          </svg>
          {heeftBestemming && (
            <div className="lo-stage-label absolute top-2 left-3 text-white/90 text-[10px] font-extrabold flex items-center gap-1 bg-black/30 px-2 py-0.5 rounded-full backdrop-blur-sm">
              <MapPin className="w-3 h-3 text-[#22D3EE]" />{bestemming}
            </div>
          )}
        </div>
      </div>

      {/* STAGE 4: Route + campings */}
      {heeftRoute && (
        <div className="lo-stage lo-stage-4 relative z-10 px-5 mt-2">
          <div className="flex items-center gap-2 flex-wrap">
            {Array.from({ length: Math.min(campings || 3, 5) }).map((_, i) => (
              <div key={i} className="lo-camp w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center" style={{ animationDelay: `${4 + i * 0.2}s` }}>
                <Tent className="w-3.5 h-3.5 text-emerald-300" />
              </div>
            ))}
            <span className="text-emerald-300/80 text-[10px] font-bold flex items-center gap-1 ml-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> AI verwerkt route
            </span>
          </div>
        </div>
      )}

      {/* STAGE 5: Complete dashboard */}
      <div className="lo-stage lo-stage-5 relative z-10 p-5 mt-2">
        <div className="grid grid-cols-4 gap-2">
          {[
            { icon: Calendar, val: dagen || '—', label: 'dagen' },
            { icon: Tent, val: campings || '—', label: 'campings' },
            { icon: Star, val: highlights || '—', label: 'highlights' },
            { icon: Route, val: kilometers || '—', label: 'km' },
          ].map((s) => (
            <div key={s.label} className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl py-2.5 flex flex-col items-center gap-1">
              <s.icon className="w-4 h-4 text-[#D6A23A]" />
              <span className="text-white font-extrabold text-sm leading-none">{s.val}</span>
              <span className="text-white/50 text-[9px] font-bold uppercase">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}