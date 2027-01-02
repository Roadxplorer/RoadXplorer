'use client';

import RexPopup from './reisdashboard/modals/RexPopup';
import UnsavedChangesModal from './reisdashboard/modals/UnsavedChangesModal';
import DashboardHeader from './reisdashboard/sections/DashboardHeader';
import DagplanningKolom from './reisdashboard/sections/DagplanningKolom';
import KaartKolom from './reisdashboard/sections/KaartKolom';
import RexWeerNotitiesKolom from './reisdashboard/sections/RexWeerNotitiesKolom';
import HighlightExplorerModal from './reisdashboard/modals/HighlightExplorerModal';
import HighlightEditModal from './reisdashboard/modals/HighlightEditModal';
import RouteEditModal from './reisdashboard/modals/RouteEditModal';
import FullPlanningModal from './reisdashboard/modals/FullPlanningModal';
import DayEditModal from './reisdashboard/modals/DayEditModal';
import TripEditModal from './reisdashboard/modals/TripEditModal';
import CampingsModal from './reisdashboard/modals/CampingsModal';
import ChecklistModal from './reisdashboard/modals/ChecklistModal';
import ReiscodeModal from './reisdashboard/modals/ReiscodeModal';
import HerstelEmailPaneel from './reisdashboard/modals/HerstelEmailPaneel';
import DeleteTripModal from './reisdashboard/modals/DeleteTripModal';
import NotesModal from './reisdashboard/modals/NotesModal';
import RexRecommendationsModal from './reisdashboard/modals/RexRecommendationsModal';
import VehicleNameModal from './reisdashboard/modals/VehicleNameModal';
import BookingsModal from './reisdashboard/modals/BookingsModal';
import ReisverhaalModalSectie from './reisdashboard/modals/ReisverhaalModalSectie';
import BudgetSplitterModal from './reisdashboard/modals/BudgetSplitterModal';
import { clone, formatDatum, afstandKmTussen, voegDagHighlightsSamen, downloadBlob, coordsVan, normaliseerPdfKleuren, xmlEscape } from './reisdashboard/helpers';

import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Car, Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';

const InteractieveKaart = dynamic(() => import('./interactievekaart'), {
  ssr: false,
  loading: () => <div className="w-full h-full min-h-[420px] animate-pulse bg-[#0B2735]/5" />,
});
const WeatherWidget = dynamic(() => import('./weatherwidget'), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-2xl bg-gray-100" />,
});
const DailyWeatherForecastCard = dynamic(
  () => import('./weatherwidget').then((m) => ({ default: m.DailyWeatherForecastCard })),
  { ssr: false, loading: () => <div className="h-40 animate-pulse rounded-2xl bg-gray-100" /> }
);
const ReisverhaalModal = dynamic(() => import('./reisverhaal-modal'), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm" />,
});
import { bewaarDagboekMetadata, laadDagboekLokaal, verwijderDagboekFoto, verwijderDagboekFotosVoorDag, voegDagboekFotosToe, wisExifGegevensVoorDag, type DagboekData, type DagboekFoto, type DagboekItem } from '../dagboek-opslag';
import { fetchDestinationImage, fetchPlaceImage, fetchHeroImage, premiumUniekeReeks, kiesUniekePremiumFoto, getDestinationImage, normaliseerFotoUrl } from './destination-images';

import { getConcreteWandelingen } from '../wandelingen';
import { parseReisvoorzieningen, type Reisvoorziening } from '../reisvoorzieningen';

import { bepaalToegestaneHighlightCategorieen, normaliseerHighlightCategorie } from '../highlight-categorie';
import { filterHighlightsOpRoute } from '../highlight-ligging';
import { getCampingLinks } from '@/lib/campinglinks';
import { bepaalVerblijfType, isHotelVerblijf } from '@/lib/verblijf';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { getLandTips, getHuisdierTips } from '@/lib/landtips';
import { verrijkOvernachtingenMetEchteData, vulOntbrekendeOvernachtingenAan } from '../lodging-client';
import { WORLD_DESTINATIONS } from './chatwizard/constants';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import { kiesVoertuigFoto } from '@/lib/voertuig-fotos';
import { useNavigatieVoorkeur, type NavigatieContext } from './navigatie-keuzemodal';
import { bouwNavigatieUrl, heeftVoertuigBeperkingen, voertuigAfmetingenSamenvatting, type NavigatieDoel, type NavigatiePunt } from '@/lib/navigatie-apps';
import { berekenReisbudget, normaliseerReisbudget, maakReisbudgetKosten, type ReisbudgetCategorie } from '@/lib/reisbudget';

interface ReisDashboardProps {
  profiel?: any;
  setProfiel?: React.Dispatch<React.SetStateAction<any>>;
  setStap?: (stap: any) => void;
  displayVertrek?: string;
  displayBestemming?: string;
  getGekozenVoertuigLabel?: () => string;
  voegDagToe?: () => void;
  verwijderDag?: (idx: number) => void;
  setActieveDagDetail?: (dag: any) => void;
  genereerVolledigeDagPlanning?: () => Promise<void>;
  onUpdateDag?: (bijgewerkteDag: any) => void;
  onUpdateReisvoorzieningen?: (reisvoorzieningen: Reisvoorziening[]) => Promise<void>;
  onOpenAuth?: () => void;
  onBackToDossier?: () => void;
  onUpgrade?: () => void;
  onDeleteTrip?: () => Promise<{ ok: boolean; error?: string } | void> | void;
  isPremium?: boolean;
  tripsCount?: number;
  /** Alleen in de wizard: automatisch genereren wanneer er nog geen planning is. */
  autoGenereerPlanning?: boolean;
  /** Generatiestatus in gedeelde modus (wie genereert, of de route al klaar is). */
  generationInfo?: any | null;
  /** Of we in gedeelde (multi-user) modus draaien — blokkeert auto-generatie. */
  isSharedMode?: boolean;
  /** Rol van de huidige deelnemer ('edit'|'view'). */
  shareRole?: 'edit' | 'view';
  /** Vaste hero-achtergrond (bv. /homepage background.webp in Mijn reis). */
  heroAchtergrondFoto?: string;
  /** Vergroot de kaartkolom zodat die tegen de zijkaarten aan valt (Mijn reis). */
  kaartTegenRanden?: boolean;
  /** Donker kaartenpalet (zoals het live reisdossier), alleen kleuren (Mijn reis). */
  donkereKaarten?: boolean;
  /** Gedeelde-samenwerkingsbalk; wordt onder de reiscode getoond. */
  samenBanner?: React.ReactNode;
  /** Reiscode voor opslaan/delen/bevestigen (solo of gedeeld). */
  reisCode?: string | null;
  reisModus?: 'shared' | 'personal';
  onSaveReiscode?: (planData: any) => Promise<{ ok: boolean; token?: string; error?: string } | null>;
  /** ReX tonen maar niet interactief maken (bijv. bij een voorbeeldreis). */
  rexUitgeschakeld?: boolean;
  /** Voorbeeldreis: lokaal aanpasbaar, maar nooit opslaan onder een reiscode. */
  isVoorbeeldReis?: boolean;
  /** Reis is geopend uit de database; geen extra API-calls voor verrijking/route/weer. */
  isOpgeslagenReis?: boolean;
}

export default function ReisDashboard({
  profiel = {},
  setProfiel,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  setActieveDagDetail,
  genereerVolledigeDagPlanning,
  onUpdateDag,
  onUpdateReisvoorzieningen,
  onOpenAuth,
  onBackToDossier,
  onUpgrade,
  onDeleteTrip,
  isPremium = false,
  tripsCount = 0,
  autoGenereerPlanning = true,
  generationInfo,
  isSharedMode = false,
  shareRole,
  heroAchtergrondFoto,
  kaartTegenRanden = false,
  donkereKaarten = false,
  reisCode = null,
  reisModus = 'personal',
  onSaveReiscode,
  samenBanner,
  rexUitgeschakeld = false,
  isVoorbeeldReis = false,
  isOpgeslagenReis = false,
}: ReisDashboardProps) {
  const bestemming = displayBestemming || profiel?.bestemming || 'Nog te kiezen';
  const [kaartRoute, setKaartRoute] = useState<any>((profiel as any)?.kaartRoute || null);
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Nog te kiezen';
  const destinationImageQuery =
    (Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst[0]) ||
    bestemming.split(',')[0].trim();

  const startDatum = formatDatum(profiel?.startDatum) || '—';
  const eindDatum = formatDatum(profiel?.eindDatum, true) || '—';

  const voertuigTypeFallback = (() => {
    const vt = String(profiel?.voertuigType || '');
    if (vt === 'eigen_camper') return `Eigen camper - ${profiel?.camperType || 'camper'}`;
    if (vt === 'huur_camper') return 'Camper';
    if (vt === 'eigen_caravan') return `Eigen caravan - ${profiel?.caravanType || profiel?.autoMerkModel || 'caravan'}`;
    if (vt === 'huur_caravan') return 'Caravan';
    if (vt === 'eigen_auto') return 'Eigen auto';
    if (vt === 'huur_auto') return 'Auto';
    return '';
  })();
  const voertuigNaam = profiel?.voertuigLabelOverride
    ? profiel.voertuigLabelOverride
    : getGekozenVoertuigLabel
    ? getGekozenVoertuigLabel()
    : profiel?.gekozenHuurVoertuig?.title || voertuigTypeFallback || profiel?.autoMerkModel || 'Voertuig';

  const voertuigFoto = kiesVoertuigFoto(profiel);

  // State — uitsluitend echte AI-data uit de planning. Geen vaste voorbeelddata:
  // ontbreekt de planning (nog), dan tonen we een laadscherm en blijft ReX
  // genereren tot er echte output is (zie het laad-/retry-effect hieronder).
  const toegestaneHighlightCategorieen = bepaalToegestaneHighlightCategorieen({
    specifiekeInteresses: profiel?.specifiekeInteresses,
    sfeer: profiel?.sfeer,
  });
  const highlightPastBijInteresse = (hl: any) => {
    if (!toegestaneHighlightCategorieen) return true;
    const categorie = normaliseerHighlightCategorie(hl?.categorie, { naam: hl?.naam, beschrijving: hl?.beschrijving });
    return toegestaneHighlightCategorieen.includes(categorie as any);
  };
  const aanbevolenDagVoorHighlight = (hl: any): { dagIdx: number; afstandKm: number } | null => {
    const lat = Number(hl?.lat ?? hl?.latitude);
    const lng = Number(hl?.lng ?? hl?.lon ?? hl?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    let beste: { dagIdx: number; afstandKm: number } | null = null;
    dagLijst.forEach((dag: any, dagIdx: number) => {
      const ankers: Array<[number, number]> = [];
      const voegAnker = (a: any, b: any) => {
        const aLat = Number(a);
        const bLng = Number(b);
        if (Number.isFinite(aLat) && Number.isFinite(bLng)) ankers.push([aLat, bLng]);
      };
      voegAnker(dag?.eindpuntLat, dag?.eindpuntLng);
      voegAnker(dag?.eindpuntCoords?.lat, dag?.eindpuntCoords?.lng ?? dag?.eindpuntCoords?.lon);
      voegAnker(dag?.startpuntLat, dag?.startpuntLng);
      voegAnker(dag?.acsiCamping?.lat, dag?.acsiCamping?.lng ?? dag?.acsiCamping?.lon);
      voegAnker(dag?.camping?.lat, dag?.camping?.lng ?? dag?.camping?.lon);
      voegAnker(dag?.overnachting?.lat, dag?.overnachting?.lng ?? dag?.overnachting?.lon);
      for (const extra of Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : []) {
        voegAnker(extra?.lat, extra?.lng ?? extra?.lon);
      }
      for (const [ankerLat, ankerLng] of ankers) {
        const afstandOk = afstandKmTussen(lat, lng, ankerLat, ankerLng);
        if (!beste || afstandOk < beste.afstandKm) beste = { dagIdx, afstandKm: afstandOk };
      }
    });
    return beste;
  };
  const vLatDashboard = Number(profiel?.vertrekLat);
  const vLngDashboard = Number(profiel?.vertrekLng);
  const dagLigtBijVertrek = (dag: any) => {
    if (!Number.isFinite(vLatDashboard) || !Number.isFinite(vLngDashboard)) return false;
    const lat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat);
    const lng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    return afstandKmTussen(vLatDashboard, vLngDashboard, lat, lng) < 25;
  };
  const normaliseerDagFotos = (dagen: any[]) => (Array.isArray(dagen) ? dagen : []).map((dag: any) => {
    const etappeType = String(dag?.etappeType || '').toLowerCase();
    const wandelingWeg = Boolean(dag?.wandeling) && (etappeType === 'terugreis' || (dagLigtBijVertrek(dag) && etappeType !== 'bestemming'));
    return {
      ...dag,
      ...(wandelingWeg ? { wandeling: null } : {}),
      ...(typeof dag?.foto === 'string' ? { foto: normaliseerFotoUrl(dag.foto) } : {}),
      ...(Array.isArray(dag?.extraHighlights)
        ? {
            extraHighlights: dag.extraHighlights
              .filter(highlightPastBijInteresse)
              .map((hl: any) => (
                typeof hl?.foto === 'string' ? { ...hl, foto: normaliseerFotoUrl(hl.foto) } : hl
              )),
          }
        : {}),
    };
  });
  const normaliseerHighlightFotos = (highlights: any[]) => (Array.isArray(highlights) ? highlights : [])
    .filter(highlightPastBijInteresse)
    .map((hl: any) => (
      typeof hl?.foto === 'string' ? { ...hl, foto: normaliseerFotoUrl(hl.foto) } : hl
    ));

  const [dagLijst, setDagLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    return normaliseerDagFotos(clone(src));
  });

  const lodgingRepairRef = useRef(false);

  // Gedeelde modus: neem een door een reisgenoot (via de claimende tab)
  // gegenereerde dagplanning direct over — deze tab deed de AI-call niet zelf
  // en moet niet de lokale lege startstand blijven tonen.
  useEffect(() => {
    const remote = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : null;
    if (remote && remote.length > 0 && JSON.stringify(remote) !== JSON.stringify(dagLijst)) {
      setDagLijst(normaliseerDagFotos(clone(remote)));
    }
    if (Array.isArray(profiel?.interessanteBezienswaardighedenKaart)) {
      const remoteHighlights = profiel.interessanteBezienswaardighedenKaart;
      const dagenVoorFilter = remote && remote.length > 0 ? remote : dagLijst;
      const gefilterd = filterHighlightsOpRoute(
        normaliseerHighlightFotos(clone(voegDagHighlightsSamen(remoteHighlights, dagenVoorFilter))),
        dagenVoorFilter,
        { vertrekLat: profiel?.vertrekLat, vertrekLng: profiel?.vertrekLng, maxAfstandKm: 45 }
      );
      if (JSON.stringify(gefilterd) !== JSON.stringify(highlightsLijst)) {
        setHighlightsLijst(gefilterd);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiel?.dagPlanningsLijst, profiel?.interessanteBezienswaardighedenKaart]);

  useEffect(() => {
    if (!isOpgeslagenReis || isSharedMode || rexUitgeschakeld || lodgingRepairRef.current) return;
    if (!Array.isArray(dagLijst) || dagLijst.length < 2) return;
    const mistOvernachting = dagLijst.slice(0, -1).some((dag: any) => !String(dag?.acsiCamping?.naam || '').trim());
    if (!mistOvernachting) return;
    lodgingRepairRef.current = true;
    void (async () => {
      try {
        const hersteld = await vulOntbrekendeOvernachtingenAan(profiel, dagLijst, {
          onUpdate: (tussen) => setDagLijst(tussen as any),
        });
        setDagLijst(hersteld as any);
        const volgende = { ...profiel, dagPlanningsLijst: hersteld, updated_at: new Date().toISOString() };
        setProfiel?.((prev: any) => ({ ...prev, dagPlanningsLijst: hersteld, updated_at: volgende.updated_at }));
        if (onSaveReiscode && !isSharedMode) await onSaveReiscode(volgende);
      } catch {
        /* bestaande weergave blijft werken */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpgeslagenReis, isSharedMode, rexUitgeschakeld, dagLijst, profiel, onSaveReiscode]);

  const kilometers = Array.isArray(dagLijst)
    ? dagLijst.reduce((sum, d) => sum + (Number(d?.rijAfstandKm) || 0), 0)
    : 0;
  const totaalRijUren = Array.isArray(dagLijst)
    ? dagLijst.reduce((sum, d) => sum + (Number(d?.rijUren) || 0), 0)
    : 0;
  const totaalRijUrenLabel = totaalRijUren > 0
    ? `${totaalRijUren % 1 === 0 ? totaalRijUren : totaalRijUren.toFixed(1).replace('.', ',')} uur`
    : '—';
  const bestemmingsSymbolen = (() => {
    const uitLijst = Array.isArray(profiel?.multiCountryLijst)
      ? profiel.multiCountryLijst.map((v: any) => String(v || '').trim()).filter(Boolean)
      : [];
    if (uitLijst.length > 0) return uitLijst;
    if (typeof bestemming === 'string' && bestemming && bestemming !== 'Nog te kiezen') {
      return [...new Set(bestemming.split(/[,/&]/).map((v) => v.trim()).filter(Boolean))];
    }
    return [];
  })();

  const [showBudgetSplitser, setShowBudgetSplitser] = useState(false);
  const [nieuweDeelnemer, setNieuweDeelnemer] = useState('');
  const [kostOmschrijving, setKostOmschrijving] = useState('');
  const [kostBedrag, setKostBedrag] = useState('');
  const [kostCategorie, setKostCategorie] = useState<ReisbudgetCategorie>('overig');
  const [kostBetaaldDoor, setKostBetaaldDoor] = useState('');
  const [kostGedeeldMet, setKostGedeeldMet] = useState<string[]>([]);
  const [showReiscodeModal, setShowReiscodeModal] = useState(false);
  const [reiscodeEmails, setReiscodeEmails] = useState('');
  const [showHerstelEmailPrompt, setShowHerstelEmailPrompt] = useState(false);
  const [showDeleteTripModal, setShowDeleteTripModal] = useState(false);
  const [deleteTripBezig, setDeleteTripBezig] = useState(false);
  const [deleteTripFout, setDeleteTripFout] = useState<string | null>(null);
  const [reiscodeBezig, setReiscodeBezig] = useState(false);
  const [reiscodeMelding, setReiscodeMelding] = useState<string | null>(null);
  const [reiscodeResultaten, setReiscodeResultaten] = useState<{ email: string; ok: boolean; fout?: string }[]>([]);
  const [reiscodeGekopieerd, setReiscodeGekopieerd] = useState<string | null>(null);
  const [brandstofPrijs, setBrandstofPrijs] = useState(1.95);
  const [verbruikPer100, setVerbruikPer100] = useState<number | null>(null);
  const [boekingenStatus, setBoekingenStatus] = useState<Record<string, boolean>>({});
  const [dagboek, setDagboek] = useState<DagboekData>({});
  const [lokaleDashboardDataGeladen, setLokaleDashboardDataGeladen] = useState(false);
  const reisSleutel = String(profiel?.reisId || profiel?.bestemming || bestemming || 'reis')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

  const isCaravanVoertuig = ['eigen_caravan', 'huur_caravan'].includes(String(profiel?.voertuigType || ''));
  const standaardVerbruik = isCaravanVoertuig ? 10 : (['eigen_camper', 'huur_camper'].includes(String(profiel?.voertuigType || '')) ? 11 : 7);
  const effectiefVerbruik = verbruikPer100 ?? standaardVerbruik;
  const budgetBand: [number, number | null] | null =
    profiel?.campingOvernachtingen !== false && profiel?.budgetNiveau === 'Budget' ? [20, 75]
    : profiel?.campingOvernachtingen !== false && profiel?.budgetNiveau === 'Comfort' ? [75, 150]
    : profiel?.campingOvernachtingen !== false && profiel?.budgetNiveau === 'Luxe' ? [180, null]
    : profiel?.hotelOvernachtingen === true && profiel?.hotelComfortNiveau === 'Budget' ? [45, 75]
    : profiel?.hotelOvernachtingen === true && profiel?.hotelComfortNiveau === 'Comfort' ? [90, 150]
    : profiel?.hotelOvernachtingen === true && profiel?.hotelComfortNiveau === 'Luxe' ? [180, null]
    : null;
  const budgetBandLabel =
    profiel?.campingOvernachtingen !== false && profiel?.budgetNiveau
      ? profiel.budgetNiveau
      : profiel?.hotelOvernachtingen === true && profiel?.hotelComfortNiveau
        ? `${profiel.hotelComfortNiveau} (hotels)`
        : '';
  const kostenOverzicht = useMemo(() => {
    const totaalKm = dagLijst.reduce((som: number, d: any) => som + (Number(d?.rijAfstandKm) || 0), 0) || kilometers;
    const brandstof = (totaalKm / 100) * effectiefVerbruik * brandstofPrijs;
    let campingBekend = 0;
    let campingsZonderPrijs = 0;
    for (const dag of dagLijst) {
      const camping = dag?.acsiCamping || dag?.overnachting || null;
      if (!camping || (!camping.naam && typeof camping !== 'string')) continue;
      const prijs = Number(camping?.prijs);
      if (Number.isFinite(prijs) && prijs > 0) campingBekend += prijs;
      else campingsZonderPrijs += 1;
    }
    const nachten = Math.max(1, dagLijst.length || Number(profiel?.totaalNachten) || 0);
    const dagbudgetMin = budgetBand ? nachten * budgetBand[0] : null;
    const dagbudgetMax = budgetBand ? (budgetBand[1] != null ? nachten * budgetBand[1] : null) : null;
    return {
      totaalKm,
      brandstof,
      campingBekend,
      campingsZonderPrijs,
      bekendTotaal: brandstof + campingBekend,
      nachten,
      dagbudgetMin,
      dagbudgetMax,
    };
  }, [dagLijst, kilometers, effectiefVerbruik, brandstofPrijs, profiel?.totaalNachten, budgetBand]);

  const campingBoekingen = useMemo(() => {
    const lijst: any[] = [];
    dagLijst.forEach((dag: any, idx: number) => {
      const camping = dag?.acsiCamping || (typeof dag?.overnachting === 'string' ? { naam: dag.overnachting } : dag?.overnachting);
      const naam = String(camping?.naam || '').trim();
      if (!naam) return;
      const sleutel = `${idx}-${naam}`;
      const prijs = Number(camping?.prijs);
      const campingLinks = getCampingLinks(
        naam,
        String(camping?.plaats || camping?.regio || dag?.eindpunt || ''),
        camping?.affiliateUrl || camping?.url || camping?.boekingsUrl || camping?.website || null
      );
      const url = campingLinks.directUrl || campingLinks.zoekUrl;
      let prijsLabel = 'Prijs onbekend';
      if (Number.isFinite(prijs) && prijs > 0 && budgetBand) {
        if (budgetBand[1] != null && prijs > budgetBand[1]) prijsLabel = 'Boven dagbudget';
        else if (prijs < budgetBand[0]) prijsLabel = 'Voordelig';
        else prijsLabel = 'Past binnen budget';
      } else if (Number.isFinite(prijs) && prijs > 0) {
        prijsLabel = 'Prijs bekend';
      }
      lijst.push({
        sleutel,
        naam,
        dagLabel: dag?.dagNr || `Dag ${idx + 1}`,
        datum: dag?.datum || '',
        plaats: dag?.eindpunt || dag?.startpunt || '',
        prijs: Number.isFinite(prijs) && prijs > 0 ? prijs : null,
        prijsLabel,
        url,
      });
    });
    return lijst;
  }, [dagLijst, budgetBand]);

  const drukteVoorDatum = (iso?: string | null) => {
    if (!iso) return { label: 'Onbekend', uitleg: 'Geen datum bekend.', kleur: 'bg-gray-100 text-gray-600 border-gray-200' };
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return { label: 'Onbekend', uitleg: 'Geen geldige datum.', kleur: 'bg-gray-100 text-gray-600 border-gray-200' };
    const maand = d.getMonth() + 1;
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    let niveau = (maand === 7 || maand === 8) ? 2 : ((maand === 5 || maand === 6 || maand === 9) ? 1 : 0);
    if (weekend) niveau = Math.min(2, niveau + 1);
    if (niveau >= 2) return { label: 'Druk', uitleg: maand === 7 || maand === 8 ? 'Hoogseizoen/zomervakantie.' : 'Weekend in een populaire reismaand.', kleur: 'bg-rose-50 text-rose-700 border-rose-200' };
    if (niveau === 1) return { label: 'Gemiddeld', uitleg: weekend ? 'Weekend in een tussenmaand.' : 'Buiten de piekmaanden.', kleur: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { label: 'Rustig', uitleg: 'Buiten de schoolvakanties en het weekend.', kleur: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  };

  const dagSleutelVoor = (idx: number) => String(dagLijst[idx]?.dagNr || `dag-${idx + 1}`);
  const voegDagboekNotitieToe = (sleutel: string, notitie: string) => {
    setDagboek((prev) => ({ ...prev, [sleutel]: { ...(prev[sleutel] || { notitie: '', fotos: [] }), notitie, verhaalBron: 'gebruiker' } }));
  };
  const wijzigDagboekItem = useCallback((sleutel: string, wijziging: (huidig: DagboekItem) => DagboekItem) => {
    setDagboek((prev) => {
      const huidig = prev[sleutel] || { notitie: '', fotos: [] };
      return { ...prev, [sleutel]: wijziging(huidig) };
    });
  }, []);
  const stripFotoExif = (foto: DagboekFoto): DagboekFoto => {
    const kopie: DagboekFoto = { ...foto };
    delete kopie.genomenOp;
    delete kopie.locatieNaam;
    delete kopie.locatieDagIdx;
    return kopie;
  };
  const wijzigDagExifGebruik = async (sleutel: string, aan: boolean) => {
    setDagboek((prev) => ({
      ...prev,
      [sleutel]: {
        ...(prev[sleutel] || { notitie: '', fotos: [] }),
        exifGebruik: aan,
        ...(aan ? {} : { fotos: (prev[sleutel]?.fotos || []).map(stripFotoExif) }),
      },
    }));
    if (!aan && !isVoorbeeldReis) {
      try { await wisExifGegevensVoorDag(reisSleutel, sleutel); } catch { /* lokale opschoning is best effort */ }
    }
  };
  const voegDagFotoToe = async (sleutel: string, files: FileList | null) => {
    if (isVoorbeeldReis) {
      setToast('Voorbeeldreis: foto\'s worden niet opgeslagen.');
      return;
    }
    if (!files || files.length === 0) return;
    const huidig = dagboek[sleutel]?.fotos || [];
    const dagIndex = dagLijst.findIndex((_, i) => dagSleutelVoor(i) === sleutel);
    const resultaat = await voegDagboekFotosToe(reisSleutel, sleutel, files, huidig.length, {
      exifGebruik: dagboek[sleutel]?.exifGebruik === true,
      dagen: dagLijst,
      profiel,
      huidigeDagIdx: dagIndex >= 0 ? dagIndex : 0,
    });
    if (resultaat.fotos.length > 0) {
      setDagboek((prev) => ({
        ...prev,
        [sleutel]: { ...(prev[sleutel] || { notitie: '', fotos: [] }), fotos: [...(prev[sleutel]?.fotos || []), ...resultaat.fotos] },
      }));
      setToast(`${resultaat.fotos.length} foto('s) lokaal toegevoegd aan het dagboek`);
    }
    if (resultaat.fouten.length > 0) setToast(resultaat.fouten.join(' '));
  };
  const verwijderDagFoto = async (sleutel: string, fotoIdx: number) => {
    if (isVoorbeeldReis) {
      setToast('Voorbeeldreis: wijzigingen worden niet opgeslagen.');
      return;
    }
    const foto = dagboek[sleutel]?.fotos?.[fotoIdx];
    if (foto?.id) {
      try { await verwijderDagboekFoto(foto.id); } catch { /* lokale state blijft leidend */ }
    }
    setDagboek((prev) => {
      const huidig = prev[sleutel];
      if (!huidig) return prev;
      return { ...prev, [sleutel]: { ...huidig, fotos: huidig.fotos.filter((_, i) => i !== fotoIdx) } };
    });
  };

  const [destinationImage, setDestinationImage] = useState<string | null>(null);
  // Bronnen die niet konden laden; de hero kiest dan de volgende kandidaat.
  const [heroGefaald, setHeroGefaald] = useState<Set<string>>(() => new Set());

  // Aangevulde dag-/highlight-afbeeldingen voor dagen zonder (passende) foto.
  const [fotoOverrides, setFotoOverrides] = useState<Record<string, string>>({});
  const [highlightFotoOverrides, setHighlightFotoOverrides] = useState<Record<string, string>>({});

  // Dagen: echte planning telt zoveel etappes als er zijn; anders totaalNachten uit de wizard.
  const totaalDagen = dagLijst.length > 0
    ? dagLijst.length
    : (profiel?.totaalNachten || null);

  // Haal per dag een passende, unieke locatiefoto op (voorkomt dubbele afbeeldingen).
  useEffect(() => {
    if (dagLijst.length === 0) return;
    let actief = true;
    const isEchteFoto = (v: unknown) =>
      typeof v === 'string' && /^https?:\/\//.test(v) && !/1506744038136|picsum|homepage background/i.test(v);

    if (isOpgeslagenReis) {
      const bewaardeOverrides: Record<string, string> = {};
      const gebruikt = new Set<string>();
      dagLijst.forEach((dag: any, idx: number) => {
        const kandidaten = [
          isEchteFoto(dag?.foto) ? dag.foto : null,
          ...(Array.isArray(dag?.extraHighlights) ? dag.extraHighlights.map((h: any) => h?.foto) : []),
        ].filter((f: unknown): f is string => isEchteFoto(f));
        const foto = kandidaten.find((f) => !gebruikt.has(f));
        if (foto) {
          gebruikt.add(foto);
          bewaardeOverrides[`dag-${idx}`] = foto;
        }
      });
      if (Object.keys(bewaardeOverrides).length > 0) {
        setFotoOverrides((prev) => ({ ...prev, ...bewaardeOverrides }));
      }
      return;
    }

    (async () => {
      const used = new Set<string>();

      for (let idx = 0; idx < dagLijst.length; idx++) {
        const dag = dagLijst[idx];
        const highlightNamen = (Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [])
          .map((h: any) => String(h?.naam || h?.titel || '').trim())
          .filter(Boolean);
        const dagThemaTekst = `${highlightNamen.join(' ')} ${dag?.titel || ''} ${dag?.beschrijving || ''} ${dag?.ochtendActiviteit || ''} ${dag?.middagActiviteit || ''} ${dag?.eindpunt || ''}`;

        // Zoek een unieke, inhoudelijk passende locatiefoto voor deze dag:
        // highlights eerst, daarna de etappe-locaties.
        const kandidaten = [...highlightNamen, dag?.eindpunt, dag?.startpunt, dag?.titel]
          .map((n) => String(n || '').split(/[(,/·–-]|→/)[0].trim())
          .filter((n) => n.length > 1);

        let gekozen: string | null = null;
        for (const naam of kandidaten) {
          const src = await fetchPlaceImage(naam);
          if (!actief) return;
          if (src && !used.has(src)) { gekozen = src; break; }
        }
        if (!gekozen) {
          // Geen (unieke) locatiefoto gevonden: kies een passende, unieke
          // themafoto (natuur, stad, museum of gebouw) op basis van de dagtekst.
          gekozen = kiesUniekePremiumFoto(dagThemaTekst || `dag-${idx + 1}`, used);
        } else {
          used.add(gekozen);
        }
        const value = gekozen;
        setFotoOverrides((prev) => ({ ...prev, [`dag-${idx}`]: value }));
      }
    })();

    return () => {
      actief = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dagLijst, isOpgeslagenReis]);

  // Alle bezienswaardigheden op de bestemming — uitsluitend echte AI-data uit de
  // chatwizard/generatie. Geen hardcoded aannames (zoals Noorwegen): ontbreekt de
  // AI-lijst, dan starten we leeg en laat ReX hieronder live echte highlights ophalen.
  const [highlightsLijst, setHighlightsLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.interessanteBezienswaardighedenKaart)
      ? profiel.interessanteBezienswaardighedenKaart
      : [];
    return filterHighlightsOpRoute(
      normaliseerHighlightFotos(clone(voegDagHighlightsSamen(src, dagLijst))),
      dagLijst,
      { vertrekLat: profiel?.vertrekLat, vertrekLng: profiel?.vertrekLng, maxAfstandKm: 45 }
    );
  });

  const [checklist, setChecklist] = useState<any[]>(() => {
    return Array.isArray(profiel?.checklist) ? profiel.checklist : [];
  });

  const [notitiesTekst, setNotitiesTekst] = useState<string>(() => {
    return profiel?.notities || '';
  });

  const [activeDayIdx, setActiveDayIdx] = useState<number>(2); // Standaard Dag 3 geselecteerd zoals in design
  const [toonAlleDagen, setToonAlleDagen] = useState(false);
  const [routeVerhaalBezig, setRouteVerhaalBezig] = useState(false);
  const [dagHighlightFotos, setDagHighlightFotos] = useState<Record<number, string>>({});
  const reisbudgetSamenvatting = useMemo(() => berekenReisbudget(profiel?.reisbudget), [profiel?.reisbudget]);
  const reisbudget = reisbudgetSamenvatting.reisbudget;
  const updateReisbudget = (next: any) => {
    setProfiel?.((prev: any) => ({ ...prev, reisbudget: normaliseerReisbudget(next) }));
  };
  const voegDeelnemerToe = () => {
    const naam = nieuweDeelnemer.trim();
    if (!naam || reisbudget.deelnemers.some((d: string) => d.toLowerCase() === naam.toLowerCase())) return;
    updateReisbudget({ ...reisbudget, deelnemers: [...reisbudget.deelnemers, naam] });
    if (!kostBetaaldDoor) setKostBetaaldDoor(naam);
    setNieuweDeelnemer('');
  };
  const verwijderDeelnemer = (naam: string) => {
    if (reisbudget.kosten.some((k: any) => k.betaaldDoor === naam)) {
      setToast('Deze deelnemer heeft kosten betaald. Wijzig of verwijder eerst die kosten.');
      return;
    }
    const rest = reisbudget.deelnemers.filter((d: string) => d !== naam);
    updateReisbudget({
      ...reisbudget,
      deelnemers: rest,
      kosten: reisbudget.kosten.map((k: any) => {
        const gedeeld = (k.gedeeldMet || []).filter((d: string) => d !== naam);
        return { ...k, gedeeldMet: gedeeld.length > 0 ? gedeeld : rest };
      }),
    });
    if (kostBetaaldDoor === naam) setKostBetaaldDoor(rest[0] || '');
    setKostGedeeldMet((prev) => prev.filter((d) => d !== naam));
  };
  const voegKostToe = () => {
    const bedrag = Number(String(kostBedrag).replace(',', '.'));
    const betaler = kostBetaaldDoor || reisbudget.deelnemers[0] || '';
    if (!kostOmschrijving.trim() || !(bedrag > 0) || !betaler) {
      setToast('Vul een omschrijving, een bedrag groter dan 0 en kies wie het betaalde.');
      return;
    }
    const gedeeld = kostGedeeldMet.length > 0 ? kostGedeeldMet : reisbudget.deelnemers;
    updateReisbudget({
      ...reisbudget,
      kosten: [
        ...reisbudget.kosten,
        maakReisbudgetKosten({
          omschrijving: kostOmschrijving,
          bedrag,
          categorie: kostCategorie,
          betaaldDoor: betaler,
          gedeeldMet: gedeeld,
        }),
      ],
    });
    setKostOmschrijving('');
    setKostBedrag('');
    setKostCategorie('overig');
    setKostGedeeldMet([]);
  };
  const verwijderKost = (id: string) => {
    updateReisbudget({ ...reisbudget, kosten: reisbudget.kosten.filter((k: any) => k.id !== id) });
  };
  const [actieveTipLand, setActieveTipLand] = useState('');
  const [toonAlleTips, setToonAlleTips] = useState(false);
  const [actieveTipsTab, setActieveTipsTab] = useState<'praktisch' | 'huisdieren'>('praktisch');

  // Als een latere dag actief wordt (bijv. via de kaart of swipe), klap de
  // dagplanning automatisch open zodat de actieve dag altijd zichtbaar is.
  useEffect(() => {
    if (activeDayIdx >= 7) setToonAlleDagen(true);
  }, [activeDayIdx]);

  // Swipe gesture handler for day navigation
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touchEnd = e.changedTouches[0];
    const deltaX = touchEnd.clientX - touchStartRef.current.x;
    const deltaY = touchEnd.clientY - touchStartRef.current.y;
    
    // Only trigger on horizontal swipe with sufficient distance
    if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 2) {
      if (deltaX < 0 && activeDayIdx < dagLijst.length - 1) {
        // Swipe left - next day
        setActiveDayIdx(activeDayIdx + 1);
      } else if (deltaX > 0 && activeDayIdx > 0) {
        // Swipe right - previous day
        setActiveDayIdx(activeDayIdx - 1);
      }
    }
    touchStartRef.current = null;
  };

  // AI & Route Optimalisatie states
  const [aiLoadingHighlights, setAiLoadingHighlights] = useState(false);
  const [aiRecalculatingRoute, setAiRecalculatingRoute] = useState(false);
  const [rexPopup, setRexPopup] = useState<{ titel: string } | null>(null);

  const openRexPopup = (titel: string) => setRexPopup({ titel });
  const [recenteToegevoegdeHighlights, setRecenteToegevoegdeHighlights] = useState<any[]>([]);
  const [routeToelichting, setRouteToelichting] = useState<string | null>(null);

  // Planning-generatie: zolang er geen echte AI-planning is, blijven we genereren.
  const [planPoging, setPlanPoging] = useState(0);

  // Modals
  const [showFullPlanning, setShowFullPlanning] = useState(false);
  const [showDayEditModal, setShowDayEditModal] = useState<number | null>(null);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showCampingsModal, setShowCampingsModal] = useState(false);
  const { standaard: navStandaard, wijzigStandaard: wijzigNavStandaard } = useNavigatieVoorkeur();
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalModus, setNavModalModus] = useState<'keuze' | 'instellingen'>('keuze');
  const [navContext, setNavContext] = useState<NavigatieContext | null>(null);
  const [ladenCampings, setLadenCampings] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [showRexAanbevelingenModal, setShowRexAanbevelingenModal] = useState(false);
  const [showVoertuigModal, setShowVoertuigModal] = useState(false);
  const [voertuigNaamInput, setVoertuigNaamInput] = useState('');
  const [showBoekingenModal, setShowBoekingenModal] = useState(false);
  const [showVerhaalModal, setShowVerhaalModal] = useState(false);
  const [reisverhaalStartIdx, setReisverhaalStartIdx] = useState(0);
  const [showTripEditModal, setShowTripEditModal] = useState(false);
  const [tripEditForm, setTripEditForm] = useState({
    startDatum: '',
    eindDatum: '',
    maxRijUrenHeenreis: '',
    maxRijUrenOpBestemming: '',
    reistempo: '',
    reistempoToepassing: 'beide',
    tolwegenVoorkeur: '',
    reisritme: '',
    sfeer: [] as string[],
    specifiekeInteresses: [] as string[],
    specifiekeWensen: '',
    campingStrategie: '',
    andereAccommodaties: [] as string[],
    hotelComfortNiveau: '',
    budgetNiveau: '',
    campingVoorkeur: '',
  });
  const [showHighlightEditModal, setShowHighlightEditModal] = useState(false);
  const [highlightEditIndex, setHighlightEditIndex] = useState<number | null>(null);
  const [highlightEditForm, setHighlightEditForm] = useState({ naam: '', categorie: '', beschrijving: '', regio: '' });
  const herberekenNaOpslaanRef = useRef(false);

  useEffect(() => {
    let actief = true;
    try {
      const b = localStorage.getItem(`roadxplorer_boekingen_${reisSleutel}`);
      if (b) setBoekingenStatus(JSON.parse(b));
    } catch {}
    (async () => {
      try {
        const resultaat = await laadDagboekLokaal(reisSleutel);
        if (!actief) return;
        setDagboek(resultaat.dagboek);
        if (resultaat.waarschuwing) setToast(resultaat.waarschuwing);
      } catch {
        if (actief) setDagboek({});
      } finally {
        if (actief) setLokaleDashboardDataGeladen(true);
      }
    })();
    return () => { actief = false; };
  }, [reisSleutel]);

  useEffect(() => {
    if (!lokaleDashboardDataGeladen || isVoorbeeldReis) return;
    try { localStorage.setItem(`roadxplorer_boekingen_${reisSleutel}`, JSON.stringify(boekingenStatus)); } catch {}
  }, [boekingenStatus, reisSleutel, lokaleDashboardDataGeladen, isVoorbeeldReis]);

  useEffect(() => {
    if (!lokaleDashboardDataGeladen || isVoorbeeldReis) return;
    bewaarDagboekMetadata(reisSleutel, dagboek);
  }, [dagboek, reisSleutel, lokaleDashboardDataGeladen, isVoorbeeldReis]);

  useEffect(() => {
    if (!reisCode || isVoorbeeldReis || isSharedMode) {
      setShowHerstelEmailPrompt(false);
      return;
    }
    try {
      if (localStorage.getItem(`roadxplorer_herstel_prompt_${reisCode}`) === '1') return;
    } catch {}
    setShowHerstelEmailPrompt(true);
  }, [reisCode, isVoorbeeldReis, isSharedMode]);

  const heeftOudHuurVoertuig = Boolean(profiel?.gekozenHuurVoertuig);
  const verwijderVoertuigUitReis = () => {
    setProfiel?.((prev: any) => {
      const next = { ...prev };
      delete next.gekozenHuurVoertuig;
      delete next.voertuigLabelOverride;
      return next;
    });
    setShowVoertuigModal(false);
    setToast('Voertuig uit de reis gehaald');
  };

  const openVoertuigNaamModal = () => {
    const huidigeNaam = profiel?.voertuigLabelOverride
      || (voertuigNaam && voertuigNaam !== 'Nog te kiezen' ? voertuigNaam : '');
    setVoertuigNaamInput(huidigeNaam);
    setShowVoertuigModal(true);
  };

  const handleSaveVoertuigNaam = () => {
    const naam = voertuigNaamInput.trim();
    setProfiel?.((prev: any) => {
      const next = { ...prev };
      if (naam) next.voertuigLabelOverride = naam;
      else delete next.voertuigLabelOverride;
      return next;
    });
    setShowVoertuigModal(false);
    setToast(naam ? 'Voertuignaam opgeslagen ✓' : 'Voertuignaam verwijderd');
  };

  // Filter & custom highlight
  const [highlightFilter, setHighlightFilter] = useState('Alle');
  const [highlightStatusFilter, setHighlightStatusFilter] = useState<'alle' | 'beschikbaar' | 'in_route'>('alle');
  const [highlightSearchQuery, setHighlightSearchQuery] = useState('');
  const [customHighlight, setCustomHighlight] = useState({ naam: '', categorie: 'Highlight', beschrijving: '' });
  const [customHighlightDag, setCustomHighlightDag] = useState(0);

  // Feedback states
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeSaved, setRouteSaved] = useState(() => Boolean(isOpgeslagenReis || reisCode));
  const routeDirtyRef = useRef(false);
  const markeerRouteOnopgeslagen = () => {
    if (isVoorbeeldReis) return;
    routeDirtyRef.current = true;
    setRouteSaved(false);
  };
  const markeerRouteOpgeslagen = () => {
    routeDirtyRef.current = false;
    setRouteSaved(true);
  };
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const pendingHrefRef = useRef<string | null>(null);
  const allowLeaveRef = useRef(false);
  const guardPushedRef = useRef(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (reisCode && !routeDirtyRef.current) setRouteSaved(true);
  }, [reisCode]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (routeSaved || allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [routeSaved]);

  useEffect(() => {
    if (routeSaved) {
      guardPushedRef.current = false;
      return;
    }
    if (!guardPushedRef.current) {
      try {
        window.history.pushState({ ...(window.history.state || {}), rxUnsavedGuard: true }, '', window.location.href);
        guardPushedRef.current = true;
      } catch {}
    }
    const onPopState = () => {
      if (allowLeaveRef.current) {
        allowLeaveRef.current = false;
        return;
      }
      try {
        window.history.pushState({ ...(window.history.state || {}), rxUnsavedGuard: true }, '', window.location.href);
      } catch {}
      pendingHrefRef.current = null;
      setShowUnsavedModal(true);
    };
    const onClick = (event: MouseEvent) => {
      if (routeSaved || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hrefAttr = anchor.getAttribute('href') || '';
      if (!hrefAttr || hrefAttr.startsWith('#') || hrefAttr.startsWith('javascript:') || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname && url.search === window.location.search) return;
        event.preventDefault();
        event.stopPropagation();
        pendingHrefRef.current = url.href;
        setShowUnsavedModal(true);
      } catch {}
    };
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick, true);
    };
  }, [routeSaved]);

  const lokaleWijzigingSnapshotRef = useRef<string | null>(null);
  useEffect(() => {
    const snapshot = JSON.stringify({
      checklist,
      notitiesTekst,
      reisbudget: profiel?.reisbudget,
    });
    if (lokaleWijzigingSnapshotRef.current === null) {
      lokaleWijzigingSnapshotRef.current = snapshot;
      return;
    }
    if (snapshot !== lokaleWijzigingSnapshotRef.current) {
      lokaleWijzigingSnapshotRef.current = snapshot;
      markeerRouteOnopgeslagen();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checklist, notitiesTekst, profiel?.reisbudget]);

  // Geschiedenis van door ReX/AI gemaakte wijzigingen (voor ongedaan maken).
  const [geschiedenis, setGeschiedenis] = useState<{ plan: any[]; label: string; tijd: string }[]>([]);

  // Past door ReX voorgestelde wijzigingen toe op de planning (veldwijzigingen en/of herordenen).
  const pasRexWijzigingenToe = (wijziging: { dagAanpassingen?: any[]; dagVolgorde?: string[] }) => {
    const aanpassingen = Array.isArray(wijziging?.dagAanpassingen) ? wijziging.dagAanpassingen : [];
    const volgorde = Array.isArray(wijziging?.dagVolgorde) ? wijziging.dagVolgorde : [];
    if (aanpassingen.length === 0 && volgorde.length === 0) return;

    // Bewaar de huidige staat zodat je terug kunt.
    const wijzigingLabel = volgorde.length > 0 ? 'Dagen herordend' : `${aanpassingen.length} aanpassing(en)`;
    setGeschiedenis((h) => [
      ...h.slice(-9),
      { plan: clone(dagLijst), label: wijzigingLabel, tijd: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
    ]);

    let next = dagLijst.map((d, i) => ({ ...d, dagNr: d?.dagNr || `Dag ${i + 1}` }));

    // Herordenen op basis van dagVolgorde; niet-genoemde dagen sluiten achteraan aan.
    if (volgorde.length > 0) {
      const opNr = new Map(next.map((d) => [String(d.dagNr).trim(), d]));
      const geordend: any[] = [];
      volgorde.forEach((nr) => {
        const key = String(nr).trim();
        if (opNr.has(key)) {
          geordend.push(opNr.get(key));
          opNr.delete(key);
        }
      });
      opNr.forEach((d) => geordend.push(d));
      if (geordend.length === next.length) next = geordend;
    }

    // Veldwijzigingen toepassen.
    aanpassingen.forEach((a) => {
      const gezochteNr = String(a?.dagNr || '').trim();
      if (!gezochteNr || !a?.velden || typeof a.velden !== 'object') return;
      const idx = next.findIndex((d) => String(d?.dagNr || '').trim() === gezochteNr);
      if (idx >= 0) next[idx] = { ...next[idx], ...a.velden };
    });

    // Nummer de dagen opnieuw zodat de volgorde netjes doorloopt.
    next = next.map((d, i) => ({ ...d, dagNr: `Dag ${i + 1}` }));

    setDagLijst(next);
    markeerRouteOnopgeslagen();
    setToast('ReX heeft je reis bijgewerkt');
  };

  // Zet de laatste AI-wijziging terug.
  const ongedaanMaken = () => {
    if (geschiedenis.length === 0) return;
    const vorige = geschiedenis[geschiedenis.length - 1];
    setDagLijst(clone(vorige.plan));
    setGeschiedenis((h) => h.slice(0, -1));
    markeerRouteOnopgeslagen();
    setToast(`Wijziging van ${vorige.tijd} ongedaan gemaakt`);
  };

  // Sync met parent profiel
  useEffect(() => {
    if (!setProfiel) return;
    setProfiel?.((prev: any) => ({
      ...prev,
      dagPlanningsLijst: dagLijst,
      interessanteBezienswaardighedenKaart: highlightsLijst,
      checklist,
      notities: notitiesTekst,
      ...(kaartRoute ? { kaartRoute } : {}),
    }));
  }, [dagLijst, highlightsLijst, checklist, notitiesTekst, kaartRoute, setProfiel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Geen echte AI-planning? Blijf plannen genereren tot er output is. We vallen
  // nooit terug op vaste voorbeelddata: er is een laadscherm zolang dagLijst leeg
  // is en ReX probeert opnieuw (met korte backoff) zodra de AI even niet werkt.
  const planPogingRef = React.useRef(0);
  useEffect(() => {
    // In gedeelde modus nooit zelf genereren: alleen de tab met de claim
    // roept de AI aan (zie page.tsx genereerVolledigeDagPlanning).
    if (rexUitgeschakeld) return;
    if (!autoGenereerPlanning || isSharedMode || dagLijst.length > 0) return; // echte planning aanwezig → niets doen
    let geannuleerd = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const genereer = async () => {
      if (geannuleerd) return;
      try {
        const res = await fetch('/api/rex', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actie: 'genereer_plan', profiel }),
        });
        const data = await res.json();
        if (
          !geannuleerd &&
          data?.success &&
          Array.isArray(data.dagPlanningsLijst) &&
          data.dagPlanningsLijst.length > 0
        ) {
          setDagLijst(data.dagPlanningsLijst);
          setHighlightsLijst(
            Array.isArray(data.interessanteBezienswaardighedenKaart)
              ? data.interessanteBezienswaardighedenKaart
              : []
          );
          return;
        }
      } catch {
        // AI (nog) niet bereikbaar → hieronder opnieuw proberen
      }
      if (!geannuleerd) {
        planPogingRef.current += 1;
        setPlanPoging(planPogingRef.current);
        const wachttijd = Math.min(3000 + planPogingRef.current * 1000, 12000);
        timer = setTimeout(genereer, wachttijd);
      }
    };

    genereer();

    return () => {
      geannuleerd = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dagLijst.length, autoGenereerPlanning, isSharedMode]);

  // Berekening welke highlights al in welke dag van de planning zitten
  const highlightsPlanningStatus = useMemo(() => {
    const map: Record<string, number> = {};
    dagLijst.forEach((dag, dagIdx) => {
      const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
      extra.forEach((h: any) => {
        const naam = (h.naam || h.titel || '').toLowerCase().trim();
        if (naam) map[naam] = dagIdx;
      });
      // Controleer ook op etappe titel of beschrijving
      highlightsLijst.forEach((hl) => {
        const hlName = (hl.naam || '').toLowerCase().trim();
        if ((dag.titel || '').toLowerCase().includes(hlName) || (dag.beschrijving || '').toLowerCase().includes(hlName)) {
          if (map[hlName] === undefined) map[hlName] = dagIdx;
        }
      });
    });
    return map;
  }, [dagLijst, highlightsLijst]);

  // Vult ontbrekende highlight-foto's aan met een passende locatiefoto (gecached).
  useEffect(() => {
    let actief = true;
    const isEchteFoto = (v: unknown) =>
      typeof v === 'string' && /^https?:\/\//.test(v) && !/1506744038136|picsum/i.test(v);

    const used = new Set<string>();
    const verwerkt = new Set<string>();

    const verwerkHighlight = async (h: any) => {
      if (!actief) return;
      const naam = String(h?.naam || h?.titel || '').trim();
      if (naam.length < 3) return;
      const key = naam.toLowerCase();
      if (verwerkt.has(key)) return;
      verwerkt.add(key);

      let src: string | null = null;
      if (isEchteFoto(h?.foto) && !used.has(h.foto)) {
        src = h.foto;
      } else {
        const gevonden = await fetchPlaceImage(naam);
        if (!actief) return;
        if (gevonden && !used.has(gevonden)) src = gevonden;
      }
      if (!src) {
        // Zorg dat élke bezienswaardigheid een passende, unieke foto heeft.
        src = kiesUniekePremiumFoto(`${naam} ${h?.categorie || ''} ${h?.beschrijving || ''}`, used);
      } else {
        used.add(src);
      }
      if (src && src !== h?.foto) {
        const value = src;
        setHighlightFotoOverrides((prev) => ({ ...prev, [key]: value }));
      }
    };

    (async () => {
      for (const h of (highlightsLijst || [])) {
        if (!actief) return;
        await verwerkHighlight(h);
      }
      for (const dag of dagLijst) {
        if (!actief) return;
        for (const h of (Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [])) {
          await verwerkHighlight(h);
        }
      }
    })();

    return () => {
      actief = false;
    };
  }, [highlightsLijst, dagLijst, isOpgeslagenReis]);

  // Foto van een highlight die specifiek op deze dag staat (hoogste prioriteit).
  const dagHighlightFoto = (dag: any): string | null => {
    const extra = Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [];
    for (const h of extra) {
      const naam = String(h?.naam || h?.titel || '').trim();
      if (typeof h?.foto === 'string' && /^https?:\/\//.test(h.foto)) return h.foto;
      if (naam && highlightFotoOverrides[naam.toLowerCase()]) return highlightFotoOverrides[naam.toLowerCase()];
    }
    return null;
  };

  // Reservefoto: kies een relevante highlight uit de hele reis (voor dagen zonder
  // eigen/locatiefoto), zodat ook die een passende afbeelding krijgen.
  const dagAnyHighlightFoto = (dag: any): string | null => {
    const tekst = `${dag?.titel || ''} ${dag?.beschrijving || ''} ${dag?.startpunt || ''} ${dag?.eindpunt || ''}`.toLowerCase();
    const passend = (highlightsLijst || []).find((hl: any) => {
      const naam = String(hl?.naam || hl?.titel || '').toLowerCase().trim();
      return naam && tekst.includes(naam);
    });
    const bron =
      passend ||
      (highlightsLijst || []).find(
        (hl: any) => hl?.foto || highlightFotoOverrides[String(hl?.naam || hl?.titel || '').toLowerCase()]
      );
    if (!bron) return null;
    const naam = String(bron?.naam || bron?.titel || '').toLowerCase().trim();
    if (naam && highlightFotoOverrides[naam]) return highlightFotoOverrides[naam];
    if (typeof bron?.foto === 'string' && /^https?:\/\//.test(bron.foto)) return bron.foto;
    return null;
  };

  // Unieke highlight-foto per dag: elke dag krijgt een andere foto die zoveel
  // mogelijk bij de highlights van die dag past; nooit dezelfde URL hergebruiken.
  const dagHighlightAssignatie = useMemo(() => {
    const gebruikt = new Set<string>();
    const metFoto = (highlightsLijst || [])
      .map((hl: any) => {
        const naam = String(hl?.naam || hl?.titel || '').toLowerCase().trim();
        const foto = highlightFotoOverrides[naam] || (typeof hl?.foto === 'string' && /^https?:\/\//.test(hl.foto) && !/1506744038136|picsum/i.test(hl.foto) ? hl.foto : null);
        return { naam, foto };
      })
      .filter((x: any) => x.foto && x.naam);
    return dagLijst.map((dag: any, idx: number) => {
      const tekst = `${dag?.titel || ''} ${dag?.beschrijving || ''} ${dag?.startpunt || ''} ${dag?.eindpunt || ''}`.toLowerCase();
      let gekozen = metFoto.find((x: any) => !gebruikt.has(x.foto) && tekst.includes(x.naam));
      if (!gekozen) gekozen = metFoto.find((x: any) => !gebruikt.has(x.foto));
      if (gekozen?.foto) {
        gebruikt.add(gekozen.foto);
        return gekozen.foto as string;
      }
      const seed = `${dag?.titel || ''} ${dag?.eindpunt || ''} ${dag?.startpunt || ''} ${dag?.beschrijving || ''} dag-${idx + 1}`;
      const uniek = kiesUniekePremiumFoto(seed, gebruikt);
      gebruikt.add(uniek);
      return uniek;
    });
  }, [dagLijst, highlightsLijst, highlightFotoOverrides]);

  // Zoek per dag de foto van de belangrijkste highlight van die dag (stad of natuur).
  useEffect(() => {
    let actief = true;
    const dagen = Array.isArray(dagLijst) ? dagLijst : [];
    (async () => {
      for (let idx = 0; idx < dagen.length && actief; idx += 1) {
        const dag: any = dagen[idx];
        const extra = Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [];
        const heeftLokaleFoto = extra.some((h: any) => typeof h?.foto === 'string' && /^https?:\/\//.test(h.foto));
        const primair = extra.find((h: any) => String(h?.naam || h?.titel || '').trim());
        const naam = String(primair?.naam || primair?.titel || '').trim();
        if (!naam) continue;
        if (heeftLokaleFoto || highlightFotoOverrides[naam.toLowerCase()]) continue;
        try {
          const url = await fetchPlaceImage(naam, 400);
          if (!actief) return;
          if (url) {
            setDagHighlightFotos((prev) => (prev[idx] === url ? prev : { ...prev, [idx]: url }));
          }
        } catch {
          // stille fallback naar de overige fotostrategieën
        }
      }
    })();
    return () => { actief = false; };
  }, [dagLijst, highlightFotoOverrides, isOpgeslagenReis]);

  // Unieke premium afbeelding per dag (alleen als laatste terugvaloptie).
  const dagPremiumReeks = useMemo(
    () =>
      premiumUniekeReeks(
        dagLijst.map(
          (dag: any) =>
            `${dag?.titel || ''} ${dag?.eindpunt || ''} ${dag?.startpunt || ''} ${dag?.beschrijving || ''}`
        )
      ),
    [dagLijst]
  );

  const verblijfUitsplitsing = useMemo(() => {
    let campings = 0;
    let hotels = 0;
    dagLijst.forEach((d, i) => {
      if (i >= dagLijst.length - 1) return;
      const c = d?.acsiCamping || d?.camping || d?.overnachting;
      if (!c) return;
      const naam = typeof c === 'string' ? c : (c.naam || c.name || '');
      if (!naam) return;
      const type = typeof c === 'string' ? 'camping' : bepaalVerblijfType(c);
      if (isHotelVerblijf(type)) hotels += 1;
      else campings += 1;
    });
    return { campings, hotels };
  }, [dagLijst]);
  const campingsCount = verblijfUitsplitsing.campings || (dagLijst.length ? 0 : 8);
  const hotelsCount = verblijfUitsplitsing.hotels;

  const hotelAccommodaties = useMemo(() => {
    const out: Array<{ key: string; naam: string; plaats: string; type: ReturnType<typeof bepaalVerblijfType>; dayNr: string; zoekUrl: string; directUrl: string | null; mapsUrl: string; dagIdx: number }> = [];
    dagLijst.forEach((dag, idx) => {
      if (idx >= dagLijst.length - 1) return;
      const c = dag?.acsiCamping || dag?.camping || dag?.overnachting;
      if (!c) return;
      const type = typeof c === 'string' ? 'camping' : bepaalVerblijfType(c);
      if (!isHotelVerblijf(type)) return;
      const naam = typeof c === 'string' ? c : String(c.naam || c.name || '').trim();
      if (!naam) return;
      const plaats = typeof c === 'string' ? '' : String(c.plaats || c.regio || dag.eindpunt || '').trim();
      const links = getVerblijfLinks(naam, plaats, type, typeof c === 'object' ? (c.affiliateUrl || c.website || c.boekingsUrl || c.url) : null);
      out.push({
        key: `${idx}-${naam}`,
        naam,
        plaats,
        type,
        dayNr: String(dag.dagNr || `Dag ${idx + 1}`),
        zoekUrl: links.zoekUrl,
        directUrl: links.directUrl,
        mapsUrl: links.mapsUrl,
        dagIdx: idx,
      });
    });
    return out;
  }, [dagLijst]);

  // Respecteer de keuze uit de wizard: bij 'geen campings' tonen we geen
  // camping-/camperplaatssuggesties en vragen we er ook niet meer naar.
  const magCampingsTonen = useMemo(() => {
    const strategie = String((profiel as any)?.campingStrategie || '');
    if (strategie) return strategie !== 'geen';
    return profiel?.campingOvernachtingen !== false;
  }, [profiel?.campingStrategie, profiel?.campingOvernachtingen]);

  const [eindpuntCoords, setEindpuntCoords] = useState<Record<number, { lat: number; lng: number }>>({});
  const actieveDagEindpunt = String(dagLijst[activeDayIdx]?.eindpunt || '').trim();

  useEffect(() => {
    const dag = dagLijst[activeDayIdx];
    if (!dag) return;
    const directLat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
    const directLng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
    if (Number.isFinite(directLat) && Number.isFinite(directLng)) {
      setEindpuntCoords((prev) => (
        prev[activeDayIdx]?.lat === directLat && prev[activeDayIdx]?.lng === directLng
          ? prev
          : { ...prev, [activeDayIdx]: { lat: directLat, lng: directLng } }
      ));
      return;
    }
    if (isOpgeslagenReis) return;
    if (!actieveDagEindpunt) return;
    let cancelled = false;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('/api/geo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            items: [{ key: `dag-${activeDayIdx}`, query: actieveDagEindpunt }],
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const c = data?.coordinaten?.[`dag-${activeDayIdx}`];
        if (!cancelled && c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng))) {
          setEindpuntCoords((prev) => ({ ...prev, [activeDayIdx]: { lat: Number(c.lat), lng: Number(c.lng) } }));
        }
      } catch {
        /* geen eindpuntcoördinaten beschikbaar */
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeDayIdx, actieveDagEindpunt, dagLijst, isOpgeslagenReis]);

  const haalDagAnkerCoordinaten = (dag: any, dagIdx?: number): { lat: number; lng: number } | null => {
    const directLat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
    const directLng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
    if (Number.isFinite(directLat) && Number.isFinite(directLng) && !(directLat === 0 && directLng === 0)) {
      return { lat: directLat, lng: directLng };
    }
    if (dagIdx !== undefined && eindpuntCoords[dagIdx]) {
      return eindpuntCoords[dagIdx];
    }
    // Zolang het dag-eindpunt nog niet gegeocodeerd is, val NIET terug op de
    // (mogelijk bij het vertrekpunt gekozen) camping/highlight-coördinaten.
    if (String(dag?.eindpunt || '').trim()) return null;
    const kandidaten: Array<{ lat: unknown; lng: unknown }> = [];
    if (dag?.acsiCamping && typeof dag.acsiCamping === 'object') kandidaten.push(dag.acsiCamping);
    if (Array.isArray(dag?.extraHighlights)) {
      for (const h of dag.extraHighlights) {
        if (h && typeof h === 'object') kandidaten.push(h);
      }
    }
    for (const k of kandidaten) {
      const lat = Number(k?.lat);
      const lng = Number(k?.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
        return { lat, lng };
      }
    }
    return null;
  };

  // Campings & camperplaatsen die ReX langs de route voorstelt (uit reisvoorzieningen).
  // Alleen suggesties die (volgens aanbevolenDag of GPS-afstand) bij de gekozen
  // dag horen; dicht bij het dag-eindpunt eerst.
  const kampeerSuggesties = useMemo(() => {
    if (!magCampingsTonen) return [];
    const alle = parseReisvoorzieningen(profiel?.reisvoorzieningen).filter(
      (v) => v.type === 'camping' || v.type === 'camperplaats'
    );
    if (alle.length === 0) return [];
    const dagNr = activeDayIdx + 1;
    const anker = haalDagAnkerCoordinaten(dagLijst[activeDayIdx], activeDayIdx);
    const afstandKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const rad = (graden: number) => (graden * Math.PI) / 180;
      const dLat = rad(lat2 - lat1);
      const dLng = rad(lng2 - lng1);
      const a = Math.sin(dLat / 2) ** 2
        + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    const verrijkt = alle.map((v) => ({
      v,
      dagMatch: v.aanbevolenDag === dagNr,
      afstand: anker ? afstandKm(anker.lat, anker.lng, v.lat, v.lng) : Number.POSITIVE_INFINITY,
    }));
    let selectie = verrijkt.filter(
      (x) => x.dagMatch || (Number.isFinite(x.afstand) && x.afstand <= 30)
    );
    if (selectie.length === 0) selectie = verrijkt;
    selectie.sort((a, b) => {
      if (Number.isFinite(a.afstand) && Number.isFinite(b.afstand)) {
        if (Math.abs(a.afstand - b.afstand) > 0.5) return a.afstand - b.afstand;
      } else if (Number.isFinite(a.afstand)) {
        return -1;
      } else if (Number.isFinite(b.afstand)) {
        return 1;
      }
      if (a.dagMatch !== b.dagMatch) return a.dagMatch ? -1 : 1;
      return a.v.naam.localeCompare(b.v.naam);
    });
    return selectie.map((x) => x.v);
  }, [profiel?.reisvoorzieningen, magCampingsTonen, activeDayIdx, dagLijst, eindpuntCoords]);

  const laadCamperSuggesties = async () => {
    if (!magCampingsTonen) {
      setToast('Je hebt geen campings gekozen in de wizard.');
      return;
    }
    if (rexUitgeschakeld) {
      openRexPopup('Campings en overnachtingen langs de route zoeken');
      return;
    }
    if (ladenCampings) return;
    setLadenCampings(true);
    try {
      const actieveDag = dagLijst[activeDayIdx];
      const anker = haalDagAnkerCoordinaten(actieveDag, activeDayIdx);
      const focusDag = activeDayIdx + 1;
      const focusEindpunt = String(actieveDag?.eindpunt || '');
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'genereer_reisvoorzieningen',
          profiel,
          dagPlanningsLijst: dagLijst,
          bestemming,
          vertrekLocatie: vertrek,
          landen: Array.isArray((profiel as any)?.multiCountryLijst) ? (profiel as any).multiCountryLijst : [],
          alleenCampings: true,
          focusDag,
          focusEindpunt,
          ...(anker ? { focusLat: anker.lat, focusLng: anker.lng } : {}),
        }),
      });
      const data = await res.json();
      const nieuw = parseReisvoorzieningen(data?.reisvoorzieningen).filter(
        (v) => v.type === 'camping' || v.type === 'camperplaats'
      );
      if (nieuw.length === 0) {
        setToast('ReX vond geen extra campings dicht bij dit dag-eindpunt');
        return;
      }
      // Zorg dat nieuwe suggesties bij de actieve dag horen en dichtbij het
      // dag-eindpunt liggen; de AI krijgt focusDag/focusEindpunt mee, hier
      // vullen we ontbrekende aanbevolenDag vast in.
      const nieuwMetDag = nieuw.map((v) => ({
        ...v,
        aanbevolenDag: typeof v.aanbevolenDag === 'number' ? v.aanbevolenDag : focusDag,
      }));
      const bestaand = parseReisvoorzieningen(profiel?.reisvoorzieningen);
      const samen = [
        ...bestaand,
        ...nieuwMetDag.filter((n) => !bestaand.some((b) => b.naam.toLowerCase() === n.naam.toLowerCase())),
      ];
      if (onUpdateReisvoorzieningen) await onUpdateReisvoorzieningen(samen);
      setToast(`${nieuwMetDag.length} campings/camperplaatsen dicht bij ${focusEindpunt || `dag ${focusDag}`} toegevoegd`);
    } catch {
      setToast('Kon geen campings ophalen');
    } finally {
      setLadenCampings(false);
    }
  };

  const checklistCompleted = useMemo(() => checklist.filter((c) => c.completed).length, [checklist]);
  const progressPercent = useMemo(() => {
    if (checklist.length === 0) return 78;
    return Math.round((checklistCompleted / checklist.length) * 100);
  }, [checklist, checklistCompleted]);

  // "Reis gereed"-checks — uitsluitend op basis van echte data.
  const voertuigGeregeldCheck = Boolean(voertuigNaam && voertuigNaam !== 'Nog te kiezen');
  const routeGeplandCheck = dagLijst.length > 0;
  const campingsGeselecteerdCheck =
    kampeerSuggesties.length > 0 ||
    dagLijst.some(
      (d, i) =>
        i < dagLijst.length - 1 &&
        Boolean(d.acsiCamping?.naam || d.camping?.naam || d.overnachting?.naam)
    );

  // Dagen tot vertrek (persoonlijke header)
  const dagenTotVertrek = useMemo(() => {
    const start = profiel?.startDatum ? new Date(profiel.startDatum) : null;
    if (!start || isNaN(start.getTime())) return null;
    return Math.ceil((start.getTime() - Date.now()) / 86400000);
  }, [profiel?.startDatum]);

  // Context-gedreven ReX-suggesties
  const rexSuggesties = useMemo(() => {
    if (dagLijst.length === 0) return undefined;
    const out: string[] = [];
    const zonderCamping = dagLijst.find((d, i) => i < dagLijst.length - 1 && !(d.acsiCamping?.naam || d.camping?.naam || d.overnachting?.naam));
    if (zonderCamping) out.push(`Zoek een camping voor ${zonderCamping.dagNr || 'een dag'}`);
    const lang = dagLijst.find((d) => (d.rijAfstandKm || 0) > 350);
    if (lang) out.push(`Maak ${lang.dagNr || 'deze dag'} rustiger`);
    out.push('Tips voor onderweg');
    out.push('Mooiste stops per dag');
    return out.slice(0, 4);
  }, [dagLijst]);

  // Slimme aandachtspunten (ontbrekende zaken)
  const aandachtspunten = useMemo(() => {
    const items: { tekst: string; label: string; run: () => void }[] = [];
    const zonderCamping = dagLijst.find((d, i) => i < dagLijst.length - 1 && !(d.acsiCamping?.naam || d.camping?.naam || d.overnachting?.naam));
    if (zonderCamping) items.push({ tekst: `Nog geen overnachting voor ${zonderCamping.dagNr || 'een dag'}`, label: 'Dag aanpassen', run: () => setShowDayEditModal(Math.max(0, dagLijst.indexOf(zonderCamping))) });
    const zonderHighlights = dagLijst.find((d, idx) => {
      const etappeType = String(d?.etappeType || '').toLowerCase();
      if (idx === dagLijst.length - 1 || etappeType === 'terugreis' || etappeType === 'doorreis') return false;
      return !(Array.isArray(d.extraHighlights) && d.extraHighlights.length);
    });
    if (zonderHighlights) items.push({ tekst: `Nog geen highlights voor ${zonderHighlights.dagNr || 'een dag'}`, label: 'Highlights', run: () => setShowHighlightModal(true) });
    if (recenteToegevoegdeHighlights.length > 0) items.push({ tekst: `${recenteToegevoegdeHighlights.length} nieuwe highlight(s) nog niet in de route`, label: 'Route bewerken', run: () => setShowRouteModal(true) });
    return items.slice(0, 3);
  }, [dagLijst, recenteToegevoegdeHighlights]);

  // ⌘K / Ctrl+K command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
      if (e.key === 'Escape') setShowCommandPalette(false);
    };
    // "Snel zoeken" vanuit de header-zoekknop.
    const onOpenPalette = () => setShowCommandPalette(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('open-command-palette', onOpenPalette);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('open-command-palette', onOpenPalette);
    };
  }, []);

  // Voortgang vieren bij 100%
  const celebrateRef = useRef(false);
  useEffect(() => {
    if (progressPercent >= 100 && !celebrateRef.current) {
      celebrateRef.current = true;
      setToast('🎉 Je reis is compleet!');
    } else if (progressPercent < 100) {
      celebrateRef.current = false;
    }
  }, [progressPercent]);

  // AI-acties zijn zichtbaar, maar niet uitvoerbaar bij voorbeeldreizen.
  const vraagPlanningGeneratie = () => {
    if (rexUitgeschakeld) {
      openRexPopup('Een volledige dagplanning genereren');
      return;
    }
    void genereerVolledigeDagPlanning?.();
  };

  // 1. AI: Alle bezienswaardigheden op bestemming ophalen via ReX
  const fetchAIHighlights = async () => {
    if (rexUitgeschakeld) {
      openRexPopup('Meer bezienswaardigheden zoeken');
      return;
    }
    setAiLoadingHighlights(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'haal_bezienswaardigheden',
          bestemming,
          profiel,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.highlights) && data.highlights.length > 0) {
        // Voeg unieke highlights samen met bestaande
        setHighlightsLijst((prev) => {
          const bestaandeNamen = new Set(prev.map((h) => (h.naam || '').toLowerCase().trim()));
          const nieuwe = data.highlights.filter((h: any) => !bestaandeNamen.has((h.naam || '').toLowerCase().trim()));
          return [...prev, ...nieuwe];
        });
        markeerRouteOnopgeslagen();
        setToast(`ReX heeft ${data.highlights.length} bezienswaardigheden in ${bestemming} gevonden!`);
      } else {
        setToast(`Alle bekende bezienswaardigheden voor ${bestemming} zijn reeds geladen.`);
      }
    } catch (e: any) {
      console.warn('Fout bij ophalen bezienswaardigheden:', e);
      setToast('Kon bezienswaardigheden niet vernieuwen via AI.');
    } finally {
      setAiLoadingHighlights(false);
    }
  };

  // Live AI-highlights bij openen: als de generatie (nog) geen echte
  // bezienswaardigheden opleverde, haal ze direct via ReX op — nooit hardcoded.
  // Wacht tot de planning geladen is, zodat we niet dubbel genereren.
  const highlightsAutoFetchRef = React.useRef(false);
  useEffect(() => {
    if (rexUitgeschakeld || isOpgeslagenReis) return;
    if (highlightsAutoFetchRef.current) return;
    if (dagLijst.length === 0) return; // planning nog niet geladen
    if (!bestemming || bestemming === 'Nog te kiezen') return;
    if (highlightsLijst.length >= 8) return;
    highlightsAutoFetchRef.current = true;
    fetchAIHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestemming, dagLijst.length, isOpgeslagenReis]);

  // 2. AI: Route herberekenen en-optimaliseren na toevoegen van bezienswaardigheden
  const handleHerberekenRouteAI = async () => {
    if (rexUitgeschakeld) {
      openRexPopup('De route en etappes herberekenen');
      return;
    }
    setAiRecalculatingRoute(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'herbereken_route',
          dagPlanningsLijst: dagLijst,
          geselecteerdeHighlights: recenteToegevoegdeHighlights,
          bestemming,
          vertrekLocatie: vertrek,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.dagPlanningsLijst) && data.dagPlanningsLijst.length > 0) {
        const verrijkteDagen = await verrijkOvernachtingenMetEchteData(profiel, data.dagPlanningsLijst);
        setDagLijst(verrijkteDagen);
        setRouteToelichting(data.routeToelichting || 'Route succesvol geoptimaliseerd met nieuwe bezienswaardigheden.');
        setRecenteToegevoegdeHighlights([]);
        markeerRouteOnopgeslagen();
        setToast('Route succesvol geoptimaliseerd door ReX!');
      } else {
        setToast('Geen wijzigingen ontvangen van ReX route generator.');
      }
    } catch (e: any) {
      console.error('Fout bij herberekenen route:', e);
      setToast('Route herberekenen mislukt via AI.');
    } finally {
      setAiRecalculatingRoute(false);
    }
  };

  // Highlight toevoegen aan een specifieke dag
  const addHighlightToDag = (dagIndex: number, hl: any) => {
    if (dagIndex < 0 || dagIndex >= dagLijst.length) {
      setToast('Kies eerst een geldige dag.');
      return;
    }

    const highlightItem = {
      naam: hl.naam || hl.titel || 'Highlight',
      categorie: hl.categorie || 'Highlight',
      beschrijving: hl.beschrijving || '',
      foto: hl.foto,
      lat: hl.lat,
      lng: hl.lng,
    };

    const dag = dagLijst[dagIndex];
    const list = Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : [];
    if (list.some((x: any) => (x.naam || x.titel) === highlightItem.naam)) {
      setToast(`"${highlightItem.naam}" staat al in deze etappe.`);
      return;
    }

    const next = [...dagLijst];
    next[dagIndex] = { ...dag, extraHighlights: [...list, highlightItem] };
    setDagLijst(next);
    setRecenteToegevoegdeHighlights((prev) => [...prev, { ...highlightItem, beoogdeDag: dagIndex + 1 }]);
    markeerRouteOnopgeslagen();
    setToast(`"${highlightItem.naam}" toegevoegd aan ${dag?.dagNr || `Dag ${dagIndex + 1}`}!`);
  };

  // Highlight verwijderen uit een dag
  const removeHighlightFromDag = (dagIndex: number, hlIndex: number) => {
    setDagLijst((prev) => {
      const next = [...prev];
      const dag = { ...next[dagIndex] };
      const list = Array.isArray(dag.extraHighlights) ? [...dag.extraHighlights] : [];
      list.splice(hlIndex, 1);
      dag.extraHighlights = list;
      next[dagIndex] = dag;
      return next;
    });
    setToast('Highlight verwijderd uit dagplanning');
    markeerRouteOnopgeslagen();
  };

  const updateDag = (index: number, patch: any) => {
    setDagLijst((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (onUpdateDag) onUpdateDag(next[index]);
      return next;
    });
    markeerRouteOnopgeslagen();
  };

  const handleAddDag = () => {
    setDagLijst((prev) => {
      const nr = prev.length + 1;
      const last = prev[prev.length - 1] || {};
      const nieuw = {
        dagNr: `Dag ${nr}`,
        datum: '',
        titel: `Nieuwe etappe ${nr}`,
        startpunt: last.eindpunt || '',
        eindpunt: '',
        rijAfstandKm: 150,
        rijUren: 2.5,
        foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
        beschrijving: 'Nieuwe etappe toegevoegd aan de planning.',
        ochtendActiviteit: '',
        middagActiviteit: '',
        acsiCamping: null,
        extraHighlights: [],
        wandeling: null,
      };
      if (voegDagToe) voegDagToe();
      return [...prev, nieuw];
    });
    setActiveDayIdx(dagLijst.length);
    markeerRouteOnopgeslagen();
    setToast('Nieuwe dag toegevoegd');
  };

  const handleRemoveDag = (index: number) => {
    if (dagLijst.length <= 1) {
      setToast('Een reis moet minstens één dag hebben');
      return;
    }
    if (typeof window !== 'undefined' && !window.confirm('Weet je zeker dat je deze dag wilt verwijderen?')) {
      return;
    }
    const teVerwijderenSleutel = dagSleutelVoor(index);
    setDagboek((prev) => {
      if (!prev[teVerwijderenSleutel]) return prev;
      const next = { ...prev };
      delete next[teVerwijderenSleutel];
      return next;
    });
    void verwijderDagboekFotosVoorDag(reisSleutel, teVerwijderenSleutel).catch(() => {});
    setDagLijst((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      next.forEach((d, i) => {
        d.dagNr = `Dag ${i + 1}`;
      });
      if (verwijderDag) verwijderDag(index);
      return next;
    });
    if (activeDayIdx >= dagLijst.length - 1) {
      setActiveDayIdx(Math.max(0, dagLijst.length - 2));
    }
    setShowDayEditModal(null);
    markeerRouteOnopgeslagen();
    setToast('Dag verwijderd');
  };

  const handleAddCustomHighlight = () => {
    if (!customHighlight.naam.trim()) return;
    const item = { ...customHighlight, id: `custom-${Date.now()}` };
    setHighlightsLijst((prev) => [item, ...prev]);
    addHighlightToDag(customHighlightDag, item);
    setCustomHighlight({ naam: '', categorie: 'Highlight', beschrijving: '' });
    setShowHighlightModal(false);
  };

  // Bestaande bezienswaardigheid bewerken
  const openHighlightEdit = (index: number) => {
    const hl = highlightsLijst[index];
    if (!hl) return;
    setHighlightEditIndex(index);
    setHighlightEditForm({
      naam: hl.naam || hl.titel || '',
      categorie: hl.categorie || '',
      beschrijving: hl.beschrijving || '',
      regio: hl.regio || '',
    });
    setShowHighlightEditModal(true);
  };

  const handleSaveHighlightEdit = () => {
    if (highlightEditIndex === null || !highlightEditForm.naam.trim()) return;
    const oudNaam = (highlightsLijst[highlightEditIndex]?.naam || '').toLowerCase().trim();
    const nieuwNaam = highlightEditForm.naam.trim();

    setHighlightsLijst((prev) => {
      const next = [...prev];
      next[highlightEditIndex] = {
        ...next[highlightEditIndex],
        naam: nieuwNaam,
        categorie: highlightEditForm.categorie.trim() || 'Highlight',
        beschrijving: highlightEditForm.beschrijving.trim(),
        regio: highlightEditForm.regio.trim(),
      };
      return next;
    });

    // Werk ook reeds geplande highlights in de dagplanning bij als de naam veranderde
    if (oudNaam && oudNaam !== nieuwNaam.toLowerCase()) {
      setDagLijst((prev) =>
        prev.map((dag) => {
          if (!Array.isArray(dag.extraHighlights)) return dag;
          return {
            ...dag,
            extraHighlights: dag.extraHighlights.map((h: any) =>
              ((h.naam || h.titel || '').toLowerCase().trim() === oudNaam)
                ? { ...h, naam: nieuwNaam, categorie: highlightEditForm.categorie.trim() || h.categorie, beschrijving: highlightEditForm.beschrijving.trim() || h.beschrijving }
                : h
            ),
          };
        })
      );
    }

    setShowHighlightEditModal(false);
    setHighlightEditIndex(null);
    markeerRouteOnopgeslagen();
    setToast('Bezienswaardigheid bijgewerkt');
  };

  const handleDeleteHighlight = (index: number) => {
    if (index < 0 || index >= highlightsLijst.length) return;
    const hl = highlightsLijst[index];
    const naam = (hl?.naam || hl?.titel || '').toLowerCase().trim();
    if (!confirm(`Bezienswaardigheid "${hl?.naam || hl?.titel || ''}" verwijderen?`)) return;
    setHighlightsLijst((prev) => prev.filter((_, i) => i !== index));
    // Verwijder ook uit de dagplanning als het daar gepland was
    if (naam) {
      setDagLijst((prev) =>
        prev.map((dag) => {
          if (!Array.isArray(dag.extraHighlights)) return dag;
          return {
            ...dag,
            extraHighlights: dag.extraHighlights.filter((h: any) => (h.naam || h.titel || '').toLowerCase().trim() !== naam),
          };
        })
      );
    }
    markeerRouteOnopgeslagen();
    setToast('Bezienswaardigheid verwijderd');
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  };

  // Reisperiode en rij-uren bewerken (bestemming en vertrekpunt zijn hier niet aanpasbaar)
  const openTripEditModal = () => {
    const sfeerAlias: Record<string, string> = {
      'Natuur & Rust': 'Natuur & rust',
      'Steden & Cultuur': 'Steden & cultuur',
      'Kust & Stranden': 'Kust & stranden',
      'Avontuur & Hikes': 'Avontuur & hikes',
    };
    setTripEditForm({
      startDatum: profiel?.startDatum || '',
      eindDatum: profiel?.eindDatum || '',
      maxRijUrenHeenreis: String(profiel?.maxRijUrenHeenreis || ''),
      maxRijUrenOpBestemming: String(profiel?.maxRijUrenOpBestemming || ''),
      reistempo: profiel?.reistempo || '',
      reistempoToepassing: profiel?.reistempoToepassing || 'beide',
      tolwegenVoorkeur: profiel?.tolwegenVoorkeur || '',
      reisritme: (() => {
        const raw = String(profiel?.reisritme || '').toLowerCase();
        if (raw.includes('rustig')) return 'Rustig';
        if (raw.includes('actief')) return 'Actief';
        if (raw.includes('evenwichtig')) return 'Evenwichtig tempo';
        return '';
      })(),
      sfeer: (Array.isArray(profiel?.sfeer) ? profiel.sfeer : []).map((s: string) => sfeerAlias[s] || s),
      specifiekeInteresses: Array.isArray(profiel?.specifiekeInteresses) ? profiel.specifiekeInteresses : [],
      specifiekeWensen: profiel?.specifiekeWensen || '',
      campingStrategie: profiel?.campingStrategie || '',
      andereAccommodaties: Array.isArray(profiel?.andereAccommodaties) ? profiel.andereAccommodaties : [],
      hotelComfortNiveau: profiel?.hotelComfortNiveau || '',
      budgetNiveau: profiel?.budgetNiveau || '',
      campingVoorkeur: profiel?.campingVoorkeur || '',
    });
    setShowTripEditModal(true);
  };

  const isFlyDriveEdit = profiel?.reisStijl === 'fly_drive' || profiel?.voertuigType === 'fly_drive';
  const handleSaveTripDetails = (enHerbereken = false) => {
    if (setProfiel) {
      setProfiel?.((prev: any) => {
        const next: any = { ...prev };
        if (tripEditForm.startDatum) next.startDatum = tripEditForm.startDatum;
        if (tripEditForm.eindDatum) next.eindDatum = tripEditForm.eindDatum;
        if (!isFlyDriveEdit && tripEditForm.maxRijUrenHeenreis.trim()) next.maxRijUrenHeenreis = Number(tripEditForm.maxRijUrenHeenreis);
        if (tripEditForm.maxRijUrenOpBestemming.trim()) next.maxRijUrenOpBestemming = Number(tripEditForm.maxRijUrenOpBestemming);
        if (isFlyDriveEdit) {
          next.reistempo = '';
          next.reistempoToepassing = 'beide';
          next.tolwegenVoorkeur = '';
          next.maxRijUrenHeenreis = 0;
        } else {
          next.reistempo = tripEditForm.reistempo || '';
          next.reistempoToepassing = tripEditForm.reistempo === 'reis_is_de_vakantie'
            ? (tripEditForm.reistempoToepassing || 'beide')
            : 'beide';
          next.tolwegenVoorkeur = tripEditForm.tolwegenVoorkeur || '';
        }
        next.reisritme = tripEditForm.reisritme || '';
        next.sfeer = tripEditForm.sfeer;
        next.specifiekeInteresses = tripEditForm.specifiekeInteresses;
        next.specifiekeWensen = tripEditForm.specifiekeWensen;
        next.campingStrategie = tripEditForm.campingStrategie || '';
        next.andereAccommodaties = tripEditForm.andereAccommodaties;
        if (next.campingStrategie) {
          next.campingOvernachtingen = next.campingStrategie !== 'geen';
          next.hotelOvernachtingen = next.campingStrategie !== 'alles' && tripEditForm.andereAccommodaties.length > 0;
        }
        next.hotelComfortNiveau = tripEditForm.hotelComfortNiveau || '';
        next.budgetNiveau = tripEditForm.budgetNiveau || '';
        next.campingVoorkeur = tripEditForm.campingVoorkeur || '';
        // Numerieke totaalDagen opnieuw berekenen als beide datums bekend zijn
        if (next.startDatum && next.eindDatum) {
          const s = new Date(next.startDatum).getTime();
          const e = new Date(next.eindDatum).getTime();
          if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
            next.totaalNachten = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
          }
        }
        return next;
      });
    }
    setShowTripEditModal(false);
    if (isVoorbeeldReis || profiel?._voorbeeldReis) {
      setToast('Voorbeeldreis: wijzigingen worden niet opgeslagen.');
      return;
    }
    markeerRouteOnopgeslagen();
    if (enHerbereken) {
      herberekenNaOpslaanRef.current = true;
      setToast('Reisgegevens opgeslagen. ReX herberekent de volledige planning…');
    } else {
      setToast('Reisgegevens en reisritme bijgewerkt en bewaard ✓');
    }
  };

  useEffect(() => {
    if (!herberekenNaOpslaanRef.current) return;
    herberekenNaOpslaanRef.current = false;
    vraagPlanningGeneratie();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiel]);

  const bevestigVerwijderReis = async () => {
    if (!onDeleteTrip || deleteTripBezig) return;
    setDeleteTripBezig(true);
    setDeleteTripFout(null);
    try {
      const resultaat = await onDeleteTrip();
      if (resultaat && resultaat.ok === false) {
        setDeleteTripFout(resultaat.error || 'Verwijderen mislukt. Probeer het later opnieuw.');
        return;
      }
      setShowDeleteTripModal(false);
    } catch {
      setDeleteTripFout('Verwijderen mislukt. Probeer het later opnieuw.');
    } finally {
      setDeleteTripBezig(false);
    }
  };

  // Opslaan onder de 8-cijferige reiscode (geen account nodig) & LocalStorage
  const handleSaveRoute = async (): Promise<boolean> => {
    if (isVoorbeeldReis || profiel?._voorbeeldReis) {
      setToast('Voorbeeldreis: wijzigingen worden niet opgeslagen.');
      return true;
    }
    setSavingRoute(true);
    markeerRouteOnopgeslagen();
    const planData = {
      ...profiel,
      bestemming,
      vertrekLocatie: vertrek,
      dagPlanningsLijst: dagLijst,
      interessanteBezienswaardighedenKaart: highlightsLijst,
      checklist,
        notities: notitiesTekst,
        ...(kaartRoute ? { kaartRoute } : {}),
        updated_at: new Date().toISOString(),
      };
    try {
      try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
      if (onSaveReiscode) {
        const res = await onSaveReiscode(planData);
        if (res?.ok) {
          markeerRouteOpgeslagen();
          setToast(`Reis bijgewerkt onder reiscode ${reisCode || res.token || ''} ✓`);
          return true;
        }
        setToast(res?.error || 'Opslaan onder reiscode mislukt');
        return false;
      }
      const res = await fetch('/api/reisplannen/reiscode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: reisCode || undefined,
          plan_data: planData,
          bestemming: bestemming || 'Mijn reis',
          mode: reisModus === 'shared' ? 'shared' : 'personal',
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        markeerRouteOpgeslagen();
        setToast(`Reis opgeslagen onder reiscode ${d.token || reisCode || ''} ✓`);
        return true;
      }
      setToast(d?.fout || 'Opslaan onder reiscode mislukt');
      return false;
    } catch {
      setToast('Route lokaal bewaard');
      return false;
    } finally {
      setSavingRoute(false);
    }
  };

  const bevestigVerlaten = () => {
    const href = pendingHrefRef.current;
    pendingHrefRef.current = null;
    setShowUnsavedModal(false);
    allowLeaveRef.current = true;
    if (href) {
      window.location.href = href;
      return;
    }
    if (guardPushedRef.current) {
      guardPushedRef.current = false;
      window.history.go(-2);
    } else {
      window.history.back();
    }
  };

  const reiscodeGroep = reisCode ? `${reisCode.slice(0, 4)} ${reisCode.slice(4)}` : '';
  const reiscodeUrl = reisCode && typeof window !== 'undefined'
    ? `${window.location.origin}/reisplanner?${reisModus === 'shared' ? 't' : 'c'}=${reisCode}`
    : '';
  const kopieerReiscode = async (soort: 'code' | 'link') => {
    const waarde = soort === 'code' ? (reisCode || '') : reiscodeUrl;
    if (!waarde) return;
    try {
      await navigator.clipboard.writeText(waarde);
      setReiscodeGekopieerd(soort);
      setTimeout(() => setReiscodeGekopieerd(null), 2000);
    } catch {}
  };
  const deelReiscodeWhatsApp = () => {
    if (!reisCode || !reiscodeUrl) return;
    const tekst = `Onze reisplanning staat klaar bij RoadXplorer!\nReiscode: ${reiscodeGroep}\nOpen de reis: ${reiscodeUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(tekst)}`, '_blank');
  };
  const stuurReiscodeBevestigingen = async () => {
    if (!reisCode) return;
    const emails = [...new Set(reiscodeEmails.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
    if (emails.length === 0) {
      setReiscodeMelding('Vul minimaal één e-mailadres in.');
      return;
    }
    if (emails.length > 5) {
      setReiscodeMelding('Maximaal 5 e-mailadressen per keer.');
      return;
    }
    setReiscodeBezig(true);
    setReiscodeMelding(null);
    setReiscodeResultaten([]);
    try {
      const res = await fetch('/api/reisplannen/reiscode/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: reisCode, emails }),
      });
      const data = await res.json().catch(() => null);
      if (Array.isArray(data?.resultaten)) setReiscodeResultaten(data.resultaten);
      if (res.ok && data?.success) {
        setReiscodeMelding(`Bevestiging verzonden naar ${data.verzonden} van ${emails.length} ontvanger(s).`);
        setReiscodeEmails('');
      } else {
        setReiscodeMelding(data?.fout || 'Bevestigingen versturen mislukt.');
      }
    } catch {
      setReiscodeMelding('Versturen mislukt. Probeer het later opnieuw.');
    } finally {
      setReiscodeBezig(false);
    }
  };

  // PDF Exporteren
  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const el = document.getElementById('pdf-export-area');
      if (!el) return;
      await html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: `Reisplan-${bestemming.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reis'}.pdf`,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            scrollY: 0,
            backgroundColor: '#ffffff',
            allowTaint: true,
            windowWidth: el.scrollWidth,
            windowHeight: el.scrollHeight,
            logging: false,
            onclone: (clonedDoc: Document) => {
              // Tailwind v4 gebruikt oklab()/oklch(); html2canvas kan die niet
              // parsen. Saniteer eerst alle CSS-regels in de clone (inclusief
              // custom properties en gradients) en daarna als vangnet alle
              // berekende kleurwaarden op de elementen zelf.
              const saniteerCssRegels = (regels: CSSRuleList | undefined) => {
                if (!regels) return;
                for (const regel of Array.from(regels)) {
                  const stijl = (regel as any).style as CSSStyleDeclaration | undefined;
                  if (stijl) {
                    for (const prop of Array.from(stijl)) {
                      const waarde = stijl.getPropertyValue(prop);
                      if (waarde && /(oklab|oklch)\(|\bin\s+(?:oklab|oklch)\b/i.test(waarde)) {
                        const genormaliseerd = normaliseerPdfKleuren(waarde);
                        if (genormaliseerd !== waarde) stijl.setProperty(prop, genormaliseerd);
                      }
                    }
                  }
                  const genest = (regel as any).cssRules as CSSRuleList | undefined;
                  if (genest) saniteerCssRegels(genest);
                }
              };
              for (const sheet of Array.from(clonedDoc.styleSheets)) {
                try {
                  saniteerCssRegels(sheet.cssRules);
                } catch {
                  // Cross-origin stylesheet: niet aanpasbaar, valt terug op de elementpass hieronder.
                }
              }

              const clonedWindow = clonedDoc.defaultView || window;
              const elementen = Array.from(clonedDoc.querySelectorAll('*')) as HTMLElement[];
              const kleurProps = [
                'color', 'backgroundColor', 'borderTopColor', 'borderRightColor',
                'borderBottomColor', 'borderLeftColor', 'outlineColor', 'textDecorationColor',
                'columnRuleColor', 'caretColor', 'fill', 'stroke', 'stopColor', 'floodColor',
                'lightingColor', 'textEmphasisColor', 'accentColor', 'webkitTextFillColor',
              ];
              const complexeProps = ['boxShadow', 'textShadow', 'backgroundImage', 'filter'];
              for (const el of elementen) {
                if (!el.style) continue;
                const computed = clonedWindow.getComputedStyle(el);
                for (const prop of kleurProps) {
                  const waarde = computed.getPropertyValue(
                    prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`),
                  );
                  if (!waarde || !/(oklab|oklch)\(/i.test(waarde)) continue;
                  const genormaliseerd = normaliseerPdfKleuren(waarde);
                  if (genormaliseerd !== waarde) {
                    el.style.setProperty(
                      prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`),
                      genormaliseerd,
                      'important',
                    );
                  }
                }
                for (const prop of complexeProps) {
                  const waarde = computed.getPropertyValue(
                    prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`),
                  );
                  if (!waarde || !/(oklab|oklch)\(|\bin\s+(?:oklab|oklch)\b/i.test(waarde)) continue;
                  const genormaliseerd = normaliseerPdfKleuren(waarde);
                  if (genormaliseerd !== waarde) {
                    el.style.setProperty(
                      prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`),
                      genormaliseerd,
                      'important',
                    );
                  }
                }
              }
            },
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(el)
        .save();
      setToast('PDF succesvol gedownload');
    } catch (e: any) {
      setToast(`PDF export mislukt: ${e?.message || 'fout'}`);
    } finally {
      setExportingPdf(false);
    }
  };

  const htmlEscape = xmlEscape;

  const handleExportGpx = async () => {
    const wpt: string[] = [];
    const trackPunten: { lat: number; lng: number; naam: string }[] = [];
    dagLijst.forEach((dag: any, idx: number) => {
      const camping = dag?.acsiCamping;
      const campingCoords = coordsVan(camping);
      if (campingCoords) {
        const naam = camping?.naam || `Camping ${dag?.dagNr || idx + 1}`;
        wpt.push(`  <wpt lat="${campingCoords.lat}" lon="${campingCoords.lng}"><name>${xmlEscape(naam)}</name><desc>${xmlEscape(`${dag?.dagNr || `Dag ${idx + 1}`}: ${naam}`)}</desc></wpt>`);
        trackPunten.push({ ...campingCoords, naam });
      }
      const dagCoords = coordsVan(dag) || coordsVan(dag?.eindpuntCoords);
      if (dagCoords) trackPunten.push({ ...dagCoords, naam: dag?.eindpunt || dag?.titel || `Dag ${idx + 1}` });
    });
    (Array.isArray(highlightsLijst) ? highlightsLijst : []).forEach((hl: any) => {
      const c = coordsVan(hl);
      if (!c) return;
      const naam = hl?.naam || hl?.titel || 'Highlight';
      wpt.push(`  <wpt lat="${c.lat}" lon="${c.lng}"><name>${xmlEscape(naam)}</name><desc>${xmlEscape(hl?.categorie || 'Highlight')}</desc></wpt>`);
      trackPunten.push({ ...c, naam });
    });
    if (wpt.length === 0) {
      setToast('Geen coördinaten beschikbaar voor GPX-export');
      return;
    }
    // Haal de exacte ORS-route (met voertuigprofiel/afmetingen) op voor de GPX-track.
    let routeTrack: Array<{ lat: number; lng: number; naam?: string }> = trackPunten;
    const routePunten = trackPunten.map(({ lat, lng }) => ({ lat, lng }));
    if (routePunten.length >= 2) {
      try {
        const response = await fetch('/api/route', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ points: routePunten, voertuig: maakRouteVoertuigContext(profiel || {}) }),
        });
        const data = response.ok ? await response.json() : null;
        if (Array.isArray(data?.geometry) && data.geometry.length > 1 && data.source !== 'estimate') {
          routeTrack = data.geometry.map(([lat, lng]: [number, number]) => ({ lat, lng }));
        }
      } catch { /* fallback: gebruik de waypoints als track */ }
    }
    const trk = routeTrack.length > 1
      ? `  <trk><name>${xmlEscape(`Roadtrip ${bestemming}`)}</name><trkseg>${routeTrack.map((c) => `<trkpt lat="${c.lat}" lon="${c.lng}"></trkpt>`).join('')}</trkseg></trk>`
      : '';
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="RoadXplorer" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>${xmlEscape(`Reis naar ${bestemming}`)}</name><desc>${xmlEscape('Indicatieve route berekend met het gekozen voertuigprofiel. Controleer altijd borden, hoogte- en gewichtsbeperkingen ter plaatse; bij herberekenen in een externe app kunnen voertuigbeperkingen verloren gaan.')}</desc></metadata>\n${wpt.join('\n')}\n${trk}\n</gpx>\n`;
    downloadBlob(`Roadtrip-${bestemming.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reis'}.gpx`, gpx, 'application/gpx+xml');
    setToast('GPX-route gedownload — importeer in TomTom GO Camper, Sygic of CoPilot');
  };

  const openNavigatieVoorStop = (punt: NavigatiePunt) => {
    const doel: NavigatieDoel = { destination: punt, volledigeRoute: false };
    const waarschuwing = heeftVoertuigBeperkingen(profiel);
    setNavContext({
      titel: punt.label || punt.query || 'bestemming',
      doel,
      voertuigSamenvatting: voertuigAfmetingenSamenvatting(profiel),
      voertuigWaarschuwing: waarschuwing,
      gpxBeschikbaar: false,
    });
    if (navStandaard && (!waarschuwing || navStandaard === 'osmand')) {
      window.open(bouwNavigatieUrl(navStandaard, doel), '_blank', 'noopener,noreferrer');
      return;
    }
    setNavModalModus('keuze');
    setNavModalOpen(true);
  };

  const handleDownloadOfflineBundel = async () => {
    setToast('Offline premium reisbundel wordt samengesteld…');
    const verrijkteDagen = (Array.isArray(dagLijst) ? dagLijst : []).map((dag: any) => ({
      ...dag,
      extraHighlights: Array.isArray(dag?.extraHighlights)
        ? dag.extraHighlights.map((hl: any) => ({
            ...hl,
            foto: hl?.foto || highlightFotoOverrides[String(hl?.naam || hl?.titel || '').toLowerCase().trim()] || null,
          }))
        : [],
    }));
    const verrijkteHighlights = (Array.isArray(highlightsLijst) ? highlightsLijst : []).map((hl: any) => ({
      ...hl,
      foto: hl?.foto || highlightFotoOverrides[String(hl?.naam || hl?.titel || '').toLowerCase().trim()] || null,
    }));
    const routeGeometrie = Array.isArray(kaartRoute?.geometry) ? (kaartRoute.geometry as [number, number][]) : null;
    const coverFoto = destinationImage || verrijkteHighlights.find((h: any) => h?.foto)?.foto || null;
    const { bouwOfflineBundelHtml } = await import('../offline-bundle');
    const html = await bouwOfflineBundelHtml({
      bestemming,
      vertrek,
      startDatum,
      eindDatum,
      voertuigNaam,
      dagen: verrijkteDagen,
      highlights: verrijkteHighlights,
      campingBoekingen,
      boekingenStatus,
      checklist,
      notities: notitiesTekst || '',
      dagboek,
      routeGeometry: routeGeometrie,
      dagSleutel: dagSleutelVoor,
      coverFoto,
    });
    downloadBlob(
      `RoadXplorer-Offline-${bestemming.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reis'}.html`,
      html,
      'text/html;charset=utf-8'
    );
    setToast('Premium offline reisbundel gedownload');
  };
  // Delen
  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: `Mijn reis naar ${bestemming}`, text: 'Bekijk mijn reisplanning', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setToast('Link gekopieerd naar klembord!');
      } else {
        window.print();
      }
    } catch {}
  };

  // Gefilterde highlights voor de explorer
  const gefilterdeHighlights = useMemo(() => {
    return highlightsLijst.filter((hl) => {
      const naamLower = (hl.naam || '').toLowerCase();
      const categorie = normaliseerHighlightCategorie(hl.categorie, { naam: hl.naam, beschrijving: hl.beschrijving });
      const catLower = `${hl.categorie || ''} ${categorie}`.toLowerCase();
      const regioLower = (hl.regio || '').toLowerCase();
      const matchesSearch =
        !highlightSearchQuery ||
        naamLower.includes(highlightSearchQuery.toLowerCase()) ||
        catLower.includes(highlightSearchQuery.toLowerCase()) ||
        regioLower.includes(highlightSearchQuery.toLowerCase());

      const matchesCat = highlightFilter === 'Alle' || categorie === highlightFilter;

      const isPlanned = highlightsPlanningStatus[naamLower.trim()] !== undefined;
      const matchesStatus =
        highlightStatusFilter === 'alle' ||
        (highlightStatusFilter === 'beschikbaar' && !isPlanned) ||
        (highlightStatusFilter === 'in_route' && isPlanned);

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [highlightsLijst, highlightFilter, highlightStatusFilter, highlightSearchQuery, highlightsPlanningStatus]);

  const activeDayIndex = dagLijst[activeDayIdx] ? activeDayIdx : 0;
  const huidigeReisdagIdx = useMemo(() => {
    const ruw = String(profiel?.startDatum || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ruw)) return -1;
    const [jaar, maand, dag] = ruw.split('-').map(Number);
    const nu = new Date();
    const startMs = Date.UTC(jaar, maand - 1, dag);
    const vandaagMs = Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate());
    const verschil = Math.round((vandaagMs - startMs) / 86400000);
    return verschil >= 0 && verschil < dagLijst.length ? verschil : -1;
  }, [profiel?.startDatum, dagLijst.length]);
  const zichtbareDagen = toonAlleDagen ? dagLijst : dagLijst.slice(0, 7);
  const routeKernzin = typeof profiel?.routeKernzin === 'string' ? profiel.routeKernzin.trim() : '';
  const routeRedenen: Array<{ thema?: string; titel: string; uitleg: string }> = Array.isArray(profiel?.routeRedenen)
    ? profiel.routeRedenen
        .map((r: any) => ({
          thema: typeof r?.thema === 'string' ? r.thema : '',
          titel: String(r?.titel || '').trim(),
          uitleg: String(r?.uitleg || '').trim(),
        }))
        .filter((r: any) => r.titel && r.uitleg)
        .slice(0, 4)
    : [];
  const routebriefTotaalKm = dagLijst.reduce((som: number, dag: any) => som + (Number(dag?.rijAfstandKm) || 0), 0);
  const routebriefOvernachtingen = dagLijst.filter((dag: any) => Boolean(dag?.acsiCamping?.naam || dag?.overnachting)).length;
  const routebriefVoertuig = getGekozenVoertuigLabel?.()
    || profiel?.camperType
    || profiel?.caravanType
    || (profiel?.voertuigType === 'eigen_auto' ? 'Eigen auto' : profiel?.voertuigType || '');
  const routebriefMeta = [
    dagLijst.length > 0 ? (dagLijst.length === 1 ? '1 dag' : `${dagLijst.length} dagen`) : null,
    routebriefTotaalKm > 0 ? `± ${Math.round(routebriefTotaalKm)} km` : null,
    routebriefOvernachtingen > 0
      ? `${routebriefOvernachtingen} ${routebriefOvernachtingen === 1 ? 'overnachting' : 'overnachtingen'}`
      : null,
    routebriefVoertuig ? String(routebriefVoertuig) : null,
  ].filter(Boolean) as string[];

  const tipLanden = useMemo(() => {
    const raw: string[] = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
      ? profiel.multiCountryLijst.map((l: any) => String(l || '').trim())
      : [String(bestemming || '').trim()];
    const uniek: string[] = [];
    raw.filter(Boolean).forEach((land) => {
      if (!uniek.some((bestaand) => bestaand.toLowerCase() === land.toLowerCase())) uniek.push(land);
    });
    return uniek.slice(0, 4);
  }, [profiel?.multiCountryLijst, bestemming]);
  const actieveTipLandNaam = tipLanden.find((land) => land.toLowerCase() === actieveTipLand.toLowerCase()) || tipLanden[0] || '';
  const reisMaanden = useMemo<number[] | null>(() => {
    const van = profiel?.startDatum ? new Date(String(profiel.startDatum) + 'T00:00:00') : null;
    const tot = profiel?.eindDatum ? new Date(String(profiel.eindDatum) + 'T00:00:00') : null;
    if (van && !Number.isNaN(van.getTime())) {
      const eind = tot && !Number.isNaN(tot.getTime()) ? tot : van;
      const maanden = new Set<number>();
      const cursor = new Date(van.getFullYear(), van.getMonth(), 1);
      const eindM = new Date(eind.getFullYear(), eind.getMonth(), 1);
      let guard = 0;
      while (cursor <= eindM && guard < 24) {
        maanden.add(cursor.getMonth() + 1);
        cursor.setMonth(cursor.getMonth() + 1);
        guard += 1;
      }
      return Array.from(maanden);
    }
    return null;
  }, [profiel?.startDatum, profiel?.eindDatum]);
  const actieveLandTips = useMemo(
    () => getLandTips(actieveTipLandNaam, { maanden: reisMaanden }),
    [actieveTipLandNaam, reisMaanden]
  );
  const actieveHuisdierTips = useMemo(
    () => getHuisdierTips(actieveTipLandNaam || bestemming, { maanden: reisMaanden }),
    [actieveTipLandNaam, bestemming, reisMaanden]
  );
  const heeftPraktischeTips = tipLanden.length > 0 && Boolean(actieveTipLandNaam);
  const heeftHuisdierenTips = Boolean(profiel?.huisdierenMee);
  const actieveTipsWeergave: 'praktisch' | 'huisdieren' =
    actieveTipsTab === 'huisdieren' && heeftHuisdierenTips
      ? 'huisdieren'
      : heeftPraktischeTips
        ? 'praktisch'
        : heeftHuisdierenTips
          ? 'huisdieren'
          : 'praktisch';
  useEffect(() => {
    if (actieveTipsTab === 'huisdieren' && !heeftHuisdierenTips && heeftPraktischeTips) {
      setActieveTipsTab('praktisch');
    } else if (actieveTipsTab === 'praktisch' && !heeftPraktischeTips && heeftHuisdierenTips) {
      setActieveTipsTab('huisdieren');
    }
  }, [actieveTipsTab, heeftHuisdierenTips, heeftPraktischeTips]);

  const seizoenLandCodes = useMemo(() => {
    const raw: string[] = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
      ? profiel.multiCountryLijst.map((l: any) => String(l || '').trim())
      : String(bestemming || '').split(',').map((deel) => deel.trim());
    const codes = raw.flatMap((naam) => {
      const land = WORLD_DESTINATIONS.find((item) => item.naam.toLowerCase() === naam.toLowerCase());
      return land ? [land.code] : [];
    });
    return Array.from(new Set(codes)).slice(0, 8);
  }, [profiel?.multiCountryLijst, bestemming]);
  const seizoenStartDatum = typeof profiel?.startDatum === 'string' ? profiel.startDatum.slice(0, 10) : '';
  const seizoenEindDatum = typeof profiel?.eindDatum === 'string' ? profiel.eindDatum.slice(0, 10) : '';
  const seizoenDatumGeldig = /^\d{4}-\d{2}-\d{2}$/.test(seizoenStartDatum)
    && /^\d{4}-\d{2}-\d{2}$/.test(seizoenEindDatum)
    && seizoenEindDatum >= seizoenStartDatum
    && !profiel?.datumsFlexibel;
  const [seizoenWaarschuwingen, setSeizoenWaarschuwingen] = useState<Array<{
    landCode: string;
    landNaam: string;
    blokken: Array<{ label: string; waarschuwing: string }>;
  }>>([]);

  useEffect(() => {
    if (isOpgeslagenReis) {
      setSeizoenWaarschuwingen([]);
      return;
    }
    if (!seizoenDatumGeldig || seizoenLandCodes.length === 0) {
      setSeizoenWaarschuwingen([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/seizoen?landen=${encodeURIComponent(seizoenLandCodes.join(','))}&start=${encodeURIComponent(seizoenStartDatum)}&eind=${encodeURIComponent(seizoenEindDatum)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (controller.signal.aborted) return;
        const landen = Array.isArray(data?.landen) ? data.landen : [];
        setSeizoenWaarschuwingen(landen.filter((land: any) => Array.isArray(land?.blokken) && land.blokken.length > 0));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isOpgeslagenReis, seizoenDatumGeldig, seizoenStartDatum, seizoenEindDatum, seizoenLandCodes.join(',')]);

  const genereerRouteVerhaal = async () => {
    if (rexUitgeschakeld) {
      openRexPopup('Een persoonlijk reisverhaal genereren');
      return;
    }
    if (routeVerhaalBezig) return;
    setRouteVerhaalBezig(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'route_verhaal',
          profiel: { ...profiel, dagPlanningsLijst: dagLijst },
        }),
      });
      const data = await res.json().catch(() => null);
      const nieuweRedenen = Array.isArray(data?.routeRedenen)
        ? data.routeRedenen
            .map((r: any) => ({
              thema: typeof r?.thema === 'string' ? r.thema : '',
              titel: String(r?.titel || '').trim(),
              uitleg: String(r?.uitleg || '').trim(),
            }))
            .filter((r: any) => r.titel && r.uitleg)
            .slice(0, 4)
        : [];
      const nieuweKernzin = typeof data?.routeKernzin === 'string' ? data.routeKernzin.trim() : '';
      if (res.ok && data?.success && (nieuweKernzin || nieuweRedenen.length > 0)) {
        setProfiel?.((prev: any) => ({
          ...prev,
          routeKernzin: nieuweKernzin || prev.routeKernzin || '',
          routeRedenen: nieuweRedenen.length > 0 ? nieuweRedenen : prev.routeRedenen || [],
        }));
      } else {
        setToast(data?.fout || 'ReX kon de route-uitleg niet samenvatten. Probeer het opnieuw.');
      }
    } catch {
      setToast('Netwerkfout bij het ophalen van de route-uitleg.');
    } finally {
      setRouteVerhaalBezig(false);
    }
  };
  const activeDay = dagLijst[activeDayIndex] || dagLijst[0];
  const activeForecastDate = useMemo(() => {
    const explicitDate = typeof activeDay?.datum === 'string'
      ? activeDay.datum.match(/\d{4}-\d{2}-\d{2}/)?.[0]
      : null;
    if (explicitDate) return explicitDate;

    const startDate = typeof profiel?.startDatum === 'string'
      ? profiel.startDatum.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
      : null;
    if (!startDate) return null;

    const date = new Date(`${startDate}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return null;
    date.setUTCDate(date.getUTCDate() + activeDayIndex);
    return date.toISOString().slice(0, 10);
  }, [activeDay?.datum, activeDayIndex, profiel?.startDatum]);
  useEffect(() => {
    let cancelled = false;
    setDestinationImage(null);

    if (isOpgeslagenReis) return;
    if (!destinationImageQuery || destinationImageQuery === 'Nog te kiezen') return;

    const loadDestinationImage = async () => {
      const image = await fetchDestinationImage(destinationImageQuery);
      if (!cancelled && image) setDestinationImage(image);
    };

    loadDestinationImage();
    return () => {
      cancelled = true;
    };
  }, [destinationImageQuery, isOpgeslagenReis]);
  // Hero-waardige afbeelding: haal een relevante highlight-foto op hoge resolutie (1920px).
  const [heroHighResFoto, setHeroHighResFoto] = useState<string | null>(null);
  useEffect(() => {
    let actief = true;
    (async () => {
      if (isOpgeslagenReis) {
        if (actief) setHeroHighResFoto(null);
        return;
      }
      const landNaam = [bestemming, destinationImageQuery].find(
        (n: any) => typeof n === 'string' && n.trim().length > 2 && n !== 'Nog te kiezen'
      );
      const highlightNaam = (highlightsLijst || [])
        .map((h: any) => String(h?.naam || h?.titel || '').trim())
        .find((n: string) => n.length > 2);
      if (!landNaam && !highlightNaam) {
        if (actief) setHeroHighResFoto(null);
        return;
      }
      // Eerst de hoge-resolutie natuur-/stadsfoto van het gekozen land,
      // daarna een highlight-foto als fallback.
      let src: string | null = landNaam ? await fetchHeroImage(landNaam) : null;
      if (!src && highlightNaam) src = await fetchHeroImage(highlightNaam);
      if (actief) setHeroHighResFoto(src);
    })();
    return () => {
      actief = false;
    };
  }, [highlightsLijst, bestemming, destinationImageQuery, isOpgeslagenReis]);
  // Premium bestemmingsfoto: gebruik een echte highlight-foto (die de reis typeert)
  // i.p.v. een willekeurige Wikipedia-afbeelding van de bestemming.
  const bestemmingsHighlightFoto = useMemo(() => {
    const metFoto = (highlightsLijst || [])
      .map((hl: any) => {
        const naam = String(hl?.naam || hl?.titel || '').toLowerCase().trim();
        return highlightFotoOverrides[naam] || (typeof hl?.foto === 'string' && /^https?:\/\//.test(hl.foto) && !/1506744038136|picsum/i.test(hl.foto) ? hl.foto : null);
      })
      .filter(Boolean);
    return (metFoto[0] as string) || null;
  }, [highlightsLijst, highlightFotoOverrides]);
  // Zelfde foto's als de bestemmingsgids doorgeven aan de routekaart-popups.
  const highlightsVoorKaart = useMemo(
    () => highlightsLijst.map((hl: any) => {
      const key = String(hl?.naam || hl?.titel || '').toLowerCase().trim();
      const foto = highlightFotoOverrides[key];
      return foto ? { ...hl, foto } : hl;
    }),
    [highlightsLijst, highlightFotoOverrides]
  );
  const dagLijstVoorKaart = useMemo(
    () => dagLijst.map((dag: any) => ({
      ...dag,
      ...(Array.isArray(dag?.extraHighlights)
        ? {
            extraHighlights: dag.extraHighlights.map((hl: any) => {
              const key = String(hl?.naam || hl?.titel || '').toLowerCase().trim();
              const foto = highlightFotoOverrides[key];
              return foto ? { ...hl, foto } : hl;
            }),
          }
        : {}),
    })),
    [dagLijst, highlightFotoOverrides]
  );
  const wandelingenInGids = useMemo(
    () => dagLijst.flatMap((dag: any, idx: number) =>
      getConcreteWandelingen(dag?.wandeling).map((wandeling) => ({
        ...wandeling,
        dagIdx: idx,
        dagNr: dag?.dagNr || `Dag ${idx + 1}`,
        dagTitel: dag?.titel || `${dag?.startpunt || ''} → ${dag?.eindpunt || ''}`,
      }))
    ),
    [dagLijst]
  );
  // Hero-achtergrond: gebruik de bestemmingsfoto, met een werkende fallback
  // (dag-, highlight- of standaardfoto) zodra een bron niet laadt.
  const heroFallback =
    activeDay?.foto ||
    dagLijst.find((dag) => dag.foto)?.foto ||
    highlightsLijst.find((highlight) => highlight.foto)?.foto ||
    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2560&q=90';
  const chatwizardFoto = getDestinationImage(bestemming);
  const heroFotoKandidaten = [heroHighResFoto, destinationImage, bestemmingsHighlightFoto, chatwizardFoto, heroFallback].filter(
    (src): src is string => typeof src === 'string' && src.length > 0
  );
  const heroFotoSrc = heroAchtergrondFoto || heroFotoKandidaten.find((src) => !heroGefaald.has(src)) || heroFallback;

  // Donker kaartenpalet (live reisdossier) — alleen kleuren, geen functionaliteit.
  const kKaart = donkereKaarten ? 'bg-white/5 border-white/10 backdrop-blur-sm' : 'bg-white border-gray-200/90';
  const kTitel = donkereKaarten ? 'text-white' : 'text-[#0B2735]';
  const kSub = donkereKaarten ? 'text-white/80' : 'text-gray-500';
  const kSub2 = donkereKaarten ? 'text-white/85' : 'text-gray-400';

  // Progressieve verrijking: plan staat direct klaar met fallbackfoto's; echte
  // Wikipedia-foto's en ontbrekende campingcoördinaten worden daarna in kleine
  // batches geladen en onder de reiscode bijgewerkt.
  const verrijktRef = useRef<Set<string>>(new Set());
  const saveReiscodeRef = useRef(onSaveReiscode);
  saveReiscodeRef.current = onSaveReiscode;

  useEffect(() => {
    if (isSharedMode || rexUitgeschakeld || isOpgeslagenReis || !setProfiel) return;
    const norm = (v: unknown) => String(v || '').trim().toLowerCase();
    const fotoItems = new Map<string, string>();
    const geoItems = new Map<string, string>();
    const dagen: any[] = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    const highlights: any[] = Array.isArray(profiel?.interessanteBezienswaardighedenKaart)
      ? profiel.interessanteBezienswaardighedenKaart
      : [];
    const heeftEchteFoto = (foto: unknown) => typeof foto === 'string' && /^https?:\/\//i.test(foto);

    for (const h of highlights) {
      const naam = h?.naam || h?.titel;
      if (!naam || heeftEchteFoto(h?.foto)) continue;
      const key = `hl:${norm(naam)}`;
      if (!verrijktRef.current.has(key)) fotoItems.set(key, String(naam));
    }
    dagen.forEach((dag: any, i: number) => {
      if (Array.isArray(dag?.extraHighlights)) {
        for (const eh of dag.extraHighlights) {
          const naam = eh?.naam || eh?.titel;
          if (!naam || heeftEchteFoto(eh?.foto)) continue;
          const key = `hl:${norm(naam)}`;
          if (!verrijktRef.current.has(key)) fotoItems.set(key, String(naam));
        }
      }
      if (dag?.eindpunt && !heeftEchteFoto(dag?.foto)) {
        const key = `dag:${i}:${norm(dag.eindpunt)}`;
        if (!verrijktRef.current.has(key)) fotoItems.set(key, String(dag.eindpunt));
      }
      const camping = dag?.acsiCamping;
      if (camping && typeof camping === 'object') {
        const lat = Number(camping.lat);
        const lng = Number(camping.lng);
        const naam = camping.naam || camping.name;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          if (typeof naam === 'string' && naam.trim().length >= 3) {
            const query = [naam, camping.plaats, dag?.eindpunt].filter(Boolean).join(', ');
            const key = `geo:${i}:${norm(naam)}|${norm(camping.plaats)}|${norm(dag?.eindpunt)}`;
            if (!verrijktRef.current.has(key)) geoItems.set(key, query);
          }
        }
      }
    });

    const fotoBatch = [...fotoItems.entries()].slice(0, 12).map(([key, naam]) => ({ key, naam }));
    const geoBatch = [...geoItems.entries()].slice(0, 5).map(([key, query]) => ({ key, query }));
    if (fotoBatch.length === 0 && geoBatch.length === 0) return;
    for (const i of fotoBatch) verrijktRef.current.add(i.key);
    for (const i of geoBatch) verrijktRef.current.add(i.key);

    void (async () => {
      try {
        const [fotoRes, geoRes] = await Promise.all([
          fotoBatch.length > 0
            ? fetch('/api/media/verrijk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: fotoBatch }),
              }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
            : Promise.resolve(null),
          geoBatch.length > 0
            ? fetch('/api/geo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: geoBatch }),
              }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
            : Promise.resolve(null),
        ]);
        const fotos: Record<string, string | null> = fotoRes?.fotos || {};
        const coordinaten: Record<string, { lat: number; lng: number } | null> = geoRes?.coordinaten || {};
        let changed = false;
        const next: any = { ...profiel };
        next.dagPlanningsLijst = dagen.map((dag: any, i: number) => {
          const nd: any = { ...dag };
          const dagKey = `dag:${i}:${norm(dag?.eindpunt)}`;
          if (typeof fotos[dagKey] === 'string' && fotos[dagKey] && fotos[dagKey] !== dag?.foto) {
            nd.foto = fotos[dagKey];
            changed = true;
          }
          if (Array.isArray(dag?.extraHighlights)) {
            nd.extraHighlights = dag.extraHighlights.map((eh: any) => {
              const k = `hl:${norm(eh?.naam || eh?.titel)}`;
              const f = fotos[k];
              if (typeof f === 'string' && f && f !== eh?.foto) {
                changed = true;
                return { ...eh, foto: f };
              }
              return eh;
            });
          }
          if (dag?.acsiCamping && typeof dag.acsiCamping === 'object') {
            const geoKey = `geo:${i}:${norm(dag.acsiCamping.naam)}|${norm(dag.acsiCamping.plaats)}|${norm(dag?.eindpunt)}`;
            const coords = coordinaten[geoKey];
            if (coords) {
              nd.acsiCamping = { ...dag.acsiCamping, lat: coords.lat, lng: coords.lng };
              changed = true;
            }
          }
          return nd;
        });
        next.interesseBezienswaardighedenKaart = highlights.map((h: any) => {
          const k = `hl:${norm(h?.naam || h?.titel)}`;
          const f = fotos[k];
          if (typeof f === 'string' && f && f !== h?.foto) {
            changed = true;
            return { ...h, foto: f };
          }
          return h;
        });
        if (!changed) return;
        setProfiel(() => next);
        void saveReiscodeRef.current?.(next)?.catch(() => {});
      } catch {
        /* fallbackfoto's blijven staan */
      }
    })();
  }, [profiel, isSharedMode, rexUitgeschakeld, isOpgeslagenReis, setProfiel]);

  // Geen echte AI-planning (nog) beschikbaar → laadscherm. We tonen nooit vaste
  // voorbeelddata; ReX blijft op de achtergrond genereren tot er echte output is.
  if (dagLijst.length === 0) {
    return (
      <div className="relative w-full">
        <div className="w-full max-w-2xl mx-auto mt-4 px-4" id="pdf-export-area">
        <div className="bg-white rounded-xl border border-gray-200/90 shadow-sm p-5 sm:p-8 flex flex-col items-center text-center space-y-4">
          {/* ANIMATIE: camper op kronkelende weg */}
          <div className="relative w-full sm:w-52 h-40 sm:h-48 flex items-center justify-center overflow-hidden mx-auto">
            <svg
              className="w-full h-full"
              viewBox="0 0 200 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Weg */}
              <path
                d="M 20 150 Q 100 140 180 130 Q 120 100 60 90 Q 20 60 40 30"
                stroke="#E5E7EB"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Wegstrepen */}
              <path
                d="M 20 150 Q 100 140 180 130 Q 120 100 60 90 Q 20 60 40 30"
                stroke="rgba(255,255,255,0.6)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="8 12"
                style={{ animation: 'dash 2s linear infinite' }}
              />
              {/* Camper */}
              <g style={{ animation: 'bounce-slow 2.5s ease-in-out infinite' }} transform="translate(40, 30)">
                <path
                  d="M 10 14 L 24 14 L 26 20 L 24 26 L 10 26 Z"
                  fill="#0B7A7B"
                  stroke="#0B2735"
                  strokeWidth="1.5"
                />
                <circle cx="14" cy="26" r="3" fill="#0B2735" />
                <circle cx="22" cy="26" r="3" fill="#0B2735" />
                <rect x="6" y="12" width="6" height="4" fill="rgba(255,255,255,0.8)" rx="1" />
              </g>
              {/* Zon */}
              <circle cx="170" cy="30" r="14" fill="#F59E0B" style={{ animation: 'pulse-slow 3s ease-in-out infinite' }} />
              <circle cx="170" cy="30" r="4" fill="#D6A23A" />
            </svg>
            {/* Camper-icoon overlay */}
            <div className="absolute w-16 h-16 bg-white rounded-full shadow-lg flex items-center justify-center border-4 border-[#0B7A7B] z-10" style={{ animation: 'ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite' }}>
              <Car className="w-8 h-8 text-[#0B7A7B]" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#0B2735]">
              {autoGenereerPlanning
                ? `ReX is je reis${bestemming && bestemming !== 'Nog te kiezen' ? ` naar ${bestemming}` : ''} aan het plannen`
                : 'Deze reis heeft nog geen dagplanning'}
            </h2>
            <p className="text-sm text-gray-500 font-medium max-w-md mx-auto">
              {autoGenereerPlanning
                ? 'De AI stelt je dag-tot-dag route, campings en bezienswaardigheden samen. Soms duurt dit even — we blijven het automatisch opnieuw proberen tot je planning klaar is.'
                : 'Er is nog geen AI-planning opgeslagen voor deze reis. Genereer er één met ReX — je opgeslagen gegevens en aanpassingen blijven behouden.'}
            </p>
          </div>

          {autoGenereerPlanning ? (
            <div className="flex w-full max-w-sm flex-col items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] font-bold text-[#0B7A7B] bg-[#EBF5F6] border border-teal-200 px-4 py-2.5 rounded-full">
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0B7A7B] animate-pulse" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[#0B7A7B] animate-pulse" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[#0B7A7B] animate-pulse" style={{ animationDelay: '300ms' }} />
                </div>
                <span>{planPoging > 0 ? `Opnieuw proberen… (poging ${planPoging})` : 'Verbinden met ReX…'}</span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#0B2735]/10 ring-1 ring-inset ring-[#0B7A7B]/15" role="progressbar" aria-label="Reisplanning wordt gegenereerd" aria-valuetext={planPoging > 0 ? `Opnieuw proberen, poging ${planPoging}` : 'Bezig met plannen'}>
                <div className="rex-gen-progress absolute inset-y-0 w-[42%] rounded-full bg-gradient-to-r from-[#0B7A7B] via-[#55D8CE] to-[#E9C16F] shadow-[0_0_12px_rgba(11,122,123,0.45)]" />
              </div>
              <p className="text-[9px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]/65">Route · overnachtingen · highlights · dagplanning</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={vraagPlanningGeneratie}
              disabled={!genereerVolledigeDagPlanning || generationInfo?.status === 'generating' || shareRole === 'view'}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-sm px-5 py-3 shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {generationInfo?.status === 'generating' && generationInfo.claimedBy
                ? `${generationInfo.claimedBy} genereert de route…`
                : 'Genereer planning met ReX'}
            </button>
          )}
        </div>
      </div>
    </div>
    );
  }

  return (
    <div
      className="w-full space-y-3 font-sans print:min-h-0 print:space-y-3"
      id="pdf-export-area"
    >
      {/* Force hex colors for html2canvas (Tailwind v4 oklab() unsupported) */}
      <style>{`
        #pdf-export-area { color: #0B2735 !important; }
        #pdf-export-area svg.lucide {
          stroke-width: 1.8;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        #pdf-export-area [class*="#0b2735"], #pdf-export-area .bg-navy, #pdf-export-area .text-navy, #pdf-export-area .border-navy {
          color: #0B2735 !important;
          background-color: #0B2735 !important;
          border-color: #0B2735 !important;
        }
        #pdf-export-area [class*="#0b7a7b"], #pdf-export-area .bg-teal, #pdf-export-area .text-teal, #pdf-export-area .border-teal {
          color: #0B7A7B !important;
          background-color: #0B7A7B !important;
          border-color: #0B7A7B !important;
        }
        #pdf-export-area [class*="#d6a23a"], #pdf-export-area .bg-gold, #pdf-export-area .text-gold, #pdf-export-area .border-gold {
          color: #D6A23A !important;
          background-color: #D6A23A !important;
          border-color: #D6A23A !important;
        }
        #pdf-export-area [class*="#f4f6f7"], #pdf-export-area .bg-sand {
          background-color: #F4F6F7 !important;
        }
      `}</style>
      {/* Force hex colors for html2canvas (Tailwind v4 oklab() unsupported) */}
      <style>{`
        #pdf-export-area {
          --color-navy: #0B2735 !important;
          --color-teal: #0B7A7B !important;
          --color-gold: #D6A23A !important;
          --color-sand: #F4F6F7 !important;
        }
      `}</style>
      <style jsx global>{`
        .font-script { font-family: var(--font-script), cursive; }
        @keyframes dash {
          to { stroke-dashoffset: -20; }
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.15); }
        }
        @keyframes ping-slow {
          75%, 100% {
            transform: scale(2.5);
            opacity: 0;
          }
        }
      `}</style>

      <RexPopup {...{ rexPopup, setRexPopup }} />

      <UnsavedChangesModal {...{ allowLeaveRef, bevestigVerlaten, handleSaveRoute, pendingHrefRef, savingRoute, setShowUnsavedModal, showUnsavedModal }} />

      <DashboardHeader {...{ aandachtspunten, aiLoadingHighlights, aiRecalculatingRoute, bestemming, bestemmingsSymbolen, campingsCount, campingsGeselecteerdCheck, dagenTotVertrek, eindDatum, exportingPdf, generationInfo, geschiedenis, handleExportPdf, handleHerberekenRouteAI, handleSaveRoute, handleShare, heeftOudHuurVoertuig, hotelsCount, kopieerReiscode, onBackToDossier, onDeleteTrip: onDeleteTrip ? () => { setDeleteTripFout(null); setShowDeleteTripModal(true); } : undefined, ongedaanMaken, openTripEditModal, openVoertuigNaamModal, recenteToegevoegdeHighlights, reisNaarFoto: heroFotoSrc, reisCode, reiscodeGekopieerd, reiscodeGroep, routeGeplandCheck, routeSaved, samenBanner, savingRoute, setRecenteToegevoegdeHighlights, setReiscodeMelding, setReiscodeResultaten, setShowCampingsModal, setShowChecklistModal, setShowReiscodeModal, setShowRouteModal, shareRole, startDatum, toast, totaalDagen, verwijderVoertuigUitReis, voertuigFoto, voertuigGeregeldCheck, voertuigNaam, vraagPlanningGeneratie }} />

      {/* 3. MAIN CONTENT: ITINERARY, MAP AND TRIP ASSISTANT */}
      <div className={kaartTegenRanden
        ? 'grid grid-cols-1 xl:grid-cols-[minmax(340px,1fr)_minmax(0,2.5fr)_minmax(0,1fr)] gap-y-4 xl:gap-x-0 items-start'
        : 'grid grid-cols-1 xl:grid-cols-[minmax(340px,1.3fr)_minmax(0,2.3fr)_minmax(300px,1fr)] gap-4 items-start'}>
      <DagplanningKolom {...{ activeDayIdx, dagHighlightAssignatie, dagHighlightFoto, dagHighlightFotos, dagLijst, dagPremiumReeks, fotoOverrides, handleAddDag, handleRemoveDag, handleTouchEnd, handleTouchStart, huidigeReisdagIdx, setActieveDagDetail, setActiveDayIdx, setShowDayEditModal, setShowFullPlanning, setShowRouteModal, setToonAlleDagen, toonAlleDagen, zichtbareDagen }} />

      <KaartKolom {...{ InteractieveKaart, actieveHuisdierTips, actieveLandTips, actieveTipLandNaam, actieveTipsWeergave, addHighlightToDag, aiLoadingHighlights, bestemming, dagLijstVoorKaart, donkereKaarten, fetchAIHighlights, handleExportGpx, heeftHuisdierenTips, heeftPraktischeTips, highlightsLijst, highlightsVoorKaart, isOpgeslagenReis, isSharedMode, isVoorbeeldReis, kKaart, kSub, kTitel, kaartRoute, kilometers, onSaveReiscode, onUpdateReisvoorzieningen, profiel, reisCode, rexUitgeschakeld, seizoenWaarschuwingen, setActieveTipLand, setActieveTipsTab, setKaartRoute, setProfiel, setShowHighlightModal, setToonAlleTips, tipLanden, toonAlleTips, totaalDagen, totaalRijUrenLabel, vertrek }} />

      <RexWeerNotitiesKolom {...{ DailyWeatherForecastCard, WeatherWidget, activeDay, activeDayIndex, activeForecastDate, bestemming, commandQuery, dagLijst, destinationImageQuery, donkereKaarten, drukteVoorDatum, handleAddDag, handleDownloadOfflineBundel, handleExportGpx, handleExportPdf, handleSaveRoute, handleShare, kKaart, notitiesTekst, openRexPopup, pasRexWijzigingenToe, profiel, reisbudget, reisbudgetSamenvatting, rexSuggesties, rexUitgeschakeld, setCommandQuery, setKostBetaaldDoor, setNavModalModus, setNavModalOpen, setReisverhaalStartIdx, setShowBudgetSplitser, setShowCommandPalette, setShowNotesModal, setShowRexAanbevelingenModal, setShowRouteModal, setShowVerhaalModal, showCommandPalette }} />
      </div>

      <HighlightExplorerModal {...{ aanbevolenDagVoorHighlight, addHighlightToDag, aiLoadingHighlights, bestemming, customHighlight, customHighlightDag, dagLijst, fetchAIHighlights, gefilterdeHighlights, handleAddCustomHighlight, handleDeleteHighlight, highlightFilter, highlightFotoOverrides, highlightSearchQuery, highlightStatusFilter, highlightsLijst, highlightsPlanningStatus, openHighlightEdit, openNavigatieVoorStop, setCustomHighlight, setCustomHighlightDag, setHighlightFilter, setHighlightSearchQuery, setHighlightStatusFilter, setShowHighlightModal, setShowRouteModal, setToast, showHighlightModal, toegestaneHighlightCategorieen, wandelingenInGids }} />
      <HighlightEditModal {...{ handleSaveHighlightEdit, highlightEditForm, setHighlightEditForm, setShowHighlightEditModal, showHighlightEditModal }} />
      <RouteEditModal {...{ aiLoadingHighlights, aiRecalculatingRoute, dagLijst, generationInfo, handleAddDag, handleHerberekenRouteAI, removeHighlightFromDag, routeToelichting, setShowDayEditModal, setShowHighlightModal, setShowRouteModal, setToast, shareRole, showRouteModal, vraagPlanningGeneratie }} />
      <FullPlanningModal {...{ bestemming, dagLijst, eindDatum, exportingPdf, handleExportPdf, setShowFullPlanning, showFullPlanning, startDatum }} />
      <DayEditModal {...{ bestemming, dagLijst, dagSleutelVoor, dagboek, handleRemoveDag, isCaravanVoertuig, setShowDayEditModal, setToast, showDayEditModal, updateDag, verwijderDagFoto, voegDagFotoToe, voegDagboekNotitieToe, wijzigDagExifGebruik }} />
      <TripEditModal {...{ handleSaveTripDetails, isFlyDriveEdit, kanHerberekenen: shareRole !== 'view' && generationInfo?.status !== 'generating' && !aiLoadingHighlights && !aiRecalculatingRoute, generationClaimedBy: generationInfo?.status === 'generating' ? (generationInfo?.claimedBy || 'ReX') : undefined, setShowTripEditModal, setTripEditForm, showTripEditModal, tripEditForm }} />
      <CampingsModal {...{ activeDayIdx, campingsCount, dagLijst, hotelsCount, kampeerSuggesties, laadCamperSuggesties, ladenCampings, magCampingsTonen, setActiveDayIdx, setShowCampingsModal, setToast, showCampingsModal, updateDag }} />
      <ChecklistModal {...{ checklist, handleToggleChecklist, progressPercent, setShowChecklistModal, showChecklistModal }} />
      <ReiscodeModal {...{ deelReiscodeWhatsApp, kopieerReiscode, reisCode, reiscodeBezig, reiscodeEmails, reiscodeGekopieerd, reiscodeGroep, reiscodeMelding, reiscodeResultaten, reiscodeUrl, setReiscodeEmails, setShowReiscodeModal, showReiscodeModal, stuurReiscodeBevestigingen }} />

      <DeleteTripModal {...{ bezig: deleteTripBezig, bestemming, fout: deleteTripFout, onAnnuleren: () => { if (!deleteTripBezig) setShowDeleteTripModal(false); }, onBevestigen: () => void bevestigVerwijderReis(), show: showDeleteTripModal }} />

      {showHerstelEmailPrompt && reisCode && !showReiscodeModal && (
        <div className="fixed inset-0 z-[9998] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-md w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0E2931] via-[#0B2735] to-[#0E2931] text-white">
              <h3 className="text-lg font-black">Bewaar toegang tot je reis</h3>
              <p className="text-[11px] text-teal-100/80 mt-1">Koppel optioneel een e-mailadres zodat je je reiscode later kunt herstellen als je hem kwijtraakt.</p>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <HerstelEmailPaneel
                reisCode={reisCode}
                onBevestigd={() => {
                  try { localStorage.setItem(`roadxplorer_herstel_prompt_${reisCode}`, '1'); } catch {}
                  setShowHerstelEmailPrompt(false);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  try { localStorage.setItem(`roadxplorer_herstel_prompt_${reisCode}`, '1'); } catch {}
                  setShowHerstelEmailPrompt(false);
                }}
                className="w-full rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 text-xs font-bold py-2.5 cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
      <NotesModal {...{ notitiesTekst, setNotitiesTekst, setShowNotesModal, setToast, showNotesModal }} />
      <RexRecommendationsModal {...{ activeDay, setShowRexAanbevelingenModal, showRexAanbevelingenModal }} />
      <VehicleNameModal {...{ handleSaveVoertuigNaam, setShowVoertuigModal, setVoertuigNaamInput, showVoertuigModal, voertuigNaamInput }} />
      <BookingsModal {...{ boekingenStatus, campingBoekingen, profiel, setBoekingenStatus, setShowBoekingenModal, showBoekingenModal }} />
      <ReisverhaalModalSectie {...{ ReisverhaalModal, brandstofPrijs, dagLijst, dagboek, effectiefVerbruik, handleExportGpx, handleRemoveDag, kaartRoute, navContext, navModalModus, navModalOpen, navStandaard, profiel, reisSleutel, reisverhaalStartIdx, setActiveDayIdx, setNavModalModus, setNavModalOpen, setShowVerhaalModal, showVerhaalModal, wijzigDagboekItem, wijzigNavStandaard }} />
      <BudgetSplitterModal {...{ kostBedrag, kostBetaaldDoor, kostCategorie, kostGedeeldMet, kostOmschrijving, nieuweDeelnemer, reisbudget, reisbudgetSamenvatting, setKostBedrag, setKostBetaaldDoor, setKostCategorie, setKostGedeeldMet, setKostOmschrijving, setNieuweDeelnemer, setShowBudgetSplitser, showBudgetSplitser, updateReisbudget, verwijderDeelnemer, verwijderKost, voegDeelnemerToe, voegKostToe }} />

    </div>
  );
}

