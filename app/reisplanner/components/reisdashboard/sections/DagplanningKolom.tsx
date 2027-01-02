'use client';

import { Footprints, Plus, Star, Trash2, ChevronRight, ChevronDown, Edit3, RefreshCw } from 'lucide-react';
import { fallbackImage } from '../../destination-images';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import { getConcreteWandelingen } from '../../../wandelingen';
import type { Dispatch, SetStateAction, TouchEvent } from 'react';

interface DagplanningKolomProps {
  activeDayIdx: number;
  dagHighlightAssignatie: string[];
  dagHighlightFoto: (dag: any) => string | null;
  dagHighlightFotos: Record<number, string>;
  dagLijst: any[];
  dagPremiumReeks: string[];
  fotoOverrides: Record<string, string>;
  handleAddDag: () => void;
  handleRemoveDag: (index: number) => void;
  handleTouchEnd: (e: TouchEvent<Element>) => void;
  handleTouchStart: (e: TouchEvent<Element>) => void;
  huidigeReisdagIdx: number;
  setActieveDagDetail: ((dag: any) => void) | undefined;
  setActiveDayIdx: Dispatch<SetStateAction<number>>;
  setShowDayEditModal: Dispatch<SetStateAction<number | null>>;
  setShowFullPlanning: Dispatch<SetStateAction<boolean>>;
  setShowRouteModal: Dispatch<SetStateAction<boolean>>;
  setToonAlleDagen: Dispatch<SetStateAction<boolean>>;
  toonAlleDagen: boolean;
  zichtbareDagen: any[];
}

export default function DagplanningKolom({ activeDayIdx, dagHighlightAssignatie, dagHighlightFoto, dagHighlightFotos, dagLijst, dagPremiumReeks, fotoOverrides, handleAddDag, handleRemoveDag, handleTouchEnd, handleTouchStart, huidigeReisdagIdx, setActieveDagDetail, setActiveDayIdx, setShowDayEditModal, setShowFullPlanning, setShowRouteModal, setToonAlleDagen, toonAlleDagen, zichtbareDagen }: DagplanningKolomProps) {
  return (
    <>
        {/* LINKER KOLOM: DAGPLANNING TIMELINE - VERGROOT EN PROMINENTER */}
        <div className="min-w-0 space-y-4 order-1 xl:order-1">
           <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
             <div className="flex flex-col gap-3 mb-4 pb-3 border-b border-gray-200 xl:flex-row xl:items-center xl:justify-between">
               <div>
                 <h3 className="font-extrabold text-xs text-[#0B2735]">Dagplanning</h3>
                 <p className="text-[9px] text-gray-500">{dagLijst.length} etappes</p>
               </div>
              <button
                type="button"
                onClick={handleAddDag}
                 className="text-[11px] font-bold text-white bg-[#0B7A7B] hover:bg-teal-700 border border-[#0B7A7B] rounded-lg px-3 py-1.5 flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
              >
                <PremiumDashboardIcon icon={Plus} tone="teal" size="xs" />
                <span>Dag toevoegen</span>
              </button>
            </div>
            {/* Timeline lijst - VERGROOT */}
            <div
              className="relative pl-8 space-y-3 pb-3 pr-1 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-[3px] before:bg-white/15"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {zichtbareDagen.map((dag, idx) => {
                const isSelected = activeDayIdx === idx;
                const isHuidigeDag = huidigeReisdagIdx === idx;
                const extraCount = Array.isArray(dag.extraHighlights) ? dag.extraHighlights.length : 0;
                const eersteWandeling = getConcreteWandelingen(dag.wandeling)[0];
                return (
                  <div key={idx} className="relative group">
                    <button
                      type="button"
                      aria-label={`Selecteer ${dag.dagNr || `Dag ${idx + 1}`}`}
                      title={`Selecteer ${dag.dagNr || `Dag ${idx + 1}`}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDayIdx(idx);
                      }}
                      className={`absolute -left-8 top-4 z-10 w-5 h-5 rounded-full border-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0B7A7B] border-white ring-3 ring-[#0B7A7B]'
                          : isHuidigeDag
                            ? 'bg-[#D6A23A] border-white ring-2 ring-[#D6A23A]/50 group-hover:border-white'
                            : 'bg-[#0B4455] border-white/40 group-hover:border-white/70'
                      }`}
                    />
  
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${dag.dagNr || `Dag ${idx + 1}`}: ${dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}`}
                      onClick={() => {
                        setActiveDayIdx(idx);
                        setActieveDagDetail?.({ ...dag, dagIndex: idx, foto: fotoOverrides[`dag-${idx}`] || dagHighlightAssignatie[idx] || dagHighlightFoto(dag) || dagHighlightFotos[idx] || dag.foto });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveDayIdx(idx);
                          setActieveDagDetail?.({ ...dag, dagIndex: idx, foto: fotoOverrides[`dag-${idx}`] || dagHighlightAssignatie[idx] || dagHighlightFoto(dag) || dagHighlightFotos[idx] || dag.foto });
                        }
                      }}
                      className={`card-premium p-3 sm:p-4 rounded-xl border cursor-pointer flex items-center gap-3 sm:gap-4 touch-target focus-visible:ring-2 focus-visible:ring-[#0B7A7B] focus-visible:ring-offset-1 bg-white shadow-sm transition ${
                        isHuidigeDag ? 'reisdag-huidig ' : ''
                      }${
                        isSelected
                          ? 'border-white shadow-sm'
                          : 'border-gray-200 hover:border-[#0B7A7B]/40'
                      }`}
                    >
                      <img
                        src={proxyBeeldUrl(dagHighlightAssignatie[idx] || fotoOverrides[`dag-${idx}`] || dagHighlightFotos[idx] || dagHighlightFoto(dag) || dagPremiumReeks[idx] || fallbackImage(dag.titel || dag.eindpunt || `dag-${idx + 1}`, 400, 400))}
                        alt={dag.titel || `Dag ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-11 h-11 sm:w-14 sm:h-14 rounded-lg object-cover shrink-0 border border-black/5 shadow-sm bg-gray-100"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallback) return;
                          img.dataset.fallback = '1';
                          img.src = dagHighlightAssignatie[idx] || fotoOverrides[`dag-${idx}`] || dagPremiumReeks[idx] || fallbackImage(dag.titel || dag.eindpunt || `dag-${idx + 1}`, 400, 400);
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0 text-[11px] leading-tight">
                          <p className="font-extrabold text-[#0B2735] whitespace-nowrap">
                            {dag.dagNr || `Dag ${idx + 1}`}
                          </p>
                          {dag.datum && (
                            <>
                              <span className="text-[#0B2735]/40">•</span>
                              <span className="text-[#0B2735]/60 font-medium truncate">{dag.datum}</span>
                            </>
                          )}
                          {isHuidigeDag && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#D6A23A] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#0B2735]">
                              Vandaag
                            </span>
                          )}
                        </div>
                        <p className="font-extrabold text-[12px] sm:text-[12px] text-[#0B2735] line-clamp-2 leading-snug break-words">
                          {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] sm:text-[12px] text-[#0B2735]/60 font-medium mt-1.5 flex-wrap">
                          <span className="whitespace-nowrap">{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0}u</span>
                          {extraCount > 0 && (
                            <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full text-[11px]">
                              <Star className="w-3.5 h-3.5 fill-current" /> {extraCount}
                            </span>
                          )}
                        </div>
                        {eersteWandeling && (
                          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[#0B2735]">
                            <Footprints className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{eersteWandeling.naam}</span>
                          </p>
                        )}
                      </div>
                      
                      <div className="flex flex-col items-center gap-1 shrink-0" data-html2canvas-ignore="true">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDayEditModal(idx);
                          }}
                          aria-label={`Bewerk ${dag.dagNr || `Dag ${idx + 1}`}`}
                          className="p-2 text-white/60 hover:text-[#55D8CE] rounded-lg transition cursor-pointer print:hidden touch-target focus-visible:ring-2 focus-visible:ring-[#0B7A7B]"
                          title="Bewerk dag"
                        >
                          <PremiumDashboardIcon icon={Edit3} tone="teal" size="xs" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveDag(idx);
                          }}
                          aria-label={`Verwijder ${dag.dagNr || `Dag ${idx + 1}`}`}
                          className="p-2 text-white/60 hover:text-rose-400 rounded-lg transition cursor-pointer print:hidden touch-target focus-visible:ring-2 focus-visible:ring-rose-500"
                          title="Dag verwijderen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Laad-/lege staat tijdens genereren */}
              {dagLijst.length === 0 && (
                <div className="space-y-3" aria-busy="true" aria-live="polite">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-3 sm:p-4 rounded-2xl border border-gray-200 bg-white">
                      <div className="skeleton w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3 w-24 rounded-full" />
                        <div className="skeleton h-3 w-3/4 rounded-full" />
                      </div>
                    </div>
                  ))}
                  <p className="text-center text-[11px] text-gray-500 pt-1">ReX stelt je dagplanning samen…</p>
                </div>
              )}

              {dagLijst.length > 7 && (
                <div className="pt-1 print:hidden" data-html2canvas-ignore="true">
                  <button
                    type="button"
                    onClick={() => setToonAlleDagen((v) => !v)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#0B7A7B]/25 bg-white/90 px-3 py-2 text-[11px] font-extrabold text-[#0B4455] hover:border-[#0B7A7B] hover:bg-[#F0F9F9] transition cursor-pointer"
                  >
                    <span>
                      {toonAlleDagen ? 'Minder dagen tonen' : `Toon alle ${dagLijst.length} dagen (${dagLijst.length - 7} meer)`}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${toonAlleDagen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-gray-150 mt-5 space-y-3 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowRouteModal(true)}
                className="w-full bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs py-3 px-4 rounded-2xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PremiumDashboardIcon icon={RefreshCw} tone="glass" size="xs" />
                <span>Route bewerken</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(true)}
                className="w-full bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold text-xs py-3 px-4 rounded-2xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Volledige dagplanning</span>
                <PremiumDashboardIcon icon={ChevronRight} tone="glass" size="xs" />
              </button>
            </div>
          </div>
        </div>
    </>
  );
}
