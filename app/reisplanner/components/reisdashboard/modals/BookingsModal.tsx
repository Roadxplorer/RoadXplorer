'use client';

import { Tent, Check, ExternalLink, Sparkles, X, Search } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface BookingsModalProps {
  boekingenStatus: Record<string, boolean>;
  campingBoekingen: any[];
  profiel: any;
  setBoekingenStatus: Dispatch<SetStateAction<Record<string, boolean>>>;
  setShowBoekingenModal: Dispatch<SetStateAction<boolean>>;
  showBoekingenModal: boolean;
}

export default function BookingsModal({ boekingenStatus, campingBoekingen, profiel, setBoekingenStatus, setShowBoekingenModal, showBoekingenModal }: BookingsModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: BOEKINGEN OVERZICHT - PREMIUM                         */}
      {/* ============================================================== */}
      {showBoekingenModal && (() => {
        const totaal = campingBoekingen.length;
        const gereserveerd = campingBoekingen.filter((c: any) => boekingenStatus[c.sleutel]).length;
        const bekendeKosten = campingBoekingen.reduce((som: number, c: any) => som + (Number(c.prijs) || 0), 0);
        return (
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
            <div className="bg-white rounded-2xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
              <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0E2931] via-[#0B2735] to-[#0E2931] text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] mb-0.5">Boekingsoverzicht</p>
                    <h3 className="text-xl font-black flex items-center gap-2">Campings &amp; boekingen <Sparkles className="w-4 h-4 text-[#D6A23A]" /></h3>
                    <p className="text-[11px] text-teal-100/80 mt-1">Status en prijsindicatie per camping uit jullie dagplanning.</p>
                  </div>
                  <button type="button" onClick={() => setShowBoekingenModal(false)} aria-label="Boekingen sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Gereserveerd</p>
                    <p className="text-base font-black">{gereserveerd}<span className="text-white/50 text-xs">/{totaal}</span></p>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Bekende campingkosten</p>
                    <p className="text-base font-black">€ {bekendeKosten.toFixed(0)}</p>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Dagbudget</p>
                    <p className="text-base font-black">{profiel?.budgetNiveau || '—'}</p>
                  </div>
                </div>
              </div>
              <div className="p-4 sm:p-5 space-y-3 max-h-[60vh] overflow-y-auto">
                {totaal === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">
                    Nog geen overnachtingen gekozen in de dagplanning.
                  </div>
                ) : (
                  campingBoekingen.map((c: any) => {
                    const gedaan = Boolean(boekingenStatus[c.sleutel]);
                    const badgeKleur = c.prijsLabel === 'Boven dagbudget' ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : c.prijsLabel === 'Voordelig' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : c.prijsLabel === 'Past binnen budget' ? 'bg-teal-50 text-[#0B7A7B] border-teal-200'
                      : 'bg-gray-50 text-gray-600 border-gray-200';
                    return (
                      <div key={c.sleutel} className={`rounded-2xl border p-3.5 transition ${gedaan ? 'border-emerald-200 bg-emerald-50/40' : 'border-gray-200 bg-white'}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 text-[#0B7A7B] flex items-center justify-center shrink-0"><Tent className="w-4 h-4" /></div>
                            <div className="min-w-0">
                              <p className="font-black text-sm text-[#0B2735] truncate">{c.naam}</p>
                              <p className="text-[10px] font-semibold text-gray-500">{c.dagLabel}{c.datum ? ` · ${c.datum}` : ''}{c.plaats ? ` · ${c.plaats}` : ''}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span className="text-[11px] font-black text-[#0B2735]">{c.prijs != null ? `€ ${c.prijs.toFixed(2).replace('.', ',')} / nacht` : 'Prijs onbekend'}</span>
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${badgeKleur}`}>{c.prijsLabel}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBoekingenStatus((prev) => ({ ...prev, [c.sleutel]: !prev[c.sleutel] }))}
                            aria-pressed={gedaan}
                            className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-2 rounded-xl border transition cursor-pointer min-h-10 ${gedaan ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-gray-200 text-[#0B2735] hover:border-[#0B7A7B]'}`}
                          >
                            <Check className="w-3.5 h-3.5" /> {gedaan ? 'Gereserveerd' : 'Markeer'}
                          </button>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#0B2735] hover:bg-[#0B4455] text-white px-3 py-2 rounded-xl">
                            <ExternalLink className="w-3.5 h-3.5" /> Bekijk / boek camping
                          </a>
                          <a href={`https://www.google.com/search?q=${encodeURIComponent(c.naam + ' prijs vergelijken camping')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-gray-100 hover:bg-gray-200 text-[#0B2735] px-3 py-2 rounded-xl">
                            <Search className="w-3.5 h-3.5" /> Prijs vergelijken
                          </a>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-500">
                Boekingsstatus wordt lokaal op dit apparaat opgeslagen. Prijzen zijn indicatief; check altijd de actuele prijs bij de camping.
              </div>
            </div>
          </div>
        );
      })()}

    </>
  );
}
