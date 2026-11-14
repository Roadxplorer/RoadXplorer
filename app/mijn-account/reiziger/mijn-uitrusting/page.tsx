'use client';

import React from 'react';
import { Backpack, Check } from 'lucide-react';

export default function MijnUitrustingPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Uitrusting & Paklijst</h1>
          <p className="text-xs text-gray-200">Zorg dat je campervakantie volledig is met de slimme RoadXplorer paklijst.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Essentiële Camper Paklijst</h3>
        <div className="space-y-2 text-xs">
          <label className="flex items-center space-x-3 p-3 bg-sand/40 rounded-xl cursor-pointer">
            <input type="checkbox" defaultChecked className="rounded text-teal focus:ring-teal" />
            <span className="font-semibold text-navy">Rijbewis & Voertuigpapieren</span>
          </label>
          <label className="flex items-center space-x-3 p-3 bg-sand/40 rounded-xl cursor-pointer">
            <input type="checkbox" defaultChecked className="rounded text-teal focus:ring-teal" />
            <span className="font-semibold text-navy">Stroomkabel & CEE-adapter</span>
          </label>
          <label className="flex items-center space-x-3 p-3 bg-sand/40 rounded-xl cursor-pointer">
            <input type="checkbox" className="rounded text-teal focus:ring-teal" />
            <span className="font-semibold text-navy">Oprijblokken voor niveau</span>
          </label>
          <label className="flex items-center space-x-3 p-3 bg-sand/40 rounded-xl cursor-pointer">
            <input type="checkbox" className="rounded text-teal focus:ring-teal" />
            <span className="font-semibold text-navy">Beddengoed & Handdoeken</span>
          </label>
        </div>
      </div>
    </div>
  );
}