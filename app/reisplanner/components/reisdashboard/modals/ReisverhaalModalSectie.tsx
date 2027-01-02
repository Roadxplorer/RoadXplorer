'use client';

import { type DagboekData, type DagboekItem } from '../../../dagboek-opslag';
import NavigatieKeuzeModal, { type NavigatieContext } from '../../navigatie-keuzemodal';
import { bouwNavigatieUrl } from '@/lib/navigatie-apps';
import type { NavigatieAppId } from '@/lib/navigatie-apps';
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import type { ReisverhaalModalProps } from '../../reisverhaal-modal';

interface ReisverhaalModalSectieProps {
  ReisverhaalModal: ComponentType<ReisverhaalModalProps>;
  brandstofPrijs: number;
  dagLijst: any[];
  dagboek: DagboekData;
  effectiefVerbruik: number;
  handleExportGpx: () => Promise<void>;
  handleRemoveDag: (index: number) => void;
  kaartRoute: any;
  navContext: NavigatieContext | null;
  navModalModus: "keuze" | "instellingen";
  navModalOpen: boolean;
  navStandaard: NavigatieAppId | null;
  profiel: any;
  reisSleutel: string;
  reisverhaalStartIdx: number;
  setActiveDayIdx: Dispatch<SetStateAction<number>>;
  setNavModalModus: Dispatch<SetStateAction<"keuze" | "instellingen">>;
  setNavModalOpen: Dispatch<SetStateAction<boolean>>;
  setShowVerhaalModal: Dispatch<SetStateAction<boolean>>;
  showVerhaalModal: boolean;
  wijzigDagboekItem: (sleutel: string, wijziging: (huidig: DagboekItem) => DagboekItem) => void;
  wijzigNavStandaard: (app: NavigatieAppId | null) => void;
}

export default function ReisverhaalModalSectie({ ReisverhaalModal, brandstofPrijs, dagLijst, dagboek, effectiefVerbruik, handleExportGpx, handleRemoveDag, kaartRoute, navContext, navModalModus, navModalOpen, navStandaard, profiel, reisSleutel, reisverhaalStartIdx, setActiveDayIdx, setNavModalModus, setNavModalOpen, setShowVerhaalModal, showVerhaalModal, wijzigDagboekItem, wijzigNavStandaard }: ReisverhaalModalSectieProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: REISVERHAAL & FOTO'S                                    */}
      {/* ============================================================== */}
      <NavigatieKeuzeModal
        open={navModalOpen}
        modus={navModalModus}
        context={navContext}
        standaard={navStandaard}
        onStandaardChange={wijzigNavStandaard}
        onNavigeer={(app) => {
          if (navContext) window.open(bouwNavigatieUrl(app, navContext.doel), '_blank', 'noopener,noreferrer');
          setNavModalOpen(false);
        }}
        onGpx={() => {
          setNavModalOpen(false);
          void handleExportGpx();
        }}
        onOpenInstellingen={() => setNavModalModus('instellingen')}
        onClose={() => setNavModalOpen(false)}
      />

      {showVerhaalModal && (
        <ReisverhaalModal
          open={showVerhaalModal}
          dagen={dagLijst}
          startIndex={reisverhaalStartIdx}
          reisSleutel={reisSleutel}
          profiel={profiel}
          dagboek={dagboek}
          routeGeometry={Array.isArray(kaartRoute?.geometry) ? kaartRoute.geometry as Array<[number, number]> : null}
          effectiefVerbruik={effectiefVerbruik}
          brandstofPrijs={brandstofPrijs}
          onDagboekWijzigen={wijzigDagboekItem}
          onActiveDagChange={(idx) => setActiveDayIdx(idx)}
          onVerwijderDag={(idx) => handleRemoveDag(idx)}
          onClose={() => setShowVerhaalModal(false)}
        />
      )}

    </>
  );
}
