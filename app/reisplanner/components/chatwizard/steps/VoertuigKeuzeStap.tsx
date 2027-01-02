import type React from 'react';
import { ExternalLink, Van } from 'lucide-react';
import { selectieKaartClass } from '../style-utils';
import {
  GOBOONY_HUURCAMPER_LABEL,
  GOBOONY_HUURCARAVAN_LABEL,
  GOBOONY_RADIUS_KM,
  bouwGoboonyHuurcamperUrl,
  bouwGoboonyHuurcaravanUrl,
} from '../goboony';
import type { ReisProfiel } from '../types';

interface VoertuigKeuzeStapProps {
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  profiel: ReisProfiel;
  handleKiesVoertuig: (id: string, titel: string) => void;
}

export default function VoertuigKeuzeStap({ reisStijl, profiel, handleKiesVoertuig }: VoertuigKeuzeStapProps) {
  const vertrekLocatie = String(profiel.vertrekLocatie || '').trim();
  const goboonyOpties = [
    {
      id: 'huur_camper',
      label: GOBOONY_HUURCAMPER_LABEL,
      url: bouwGoboonyHuurcamperUrl(vertrekLocatie),
      sub: vertrekLocatie
        ? `Bekijk campers binnen ${GOBOONY_RADIUS_KM} km van ${vertrekLocatie}`
        : 'Bekijk beschikbare campers op Goboony',
    },
    {
      id: 'huur_caravan',
      label: GOBOONY_HUURCARAVAN_LABEL,
      url: bouwGoboonyHuurcaravanUrl(vertrekLocatie),
      sub: vertrekLocatie
        ? `Bekijk caravans binnen ${GOBOONY_RADIUS_KM} km van ${vertrekLocatie}`
        : 'Bekijk beschikbare caravans op Goboony',
    },
  ];
  const isGoboonyGekozen = (id: string, label: string) => profiel.voertuigType === id
    && (reisStijl !== 'fly_drive' || profiel.huurVoertuigTerPlekke === label);
  const handleGoboonyClick = (id: string, label: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    handleKiesVoertuig(id, label);
  };

  return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                        <Van className="w-5 h-5 text-[#0B7A7B]" /> Kies jullie vervoermiddel
                      </h3>
                      <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">Stap 4 van 7</span>
                    </div>
    
                    <div className="grid auto-rows-fr grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'huur_camper', titel: 'Camper huren via RoadXplorer', sub: 'Luxe huurcampers met volledige uitrusting' },
                        { id: 'huur_auto', titel: 'Auto', sub: 'Huur een auto ter plekke' },
                        { id: 'huur_caravan', titel: 'Caravan huren via RoadXplorer', sub: 'Comfortabele huurcaravans voor onderweg' },
                        { id: 'eigen_camper', titel: 'Eigen camper'},
                        { id: 'eigen_caravan', titel: 'Eigen caravan'},
                        { id: 'fly_drive', titel: 'Vlieg &amp; Huur ter plekke', sub: 'Vlieg naar bestemming en huur een camper ter plekke' },
                        { id: 'eigen_auto', titel: 'Eigen auto'},
                      ].filter((v) => {
                        if (reisStijl === 'fly_drive') return v.id === 'huur_camper' || v.id === 'huur_auto' || v.id === 'huur_caravan';
                        return v.id === 'eigen_camper' || v.id === 'eigen_caravan' || v.id === 'eigen_auto';
                      }).map((v) => {
                        const isHuurVoertuig = v.id === 'huur_camper' || v.id === 'huur_auto' || v.id === 'huur_caravan';
                        const titel = reisStijl === 'fly_drive' && isHuurVoertuig
                          ? (v.id === 'huur_camper' ? 'Camper' : v.id === 'huur_auto' ? 'Auto' : 'Caravan')
                          : v.titel;
                        const sub = reisStijl === 'fly_drive' && isHuurVoertuig
                          ? (v.id === 'huur_camper'
                            ? 'Camper ter plekke — eigen of gehuurd'
                            : v.id === 'huur_auto'
                              ? 'Auto ter plekke — eigen of gehuurd'
                              : 'Caravan ter plekke — eigen of gehuurd')
                          : v.sub;
                        const viaGoboonyGekozen = reisStijl === 'fly_drive'
                          && ((v.id === 'huur_camper' && isGoboonyGekozen('huur_camper', GOBOONY_HUURCAMPER_LABEL))
                            || (v.id === 'huur_caravan' && isGoboonyGekozen('huur_caravan', GOBOONY_HUURCARAVAN_LABEL)));
                        const isGekozen = profiel.voertuigType === v.id && !viaGoboonyGekozen;
                        return (
                          <button 
                            key={v.id} 
                            type="button" 
                            onClick={() => handleKiesVoertuig(v.id, titel)} 
                            className={`flex h-full min-h-[96px] flex-col gap-1 p-3.5 ${selectieKaartClass(isGekozen)}`}
                          >
                            <span className={`text-[9px] font-extrabold uppercase tracking-wider ${isGekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                            <p className={`font-extrabold ${sub ? 'text-sm' : 'text-[13px]'}`}>{titel}</p>
                            {sub && <p className={`text-[11px] ${isGekozen ? 'text-gray-300' : 'text-gray-500'}`}>{sub}</p>}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid auto-rows-fr grid-cols-1 sm:grid-cols-2 gap-3">
                      {goboonyOpties.map((optie) => {
                        const gekozen = isGoboonyGekozen(optie.id, optie.label);
                        return (
                          <a
                            key={optie.id}
                            href={optie.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleGoboonyClick(optie.id, optie.label)}
                            className={`flex h-full min-h-[96px] flex-col gap-1 p-3.5 ${selectieKaartClass(gekozen)}`}
                          >
                            <span className={`text-[9px] font-extrabold uppercase tracking-wider ${gekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                            <span className="flex items-center gap-1.5">
                              <span className={`font-extrabold text-sm ${gekozen ? 'text-white' : 'text-[#0B2735]'}`}>{optie.label}</span>
                              <ExternalLink
                                aria-hidden="true"
                                className={`h-3.5 w-3.5 shrink-0 ${gekozen ? 'text-gray-300' : 'text-[#0B7A7B]'}`}
                                strokeWidth={2.2}
                              />
                            </span>
                            <span className={`text-[11px] ${gekozen ? 'text-gray-300' : 'text-gray-500'}`}>{optie.sub}</span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
  );
}
