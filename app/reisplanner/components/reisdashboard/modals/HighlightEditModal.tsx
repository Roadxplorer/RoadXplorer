'use client';

import { X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface HighlightEditModalProps {
  handleSaveHighlightEdit: () => void;
  highlightEditForm: { naam: string; categorie: string; beschrijving: string; regio: string; };
  setHighlightEditForm: Dispatch<SetStateAction<{ naam: string; categorie: string; beschrijving: string; regio: string; }>>;
  setShowHighlightEditModal: Dispatch<SetStateAction<boolean>>;
  showHighlightEditModal: boolean;
}

export default function HighlightEditModal({ handleSaveHighlightEdit, highlightEditForm, setHighlightEditForm, setShowHighlightEditModal, showHighlightEditModal }: HighlightEditModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: BEZIENSWAARDIGHEID BEWERKEN                            */}
      {/* ============================================================== */}
      {showHighlightEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Bezienswaardigheid</p>
                <h3 className="text-lg font-black">Bezienswaardigheid bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Naam</label>
                <input
                  value={highlightEditForm.naam}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, naam: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Categorie</label>
                <input
                  value={highlightEditForm.categorie}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, categorie: e.target.value }))}
                  placeholder="bijv. Natuur, Uitzichtpunt, Waterval"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Regio</label>
                <input
                  value={highlightEditForm.regio}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, regio: e.target.value }))}
                  placeholder="bijv. Vestland"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={3}
                  value={highlightEditForm.beschrijving}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, beschrijving: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveHighlightEdit}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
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
