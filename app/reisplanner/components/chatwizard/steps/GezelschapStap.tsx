import type React from 'react';
import { Check, PawPrint } from 'lucide-react';
import AantalStapper from '../AantalStapper';
import { GEZELSCHAP_OPTIES } from '../constants';
import { PREMIUM_FIELD_CLASS, PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, bevestigKnopClass, selectieIcoonClass, selectieKaartClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface GezelschapStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  handleBevestigGezelschap: () => void;
}

export default function GezelschapStap({ profiel, setProfiel, handleBevestigGezelschap }: GezelschapStapProps) {
  return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {GEZELSCHAP_OPTIES.map((optie) => {
                        const Icon = optie.icoon;
                        return (
                          <button 
                            key={optie.id} 
                            type="button" 
                            onClick={() => setProfiel((p: any) => ({
                              ...p,
                              gezelschap: optie.id,
                              ...(optie.id === 'Solo'
                                ? { aantalPersonen: 1, aantalKinderen: 0 }
                                : { aantalKinderen: optie.id === 'Stel' ? 0 : p.aantalKinderen }),
                            }))} 
                            className={`relative p-3.5 text-xs font-bold cursor-pointer touch-action-manipulation ${selectieKaartClass(profiel.gezelschap === optie.id)}`}
                          >
                            <span className={selectieIcoonClass(profiel.gezelschap === optie.id, 'mx-auto mb-2 h-9 w-9')}>
                              <Icon className="h-4 w-4" strokeWidth={2.2} />
                            </span>
                            <p className="font-extrabold text-xs">{optie.label}</p>
                            <span className={`text-[10px] mt-0.5 block ${profiel.gezelschap === optie.id ? 'text-white/60' : 'text-gray-500'}`}>{optie.desc}</span>
                            {profiel.gezelschap === optie.id && (
                              <Check className="w-3.5 h-3.5 absolute top-2.5 right-2.5 text-[#F1C96B]" strokeWidth={3} />
                            )}
                          </button>
                        );
                      })}
                    </div>
    
                    {/* Persoonlijk: field for who the trip is for */}
                    {profiel.gezelschap === 'Persoonlijk' && (
                      <div className={`p-3.5 ${PREMIUM_PANE_CLASS}`}>
                        <label className={PREMIUM_LABEL_CLASS}>Voor wie is deze reis?</label>
                        <input 
                          type="text" 
                          value={profiel.voorWie || ''} 
                          onChange={(e) => setProfiel((p: any) => ({ ...p, voorWie: e.target.value }))} 
                          placeholder="Bijv. Mijn partner, ouders, collega..." 
                          className={PREMIUM_FIELD_CLASS}
                        />
                      </div>
                    )}
    
                    {/* Aantal volwassenen en kinderen (niet vragen bij Solo; kinderen niet bij Stel) */}
                    {profiel.gezelschap && profiel.gezelschap !== 'Solo' && (
                      <div className={`grid grid-cols-1 ${profiel.gezelschap !== 'Stel' ? 'sm:grid-cols-2' : ''} gap-2 pt-1`}>
                        <AantalStapper
                          compact
                          label="Aantal volwassenen"
                          value={Number(profiel.aantalPersonen) || 2}
                          min={1}
                          max={8}
                          suffix="volwassenen"
                          onChange={(next) => setProfiel((p: any) => ({ ...p, aantalPersonen: next }))}
                        />
                        {profiel.gezelschap !== 'Stel' && (
                          <AantalStapper
                            compact
                            label="Aantal kinderen"
                            value={Number(profiel.aantalKinderen) || 0}
                            min={0}
                            max={6}
                            suffix="kinderen"
                            onChange={(next) => setProfiel((p: any) => ({ ...p, aantalKinderen: next }))}
                          />
                        )}
                      </div>
                    )}
    
                    <label className={`flex items-center space-x-3 px-4 py-3 cursor-pointer ${PREMIUM_PANE_CLASS}`}>
                      <div className="relative flex items-center justify-center">
                        <input 
                          type="checkbox" 
                          checked={profiel.huisdierenMee} 
                          onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked, aantalHuisdieren: e.target.checked ? p.aantalHuisdieren : 0 }))}
                          className="w-5 h-5 appearance-none rounded-lg border-2 border-[#0B2735]/20 bg-white checked:bg-[#0B7A7B] checked:border-[#0B7A7B] checked:after:content-['✓'] checked:after:absolute checked:after:text-white checked:after:text-xs checked:after:font-bold checked:after:top-[-1px] checked:after:left-[4px] cursor-pointer transition-all"
                        />
                      </div>
                      <span className={`text-xs font-bold ${profiel.huisdierenMee ? 'text-[#0B7A7B]' : 'text-[#0B2735]'}`}>
                        <PawPrint className="w-4 h-4 inline mr-1" /> Huisdieren gaan gezellig mee
                      </span>
                    </label>
    
                    {profiel.huisdierenMee && (
                      <AantalStapper
                        compact
                        label="Aantal huisdieren"
                        value={Number(profiel.aantalHuisdieren) || 0}
                        min={0}
                        max={8}
                        suffix="huisdieren"
                        onChange={(next) => setProfiel((p: any) => ({ ...p, aantalHuisdieren: next }))}
                      />
                    )}
    
                    <button
                      onClick={handleBevestigGezelschap} 
                      className={bevestigKnopClass()}
                    >
                      Bevestig gezelschap &rarr;
                    </button>
                  </div>
  );
}
