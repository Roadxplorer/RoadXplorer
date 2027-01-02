'use client';

import { AlertTriangle } from 'lucide-react';
import type { Dispatch, RefObject, SetStateAction } from 'react';

interface UnsavedChangesModalProps {
  allowLeaveRef: RefObject<boolean>;
  bevestigVerlaten: () => void;
  handleSaveRoute: () => Promise<boolean>;
  pendingHrefRef: RefObject<string | null>;
  savingRoute: boolean;
  setShowUnsavedModal: Dispatch<SetStateAction<boolean>>;
  showUnsavedModal: boolean;
}

export default function UnsavedChangesModal({ allowLeaveRef, bevestigVerlaten, handleSaveRoute, pendingHrefRef, savingRoute, setShowUnsavedModal, showUnsavedModal }: UnsavedChangesModalProps) {
  return (
    <>
      {showUnsavedModal && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-[#04151E]/60 px-4 backdrop-blur-sm" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="rx-unsaved-titel" className="w-full max-w-md rounded-3xl border border-[#D6A63A]/30 bg-gradient-to-br from-white via-white to-[#FFF8E6] p-5 shadow-[0_28px_70px_-24px_rgba(4,21,30,0.65)]">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 id="rx-unsaved-titel" className="text-sm font-extrabold text-[#0B2735]">Je reis is nog niet opgeslagen</h3>
                <p className="mt-1 text-[11px] font-medium leading-relaxed text-gray-600">
                  Er zijn wijzigingen die nog niet onder je reiscode zijn opgeslagen. Wil je eerst opslaan voordat je de pagina verlaat?
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => { setShowUnsavedModal(false); pendingHrefRef.current = null; }}
                className="w-full rounded-2xl border border-[#0B2735]/15 bg-white px-3 py-3 text-[11px] font-extrabold text-[#0B2735] hover:bg-[#F8FAFB] cursor-pointer"
              >
                Blijf hier
              </button>
              <button
                type="button"
                onClick={() => { void (async () => { const ok = await handleSaveRoute(); if (ok) { const href = pendingHrefRef.current; pendingHrefRef.current = null; setShowUnsavedModal(false); if (href) { allowLeaveRef.current = true; window.location.href = href; } } })(); }}
                disabled={savingRoute}
                className="w-full rounded-2xl bg-[#0B7A7B] hover:bg-teal-700 px-3 py-3 text-[11px] font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                Opslaan
              </button>
              <button
                type="button"
                onClick={bevestigVerlaten}
                className="w-full rounded-2xl border border-amber-200 bg-[#FFF8E6] px-3 py-3 text-[11px] font-extrabold text-[#7A5514] hover:bg-[#FFF1CC] cursor-pointer"
              >
                Toch verlaten
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
