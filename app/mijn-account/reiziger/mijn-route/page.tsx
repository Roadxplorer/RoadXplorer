'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const InteractiveMap = dynamic(() => import('@/app/mijn-account/InteractiveMap'), { 
  ssr: false,
  loading: () => <div className="h-[480px] bg-sand flex items-center justify-center rounded-3xl text-xs font-semibold text-gray-400">Kaart laden...</div>
});

export default function MijnRoutePage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Route & Etappes</h1>
          <p className="text-xs text-gray-200">Plan je stops, bezichtigingen en campings langs je reisroute.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Route Overzicht</h3>
        <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-inner">
          <InteractiveMap />
        </div>
      </div>
    </div>
  );
}