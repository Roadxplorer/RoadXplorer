'use client';

import { X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface NotesModalProps {
  notitiesTekst: string;
  setNotitiesTekst: Dispatch<SetStateAction<string>>;
  setShowNotesModal: Dispatch<SetStateAction<boolean>>;
  setToast: Dispatch<SetStateAction<string | null>>;
  showNotesModal: boolean;
}

export default function NotesModal({ notitiesTekst, setNotitiesTekst, setShowNotesModal, setToast, showNotesModal }: NotesModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: NOTITIES BEWERKEN                                       */}
      {/* ============================================================== */}
      {showNotesModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Persoonlijke notities</p>
                <h3 className="text-lg font-black">Reisnotities bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                rows={8}
                value={notitiesTekst}
                onChange={(e) => setNotitiesTekst(e.target.value)}
                placeholder="Typ hier je reisnotities..."
                className="w-full bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 text-xs font-medium text-[#0B2735] outline-none leading-relaxed resize-y focus:border-[#0B7A7B]"
              />
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowNotesModal(false);
                  setToast('Notities opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
