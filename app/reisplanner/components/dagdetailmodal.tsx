'use client';

import React from 'react';
import { 
  X, 
  Footprints, 
  Car, 
  Tent, 
  CheckCircle2, 
  Navigation, 
  Star, 
  Clock, 
  MapPin, 
  ExternalLink,
  Compass,
  ArrowRight,
  Sun,
  Sunrise
} from 'lucide-react';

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

  const extraHighlights: any[] = Array.isArray(huidigeDag.extraHighlights) ? huidigeDag.extraHighlights : [];
  const dagTitel = huidigeDag.titel || `Etappe ${huidigeDag.dagNr || '1'}`;
  const dagNummer = huidigeDag.dagNr || 'DAG 1';
  const dagFoto = huidigeDag.foto || huidigeDag.afbeelding || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80';
  const km = huidigeDag.rijAfstandKm || 200;
  const uren = huidigeDag.rijUren || 3;

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) sluitHandler();
      }}
    >
      <div className="relative bg-white rounded-3xl max-w-2xl sm:max-w-3xl w-full shadow-2xl border border-gray-150 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* HIGH END HERO HEADER MET FOTO EN STATS */}
        <div className="relative min-h-[170px] sm:min-h-[190px] p-5 sm:p-7 flex flex-col justify-between text-white overflow-hidden shrink-0">
          <div 
            className="absolute inset-0 bg-cover bg-center" 
            style={{ backgroundImage: `url('${dagFoto}')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B2735] via-[#0B2735]/70 to-[#0B2735]/40" />
          
          {/* Bovenste rij van header */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] sm:text-xs font-black uppercase px-3 py-1 rounded-full shadow-sm tracking-wider">
                {dagNummer}
              </span>
              {huidigeDag.datum && (
                <span className="bg-white/20 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20">
                  {huidigeDag.datum}
                </span>
              )}
            </div>

            <button 
              onClick={sluitHandler}
              className="w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center transition text-white cursor-pointer shadow-md"
              title="Sluiten"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Onderste titel en kerngegevens */}
          <div className="relative z-10 space-y-1 mt-3">
            <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-md leading-tight">
              {dagTitel}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-200 pt-1">
              <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl">
                <Car className="w-3.5 h-3.5 text-teal-300" /> {km} km
              </span>
              <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl">
                <Clock className="w-3.5 h-3.5 text-amber-300" /> ± {uren} uur rijden
              </span>
              {huidigeDag.acsiCamping?.naam && (
                <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl truncate max-w-[200px]">
                  <Tent className="w-3.5 h-3.5 text-emerald-300 shrink-0" /> {huidigeDag.acsiCamping.naam}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="p-5 sm:p-7 space-y-5 overflow-y-auto text-[#0B2735]">
          
          {/* Overzicht van de dag */}
          {huidigeDag.beschrijving && (
            <div className="bg-[#F8FAFB] p-4 sm:p-5 rounded-2xl border border-gray-200/80">
              <h4 className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" /> Overzicht van de dag
              </h4>
              <p className="text-xs sm:text-sm leading-relaxed text-gray-700">
                {huidigeDag.beschrijving}
              </p>
            </div>
          )}

          {/* Dagprogramma: Ochtend & Middag */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-gradient-to-br from-teal-50/60 to-white p-4 rounded-2xl border border-teal-200/70 space-y-1.5 shadow-2xs">
              <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider flex items-center gap-1.5">
                <Sunrise className="w-3.5 h-3.5 text-[#0B7A7B]" /> Ochtendprogramma
              </span>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">
                {huidigeDag.ochtendActiviteit || 'Ontspannen ontbijt bij het vertrekpunt en rustig opstarten van de route.'}
              </p>
            </div>

            <div className="bg-gradient-to-br from-amber-50/60 to-white p-4 rounded-2xl border border-amber-200/70 space-y-1.5 shadow-2xs">
              <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-600" /> Middagprogramma
              </span>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">
                {huidigeDag.middagActiviteit || 'Aankomst bij het volgende overnachtingspunt, lokale wandeling en relaxen.'}
              </p>
            </div>
          </div>

          {/* Wandeling / Trail (indien aanwezig) */}
          {huidigeDag.wandeling && (
            <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-xs flex items-start justify-between gap-3 flex-col sm:flex-row">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100/70 flex items-center justify-center shrink-0 text-[#0B2735]">
                  <Footprints className="w-5 h-5 text-amber-700" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">Wandeling / Trail</span>
                    {huidigeDag.wandeling.intensiteit && (
                      <span className="text-[10px] bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded-full border border-amber-200">
                        {huidigeDag.wandeling.intensiteit}
                      </span>
                    )}
                  </div>
                  <h4 className="font-extrabold text-xs sm:text-sm text-[#0B2735]">{huidigeDag.wandeling.naam}</h4>
                  <p className="text-xs text-gray-500 flex items-center gap-2">
                    <span>⏱️ {huidigeDag.wandeling.duur || '2 uur'}</span>
                    <span>•</span>
                    <span>📏 {huidigeDag.wandeling.afstandKm || 5} km</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNavigatie(huidigeDag.wandeling.naam)}
                className="self-end sm:self-center shrink-0 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#0B2735] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-[#0B7A7B]" />
                <span>Bekijk route</span>
              </button>
            </div>
          )}

          {/* Aanbevolen ACSI Camping / Verblijf */}
          {huidigeDag.acsiCamping && (
            <div className="bg-[#F0F7F7] border border-[#0B7A7B]/30 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#0B7A7B] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Tent className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-black text-[#0B7A7B] uppercase tracking-wider block">Aanbevolen Verblijf</span>
                  <h4 className="font-extrabold text-sm sm:text-base text-[#0B2735] truncate">{huidigeDag.acsiCamping.naam}</h4>
                  <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{huidigeDag.acsiCamping.kenmerk || 'ACSI Geverifieerd • Geschikt voor campers ✓'}</span>
                  </p>
                </div>
              </div>

              {/* Duidelijke niet-overlappende actieknoppen */}
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0 border-t sm:border-t-0 border-gray-200">
                <button
                  type="button"
                  onClick={() => startNavigatie(huidigeDag.acsiCamping.naam)}
                  className="px-4 py-2 rounded-xl bg-[#0B2735] hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Navigeer</span>
                </button>
                <a
                  href={huidigeDag.acsiCamping.affiliateUrl || 'https://www.acsi.eu'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Boek via ACSI</span>
                </a>
              </div>
            </div>
          )}

          {/* Toegevoegde Highlights (indien aanwezig) */}
          {extraHighlights.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-2xl space-y-2.5">
              <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-amber-600" /> Toegevoegde bezienswaardigheden ({extraHighlights.length})
              </span>
              <div className="space-y-2">
                {extraHighlights.map((h, i) => {
                  const naam = h?.naam || h?.titel || h?.name || String(h);
                  const desc = h?.beschrijving || h?.omschrijving || '';
                  return (
                    <div key={`${naam}-${i}`} className="bg-white p-3 rounded-xl border border-amber-200/80 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0B2735] truncate">{naam}</p>
                        {desc && <p className="text-[11px] text-gray-500 truncate">{desc}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => startNavigatie(naam)}
                        className="shrink-0 text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-teal-50"
                      >
                        <Navigation className="w-3 h-3" /> Route
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>

        {/* HIGH END FOOTER MET DIRECTE GOOGLE MAPS ROUTE KNOP */}
        <div className="p-4 sm:px-7 sm:py-4 bg-gray-50 border-t border-gray-150 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => startNavigatie(huidigeDag.acsiCamping?.naam || huidigeDag.eindpunt || huidigeDag.titel)}
            className="w-full sm:w-auto flex-1 bg-[#0B7A7B] hover:bg-teal-700 text-white py-3 px-5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            <span>Start Direct Navigatie (Google Maps)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={sluitHandler}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold border border-gray-200 transition cursor-pointer text-center"
          >
            Sluiten
          </button>
        </div>

      </div>
    </div>
  );
}
