'use client';

import { Plus, Trash2, X, Wallet } from 'lucide-react';
import { REISBUDGET_CATEGORIEEN, type ReisbudgetCategorie } from '@/lib/reisbudget';
import type { Dispatch, SetStateAction } from 'react';
import type { Reisbudget, ReisbudgetDeelnemerSaldo, ReisbudgetOverdracht } from '@/lib/reisbudget';

interface BudgetSplitterModalProps {
  kostBedrag: string;
  kostBetaaldDoor: string;
  kostCategorie: ReisbudgetCategorie;
  kostGedeeldMet: string[];
  kostOmschrijving: string;
  nieuweDeelnemer: string;
  reisbudget: Reisbudget;
  reisbudgetSamenvatting: { reisbudget: Reisbudget; totaalUitgegeven: number; resterend: number | null; perCategorie: Record<string, number>; saldi: ReisbudgetDeelnemerSaldo[]; overdrachten: ReisbudgetOverdracht[]; };
  setKostBedrag: Dispatch<SetStateAction<string>>;
  setKostBetaaldDoor: Dispatch<SetStateAction<string>>;
  setKostCategorie: Dispatch<SetStateAction<ReisbudgetCategorie>>;
  setKostGedeeldMet: Dispatch<SetStateAction<string[]>>;
  setKostOmschrijving: Dispatch<SetStateAction<string>>;
  setNieuweDeelnemer: Dispatch<SetStateAction<string>>;
  setShowBudgetSplitser: Dispatch<SetStateAction<boolean>>;
  showBudgetSplitser: boolean;
  updateReisbudget: (next: any) => void;
  verwijderDeelnemer: (naam: string) => void;
  verwijderKost: (id: string) => void;
  voegDeelnemerToe: () => void;
  voegKostToe: () => void;
}

export default function BudgetSplitterModal({ kostBedrag, kostBetaaldDoor, kostCategorie, kostGedeeldMet, kostOmschrijving, nieuweDeelnemer, reisbudget, reisbudgetSamenvatting, setKostBedrag, setKostBetaaldDoor, setKostCategorie, setKostGedeeldMet, setKostOmschrijving, setNieuweDeelnemer, setShowBudgetSplitser, showBudgetSplitser, updateReisbudget, verwijderDeelnemer, verwijderKost, voegDeelnemerToe, voegKostToe }: BudgetSplitterModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: BUDGET & KOSTEN SPLITSER                                 */}
      {/* ============================================================== */}
      {showBudgetSplitser && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0B2735] via-[#0B3445] to-[#0B2735] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 border border-white/15 text-[#E9C16F]">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-extrabold tracking-[0.16em] text-[#E9C16F]">Reisbudget &amp; kosten</p>
                  <h3 className="text-lg font-black leading-tight">Budget &amp; kosten splitser</h3>
                </div>
              </div>
              <button type="button" onClick={() => setShowBudgetSplitser(false)} aria-label="Budget sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
            </div>

            <div className="p-4 sm:p-5 space-y-5 max-h-[75vh] overflow-y-auto">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3.5 space-y-2.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Totaalbudget</p>
                      <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 focus-within:border-[#0B7A7B]">
                        <span className="text-xs font-black text-gray-500">€</span>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          value={reisbudget.totaalBudget ?? ''}
                          onChange={(e) => updateReisbudget({ ...reisbudget, totaalBudget: e.target.value === '' ? null : Number(e.target.value) })}
                          placeholder="Bijv. 1500"
                          className="w-full bg-transparent text-sm font-black text-[#0B2735] outline-none"
                        />
                      </div>
                      {reisbudget.totaalBudget ? (
                        <div className="space-y-1.5">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                            <div
                              className={`h-full rounded-full transition-all ${reisbudgetSamenvatting.totaalUitgegeven > reisbudget.totaalBudget ? 'bg-rose-500' : 'bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A]'}`}
                              style={{ width: `${Math.min(100, (reisbudgetSamenvatting.totaalUitgegeven / reisbudget.totaalBudget) * 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] font-bold text-gray-600">
                            <span>Uitgegeven: € {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</span>
                            <span className={reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'text-rose-600' : 'text-[#0B7A7B]'}>
                              {reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'Over: ' : 'Resterend: '}€ {Math.abs(reisbudgetSamenvatting.resterend ?? 0).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[10px] text-gray-500 font-semibold">Optioneel: stel een totaalbudget in om je besteding te volgen.</p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3.5 space-y-2.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Deelnemers</p>
                      <div className="flex flex-wrap gap-1.5 min-h-6">
                        {reisbudget.deelnemers.map((naam: string) => (
                          <span key={naam} className="inline-flex items-center gap-1.5 rounded-full border border-[#0B7A7B]/25 bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#0B2735]">
                            {naam}
                            <button type="button" onClick={() => verwijderDeelnemer(naam)} aria-label={`${naam} verwijderen`} className="text-gray-400 hover:text-rose-600 cursor-pointer">×</button>
                          </span>
                        ))}
                        {reisbudget.deelnemers.length === 0 && <span className="text-[10px] text-gray-500 font-semibold">Nog geen deelnemers toegevoegd.</span>}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={nieuweDeelnemer}
                          onChange={(e) => setNieuweDeelnemer(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); voegDeelnemerToe(); } }}
                          placeholder="Naam toevoegen…"
                          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                        />
                        <button type="button" onClick={voegDeelnemerToe} disabled={!nieuweDeelnemer.trim()} className="inline-flex items-center gap-1 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-[10px] font-extrabold px-3 py-2 disabled:opacity-40 cursor-pointer transition">
                          <Plus className="w-3 h-3" /> Toevoegen
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gray-200 p-3.5 space-y-3">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Kosten toevoegen</p>
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        value={kostOmschrijving}
                        onChange={(e) => setKostOmschrijving(e.target.value)}
                        placeholder="Omschrijving (bijv. camping, brandstof, diner)"
                        className="sm:col-span-4 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={kostBedrag}
                        onChange={(e) => setKostBedrag(e.target.value)}
                        placeholder="Bedrag €"
                        className="sm:col-span-2 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      />
                      <select
                        value={kostCategorie}
                        onChange={(e) => setKostCategorie(e.target.value as ReisbudgetCategorie)}
                        className="sm:col-span-3 rounded-xl border border-gray-200 bg-white px-2 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      >
                        {REISBUDGET_CATEGORIEEN.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                      <select
                        value={kostBetaaldDoor || reisbudget.deelnemers[0] || ''}
                        onChange={(e) => setKostBetaaldDoor(e.target.value)}
                        className="sm:col-span-3 rounded-xl border border-gray-200 bg-white px-2 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                        disabled={reisbudget.deelnemers.length === 0}
                      >
                        {reisbudget.deelnemers.length === 0 && <option value="">Geen deelnemers</option>}
                        {reisbudget.deelnemers.map((naam: string) => <option key={naam} value={naam}>{naam} betaalde</option>)}
                      </select>
                    </div>
                    {reisbudget.deelnemers.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold text-gray-500">Gedeeld met <span className="font-semibold text-gray-400">(standaard iedereen)</span></p>
                        <div className="flex flex-wrap gap-1.5">
                          {reisbudget.deelnemers.map((naam: string) => {
                            const actief = kostGedeeldMet.includes(naam);
                            return (
                              <button
                                key={naam}
                                type="button"
                                onClick={() => setKostGedeeldMet((prev) => actief ? prev.filter((n) => n !== naam) : [...prev, naam])}
                                className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${actief ? 'border-transparent bg-[#0B2735] text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-[#0B7A7B]'}`}
                              >
                                {naam}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={voegKostToe}
                      disabled={reisbudget.deelnemers.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6A23A] to-[#E9C16F] hover:brightness-105 text-[#0B2735] font-black text-[11px] px-3.5 py-2 shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> Kosten toevoegen
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Kosten ({reisbudget.kosten.length})</p>
                      <p className="text-[11px] font-black text-[#0B2735]">Totaal € {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</p>
                    </div>
                    {reisbudget.kosten.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-gray-200 bg-[#F8FAFB] p-4 text-center text-[11px] font-semibold text-gray-500">
                        Voeg jullie eerste kostenpost toe om de verdeling te berekenen.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {reisbudget.kosten.map((kost: any) => (
                          <div key={kost.id} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-extrabold text-[#0B2735]">{kost.omschrijving}</p>
                              <p className="truncate text-[9px] font-semibold text-gray-500">
                                {REISBUDGET_CATEGORIEEN.find((c) => c.id === kost.categorie)?.label || 'Overig'} · betaald door {kost.betaaldDoor} · gedeeld met {(kost.gedeeldMet?.length ? kost.gedeeldMet : reisbudget.deelnemers).join(', ')}
                              </p>
                            </div>
                            <span className="shrink-0 text-[11px] font-black text-[#0B2735]">€ {Number(kost.bedrag).toFixed(2).replace('.', ',')}</span>
                            <button type="button" onClick={() => verwijderKost(kost.id)} aria-label={`${kost.omschrijving} verwijderen`} className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer transition">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-[#F6FBFB] to-[#FFFDF8] p-3.5 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Wie betaalt wie?</p>
                    {reisbudgetSamenvatting.overdrachten.length === 0 ? (
                      <p className="text-[11px] font-semibold text-gray-600">
                        {reisbudget.kosten.length === 0 ? 'Voeg kosten toe om de verrekening te zien.' : 'Iedereen is quitte — er hoeft niets verrekend te worden.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {reisbudgetSamenvatting.overdrachten.map((o: any, idx: number) => (
                          <div key={`${o.van}-${o.naar}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-[#0B7A7B]/15 bg-white px-3 py-2 text-[11px]">
                            <span className="min-w-0 truncate font-semibold text-[#0B2735]">
                              <strong>{o.van}</strong> betaalt <strong>{o.naar}</strong>
                            </span>
                            <span className="shrink-0 font-black text-[#0B7A7B]">€ {o.bedrag.toFixed(2).replace('.', ',')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {reisbudgetSamenvatting.saldi.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {reisbudgetSamenvatting.saldi.map((s: any) => (
                          <span key={s.naam} className={`rounded-full border px-2.5 py-1 text-[9px] font-extrabold ${s.saldo >= 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                            {s.naam}: {s.saldo >= 0 ? '+' : '−'} € {Math.abs(s.saldo).toFixed(2).replace('.', ',')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-500">
              Budget en kosten worden opgeslagen in de reis en meegenomen in gedeelde reizen. Bedragen in euro.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
