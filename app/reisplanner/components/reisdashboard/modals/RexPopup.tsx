'use client';

import { Check, Sparkles } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface RexPopupProps {
  rexPopup: { titel: string; } | null;
  setRexPopup: Dispatch<SetStateAction<{ titel: string; } | null>>;
}

export default function RexPopup({ rexPopup, setRexPopup }: RexPopupProps) {
  return (
    <>
      {/* POPUP: ReX niet beschikbaar bij voorbeeldreizen */}
      {rexPopup && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm print:hidden" role="dialog" aria-modal="true" aria-labelledby="rex-popup-titel">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#D6A23A]/35 bg-gradient-to-br from-white via-white to-[#FFF8E6] shadow-2xl">
            <div className="flex items-start gap-3 p-5 pb-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#0A7A7B]">ReX AI</p>
                <h3 id="rex-popup-titel" className="text-base font-black text-[#0B2735]">ReX is niet beschikbaar bij voorbeeldreizen</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                  Deze reis is een voorbeeld om inspiratie op te doen. <strong className="font-extrabold text-[#0B2735]">{rexPopup.titel}</strong> kan met een eigen reis wél:
                </p>
              </div>
            </div>
            <div className="mx-5 space-y-1.5 rounded-2xl border border-[#D6A23A]/25 bg-white/80 p-3 text-[11px] font-semibold text-[#0B2735]">
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Routes en etappes optimaliseren op jullie wensen</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Campings, highlights en overnachtingen toevoegen</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Een dag rustiger maken of een camping zoeken</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Persoonlijke tips en een dagplanning op maat</p>
            </div>
            <div className="flex flex-col gap-2 p-5 pt-4 sm:flex-row">
              <a
                href="/reisplanner?start=1"
                className="flex-1 rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] px-4 py-3 text-center text-xs font-black text-[#0B2735] ring-1 ring-[#B8862B]/30 shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95)] transition hover:brightness-105"
              >
                Start mijn eigen reis met ReX →
              </a>
              <button
                type="button"
                onClick={() => setRexPopup(null)}
                className="rounded-2xl border border-[#0B2735]/15 bg-white px-4 py-3 text-xs font-extrabold text-[#0B2735] transition hover:bg-[#F8FAFB] cursor-pointer"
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
