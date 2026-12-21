import type React from 'react';
import { Gauge, Check, ChevronDown } from 'lucide-react';
import AantalStapper from '../AantalStapper';
import { INTERESSE_OPTIES, SFEER_OPTIES } from '../constants';
import { PREMIUM_FIELD_CLASS, PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, PREMIUM_SELECT_CLASS, bevestigKnopClass, selectieIcoonClass, selectieKaartClass } from '../style-utils';
import OvernachtingsVoorkeuren from './OvernachtingsVoorkeuren';
import type { AndereAccommodatieType, CampingStrategie, ReisProfiel } from '../types';

interface TempoBudgetStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  campingStrategie: CampingStrategie | undefined;
  overnachtingsDagen: number;
  campingSpecifiekeDagen: number[];
  andereAccommodaties: AndereAccommodatieType[];
  toggleSfeer: (sfeer: string) => void;
  toggleInteresse: (interesse: string) => void;
  kiesCampingStrategie: (strategie: CampingStrategie) => void;
  toggleCampingDag: (dag: number) => void;
  toggleAndereAccommodatie: (type: AndereAccommodatieType) => void;
  handleBevestigTempoBudget: () => void;
}

export default function TempoBudgetStap({
  profiel,
  setProfiel,
  reisStijl,
  campingStrategie,
  overnachtingsDagen,
  campingSpecifiekeDagen,
  andereAccommodaties,
  toggleSfeer,
  toggleInteresse,
  kiesCampingStrategie,
  toggleCampingDag,
  toggleAndereAccommodatie,
  handleBevestigTempoBudget,
}: TempoBudgetStapProps) {
  return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                        <Gauge className="w-5 h-5 text-[#0B7A7B]" /> Sfeervoorkeur &amp; Reistempo
                      </h3>
                      <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">Stap 6 van 7</span>
                    </div>
    
                    {/* Sfeer cards (Natuur vs Steden vs Kust vs Avontuur) */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-700 block">Wat voor soort reis zoeken jullie?</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {SFEER_OPTIES.map((sf) => {
                          const Icon = sf.icoon;
                          const isActief = (profiel.sfeer || []).includes(sf.id);
                          return (
                            <button
                              key={sf.id}
                              type="button"
                              onClick={() => toggleSfeer(sf.id)}
                              className={`relative flex items-start gap-3 p-3.5 ${selectieKaartClass(isActief)}`}
                            >
                              <span className={selectieIcoonClass(isActief, 'h-8 w-8')}>
                                <Icon className="h-4 w-4" strokeWidth={2.2} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="font-extrabold text-xs">{sf.label}</p>
                                <p className={`text-[10px] mt-0.5 ${isActief ? 'text-white/60' : 'text-gray-500'}`}>{sf.desc}</p>
                              </div>
                              {isActief && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F1C96B]" strokeWidth={3} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
    
                    {/* Rijtijden: touch-vriendelijke steppers i.p.v. lastige mobiele sliders */}
                    {reisStijl !== 'fly_drive' && (
                      <div className="space-y-3">
                        <AantalStapper
                          label="Max rij-uren per dag naar de bestemming (heenreis)"
                          value={Number(profiel.maxRijUrenHeenreis) || 0}
                          min={4}
                          max={16}
                          suffix="uur/dag"
                          onChange={(next) => setProfiel((p: any) => ({ ...p, maxRijUrenHeenreis: next }))}
                          verplichtPositief
                          beschrijving={Number(profiel.maxRijUrenHeenreis) > 0 ? `Max ${profiel.maxRijUrenHeenreis} uur per dag rijden tijdens de doorreis` : undefined}
                        />
                        <AantalStapper
                          label="Max rij-uren per dag eenmaal op bestemming"
                          value={Number(profiel.maxRijUrenOpBestemming) || 0}
                          min={1}
                          max={8}
                          step={0.5}
                          suffix="uur/dag"
                          onChange={(next) => setProfiel((p: any) => ({ ...p, maxRijUrenOpBestemming: next }))}
                          verplichtPositief
                          beschrijving={Number(profiel.maxRijUrenOpBestemming) > 0 ? `Max ${profiel.maxRijUrenOpBestemming} uur per dag op locatie` : undefined}
                        />
                      </div>
                    )}
    
                    <OvernachtingsVoorkeuren
                      profiel={profiel}
                      setProfiel={setProfiel}
                      campingStrategie={campingStrategie}
                      overnachtingsDagen={overnachtingsDagen}
                      campingSpecifiekeDagen={campingSpecifiekeDagen}
                      andereAccommodaties={andereAccommodaties}
                      kiesCampingStrategie={kiesCampingStrategie}
                      toggleCampingDag={toggleCampingDag}
                      toggleAndereAccommodatie={toggleAndereAccommodatie}
                    />
    
                    {/* Extra voorkeuren voor rijkere AI-output */}
                    <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                      <p className="text-xs font-extrabold text-[#0B2735]">Deze voorkeuren maken jullie route persoonlijker</p>
                      <div className="space-y-3">
                        <div>
                          <label className={PREMIUM_LABEL_CLASS}>Reisritme</label>
                          <div className="relative">
                            <select value={profiel.reisritme} onChange={(e) => setProfiel((p: any) => ({ ...p, reisritme: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                              <option value="">Selecteer reisritme...</option>
                              <option>Rustig (veel rustdagen, 2 nachten per plek)</option>
                              <option>Evenwichtig tempo</option>
                              <option>Actief (Ik plan meer highlights per dag in en beperk langere rustdagen.)</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </span>
                          </div>
                        </div>
                        {reisStijl !== 'fly_drive' && (
                          <div>
                            <label className={PREMIUM_LABEL_CLASS}>Tolwegen/vignetten</label>
                            <div className="relative">
                              <select value={profiel.tolwegenVoorkeur || 'Snelste route'} onChange={(e) => setProfiel((p: any) => ({ ...p, tolwegenVoorkeur: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                                <option>Snelste route (tol/vignet mag)</option>
                                <option>Liever tolwegen vermijden waar mogelijk</option>
                              </select>
                              <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                                <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">Interesses / bezienswaardigheden (kies meerdere)</label>
                        <div className="flex flex-wrap gap-1.5">
                          {INTERESSE_OPTIES.filter((item) => item !== 'Rustdagen op camping' || Boolean(profiel.campingOvernachtingen)).map((item) => {
                            const actief = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.includes(item);
                            return (
                              <button key={item} type="button" onClick={() => toggleInteresse(item)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637] shadow-[0_6px_16px_-10px_rgba(11,39,53,0.6)]' : 'bg-white text-[#0B2735] border-[#0B2735]/10 hover:border-[#0B7A7B]/40 hover:bg-[#F8FAFB]'}`}>
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Wat mag absoluut niet ontbreken?</label>
                        <textarea
                          rows={3}
                          value={profiel.specifiekeWensen || ''}
                          onChange={(e) => setProfiel((p: any) => ({ ...p, specifiekeWensen: e.target.value }))}
                          placeholder="Bijv. Geirangerfjord, Trollstigen, bergen/hiken met kinderen, favoriete steden, foodspots, zwemmen..."
                          className={`${PREMIUM_FIELD_CLASS} resize-y font-medium placeholder:text-xs`}
                        />
                        <p className="text-[10px] text-gray-500 mt-1">Hoe concreter je wensen, hoe meer passende highlights en bezienswaardigheden per dag ReX kan inplannen.</p>
                      </div>
                    </div>
    
                    <button
                      type="button"
                      onClick={handleBevestigTempoBudget}
                      className={bevestigKnopClass()}
                    >
                      Bevestig tempo &amp; voorkeuren &rarr;
                    </button>
                  </div>
  );
}
