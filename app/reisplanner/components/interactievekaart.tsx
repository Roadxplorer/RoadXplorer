'use client';

import React, { useState } from 'react';
import { Compass, ZoomIn, ZoomOut, CheckCircle2 } from 'lucide-react';

interface InteractieveKaartProps {
  vertrek: string;
  bestemming: string;
  dagLijst: any[];
  bezienswaardigheden: any[];
}

export default function InteractieveKaart({ vertrek, bestemming, dagLijst }: InteractieveKaartProps) {
  const [zoom, setZoom] = useState(1);
  const [actieveLaag, setActieveLaag] = useState<'alles' | 'campings' | 'hotspots'>('alles');

  return (
    <div className="bg-[#0B2735] rounded-3xl border border-[#0B7A7B]/40 shadow-2xl p-6 text-white space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0B7A7B] flex items-center justify-center shadow">
            <Compass className="w-5 h-5 text-white animate-spin-slow" />
          </div>
          <div>
            <h3 className="font-extrabold text-base tracking-wide">Live Route-Navigator &amp; Kaart</h3>
            <p className="text-[11px] text-gray-300">Van {vertrek || 'Start'} naar {bestemming || 'Bestemming'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-white/10 p-1 rounded-xl flex items-center gap-1 text-xs">
            <button onClick={() => setActieveLaag('alles')} className={`px-2.5 py-1 rounded-lg font-bold transition ${actieveLaag === 'alles' ? 'bg-[#0B7A7B] text-white' : 'text-gray-300 hover:text-white'}`}>Alles</button>
            <button onClick={() => setActieveLaag('campings')} className={`px-2.5 py-1 rounded-lg font-bold transition ${actieveLaag === 'campings' ? 'bg-[#0B7A7B] text-white' : 'text-gray-300 hover:text-white'}`}>Campings</button>
            <button onClick={() => setActieveLaag('hotspots')} className={`px-2.5 py-1 rounded-lg font-bold transition ${actieveLaag === 'hotspots' ? 'bg-[#0B7A7B] text-white' : 'text-gray-300 hover:text-white'}`}>Hotspots</button>
          </div>
          <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
            <button onClick={() => setZoom(z => Math.max(z - 0.2, 0.8))} className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/20 flex items-center justify-center font-bold"><ZoomOut className="w-3.5 h-3.5" /></button>
            <button onClick={() => setZoom(z => Math.min(z + 0.2, 1.6))} className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/20 flex items-center justify-center font-bold"><ZoomIn className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      <div className="relative w-full h-[340px] bg-gradient-to-br from-[#071922] via-[#0B2735] to-[#113848] rounded-2xl border border-white/10 overflow-hidden flex items-center justify-center shadow-inner" style={{ transform: `scale(${zoom})`, transition: 'transform 0.3s ease' }}>
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#0B7A7B_1px,transparent_1px)] [background-size:24px_24px]"></div>

        <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <path d="M 80 260 Q 240 80 440 180 T 780 120" fill="none" stroke="#0B7A7B" strokeWidth="4" strokeDasharray="8 6" className="animate-pulse" />
          <path d="M 80 260 Q 240 80 440 180 T 780 120" fill="none" stroke="#D6A23A" strokeWidth="2" opacity="0.6" />
        </svg>

        <div className="absolute left-[10%] bottom-[20%] flex flex-col items-center group cursor-pointer">
          <div className="w-10 h-10 rounded-2xl bg-[#D6A23A] text-[#0B2735] font-extrabold flex items-center justify-center shadow-lg border-2 border-white">
            📍
          </div>
          <span className="bg-[#0B2735]/90 border border-white/20 px-2.5 py-1 rounded-full text-[10px] font-extrabold mt-1 text-white shadow">
            {vertrek || 'Start'}
          </span>
        </div>

        {(actieveLaag === 'alles' || actieveLaag === 'campings') && dagLijst.map((dag, idx) => {
          if (!dag.acsiCamping) return null;
          const posLeft = 25 + (idx * (50 / Math.max(dagLijst.length, 1)));
          const posTop = 35 + ((idx % 2 === 0 ? -1 : 1) * 20);
          return (
            <div key={idx} style={{ left: `${posLeft}%`, top: `${posTop}%` }} className="absolute flex flex-col items-center group cursor-pointer">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md border-2 border-white text-xs">
                🏕️
              </div>
              <div className="opacity-0 group-hover:opacity-100 transition absolute bottom-10 bg-black/90 text-white text-[10px] px-2 py-1 rounded-lg whitespace-nowrap z-10 border border-white/20">
                {dag.acsiCamping.naam} ({dag.dagNr})
              </div>
            </div>
          );
        })}

        <div className="absolute right-[10%] top-[30%] flex flex-col items-center group cursor-pointer">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white font-extrabold flex items-center justify-center shadow-lg border-2 border-white">
            🏁
          </div>
          <span className="bg-[#0B2735]/90 border border-white/20 px-2.5 py-1 rounded-full text-[10px] font-extrabold mt-1 text-white shadow">
            {bestemming || 'Bestemming'}
          </span>
        </div>

        <div className="absolute bottom-4 left-4 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span className="font-bold text-gray-200">Offline Navigatie Kaart Actief</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[#0B7A7B] inline-block"></span>
          <span className="text-gray-300 font-bold">Hoofdroute ({bestemming})</span>
        </div>
        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block"></span>
          <span className="text-gray-300 font-bold">ACSI Campings</span>
        </div>
        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[#D6A23A] inline-block"></span>
          <span className="text-gray-300 font-bold">Start &amp; Finish</span>
        </div>
        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-teal-300" />
          <span className="text-gray-300 font-bold">Voertuig-Gecheckt</span>
        </div>
      </div>
    </div>
  );
}