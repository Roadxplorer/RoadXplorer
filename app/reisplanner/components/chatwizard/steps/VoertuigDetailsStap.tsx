import type React from 'react';
import Link from 'next/link';
import { MapPin, Users, Info, ChevronDown } from 'lucide-react';
import { PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, PREMIUM_SELECT_CLASS, bevestigKnopClass, selectieKaartClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface VoertuigDetailsStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  huurVoertuigVoorkeurVeld: React.ReactNode;
  totaalReizigers: number;
  voertuigenLaden: boolean;
  geschikteVoertuigen: any[];
  aantalVoertuigenGetoond: number;
  voertuigLijstSleutel: string;
  setVoertuigPaginering: (waarde: { sleutel: string; limiet: number }) => void;
  setMatchDetailVoertuig: (voertuig: any) => void;
  setPendingVoertuig: (voertuig: any) => void;
  setShowMatchWarning: (value: boolean) => void;
  camperType?: string | null;
  selectCamperType: (value: string) => void;
  caravanType?: string | null;
  selectCaravanType: (value: string) => void;
  handleBevestigVoertuigDetails: () => void;
}

export default function VoertuigDetailsStap({
  profiel,
  setProfiel,
  huurVoertuigVoorkeurVeld,
  totaalReizigers,
  voertuigenLaden,
  geschikteVoertuigen,
  aantalVoertuigenGetoond,
  voertuigLijstSleutel,
  setVoertuigPaginering,
  setMatchDetailVoertuig,
  setPendingVoertuig,
  setShowMatchWarning,
  camperType,
  selectCamperType,
  caravanType,
  selectCaravanType,
  handleBevestigVoertuigDetails,
}: VoertuigDetailsStapProps) {
  return (
                  <div className="space-y-4">
                    {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan' || profiel.voertuigType === 'huur_auto') ? (
                      <>
                        {/* Max afstand slider - direct na kiezen voertuig type */}
                        {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') && huurVoertuigVoorkeurVeld}
                        {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') && (
                          <div className={`space-y-3 p-4 mb-3 ${PREMIUM_PANE_CLASS}`}>
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-700 block"><MapPin className="w-4 h-4" /> Max afstand tussen vertrek locatie en camperverhuur locatie</label>
                            <input 
                              type="range" 
                              min={0} 
                              max={300} 
                              step={25} 
                              value={profiel.maxAfstandVerhuurder || 100} 
                              onChange={(e) => {
                                const newValue = Number(e.target.value);
                                setProfiel((p: any) => ({ ...p, maxAfstandVerhuurder: newValue }));
                                // Trigger herladen van voertuigen listing
                                if (typeof window !== 'undefined') {
                                  window.dispatchEvent(new CustomEvent('herlaadVoertuigen', { detail: { maxAfstand: newValue } }));
                                }
                              }} 
                              onInput={(e: React.FormEvent<HTMLInputElement>) => {
                                const newValue = Number(e.currentTarget.value);
                                setProfiel((p: any) => ({ ...p, maxAfstandVerhuurder: newValue }));
                              }}
                              className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#0B7A7B] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#0B7A7B]" 
                              style={{ fontSize: '12px' }}
                            />
                            <p className="text-xs font-extrabold text-[#0B7A7B] flex justify-between">
                              <span>Max {profiel.maxAfstandVerhuurder || 100} km van vertrek locatie tot camper ophalen</span>
                              <span>{profiel.maxAfstandVerhuurder === 0 ? 'Elke afstand' : ''}</span>
                            </p>
                            <p className="text-[10px] text-gray-500">Voertuigen buiten deze afstand worden niet getoond. AI match score rekent hiermee.</p>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-extrabold text-base text-[#0B2735]">Beschikbare voertuigen & voertuig Match-Score van ReX</h3>
                            <p className="text-[11px] text-gray-500">Berekend op basis van jullie gezelschap, reisstijl en route-eisen.</p>
                          </div>
                          <span className="text-[11px] bg-teal-50 text-[#0B7A7B] font-bold px-3 py-1 rounded-full border border-teal-200 shrink-0">
                            <Users className="w-4 h-4 inline mr-1" /> Gezelschap: {totaalReizigers} pers.
                          </span>
                        </div>
    
                        {voertuigenLaden ? (
                          <div className={`p-6 text-center text-xs text-gray-500 ${PREMIUM_PANE_CLASS}`}>Voertuigen ophalen en matches berekenen...</div>
                        ) : geschikteVoertuigen.length === 0 ? (
                          <div className="p-5 bg-amber-50 rounded-2xl text-xs text-amber-900">Geen voertuigen voldoen aan het aantal zitplaatsen en slaapplaatsen voor jullie reisgezelschap.</div>
                        ) : (
                          <div className="space-y-3">
                            {geschikteVoertuigen.slice(0, aantalVoertuigenGetoond).map((v) => {
                              const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                              const matchPct = v.matchPct || 80;
    
                              const matchKleur = matchPct >= 90 
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                                : matchPct >= 75 
                                ? 'bg-amber-100 text-amber-800 border-amber-300' 
                                : 'bg-rose-100 text-rose-800 border-rose-300';
    
      return (
                                <div 
                                  key={v.id} 
                                  className={`p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${selectieKaartClass(isGekozen)}`}
                                >
                                  <Link
                                    href={`/voertuigen/${v.id}?terug=chatwizard`}
                                    aria-label={`Bekijk voertuigdetails van ${v.title}`}
                                    className="flex items-center gap-3 min-w-0 flex-1 group/voertuig"
                                  >
                                    <img
                                      src={v.foto || '/homepage background.webp'}
                                      alt=""
                                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200 shadow-2xs"
                                      onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="font-extrabold text-xs sm:text-sm text-[#0B2735] group-hover/voertuig:text-[#0B7A7B] truncate">{v.title}</p>
                                        <span className={`text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${matchKleur}`}>
                                          {matchPct}% match
                                        </span>
                                      </div>
    
                                      <p className="text-[11px] text-gray-500 mt-0.5">
                                        €{v.prijs}/dag | {v.personen} zitplaatsen | {v.slaapplaatsen} slaapplaatsen | Lengte: {v.lengte}m {v.offgrid ? '| Zonnepaneel' : ''}
                                      </p>
                                      {v.locatie && (
                                        <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                                          <MapPin className="w-3 h-3 shrink-0" /> {v.locatie}
                                        </p>
                                      )}
    
                                      {/* AI Match toelichting */}
                                      {v.aiReden && (
                                        <p className="text-[10px] font-semibold mt-1 flex items-center gap-1 text-[#0B7A7B]">
                                          <Info className="w-3 h-3 shrink-0" /> {v.aiReden}
                                        </p>
                                      )}
                                    </div>
                                  </Link>
    
                                   <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                                     <button
                                      type="button"
                                      onClick={() => setMatchDetailVoertuig(v)}
                                      className="flex-1 sm:flex-none justify-center px-2 sm:px-3 py-2.5 rounded-xl text-[9px] sm:text-[10px] font-bold text-[#0B7A7B] border border-[#0B7A7B]/40 hover:bg-[#0B7A7B]/10 transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                                      title="Bekijk match score details"
                                    >
                                      <Info className="w-3.5 h-3.5" /> Voertuig match details
                                    </button>
                                    <button 
                                      type="button" 
                                      onClick={() => {
                                        const bestMatch = Math.max(...geschikteVoertuigen.map((x: any) => x.matchPct || 0));
                                        if ((v.matchPct || 80) < bestMatch) {
                                          setPendingVoertuig(v);
                                          setShowMatchWarning(true);
                                        } else {
                                          setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: v }));
                                        }
                                      }} 
                                      className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                                        isGekozen
                                          ? 'bg-gradient-to-r from-[#D6A23A] to-[#F1C96B] text-[#0B2735] shadow-[0_10px_22px_-12px_rgba(214,162,58,0.9)]'
                                          : 'bg-[#0B2735] text-[#E9C16F] hover:bg-[#0B4455]'
                                      }`}
                                    >
                                      {isGekozen ? 'Gekozen ✓' : 'Kies'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            {geschikteVoertuigen.length > aantalVoertuigenGetoond && (
                              <button
                                type="button"
                                onClick={() => setVoertuigPaginering({
                                  sleutel: voertuigLijstSleutel,
                                  limiet: aantalVoertuigenGetoond + 5,
                                })}
                                className="w-full py-3 rounded-xl border border-[#0B7A7B]/40 text-xs font-bold text-[#0B7A7B] hover:bg-[#0B7A7B]/10 transition"
                              >
                                Laad meer voertuigen ({geschikteVoertuigen.length - aantalVoertuigenGetoond} resterend)
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {profiel.voertuigType === 'eigen_camper' && (
                          <div className="col-span-full animate-fade-in">
                            <label className={PREMIUM_LABEL_CLASS}>Camper type</label>
                            <div className="relative">
                              <select
                                value={camperType || ''}
                                onChange={(e) => selectCamperType(e.target.value)}
                                className={PREMIUM_SELECT_CLASS}
                              >
                                <option value="">Selecteer camper type</option>
                                <option value="buscamper">buscamper</option>
                                <option value="Alkoof">Alkoof</option>
                                <option value="Half integraal">Half integraal</option>
                                <option value="integraal">integraal</option>
                              </select>
                              <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                                <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                              </span>
                            </div>
                            {camperType && (
                              <p className="mt-2 inline-flex items-center rounded-full border border-[#D6A637]/30 bg-[#0B2735] px-2.5 py-1 text-[10px] font-extrabold text-[#F1C96B]">Gekozen: {camperType}</p>
                            )}
                          </div>
                        )}
                        {profiel.voertuigType === 'eigen_caravan' && (
                          <div className="col-span-full animate-fade-in">
                            <label className={PREMIUM_LABEL_CLASS}>Caravan type</label>
                            <div className="relative">
                              <select
                                value={caravanType || ''}
                                onChange={(e) => selectCaravanType(e.target.value)}
                                className={PREMIUM_SELECT_CLASS}
                              >
                                <option value="">Selecteer caravan type</option>
                                <option value="Vouwwagen">Vouwwagen</option>
                                <option value="Mini / Compact">Mini / Compact</option>
                                <option value="Standaard">Standaard</option>
                              </select>
                              <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                                <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                              </span>
                            </div>
                            {caravanType && (
                              <p className="mt-2 inline-flex items-center rounded-full border border-[#D6A637]/30 bg-[#0B2735] px-2.5 py-1 text-[10px] font-extrabold text-[#F1C96B]">Gekozen: {caravanType}</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
    
                    <button 
                      onClick={handleBevestigVoertuigDetails} 
                      className={bevestigKnopClass()}
                    >
                      Kies route-stijlen &rarr;
                    </button>
                  </div>
  );
}
