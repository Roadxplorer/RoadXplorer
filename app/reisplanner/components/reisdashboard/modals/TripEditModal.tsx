'use client';

import { X, RefreshCw, Loader2 } from 'lucide-react';
import { REISTEMPO_OPTIES, REISTEMPO_TOEPASSING_OPTIES, SFEER_OPTIES, INTERESSE_OPTIES, CAMPING_STRATEGIE_OPTIES, ANDERE_ACCOMMODATIE_OPTIES } from '../../chatwizard/constants';
import type { Dispatch, SetStateAction } from 'react';

interface TripEditModalProps {
  handleSaveTripDetails: (enHerbereken?: boolean) => void;
  isFlyDriveEdit: boolean;
  kanHerberekenen: boolean;
  generationClaimedBy?: string;
  setShowTripEditModal: Dispatch<SetStateAction<boolean>>;
  setTripEditForm: Dispatch<SetStateAction<{ startDatum: string; eindDatum: string; maxRijUrenHeenreis: string; maxRijUrenOpBestemming: string; reistempo: string; reistempoToepassing: string; tolwegenVoorkeur: string; reisritme: string; sfeer: string[]; specifiekeInteresses: string[]; specifiekeWensen: string; campingStrategie: string; andereAccommodaties: string[]; hotelComfortNiveau: string; budgetNiveau: string; campingVoorkeur: string; }>>;
  showTripEditModal: boolean;
  tripEditForm: { startDatum: string; eindDatum: string; maxRijUrenHeenreis: string; maxRijUrenOpBestemming: string; reistempo: string; reistempoToepassing: string; tolwegenVoorkeur: string; reisritme: string; sfeer: string[]; specifiekeInteresses: string[]; specifiekeWensen: string; campingStrategie: string; andereAccommodaties: string[]; hotelComfortNiveau: string; budgetNiveau: string; campingVoorkeur: string; };
}

export default function TripEditModal({ handleSaveTripDetails, isFlyDriveEdit, kanHerberekenen, generationClaimedBy, setShowTripEditModal, setTripEditForm, showTripEditModal, tripEditForm }: TripEditModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: REISPERIODE EN RIJ-UREN BEWERKEN                      */}
      {/* ============================================================== */}
      {showTripEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reis aanpassen</p>
                <h3 className="text-lg font-black">{isFlyDriveEdit ? 'Reisperiode & reisritme' : 'Reisperiode, reistempo & reisritme'}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              <section className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Periode &amp; rij-uren</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Startdatum</label>
                    <input
                      type="date"
                      value={tripEditForm.startDatum}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, startDatum: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Einddatum</label>
                    <input
                      type="date"
                      value={tripEditForm.eindDatum}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, eindDatum: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                  </div>
                </div>
                {!isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Max rij-uren per dag op bestemming</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tripEditForm.maxRijUrenOpBestemming || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenOpBestemming: e.target.value }))}
                      placeholder="bijv. 2.5"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden op de bestemming.</p>
                  </div>
                )}
                {!isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Wat is je maximale rijtijd op de heen-/terugreis (doorreis)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tripEditForm.maxRijUrenHeenreis || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenHeenreis: e.target.value }))}
                      placeholder="bijv. 6"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden tijdens de heen- en terugreis.</p>
                  </div>
                )}
              </section>

              {!isFlyDriveEdit && (
              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Reistempo &amp; tolwegen</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Reistempo</label>
                  <select
                    value={tripEditForm.reistempo || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, reistempo: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor reistempo</option>
                    {REISTEMPO_OPTIES.map((optie) => (
                      <option key={optie.id} value={optie.id}>{optie.titel} — {optie.beschrijving}</option>
                    ))}
                  </select>
                </div>
                {tripEditForm.reistempo === 'reis_is_de_vakantie' && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Waarop toepassen?</label>
                    <select
                      value={tripEditForm.reistempoToepassing || 'beide'}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, reistempoToepassing: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      {REISTEMPO_TOEPASSING_OPTIES.map((optie) => (
                        <option key={optie.id} value={optie.id}>{optie.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Tolwegen / vignetten</label>
                  <select
                    value={tripEditForm.tolwegenVoorkeur || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, tolwegenVoorkeur: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor tolwegen/vignetten</option>
                    <option value="Snelste route (tol/vignet mag)">Snelste route (tol/vignet mag)</option>
                    <option value="Liever tolwegen vermijden waar mogelijk">Liever tolwegen vermijden waar mogelijk</option>
                  </select>
                </div>
              </section>
              )}

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Sfeer &amp; reisritme</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Reisritme</label>
                  <select
                    value={tripEditForm.reisritme || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, reisritme: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor reisritme</option>
                    <option value="Rustig">Rustig</option>
                    <option value="Evenwichtig tempo">Evenwichtig tempo</option>
                    <option value="Actief">Actief</option>
                  </select>
                </div>
                {isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Max rij-uren per dag op bestemming</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tripEditForm.maxRijUrenOpBestemming || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenOpBestemming: e.target.value }))}
                      placeholder="bijv. 2.5"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden op de bestemming.</p>
                  </div>
                )}
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Sfeer voorkeuren</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SFEER_OPTIES.map((sf) => {
                      const actief = tripEditForm.sfeer.some((s) => s.toLowerCase() === sf.label.toLowerCase());
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            sfeer: actief
                              ? p.sfeer.filter((s) => s.toLowerCase() !== sf.label.toLowerCase())
                              : [...p.sfeer, sf.label],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {sf.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Interesses &amp; wensen</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Interesses en bezienswaardigheden</label>
                  <div className="mt-1 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {INTERESSE_OPTIES.map((item) => {
                      const actief = tripEditForm.specifiekeInteresses.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            specifiekeInteresses: actief
                              ? p.specifiekeInteresses.filter((i) => i !== item)
                              : [...p.specifiekeInteresses, item],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Wat mag absoluut niet ontbreken?</label>
                  <textarea
                    rows={2}
                    value={tripEditForm.specifiekeWensen}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, specifiekeWensen: e.target.value }))}
                    className="mt-1 w-full resize-y bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </section>

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Overnachten &amp; budget</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Hoe willen jullie overnachten?</label>
                  <select
                    value={tripEditForm.campingStrategie || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, campingStrategie: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="">Bestaande keuze behouden</option>
                    {CAMPING_STRATEGIE_OPTIES.map((optie) => (
                      <option key={optie.id} value={optie.id}>{optie.titel}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Hotels, B&amp;B of vakantiehuizen</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {ANDERE_ACCOMMODATIE_OPTIES.map((optie) => {
                      const actief = tripEditForm.andereAccommodaties.includes(optie.id);
                      return (
                        <button
                          key={optie.id}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            andereAccommodaties: actief
                              ? p.andereAccommodaties.filter((a) => a !== optie.id)
                              : [...p.andereAccommodaties, optie.id],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {optie.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Campingbudget</label>
                    <select
                      value={tripEditForm.budgetNiveau || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, budgetNiveau: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Budget">Budget</option>
                      <option value="Comfort">Comfort</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Campingvoorkeur</label>
                    <select
                      value={tripEditForm.campingVoorkeur || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, campingVoorkeur: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Kleine Natuurcampings">Kleine Natuurcampings</option>
                      <option value="Familiecampings">Familiecampings</option>
                      <option value="Luxe campings">Luxe campings</option>
                      <option value="Camperplaatsen">Camperplaatsen</option>
                      <option value="Mix van campings & Camperplaatsen">Mix van campings &amp; Camperplaatsen</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Hotel/B&amp;B-comfort</label>
                    <select
                      value={tripEditForm.hotelComfortNiveau || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, hotelComfortNiveau: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Budget">Budget</option>
                      <option value="Comfort">Comfort</option>
                      <option value="Luxe">Luxe</option>
                    </select>
                  </div>
                </div>
              </section>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => handleSaveTripDetails(true)}
                disabled={!kanHerberekenen}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {generationClaimedBy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{generationClaimedBy ? `${generationClaimedBy} genereert…` : 'Opslaan en herberekenen'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
