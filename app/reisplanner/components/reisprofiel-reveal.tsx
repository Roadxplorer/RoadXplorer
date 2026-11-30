'use client';

import React, { useEffect, useState } from 'react';
import { Users, Calendar, MapPin, Van, Sparkles, Check } from 'lucide-react';

interface ReisProfielRevealProps {
  profiel: any;
  onComplete: () => void;
}

const STAP_TIMING = {
  personen: 0,
  datums: 1600,
  kaart: 3200,
  camper: 5200,
  klaar: 7200,
  einde: 9000,
};

export default function ReisProfielReveal({ profiel, onComplete }: ReisProfielRevealProps) {
  const [fase, setFase] = useState(0);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setFase(1), STAP_TIMING.datums));
    timers.push(setTimeout(() => setFase(2), STAP_TIMING.kaart));
    timers.push(setTimeout(() => setFase(3), STAP_TIMING.camper));
    timers.push(setTimeout(() => setFase(4), STAP_TIMING.klaar));
    timers.push(setTimeout(() => onComplete(), STAP_TIMING.einde));
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  const personen = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);
  const bestemming = profiel.bestemming || 'Noorwegen';
  const vertrek = profiel.vertrekLocatie || 'Nederland';
  const datums = profiel.startDatum
    ? `${profiel.startDatum}${profiel.eindDatum ? ` → ${profiel.eindDatum}` : ''}`
    : 'Datums gekozen';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B2735] via-[#0A3A44] to-[#054849]">
      {/* Achtergrond glow */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-[#0B7A7B] blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-[#D6A23A] blur-[120px]" />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-8 px-6 max-w-lg w-full">
        {/* Titel */}
        <div className={`flex items-center gap-2 transition-all duration-700 ${fase >= 0 ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}>
          <Sparkles className="w-5 h-5 text-[#D6A23A]" />
          <span className="text-white/80 text-xs font-extrabold uppercase tracking-widest">Jouw Reisprofiel</span>
        </div>

        {/* 1. Personen */}
        <div className={`reveal-item ${fase >= 0 ? 'reveal-show' : ''}`}>
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl px-8 py-5 shadow-2xl">
            <div className="flex -space-x-3">
              {Array.from({ length: Math.min(personen, 4) }).map((_, i) => (
                <div key={i} className="w-10 h-10 rounded-full bg-gradient-to-br from-[#D6A23A] to-[#B8892F] border-2 border-white/20 flex items-center justify-center shadow-lg reveal-person" style={{ animationDelay: `${i * 120}ms` }}>
                  <Users className="w-4 h-4 text-[#0B2735]" />
                </div>
              ))}
            </div>
            <div>
              <p className="text-white font-extrabold text-2xl leading-none count-up">{personen}</p>
              <p className="text-white/60 text-[11px] font-bold mt-1">{personen === 1 ? 'persoon' : 'personen'} aan boord</p>
            </div>
          </div>
        </div>

        {/* 2. Datums */}
        <div className={`reveal-item ${fase >= 1 ? 'reveal-show' : ''}`}>
          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-6 py-3.5 shadow-xl">
            <Calendar className="w-5 h-5 text-[#0B7A7B]" />
            <span className="text-white font-bold text-sm">{datums}</span>
          </div>
        </div>

        {/* 3. Kaart met route */}
        <div className={`reveal-map ${fase >= 2 ? 'reveal-map-show' : ''}`}>
          <svg viewBox="0 0 400 220" className="w-full h-auto">
            <defs>
              <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0B7A7B" />
                <stop offset="100%" stopColor="#D6A23A" />
              </linearGradient>
            </defs>
            {/* Gestileerde landmassa */}
            <path d="M40,120 Q90,60 160,80 Q230,50 300,90 Q360,110 340,160 Q260,190 180,170 Q100,190 60,150 Z" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            {/* Route lijn */}
            <path id="routePath" d="M90,150 Q180,90 300,110" fill="none" stroke="url(#routeGrad)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1000" strokeDashoffset="1000" className={fase >= 2 ? 'route-draw' : ''} />
            {/* Vertrek punt */}
            <circle cx="90" cy="150" r="6" fill="#0B7A7B" className={fase >= 2 ? 'map-pop' : 'opacity-0'} />
            {/* Bestemming punt */}
            <circle cx="300" cy="110" r="6" fill="#D6A23A" className={fase >= 2 ? 'map-pop' : 'opacity-0'} style={{ animationDelay: '1200ms' }} />
            {/* Camper die over de route rijdt */}
            {fase >= 3 && (
              <g>
                <foreignObject x="-12" y="-12" width="24" height="24">
                  <div className="w-6 h-6 rounded-md bg-white flex items-center justify-center shadow-lg">
                    <Van className="w-4 h-4 text-[#0B7A7B]" />
                  </div>
                </foreignObject>
                <animateMotion dur="2s" repeatCount="1" fill="freeze" rotate="auto">
                  <mpath href="#routePath" />
                </animateMotion>
              </g>
            )}
          </svg>
          <div className="flex items-center justify-between mt-2 px-2">
            <span className="text-white/70 text-[10px] font-bold flex items-center gap-1"><MapPin className="w-3 h-3" />{vertrek}</span>
            <span className="text-white/70 text-[10px] font-bold flex items-center gap-1">{bestemming}<MapPin className="w-3 h-3 text-[#D6A23A]" /></span>
          </div>
        </div>

        {/* 4. Voertuig */}
        <div className={`reveal-item ${fase >= 3 ? 'reveal-show' : ''}`}>
          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-6 py-3.5 shadow-xl">
            <Van className="w-5 h-5 text-[#D6A23A]" />
            <span className="text-white font-bold text-sm">{profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Jouw voertuig'}</span>
          </div>
        </div>

        {/* 5. Klaar */}
        <div className={`flex items-center gap-2 transition-all duration-700 ${fase >= 4 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg">
            <Check className="w-5 h-5 text-white" />
          </div>
          <span className="text-white font-extrabold text-lg">Jouw reis staat klaar!</span>
        </div>
      </div>
    </div>
  );
}