import type React from 'react';
import { ChevronDown, AlertTriangle } from 'lucide-react';
import { PREMIUM_FIELD_CLASS, PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, PREMIUM_SELECT_CLASS, bevestigKnopClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface VoertuigDetailsStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  camperType?: string | null;
  selectCamperType: (value: string) => void;
  caravanType?: string | null;
  selectCaravanType: (value: string) => void;
  handleBevestigVoertuigDetails: () => void;
  onTerugNaarVoertuigKeuze: () => void;
}

const MAAT_FIELDS_CAMPER = [
  { veld: 'lengteMeter', label: 'Lengte (m)', standaard: 6.0, stap: 0.1, min: 3, max: 15 },
  { veld: 'hoogteMeter', label: 'Hoogte (m)', standaard: 2.8, stap: 0.05, min: 1.5, max: 4.5 },
  { veld: 'breedteMeter', label: 'Breedte (m)', standaard: 2.3, stap: 0.05, min: 1.5, max: 3.2 },
  { veld: 'gewichtKg', label: 'Gewicht (kg)', standaard: 3100, stap: 50, min: 500, max: 12000 },
] as const;

const MAAT_FIELDS_CARAVAN = [
  { veld: 'lengteMeter', label: 'Lengte caravan (m)', standaard: 5.0, stap: 0.1, min: 2, max: 12 },
  { veld: 'hoogteMeter', label: 'Hoogte (m)', standaard: 2.6, stap: 0.05, min: 1.5, max: 4 },
  { veld: 'breedteMeter', label: 'Breedte (m)', standaard: 2.3, stap: 0.05, min: 1.5, max: 3 },
  { veld: 'gewichtKg', label: 'Totaalgewicht (kg)', standaard: 3500, stap: 50, min: 500, max: 12000 },
] as const;

export default function VoertuigDetailsStap({
  profiel,
  setProfiel,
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

  const isCamperOfCaravan = profiel.voertuigType === 'eigen_camper' || profiel.voertuigType === 'eigen_caravan';
  const maatVelden = profiel.voertuigType === 'eigen_caravan' ? MAAT_FIELDS_CARAVAN : MAAT_FIELDS_CAMPER;

  const zetMaat = (veld: string, waarde: string) => {
    const genormaliseerd = waarde.replace(',', '.');
    const nummer = genormaliseerd === '' ? 0 : Number(genormaliseerd);
    setProfiel((prev: any) => ({ ...prev, [veld]: Number.isFinite(nummer) ? nummer : 0 }));
  };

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
          </div>
        )}
      </div>

      {isCamperOfCaravan && (
        <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
          <div>
            <label className={PREMIUM_LABEL_CLASS}>Voertuigafmetingen</label>
            <p className="text-[10px] leading-relaxed text-gray-500">
              Deze maten gebruiken we om de route af te stemmen op jullie {profiel.voertuigType === 'eigen_caravan' ? 'caravan' : 'camper'} en om lage bruggen, smalle wegen en gewichtsbeperkingen te vermijden.
              {profiel.voertuigType === 'eigen_camper' && String(profiel.camperType || '').toLowerCase().includes('bus') && (
                <> Een buscamper rijdt standaard met het auto-profiel; boven 2,8 m hoogte, 6,0 m lengte of 3.500 kg schakelen we automatisch over naar het HGV-profiel met hoogte- en gewichtsbeperkingen.</>
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {maatVelden.map(({ veld, label, standaard, stap, min, max }) => {
              const huidig = Number((profiel as any)[veld]);
              const waarde = Number.isFinite(huidig) && huidig > 0 ? huidig : standaard;
              return (
                <label key={veld} className="block">
                  <span className={PREMIUM_LABEL_CLASS}>{label}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step={stap}
                    min={min}
                    max={max}
                    value={waarde}
                    onChange={(e) => zetMaat(veld, e.target.value)}
                    className={`${PREMIUM_FIELD_CLASS} px-3 py-2 text-xs`}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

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
