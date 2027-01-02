'use client';

import { Tent, ExternalLink, Trash2, X, Camera, RefreshCw, BookOpen } from 'lucide-react';
import { type DagboekData } from '../../../dagboek-opslag';
import type { Dispatch, SetStateAction } from 'react';

interface DayEditModalProps {
  bestemming: any;
  dagLijst: any[];
  dagSleutelVoor: (idx: number) => string;
  dagboek: DagboekData;
  handleRemoveDag: (index: number) => void;
  isCaravanVoertuig: boolean;
  setShowDayEditModal: Dispatch<SetStateAction<number | null>>;
  setToast: Dispatch<SetStateAction<string | null>>;
  showDayEditModal: number | null;
  updateDag: (index: number, patch: any) => void;
  verwijderDagFoto: (sleutel: string, fotoIdx: number) => Promise<void>;
  voegDagFotoToe: (sleutel: string, files: FileList | null) => Promise<void>;
  voegDagboekNotitieToe: (sleutel: string, notitie: string) => void;
  wijzigDagExifGebruik: (sleutel: string, aan: boolean) => Promise<void>;
}

export default function DayEditModal({ bestemming, dagLijst, dagSleutelVoor, dagboek, handleRemoveDag, isCaravanVoertuig, setShowDayEditModal, setToast, showDayEditModal, updateDag, verwijderDagFoto, voegDagFotoToe, voegDagboekNotitieToe, wijzigDagExifGebruik }: DayEditModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: BEWERK SPECIFIEKE DAG                                   */}
      {/* ============================================================== */}
      {showDayEditModal !== null && dagLijst[showDayEditModal] && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Etappe bewerken</p>
                <h3 className="text-lg font-black">{dagLijst[showDayEditModal]?.dagNr} - {dagLijst[showDayEditModal]?.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDayEditModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Label</label>
                  <input
                    value={dagLijst[showDayEditModal]?.dagNr || ''}
                    onChange={(e) => updateDag(showDayEditModal, { dagNr: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Datum</label>
                  <input
                    value={dagLijst[showDayEditModal]?.datum || ''}
                    onChange={(e) => updateDag(showDayEditModal, { datum: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                    placeholder="bijv. za 16 aug"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Titel van de etappe</label>
                <input
                  value={dagLijst[showDayEditModal]?.titel || ''}
                  onChange={(e) => updateDag(showDayEditModal, { titel: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Startpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.startpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { startpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Eindpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.eindpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { eindpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Afstand (km)</label>
                  <input
                    type="number"
                    value={dagLijst[showDayEditModal]?.rijAfstandKm || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijAfstandKm: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Rijtijd (uur)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={dagLijst[showDayEditModal]?.rijUren || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijUren: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0F7F8] border border-teal-100 px-3 py-2">
                <p className="text-[10px] font-semibold text-[#0B4455]">
                  Slim herplannen: pas afstand/camping aan — kosten en totalen rekenen direct mee.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const km = Number(dagLijst[showDayEditModal]?.rijAfstandKm) || 0;
                    const snelheid = isCaravanVoertuig ? 62 : 68;
                    updateDag(showDayEditModal, { rijUren: Math.max(0, Math.round((km / snelheid) * 2) / 2) });
                    setToast('Rijtijd opnieuw berekend');
                  }}
                  className="inline-flex items-center gap-1.5 text-[10px] font-black text-[#0B7A7B] bg-white border border-teal-200 hover:bg-teal-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Herbereken rijtijd
                </button>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={2}
                  value={dagLijst[showDayEditModal]?.beschrijving || ''}
                  onChange={(e) => updateDag(showDayEditModal, { beschrijving: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Ochtendactiviteit</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.ochtendActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { ochtendActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Middag / avond</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.middagActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { middagActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-extrabold uppercase text-emerald-900 flex items-center gap-1">
                  <Tent className="w-3.5 h-3.5" /> Camping voor deze dag
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Naam camping"
                    value={dagLijst[showDayEditModal]?.acsiCamping?.naam || ''}
                    onChange={(e) =>
                      updateDag(showDayEditModal, {
                        acsiCamping: {
                          ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                          naam: e.target.value,
                        },
                      })
                    }
                    className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Prijs per nacht (€)"
                    value={dagLijst[showDayEditModal]?.acsiCamping?.prijs ?? ''}
                    onChange={(e) => {
                      const waarde = e.target.value === '' ? undefined : Number(e.target.value);
                      updateDag(showDayEditModal, {
                        acsiCamping: {
                          ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                          prijs: waarde,
                        },
                      });
                    }}
                    className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-emerald-800/80">
                    {Number(dagLijst[showDayEditModal]?.acsiCamping?.prijs) > 0
                      ? `Campingkosten: €${(Number(dagLijst[showDayEditModal]?.acsiCamping?.prijs) || 0).toFixed(2).replace('.', ',')}`
                      : 'Vul een prijs in voor de kostenindicatie.'}
                  </p>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent((dagLijst[showDayEditModal]?.eindpunt || bestemming) + ' camping')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 underline underline-offset-2"
                  >
                    <ExternalLink className="w-3 h-3" /> Zoek andere camping
                  </a>
                </div>
              </div>

              {(() => {
                const sleutel = dagSleutelVoor(showDayEditModal);
                const item = dagboek[sleutel] || { notitie: '', fotos: [] };
                return (
                  <div className="border border-teal-200 bg-teal-50/40 rounded-2xl p-3 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase text-[#0B4455] flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" /> Dagboek — notitie &amp; foto&apos;s
                    </p>
                    <textarea
                      rows={2}
                      placeholder="Wat wil je onthouden over deze dag?"
                      value={item.notitie || ''}
                      onChange={(e) => voegDagboekNotitieToe(sleutel, e.target.value)}
                      className="w-full bg-white border border-teal-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                    />
                    <label className="flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={item.exifGebruik === true}
                        onChange={(e) => { void wijzigDagExifGebruik(sleutel, e.target.checked); }}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0B7A7B]"
                      />
                      <span className="text-[10px] font-semibold leading-snug text-gray-600">
                        Gebruik datum en locatie uit nieuwe foto&apos;s voor het reisverhaal (lokaal, alleen afgeleide info; geen exacte GPS of ruwe EXIF).
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B7A7B] bg-white border border-teal-200 hover:bg-teal-50 px-3 py-2 rounded-xl cursor-pointer min-h-10">
                        <Camera className="w-3.5 h-3.5" /> Foto toevoegen
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => { void voegDagFotoToe(sleutel, e.target.files); e.target.value = ''; }}
                        />
                      </label>
                      <span className="text-[10px] text-gray-500">{item.fotos.length}/4 foto&apos;s — alleen lokaal opgeslagen</span>
                    </div>
                    {item.fotos.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {item.fotos.map((foto, fotoIdx) => (
                          <div key={fotoIdx} className="relative group">
                            <img src={foto.dataUrl} alt={foto.naam} className="w-20 h-16 object-cover rounded-lg border border-white shadow-sm" />
                            <button
                              type="button"
                              onClick={() => { void verwijderDagFoto(sleutel, fotoIdx); }}
                              aria-label="Foto verwijderen"
                              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[11px] leading-none flex items-center justify-center shadow cursor-pointer"
                            >
                              &times;
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <button
                type="button"
                onClick={() => handleRemoveDag(showDayEditModal)}
                disabled={dagLijst.length <= 1}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Verwijder dag
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDayEditModal(null);
                  setToast('Dagplanning bijgewerkt');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
