import { ChevronDown, AlertTriangle } from 'lucide-react';
import { PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, PREMIUM_SELECT_CLASS, bevestigKnopClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface VoertuigDetailsStapProps {
  profiel: ReisProfiel;
  camperType?: string | null;
  selectCamperType: (value: string) => void;
  caravanType?: string | null;
  selectCaravanType: (value: string) => void;
  handleBevestigVoertuigDetails: () => void;
  onTerugNaarVoertuigKeuze: () => void;
}

export default function VoertuigDetailsStap({
  profiel,
  camperType,
  selectCamperType,
  caravanType,
  selectCaravanType,
  handleBevestigVoertuigDetails,
  onTerugNaarVoertuigKeuze,
}: VoertuigDetailsStapProps) {
  const isLegacyHuurVoertuig = profiel.voertuigType === 'huur_camper'
    || profiel.voertuigType === 'huur_caravan'
    || profiel.voertuigType === 'huur_auto';

  if (isLegacyHuurVoertuig) {
    return (
      <div className={`space-y-3 p-5 text-center ${PREMIUM_PANE_CLASS}`}>
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
          <AlertTriangle className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-extrabold text-[#0B2735]">Deze huurvoertuigoptie is niet meer beschikbaar</h3>
        <p className="text-[11px] leading-relaxed text-gray-500">
          Huurcampers en huurcaravans via RoadXplorer worden niet meer ondersteund in de reisplanner.
          Kies een eigen voertuig of Fly &amp; Drive om verder te gaan.
        </p>
        <button type="button" onClick={onTerugNaarVoertuigKeuze} className={bevestigKnopClass()}>
          Terug naar voertuigkeuze
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      <button
        type="button"
        onClick={handleBevestigVoertuigDetails}
        className={bevestigKnopClass()}
      >
        Kies route-stijlen &rarr;
      </button>
    </div>
  );
}
