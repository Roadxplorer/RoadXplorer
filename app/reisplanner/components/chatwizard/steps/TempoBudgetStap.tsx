import type React from 'react';
import { Check, Gauge } from 'lucide-react';
import { SFEER_OPTIES, STAPPEN_LIJST, interessesVoorSfeer } from '../constants';
import { PREMIUM_FIELD_CLASS, PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, bevestigKnopClass, selectieIcoonClass, selectieKaartClass } from '../style-utils';
import OvernachtingsVoorkeuren from './OvernachtingsVoorkeuren';
import AantalStapper from '../AantalStapper';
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

const REISRITME_OPTIES = [
  { waarde: 'Rustig', titel: 'Rustig', desc: 'Veel rustdagen, vaker 2 nachten op dezelfde plek' },
  { waarde: 'Evenwichtig tempo', titel: 'Evenwichtig tempo', desc: 'Afwisseling tussen reizen en ontspannen' },
  { waarde: 'Actief', titel: 'Actief', desc: 'Meer highlights per dag, minder lange rustdagen' },
];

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
  const stapNr = STAPPEN_LIJST.find((s) => s.id === 'tempo_budget')?.nr || 7;
  const totaal = STAPPEN_LIJST.length;
  const actiefReisritme = String(profiel.reisritme || '');
  const isRustig = actiefReisritme.toLowerCase().includes('rustig');
  const isActief = actiefReisritme.toLowerCase().includes('actief');
  const isEvenwichtig = !isRustig && !isActief && actiefReisritme.toLowerCase().includes('evenwichtig');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
          <Gauge className="w-5 h-5 text-[#0B7A7B]" /> Sfeer voorkeur &amp; overnachtingen
        </h3>
        <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">
          Stap {stapNr} van {totaal}
        </span>
      </div>

      {/* Sfeer */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-gray-700 block">Wat voor soort reis zoeken jullie?</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SFEER_OPTIES.map((sf) => {
            const Icon = sf.icoon;
            const isActief = (profiel.sfeer || []).some((s: string) => String(s).toLowerCase() === sf.label.toLowerCase() || s === sf.id);
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => toggleSfeer(sf.id)}
                className={`relative flex items-start gap-3 p-3.5 ${selectieKaartClass(isActief)}`}
                aria-pressed={isActief}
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

      {/* Reisritme */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-gray-700 block">Reisritme</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {REISRITME_OPTIES.map((optie) => {
            const actief = optie.waarde === 'Rustig' ? isRustig
              : optie.waarde === 'Actief' ? isActief
                : isEvenwichtig;
            return (
              <button
                key={optie.waarde}
                type="button"
                onClick={() => setProfiel((p: any) => ({ ...p, reisritme: optie.waarde }))}
                aria-pressed={actief}
                className={`relative p-3.5 text-left ${selectieKaartClass(actief)}`}
              >
                <p className="font-extrabold text-xs">{optie.titel}</p>
                <p className={`text-[10px] mt-1 leading-snug ${actief ? 'text-white/60' : 'text-gray-500'}`}>{optie.desc}</p>
                {actief && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
        {reisStijl === 'fly_drive' && (
          <div className="rounded-2xl border border-[#0B7A7B]/10 bg-white/70 p-4">
            <AantalStapper
              label="Max rij-uren per dag op bestemming"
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
      </div>

      {/* Interesses en bezienswaardigheden */}
      <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
        <div>
          <p className="text-xs font-extrabold text-[#0B2735]">Interesses en bezienswaardigheden</p>
          <p className="text-[10px] font-medium text-gray-500">Kies meerdere interesses en vul eventuele must-sees aan.</p>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">Interesses (kies meerdere)</label>
          <p className="text-[10px] text-gray-500 -mt-1 mb-1.5">
            {(profiel.sfeer || []).length > 0
              ? 'De interesses zijn afgestemd op je gekozen sfeer.'
              : 'Kies eerst een sfeer hierboven voor gerichtere interesses; zonder sfeer zie je alle opties.'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {interessesVoorSfeer(profiel.sfeer).filter((item) => item !== 'Rustdagen op camping' || Boolean(profiel.campingOvernachtingen)).map((item) => {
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

      {/* Hoe willen jullie overnachten */}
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

      <button type="button" onClick={handleBevestigTempoBudget} className={bevestigKnopClass()}>
        Bevestig sfeer &amp; overnachtingen &rarr;
      </button>
    </div>
  );
}
