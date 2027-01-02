'use client';

import { X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface VehicleNameModalProps {
  handleSaveVoertuigNaam: () => void;
  setShowVoertuigModal: Dispatch<SetStateAction<boolean>>;
  setVoertuigNaamInput: Dispatch<SetStateAction<string>>;
  showVoertuigModal: boolean;
  voertuigNaamInput: string;
}

export default function VehicleNameModal({ handleSaveVoertuigNaam, setShowVoertuigModal, setVoertuigNaamInput, showVoertuigModal, voertuigNaamInput }: VehicleNameModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: VOERTUIG EEN NAAM GEVEN                               */}
      {/* ============================================================== */}
      {showVoertuigModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-md w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Voertuig</p>
                <h3 className="text-lg font-black">Voertuig een naam geven</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                aria-label="Sluiten"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-[11px] leading-relaxed text-gray-500">
                Geef jullie camper, caravan of auto een herkenbare naam. Die naam zie je terug in het reisdashboard en in de reisgegevens.
              </p>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Naam</label>
                <input
                  autoFocus
                  value={voertuigNaamInput}
                  onChange={(e) => setVoertuigNaamInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveVoertuigNaam(); }}
                  placeholder="Bijv. Onze camper"
                  maxLength={60}
                  className="voertuig-naam-input mt-1 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition focus:border-[#D6A23A] focus:ring-2 focus:ring-[#D6A23A]/25"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveVoertuigNaam}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
