'use client';

import { Check, X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface ChecklistModalProps {
  checklist: any[];
  handleToggleChecklist: (id: string) => void;
  progressPercent: number;
  setShowChecklistModal: Dispatch<SetStateAction<boolean>>;
  showChecklistModal: boolean;
}

export default function ChecklistModal({ checklist, handleToggleChecklist, progressPercent, setShowChecklistModal, showChecklistModal }: ChecklistModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: CHECKLIST & ACTIEPUNTEN                                 */}
      {/* ============================================================== */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisvoorbereiding</p>
                <h3 className="text-lg font-black">Checklist ({progressPercent}% gereed)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={`p-3 rounded-2xl border flex items-center gap-3 cursor-pointer transition ${
                    item.completed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    item.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-400 bg-white'
                  }`}>
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <span className={`text-xs font-bold ${item.completed ? 'text-emerald-950 line-through opacity-80' : 'text-[#0B2735]'}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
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
