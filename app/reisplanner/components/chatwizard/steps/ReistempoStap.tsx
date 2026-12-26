import type React from 'react';
import { Check, ChevronDown, Gauge } from 'lucide-react';
import AantalStapper from '../AantalStapper';
import { REISTEMPO_OPTIES, REISTEMPO_TOEPASSING_OPTIES, STAPPEN_LIJST } from '../constants';
import { bevestigKnopClass, selectieIcoonClass, selectieKaartClass, PREMIUM_LABEL_CLASS, PREMIUM_SELECT_CLASS } from '../style-utils';
import type { ReisProfiel, ReisTempo, ReisTempoToepassing } from '../types';

interface ReistempoStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  handleBevestigReistempo: () => void;
}

export default function ReistempoStap({
  profiel,
  setProfiel,
  reisStijl,
  handleBevestigReistempo,
}: ReistempoStapProps) {
  const stapNr = STAPPEN_LIJST.find((s) => s.id === 'reistempo')?.nr || 6;
  const totaal = STAPPEN_LIJST.length;
  const gekozenTempo = (profiel.reistempo || '') as ReisTempo | '';
  const toepassing = (profiel.reistempoToepassing || 'beide') as ReisTempoToepassing;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
          <Gauge className="w-5 h-5 text-[#0B7A7B]" /> Reistempo
        </h3>
        <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">
          Stap {stapNr} van {totaal}
        </span>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-gray-700">Hoe willen jullie de reis maken?</p>
        <div className="grid grid-cols-1 gap-2.5">
          {REISTEMPO_OPTIES.map((optie) => {
            const Icon = optie.Icon;
            const actief = gekozenTempo === optie.id;
            return (
              <button
                key={optie.id}
                type="button"
                onClick={() => setProfiel((p: any) => ({
                  ...p,
                  reistempo: optie.id,
                  reistempoToepassing: optie.id === 'reis_is_de_vakantie' ? (p.reistempoToepassing || 'beide') : 'beide',
                }))}
                className={`relative flex items-start gap-3 p-4 ${selectieKaartClass(actief)}`}
                aria-pressed={actief}
              >
                <span className={selectieIcoonClass(actief, 'h-9 w-9')}>
                  <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-sm">{optie.titel}</p>
                  <p className={`text-[11px] mt-1 leading-snug ${actief ? 'text-white/65' : 'text-gray-500'}`}>{optie.beschrijving}</p>
                </div>
                {actief && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F1C96B]" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>

      {gekozenTempo === 'reis_is_de_vakantie' && (
        <div className="space-y-2 rounded-2xl border border-[#0B7A7B]/15 bg-[#F7FCFB] p-4">
          <p className={PREMIUM_LABEL_CLASS}>Waarop moeten we dit toepassen?</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {REISTEMPO_TOEPASSING_OPTIES.map((opt) => {
              const actief = toepassing === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProfiel((p: any) => ({ ...p, reistempoToepassing: opt.id }))}
                  aria-pressed={actief}
                  className={`px-3 py-2.5 text-xs font-extrabold ${selectieKaartClass(actief, 'text-center')}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] leading-relaxed text-gray-500">
            Bij “Heen- en terugreis” behandelt ReX beide doorreisdagen als vakantiedagen met kortere etappes en highlights; dat kan ten koste gaan van nachten op de eindbestemming binnen dezelfde reisduur.
          </p>
        </div>
      )}

      {reisStijl !== 'fly_drive' && (
        <div className="space-y-4">
          <div className={`space-y-3 p-4 rounded-2xl border border-[#0B7A7B]/10 bg-white/70`}>
            <AantalStapper
              label="Wat is je maximale rijtijd op de heen-/terugreis (doorreis)"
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

          {/* Tolwegen/vignetten: dropdown zonder standaardkeuze */}
          <div>
            <label className={PREMIUM_LABEL_CLASS}>Tolwegen / vignetten</label>
            <div className="relative">
              <select
                value={profiel.tolwegenVoorkeur || ''}
                onChange={(e) => setProfiel((p: any) => ({ ...p, tolwegenVoorkeur: e.target.value }))}
                className={PREMIUM_SELECT_CLASS}
              >
                <option value="" disabled>Maak een keuze voor tolwegen/vignetten</option>
                <option value="Snelste route (tol/vignet mag)">Snelste route (tol/vignet mag)</option>
                <option value="Liever tolwegen vermijden waar mogelijk">Liever tolwegen vermijden waar mogelijk</option>
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
            </div>
          </div>
        </div>
      )}

      {reisStijl === 'fly_drive' && (
        <div className="rounded-2xl border border-[#0B7A7B]/10 bg-white/70 p-4">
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

      <button type="button" onClick={handleBevestigReistempo} className={bevestigKnopClass()}>
        Bevestig reistempo &amp; rijtijden &rarr;
      </button>
    </div>
  );
}
