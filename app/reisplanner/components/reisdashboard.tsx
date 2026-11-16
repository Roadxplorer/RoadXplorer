'use client';

import React, { useState } from 'react';
import { Sparkles, MapPin, Tent, Footprints, Car, Calendar, Plus, Compass, Layers, Navigation } from 'lucide-react';
import DagDetailModal from './dagdetailmodal';

interface ReisDashboardProps {
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  onReset?: () => void;
  setStap?: React.Dispatch<any>;
  [key: string]: any;
}

export default function ReisDashboard({ profiel, setProfiel, onReset, setStap }: ReisDashboardProps) {
  const [geselecteerdeDag, setGeselecteerdeDag] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [gekozenHotspotVoorDag, setGekozenHotspotVoorDag] = useState<string | null>(null);

  const openDagDetail = (dag: any) => {
    setGeselecteerdeDag(dag);
    setIsModalOpen(true);
  };

  const voegHotspotToeAanDag = (hotspotNaam: string, dagNr: string) => {
    const nieuweLijst = profiel.dagPlanningsLijst.map((dag: any) => {
      if (dag.dagNr === dagNr) {
        return {
          ...dag,
          beschrijving: `${dag.beschrijving} [Extra bezocht: ${hotspotNaam}]`
        };
      }
      return dag;
    });

    setProfiel((p: any) => ({ ...p, dagPlanningsLijst: nieuweLijst }));
    setGekozenHotspotVoorDag(null);
    alert(`"${hotspotNaam}" is succesvol ingepland op ${dagNr}!`);
  };

  const handleResetKlik = () => {
    if (onReset) {
      onReset();
    } else if (setStap) {
      setStap('gezelschap');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fadeIn">
      
      {/* Top Header & ReX Intro */}
      <div className="bg-gradient-to-r from-[#0B2735] to-[#123c51] rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 w-80 h-80 bg-[#0B7A7B]/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 space-y-4 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D6A23A] text-[#0B2735] text-xs font-extrabold shadow-sm">
            <Sparkles className="w-3.5 h-3.5" /> {profiel.gekozenRouteOptie || 'Exclusief AI Reisadvies'} voor {profiel.username}
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Van {profiel.vertrekLocatie || 'Nederland'} naar {profiel.bestemming}
          </h1>
          <p className="text-sm sm:text-base text-gray-200 leading-relaxed font-light">
            {profiel.rexAdvies || `Wat een fantastisch vooruitzicht, ${profiel.username}! Jouw unieke route van ${profiel.totaalNachten} nachten is volledig op maat uitgestippeld.`}
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold text-gray-300">
            <span className="bg-white/10 px-3 py-1.5 rounded-xl">👥 {profiel.gezelschap} ({profiel.aantalPersonen}p)</span>
            <span className="bg-white/10 px-3 py-1.5 rounded-xl">🗓️ {profiel.totaalNachten} nachten</span>
            <span className="bg-white/10 px-3 py-1.5 rounded-xl">🚗 Max {profiel.maxRijUrenPerDag}u rijden/dag</span>
            {profiel.huisdierenMee && <span className="bg-white/10 px-3 py-1.5 rounded-xl">🐾 Huisdiervriendelijk</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Linkerkolom: Dag tot dag planning */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#0B2735] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#0B7A7B]" /> Jouw Dag-tot-Dag Planning
            </h2>
            <button
              onClick={handleResetKlik}
              className="text-xs font-bold text-gray-500 hover:text-[#0B7A7B] transition"
            >
              Nieuwe reis plannen &larr;
            </button>
          </div>

          <div className="space-y-4">
            {profiel.dagPlanningsLijst?.map((dag: any, index: number) => (
              <div 
                key={index}
                onClick={() => openDagDetail(dag)}
                className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 hover:border-[#0B7A7B] transition cursor-pointer group space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {dag.dagNr.replace('Dag ', 'D')}
                    </span>
                    <div>
                      <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">{dag.dagNr}</span>
                      <h3 className="font-extrabold text-sm sm:text-base text-[#0B2735] group-hover:text-[#0B7A7B] transition">{dag.titel}</h3>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[#0B7A7B] bg-[#0B7A7B]/10 px-3 py-1.5 rounded-xl group-hover:bg-[#0B7A7B] group-hover:text-white transition">
                    Details &rarr;
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-gray-600 line-clamp-2 leading-relaxed">{dag.beschrijving}</p>

                <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] font-bold text-gray-500 border-t border-gray-100">
                  {dag.wandeling && (
                    <span className="flex items-center gap-1 bg-amber-50 text-amber-900 px-2.5 py-1 rounded-lg border border-amber-200">
                      <Footprints className="w-3.5 h-3.5 text-[#D6A23A]" /> {dag.wandeling.naam} ({dag.wandeling.duur})
                    </span>
                  )}
                  <span className="flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-lg">
                    <Car className="w-3.5 h-3.5 text-gray-400" /> {dag.rijUren}u ({dag.rijAfstandKm} km)
                  </span>
                  {dag.acsiCamping && (
                    <span className="flex items-center gap-1 bg-teal-50 text-teal-800 px-2.5 py-1 rounded-lg ml-auto">
                      <Tent className="w-3.5 h-3.5" /> {dag.acsiCamping.naam}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rechterkolom: Interactieve SVG Routekaart met Legende & Hotspots */}
        <div className="lg:col-span-5 space-y-6 sticky top-24">
          
          <div className="bg-white rounded-3xl border border-gray-200 shadow-xl overflow-hidden">
            <div className="bg-[#0B2735] p-4 text-white flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#D6A23A]" /> Interactieve Routekaart
              </span>
              <span className="text-[10px] bg-[#0B7A7B] text-white px-2.5 py-1 rounded-full font-bold">
                Live GPS
              </span>
            </div>

            {/* Echte SVG Kaartvisualisatie */}
            <div className="relative h-80 bg-slate-900 flex items-center justify-center p-4 overflow-hidden">
              <svg className="w-full h-full absolute inset-0" viewBox="0 0 400 300" preserveAspectRatio="none">
                <path d="M 50 220 Q 200 50 350 100" fill="none" stroke="#0B7A7B" strokeWidth="5" strokeDasharray="8 4" />
                <circle cx="50" cy="220" r="8" fill="#D6A23A" />
                <circle cx="200" cy="110" r="6" fill="#10B981" />
                <circle cx="350" cy="100" r="8" fill="#D6A23A" />
              </svg>

              {/* Kaart Legende */}
              <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-gray-200 space-y-1.5 text-[11px] font-bold text-[#0B2735] z-10">
                <div className="flex items-center gap-2 text-gray-500 uppercase text-[9px] tracking-wider mb-1">
                  <Layers className="w-3 h-3 text-[#0B7A7B]" /> Kaart Legende
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#0B7A7B] inline-block"></span>
                  <span>Hoofdroute ({profiel.bestemming})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block"></span>
                  <span>🏕️ ACSI Campings</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#D6A23A] inline-block"></span>
                  <span>⭐ Hotspots &amp; Start/Finish</span>
                </div>
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow border text-xs font-extrabold text-[#0B2735] z-10">
                <span>📍 {profiel.vertrekLocatie}</span>
                <Navigation className="w-4 h-4 text-[#0B7A7B] animate-pulse" />
                <span>🏁 {profiel.bestemming}</span>
              </div>
            </div>
          </div>

          {/* Vrije Bezienswaardigheden om in te plannen */}
          {profiel.interessanteBezienswaardighedenKaart && profiel.interessanteBezienswaardighedenKaart.length > 0 && (
            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0B2735] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#D6A23A]" /> Ontdekte Hotspots langs de route
                </h3>
                <span className="text-[10px] text-gray-400 font-bold">Klik om in te plannen</span>
              </div>

              <div className="space-y-3">
                {profiel.interessanteBezienswaardighedenKaart.map((spot: any) => (
                  <div key={spot.id} className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[9px] font-extrabold text-[#0B7A7B] uppercase">{spot.categorie}</span>
                        <p className="text-xs font-extrabold text-[#0B2735]">{spot.naam}</p>
                      </div>
                      <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-md">Hotspot</span>
                    </div>
                    <p className="text-[11px] text-gray-600 leading-relaxed">{spot.beschrijving}</p>

                    <div className="pt-2 flex items-center gap-2">
                      {gekozenHotspotVoorDag === spot.id ? (
                        <div className="flex items-center gap-2 w-full">
                          <select 
                            id={`select-${spot.id}`}
                            className="bg-white border border-gray-300 rounded-xl px-2 py-1.5 text-xs font-bold text-[#0B2735] flex-1 outline-none"
                          >
                            {profiel.dagPlanningsLijst?.map((dag: any) => (
                              <option key={dag.dagNr} value={dag.dagNr}>{dag.dagNr}: {dag.titel}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              const selectEl = document.getElementById(`select-${spot.id}`) as HTMLSelectElement;
                              if (selectEl) voegHotspotToeAanDag(spot.naam, selectEl.value);
                            }}
                            className="bg-[#0B7A7B] text-white px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0"
                          >
                            Voeg toe
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setGekozenHotspotVoorDag(spot.id)}
                          className="w-full bg-[#0B2735] text-white py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-[#0B7A7B] transition"
                        >
                          <Plus className="w-3.5 h-3.5" /> Inplannen op een dag naar keuze
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>

      <DagDetailModal
        dag={geselecteerdeDag}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />

    </div>
  );
}