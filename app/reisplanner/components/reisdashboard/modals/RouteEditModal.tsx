'use client';

import { Plus, Sparkles, X, Bot, RefreshCw, Navigation, Loader2 } from 'lucide-react';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import type { Dispatch, SetStateAction } from 'react';

interface RouteEditModalProps {
  aiLoadingHighlights: boolean;
  aiRecalculatingRoute: boolean;
  dagLijst: any[];
  generationInfo: any;
  handleAddDag: () => void;
  handleHerberekenRouteAI: () => Promise<void>;
  removeHighlightFromDag: (dagIndex: number, hlIndex: number) => void;
  routeToelichting: string | null;
  setShowDayEditModal: Dispatch<SetStateAction<number | null>>;
  setShowHighlightModal: Dispatch<SetStateAction<boolean>>;
  setShowRouteModal: Dispatch<SetStateAction<boolean>>;
  setToast: Dispatch<SetStateAction<string | null>>;
  shareRole: "edit" | "view" | undefined;
  showRouteModal: boolean;
  vraagPlanningGeneratie: () => void;
}

export default function RouteEditModal({ aiLoadingHighlights, aiRecalculatingRoute, dagLijst, generationInfo, handleAddDag, handleHerberekenRouteAI, removeHighlightFromDag, routeToelichting, setShowDayEditModal, setShowHighlightModal, setShowRouteModal, setToast, shareRole, showRouteModal, vraagPlanningGeneratie }: RouteEditModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: ROUTE BEWERKEN & HERBEREKENEN NA TOEVOEGEN VAN STOPS   */}
      {/* ============================================================== */}
      {showRouteModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" /> Route-Architect
                </p>
                <h3 className="text-xl font-black">Route bewerken & herindelen</h3>
                <p className="text-xs text-gray-300">
                  Herbereken de camperroute na het toevoegen van nieuwe bezienswaardigheden.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRouteModal(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* ReX AI Optimalisatiekaart */}
              <div className="bg-gradient-to-r from-[#0E2931] to-[#0B7A7B] text-white rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center font-bold">
                        <Bot className="w-4 h-4 text-amber-300" />
                      </span>
                      <h4 className="font-extrabold text-sm">Automatische route-optimalisatie door ReX AI</h4>
                    </div>
                    <p className="text-xs text-teal-100 max-w-xl">
                      ReX analyseert de geografische ligging van alle gekozen bezienswaardigheden, deelt ze in op de meest logische dagen in en herberekent reële afstanden en rijtijden.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleHerberekenRouteAI}
                    disabled={aiRecalculatingRoute}
                    className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {aiRecalculatingRoute ? <Loader2 className="w-4 h-4 animate-spin" /> : <PremiumDashboardIcon icon={Sparkles} tone="ink" size="xs" />}
                    <span>{aiRecalculatingRoute ? 'Bezig met herberekenen...' : 'Laat ReX herberekenen'}</span>
                  </button>
                </div>

                {routeToelichting && (
                  <div className="bg-white/15 backdrop-blur-md rounded-xl p-3 text-xs text-white border border-white/20">
                    <p className="font-bold text-amber-300 mb-0.5">Laatste advies van ReX:</p>
                    <p className="leading-relaxed">{routeToelichting}</p>
                  </div>
                )}
              </div>

              {/* Handmatig etappes beheren */}
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="font-extrabold text-xs text-[#0B2735] uppercase tracking-wider">
                    Huidige etappes ({dagLijst.length} dagen)
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddDag}
                    className="text-xs font-bold text-[#0B7A7B] hover:text-teal-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Extra dag toevoegen
                  </button>
                </div>

                <div className="space-y-2.5">
                  {dagLijst.map((dag, i) => {
                    const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                    return (
                      <div key={i} className="border border-gray-200 rounded-2xl p-3.5 bg-white shadow-2xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-[#0B7A7B] bg-teal-50 px-2 py-0.5 rounded-md">
                              {dag.dagNr || `Dag ${i + 1}`}
                            </span>
                            <h5 className="font-extrabold text-xs text-[#0B2735]">
                              {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                            </h5>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span className="text-gray-400">{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0} uur</span>
                            <button
                              type="button"
                              onClick={() => setShowDayEditModal(i)}
                              className="text-[#0B7A7B] hover:underline"
                            >
                              Bewerk
                            </button>
                          </div>
                        </div>

                        {/* Bezienswaardigheden op deze dag */}
                        <div className="bg-gray-50 rounded-xl p-2.5 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold text-gray-500 uppercase">
                              Bezienswaardigheden op deze dag ({extra.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setShowRouteModal(false);
                                setShowHighlightModal(true);
                              }}
                              className="text-[10px] font-bold text-[#0B7A7B] hover:underline"
                            >
                              + Highlight toevoegen
                            </button>
                          </div>

                          {extra.length === 0 ? (
                            <p className="text-[11px] text-gray-400 italic">Geen extra highlights op deze dag.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {extra.map((h: any, hi: number) => (
                                <span
                                  key={hi}
                                  className="inline-flex items-center gap-1.5 bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-lg text-[11px] font-bold"
                                >
                                  <span>★ {h.naam || h.titel}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeHighlightFromDag(i, hi)}
                                    className="text-gray-400 hover:text-rose-600"
                                    title="Verwijder van deze dag"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row gap-3 justify-between items-center shrink-0">
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:auto">
                <button
                  type="button"
                  onClick={handleHerberekenRouteAI}
                  disabled={aiRecalculatingRoute}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Route herberekenen met ReX</span>
                </button>
                <button
                  type="button"
                  onClick={vraagPlanningGeneratie}
                  disabled={aiLoadingHighlights || aiRecalculatingRoute || generationInfo?.status === 'generating' || shareRole === 'view'}
                  className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <Loader2 className="w-3.5 h-3.5" />
                  <span>{generationInfo?.status === 'generating' && generationInfo.claimedBy ? `${generationInfo.claimedBy} genereert…` : 'Volledige planning herberekenen'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRouteModal(false);
                  setToast('Route-aanpassingen opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
