import { Van } from 'lucide-react';
import { HUUR_OPTIES_ZICHTBAAR } from '../constants';
import { selectieKaartClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface VoertuigKeuzeStapProps {
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  profiel: ReisProfiel;
  handleKiesVoertuig: (id: string, titel: string) => void;
}

export default function VoertuigKeuzeStap({ reisStijl, profiel, handleKiesVoertuig }: VoertuigKeuzeStapProps) {
  return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                        <Van className="w-5 h-5 text-[#0B7A7B]" /> Kies jullie vervoermiddel
                      </h3>
                      <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">Stap 4 van 7</span>
                    </div>
    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { id: 'huur_camper', titel: 'Camper huren via RoadXplorer', sub: 'Luxe huurcampers met volledige uitrusting' },
                        { id: 'huur_auto', titel: 'Auto', sub: 'Huur een auto ter plekke' },
                        { id: 'huur_caravan', titel: 'Caravan huren via RoadXplorer', sub: 'Comfortabele huurcaravans voor onderweg' },
                        { id: 'eigen_camper', titel: 'Eigen camper'},
                        { id: 'eigen_caravan', titel: 'Eigen caravan'},
                        { id: 'fly_drive', titel: 'Vlieg &amp; Huur ter plekke', sub: 'Vlieg naar bestemming en huur een camper ter plekke' },
                        { id: 'eigen_auto', titel: 'Eigen auto'},
                      ].filter((v) => {
                        if (!HUUR_OPTIES_ZICHTBAAR && (v.id === 'huur_camper' || v.id === 'huur_caravan')) return false;
                        if (reisStijl === 'fly_drive') return v.id === 'huur_camper' || v.id === 'huur_auto' || v.id === 'huur_caravan';
                        return v.id !== 'fly_drive' && v.id !== 'huur_auto';
                      }).map((v) => {
                        const isHuurVoertuig = v.id === 'huur_camper' || v.id === 'huur_auto' || v.id === 'huur_caravan';
                        const titel = reisStijl === 'fly_drive' && isHuurVoertuig
                          ? (v.id === 'huur_camper' ? 'Camper' : v.id === 'huur_auto' ? 'Auto' : 'Caravan')
                          : v.titel;
                        const sub = reisStijl === 'fly_drive' && isHuurVoertuig
                          ? (v.id === 'huur_camper'
                            ? 'Huur op de bestemming een camper'
                            : v.id === 'huur_auto'
                              ? 'Huur op de bestemming een auto'
                              : 'Huur op de bestemming een caravan')
                          : v.sub;
                        const isGekozen = profiel.voertuigType === v.id;
                        return (
                          <button 
                            key={v.id} 
                            type="button" 
                            onClick={() => handleKiesVoertuig(v.id, titel)} 
                            className={`flex flex-col ${sub ? 'gap-1 p-3.5' : 'gap-0.5 px-3 py-2.5'} ${selectieKaartClass(isGekozen)}`}
                          >
                            <span className={`text-[9px] font-extrabold uppercase tracking-wider ${isGekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                            <p className={`font-extrabold ${sub ? 'text-sm' : 'text-[13px]'}`}>{titel}</p>
                            {sub && <p className={`text-[11px] ${isGekozen ? 'text-gray-300' : 'text-gray-500'}`}>{sub}</p>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
  );
}
