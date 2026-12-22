import type React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ANDERE_ACCOMMODATIE_OPTIES, CAMPING_STRATEGIE_OPTIES } from '../constants';
import { PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, PREMIUM_SELECT_CLASS, selectieIcoonClass, selectieKaartClass } from '../style-utils';
import type { AndereAccommodatieType, CampingStrategie, ReisProfiel } from '../types';

interface OvernachtingsVoorkeurenProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  campingStrategie: CampingStrategie | undefined;
  overnachtingsDagen: number;
  campingSpecifiekeDagen: number[];
  andereAccommodaties: AndereAccommodatieType[];
  kiesCampingStrategie: (strategie: CampingStrategie) => void;
  toggleCampingDag: (dag: number) => void;
  toggleAndereAccommodatie: (type: AndereAccommodatieType) => void;
}

export default function OvernachtingsVoorkeuren({
  profiel,
  setProfiel,
  campingStrategie,
  overnachtingsDagen,
  campingSpecifiekeDagen,
  andereAccommodaties,
  kiesCampingStrategie,
  toggleCampingDag,
  toggleAndereAccommodatie,
}: OvernachtingsVoorkeurenProps) {
  return (
    <>
                    <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                      <div>
                        <label className="block text-xs font-extrabold text-[#0B2735]">Hoe willen jullie overnachten?</label>
                        <p className="mt-0.5 text-[10px] font-medium text-gray-500">Kies hoe de overnachtingen over de reis verdeeld worden.</p>
                      </div>
                      <div className="space-y-2">
                        {CAMPING_STRATEGIE_OPTIES.map(({ id, titel, beschrijving, Icon }) => {
                          const actief = campingStrategie === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => kiesCampingStrategie(id)}
                              aria-pressed={actief}
                              className={`flex w-full items-center gap-3 px-3.5 py-3 ${selectieKaartClass(actief)}`}
                            >
                              <span className={selectieIcoonClass(actief, 'h-8 w-8')}>
                                <Icon className="h-4 w-4" strokeWidth={2.2} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-extrabold leading-tight">{titel}</span>
                                <span className={`mt-0.5 block text-[10px] leading-snug ${actief ? 'text-white/60' : 'text-gray-500'}`}>{beschrijving}</span>
                              </span>
                              {actief && <Check className="h-3.5 w-3.5 shrink-0 text-[#F1C96B]" strokeWidth={3} />}
                            </button>
                          );
                        })}
                      </div>
                      {campingStrategie === 'afwisselend' && (
                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] font-extrabold text-[#0B2735]">Specifieke dagen — op welke dagen op een camping?</p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {Array.from({ length: overnachtingsDagen }, (_, index) => index + 1).map((dag) => {
                              const actief = campingSpecifiekeDagen.includes(dag);
                              return (
                                <button
                                  key={dag}
                                  type="button"
                                  onClick={() => toggleCampingDag(dag)}
                                  aria-pressed={actief}
                                  className={`py-2 text-center text-[11px] font-extrabold ${selectieKaartClass(actief, 'text-center')}`}
                                >
                                  DAG {dag}
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[10px] leading-relaxed text-gray-500">
                            Geselecteerde dagen zijn campingdagen; de overige nachten plannen we in de gekozen andere accommodatie.
                          </p>
                        </div>
                      )}
                    </div>
    
                    {campingStrategie && campingStrategie !== 'geen' && (
                      <>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0B2735] block">Welk campingcomfort en dagbudget past bij jullie?</label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {[
                              { niveau: 'Budget', prijs: '€20 - €75 p.d.', desc: 'Eenvoudige campings' },
                              { niveau: 'Comfort', prijs: '€75 - €150 p.d.', desc: 'Goede campings' },
                            ].map((item) => (
                              <button
                                key={item.niveau}
                                type="button"
                                onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: item.niveau }))}
                                className={`relative p-3.5 ${selectieKaartClass(profiel.budgetNiveau === item.niveau)}`}
                              >
                                <p className="font-extrabold text-xs">{item.niveau}</p>
                                <p className={`text-[11px] font-bold mt-0.5 ${profiel.budgetNiveau === item.niveau ? 'text-[#F1C96B]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                                <p className={`text-[10px] mt-1 ${profiel.budgetNiveau === item.niveau ? 'text-white/60' : 'text-gray-500'}`}>{item.desc}</p>
                                {profiel.budgetNiveau === item.niveau && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className={PREMIUM_LABEL_CLASS}>Campingvoorkeur</label>
                          <div className="relative">
                            <select value={profiel.campingVoorkeur === 'Kwaliteitscampings met goede faciliteiten' || !profiel.campingVoorkeur ? 'Kleine Natuurcampings' : profiel.campingVoorkeur} onChange={(e) => setProfiel((p: any) => ({ ...p, campingVoorkeur: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                              <option>Kleine Natuurcampings</option>
                              <option>Familiecampings</option>
                              <option>Luxe campings</option>
                              <option>Camperplaatsen</option>
                              <option>Mix van campings & Camperplaatsen</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </span>
                          </div>
                        </div>
                      </>
                    )}
    
                    {campingStrategie && campingStrategie !== 'alles' && (
                      <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                        <div>
                          <label className="block text-xs font-extrabold text-[#0B2735]">Hotels, B&amp;B of vakantiehuizen?</label>
                          <p className="mt-0.5 text-[10px] font-medium text-gray-500">
                            {campingStrategie === 'geen'
                              ? 'Optioneel: kies andere accommodaties. Laat je dit leeg, dan plannen we geen overnachtingen.'
                              : 'Kies welke andere accommodaties ReX mag meenemen (meerdere mogelijk).'}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {ANDERE_ACCOMMODATIE_OPTIES.map(({ id, label, Icon }) => {
                            const actief = andereAccommodaties.includes(id);
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => toggleAndereAccommodatie(id)}
                                aria-pressed={actief}
                                className={`flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-extrabold ${selectieKaartClass(actief, 'text-center')}`}
                              >
                                <span className={selectieIcoonClass(actief, 'h-7 w-7')}>
                                  <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                                </span>
                                {label}
                              </button>
                            );
                          })}
                        </div>
                        {andereAccommodaties.length > 0 && (
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-[#0B2735] block">Welk comfort en dagbudget past bij deze accommodaties?</label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {[
                                { niveau: 'Budget', prijs: '€45 - €75 p.d.', desc: 'Eenvoudige accommodaties' },
                                { niveau: 'Comfort', prijs: '€90 - €150 p.d.', desc: 'Goede hotels, B&B & huizen' },
                                { niveau: 'Luxe', prijs: '€180+ p.d.', desc: 'Luxe hotels & resorts' },
                              ].map((item) => (
                                <button
                                  key={item.niveau}
                                  type="button"
                                  onClick={() => setProfiel((p: any) => ({ ...p, hotelComfortNiveau: item.niveau }))}
                                  className={`relative p-3.5 ${selectieKaartClass(profiel.hotelComfortNiveau === item.niveau)}`}
                                >
                                  <p className="font-extrabold text-xs">{item.niveau}</p>
                                  <p className={`text-[11px] font-bold mt-0.5 ${profiel.hotelComfortNiveau === item.niveau ? 'text-[#F1C96B]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                                  <p className={`text-[10px] mt-1 ${profiel.hotelComfortNiveau === item.niveau ? 'text-white/60' : 'text-gray-500'}`}>{item.desc}</p>
                                  {profiel.hotelComfortNiveau === item.niveau && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
    </>
  );
}
