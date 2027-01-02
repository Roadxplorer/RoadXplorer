'use client';

import { Car, Footprints, Sparkles, X } from 'lucide-react';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import type { Dispatch, SetStateAction } from 'react';

interface RexRecommendationsModalProps {
  activeDay: any;
  setShowRexAanbevelingenModal: Dispatch<SetStateAction<boolean>>;
  showRexAanbevelingenModal: boolean;
}

export default function RexRecommendationsModal({ activeDay, setShowRexAanbevelingenModal, showRexAanbevelingenModal }: RexRecommendationsModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: REX AANBEVELINGEN VOOR VANDAAG                          */}
      {/* ============================================================== */}
      {showRexAanbevelingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ReX Aanbevelingen</p>
                <h3 className="text-lg font-black">Tips voor {activeDay.dagNr}: {activeDay.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-gray-700">
              <div className="bg-[#E6F3F5] border border-teal-200 p-3.5 rounded-2xl space-y-1">
                <p className="font-extrabold text-[#0B7A7B] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> ReX Familie Tip
                </p>
                <p>
                  Maak onderweg een tussenstop bij het Setesdal Mineral Park! Ideaal voor kinderen om mineralen te zoeken en lekker te spelen aan het water.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735] flex items-center gap-2">
                  <PremiumDashboardIcon icon={Footprints} tone="teal" size="xs" /> Lunchplek langs het water
                </p>
                <p className="text-gray-500">
                  Bij kilometer 65 vind je een rustige picknickplaats direct aan het Kilefjord met houten bankjes en uitzicht op de beboste heuvels.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735] flex items-center gap-2">
                  <PremiumDashboardIcon icon={Car} tone="gold" size="xs" /> Goedkoop tanken voor vertrek
                </p>
                <p className="text-gray-500">
                  Trek in Evje je dieseltank vol bij de Uno-X pomp, langs de bergpassen liggen de brandstofprijzen vaak aanzienlijk hoger.
                </p>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="bg-[#0B7A7B] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Begrepen!
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
