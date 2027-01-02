'use client';

import { MapPin, Tent, Compass, Clock, Download as DownloadIcon, Footprints, Star, X } from 'lucide-react';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import { getConcreteWandelingen } from '../../../wandelingen';
import type { Dispatch, SetStateAction } from 'react';

interface FullPlanningModalProps {
  bestemming: any;
  dagLijst: any[];
  eindDatum: string;
  exportingPdf: boolean;
  handleExportPdf: () => Promise<void>;
  setShowFullPlanning: Dispatch<SetStateAction<boolean>>;
  showFullPlanning: boolean;
  startDatum: string;
}

export default function FullPlanningModal({ bestemming, dagLijst, eindDatum, exportingPdf, handleExportPdf, setShowFullPlanning, showFullPlanning, startDatum }: FullPlanningModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: VOLLEDIGE DAGPLANNING OVERZICHT (MET PDF & PRINT)       */}
      {/* ============================================================== */}
      {showFullPlanning && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-5xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" /> Volledige reisplanning
                </p>
                <h3 className="text-xl font-black">{bestemming}</h3>
                <p className="text-xs text-gray-300">{dagLijst.length} dagen • {startDatum} - {eindDatum}</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowFullPlanning(false)} 
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {dagLijst.map((dag, i) => {
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                const wandelingen = getConcreteWandelingen(dag.wandeling);
                return (
                  <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="bg-[#0F2A33] text-white p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                        <p className="text-xs text-teal-200">{dag.startpunt || '-'} &rarr; {dag.eindpunt || '-'} {dag.datum ? `• ${dag.datum}` : ''}</p>
                      </div>
                      <span className="text-xs font-bold bg-white/10 px-2.5 py-1 rounded-full whitespace-nowrap">
                        {dag.rijAfstandKm || 0} km • {dag.rijUren || 0} uur
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5 text-xs text-[#0B2735]">
                      {dag.beschrijving ? <p className="bg-gray-50 border border-gray-150 rounded-xl p-3 leading-relaxed">{dag.beschrijving}</p> : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p>
                          <p>{dag.ochtendActiviteit || '-'}</p>
                        </div>
                        <div className="bg-[#FFF8E8] border border-amber-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag / Avond</p>
                          <p>{dag.middagActiviteit || '-'}</p>
                        </div>
                      </div>
                      {wandelingen.length > 0 && (
                        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-900 mb-2 flex items-center gap-1.5">
                            <Footprints className="w-3.5 h-3.5" /> Wandelroutes
                          </p>
                          <ul className="space-y-2">
                            {wandelingen.map((wandeling, wi) => {
                              const routeInfo = [
                                wandeling.duur,
                                typeof wandeling.afstandKm === 'number' ? `${wandeling.afstandKm} km` : null,
                                wandeling.intensiteit,
                              ].filter(Boolean).join(' • ');
                              return (
                                <li key={`${wandeling.naam}-${wi}`} className="rounded-lg bg-white/80 border border-amber-100 p-2.5">
                                  <p className="font-bold text-xs text-[#0B2735]">{wandeling.naam}</p>
                                  {(wandeling.startpunt || wandeling.locatie) && (
                                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-gray-600">
                                      <MapPin className="w-3 h-3 text-teal-700 shrink-0" />
                                      {wandeling.startpunt || wandeling.locatie}
                                    </p>
                                  )}
                                  {wandeling.beschrijving && (
                                    <p className="mt-1 text-[10px] leading-relaxed text-gray-600">{wandeling.beschrijving}</p>
                                  )}
                                  {routeInfo && <p className="mt-1 text-[10px] text-gray-500">{routeInfo}</p>}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                      {camping?.naam ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-0.5 flex items-center gap-1">
                            <Tent className="w-3.5 h-3.5 text-emerald-700" /> Overnachting & Camping
                          </p>
                          <p className="font-bold text-emerald-950">{camping.naam}</p>
                          {camping.kenmerk && <p className="text-emerald-700 text-[11px]">{String(camping.kenmerk).replace(/OpenStreetMap-fallback|OSM-fallback/gi, 'OpenStreetMap')}</p>}
                        </div>
                      ) : null}
                      {extra.length > 0 && (
                        <div className="bg-white border border-amber-200/50 rounded-xl p-3 shadow-sm">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-2 flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 text-amber-500" /> Bezienswaardigheden op deze dag ({extra.length})
                          </p>
                          <ul className="space-y-2">
                            {extra.map((h: any, hi: number) => {
                              const wandelDuur = wandelingen[0]?.duur;
                              const highlightTijd = h.tijdsduur || (wandelDuur ? `± ${wandelDuur}` : '± 1-2 uur');
                              return (
                                <li key={hi} className="flex items-start gap-1.5 bg-gray-50 border border-gray-150 rounded-lg p-2">
                                  {h.foto && (
                                    <img
                                      src={proxyBeeldUrl(h.foto)}
                                      alt={h.naam || h.titel}
                                      className="w-7 h-7 rounded-lg object-cover shrink-0 border border-gray-200"
                                      onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 mb-0.5">
                                      <span className="font-bold text-xs text-[#0B2735]">{h.naam || h.titel}</span>
                                      <span className="inline-flex items-center gap-1 text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-full">
                                        <PremiumDashboardIcon icon={Clock} tone="gold" size="2xs" /> {highlightTijd}
                                      </span>
                                    </div>
                                    {h.beschrijving && <span className="text-[9px] text-gray-600 leading-relaxed block mb-1">• {h.beschrijving}</span>}
                                    <span className="text-[8px] text-gray-400 italic block">{h.categorie || 'Bezienswaardigheid'}</span>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'PDF Genereren...' : 'Exporteer als PDF'}
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
