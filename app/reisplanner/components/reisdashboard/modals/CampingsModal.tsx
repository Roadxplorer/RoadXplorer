'use client';

import { MapPin, Plus, Trash2, X, Bot, Loader2 } from 'lucide-react';
import { type Reisvoorziening } from '../../../reisvoorzieningen';
import { verblijfTypeLabel } from '@/lib/verblijf';
import type { Dispatch, SetStateAction } from 'react';

interface CampingsModalProps {
  activeDayIdx: number;
  campingsCount: number;
  dagLijst: any[];
  hotelsCount: number;
  kampeerSuggesties: Reisvoorziening[];
  laadCamperSuggesties: () => Promise<void>;
  ladenCampings: boolean;
  magCampingsTonen: boolean;
  setActiveDayIdx: Dispatch<SetStateAction<number>>;
  setShowCampingsModal: Dispatch<SetStateAction<boolean>>;
  setToast: Dispatch<SetStateAction<string | null>>;
  showCampingsModal: boolean;
  updateDag: (index: number, patch: any) => void;
}

export default function CampingsModal({ activeDayIdx, campingsCount, dagLijst, hotelsCount, kampeerSuggesties, laadCamperSuggesties, ladenCampings, magCampingsTonen, setActiveDayIdx, setShowCampingsModal, setToast, showCampingsModal, updateDag }: CampingsModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: CAMPINGS OVERZICHT & SELECTIE                          */}
      {/* ============================================================== */}
      {showCampingsModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ACSI & Partner campings</p>
                <h3 className="text-lg font-black">Campings &amp; accommodaties ({campingsCount + hotelsCount})</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCampingsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <p className="text-xs text-gray-500">
                Kies een dag en wijs daar een camping aan toe, of voeg je eigen camping toe.
              </p>

              {/* Dag-selector */}
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Koppel camping aan dag</label>
                <select
                  value={activeDayIdx}
                  onChange={(e) => setActiveDayIdx(Number(e.target.value))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                >
                  {dagLijst.map((d, i) => (
                    <option key={i} value={i}>
                      {d.dagNr || `Dag ${i + 1}`}: {d.titel || `${d.startpunt || ''} → ${d.eindpunt || ''}`} {d.acsiCamping?.naam ? `• ${d.acsiCamping.naam}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Huidig gekozen camping voor de geselecteerde dag */}
              {dagLijst[activeDayIdx]?.acsiCamping?.naam && (
                <div className="border border-emerald-300 bg-emerald-50 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-800">Gekozen voor {dagLijst[activeDayIdx]?.dagNr}</p>
                    <p className="text-xs font-bold text-emerald-950 truncate">{dagLijst[activeDayIdx]?.acsiCamping?.naam}</p>
                    {dagLijst[activeDayIdx]?.acsiCamping?.kenmerk && (
                      <p className="text-[10px] text-emerald-700">{dagLijst[activeDayIdx]?.acsiCamping?.kenmerk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateDag(activeDayIdx, { acsiCamping: null });
                      setToast('Camping losgekoppeld van deze dag');
                    }}
                    className="text-rose-600 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Verwijder
                  </button>
                </div>
              )}

              {/* Geverifieerde overnachtingen voor de geselecteerde dag */}
              {Array.isArray(dagLijst[activeDayIdx]?.overnachtingOpties) && dagLijst[activeDayIdx].overnachtingOpties.length > 0 && (
                <div className="border border-[#0B7A7B]/30 bg-[#F3FBFA] rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#0B4455]">
                      Geverifieerde overnachtingen voor {dagLijst[activeDayIdx]?.dagNr || `dag ${activeDayIdx + 1}`}
                    </p>
                    <span className="text-[9px] font-bold text-gray-400">TradeTracker / OpenStreetMap</span>
                  </div>
                  <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                    {dagLijst[activeDayIdx].overnachtingOpties.map((opt: any, idx: number) => {
                      const primair = Boolean(opt.primair) || idx === 0;
                      const huidigeNaam = String(dagLijst[activeDayIdx]?.acsiCamping?.naam || '').trim().toLowerCase();
                      const isHuidig = Boolean(opt.naam && huidigeNaam && String(opt.naam).trim().toLowerCase() === huidigeNaam);
                      const isOsm = opt.bron === 'osm';
                      return (
                        <div key={`${opt.id}-${idx}`} className={`rounded-xl border p-2.5 bg-white ${isHuidig ? 'border-emerald-400 ring-2 ring-emerald-200' : primair ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-gray-200'}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-[11px] font-extrabold text-[#0B2735] truncate">{opt.naam}</p>
                                <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${opt.bron === 'tradetracker' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900'}`}>
                                  {opt.bron === 'tradetracker' ? 'TradeTracker' : 'OpenStreetMap'}
                                </span>
                                <span className="text-[9px] font-bold text-gray-500">{verblijfTypeLabel(opt.type)}</span>
                                {primair && <span className="text-[9px] font-extrabold text-emerald-700">★ Gepland</span>}
                                {isHuidig && <span className="text-[9px] font-extrabold bg-emerald-600 text-white px-1.5 py-0.5 rounded-full">Gekozen</span>}
                              </div>
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                {[opt.plaats, opt.regio].filter(Boolean).join(', ')}
                                {typeof opt.afstandKm === 'number' ? ` · ${opt.afstandKm.toFixed(1)} km van dag-eindpunt` : ''}
                                {opt.offer?.price != null ? ` · €${opt.offer.price}${opt.offer.currency ? ` ${opt.offer.currency}` : ''}` : ''}
                              </p>
                              {opt.reden && <p className="text-[10px] text-gray-600 mt-1">{opt.reden}</p>}
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              {!isHuidig && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateDag(activeDayIdx, {
                                      acsiCamping: {
                                        naam: opt.naam,
                                        plaats: opt.plaats || opt.regio || '',
                                        lat: opt.lat,
                                        lng: opt.lon,
                                        verblijfType: opt.type,
                                        kenmerk: opt.bron === 'tradetracker'
                                          ? `TradeTracker${opt.offer?.price != null ? ` • €${opt.offer.price}${opt.offer.currency ? ` ${opt.offer.currency}` : ''}` : ''}`
                                          : 'OpenStreetMap • zoek & boek',
                                        bron: opt.bron,
                                        campsiteId: opt.id,
                                        offerId: opt.offer?.id || null,
                                        affiliateUrl: opt.bron === 'tradetracker' ? (opt.directUrl || opt.offer?.affiliateUrl || null) : null,
                                        zoekUrl: opt.zoekUrl,
                                        mapsUrl: opt.mapsUrl,
                                        attribution: opt.attribution,
                                        beschrijving: opt.reden || undefined,
                                      },
                                    });
                                    setToast(`"${opt.naam}" gekozen als overnachting`);
                                  }}
                                  className="rounded-lg bg-[#0B7A7B] hover:bg-teal-700 px-2 py-1 text-[10px] font-black text-white cursor-pointer whitespace-nowrap"
                                >
                                  Kies deze
                                </button>
                              )}
                              <a
                                href={opt.bron === 'tradetracker' && (opt.directUrl || opt.offer?.affiliateUrl) ? (opt.directUrl || opt.offer?.affiliateUrl) : opt.zoekUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-6 items-center justify-center rounded-lg bg-[#D6A23A] hover:bg-[#c2902e] px-2 py-1 text-[10px] font-black text-[#0B2735] text-center whitespace-nowrap"
                              >
                                {opt.bron === 'tradetracker' ? 'Boek ↗' : 'Zoek ↗'}
                              </a>
                            </div>
                          </div>
                          {isOsm && (
                            <p className="mt-1.5 text-[9px] font-semibold text-gray-400">
                              © OpenStreetMap contributors · geen directe boekingslink, veilige zoeklink gebruikt
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ReX campingsuggesties dicht bij het dag-eindpunt */}
              {!magCampingsTonen ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-500 italic">
                  Je hebt in de wizard gekozen voor geen campings. Campingsuggesties zijn daarom verborgen.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">
                      ReX campings dicht bij {dagLijst[activeDayIdx]?.eindpunt || 'het dag-eindpunt'}
                    </p>
                    <button
                      type="button"
                      onClick={laadCamperSuggesties}
                      disabled={ladenCampings}
                      className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {ladenCampings ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3" />} Vraag ReX om meer info
                    </button>
                  </div>
                  {kampeerSuggesties.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">
                      Nog geen suggesties dicht bij dit dag-eindpunt. Klik op "Vraag ReX om meer info".
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                      {kampeerSuggesties.map((s) => (
                        <div key={s.id} className="border border-gray-200 rounded-xl p-3 bg-white flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-extrabold text-[#0B2735] truncate">{s.naam}</p>
                              {s.type === 'camperplaats' && (
                                <span className="text-[9px] font-extrabold bg-green-100 text-green-800 px-1.5 py-0.5 rounded-full">
                                  {s.gratis ? 'Gratis overnachten' : 'Camperplaats'}
                                </span>
                              )}
                              {s.aanbevolenDag && (
                                <span className="text-[9px] font-extrabold bg-[#0B7A7B]/10 text-[#0B7A7B] px-1.5 py-0.5 rounded-full">
                                  Dag {s.aanbevolenDag}
                                </span>
                              )}
                            </div>
                            {s.plaats && (
                              <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3" /> {s.plaats}
                              </p>
                            )}
                            {s.beschrijving && (
                              <p className="text-[11px] text-gray-500 leading-snug mt-1">{s.beschrijving}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              updateDag(activeDayIdx, {
                                acsiCamping: {
                                  naam: s.naam,
                                  kenmerk: s.type === 'camperplaats' ? 'Camperplaats / gratis overnachten' : 'Camping',
                                  plaats: s.plaats || '',
                                  ...(s.lat && s.lng ? { lat: s.lat, lng: s.lng } : {}),
                                },
                              });
                              setToast(`"${s.naam}" gekoppeld aan ${dagLijst[activeDayIdx]?.dagNr || 'deze dag'}`);
                            }}
                            className="shrink-0 bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Koppel aan {dagLijst[activeDayIdx]?.dagNr || 'dag'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Eigen camping toevoegen */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een camping toevoegen aan {dagLijst[activeDayIdx]?.dagNr}</p>
                <input
                  id="custom-camping-naam"
                  placeholder="Naam van de camping"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <input
                  id="custom-camping-kenmerk"
                  placeholder="Kenmerk / voorzieningen (optioneel)"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const naam = (document.getElementById('custom-camping-naam') as HTMLInputElement)?.value?.trim();
                    const kenmerk = (document.getElementById('custom-camping-kenmerk') as HTMLInputElement)?.value?.trim();
                    if (!naam) {
                      setToast('Vul een campignaam in');
                      return;
                    }
                    updateDag(activeDayIdx, { acsiCamping: { naam, kenmerk: kenmerk || 'Eigen camping', plaats: '' } });
                    (document.getElementById('custom-camping-naam') as HTMLInputElement).value = '';
                    (document.getElementById('custom-camping-kenmerk') as HTMLInputElement).value = '';
                    setToast(`"${naam}" toegevoegd aan ${dagLijst[activeDayIdx]?.dagNr}`);
                  }}
                  className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Camping toevoegen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
