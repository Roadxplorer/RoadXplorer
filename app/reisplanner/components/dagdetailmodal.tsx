'use client';

import React from 'react';
import { X, Footprints, Car, Tent, CheckCircle2, Navigation, Star } from 'lucide-react';

interface DagDetailModalProps {
  dag?: any;
  isOpen?: boolean;
  onClose?: () => void;
  actieveDagDetail?: any;
  setActieveDagDetail?: React.Dispatch<any>;
}

export default function DagDetailModal({ 
  dag, 
  isOpen, 
  onClose, 
  actieveDagDetail, 
  setActieveDagDetail 
}: DagDetailModalProps) {
  const huidigeDag = dag || actieveDagDetail;
  const isGelijkOpen = isOpen !== undefined ? isOpen : !!actieveDagDetail;
  const sluitHandler = onClose || (() => setActieveDagDetail?.(null));

  if (!isGelijkOpen || !huidigeDag) return null;

  const startNavigatie = (bestemmingNaam: string) => {
    const query = encodeURIComponent(bestemmingNaam);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${query}`, '_blank');
  };

  // Highlights die via de interactieve kaart aan deze dag zijn toegevoegd
  const extraHighlights: any[] = Array.isArray(huidigeDag.extraHighlights) ? huidigeDag.extraHighlights : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 flex flex-col">
        
        {/* Header */}
        <div className="bg-[#0B2735] text-white p-6 rounded-t-3xl flex items-center justify-between relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-40 h-40 bg-[#0B7A7B]/20 rounded-full blur-2xl pointer-events-none"></div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#D6A23A]">{huidigeDag.dagNr}</span>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-1">{huidigeDag.titel}</h2>
          </div>
          <button 
            onClick={sluitHandler}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6 text-[#0B2735]">
          
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Overzicht van de dag</h4>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700">{huidigeDag.beschrijving}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200/60">
              <span className="text-xs font-extrabold text-[#0B7A7B] uppercase block mb-1">🌅 Ochtendprogramma</span>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{huidigeDag.ochtendActiviteit}</p>
            </div>
            <div className="bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200/60">
              <span className="text-xs font-extrabold text-[#0B7A7B] uppercase block mb-1">☀️ Middagprogramma</span>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{huidigeDag.middagActiviteit}</p>
            </div>
          </div>

          {extraHighlights.length > 0 && (
            <div className="bg-amber-50/60 border border-amber-200/70 p-4 rounded-2xl space-y-2">
              <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                <Star className="w-3 h-3" /> Toegevoegde highlights
              </span>
              <ul className="space-y-1.5">
                {extraHighlights.map((h, i) => {
                  const naam = h?.naam || h?.titel || h?.name || String(h);
                  return (
                    <li key={`${naam}-${i}`} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-[#0B2735]">{naam}</p>
                        {(h?.beschrijving || h?.omschrijving) && (
                          <p className="text-xs text-gray-600">{h.beschrijving || h.omschrijving}</p>
                        )}
                      </div>
                      <button
                        onClick={() => startNavigatie(naam)}
                        className="shrink-0 text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"
                      >
                        <Navigation className="w-3 h-3" /> Route
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {huidigeDag.wandeling && (
              <div className="bg-amber-50/60 border border-amber-200/70 p-4 rounded-2xl flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#D6A23A]/20 flex items-center justify-center shrink-0 text-[#D6A23A]">
                  <Footprints className="w-5 h-5 text-[#0B2735]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">Wandeling / Trail</span>
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B2735]">{huidigeDag.wandeling.naam}</p>
                  <p className="text-xs text-gray-600 flex items-center gap-2">
                    <span>⏱️ {huidigeDag.wandeling.duur}</span>
                    <span>•</span>
                    <span>📏 {huidigeDag.wandeling.afstandKm} km</span>
                  </p>
                  <span className="inline-block text-[10px] bg-white text-amber-900 font-bold px-2 py-0.5 rounded-md border border-amber-200 mt-1">
                    {huidigeDag.wandeling.intensiteit}
                  </span>
                </div>
              </div>
            )}

            <div className="bg-teal-50/60 border border-teal-200/70 p-4 rounded-2xl flex flex-col justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">Rij-etappe</span>
                <p className="text-xs sm:text-sm font-extrabold text-[#0B2735]">Reistijd &amp; Afstand</p>
                <p className="text-xs text-gray-600 flex items-center gap-2">
                  <span>⏱️ ca. {huidigeDag.rijUren} uur</span>
                  <span>•</span>
                  <span>🛣️ {huidigeDag.rijAfstandKm} km</span>
                </p>
              </div>
              <button
                onClick={() => startNavigatie(huidigeDag.titel)}
                className="mt-3 text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"
              >
                <Navigation className="w-3 h-3" /> Start route van deze etappe
              </button>
            </div>
          </div>

          {huidigeDag.acsiCamping && (
            <div className="bg-[#0B7A7B]/10 border border-[#0B7A7B]/30 p-4 rounded-2xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0B7A7B] text-white flex items-center justify-center shrink-0">
                  <Tent className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">Aanbevolen Verblijf</span>
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B2735]">{huidigeDag.acsiCamping.naam}</p>
                  <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {huidigeDag.acsiCamping.kenmerk}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => startNavigatie(huidigeDag.acsiCamping.naam)}
                  className="px-3 py-2 rounded-xl bg-[#0B2735] text-white text-xs font-extrabold hover:bg-black transition flex items-center gap-1 shadow-sm"
                >
                  <Navigation className="w-3.5 h-3.5" /> Navigeer
                </button>
                <a
                  href={huidigeDag.acsiCamping.affiliateUrl || 'https://www.acsi.eu'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-[#0B7A7B] text-white text-xs font-extrabold hover:bg-[#095f60] transition shadow-sm"
                >
                  Boek
                </a>
              </div>
            </div>
          )}

          <button
            onClick={() => startNavigatie(huidigeDag.acsiCamping?.naam || huidigeDag.titel)}
            className="w-full bg-[#0B7A7B] text-white py-3.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 shadow hover:bg-[#095f60] transition"
          >
            <Navigation className="w-4 h-4" /> Start Direct Navigatie (Google Maps) &rarr;
          </button>

        </div>

        {/* Footer */}
        <div className="p-4 sm:px-8 sm:py-5 bg-gray-50 border-t border-gray-100 flex justify-end rounded-b-3xl">
          <button
            onClick={sluitHandler}
            className="px-6 py-2.5 rounded-xl bg-[#0B2735] text-white text-xs font-extrabold hover:bg-black transition"
          >
            Sluiten
          </button>
        </div>

      </div>
    </div>
  );
}
