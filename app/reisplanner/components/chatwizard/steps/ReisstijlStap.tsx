import type React from 'react';
import { MapPin, Car, Plane, Check } from 'lucide-react';
import { selectieIcoonClass, selectieKaartClass } from '../style-utils';

interface ReisstijlStapProps {
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  setReisStijl: (stijl: 'rijvakantie' | 'fly_drive') => void;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
}

export default function ReisstijlStap({ reisStijl, setReisStijl, setProfiel }: ReisstijlStapProps) {
  return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                        <MapPin className="w-5 h-5 text-[#0B7A7B]" /> Reisstijl en bestemming kiezen
                      </h3>
                      <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">Stap 2 van 7</span>
                    </div>
    
                   
    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Reisstijl">
                      {[
                        { id: 'rijvakantie' as const, titel: 'Zelf rijden naar de bestemming', sub: 'Met eigen of huurvoertuig', Icon: Car },
                        { id: 'fly_drive' as const, titel: 'Vliegen & rijden ter plaatse', sub: 'Vlucht + camper, auto of caravan ter plekke', Icon: Plane },
                      ].map(({ id, titel, sub, Icon }) => {
                        const actief = reisStijl === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={actief}
                            onClick={() => { setReisStijl(id); setProfiel((p: any) => ({ ...p, voertuigType: '' })); }}
                            className={`group flex items-center gap-3 px-3 py-2.5 ${selectieKaartClass(actief)}`}
                          >
                            <span className={selectieIcoonClass(actief, 'h-8 w-8')}>
                              <Icon className="h-4 w-4" strokeWidth={2.2} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13px] font-extrabold leading-tight">{titel}</span>
                              <span className={`block text-[10px] font-medium ${actief ? 'text-white/60' : 'text-gray-500'}`}>{sub}</span>
                            </span>
                            {actief && (
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D6A637]/20 text-[#F4D28A]">
                                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {!reisStijl && (
                      <p className="text-[10px] font-semibold text-amber-700">
                      
                      </p>
                    )}
                  </div>
  );
}
