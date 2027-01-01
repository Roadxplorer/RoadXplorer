'use client';

import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  MapPin,
  Car,
  Tent,
  BedDouble,
  Compass,
  Check,
  Clock,
  Download as DownloadIcon,
  Database,
  ExternalLink,
  Footprints,
  Heart,
  PawPrint,
  Plus,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
  ChevronRight,
  ChevronDown,
  Camera,
  Layers,
  FileText,
  Sliders,
  AlertCircle,
  Info,
  Edit3,
  Bot,
  RefreshCw,
  RotateCcw,
  Search,
  Filter,
  ArrowRight,
  Navigation,
  Loader2,
  Route,
  Shuffle,
  Lightbulb,
  Shield,
  Minus,
  Fuel,
  BookOpen,
  WifiOff,
  TrendingUp,
  CalendarDays,
  KeyRound,
  Copy,
  Mail,
  Phone,
  Link2,
  CreditCard,
  Globe,
  Smartphone,
  Languages,
  Plug,
  Snowflake,
  Wallet,
  AlertTriangle
} from 'lucide-react';
import dynamic from 'next/dynamic';
import RexChat from './rexchat';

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
import {
  bewaarDagboekMetadata,
  laadDagboekLokaal,
  verwijderDagboekFoto,
  verwijderDagboekFotosVoorDag,
  voegDagboekFotosToe,
  wisExifGegevensVoorDag,
  type DagboekData,
  type DagboekFoto,
  type DagboekItem,
} from '../dagboek-opslag';
import { fetchDestinationImage, fetchPlaceImage, fetchHeroImage, fallbackImage, premiumUniekeReeks, kiesUniekePremiumFoto, IMAGE_MAP, getDestinationImage, normaliseerFotoUrl } from './destination-images';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import PremiumDashboardIcon from './premium-dashboard-icon';
import { getConcreteWandelingen } from '../wandelingen';
import { parseReisvoorzieningen, type Reisvoorziening } from '../reisvoorzieningen';

import { HIGHLIGHT_CATEGORIE_FILTERS, bepaalToegestaneHighlightCategorieen, normaliseerHighlightCategorie } from '../highlight-categorie';
import { filterHighlightsOpRoute } from '../highlight-ligging';
import { getCampingLinks } from '@/lib/campinglinks';
import { bepaalVerblijfType, isHotelVerblijf, verblijfTypeLabel } from '@/lib/verblijf';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { getLandTips, getHuisdierTips, type LandTipCategorie } from '@/lib/landtips';
import { verrijkOvernachtingenMetEchteData, vulOntbrekendeOvernachtingenAan } from '../lodging-client';
import {
  WORLD_DESTINATIONS,
  REISTEMPO_OPTIES,
  REISTEMPO_TOEPASSING_OPTIES,
  SFEER_OPTIES,
  INTERESSE_OPTIES,
  CAMPING_STRATEGIE_OPTIES,
  ANDERE_ACCOMMODATIE_OPTIES,
} from './chatwizard/constants';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import { kiesVoertuigFoto, VOERTUIG_FOTO_FALLBACK } from '@/lib/voertuig-fotos';
import NavigatieKeuzeModal, { useNavigatieVoorkeur, type NavigatieContext } from './navigatie-keuzemodal';
import { bouwNavigatieUrl, heeftVoertuigBeperkingen, voertuigAfmetingenSamenvatting, type NavigatieDoel, type NavigatiePunt } from '@/lib/navigatie-apps';
import {
  berekenReisbudget,
  normaliseerReisbudget,
  maakReisbudgetKosten,
  REISBUDGET_CATEGORIEEN,
  type ReisbudgetCategorie,
} from '@/lib/reisbudget';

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
  onDeleteTrip?: () => void;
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
  /** Reis is geopend uit de database; geen extra API-calls voor verrijking/route/weer. */
  isOpgeslagenReis?: boolean;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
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
  isOpgeslagenReis = false,
}: ReisDashboardProps) {
  const bestemming = displayBestemming || profiel?.bestemming || 'Nog te kiezen';
  const [kaartRoute, setKaartRoute] = useState<any>((profiel as any)?.kaartRoute || null);
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Nog te kiezen';
  const destinationImageQuery =
    (Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst[0]) ||
    bestemming.split(',')[0].trim();

  // Datumformattering (nl) — toont echte chatwizard-datums in "14 aug" / "5 sep 2026" stijl.
  const formatDatum = (iso?: string, metJaar = false): string => {
    if (!iso) return '';
    const maanden = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dag = d.getDate();
    const maand = maanden[d.getMonth()];
    return metJaar ? `${dag} ${maand} ${d.getFullYear()}` : `${dag} ${maand}`;
  };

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
  const afstandKmTussen = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const rad = (g: number) => (g * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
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
  const voegDagHighlightsSamen = (highlights: any[], dagen: any[]) => {
    const uit: any[] = [];
    const gezien = new Set<string>();
    const voegToe = (hl: any) => {
      if (!hl || typeof hl !== 'object') return;
      const key = String(hl.naam || hl.titel || '').trim().toLowerCase();
      if (!key || gezien.has(key)) return;
      gezien.add(key);
      uit.push(hl);
    };
    (Array.isArray(highlights) ? highlights : []).forEach(voegToe);
    (Array.isArray(dagen) ? dagen : []).forEach((dag: any) => {
      (Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : []).forEach(voegToe);
    });
    return uit;
  };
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
  const [reiscodeOwnerEmail, setReiscodeOwnerEmail] = useState('');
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
    if (!aan) {
      try { await wisExifGegevensVoorDag(reisSleutel, sleutel); } catch { /* lokale opschoning is best effort */ }
    }
  };
  const voegDagFotoToe = async (sleutel: string, files: FileList | null) => {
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
    if (!lokaleDashboardDataGeladen) return;
    try { localStorage.setItem(`roadxplorer_boekingen_${reisSleutel}`, JSON.stringify(boekingenStatus)); } catch {}
  }, [boekingenStatus, reisSleutel, lokaleDashboardDataGeladen]);

  useEffect(() => {
    if (!lokaleDashboardDataGeladen) return;
    bewaarDagboekMetadata(reisSleutel, dagboek);
  }, [dagboek, reisSleutel, lokaleDashboardDataGeladen]);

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
  const handleSaveTripDetails = () => {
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
    markeerRouteOnopgeslagen();
    setToast('Reisgegevens en reisritme bijgewerkt en bewaard ✓');
    // Bewust GEEN automatische hergeneratie: de opgeslagen planning en alle
    // handmatige aanpassingen blijven behouden. Opnieuw genereren kan de
    // reiziger zelf doen via de knop "Opnieuw genereren".
  };

  // Opslaan onder de 8-cijferige reiscode (geen account nodig) & LocalStorage
  const handleSaveRoute = async (): Promise<boolean> => {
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
        body: JSON.stringify({ token: reisCode, emails, ownerEmail: reiscodeOwnerEmail.trim() || undefined }),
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
              // Force hex colors in a global <style> block inside the cloned doc
              // (Tailwind v4 generates oklab() which html2canvas cannot parse)
              const styleEl = clonedDoc.createElement('style');
              styleEl.textContent = `
                :root {
                  --color-navy: #0B2735 !important;
                  --color-teal: #0B7A7B !important;
                  --color-gold: #D6A23A !important;
                  --color-sand: #F4F6F7 !important;
                }
                [class*="#0b2735"], .bg-navy, .text-navy, .border-navy {
                  color: #0B2735 !important;
                  background-color: #0B2735 !important;
                  border-color: #0B2735 !important;
                }
                [class*="#0b7a7b"], .bg-teal, .text-teal, .border-teal {
                  color: #0B7A7B !important;
                  background-color: #0B7A7B !important;
                  border-color: #0B7A7B !important;
                }
                [class*="#d6a23a"], .bg-gold, .text-gold, .border-gold {
                  color: #D6A23A !important;
                  background-color: #D6A23A !important;
                  border-color: #D6A23A !important;
                }
                [class*="#f4f6f7"], .bg-sand {
                  background-color: #F4F6F7 !important;
                }
              `;
              clonedDoc.head?.appendChild(styleEl);

              // Replace any remaining inline oklab() colors
              const walker = clonedDoc.createTreeWalker(clonedDoc.body, NodeFilter.SHOW_ELEMENT);
              let node: Node | null;
              while ((node = walker.nextNode())) {
                const el = node as HTMLElement;
                if (!el.style) continue;
                for (const prop of ['color', 'backgroundColor', 'borderColor', 'outlineColor'] as const) {
                  const val = el.style[prop];
                  if (val && val.includes('oklab(')) {
                    el.style.setProperty(prop, '#0B2735', 'important');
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

  const downloadBlob = (bestandsnaam: string, inhoud: string, mime: string) => {
    const blob = new Blob([inhoud], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = bestandsnaam;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const coordsVan = (obj: any): { lat: number; lng: number } | null => {
    if (!obj) return null;
    const lat = Number(obj.lat ?? obj.latitude ?? (Array.isArray(obj.coords) ? obj.coords[1] : NaN));
    const lng = Number(obj.lng ?? obj.lon ?? obj.longitude ?? (Array.isArray(obj.coords) ? obj.coords[0] : NaN));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat, lng };
  };
  const xmlEscape = (v: any) => String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

      {/* POPUP: ReX niet beschikbaar bij voorbeeldreizen */}
      {rexPopup && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm print:hidden" role="dialog" aria-modal="true" aria-labelledby="rex-popup-titel">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#D6A23A]/35 bg-gradient-to-br from-white via-white to-[#FFF8E6] shadow-2xl">
            <div className="flex items-start gap-3 p-5 pb-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#0A7A7B]">ReX AI</p>
                <h3 id="rex-popup-titel" className="text-base font-black text-[#0B2735]">ReX is niet beschikbaar bij voorbeeldreizen</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                  Deze reis is een voorbeeld om inspiratie op te doen. <strong className="font-extrabold text-[#0B2735]">{rexPopup.titel}</strong> kan met een eigen reis wél:
                </p>
              </div>
            </div>
            <div className="mx-5 space-y-1.5 rounded-2xl border border-[#D6A23A]/25 bg-white/80 p-3 text-[11px] font-semibold text-[#0B2735]">
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Routes en etappes optimaliseren op jullie wensen</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Campings, highlights en overnachtingen toevoegen</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Een dag rustiger maken of een camping zoeken</p>
              <p className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#0B7A7B]" /> Persoonlijke tips en een dagplanning op maat</p>
            </div>
            <div className="flex flex-col gap-2 p-5 pt-4 sm:flex-row">
              <a
                href="/reisplanner?start=1"
                className="flex-1 rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] px-4 py-3 text-center text-xs font-black text-[#0B2735] ring-1 ring-[#B8862B]/30 shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95)] transition hover:brightness-105"
              >
                Start mijn eigen reis met ReX →
              </a>
              <button
                type="button"
                onClick={() => setRexPopup(null)}
                className="rounded-2xl border border-[#0B2735]/15 bg-white px-4 py-3 text-xs font-extrabold text-[#0B2735] transition hover:bg-[#F8FAFB] cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {showUnsavedModal && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-[#04151E]/60 px-4 backdrop-blur-sm" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="rx-unsaved-titel" className="w-full max-w-md rounded-3xl border border-[#D6A63A]/30 bg-gradient-to-br from-white via-white to-[#FFF8E6] p-5 shadow-[0_28px_70px_-24px_rgba(4,21,30,0.65)]">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 id="rx-unsaved-titel" className="text-sm font-extrabold text-[#0B2735]">Je reis is nog niet opgeslagen</h3>
                <p className="mt-1 text-[11px] font-medium leading-relaxed text-gray-600">
                  Er zijn wijzigingen die nog niet onder je reiscode zijn opgeslagen. Wil je eerst opslaan voordat je de pagina verlaat?
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => { setShowUnsavedModal(false); pendingHrefRef.current = null; }}
                className="w-full rounded-2xl border border-[#0B2735]/15 bg-white px-3 py-3 text-[11px] font-extrabold text-[#0B2735] hover:bg-[#F8FAFB] cursor-pointer"
              >
                Blijf hier
              </button>
              <button
                type="button"
                onClick={() => { void (async () => { const ok = await handleSaveRoute(); if (ok) { const href = pendingHrefRef.current; pendingHrefRef.current = null; setShowUnsavedModal(false); if (href) { allowLeaveRef.current = true; window.location.href = href; } } })(); }}
                disabled={savingRoute}
                className="w-full rounded-2xl bg-[#0B7A7B] hover:bg-teal-700 px-3 py-3 text-[11px] font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                Opslaan
              </button>
              <button
                type="button"
                onClick={bevestigVerlaten}
                className="w-full rounded-2xl border border-amber-200 bg-[#FFF8E6] px-3 py-3 text-[11px] font-extrabold text-[#7A5514] hover:bg-[#FFF1CC] cursor-pointer"
              >
                Toch verlaten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST MELDING */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0E2931] text-white font-bold px-4 py-2.5 rounded-2xl shadow-2xl text-xs flex items-center gap-2 border border-teal-500/30 animate-bounce">
          <PremiumDashboardIcon icon={Check} tone="emerald" size="xs" /> {toast}
        </div>
      )}

      {/* NOTIFICATIEBALK WANNEER ER RECENT BEZIENSWAARDIGHEDEN ZIJN TOEGEVOEGD */}
      {recenteToegevoegdeHighlights.length > 0 && (
        <div className="bg-gradient-to-r from-teal-900 via-[#0B7A7B] to-emerald-800 text-white p-3.5 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-3 border border-teal-400/30 animate-fadeIn">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <PremiumDashboardIcon icon={Sparkles} tone="glass" size="xs" />
            </span>
            <div>
              <p className="font-extrabold text-sm leading-tight">
                {recenteToegevoegdeHighlights.length === 1
                  ? `Nieuwe bezienswaardigheid "${recenteToegevoegdeHighlights[0].naam}" toegevoegd!`
                  : `${recenteToegevoegdeHighlights.length} nieuwe bezienswaardigheden toegevoegd!`}
              </p>
              <p className="text-[11px] text-teal-100">
                Wil je dat ReX de camperroute, reistijden en etappes direct logisch herstructureert?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleHerberekenRouteAI}
              disabled={aiRecalculatingRoute}
              className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {aiRecalculatingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PremiumDashboardIcon icon={RefreshCw} tone="ink" size="xs" />}
              <span>{aiRecalculatingRoute ? 'ReX optimaliseert...' : 'Herbereken route'}</span>
            </button>
            <button
              type="button"
              onClick={vraagPlanningGeneratie}
              disabled={aiLoadingHighlights || aiRecalculatingRoute || generationInfo?.status === 'generating' || shareRole === 'view'}
              className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PremiumDashboardIcon icon={Compass} tone="glass" size="xs" />
              <span>{generationInfo?.status === 'generating' && generationInfo.claimedBy ? `${generationInfo.claimedBy} genereert…` : 'Volledige planning herberekenen'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRouteModal(true)}
              className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs px-3 py-2 rounded-xl border border-white/20 transition cursor-pointer"
            >
              Handmatig bewerken
            </button>
            <button
              type="button"
              onClick={() => setRecenteToegevoegdeHighlights([])}
              className="text-white/60 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Reisbrief — 5 kaarten + reiscode in één premium container */}
      <div className="relative z-10 bg-gradient-to-br from-[#092B38] via-[#0B3345] to-[#092B38] rounded-none border-x-0 border-t-0 border-b border-white/10 shadow-sm p-1 text-white">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-1 sm:grid sm:grid-cols-2 md:grid-cols-4 sm:overflow-visible [&>*]:min-w-[250px] [&>*]:snap-start sm:[&>*]:min-w-0 sm:max-w-[1120px] sm:flex-1">
        <button
          type="button"
          onClick={openTripEditModal}
          aria-label="Reisperiode aanpassen"
          title="Reisperiode aanpassen"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12] min-h-[38px] cursor-pointer"
        >
          <span className="relative ml-1.5 sm:ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B7A7B] to-[#0B2735] shadow-sm ring-1 ring-white/15">
            <MapPin className="h-4 w-4 text-[#F3D58A]" />
            {bestemmingsSymbolen.length > 1 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D6A23A] px-1 text-[8px] font-black text-[#0B2735] ring-2 ring-[#0B3345]">
                {bestemmingsSymbolen.length}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1 px-2 py-1.5">
            <div className="flex items-center gap-1.5 text-white/70">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Reis naar</span>
            </div>
            <span className="mt-0.5 block truncate text-xs font-black leading-tight text-white sm:text-sm">{bestemming}</span>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-white/55">
              {startDatum} – {eindDatum}{totaalDagen ? ` · ${totaalDagen} dagen` : ''}
            </p>
          </div>
        </button>

        <div
          role="button"
          tabIndex={0}
          onClick={openVoertuigNaamModal}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVoertuigNaamModal(); } }}
          aria-label="Voertuig een naam geven"
          title="Voertuig een naam geven"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-white min-h-[38px] cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <img
            src={proxyBeeldUrl(voertuigFoto) || '/logo.png'}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg object-cover shadow-sm ring-1 ring-black/5 ml-1.5 sm:ml-2"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
          />
          <div className="min-w-0 flex-1 px-2.5 py-2">
            <div className="flex items-center gap-1.5 text-white/70">
              <Car className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Voertuig</span>
            </div>
            <span className="mt-1 block truncate text-sm font-black leading-tight sm:text-base">{voertuigNaam}</span>
            
          </div>
          {heeftOudHuurVoertuig && (
            <div className="flex flex-col items-center gap-1 py-2 pr-2">
              <div className="relative group/btn">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); verwijderVoertuigUitReis(); }}
                  title="Voertuig uit de reis halen"
                  aria-label="Voertuig uit de reis halen"
                  className="h-7 w-7 shrink-0 rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] hover:from-[#123f4f] hover:to-[#0B5566] text-[#E9C16F] border border-white/10 shadow-md shadow-[#0B2735]/25 flex items-center justify-center transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <span className="pointer-events-none absolute right-full top-1/2 z-20 mr-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#0B2735] px-2 py-1 text-[10px] font-bold text-white opacity-0 shadow-lg transition group-hover/btn:opacity-100">
                  Voertuig uit de reis halen
                </span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCampingsModal(true)}
          aria-label="Campings bekijken"
          title="Campings bekijken"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left text-white min-h-[38px] cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <img
            src={proxyBeeldUrl('https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=200&q=80')}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg object-cover shadow-sm ring-1 ring-black/5 ml-1.5 sm:ml-2"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
          />
          <div className="min-w-0 flex-1 px-2.5 py-2">
            <div className="flex items-center gap-1.5 text-white/70">
              <Tent className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Campings &amp; accommodaties</span>
            </div>
            <span className="mt-0.5 block truncate text-xs font-black leading-tight sm:text-sm">
              {campingsCount} campings{hotelsCount > 0 ? ` · ${hotelsCount} hotels` : ''}
            </span>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-white/55">Geselecteerd</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowChecklistModal(true)}
          aria-label="Checklist bekijken"
          title="Checklist bekijken"
          className="group min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left text-white min-h-[38px] px-2.5 py-1.5 cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <div className="flex items-center gap-1.5 text-white/70">
            <Check className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
            <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Reis gereed</span>
          </div>
          <ul className="mt-1 space-y-0.5 text-[10px] font-semibold leading-tight">
            <li className="flex items-center gap-1 min-w-0">
              {voertuigGeregeldCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Voertuig geregeld</span>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {routeGeplandCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Route gepland</span>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {campingsGeselecteerdCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Campings geselecteerd</span>
            </li>
          </ul>
        </button>

        </div>

        {/* Reisacties + voortgang naast de kaart Reis gereed, rechts uitgelijnd */}
        <div className="reis-acties flex flex-col items-end justify-center gap-1.5 self-center shrink-0 md:ml-auto" style={{ minWidth: 0 }}>
          {dagenTotVertrek !== null && dagenTotVertrek >= 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E9C16F] to-[#D6A637] px-2.5 py-0.5 text-[10px] font-black text-[#0B2735] shadow-sm">
              <Clock className="h-3 w-3" />
              {dagenTotVertrek === 0 ? 'Vertrek vandaag!' : `Nog ${dagenTotVertrek} ${dagenTotVertrek === 1 ? 'dag' : 'dagen'} tot vertrek`}
            </span>
          )}
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Reis delen"
              title="Reis delen"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.14] text-white font-bold text-[10px] px-2.5 transition cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="inline">Delen</span>
            </button>
            <button
              type="button"
              onClick={handleSaveRoute}
              disabled={savingRoute}
              aria-label="Reis opslaan"
              title="Reis opslaan"
              className={"inline-flex h-8 items-center gap-1.5 rounded-xl border text-[10px] font-bold px-2.5 transition cursor-pointer disabled:opacity-50 " + (routeSaved ? "bg-emerald-500 border-emerald-400 text-white" : "bg-white/[0.07] border-white/15 text-white hover:bg-white/[0.14]")}
            >
              {savingRoute ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.0 w-3.5" />}
              <span className="inline">{routeSaved ? 'Opgeslagen' : 'Opslaan'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              aria-label="Exporteer PDF"
              title="Exporteer PDF"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#D6A23A] hover:bg-[#e0ad45] text-[#0B2735] font-black text-[10px] px-2.5 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DownloadIcon className="h-3.5 w-3.5" />}
              <span className="inline">PDF</span>
            </button>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1">
            {onBackToDossier && (
              <button
                type="button"
                onClick={onBackToDossier}
                aria-label="Terug naar Mijn reis"
                title="Terug naar Mijn reis"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 transition cursor-pointer"
              >
                <span aria-hidden="true" className="text-[10px]">←</span>
              </button>
            )}
            {geschiedenis.length > 0 && (
              <button
                type="button"
                onClick={ongedaanMaken}
                aria-label="Laatste ReX-wijziging ongedaan maken"
                title={"Ongedaan maken — laatste: " + (geschiedenis[geschiedenis.length - 1]?.label || "")}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
            )}
            {onDeleteTrip && (
              <button
                type="button"
                onClick={onDeleteTrip}
                aria-label="Reis verwijderen"
                title="Deze reis verwijderen"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-rose-300/20 bg-white/[0.05] text-rose-200 hover:bg-rose-500/15 transition cursor-pointer"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>
        </div>

        {/* Jullie reiscode — geïntegreerd in dezelfde container als de 5 kaarten */}
        {reisCode && (
          <div className="mt-0.5 flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 md:flex-row md:items-center md:justify-between print:hidden">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D6A23A]/15 border border-[#D6A23A]/35 text-[#E9C16F]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Jullie reiscode</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-base font-black tracking-[0.18em] text-white sm:text-lg">{reiscodeGroep}</span>
                  <span className="text-[10px] font-semibold text-teal-100/70">Bewaar deze code — hiermee open je de reis op elk apparaat.</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void kopieerReiscode('code')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-[11px] font-bold cursor-pointer min-h-9"
              >
                {reiscodeGekopieerd === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {reiscodeGekopieerd === 'code' ? 'Gekopieerd' : 'Kopieer code'}
              </button>
              <button
                type="button"
                onClick={() => { setReiscodeMelding(null); setReiscodeResultaten([]); setShowReiscodeModal(true); }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D6A23A] hover:bg-[#e0ad45] text-[#0B2735] px-3 py-2 text-[11px] font-black cursor-pointer min-h-9"
              >
                <Mail className="w-3.5 h-3.5" /> Bevestigingen naar reizigers
              </button>
            </div>
          </div>
        )}

        {samenBanner && (
          <div className="mt-1.5 print:hidden">{samenBanner}</div>
        )}

        </div>

      {/* Slimme aandachtspunten */}
      {aandachtspunten.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 print:hidden">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1">
            <Lightbulb className="w-3.5 h-3.5" /> Aandacht
          </span>
          {aandachtspunten.map((a, i) => (
            <button
              key={i}
              type="button"
              onClick={a.run}
              className="text-[11px] font-bold text-amber-900 bg-white border border-amber-200 rounded-full px-2.5 py-1 hover:border-amber-400 transition cursor-pointer"
            >
              {a.tekst} <span className="text-[#0B7A7B]">· {a.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* 3. MAIN CONTENT: ITINERARY, MAP AND TRIP ASSISTANT */}
      <div className={kaartTegenRanden
        ? 'grid grid-cols-1 xl:grid-cols-[minmax(340px,1fr)_minmax(0,2.5fr)_minmax(0,1fr)] gap-y-4 xl:gap-x-0 items-start'
        : 'grid grid-cols-1 xl:grid-cols-[minmax(340px,1.3fr)_minmax(0,2.3fr)_minmax(300px,1fr)] gap-4 items-start'}>
        {/* LINKER KOLOM: DAGPLANNING TIMELINE - VERGROOT EN PROMINENTER */}
        <div className="min-w-0 space-y-4 order-1 xl:order-1">
           <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
             <div className="flex flex-col gap-3 mb-4 pb-3 border-b border-gray-200 xl:flex-row xl:items-center xl:justify-between">
               <div>
                 <h3 className="font-extrabold text-xs text-[#0B2735]">Dagplanning</h3>
                 <p className="text-[9px] text-gray-500">{dagLijst.length} etappes</p>
               </div>
              <button
                type="button"
                onClick={handleAddDag}
                 className="text-[11px] font-bold text-white bg-[#0B7A7B] hover:bg-teal-700 border border-[#0B7A7B] rounded-lg px-3 py-1.5 flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
              >
                <PremiumDashboardIcon icon={Plus} tone="teal" size="xs" />
                <span>Dag toevoegen</span>
              </button>
            </div>
            {/* Timeline lijst - VERGROOT */}
            <div
              className="relative pl-8 space-y-3 pb-3 pr-1 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-[3px] before:bg-white/15"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {zichtbareDagen.map((dag, idx) => {
                const isSelected = activeDayIdx === idx;
                const isHuidigeDag = huidigeReisdagIdx === idx;
                const extraCount = Array.isArray(dag.extraHighlights) ? dag.extraHighlights.length : 0;
                const eersteWandeling = getConcreteWandelingen(dag.wandeling)[0];
                return (
                  <div key={idx} className="relative group">
                    <button
                      type="button"
                      aria-label={`Selecteer ${dag.dagNr || `Dag ${idx + 1}`}`}
                      title={`Selecteer ${dag.dagNr || `Dag ${idx + 1}`}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDayIdx(idx);
                      }}
                      className={`absolute -left-8 top-4 z-10 w-5 h-5 rounded-full border-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0B7A7B] border-white ring-3 ring-[#0B7A7B]'
                          : isHuidigeDag
                            ? 'bg-[#D6A23A] border-white ring-2 ring-[#D6A23A]/50 group-hover:border-white'
                            : 'bg-[#0B4455] border-white/40 group-hover:border-white/70'
                      }`}
                    />
  
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${dag.dagNr || `Dag ${idx + 1}`}: ${dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}`}
                      onClick={() => {
                        setActiveDayIdx(idx);
                        setActieveDagDetail?.({ ...dag, dagIndex: idx, foto: fotoOverrides[`dag-${idx}`] || dagHighlightAssignatie[idx] || dagHighlightFoto(dag) || dagHighlightFotos[idx] || dag.foto });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveDayIdx(idx);
                          setActieveDagDetail?.({ ...dag, dagIndex: idx, foto: fotoOverrides[`dag-${idx}`] || dagHighlightAssignatie[idx] || dagHighlightFoto(dag) || dagHighlightFotos[idx] || dag.foto });
                        }
                      }}
                      className={`card-premium p-3 sm:p-4 rounded-xl border cursor-pointer flex items-center gap-3 sm:gap-4 touch-target focus-visible:ring-2 focus-visible:ring-[#0B7A7B] focus-visible:ring-offset-1 bg-white shadow-sm transition ${
                        isHuidigeDag ? 'reisdag-huidig ' : ''
                      }${
                        isSelected
                          ? 'border-white shadow-sm'
                          : 'border-gray-200 hover:border-[#0B7A7B]/40'
                      }`}
                    >
                      <img
                        src={proxyBeeldUrl(dagHighlightAssignatie[idx] || fotoOverrides[`dag-${idx}`] || dagHighlightFotos[idx] || dagHighlightFoto(dag) || dagPremiumReeks[idx] || fallbackImage(dag.titel || dag.eindpunt || `dag-${idx + 1}`, 400, 400))}
                        alt={dag.titel || `Dag ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-11 h-11 sm:w-14 sm:h-14 rounded-lg object-cover shrink-0 border border-black/5 shadow-sm bg-gray-100"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallback) return;
                          img.dataset.fallback = '1';
                          img.src = dagHighlightAssignatie[idx] || fotoOverrides[`dag-${idx}`] || dagPremiumReeks[idx] || fallbackImage(dag.titel || dag.eindpunt || `dag-${idx + 1}`, 400, 400);
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0 text-[11px] leading-tight">
                          <p className="font-extrabold text-[#0B2735] whitespace-nowrap">
                            {dag.dagNr || `Dag ${idx + 1}`}
                          </p>
                          {dag.datum && (
                            <>
                              <span className="text-[#0B2735]/40">•</span>
                              <span className="text-[#0B2735]/60 font-medium truncate">{dag.datum}</span>
                            </>
                          )}
                          {isHuidigeDag && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#D6A23A] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#0B2735]">
                              Vandaag
                            </span>
                          )}
                        </div>
                        <p className="font-extrabold text-[12px] sm:text-[12px] text-[#0B2735] line-clamp-2 leading-snug break-words">
                          {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] sm:text-[12px] text-[#0B2735]/60 font-medium mt-1.5 flex-wrap">
                          <span className="whitespace-nowrap">{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0}u</span>
                          {extraCount > 0 && (
                            <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full text-[11px]">
                              <Star className="w-3.5 h-3.5 fill-current" /> {extraCount}
                            </span>
                          )}
                        </div>
                        {eersteWandeling && (
                          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[#0B2735]">
                            <Footprints className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{eersteWandeling.naam}</span>
                          </p>
                        )}
                      </div>
                      
                      <div className="flex flex-col items-center gap-1 shrink-0" data-html2canvas-ignore="true">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDayEditModal(idx);
                          }}
                          aria-label={`Bewerk ${dag.dagNr || `Dag ${idx + 1}`}`}
                          className="p-2 text-white/60 hover:text-[#55D8CE] rounded-lg transition cursor-pointer print:hidden touch-target focus-visible:ring-2 focus-visible:ring-[#0B7A7B]"
                          title="Bewerk dag"
                        >
                          <PremiumDashboardIcon icon={Edit3} tone="teal" size="xs" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveDag(idx);
                          }}
                          aria-label={`Verwijder ${dag.dagNr || `Dag ${idx + 1}`}`}
                          className="p-2 text-white/60 hover:text-rose-400 rounded-lg transition cursor-pointer print:hidden touch-target focus-visible:ring-2 focus-visible:ring-rose-500"
                          title="Dag verwijderen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Laad-/lege staat tijdens genereren */}
              {dagLijst.length === 0 && (
                <div className="space-y-3" aria-busy="true" aria-live="polite">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-3 sm:p-4 rounded-2xl border border-gray-200 bg-white">
                      <div className="skeleton w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3 w-24 rounded-full" />
                        <div className="skeleton h-3 w-3/4 rounded-full" />
                      </div>
                    </div>
                  ))}
                  <p className="text-center text-[11px] text-gray-500 pt-1">ReX stelt je dagplanning samen…</p>
                </div>
              )}

              {dagLijst.length > 7 && (
                <div className="pt-1 print:hidden" data-html2canvas-ignore="true">
                  <button
                    type="button"
                    onClick={() => setToonAlleDagen((v) => !v)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#0B7A7B]/25 bg-white/90 px-3 py-2 text-[11px] font-extrabold text-[#0B4455] hover:border-[#0B7A7B] hover:bg-[#F0F9F9] transition cursor-pointer"
                  >
                    <span>
                      {toonAlleDagen ? 'Minder dagen tonen' : `Toon alle ${dagLijst.length} dagen (${dagLijst.length - 7} meer)`}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${toonAlleDagen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-gray-150 mt-5 space-y-3 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowRouteModal(true)}
                className="w-full bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs py-3 px-4 rounded-2xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PremiumDashboardIcon icon={RefreshCw} tone="glass" size="xs" />
                <span>Route bewerken</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(true)}
                className="w-full bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold text-xs py-3 px-4 rounded-2xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Volledige dagplanning</span>
                <PremiumDashboardIcon icon={ChevronRight} tone="glass" size="xs" />
              </button>
            </div>
          </div>
        </div>

        {/* MIDDELSTE KOLOM: INTERACTIEVE KAART */}
        <div className="min-w-0 space-y-3 order-2 xl:order-2">
          <InteractieveKaart
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijstVoorKaart}
            bezienswaardigheden={highlightsVoorKaart}
            reisvoorzieningen={profiel?.reisvoorzieningen || []}
            onReisvoorzieningenChange={async (reisvoorzieningen) => {
              if (onUpdateReisvoorzieningen) await onUpdateReisvoorzieningen(reisvoorzieningen);
              const updated_at = new Date().toISOString();
              setProfiel?.((prev: any) => ({ ...prev, reisvoorzieningen, updated_at }));
              if (onSaveReiscode && !isSharedMode && reisCode) {
                try {
                  // Alleen voorzieningen bijwerken; de server merget dit in de
                  // bestaande reis zodat dagplanning/wijzigingen niet worden
                  // overschreven door een mogelijk verouderde profielsnapshot.
                  await onSaveReiscode({
                    reisvoorzieningen,
                    bestemming: profiel?.bestemming || bestemming,
                    updated_at,
                  });
                } catch {
                  /* de kaart blijft de geladen voorzieningen tonen */
                }
              }
            }}
            onAddHighlight={addHighlightToDag}
            onExportGpx={handleExportGpx}
            variant="dashboard"
            landen={profiel?.multiCountryLijst || []}
            voertuig={maakRouteVoertuigContext(profiel || {})}
            rexUitgeschakeld={Boolean(rexUitgeschakeld)}
            isOpgeslagenReis={Boolean(isOpgeslagenReis)}
            reisProfiel={{
              voertuigType: profiel?.voertuigType,
              reisStijl: profiel?.reisStijl,
              gekozenHuurVoertuig: profiel?.gekozenHuurVoertuig,
              campingStrategie: profiel?.campingStrategie,
              campingOvernachtingen: profiel?.campingOvernachtingen,
              multiCountryLijst: profiel?.multiCountryLijst,
              bestemming: profiel?.bestemming || bestemming,
              vertrekLat: profiel?.vertrekLat,
              vertrekLng: profiel?.vertrekLng,
            }}
            opgeslagenRoute={kaartRoute || (profiel as any)?.kaartRoute || null}
            onRouteCalculated={(route) => {
              setKaartRoute(route);
              setProfiel?.((prev: any) => ({ ...prev, kaartRoute: route }));
              if (isOpgeslagenReis && onSaveReiscode && !isSharedMode && reisCode) {
                void onSaveReiscode({
                  kaartRoute: route,
                  bestemming: profiel?.bestemming || bestemming,
                  updated_at: new Date().toISOString(),
                }).catch(() => {});
              }
            }}
          />

          {/* Verwachte route onder de kaart: totaal kilometers en rijtijd */}
          <div className={`rounded-xl border ${donkereKaarten ? 'border-white/10 bg-white/[0.06]' : 'border-[#0B2735]/10 bg-gradient-to-r from-[#F4FAF9] via-white to-[#FBF7EE]'} px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 shadow-xs`}>
            <span className={`flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.14em] ${donkereKaarten ? 'text-[#E9C16F]' : 'text-[#0B7A7B]'}`}>
              <Route className="h-3.5 w-3.5" /> Verwachte route
            </span>
            <span className={`flex items-baseline gap-1 text-xs font-black sm:text-sm ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
              {Math.round(kilometers)} <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/60' : 'text-gray-500'}`}>km</span>
            </span>
            <span className={`h-3 w-px ${donkereKaarten ? 'bg-white/15' : 'bg-[#0B2735]/10'}`} aria-hidden="true" />
            <span className={`flex items-baseline gap-1 text-xs font-black sm:text-sm ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
              {totaalRijUrenLabel} <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/60' : 'text-gray-500'}`}>rijden</span>
            </span>
            {totaalDagen ? (
              <>
                <span className={`h-3 w-px hidden sm:block ${donkereKaarten ? 'bg-white/15' : 'bg-[#0B2735]/10'}`} aria-hidden="true" />
                <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>
                  {totaalDagen} dagen · gem. {totaalDagen > 0 ? Math.round(kilometers / totaalDagen) : 0} km/dag
                </span>
              </>
            ) : null}
          </div>

          {/* ONDER DE KAART: SNELLE BALK VOOR BEZIENSWAARDIGHEDEN OP BESTEMMING */}
          <div className={`rounded-xl border ${donkereKaarten ? 'bg-[#092B38] border-white/10' : kKaart} shadow-xs p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`}>
            <div className="flex items-center gap-2.5">
              <PremiumDashboardIcon icon={Star} tone="gold" size="sm" />
              <div>
                <p className={`text-xs font-extrabold ${kTitel}`}>
                  {highlightsLijst.length} bezienswaardigheden in {bestemming}
                </p>
                <p className={`text-[11px] ${kSub}`}>
                  Bekijk ook niet-geplande highlights en voeg ze toe met één klik.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={fetchAIHighlights}
                disabled={aiLoadingHighlights}
                className="bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] font-extrabold text-xs px-3 py-1.5 rounded-xl border border-teal-200 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PremiumDashboardIcon icon={Bot} tone="teal" size="xs" />}
                <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag AI meer'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(true)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              >
                <span>Bekijk alle ({highlightsLijst.length})</span>
                <PremiumDashboardIcon icon={ChevronRight} tone="glass" size="xs" />
              </button>
            </div>
          </div>
{/* SEIZOENSWAARSCHUWING BIJ GEKOZEN DATUMS */}
          {seizoenWaarschuwingen.length > 0 && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm print:hidden ${donkereKaarten ? 'bg-[#092B38] border-[#D6A23A]/35 text-white' : 'bg-[#FFF9EC] border-[#D6A23A]/40'}`}>
              <div className={`flex items-center gap-2.5 border-b px-3.5 py-3 ${donkereKaarten ? 'border-white/10' : 'border-[#D6A23A]/25'}`}>
                <PremiumDashboardIcon icon={AlertCircle} tone="gold" size="sm" />
                <div>
                  <p className={`text-xs font-black ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>Seizoenswaarschuwing</p>
                  <p className={`text-[10px] font-semibold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>Geldt voor jullie gekozen reisdata</p>
                </div>
              </div>
              <div className="space-y-2 p-3.5">
                {seizoenWaarschuwingen.map((land) => land.blokken.map((blok, index) => (
                  <div
                    key={`${land.landCode}-${index}`}
                    className={`rounded-xl border px-3 py-2 ${donkereKaarten ? 'border-white/10 bg-white/[0.04]' : 'border-[#D6A23A]/25 bg-white/70'}`}
                  >
                    <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-[#F6D58B]' : 'text-[#7A5514]'}`}>
                      {land.landNaam}{blok.label ? ` · ${blok.label}` : ''}
                    </p>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${donkereKaarten ? 'text-white/75' : 'text-[#5E4A22]'}`}>
                      {blok.waarschuwing}
                    </p>
                  </div>
                )))}
              </div>
            </div>
          )}
{/* PRAKTISCHE TIPS PER GESELECTEERD LAND */}
          {(heeftPraktischeTips || heeftHuisdierenTips) && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm print:hidden ${donkereKaarten ? 'bg-[#092B38] border-white/10 text-white' : 'bg-white border-[#0B7A7B]/15'}`}>
              <div className={`border-b px-3.5 py-3 ${donkereKaarten ? 'border-white/10' : 'border-gray-100'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <PremiumDashboardIcon icon={actieveTipsWeergave === 'huisdieren' ? PawPrint : Info} tone="gold" size="sm" />
                    <div>
                      <p className={`text-xs font-black ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
                        {actieveTipsWeergave === 'huisdieren' ? 'Huisdieren op reis' : 'Praktische tips'}
                      </p>
                      <p className={`text-[10px] font-semibold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>
                        {actieveTipsWeergave === 'huisdieren'
                          ? `Inentingen, paspoort en regels voor jullie huisdier(en) in ${actieveTipLandNaam || bestemming || 'de bestemming'}`
                          : 'Per geselecteerd land · concrete reisinformatie'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {heeftPraktischeTips && heeftHuisdierenTips && (
                      <div className={`inline-flex rounded-full border p-0.5 ${donkereKaarten ? 'border-white/15 bg-white/[0.06]' : 'border-gray-200 bg-[#F4F6F7]'}`}>
                        <button
                          type="button"
                          onClick={() => setActieveTipsTab('praktisch')}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                            actieveTipsWeergave === 'praktisch'
                              ? 'bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                              : donkereKaarten
                                ? 'text-white/70 hover:text-white'
                                : 'text-gray-500 hover:text-[#0B2735]'
                          }`}
                        >
                          Praktische tips
                        </button>
                        <button
                          type="button"
                          onClick={() => setActieveTipsTab('huisdieren')}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                            actieveTipsWeergave === 'huisdieren'
                              ? 'bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                              : donkereKaarten
                                ? 'text-white/70 hover:text-white'
                                : 'text-gray-500 hover:text-[#0B2735]'
                          }`}
                        >
                          Huisdieren op reis
                        </button>
                      </div>
                    )}
                    {tipLanden.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tipLanden.map((land) => {
                          const actief = land === actieveTipLandNaam;
                          return (
                            <button
                              key={land}
                              type="button"
                              onClick={() => { setActieveTipLand(land); setToonAlleTips(false); }}
                              className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                                actief
                                  ? 'border-transparent bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                                  : donkereKaarten
                                    ? 'border-white/15 bg-white/[0.06] text-white/75 hover:bg-white/[0.12]'
                                    : 'border-gray-200 bg-white text-gray-600 hover:border-[#0B7A7B] hover:text-[#0B2735]'
                              }`}
                            >
                              {land}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {actieveTipsWeergave === 'huisdieren' ? (
                <>
                  <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                    {actieveHuisdierTips.tips.map((tip) => (
                      <div
                        key={tip.titel}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${donkereKaarten ? 'bg-white/[0.05] border-white/10' : 'bg-[#F8FAFB] border-gray-200/70'}`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] ring-1 ring-white/10 shadow-sm">
                          <PawPrint className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>{tip.titel}</p>
                          <p className={`mt-0.5 text-[10px] leading-relaxed ${donkereKaarten ? 'text-white/65' : 'text-gray-600'}`}>{tip.tekst}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={`px-3.5 pb-2.5 text-[9px] font-semibold ${donkereKaarten ? 'text-white/40' : 'text-gray-400'}`}>
                    Bijgewerkt: {actieveHuisdierTips.bijgewerkt} · Controleer voor vertrek altijd de actuele eisen van je bestemming en vervoerder
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                    {actieveLandTips.tips.slice(0, toonAlleTips ? 99 : 4).map((tip) => {
                      const Icoon = tip.categorie === 'tol' ? Route
                        : tip.categorie === 'milieu' ? Shield
                          : tip.categorie === 'overnachten' ? Tent
                            : tip.categorie === 'brandstof' ? Fuel
                              : tip.categorie === 'seizoen' ? CalendarDays
                                : tip.categorie === 'huisdier' ? Heart
                                  : tip.categorie === 'uitrusting' ? Car
                                    : tip.categorie === 'winteruitrusting' ? Snowflake
                                      : tip.categorie === 'rijbewijs' ? Car
                                        : tip.categorie === 'geld' ? CreditCard
                                          : tip.categorie === 'verkeersregels' ? Shield
                                            : tip.categorie === 'documenten' ? FileText
                                              : tip.categorie === 'gezondheid' ? Heart
                                                : tip.categorie === 'stroom' ? Plug
                                                  : tip.categorie === 'internet' ? Smartphone
                                                    : tip.categorie === 'taal' ? Languages
                                                      : AlertCircle;
                      return (
                        <div
                          key={tip.titel}
                          className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${donkereKaarten ? 'bg-white/[0.05] border-white/10' : 'bg-[#F8FAFB] border-gray-200/70'}`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] ring-1 ring-white/10 shadow-sm">
                            <Icoon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>{tip.titel}</p>
                            <p className={`mt-0.5 text-[10px] leading-relaxed ${donkereKaarten ? 'text-white/65' : 'text-gray-600'}`}>{tip.tekst}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {actieveLandTips.tips.length > 4 && (
                    <div className="px-3 pb-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => setToonAlleTips((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-extrabold transition cursor-pointer ${donkereKaarten ? 'border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/[0.12]' : 'border-[#0B7A7B]/20 bg-white text-[#0B4455] hover:bg-[#EEF9F9]'}`}
                      >
                        {toonAlleTips ? 'Minder tips tonen' : `Toon alle tips (${actieveLandTips.tips.length})`}
                      </button>
                    </div>
                  )}
                  <div className={`px-3.5 pb-2.5 text-[9px] font-semibold ${donkereKaarten ? 'text-white/40' : 'text-gray-400'}`}>
                    Bijgewerkt: {actieveLandTips.bijgewerkt} · Bronnen: Rijksoverheid, ANWB, GGD-reisadvies en lokale overheden
                  </div>
                </>
              )}
            </div>
          )}

                  </div>

        {/* RECHTER KOLOM: REX + WEER + NOTITIES */}
        <div className="min-w-0 space-y-3 order-3 xl:order-3">
          
          {/* Card 1: ReX (AI Travel Assistant) */}
          <div className={`rounded-xl border ${kKaart} shadow-xs p-4 space-y-3`}>
            <div className="flex items-center gap-3">
              <img src="/chat-avatar.jpg" alt="ReX" className="w-10 h-10 rounded-2xl object-cover border border-[#0B7A7B]/30 shadow-sm" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-[#0B2735]">ReX</h4>
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
                  </span>
                </div>
                <p className="text-[11px] font-medium text-gray-600">Jouw AI Reisassistent</p>
              </div>
            </div>

            {/* Inline ReX chat — standaard zichtbaar, dashboard blijft bruikbaar */}
            <RexChat
              variant="inline"
              profiel={{ ...profiel, dagPlanningsLijst: dagLijst }}
              onApply={pasRexWijzigingenToe}
              suggesties={rexSuggesties}
              uitgeschakeld={rexUitgeschakeld}
            />

            {/* Command palette (⌘K) */}
            {showCommandPalette && (
              <div
                className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm p-4 flex items-start justify-center print:hidden"
                onClick={(e) => { if (e.target === e.currentTarget) setShowCommandPalette(false); }}
              >
                <div className="mt-24 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                    <Search className="w-4 h-4 text-gray-400" />
                    <input
                      autoFocus
                      value={commandQuery}
                      onChange={(e) => setCommandQuery(e.target.value)}
                      placeholder="Zoek een actie…"
                      className="flex-1 text-sm outline-none text-[#0B2735]"
                    />
                    <kbd className="bg-gray-100 rounded px-1.5 py-0.5 text-[10px] font-black text-gray-500">ESC</kbd>
                  </div>
                  <div className="max-h-[50vh] overflow-y-auto p-2">
                    {[
                      { label: 'Dag toevoegen', hint: 'Planning', icon: Plus, run: () => handleAddDag() },
                      { label: 'Route bewerken', hint: 'Route', icon: Route, run: () => setShowRouteModal(true) },
                      { label: 'Opslaan', hint: 'Beheer', icon: Database, run: () => handleSaveRoute() },
                      { label: 'Exporteer PDF', hint: 'Delen', icon: DownloadIcon, run: () => handleExportPdf() },
                      { label: 'Exporteer GPX-route', hint: 'Delen', icon: Navigation, run: () => handleExportGpx() },
                      { label: 'Navigatie-instellingen', hint: 'Navigatie', icon: Compass, run: () => { setNavModalModus('instellingen'); setNavModalOpen(true); } },
                      { label: 'Offline reisbundel', hint: 'Offline', icon: WifiOff, run: () => handleDownloadOfflineBundel() },
                      { label: 'Reis delen', hint: 'Delen', icon: Share2, run: () => handleShare() },
                    ]
                      .filter((a) => a.label.toLowerCase().includes(commandQuery.toLowerCase()))
                      .map((a) => {
                        const Icon = a.icon;
                        return (
                          <button
                            key={a.label}
                            type="button"
                            onClick={() => { a.run(); setShowCommandPalette(false); setCommandQuery(''); }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F0F7F8] text-left transition cursor-pointer"
                          >
                            <span className="w-8 h-8 rounded-lg bg-teal-50 text-[#0B7A7B] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="flex-1 text-sm font-bold text-[#0B2735]">{a.label}</span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{a.hint}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* 4 Actieknoppen in 2x2 grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-bold leading-tight print:hidden touch-target" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => { if (rexUitgeschakeld) openRexPopup('ReX-aanbevelingen voor deze dag'); else setShowRexAanbevelingenModal(true); }}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <PremiumDashboardIcon icon={Sparkles} tone="gold" size="xs" />
                <span>Aanbevelingen</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadOfflineBundel}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <WifiOff className="w-4 h-4 text-[#0B7A7B]" />
                <span>Offline bundel</span>
              </button>

              <button
                type="button"
                onClick={handleExportGpx}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <Navigation className="w-4 h-4 text-[#0B7A7B]" />
                <span>GPX-route</span>
              </button>

              <button
                type="button"
                onClick={() => { setNavModalModus('instellingen'); setNavModalOpen(true); }}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <Compass className="w-4 h-4 text-[#0B7A7B]" />
                <span>Navigatie-app</span>
              </button>

            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <DailyWeatherForecastCard
              location={activeDay?.eindpunt || bestemming}
              date={activeForecastDate}
              label={activeDay?.dagNr || `Dag ${activeDayIndex + 1}`}
              donker={donkereKaarten}
            />
            {(() => {
              const drukte = drukteVoorDatum(activeForecastDate);
              return (
                <div className={`rounded-xl border ${kKaart} shadow-xs p-4 flex flex-col justify-between gap-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-[#0B2735]">Drukte-indicatie</h4>
                      <p className="text-[10px] font-medium text-gray-600">{activeDay?.eindpunt || bestemming}</p>
                    </div>
                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${drukte.kleur}`}>{drukte.label}</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFB] border border-gray-200 p-3">
                    <p className="text-[11px] font-bold text-[#0B2735]">{drukte.uitleg}</p>
                    <p className="text-[10px] text-gray-500 mt-1 leading-snug">Indicatie op basis van reismaand en weekend (geen live bezettingsdata). Reserveer in drukke periodes vroeg.</p>
                  </div>
                </div>
              );
            })()}
            <WeatherWidget
              landen={[(activeDay?.eindpunt || destinationImageQuery || bestemming.split(',')[0] || 'Nog te kiezen').trim()]}
              useGpsFallback={false}
            />
          </div>

          {/* Budget & kosten splitser — premium uitstraling, voor iedereen beschikbaar */}
          <div className="relative overflow-hidden rounded-2xl border border-[#D6A23A]/35 bg-gradient-to-br from-[#0B2735] via-[#0B3345] to-[#0C3E4D] p-4 text-white shadow-[0_18px_40px_-24px_rgba(11,39,53,0.6)] space-y-3">
            <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#D6A23A]/25 blur-2xl" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#E9C16F] shadow-sm">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Reisbudget</p>
                  <p className="text-sm font-black leading-tight">Budget &amp; kosten splitser</p>
                </div>
              </div>
              {reisbudget.kosten.length > 0 && (
                <span className="shrink-0 rounded-full border border-emerald-300/25 bg-emerald-400/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-emerald-100">
                  Actief
                </span>
              )}
            </div>
            <p className="relative text-[10px] leading-relaxed text-white/70">
              Houd jullie reisbudget bij en verdeel kosten eerlijk: wie betaalde wat en wie betaalt wie terug.
            </p>
            {reisbudget.kosten.length > 0 && (
              <div className="relative grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.07] px-2.5 py-2">
                  <p className="text-[8px] font-black uppercase tracking-wider text-white/45">Uitgegeven</p>
                  <p className="mt-0.5 text-xs font-black">€ {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.07] px-2.5 py-2">
                  <p className="text-[8px] font-black uppercase tracking-wider text-white/45">
                    {reisbudget.totaalBudget ? 'Resterend' : 'Deelnemers'}
                  </p>
                  <p className={`mt-0.5 text-xs font-black ${reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'text-rose-300' : ''}`}>
                    {reisbudget.totaalBudget
                      ? `€ ${Math.abs(reisbudgetSamenvatting.resterend ?? 0).toFixed(2).replace('.', ',')}`
                      : `${reisbudget.deelnemers.length}`}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setKostBetaaldDoor(reisbudget.deelnemers[0] || '');
                setShowBudgetSplitser(true);
              }}
              className="relative inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6A23A] to-[#E9C16F] hover:brightness-105 text-[#0B2735] px-3 py-2.5 text-[11px] font-black shadow-[0_10px_22px_-12px_rgba(233,193,111,0.9)] transition cursor-pointer"
            >
              Open budget &amp; splitser
              <span aria-hidden="true">→</span>
            </button>
          </div>

          {/* Start reisverhaal — hoger op de pagina, in de rechterkolom */}
          <div
            className="relative rounded-2xl overflow-hidden shadow-sm border border-black/10 flex flex-col justify-between p-3 text-white select-none group min-h-[104px]"
            style={{
              backgroundImage: `url('${proxyBeeldUrl('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80')}')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
            <div className="relative z-10 space-y-0.5">
              <p className="font-script text-base text-white/95 leading-tight drop-shadow-sm">
                Elke kilometer<br />een herinnering ♡
              </p>
              <p className="text-[10px] font-semibold text-white/75">Leg jullie mooiste momenten vast.</p>
            </div>
            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={() => {
                  setReisverhaalStartIdx(activeDayIndex);
                  setShowVerhaalModal(true);
                }}
                className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-[11px] py-2 px-2 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Start reisverhaal</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-sm ring-1 ring-white/10">
                  <Sparkles className="h-3 w-3" />
                </span>
              </button>
            </div>
          </div>

          {/* Card 3: Notities */}
          <div className={`rounded-xl border ${kKaart} shadow-xs p-4 space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-sm text-[#0B2735]">Notities</h4>
                <p className="text-[10px] font-medium text-gray-600">Persoonlijke notities voor je reis.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className={`text-[10px] font-bold rounded-lg px-2 py-1 transition cursor-pointer print:hidden ${donkereKaarten ? 'text-white/80 hover:text-white border border-white/20 hover:border-white/40' : 'text-gray-700 hover:text-[#0B7A7B] border border-gray-200 hover:border-gray-300'}`}
                data-html2canvas-ignore="true"
              >
                Notitie bewerken +
              </button>
            </div>

            <div 
              onClick={() => setShowNotesModal(true)}
              className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3 text-[11px] text-[#0B2735] font-black whitespace-pre-line leading-relaxed cursor-pointer hover:bg-gray-100 transition"
              title="Klik om notities te bewerken"
            >
              {notitiesTekst}
            </div>
          </div>

        </div>
      </div>

      {/* ============================================================== */}
      {/* MODAL: ALLE BEZIENSWAARDIGHEDEN OP BESTEMMING (EXPLORER)       */}
      {/* ============================================================== */}
      {showHighlightModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-4xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">
                  Bestemmingsgids • {bestemming}
                </p>
                <h3 className="text-xl font-black">
                  Alle bezienswaardigheden ({highlightsLijst.length})
                </h3>
                <p className="text-xs text-gray-300">
                  Selecteer highlights om direct toe te voegen aan je etappes, ook als ze nog niet in de dagplanning zitten.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchAIHighlights}
                  disabled={aiLoadingHighlights}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  title="Laat AI nog meer bezienswaardigheden zoeken"
                >
                  {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                  <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag AI meer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHighlightModal(false)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Filter- en zoekbalk */}
            <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    value={highlightSearchQuery}
                    onChange={(e) => setHighlightSearchQuery(e.target.value)}
                    placeholder={`Zoek in alle ${highlightsLijst.length} bezienswaardigheden of regio's...`}
                    className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                  />
                  {highlightSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setHighlightSearchQuery('')}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-black"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status selector (Alles, Beschikbaar, Al in route) */}
                <div className="flex items-center bg-white border border-gray-200 p-1 rounded-xl text-xs font-bold text-gray-700">
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('alle')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'alle' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    Alle ({highlightsLijst.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('beschikbaar')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'beschikbaar' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ★ Nog niet in route
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('in_route')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'in_route' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ✓ Al in route
                  </button>
                </div>
              </div>

              {/* Categorie chips */}
              <div className="flex flex-wrap gap-1.5">
                {HIGHLIGHT_CATEGORIE_FILTERS
                  .filter((cat) => cat === 'Alle' || !toegestaneHighlightCategorieen || toegestaneHighlightCategorieen.includes(cat as any))
                  .map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHighlightFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      highlightFilter === cat
                        ? 'bg-[#0E2931] text-white border-[#0E2931]'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Lijst met bezienswaardigheden */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {gefilterdeHighlights.length === 0 ? (
                <div className="text-center py-12 text-gray-500 space-y-2">
                  <p className="font-bold text-sm">Geen bezienswaardigheden gevonden voor deze filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setHighlightFilter('Alle');
                      setHighlightStatusFilter('alle');
                      setHighlightSearchQuery('');
                    }}
                    className="text-xs font-bold text-[#0B7A7B] underline cursor-pointer"
                  >
                    Wis filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {gefilterdeHighlights.map((hl, idx) => {
                    const naamKey = (hl.naam || '').toLowerCase().trim();
                    const plannedDayIdx = highlightsPlanningStatus[naamKey];
                    const isPlanned = plannedDayIdx !== undefined;
                    const aanbevolen = !isPlanned ? aanbevolenDagVoorHighlight(hl) : null;
                    const realIndex = highlightsLijst.indexOf(hl);

                    return (
                      <div
                        key={hl.id || idx}
                        className={`border rounded-2xl p-3.5 flex gap-3.5 bg-white shadow-2xs transition-all ${
                          isPlanned ? 'border-emerald-300 bg-emerald-50/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {(() => {
                          const hlFoto = highlightFotoOverrides[naamKey]
                            || (typeof hl.foto === 'string' && /^https?:\/\//.test(hl.foto) && !/1506744038136|picsum|1523987355523/i.test(hl.foto) ? hl.foto : null);
                          return (
                            <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-black/5 bg-gradient-to-br from-[#0B2735] via-[#0B4455] to-[#0B7A7B]">
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-white/90">
                                <Star className="w-4 h-4 text-[#E9C16F]" />
                                <span className="text-[8px] font-black leading-tight line-clamp-2">{hl.naam}</span>
                              </div>
                              {hlFoto && (
                                <img
                                  src={proxyBeeldUrl(hlFoto)}
                                  alt={hl.naam}
                                  loading="lazy"
                                  decoding="async"
                                  className="relative z-10 w-full h-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              )}
                            </div>
                          );
                        })()}
                        <div className="min-w-0 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">
                                {normaliseerHighlightCategorie(hl.categorie, { naam: hl.naam, beschrijving: hl.beschrijving }) === 'Overig'
                                  ? (hl.categorie || 'Bezienswaardigheid')
                                  : normaliseerHighlightCategorie(hl.categorie, { naam: hl.naam, beschrijving: hl.beschrijving })}
                              </span>
                              {isPlanned ? (
                                <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                  <Check className="w-3 h-3" /> In {dagLijst[plannedDayIdx]?.dagNr || `Dag ${plannedDayIdx + 1}`}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                                  Nog niet gepland
                                </span>
                              )}
                            </div>
                            <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{hl.naam}</h4>
                            <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5 leading-snug">
                              {hl.beschrijving}
                            </p>
                            {hl.regio && (
                              <p className="text-[10px] text-gray-400 font-semibold mt-0.5 flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" /> {hl.regio}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col gap-1.5 pt-2 border-t border-gray-100 mt-2">
                            {!isPlanned && aanbevolen && dagLijst[aanbevolen.dagIdx] && (
                              <p className="flex items-center gap-1 text-[10px] font-extrabold text-[#0B7A7B]">
                                <Sparkles className="w-3 h-3" />
                                Aanbevolen op basis van de route: {dagLijst[aanbevolen.dagIdx]?.dagNr || `Dag ${aanbevolen.dagIdx + 1}`}
                                {aanbevolen.afstandKm >= 1 ? ` (${Math.round(aanbevolen.afstandKm)} km)` : ''}
                              </p>
                            )}
                            <select
                              id={`sel-hl-modal-${idx}`}
                              defaultValue={isPlanned ? plannedDayIdx : ''}
                              aria-label="Kies een dag"
                              className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#0B2735] outline-none"
                            >
                              {!isPlanned && dagLijst.length > 0 && <option value="">Nog niet gepland</option>}
                              {dagLijst.length === 0 && <option value="">Geen dagen</option>}
                              {dagLijst.map((d, i) => (
                                <option key={i} value={i}>
                                  {d.dagNr || `Dag ${i + 1}`}{d.eindpunt ? ` · ${d.eindpunt}` : ''}{!isPlanned && aanbevolen?.dagIdx === i ? ' (aanbevolen)' : ''}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const sel = document.getElementById(`sel-hl-modal-${idx}`) as HTMLSelectElement;
                                  const gekozenDag = sel && sel.value !== ''
                                    ? Number(sel.value)
                                    : aanbevolen?.dagIdx;
                                  if (gekozenDag === undefined || !dagLijst[gekozenDag]) {
                                    setToast('Kies eerst een dag');
                                    return;
                                  }
                                  addHighlightToDag(gekozenDag, hl);
                                }}
                                className="flex-1 bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shadow-xs"
                              >
                                {isPlanned ? 'Verplaats' : '+ Voeg toe'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openHighlightEdit(realIndex)}
                                className="p-1.5 text-gray-400 hover:text-[#0B7A7B] border border-gray-200 rounded-lg"
                                title="Bewerk bezienswaardigheid"
                                aria-label="Bewerk bezienswaardigheid"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteHighlight(realIndex)}
                                className="p-1.5 text-gray-400 hover:text-rose-600 border border-gray-200 rounded-lg"
                                title="Verwijder bezienswaardigheid"
                                aria-label="Verwijder bezienswaardigheid"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const lat = Number(hl.lat ?? hl.latitude);
                                  const lng = Number(hl.lng ?? hl.lon ?? hl.longitude);
                                  openNavigatieVoorStop({
                                    ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
                                    query: `${hl.naam} ${bestemming}`,
                                    label: hl.naam,
                                  });
                                }}
                                className="p-1.5 text-gray-400 hover:text-black border border-gray-200 rounded-lg"
                                title={`Navigeer naar ${hl.naam}`}
                                aria-label={`Navigeer naar ${hl.naam}`}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(() => {
                const zoek = highlightSearchQuery.trim().toLowerCase();
                const toonWandelsectie = wandelingenInGids.length > 0
                  && highlightStatusFilter !== 'beschikbaar'
                  && (highlightFilter === 'Alle' || /wandel/i.test(highlightFilter));
                const zichtbareWandelingen = wandelingenInGids.filter((wandeling) => (
                  !zoek
                  || `${wandeling.naam} ${wandeling.startpunt || ''} ${wandeling.locatie || ''} ${wandeling.beschrijving || ''} ${wandeling.dagNr || ''}`.toLowerCase().includes(zoek)
                ));
                if (!toonWandelsectie || zichtbareWandelingen.length === 0) return null;
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">
                        <Footprints className="h-3.5 w-3.5" /> Wandelingen in jullie dagplanning
                      </p>
                      <span className="text-[10px] font-bold text-gray-400">{zichtbareWandelingen.length}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {zichtbareWandelingen.map((wandeling, wandelIdx) => {
                        const routeInfo = [
                          wandeling.duur,
                          typeof wandeling.afstandKm === 'number' ? `${wandeling.afstandKm} km` : null,
                          wandeling.intensiteit,
                        ].filter(Boolean).join(' · ');
                        const wandelFotoRuw = (wandeling as any).foto;
                        const wandelFoto = typeof wandelFotoRuw === 'string' && /^https?:\/\//i.test(wandelFotoRuw)
                          ? wandelFotoRuw
                          : null;
                        return (
                          <div key={`wandel-${wandelIdx}-${wandeling.naam}`} className="flex gap-3.5 rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
                            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200/70 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-800">
                              <Footprints className="h-6 w-6" />
                              {wandelFoto ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={proxyBeeldUrl(wandelFoto)}
                                  alt={wandeling.naam}
                                  loading="lazy"
                                  decoding="async"
                                  className="absolute inset-0 h-full w-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A6B16]">Wandeling</span>
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-extrabold text-amber-900">{wandeling.dagNr}</span>
                              </div>
                              <h4 className="mt-0.5 truncate text-xs font-extrabold text-[#0B2735]">{wandeling.naam}</h4>
                              {(wandeling.startpunt || wandeling.locatie) && (
                                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-gray-500">
                                  <MapPin className="h-3 w-3 shrink-0" /> {wandeling.startpunt || wandeling.locatie}
                                </p>
                              )}
                              {wandeling.beschrijving && (
                                <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-gray-600">{wandeling.beschrijving}</p>
                              )}
                              {routeInfo && <p className="mt-1.5 text-[10px] font-bold text-[#0B7A7B]">{routeInfo}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Formulier om een eigen bezienswaardigheid aan te maken */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 space-y-2 mt-4">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een eigen stop of bezienswaardigheid toevoegen</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={customHighlight.naam}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, naam: e.target.value }))}
                    placeholder="Naam (bijv. Camping Fjordzicht / Waterval)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={customHighlight.categorie}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, categorie: e.target.value }))}
                    placeholder="Categorie (bijv. Uitzichtpunt / Wandeling)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  value={customHighlight.beschrijving}
                  onChange={(e) => setCustomHighlight((p) => ({ ...p, beschrijving: e.target.value }))}
                  placeholder="Korte omschrijving of tips voor onderweg"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={customHighlightDag}
                    onChange={(e) => setCustomHighlightDag(Number(e.target.value))}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    {dagLijst.map((d, i) => (
                      <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomHighlight}
                    disabled={!customHighlight.naam.trim()}
                    className="bg-[#0B7A7B] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Toevoegen aan planning
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowHighlightModal(false);
                  setShowRouteModal(true);
                }}
                className="bg-[#0E2931] hover:bg-[#0B7A7B] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ga naar Route Bewerken & Optimaliseren &rarr;</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BEZIENSWAARDIGHEID BEWERKEN                            */}
      {/* ============================================================== */}
      {showHighlightEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Bezienswaardigheid</p>
                <h3 className="text-lg font-black">Bezienswaardigheid bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Naam</label>
                <input
                  value={highlightEditForm.naam}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, naam: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Categorie</label>
                <input
                  value={highlightEditForm.categorie}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, categorie: e.target.value }))}
                  placeholder="bijv. Natuur, Uitzichtpunt, Waterval"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Regio</label>
                <input
                  value={highlightEditForm.regio}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, regio: e.target.value }))}
                  placeholder="bijv. Vestland"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={3}
                  value={highlightEditForm.beschrijving}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, beschrijving: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveHighlightEdit}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ROUTE BEWERKEN & HERBEREKENEN NA TOEVOEGEN VAN STOPS   */}
      {/* ============================================================== */}
      {showRouteModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" /> Route-Architect
                </p>
                <h3 className="text-xl font-black">Route bewerken & herindelen</h3>
                <p className="text-xs text-gray-300">
                  Herbereken de camperroute na het toevoegen van nieuwe bezienswaardigheden.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRouteModal(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* ReX AI Optimalisatiekaart */}
              <div className="bg-gradient-to-r from-[#0E2931] to-[#0B7A7B] text-white rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center font-bold">
                        <Bot className="w-4 h-4 text-amber-300" />
                      </span>
                      <h4 className="font-extrabold text-sm">Automatische route-optimalisatie door ReX AI</h4>
                    </div>
                    <p className="text-xs text-teal-100 max-w-xl">
                      ReX analyseert de geografische ligging van alle gekozen bezienswaardigheden, deelt ze in op de meest logische dagen in en herberekent reële afstanden en rijtijden.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleHerberekenRouteAI}
                    disabled={aiRecalculatingRoute}
                    className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {aiRecalculatingRoute ? <Loader2 className="w-4 h-4 animate-spin" /> : <PremiumDashboardIcon icon={Sparkles} tone="ink" size="xs" />}
                    <span>{aiRecalculatingRoute ? 'Bezig met herberekenen...' : 'Laat ReX herberekenen'}</span>
                  </button>
                </div>

                {routeToelichting && (
                  <div className="bg-white/15 backdrop-blur-md rounded-xl p-3 text-xs text-white border border-white/20">
                    <p className="font-bold text-amber-300 mb-0.5">Laatste advies van ReX:</p>
                    <p className="leading-relaxed">{routeToelichting}</p>
                  </div>
                )}
              </div>

              {/* Handmatig etappes beheren */}
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="font-extrabold text-xs text-[#0B2735] uppercase tracking-wider">
                    Huidige etappes ({dagLijst.length} dagen)
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddDag}
                    className="text-xs font-bold text-[#0B7A7B] hover:text-teal-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Extra dag toevoegen
                  </button>
                </div>

                <div className="space-y-2.5">
                  {dagLijst.map((dag, i) => {
                    const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                    return (
                      <div key={i} className="border border-gray-200 rounded-2xl p-3.5 bg-white shadow-2xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-[#0B7A7B] bg-teal-50 px-2 py-0.5 rounded-md">
                              {dag.dagNr || `Dag ${i + 1}`}
                            </span>
                            <h5 className="font-extrabold text-xs text-[#0B2735]">
                              {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                            </h5>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span className="text-gray-400">{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0} uur</span>
                            <button
                              type="button"
                              onClick={() => setShowDayEditModal(i)}
                              className="text-[#0B7A7B] hover:underline"
                            >
                              Bewerk
                            </button>
                          </div>
                        </div>

                        {/* Bezienswaardigheden op deze dag */}
                        <div className="bg-gray-50 rounded-xl p-2.5 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold text-gray-500 uppercase">
                              Bezienswaardigheden op deze dag ({extra.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setShowRouteModal(false);
                                setShowHighlightModal(true);
                              }}
                              className="text-[10px] font-bold text-[#0B7A7B] hover:underline"
                            >
                              + Highlight toevoegen
                            </button>
                          </div>

                          {extra.length === 0 ? (
                            <p className="text-[11px] text-gray-400 italic">Geen extra highlights op deze dag.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {extra.map((h: any, hi: number) => (
                                <span
                                  key={hi}
                                  className="inline-flex items-center gap-1.5 bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-lg text-[11px] font-bold"
                                >
                                  <span>★ {h.naam || h.titel}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeHighlightFromDag(i, hi)}
                                    className="text-gray-400 hover:text-rose-600"
                                    title="Verwijder van deze dag"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row gap-3 justify-between items-center shrink-0">
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:auto">
                <button
                  type="button"
                  onClick={handleHerberekenRouteAI}
                  disabled={aiRecalculatingRoute}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Route herberekenen met ReX</span>
                </button>
                <button
                  type="button"
                  onClick={vraagPlanningGeneratie}
                  disabled={aiLoadingHighlights || aiRecalculatingRoute || generationInfo?.status === 'generating' || shareRole === 'view'}
                  className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <Loader2 className="w-3.5 h-3.5" />
                  <span>{generationInfo?.status === 'generating' && generationInfo.claimedBy ? `${generationInfo.claimedBy} genereert…` : 'Volledige planning herberekenen'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRouteModal(false);
                  setToast('Route-aanpassingen opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VOLLEDIGE DAGPLANNING OVERZICHT (MET PDF & PRINT)       */}
      {/* ============================================================== */}
      {showFullPlanning && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-5xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" /> Volledige reisplanning
                </p>
                <h3 className="text-xl font-black">{bestemming}</h3>
                <p className="text-xs text-gray-300">{dagLijst.length} dagen • {startDatum} - {eindDatum}</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowFullPlanning(false)} 
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {dagLijst.map((dag, i) => {
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                const wandelingen = getConcreteWandelingen(dag.wandeling);
                return (
                  <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="bg-[#0F2A33] text-white p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                        <p className="text-xs text-teal-200">{dag.startpunt || '-'} &rarr; {dag.eindpunt || '-'} {dag.datum ? `• ${dag.datum}` : ''}</p>
                      </div>
                      <span className="text-xs font-bold bg-white/10 px-2.5 py-1 rounded-full whitespace-nowrap">
                        {dag.rijAfstandKm || 0} km • {dag.rijUren || 0} uur
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5 text-xs text-[#0B2735]">
                      {dag.beschrijving ? <p className="bg-gray-50 border border-gray-150 rounded-xl p-3 leading-relaxed">{dag.beschrijving}</p> : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p>
                          <p>{dag.ochtendActiviteit || '-'}</p>
                        </div>
                        <div className="bg-[#FFF8E8] border border-amber-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag / Avond</p>
                          <p>{dag.middagActiviteit || '-'}</p>
                        </div>
                      </div>
                      {wandelingen.length > 0 && (
                        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-900 mb-2 flex items-center gap-1.5">
                            <Footprints className="w-3.5 h-3.5" /> Wandelroutes
                          </p>
                          <ul className="space-y-2">
                            {wandelingen.map((wandeling, wi) => {
                              const routeInfo = [
                                wandeling.duur,
                                typeof wandeling.afstandKm === 'number' ? `${wandeling.afstandKm} km` : null,
                                wandeling.intensiteit,
                              ].filter(Boolean).join(' • ');
                              return (
                                <li key={`${wandeling.naam}-${wi}`} className="rounded-lg bg-white/80 border border-amber-100 p-2.5">
                                  <p className="font-bold text-xs text-[#0B2735]">{wandeling.naam}</p>
                                  {(wandeling.startpunt || wandeling.locatie) && (
                                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-gray-600">
                                      <MapPin className="w-3 h-3 text-teal-700 shrink-0" />
                                      {wandeling.startpunt || wandeling.locatie}
                                    </p>
                                  )}
                                  {wandeling.beschrijving && (
                                    <p className="mt-1 text-[10px] leading-relaxed text-gray-600">{wandeling.beschrijving}</p>
                                  )}
                                  {routeInfo && <p className="mt-1 text-[10px] text-gray-500">{routeInfo}</p>}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                      {camping?.naam ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-0.5 flex items-center gap-1">
                            <Tent className="w-3.5 h-3.5 text-emerald-700" /> Overnachting & Camping
                          </p>
                          <p className="font-bold text-emerald-950">{camping.naam}</p>
                          {camping.kenmerk && <p className="text-emerald-700 text-[11px]">{String(camping.kenmerk).replace(/OpenStreetMap-fallback|OSM-fallback/gi, 'OpenStreetMap')}</p>}
                        </div>
                      ) : null}
                      {extra.length > 0 && (
                        <div className="bg-white border border-amber-200/50 rounded-xl p-3 shadow-sm">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-2 flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 text-amber-500" /> Bezienswaardigheden op deze dag ({extra.length})
                          </p>
                          <ul className="space-y-2">
                            {extra.map((h: any, hi: number) => {
                              const wandelDuur = wandelingen[0]?.duur;
                              const highlightTijd = h.tijdsduur || (wandelDuur ? `± ${wandelDuur}` : '± 1-2 uur');
                              return (
                                <li key={hi} className="flex items-start gap-1.5 bg-gray-50 border border-gray-150 rounded-lg p-2">
                                  {h.foto && (
                                    <img
                                      src={proxyBeeldUrl(h.foto)}
                                      alt={h.naam || h.titel}
                                      className="w-7 h-7 rounded-lg object-cover shrink-0 border border-gray-200"
                                      onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 mb-0.5">
                                      <span className="font-bold text-xs text-[#0B2735]">{h.naam || h.titel}</span>
                                      <span className="inline-flex items-center gap-1 text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-full">
                                        <PremiumDashboardIcon icon={Clock} tone="gold" size="2xs" /> {highlightTijd}
                                      </span>
                                    </div>
                                    {h.beschrijving && <span className="text-[9px] text-gray-600 leading-relaxed block mb-1">• {h.beschrijving}</span>}
                                    <span className="text-[8px] text-gray-400 italic block">{h.categorie || 'Bezienswaardigheid'}</span>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'PDF Genereren...' : 'Exporteer als PDF'}
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BEWERK SPECIFIEKE DAG                                   */}
      {/* ============================================================== */}
      {showDayEditModal !== null && dagLijst[showDayEditModal] && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Etappe bewerken</p>
                <h3 className="text-lg font-black">{dagLijst[showDayEditModal]?.dagNr} - {dagLijst[showDayEditModal]?.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDayEditModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Label</label>
                  <input
                    value={dagLijst[showDayEditModal]?.dagNr || ''}
                    onChange={(e) => updateDag(showDayEditModal, { dagNr: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Datum</label>
                  <input
                    value={dagLijst[showDayEditModal]?.datum || ''}
                    onChange={(e) => updateDag(showDayEditModal, { datum: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                    placeholder="bijv. za 16 aug"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Titel van de etappe</label>
                <input
                  value={dagLijst[showDayEditModal]?.titel || ''}
                  onChange={(e) => updateDag(showDayEditModal, { titel: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Startpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.startpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { startpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Eindpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.eindpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { eindpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Afstand (km)</label>
                  <input
                    type="number"
                    value={dagLijst[showDayEditModal]?.rijAfstandKm || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijAfstandKm: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Rijtijd (uur)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={dagLijst[showDayEditModal]?.rijUren || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijUren: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0F7F8] border border-teal-100 px-3 py-2">
                <p className="text-[10px] font-semibold text-[#0B4455]">
                  Slim herplannen: pas afstand/camping aan — kosten en totalen rekenen direct mee.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const km = Number(dagLijst[showDayEditModal]?.rijAfstandKm) || 0;
                    const snelheid = isCaravanVoertuig ? 62 : 68;
                    updateDag(showDayEditModal, { rijUren: Math.max(0, Math.round((km / snelheid) * 2) / 2) });
                    setToast('Rijtijd opnieuw berekend');
                  }}
                  className="inline-flex items-center gap-1.5 text-[10px] font-black text-[#0B7A7B] bg-white border border-teal-200 hover:bg-teal-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Herbereken rijtijd
                </button>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={2}
                  value={dagLijst[showDayEditModal]?.beschrijving || ''}
                  onChange={(e) => updateDag(showDayEditModal, { beschrijving: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Ochtendactiviteit</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.ochtendActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { ochtendActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Middag / avond</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.middagActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { middagActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-extrabold uppercase text-emerald-900 flex items-center gap-1">
                  <Tent className="w-3.5 h-3.5" /> Camping voor deze dag
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Naam camping"
                    value={dagLijst[showDayEditModal]?.acsiCamping?.naam || ''}
                    onChange={(e) =>
                      updateDag(showDayEditModal, {
                        acsiCamping: {
                          ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                          naam: e.target.value,
                        },
                      })
                    }
                    className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Prijs per nacht (€)"
                    value={dagLijst[showDayEditModal]?.acsiCamping?.prijs ?? ''}
                    onChange={(e) => {
                      const waarde = e.target.value === '' ? undefined : Number(e.target.value);
                      updateDag(showDayEditModal, {
                        acsiCamping: {
                          ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                          prijs: waarde,
                        },
                      });
                    }}
                    className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-emerald-800/80">
                    {Number(dagLijst[showDayEditModal]?.acsiCamping?.prijs) > 0
                      ? `Campingkosten: €${(Number(dagLijst[showDayEditModal]?.acsiCamping?.prijs) || 0).toFixed(2).replace('.', ',')}`
                      : 'Vul een prijs in voor de kostenindicatie.'}
                  </p>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent((dagLijst[showDayEditModal]?.eindpunt || bestemming) + ' camping')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 underline underline-offset-2"
                  >
                    <ExternalLink className="w-3 h-3" /> Zoek andere camping
                  </a>
                </div>
              </div>

              {(() => {
                const sleutel = dagSleutelVoor(showDayEditModal);
                const item = dagboek[sleutel] || { notitie: '', fotos: [] };
                return (
                  <div className="border border-teal-200 bg-teal-50/40 rounded-2xl p-3 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase text-[#0B4455] flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" /> Dagboek — notitie &amp; foto&apos;s
                    </p>
                    <textarea
                      rows={2}
                      placeholder="Wat wil je onthouden over deze dag?"
                      value={item.notitie || ''}
                      onChange={(e) => voegDagboekNotitieToe(sleutel, e.target.value)}
                      className="w-full bg-white border border-teal-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                    />
                    <label className="flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={item.exifGebruik === true}
                        onChange={(e) => { void wijzigDagExifGebruik(sleutel, e.target.checked); }}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0B7A7B]"
                      />
                      <span className="text-[10px] font-semibold leading-snug text-gray-600">
                        Gebruik datum en locatie uit nieuwe foto&apos;s voor het reisverhaal (lokaal, alleen afgeleide info; geen exacte GPS of ruwe EXIF).
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B7A7B] bg-white border border-teal-200 hover:bg-teal-50 px-3 py-2 rounded-xl cursor-pointer min-h-10">
                        <Camera className="w-3.5 h-3.5" /> Foto toevoegen
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => { void voegDagFotoToe(sleutel, e.target.files); e.target.value = ''; }}
                        />
                      </label>
                      <span className="text-[10px] text-gray-500">{item.fotos.length}/4 foto&apos;s — alleen lokaal opgeslagen</span>
                    </div>
                    {item.fotos.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {item.fotos.map((foto, fotoIdx) => (
                          <div key={fotoIdx} className="relative group">
                            <img src={foto.dataUrl} alt={foto.naam} className="w-20 h-16 object-cover rounded-lg border border-white shadow-sm" />
                            <button
                              type="button"
                              onClick={() => { void verwijderDagFoto(sleutel, fotoIdx); }}
                              aria-label="Foto verwijderen"
                              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[11px] leading-none flex items-center justify-center shadow cursor-pointer"
                            >
                              &times;
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <button
                type="button"
                onClick={() => handleRemoveDag(showDayEditModal)}
                disabled={dagLijst.length <= 1}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Verwijder dag
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDayEditModal(null);
                  setToast('Dagplanning bijgewerkt');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REISPERIODE EN RIJ-UREN BEWERKEN                      */}
      {/* ============================================================== */}
      {showTripEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reis aanpassen</p>
                <h3 className="text-lg font-black">{isFlyDriveEdit ? 'Reisperiode & reisritme' : 'Reisperiode, reistempo & reisritme'}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              <section className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Periode &amp; rij-uren</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Startdatum</label>
                    <input
                      type="date"
                      value={tripEditForm.startDatum}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, startDatum: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Einddatum</label>
                    <input
                      type="date"
                      value={tripEditForm.eindDatum}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, eindDatum: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                  </div>
                </div>
                {!isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Max rij-uren per dag op bestemming</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tripEditForm.maxRijUrenOpBestemming || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenOpBestemming: e.target.value }))}
                      placeholder="bijv. 2.5"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden op de bestemming.</p>
                  </div>
                )}
                {!isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Wat is je maximale rijtijd op de heen-/terugreis (doorreis)</label>
                    <input
                      type="number"
                      value={tripEditForm.maxRijUrenHeenreis || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenHeenreis: e.target.value }))}
                      placeholder="bijv. 6"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden tijdens de heen- en terugreis.</p>
                  </div>
                )}
              </section>

              {!isFlyDriveEdit && (
              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Reistempo &amp; tolwegen</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Reistempo</label>
                  <select
                    value={tripEditForm.reistempo || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, reistempo: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor reistempo</option>
                    {REISTEMPO_OPTIES.map((optie) => (
                      <option key={optie.id} value={optie.id}>{optie.titel} — {optie.beschrijving}</option>
                    ))}
                  </select>
                </div>
                {tripEditForm.reistempo === 'reis_is_de_vakantie' && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Waarop toepassen?</label>
                    <select
                      value={tripEditForm.reistempoToepassing || 'beide'}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, reistempoToepassing: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      {REISTEMPO_TOEPASSING_OPTIES.map((optie) => (
                        <option key={optie.id} value={optie.id}>{optie.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Tolwegen / vignetten</label>
                  <select
                    value={tripEditForm.tolwegenVoorkeur || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, tolwegenVoorkeur: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor tolwegen/vignetten</option>
                    <option value="Snelste route (tol/vignet mag)">Snelste route (tol/vignet mag)</option>
                    <option value="Liever tolwegen vermijden waar mogelijk">Liever tolwegen vermijden waar mogelijk</option>
                  </select>
                </div>
              </section>
              )}

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Sfeer &amp; reisritme</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Reisritme</label>
                  <select
                    value={tripEditForm.reisritme || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, reisritme: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="" disabled>Maak een keuze voor reisritme</option>
                    <option value="Rustig">Rustig</option>
                    <option value="Evenwichtig tempo">Evenwichtig tempo</option>
                    <option value="Actief">Actief</option>
                  </select>
                </div>
                {isFlyDriveEdit && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Max rij-uren per dag op bestemming</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tripEditForm.maxRijUrenOpBestemming || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, maxRijUrenOpBestemming: e.target.value }))}
                      placeholder="bijv. 2.5"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">Hoeveel uur je per dag mag rijden op de bestemming.</p>
                  </div>
                )}
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Sfeer voorkeuren</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SFEER_OPTIES.map((sf) => {
                      const actief = tripEditForm.sfeer.some((s) => s.toLowerCase() === sf.label.toLowerCase());
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            sfeer: actief
                              ? p.sfeer.filter((s) => s.toLowerCase() !== sf.label.toLowerCase())
                              : [...p.sfeer, sf.label],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {sf.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Interesses &amp; wensen</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Interesses en bezienswaardigheden</label>
                  <div className="mt-1 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {INTERESSE_OPTIES.map((item) => {
                      const actief = tripEditForm.specifiekeInteresses.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            specifiekeInteresses: actief
                              ? p.specifiekeInteresses.filter((i) => i !== item)
                              : [...p.specifiekeInteresses, item],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Wat mag absoluut niet ontbreken?</label>
                  <textarea
                    rows={2}
                    value={tripEditForm.specifiekeWensen}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, specifiekeWensen: e.target.value }))}
                    className="mt-1 w-full resize-y bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </section>

              <section className="space-y-3 border-t border-gray-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Overnachten &amp; budget</p>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Hoe willen jullie overnachten?</label>
                  <select
                    value={tripEditForm.campingStrategie || ''}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, campingStrategie: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  >
                    <option value="">Bestaande keuze behouden</option>
                    {CAMPING_STRATEGIE_OPTIES.map((optie) => (
                      <option key={optie.id} value={optie.id}>{optie.titel}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Hotels, B&amp;B of vakantiehuizen</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {ANDERE_ACCOMMODATIE_OPTIES.map((optie) => {
                      const actief = tripEditForm.andereAccommodaties.includes(optie.id);
                      return (
                        <button
                          key={optie.id}
                          type="button"
                          onClick={() => setTripEditForm((p) => ({
                            ...p,
                            andereAccommodaties: actief
                              ? p.andereAccommodaties.filter((a) => a !== optie.id)
                              : [...p.andereAccommodaties, optie.id],
                          }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${actief ? 'bg-[#0B2735] text-white border-[#D6A637]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]/40'}`}
                        >
                          {optie.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Campingbudget</label>
                    <select
                      value={tripEditForm.budgetNiveau || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, budgetNiveau: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Budget">Budget</option>
                      <option value="Comfort">Comfort</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Campingvoorkeur</label>
                    <select
                      value={tripEditForm.campingVoorkeur || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, campingVoorkeur: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Kleine Natuurcampings">Kleine Natuurcampings</option>
                      <option value="Familiecampings">Familiecampings</option>
                      <option value="Luxe campings">Luxe campings</option>
                      <option value="Camperplaatsen">Camperplaatsen</option>
                      <option value="Mix van campings & Camperplaatsen">Mix van campings &amp; Camperplaatsen</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Hotel/B&amp;B-comfort</label>
                    <select
                      value={tripEditForm.hotelComfortNiveau || ''}
                      onChange={(e) => setTripEditForm((p) => ({ ...p, hotelComfortNiveau: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                    >
                      <option value="">Bestaande keuze</option>
                      <option value="Budget">Budget</option>
                      <option value="Comfort">Comfort</option>
                      <option value="Luxe">Luxe</option>
                    </select>
                  </div>
                </div>
              </section>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveTripDetails}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CAMPINGS OVERZICHT & SELECTIE                          */}
      {/* ============================================================== */}
      {showCampingsModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ACSI & Partner campings</p>
                <h3 className="text-lg font-black">Campings &amp; accommodaties ({campingsCount + hotelsCount})</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCampingsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <p className="text-xs text-gray-500">
                Kies een dag en wijs daar een camping aan toe, of voeg je eigen camping toe.
              </p>

              {/* Dag-selector */}
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Koppel camping aan dag</label>
                <select
                  value={activeDayIdx}
                  onChange={(e) => setActiveDayIdx(Number(e.target.value))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                >
                  {dagLijst.map((d, i) => (
                    <option key={i} value={i}>
                      {d.dagNr || `Dag ${i + 1}`}: {d.titel || `${d.startpunt || ''} → ${d.eindpunt || ''}`} {d.acsiCamping?.naam ? `• ${d.acsiCamping.naam}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Huidig gekozen camping voor de geselecteerde dag */}
              {dagLijst[activeDayIdx]?.acsiCamping?.naam && (
                <div className="border border-emerald-300 bg-emerald-50 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-800">Gekozen voor {dagLijst[activeDayIdx]?.dagNr}</p>
                    <p className="text-xs font-bold text-emerald-950 truncate">{dagLijst[activeDayIdx]?.acsiCamping?.naam}</p>
                    {dagLijst[activeDayIdx]?.acsiCamping?.kenmerk && (
                      <p className="text-[10px] text-emerald-700">{dagLijst[activeDayIdx]?.acsiCamping?.kenmerk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateDag(activeDayIdx, { acsiCamping: null });
                      setToast('Camping losgekoppeld van deze dag');
                    }}
                    className="text-rose-600 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Verwijder
                  </button>
                </div>
              )}

              {/* Geverifieerde overnachtingen voor de geselecteerde dag */}
              {Array.isArray(dagLijst[activeDayIdx]?.overnachtingOpties) && dagLijst[activeDayIdx].overnachtingOpties.length > 0 && (
                <div className="border border-[#0B7A7B]/30 bg-[#F3FBFA] rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#0B4455]">
                      Geverifieerde overnachtingen voor {dagLijst[activeDayIdx]?.dagNr || `dag ${activeDayIdx + 1}`}
                    </p>
                    <span className="text-[9px] font-bold text-gray-400">TradeTracker / OpenStreetMap</span>
                  </div>
                  <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                    {dagLijst[activeDayIdx].overnachtingOpties.map((opt: any, idx: number) => {
                      const primair = Boolean(opt.primair) || idx === 0;
                      const huidigeNaam = String(dagLijst[activeDayIdx]?.acsiCamping?.naam || '').trim().toLowerCase();
                      const isHuidig = Boolean(opt.naam && huidigeNaam && String(opt.naam).trim().toLowerCase() === huidigeNaam);
                      const isOsm = opt.bron === 'osm';
                      return (
                        <div key={`${opt.id}-${idx}`} className={`rounded-xl border p-2.5 bg-white ${isHuidig ? 'border-emerald-400 ring-2 ring-emerald-200' : primair ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-gray-200'}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-[11px] font-extrabold text-[#0B2735] truncate">{opt.naam}</p>
                                <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${opt.bron === 'tradetracker' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900'}`}>
                                  {opt.bron === 'tradetracker' ? 'TradeTracker' : 'OpenStreetMap'}
                                </span>
                                <span className="text-[9px] font-bold text-gray-500">{verblijfTypeLabel(opt.type)}</span>
                                {primair && <span className="text-[9px] font-extrabold text-emerald-700">★ Gepland</span>}
                                {isHuidig && <span className="text-[9px] font-extrabold bg-emerald-600 text-white px-1.5 py-0.5 rounded-full">Gekozen</span>}
                              </div>
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                {[opt.plaats, opt.regio].filter(Boolean).join(', ')}
                                {typeof opt.afstandKm === 'number' ? ` · ${opt.afstandKm.toFixed(1)} km van dag-eindpunt` : ''}
                                {opt.offer?.price != null ? ` · €${opt.offer.price}${opt.offer.currency ? ` ${opt.offer.currency}` : ''}` : ''}
                              </p>
                              {opt.reden && <p className="text-[10px] text-gray-600 mt-1">{opt.reden}</p>}
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              {!isHuidig && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateDag(activeDayIdx, {
                                      acsiCamping: {
                                        naam: opt.naam,
                                        plaats: opt.plaats || opt.regio || '',
                                        lat: opt.lat,
                                        lng: opt.lon,
                                        verblijfType: opt.type,
                                        kenmerk: opt.bron === 'tradetracker'
                                          ? `TradeTracker${opt.offer?.price != null ? ` • €${opt.offer.price}${opt.offer.currency ? ` ${opt.offer.currency}` : ''}` : ''}`
                                          : 'OpenStreetMap • zoek & boek',
                                        bron: opt.bron,
                                        campsiteId: opt.id,
                                        offerId: opt.offer?.id || null,
                                        affiliateUrl: opt.bron === 'tradetracker' ? (opt.directUrl || opt.offer?.affiliateUrl || null) : null,
                                        zoekUrl: opt.zoekUrl,
                                        mapsUrl: opt.mapsUrl,
                                        attribution: opt.attribution,
                                        beschrijving: opt.reden || undefined,
                                      },
                                    });
                                    setToast(`"${opt.naam}" gekozen als overnachting`);
                                  }}
                                  className="rounded-lg bg-[#0B7A7B] hover:bg-teal-700 px-2 py-1 text-[10px] font-black text-white cursor-pointer whitespace-nowrap"
                                >
                                  Kies deze
                                </button>
                              )}
                              <a
                                href={opt.bron === 'tradetracker' && (opt.directUrl || opt.offer?.affiliateUrl) ? (opt.directUrl || opt.offer?.affiliateUrl) : opt.zoekUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-6 items-center justify-center rounded-lg bg-[#D6A23A] hover:bg-[#c2902e] px-2 py-1 text-[10px] font-black text-[#0B2735] text-center whitespace-nowrap"
                              >
                                {opt.bron === 'tradetracker' ? 'Boek ↗' : 'Zoek ↗'}
                              </a>
                            </div>
                          </div>
                          {isOsm && (
                            <p className="mt-1.5 text-[9px] font-semibold text-gray-400">
                              © OpenStreetMap contributors · geen directe boekingslink, veilige zoeklink gebruikt
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ReX campingsuggesties dicht bij het dag-eindpunt */}
              {!magCampingsTonen ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-500 italic">
                  Je hebt in de wizard gekozen voor geen campings. Campingsuggesties zijn daarom verborgen.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">
                      ReX campings dicht bij {dagLijst[activeDayIdx]?.eindpunt || 'het dag-eindpunt'}
                    </p>
                    <button
                      type="button"
                      onClick={laadCamperSuggesties}
                      disabled={ladenCampings}
                      className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {ladenCampings ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3" />} Vraag ReX om meer info
                    </button>
                  </div>
                  {kampeerSuggesties.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">
                      Nog geen suggesties dicht bij dit dag-eindpunt. Klik op "Vraag ReX om meer info".
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                      {kampeerSuggesties.map((s) => (
                        <div key={s.id} className="border border-gray-200 rounded-xl p-3 bg-white flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-extrabold text-[#0B2735] truncate">{s.naam}</p>
                              {s.type === 'camperplaats' && (
                                <span className="text-[9px] font-extrabold bg-green-100 text-green-800 px-1.5 py-0.5 rounded-full">
                                  {s.gratis ? 'Gratis overnachten' : 'Camperplaats'}
                                </span>
                              )}
                              {s.aanbevolenDag && (
                                <span className="text-[9px] font-extrabold bg-[#0B7A7B]/10 text-[#0B7A7B] px-1.5 py-0.5 rounded-full">
                                  Dag {s.aanbevolenDag}
                                </span>
                              )}
                            </div>
                            {s.plaats && (
                              <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3" /> {s.plaats}
                              </p>
                            )}
                            {s.beschrijving && (
                              <p className="text-[11px] text-gray-500 leading-snug mt-1">{s.beschrijving}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              updateDag(activeDayIdx, {
                                acsiCamping: {
                                  naam: s.naam,
                                  kenmerk: s.type === 'camperplaats' ? 'Camperplaats / gratis overnachten' : 'Camping',
                                  plaats: s.plaats || '',
                                  ...(s.lat && s.lng ? { lat: s.lat, lng: s.lng } : {}),
                                },
                              });
                              setToast(`"${s.naam}" gekoppeld aan ${dagLijst[activeDayIdx]?.dagNr || 'deze dag'}`);
                            }}
                            className="shrink-0 bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Koppel aan {dagLijst[activeDayIdx]?.dagNr || 'dag'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Eigen camping toevoegen */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een camping toevoegen aan {dagLijst[activeDayIdx]?.dagNr}</p>
                <input
                  id="custom-camping-naam"
                  placeholder="Naam van de camping"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <input
                  id="custom-camping-kenmerk"
                  placeholder="Kenmerk / voorzieningen (optioneel)"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const naam = (document.getElementById('custom-camping-naam') as HTMLInputElement)?.value?.trim();
                    const kenmerk = (document.getElementById('custom-camping-kenmerk') as HTMLInputElement)?.value?.trim();
                    if (!naam) {
                      setToast('Vul een campignaam in');
                      return;
                    }
                    updateDag(activeDayIdx, { acsiCamping: { naam, kenmerk: kenmerk || 'Eigen camping', plaats: '' } });
                    (document.getElementById('custom-camping-naam') as HTMLInputElement).value = '';
                    (document.getElementById('custom-camping-kenmerk') as HTMLInputElement).value = '';
                    setToast(`"${naam}" toegevoegd aan ${dagLijst[activeDayIdx]?.dagNr}`);
                  }}
                  className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Camping toevoegen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CHECKLIST & ACTIEPUNTEN                                 */}
      {/* ============================================================== */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisvoorbereiding</p>
                <h3 className="text-lg font-black">Checklist ({progressPercent}% gereed)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={`p-3 rounded-2xl border flex items-center gap-3 cursor-pointer transition ${
                    item.completed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    item.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-400 bg-white'
                  }`}>
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <span className={`text-xs font-bold ${item.completed ? 'text-emerald-950 line-through opacity-80' : 'text-[#0B2735]'}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REISCODE DELEN & BEVESTIGEN                             */}
      {/* ============================================================== */}
      {showReiscodeModal && reisCode && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0E2931] via-[#0B2735] to-[#0E2931] text-white flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-[0.16em] text-[#E9C16F]">Opslaan &amp; bevestigen</p>
                <h3 className="text-lg font-black flex items-center gap-2"><KeyRound className="w-4 h-4 text-[#E9C16F]" /> Reiscode &amp; reizigers</h3>
                <p className="text-[11px] text-teal-100/80 mt-1">Deel de code of stuur een bevestiging per e-mail.</p>
              </div>
              <button type="button" onClick={() => setShowReiscodeModal(false)} aria-label="Reiscode sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
            </div>
            <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="rounded-2xl bg-[#FAF6EC] border-2 border-dashed border-[#D6A23A]/60 p-4 text-center">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#9A7F4C]">Reiscode</p>
                <p className="text-3xl font-black tracking-[0.2em] font-mono text-[#0B2735] mt-1">{reiscodeGroep}</p>
                <p className="text-[10px] text-gray-500 mt-1 break-all">{reiscodeUrl}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <button type="button" onClick={() => void kopieerReiscode('code')} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 px-3 py-2 text-[11px] font-bold text-[#0B2735] cursor-pointer min-h-10">
                    {reiscodeGekopieerd === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {reiscodeGekopieerd === 'code' ? 'Gekopieerd' : 'Kopieer code'}
                  </button>
                  <button type="button" onClick={() => void kopieerReiscode('link')} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 px-3 py-2 text-[11px] font-bold text-[#0B2735] cursor-pointer min-h-10">
                    {reiscodeGekopieerd === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                    {reiscodeGekopieerd === 'link' ? 'Gekopieerd' : 'Kopieer link'}
                  </button>
                  <button type="button" onClick={deelReiscodeWhatsApp} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3 py-2 text-[11px] font-black text-white cursor-pointer min-h-10 shadow-sm">
                    <Phone className="w-3.5 h-3.5" /> Deel via WhatsApp
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200 p-4 space-y-2.5">
                <p className="text-xs font-black text-[#0B2735] flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#0B7A7B]" /> Bevestiging per e-mail</p>
                <p className="text-[10px] text-gray-500">Vul e-mailadressen van je reisgenoten in (gescheiden door komma's, max. 5). Zij ontvangen de reiscode en een directe link.</p>
                <textarea
                  rows={2}
                  value={reiscodeEmails}
                  onChange={(e) => setReiscodeEmails(e.target.value)}
                  placeholder="naam@voorbeeld.nl, partner@voorbeeld.nl"
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFB] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                />
                <input
                  type="email"
                  value={reiscodeOwnerEmail}
                  onChange={(e) => setReiscodeOwnerEmail(e.target.value)}
                  placeholder="Je eigen e-mail (optioneel, voor herstel als je de code kwijt bent)"
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFB] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                />
                <button
                  type="button"
                  disabled={reiscodeBezig}
                  onClick={() => void stuurReiscodeBevestigingen()}
                  className="w-full rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-black py-3 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {reiscodeBezig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {reiscodeBezig ? 'Bezig met versturen…' : 'Stuur bevestigingsmails'}
                </button>
                {reiscodeMelding && <p className="text-[11px] font-bold text-[#0B4455]">{reiscodeMelding}</p>}
                {reiscodeResultaten.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {reiscodeResultaten.map((r, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-gray-700 truncate">{r.email}</span>
                        <span className={`font-black ${r.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{r.ok ? '✓ verzonden' : `mislukt${r.fout ? ': ' + r.fout : ''}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-gray-500">
                E-mails worden server-side via Resend verstuurd. Bewaar de reiscode goed of laat hem naar je eigen e-mail sturen.
              </p>
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button type="button" onClick={() => setShowReiscodeModal(false)} className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer">Sluiten</button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: NOTITIES BEWERKEN                                       */}
      {/* ============================================================== */}
      {showNotesModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Persoonlijke notities</p>
                <h3 className="text-lg font-black">Reisnotities bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                rows={8}
                value={notitiesTekst}
                onChange={(e) => setNotitiesTekst(e.target.value)}
                placeholder="Typ hier je reisnotities..."
                className="w-full bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 text-xs font-medium text-[#0B2735] outline-none leading-relaxed resize-y focus:border-[#0B7A7B]"
              />
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowNotesModal(false);
                  setToast('Notities opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REX AANBEVELINGEN VOOR VANDAAG                          */}
      {/* ============================================================== */}
      {showRexAanbevelingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ReX Aanbevelingen</p>
                <h3 className="text-lg font-black">Tips voor {activeDay.dagNr}: {activeDay.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-gray-700">
              <div className="bg-[#E6F3F5] border border-teal-200 p-3.5 rounded-2xl space-y-1">
                <p className="font-extrabold text-[#0B7A7B] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> ReX Familie Tip
                </p>
                <p>
                  Maak onderweg een tussenstop bij het Setesdal Mineral Park! Ideaal voor kinderen om mineralen te zoeken en lekker te spelen aan het water.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735] flex items-center gap-2">
                  <PremiumDashboardIcon icon={Footprints} tone="teal" size="xs" /> Lunchplek langs het water
                </p>
                <p className="text-gray-500">
                  Bij kilometer 65 vind je een rustige picknickplaats direct aan het Kilefjord met houten bankjes en uitzicht op de beboste heuvels.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735] flex items-center gap-2">
                  <PremiumDashboardIcon icon={Car} tone="gold" size="xs" /> Goedkoop tanken voor vertrek
                </p>
                <p className="text-gray-500">
                  Trek in Evje je dieseltank vol bij de Uno-X pomp, langs de bergpassen liggen de brandstofprijzen vaak aanzienlijk hoger.
                </p>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="bg-[#0B7A7B] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Begrepen!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VOERTUIG EEN NAAM GEVEN                               */}
      {/* ============================================================== */}
      {showVoertuigModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-md w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Voertuig</p>
                <h3 className="text-lg font-black">Voertuig een naam geven</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                aria-label="Sluiten"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-[11px] leading-relaxed text-gray-500">
                Geef jullie camper, caravan of auto een herkenbare naam. Die naam zie je terug in het reisdashboard en in de reisgegevens.
              </p>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Naam</label>
                <input
                  autoFocus
                  value={voertuigNaamInput}
                  onChange={(e) => setVoertuigNaamInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveVoertuigNaam(); }}
                  placeholder="Bijv. Onze camper"
                  maxLength={60}
                  className="voertuig-naam-input mt-1 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition focus:border-[#D6A23A] focus:ring-2 focus:ring-[#D6A23A]/25"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveVoertuigNaam}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BOEKINGEN OVERZICHT - PREMIUM                         */}
      {/* ============================================================== */}
      {showBoekingenModal && (() => {
        const totaal = campingBoekingen.length;
        const gereserveerd = campingBoekingen.filter((c: any) => boekingenStatus[c.sleutel]).length;
        const bekendeKosten = campingBoekingen.reduce((som: number, c: any) => som + (Number(c.prijs) || 0), 0);
        return (
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
            <div className="bg-white rounded-2xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
              <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0E2931] via-[#0B2735] to-[#0E2931] text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] mb-0.5">Boekingsoverzicht</p>
                    <h3 className="text-xl font-black flex items-center gap-2">Campings &amp; boekingen <Sparkles className="w-4 h-4 text-[#D6A23A]" /></h3>
                    <p className="text-[11px] text-teal-100/80 mt-1">Status en prijsindicatie per camping uit jullie dagplanning.</p>
                  </div>
                  <button type="button" onClick={() => setShowBoekingenModal(false)} aria-label="Boekingen sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Gereserveerd</p>
                    <p className="text-base font-black">{gereserveerd}<span className="text-white/50 text-xs">/{totaal}</span></p>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Bekende campingkosten</p>
                    <p className="text-base font-black">€ {bekendeKosten.toFixed(0)}</p>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                    <p className="text-[9px] font-bold uppercase text-white/55">Dagbudget</p>
                    <p className="text-base font-black">{profiel?.budgetNiveau || '—'}</p>
                  </div>
                </div>
              </div>
              <div className="p-4 sm:p-5 space-y-3 max-h-[60vh] overflow-y-auto">
                {totaal === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">
                    Nog geen overnachtingen gekozen in de dagplanning.
                  </div>
                ) : (
                  campingBoekingen.map((c: any) => {
                    const gedaan = Boolean(boekingenStatus[c.sleutel]);
                    const badgeKleur = c.prijsLabel === 'Boven dagbudget' ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : c.prijsLabel === 'Voordelig' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : c.prijsLabel === 'Past binnen budget' ? 'bg-teal-50 text-[#0B7A7B] border-teal-200'
                      : 'bg-gray-50 text-gray-600 border-gray-200';
                    return (
                      <div key={c.sleutel} className={`rounded-2xl border p-3.5 transition ${gedaan ? 'border-emerald-200 bg-emerald-50/40' : 'border-gray-200 bg-white'}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 text-[#0B7A7B] flex items-center justify-center shrink-0"><Tent className="w-4 h-4" /></div>
                            <div className="min-w-0">
                              <p className="font-black text-sm text-[#0B2735] truncate">{c.naam}</p>
                              <p className="text-[10px] font-semibold text-gray-500">{c.dagLabel}{c.datum ? ` · ${c.datum}` : ''}{c.plaats ? ` · ${c.plaats}` : ''}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span className="text-[11px] font-black text-[#0B2735]">{c.prijs != null ? `€ ${c.prijs.toFixed(2).replace('.', ',')} / nacht` : 'Prijs onbekend'}</span>
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${badgeKleur}`}>{c.prijsLabel}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBoekingenStatus((prev) => ({ ...prev, [c.sleutel]: !prev[c.sleutel] }))}
                            aria-pressed={gedaan}
                            className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-2 rounded-xl border transition cursor-pointer min-h-10 ${gedaan ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-gray-200 text-[#0B2735] hover:border-[#0B7A7B]'}`}
                          >
                            <Check className="w-3.5 h-3.5" /> {gedaan ? 'Gereserveerd' : 'Markeer'}
                          </button>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#0B2735] hover:bg-[#0B4455] text-white px-3 py-2 rounded-xl">
                            <ExternalLink className="w-3.5 h-3.5" /> Bekijk / boek camping
                          </a>
                          <a href={`https://www.google.com/search?q=${encodeURIComponent(c.naam + ' prijs vergelijken camping')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-gray-100 hover:bg-gray-200 text-[#0B2735] px-3 py-2 rounded-xl">
                            <Search className="w-3.5 h-3.5" /> Prijs vergelijken
                          </a>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-500">
                Boekingsstatus wordt lokaal op dit apparaat opgeslagen. Prijzen zijn indicatief; check altijd de actuele prijs bij de camping.
              </div>
            </div>
          </div>
        );
      })()}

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

      {/* ============================================================== */}
      {/* MODAL: BUDGET & KOSTEN SPLITSER                                 */}
      {/* ============================================================== */}
      {showBudgetSplitser && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0B2735] via-[#0B3445] to-[#0B2735] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 border border-white/15 text-[#E9C16F]">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-extrabold tracking-[0.16em] text-[#E9C16F]">Reisbudget &amp; kosten</p>
                  <h3 className="text-lg font-black leading-tight">Budget &amp; kosten splitser</h3>
                </div>
              </div>
              <button type="button" onClick={() => setShowBudgetSplitser(false)} aria-label="Budget sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
            </div>

            <div className="p-4 sm:p-5 space-y-5 max-h-[75vh] overflow-y-auto">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3.5 space-y-2.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Totaalbudget</p>
                      <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 focus-within:border-[#0B7A7B]">
                        <span className="text-xs font-black text-gray-500">€</span>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          value={reisbudget.totaalBudget ?? ''}
                          onChange={(e) => updateReisbudget({ ...reisbudget, totaalBudget: e.target.value === '' ? null : Number(e.target.value) })}
                          placeholder="Bijv. 1500"
                          className="w-full bg-transparent text-sm font-black text-[#0B2735] outline-none"
                        />
                      </div>
                      {reisbudget.totaalBudget ? (
                        <div className="space-y-1.5">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                            <div
                              className={`h-full rounded-full transition-all ${reisbudgetSamenvatting.totaalUitgegeven > reisbudget.totaalBudget ? 'bg-rose-500' : 'bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A]'}`}
                              style={{ width: `${Math.min(100, (reisbudgetSamenvatting.totaalUitgegeven / reisbudget.totaalBudget) * 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] font-bold text-gray-600">
                            <span>Uitgegeven: € {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</span>
                            <span className={reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'text-rose-600' : 'text-[#0B7A7B]'}>
                              {reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'Over: ' : 'Resterend: '}€ {Math.abs(reisbudgetSamenvatting.resterend ?? 0).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[10px] text-gray-500 font-semibold">Optioneel: stel een totaalbudget in om je besteding te volgen.</p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-gray-200 bg-[#F8FAFB] p-3.5 space-y-2.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Deelnemers</p>
                      <div className="flex flex-wrap gap-1.5 min-h-6">
                        {reisbudget.deelnemers.map((naam: string) => (
                          <span key={naam} className="inline-flex items-center gap-1.5 rounded-full border border-[#0B7A7B]/25 bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#0B2735]">
                            {naam}
                            <button type="button" onClick={() => verwijderDeelnemer(naam)} aria-label={`${naam} verwijderen`} className="text-gray-400 hover:text-rose-600 cursor-pointer">×</button>
                          </span>
                        ))}
                        {reisbudget.deelnemers.length === 0 && <span className="text-[10px] text-gray-500 font-semibold">Nog geen deelnemers toegevoegd.</span>}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={nieuweDeelnemer}
                          onChange={(e) => setNieuweDeelnemer(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); voegDeelnemerToe(); } }}
                          placeholder="Naam toevoegen…"
                          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                        />
                        <button type="button" onClick={voegDeelnemerToe} disabled={!nieuweDeelnemer.trim()} className="inline-flex items-center gap-1 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-[10px] font-extrabold px-3 py-2 disabled:opacity-40 cursor-pointer transition">
                          <Plus className="w-3 h-3" /> Toevoegen
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gray-200 p-3.5 space-y-3">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Kosten toevoegen</p>
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        value={kostOmschrijving}
                        onChange={(e) => setKostOmschrijving(e.target.value)}
                        placeholder="Omschrijving (bijv. camping, brandstof, diner)"
                        className="sm:col-span-4 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={kostBedrag}
                        onChange={(e) => setKostBedrag(e.target.value)}
                        placeholder="Bedrag €"
                        className="sm:col-span-2 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      />
                      <select
                        value={kostCategorie}
                        onChange={(e) => setKostCategorie(e.target.value as ReisbudgetCategorie)}
                        className="sm:col-span-3 rounded-xl border border-gray-200 bg-white px-2 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                      >
                        {REISBUDGET_CATEGORIEEN.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                      <select
                        value={kostBetaaldDoor || reisbudget.deelnemers[0] || ''}
                        onChange={(e) => setKostBetaaldDoor(e.target.value)}
                        className="sm:col-span-3 rounded-xl border border-gray-200 bg-white px-2 py-2 text-[11px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                        disabled={reisbudget.deelnemers.length === 0}
                      >
                        {reisbudget.deelnemers.length === 0 && <option value="">Geen deelnemers</option>}
                        {reisbudget.deelnemers.map((naam: string) => <option key={naam} value={naam}>{naam} betaalde</option>)}
                      </select>
                    </div>
                    {reisbudget.deelnemers.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold text-gray-500">Gedeeld met <span className="font-semibold text-gray-400">(standaard iedereen)</span></p>
                        <div className="flex flex-wrap gap-1.5">
                          {reisbudget.deelnemers.map((naam: string) => {
                            const actief = kostGedeeldMet.includes(naam);
                            return (
                              <button
                                key={naam}
                                type="button"
                                onClick={() => setKostGedeeldMet((prev) => actief ? prev.filter((n) => n !== naam) : [...prev, naam])}
                                className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${actief ? 'border-transparent bg-[#0B2735] text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-[#0B7A7B]'}`}
                              >
                                {naam}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={voegKostToe}
                      disabled={reisbudget.deelnemers.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6A23A] to-[#E9C16F] hover:brightness-105 text-[#0B2735] font-black text-[11px] px-3.5 py-2 shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> Kosten toevoegen
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Kosten ({reisbudget.kosten.length})</p>
                      <p className="text-[11px] font-black text-[#0B2735]">Totaal € {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</p>
                    </div>
                    {reisbudget.kosten.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-gray-200 bg-[#F8FAFB] p-4 text-center text-[11px] font-semibold text-gray-500">
                        Voeg jullie eerste kostenpost toe om de verdeling te berekenen.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {reisbudget.kosten.map((kost: any) => (
                          <div key={kost.id} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-extrabold text-[#0B2735]">{kost.omschrijving}</p>
                              <p className="truncate text-[9px] font-semibold text-gray-500">
                                {REISBUDGET_CATEGORIEEN.find((c) => c.id === kost.categorie)?.label || 'Overig'} · betaald door {kost.betaaldDoor} · gedeeld met {(kost.gedeeldMet?.length ? kost.gedeeldMet : reisbudget.deelnemers).join(', ')}
                              </p>
                            </div>
                            <span className="shrink-0 text-[11px] font-black text-[#0B2735]">€ {Number(kost.bedrag).toFixed(2).replace('.', ',')}</span>
                            <button type="button" onClick={() => verwijderKost(kost.id)} aria-label={`${kost.omschrijving} verwijderen`} className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer transition">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-[#F6FBFB] to-[#FFFDF8] p-3.5 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B]">Wie betaalt wie?</p>
                    {reisbudgetSamenvatting.overdrachten.length === 0 ? (
                      <p className="text-[11px] font-semibold text-gray-600">
                        {reisbudget.kosten.length === 0 ? 'Voeg kosten toe om de verrekening te zien.' : 'Iedereen is quitte — er hoeft niets verrekend te worden.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {reisbudgetSamenvatting.overdrachten.map((o: any, idx: number) => (
                          <div key={`${o.van}-${o.naar}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-[#0B7A7B]/15 bg-white px-3 py-2 text-[11px]">
                            <span className="min-w-0 truncate font-semibold text-[#0B2735]">
                              <strong>{o.van}</strong> betaalt <strong>{o.naar}</strong>
                            </span>
                            <span className="shrink-0 font-black text-[#0B7A7B]">€ {o.bedrag.toFixed(2).replace('.', ',')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {reisbudgetSamenvatting.saldi.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {reisbudgetSamenvatting.saldi.map((s: any) => (
                          <span key={s.naam} className={`rounded-full border px-2.5 py-1 text-[9px] font-extrabold ${s.saldo >= 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                            {s.naam}: {s.saldo >= 0 ? '+' : '−'} € {Math.abs(s.saldo).toFixed(2).replace('.', ',')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-500">
              Budget en kosten worden opgeslagen in de reis en meegenomen in gedeelde reizen. Bedragen in euro.
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
