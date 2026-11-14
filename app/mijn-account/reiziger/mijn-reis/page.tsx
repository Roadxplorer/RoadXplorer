'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { Compass, FileText, Download, Calendar } from 'lucide-react';

// Dynamisch importeren van de InteractiveMap om SSR (Server-Side Rendering) crashes met Leaflet te voorkomen
const InteractiveMap = dynamic(() => import('../../InteractiveMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[400px] w-full bg-slate-100 animate-pulse rounded-2xl flex items-center justify-center text-gray-400 text-xs">
      Kaart wordt geladen...
    </div>
  ),
});

export default function MijnReisPage() {
  return (
    <div className="space-y-6">
      {/* Banner / Header */}
      <div className="relative rounded-3xl overflow-hidden bg-navy text-white p-6 md:p-8 shadow-sm">
        <div className="absolute inset-0 opacity-20 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="relative z-10">
          <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2">
            <Compass className="w-7 h-7 text-teal" /> Mijn Reis & Route
          </h1>
          <p className="text-xs md:text-sm text-gray-300 mt-1">
            Volg je actieve reisschema, interactieve kaart, campings en persoonlijke reisplanner via ReX.
          </p>
        </div>
      </div>

      {/* Grid Layout voor Kaart en Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Interactieve Reiskaart (neemt 2 kolommen in) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-sm border border-navy/10 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold text-navy uppercase tracking-wider">Interactieve Reiskaart</h2>
            <span className="text-xs text-teal font-semibold cursor-pointer hover:underline">Route optimaliseren</span>
          </div>
          
          <div className="h-[450px] w-full rounded-2xl overflow-hidden border border-navy/10 relative z-0">
            <InteractiveMap />
          </div>
        </div>

        {/* Rechter kolom: Status en Documenten */}
        <div className="space-y-6">
          
          {/* Reisstatus */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-navy/10 space-y-3">
            <h2 className="text-sm font-bold text-navy uppercase tracking-wider">Reisstatus</h2>
            <div className="bg-sand/60 p-4 rounded-2xl border border-navy/5 space-y-1">
              <span className="inline-block px-2.5 py-1 bg-teal/10 text-teal text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                Actieve Trip
              </span>
              <h3 className="font-extrabold text-navy text-sm pt-1">Alpen Panorama Route</h3>
              <p className="text-xs text-gray-500 flex items-center gap-1 pt-0.5">
                <Calendar className="w-3.5 h-3.5 text-teal" /> Start over 12 dagen
              </p>
            </div>
          </div>

          {/* Reisdocumenten */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-navy/10 space-y-3">
            <h2 className="text-sm font-bold text-navy uppercase tracking-wider">Reisdocumenten</h2>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-xl bg-sand/40 border border-navy/5 text-xs">
                <span className="flex items-center gap-2 font-medium text-navy">
                  <FileText className="w-4 h-4 text-teal" /> Boekingsbevestiging.pdf
                </span>
                <button className="text-teal hover:text-navy transition p-1">
                  <Download className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-sand/40 border border-navy/5 text-xs">
                <span className="flex items-center gap-2 font-medium text-navy">
                  <FileText className="w-4 h-4 text-teal" /> Verzekeringspolis.pdf
                </span>
                <button className="text-teal hover:text-navy transition p-1">
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}