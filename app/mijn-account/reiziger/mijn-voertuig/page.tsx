'use client';

import React from 'react';
import { Car, ShieldCheck, Users, Cog, Fuel } from 'lucide-react';

export default function MijnVoertuigPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Gehuurde Voertuig</h1>
          <p className="text-xs text-gray-200">Alle specificaties, handleidingen en details van je camper voor je aankomende reis.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row gap-6 items-center">
          <div className="w-full md:w-1/3 h-48 rounded-2xl overflow-hidden bg-gray-100">
            <img src="/homepage background.webp" alt="Camper" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 space-y-3">
            <span className="bg-teal/10 text-teal font-bold text-[10px] px-2.5 py-1 rounded-lg">Actieve Boeking</span>
            <h3 className="text-xl font-black text-navy">Volkswagen Crafter Luxe Camper</h3>
            <div className="flex items-center gap-6 text-xs text-gray-600">
              <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-teal" /> 4 personen</span>
              <span className="flex items-center gap-1.5"><Cog className="w-4 h-4 text-teal" /> Automaat</span>
              <span className="flex items-center gap-1.5"><Fuel className="w-4 h-4 text-teal" /> Diesel</span>
            </div>
            <p className="text-xs text-gray-500">Kenteken: G-123-XX • Ophaallocatie: Utrecht</p>
          </div>
        </div>
      </div>
    </div>
  );
}