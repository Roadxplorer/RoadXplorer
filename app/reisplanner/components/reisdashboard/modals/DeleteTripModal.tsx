'use client';

import { Loader2, Trash2, TriangleAlert, X } from 'lucide-react';

interface DeleteTripModalProps {
  bezig: boolean;
  bestemming: string;
  fout: string | null;
  onAnnuleren: () => void;
  onBevestigen: () => void;
  show: boolean;
}

export default function DeleteTripModal({ bezig, bestemming, fout, onAnnuleren, onBevestigen, show }: DeleteTripModalProps) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-4 flex items-center justify-center print:hidden" data-html2canvas-ignore="true">
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-rose-200 overflow-hidden">
        <button
          type="button"
          onClick={onAnnuleren}
          disabled={bezig}
          aria-label="Sluiten"
          className="absolute right-4 top-4 rounded-full bg-gray-100 p-1.5 text-gray-500 hover:bg-gray-200 hover:text-gray-800 disabled:opacity-50 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="p-6">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <TriangleAlert className="h-6 w-6" />
          </div>
          <h2 className="text-center text-xl font-black text-[#0B2735]">Reis definitief verwijderen?</h2>
          <p className="mt-2 text-center text-sm leading-relaxed text-gray-600">
            Je staat op het punt de reis{bestemming ? ` naar ${bestemming}` : ''} en de bijbehorende reiscode te verwijderen.
          </p>
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">
            <strong>Let op:</strong> de reis, planning, notities en foto&apos;s worden verwijderd. Dit kan niet ongedaan worden gemaakt en de reiscode is daarna niet meer geldig.
          </div>
          {fout && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{fout}</p>
          )}
          <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button
              type="button"
              onClick={onAnnuleren}
              disabled={bezig}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
            >
              Annuleren
            </button>
            <button
              type="button"
              onClick={onBevestigen}
              disabled={bezig}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-black text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {bezig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {bezig ? 'Bezig met verwijderen…' : 'Ja, definitief verwijderen'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
