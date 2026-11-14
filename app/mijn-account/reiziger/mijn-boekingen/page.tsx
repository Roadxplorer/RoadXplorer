'use client';

import React from 'react';
import { FileText } from 'lucide-react';

export default function MijnBoekingenPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Boekingen</h1>
          <p className="text-xs text-gray-200">Overzicht van al je huidige en afgeronde camperboekingen.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Boekingshistorie</h3>
        <div className="p-4 rounded-2xl bg-sand/50 border border-gray-200 flex justify-between items-center text-xs">
          <div>
            <span className="font-extrabold text-navy block text-sm">Volkswagen Crafter Luxe Camper</span>
            <span className="text-gray-500">12 juni 2026 - 26 juni 2026</span>
          </div>
          <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg">Bevestigd</span>
        </div>
      </div>
    </div>
  );
}