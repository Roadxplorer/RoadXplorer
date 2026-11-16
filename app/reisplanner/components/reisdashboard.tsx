'use client';

import React from 'react';
import { Sparkles, MapPin, Calendar, Van, Tent, Backpack, CheckCircle2, Plus, ArrowRight, Sun, FileText, Settings, Heart } from 'lucide-react';
import InteractieveKaart from './interactievekaart';

interface ReisDashboardProps {
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  setStap: (stap: any) => void;
  displayVertrek: string;
  displayBestemming: string;
  getGekozenVoertuigLabel: () => string;
  voegDagToe: () => void;
  verwijderDag: (idx: number) => void;
  setActieveDagDetail: (dag: any) => void;
  genereerVolledigeDagPlanning: () => Promise<void>;
}

export default function ReisDashboard({
  profiel,
  setProfiel,
  setStap,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  setActieveDagDetail,
  genereerVolledigeDagPlanning,
}: ReisDashboardProps) {
  const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 space-y-8 animate-fadeIn">
      
      {/* HERO BANNER MET FOTO EN TITEL */}
      <div className="relative rounded-3xl overflow-hidden shadow-xl bg-[#0B2735] text-white p-6 sm:p-10 border border-white/10">
        <div className="absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: `url('/homepage background.webp')` }}></div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B2735] via-[#0B2735]/80 to-transparent"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-3 py-1 rounded-full inline-flex items-center gap-1.5 shadow">
              <Sparkles className="w-3 h-3" /> Mijn Reisdossier
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">Mijn Reis: {displayBestemming}</h2>
            <p className="text-xs sm:text-sm text-gray-200 max-w-xl">Alles op één plek. Van droom tot avontuur. Hier vind je al je plannen, boeking en inspiratie voor een onvergetelijke trip.</p>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setStap('gezelschap')} 
              className="bg-white/10 hover:bg-white/20 text-white font-extrabold px-4 py-3 rounded-2xl text-xs backdrop-blur-md border border-white/20 transition flex items-center gap-2"
            >
              <Settings className="w-4 h-4" /> Instellingen wijzigen
            </button>
            <button 
              onClick={() => window.print()} 
              className="bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold px-5 py-3 rounded-2xl text-xs shadow-lg transition flex items-center gap-2"
            >
              <span>Reis delen</span> <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* TOP SUMMARY CARDS (Reis, Voertuig, Campings, Uitrusting, Voortgang) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        {/* Card 1: Reis */}
        <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-[#0B7A7B] flex items-center justify-center font-bold">🌍</div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase">Reisbestemming</p>
              <p className="font-extrabold text-sm text-[#0B2735]">{displayBestemming}</p>
            </div>
          </div>
          <p className="text-[11px] text-gray-500">{profiel.startDatum} t/m {profiel.eindDatum} ({profiel.totaalNachten} nachten)</p>
          <button onClick={() => setStap('datums')} className="text-xs font-extrabold text-[#0B7A7B] hover:underline flex items-center gap-1 pt-1">
            Bekijk datums &rarr;
          </button>
        </div>

        {/* Card 2: Voertuig */}
        <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-[#D6A23A] flex items-center justify-center font-bold">🚐</div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase">Vervoermiddel</p>
              <p className="font-extrabold text-sm text-[#0B2735] truncate max-w-[150px]">{getGekozenVoertuigLabel()}</p>
            </div>
          </div>
          <p className="text-[11px] text-gray-500">Gezelschap: {totaalReizigers} pers.</p>
          <button onClick={() => setStap('voertuig_keuze')} className="text-xs font-extrabold text-[#0B7A7B] hover:underline flex items-center gap-1 pt-1">
            Bekijk voertuig &rarr;
          </button>
        </div>

        {/* Card 3: Campings */}
        <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">🏕️</div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase">Overnachtingen</p>
              <p className="font-extrabold text-sm text-[#0B2735]">{profiel.dagPlanningsLijst.length} campings</p>
            </div>
          </div>
          <p className="text-[11px] text-gray-500">ACSI Geverifieerd</p>
          <span className="text-xs font-extrabold text-emerald-700 flex items-center gap-1 pt-1">
            Geselecteerd ✓
          </span>
        </div>

        {/* Card 4: Uitrusting */}
        <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">🎒</div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase">Uitrusting</p>
              <p className="font-extrabold text-sm text-[#0B2735]">Pakket - Gezin</p>
            </div>
          </div>
          <p className="text-[11px] text-gray-500">Compleet gereserveerd</p>
          <span className="text-xs font-extrabold text-emerald-700 flex items-center gap-1 pt-1">
            Gereed ✓
          </span>
        </div>

        {/* Card 5: Voortgangsring */}
        <div className="bg-[#0B2735] text-white p-4 rounded-3xl shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-teal-300 uppercase">Reis gereed</p>
            <p className="text-xs text-gray-300">Voertuig, route &amp; campings gekoppeld</p>
            <span className="text-[11px] bg-emerald-500/20 text-emerald-300 font-extrabold px-2 py-0.5 rounded-full inline-block mt-1">
              85% Gereed
            </span>
          </div>
          <div className="w-14 h-14 rounded-full bg-[#0B7A7B] flex items-center justify-center font-black text-lg shadow-inner border-2 border-white/20">
            85%
          </div>
        </div>

      </div>

      {/* DRIEKOLOMMS MIDDEN SECTIE: DAGPLANNING | KAART | REX & WIDGETS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* KOLOM 1 (Linker 4 cols): DAGPLANNING LIJST */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h3 className="font-extrabold text-base text-[#0B2735]">Dagplanning</h3>
              <p className="text-[11px] text-gray-500">{profiel.dagPlanningsLijst.length} etappes uitgestippeld</p>
            </div>
            <button 
              onClick={voegDagToe}
              className="w-8 h-8 rounded-full bg-[#0B7A7B]/10 hover:bg-[#0B7A7B]/20 text-[#0B7A7B] flex items-center justify-center font-bold text-sm transition"
              title="Dag toevoegen"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {profiel.dagPlanningsLijst.map((dag: any, index: number) => (
              <div 
                key={index} 
                onClick={() => setActieveDagDetail(dag)}
                className="bg-[#F4F6F7] hover:bg-teal-50/50 border border-gray-200 rounded-2xl p-3.5 transition cursor-pointer flex items-center justify-between group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#0B2735] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    {index + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="font-extrabold text-xs text-[#0B2735] truncate">{dag.dagNr}: {dag.titel}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">{dag.rijAfstandKm || 150} km • {dag.rijUren || 2.5} uur rijden</p>
                  </div>
                </div>
                <span className="text-xs text-[#0B7A7B] font-bold group-hover:translate-x-1 transition">&rarr;</span>
              </div>
            ))}
          </div>

          <button 
            onClick={() => setStap('overzicht_afronding')}
            className="w-full bg-[#0B2735] hover:bg-[#0B7A7B] text-white font-extrabold py-3 rounded-2xl text-xs shadow transition text-center block"
          >
            Volledige dagplanning bekijken &rarr;
          </button>
        </div>

        {/* KOLOM 2 (Middel 5 cols): INTERACTIEVE KAART */}
        <div className="lg:col-span-5 space-y-6">
          <InteractieveKaart 
            vertrek={displayVertrek}
            bestemming={displayBestemming}
            dagLijst={profiel.dagPlanningsLijst}
            bezienswaardigheden={profiel.interessanteBezienswaardighedenKaart || []}
          />
        </div>

        {/* KOLOM 3 (Rechter 3 cols): REX ASSISTENT & WIDGETS */}
        <div className="lg:col-span-3 space-y-5">
          
          {/* ReX Widget */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-gray-100 pb-3">
              <div className="w-10 h-10 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-lg shadow">🤖</div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-extrabold text-sm text-[#0B2735]">ReX</h4>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                </div>
                <p className="text-[10px] text-gray-400">Jouw AI-Roadtrip-Expert</p>
              </div>
            </div>

            <div className="bg-[#F4F6F7] p-3 rounded-2xl text-xs text-[#0B2735] leading-relaxed">
              <p>Hoi {profiel.username}! 👋 Jullie reis naar {displayBestemming} ziet er fantastisch uit met jullie {getGekozenVoertuigLabel()}. Wil je nog iets aanpassen of heb je tips nodig voor onderweg?</p>
            </div>

            <div className="space-y-2">
              <button onClick={() => setStap('tempo_budget')} className="w-full bg-gray-100 hover:bg-gray-200 text-[#0B2735] text-xs font-bold py-2.5 px-3 rounded-xl transition text-left flex items-center justify-between">
                <span>⚙️ Pas reistempo aan</span> &rarr;
              </button>
              <button onClick={() => setStap('route_voorstellen')} className="w-full bg-gray-100 hover:bg-gray-200 text-[#0B2735] text-xs font-bold py-2.5 px-3 rounded-xl transition text-left flex items-center justify-between">
                <span>🗺️ Kies andere route-stijl</span> &rarr;
              </button>
            </div>
          </div>

          {/* Weer op bestemming widget */}
          <div className="bg-gradient-to-br from-amber-500 to-amber-600 rounded-3xl p-5 text-white shadow-md space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-black/20 px-2.5 py-1 rounded-full">Weerbericht</span>
              <Sun className="w-6 h-6 animate-spin-slow text-yellow-200" />
            </div>
            <div>
              <p className="text-xs text-amber-100">Weer op je bestemming ({displayBestemming})</p>
              <p className="text-2xl font-black mt-0.5">22°C • Zonnig ☀️</p>
            </div>
          </div>

          {/* Notities widget */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <span className="text-xs font-extrabold text-[#0B2735] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#0B7A7B]" /> Notities
              </span>
              <button onClick={() => {
                const notitie = prompt('Voeg een persoonlijke notitie toe:');
                if (notitie) setProfiel((p: any) => ({ ...p, notities: (p.notities ? p.notities + '\n' : '') + notitie }));
              }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline">
                + Toevoegen
              </button>
            </div>
            <div className="text-xs text-gray-600 space-y-1">
              <p className="font-bold text-gray-700">Niet vergeten:</p>
              <p>• Geldige paspoorten &amp; autopapieren</p>
              <p>• ACSI CampingCard meenemen</p>
              {profiel.notities && <p className="whitespace-pre-line text-[#0B7A7B] font-bold pt-1">{profiel.notities}</p>}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}