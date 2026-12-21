'use client';

import React, { useRef, useEffect, useState } from 'react';
import {
  abonneerOpDeelUpdates,
  getClientId,
  broadcastKalenderMaand,
  broadcastTypt,
  broadcastScroll,
  type DeelWaarschuwing,
  type DeelChatBericht,
  type DeelChatWaarschuwing,
  type DeelBelSignalering,
  type DeelKalenderMaand,
  type DeelTyptSignalering,
} from '@/lib/realtime-reisplannen';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { parseISO, format } from 'date-fns';
import { nl } from 'date-fns/locale';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import LiveReisOverzicht from './live-reis-overzicht';
import type { JourneyData, JourneyEditSection, JourneyStop } from './rex-live-journey';
import { fetchDestinationImage, fallbackImage, IMAGE_MAP } from './destination-images';
import {
  meerlandenWaarschuwingen,
  controleerLandenCombinatie,
  kanLandToevoegen,
  landReisgebied,
  heeftEchtTeWeinigNachten,
  LAND_CENTRA,
} from '@/lib/landgrenzen';

const ReXLiveJourney = dynamic(() => import('./rex-live-journey'), { ssr: false });
import {
  Home,
  User,
  Users,
  Calendar,
  Gauge,
  Van,
  Sparkles,
  Loader2,
  Route,
  AlertCircle,
  Globe,
  MapPin,
  Search,
  Check,
  CheckCircle2,
  TreePine,
  Building2,
  Waves,
  Zap,
  Info,
  Gift,
  ChevronRight,
  ChevronDown,
  Star,
  Lightbulb,
  AlertTriangle,
  Car,
  Sun,
  PawPrint,
  Truck,
  Plane,
  Fuel,
  Settings,
  CheckCircle,
  ExternalLink,
  Map,
  Heart,
  Shield,
  Share2,
  Plus,
  Minus,
  Lock,
  Tent,
  BedDouble,
  Repeat2,
} from 'lucide-react';

// Verberg de betaalde huuropties (camper/caravan via RoadXplorer) via een
// Vercel env-parameter. Standaard zichtbaar; zet NEXT_PUBLIC_HUUR_OPTIES_ZICHTBAAR
// op 'false' (of '0'/'nee'/'off') om ze te verbergen.
const HUUR_OPTIES_ZICHTBAAR = !['false', '0', 'nee', 'off', 'hidden', 'uit'].includes(
  String(process.env.NEXT_PUBLIC_HUUR_OPTIES_ZICHTBAAR ?? '').trim().toLowerCase()
);

// Houdt per gedeelde reis/sessie bij of de ReX-intro al gestart/klaar is.
// Zo kan een pen-overname (of remount) de intro nooit opnieuw afspelen, terwijl
// React StrictMode in dev de animatie wel netjes opnieuw kan starten.
const introGestartPerSessie = new globalThis.Map<string, 'bezig' | 'klaar'>();

function selectieKaartClass(actief: boolean, uitlijning = 'text-left'): string {
  return `rounded-xl border ${uitlijning} transition-all duration-200 cursor-pointer ${
    actief
      ? 'border-[#D6A637] bg-[#0B2735] text-white shadow-[0_10px_24px_-14px_rgba(11,39,53,0.7)]'
      : 'border-gray-200 bg-white text-[#0B2735] hover:border-[#0B7A7B]/50 hover:bg-[#F8FAFB]'
  }`;
}

type CampingStrategie = 'alles' | 'mix' | 'afwisselend';
type AndereAccommodatieType = 'hotel' | 'bnb' | 'vakantiehuis';

const CAMPING_STRATEGIE_OPTIES: { id: CampingStrategie; titel: string; beschrijving: string; Icon: typeof Tent }[] = [
  { id: 'alles', titel: 'Alle nachten op een camping', beschrijving: 'Elke overnachtingsdag (behalve de terugreis) een camping.', Icon: Tent },
  { id: 'mix', titel: 'Evenwichtige mix van campings en andere accommodaties', beschrijving: 'ReX bepaalt de verdeling op basis van jullie route en sfeer.', Icon: Sparkles },
  { id: 'afwisselend', titel: 'Afwisselen tussen camping en andere accommodaties', beschrijving: 'Kies zelf op welke dagen jullie op een camping willen.', Icon: Repeat2 },
];

const ANDERE_ACCOMMODATIE_OPTIES: { id: AndereAccommodatieType; label: string; Icon: typeof Home }[] = [
  { id: 'hotel', label: 'Hotels', Icon: Building2 },
  { id: 'bnb', label: 'B&B', Icon: BedDouble },
  { id: 'vakantiehuis', label: 'Vakantiehuizen', Icon: Home },
];

const ANDERE_ACCOMMODATIE_LABELS: Record<AndereAccommodatieType, string> = {
  hotel: 'hotels',
  bnb: 'B&B',
  vakantiehuis: 'vakantiehuizen',
};

function normaleerAndereAccommodaties(value: unknown): AndereAccommodatieType[] {
  if (!Array.isArray(value)) return [];
  const geldig = value.filter((item): item is AndereAccommodatieType => item === 'hotel' || item === 'bnb' || item === 'vakantiehuis');
  return Array.from(new Set(geldig));
}

function normaleerCampingDagen(value: unknown, maxDagen: number): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(
    value
      .map((dag) => Number(dag))
      .filter((dag) => Number.isInteger(dag) && dag >= 1 && dag <= maxDagen)
  )).sort((a, b) => a - b);
}

function selectieIcoonClass(actief: boolean, extra: string): string {
  return `flex shrink-0 items-center justify-center rounded-lg ring-1 transition ${extra} ${
    actief
      ? 'bg-gradient-to-br from-[#F1C96B] to-[#B8862B] text-[#0B2735] ring-white/20 shadow-[0_4px_12px_-4px_rgba(214,166,55,0.8)]'
      : 'bg-gradient-to-br from-[#0B7A7B] to-[#0B4455] text-white ring-black/5 shadow-[0_4px_12px_-6px_rgba(11,122,123,0.7)]'
  }`;
}

function bevestigKnopClass(): string {
  return 'w-full rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] px-4 py-3.5 text-xs font-black tracking-wide text-[#0B2735] ring-1 ring-[#B8862B]/30 shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-300 hover:brightness-105 active:scale-[0.99] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100';
}

const PREMIUM_SELECT_CLASS = 'chatwizard-select w-full appearance-none rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] px-4 py-2.5 pr-10 text-xs font-extrabold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors duration-200 focus:border-[#0B7A7B]/50 cursor-pointer';
const PREMIUM_PANE_CLASS = 'rounded-2xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-white to-[#F5FBFA] shadow-[0_14px_36px_-26px_rgba(11,39,53,0.45)]';
const PREMIUM_FIELD_CLASS = 'w-full rounded-2xl border border-[#0B2735]/10 bg-white px-4 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition-colors duration-200 placeholder:text-gray-400 focus:border-[#0B7A7B]/50';
const PREMIUM_LABEL_CLASS = 'mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]/80';

function AantalStapper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
  beschrijving,
  verplichtPositief = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
  beschrijving?: string;
  /** Alleen voor velden zoals max rij-uren waar 0 niet geldig is. */
  verplichtPositief?: boolean;
}) {
  const ruwe = Number(value);
  const geldig = Number.isFinite(ruwe) && (verplichtPositief ? ruwe > 0 : ruwe >= min);
  const basis = Number.isFinite(ruwe) ? ruwe : min;
  const veilig = Math.min(max, Math.max(min, basis));
  const dec = () => {
    const start = geldig ? veilig : min;
    onChange(Math.min(max, Math.max(min, Number((start - step).toFixed(2)))));
  };
  const inc = () => {
    if (!geldig) {
      onChange(verplichtPositief ? Math.max(min, step) : Math.min(max, Math.max(min, 0)));
      return;
    }
    onChange(Math.min(max, Number((veilig + step).toFixed(2))));
  };
  const procent = max > min ? ((geldig ? veilig : min) - min) / (max - min) * 100 : 0;
  const weergave = !Number.isFinite(ruwe)
    ? '0'
    : (Number.isInteger(basis) ? String(basis) : basis.toFixed(1).replace('.', ','));
  return (
    <div className={`p-3.5 ${PREMIUM_PANE_CLASS}`}>
      <label className={PREMIUM_LABEL_CLASS}>{label}</label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`${label} verlagen`}
          disabled={!geldig || veilig <= min}
          onClick={dec}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-white border border-gray-200 text-[#0B2735] shadow-sm active:scale-95 transition flex items-center justify-center disabled:opacity-35 disabled:cursor-default cursor-pointer touch-manipulation"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <span className="text-lg sm:text-xl font-black leading-none text-[#0B2735]">{weergave}</span>
          {suffix && <span className="ml-1 text-[10px] font-bold text-gray-500">{suffix}</span>}
        </div>
        <button
          type="button"
          aria-label={`${label} verhogen`}
          disabled={geldig && veilig >= max}
          onClick={inc}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#0B2735] border border-[#0B2735] text-[#E9C16F] shadow-[0_8px_18px_-10px_rgba(11,39,53,0.8)] active:scale-95 transition flex items-center justify-center disabled:opacity-35 disabled:cursor-default cursor-pointer touch-manipulation"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="mt-2.5 h-1.5 w-full rounded-full bg-gray-200 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A] transition-all duration-200" style={{ width: `${procent}%` }} />
      </div>
      {beschrijving && <p className="mt-1.5 text-[10px] font-semibold text-[#0B7A7B]">{beschrijving}</p>}
    </div>
  );
}

interface ChatWizardProps {
  berichten: any[];
  setBerichten: React.Dispatch<React.SetStateAction<any[]>>;
  rexTypt: boolean;
  setRexTypt: (val: boolean) => void;
  stap: string;
  setStap: (stap: any) => void;
  returnToStap: string;
  setReturnToStap: (stap: any) => void;
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  voertuigenLaden: boolean;
  intelligenteVoertuigen: any[];
  genereerVolledigeDagPlanning: (onStart?: () => void) => Promise<void>;
  displayVertrek: string;
  displayBestemming: string;
  onDeelReis?: () => void;
  deelcodeWaarde?: string;
  onDeelcodeChange?: (waarde: string) => void;
  onDeelcodeOpen?: () => void;
  toonDeelcodeInvoer?: boolean;
  skipIntro?: boolean;
  introTekst?: string;
  /** Stap bevestigen naar server (penhouder). Retour wordt niet meer gebruikt: het pen-model beslist, geen conflictmelding. */
  onBevestigStap?: (stapSleutel: string, profiel?: any) => Promise<any>;
  /** Generatiestatus uit gedeelde plan (_generation + quorum). */
  generationInfo?: any | null;
  generationError?: string | null;
  /** Of we in gedeelde modus draaien. */
  isSharedMode?: boolean;
  /** Rol van de huidige deelnemer ('edit'|'view'). */
  shareRole?: 'edit' | 'view';
  /** Pen-model: stuurt deze deelnemer nu? (alleen relevant in gedeelde modus) */
  isPenHolder?: boolean;
  /** Naam van de huidige penhouder (voor de viewer-hint). */
  penHolderNaam?: string | null;
  /** Pen-model: ReX typt nu bij de penhouder (viewer ziet de typindicator). */
  penHolderTypt?: boolean;
  /** Pen overnemen op klik/typ in de wizard (steal-on-click). */
  onNeemPen?: () => void | Promise<unknown>;
  /** Laatst-bevestigde-markeringen per stap uit het gedeelde plan (_stepConfirmations). */
  stapBevestigingen?: any | null;
  /** Naam van de huidige gebruiker (voor persoonlijke begroeting in ReX-tekst). */
  eigenNaam?: string;
  /** Token van de gedeelde reis (voor kalendermaand-broadcasts). */
  sharedToken?: string | null;
  /** Stuurt een kalendermaand-wijziging naar alle andere tabs. */
  broadcastKalenderMaand?: (token: string, maand: Date) => Promise<void>;
  /** Stuurt een scroll-wijziging naar alle andere tabs. */
  broadcastScroll?: (token: string, scrollTop: number, maxScroll: number) => Promise<void>;
  /** Stuurt een interactie (klik, stap-wijziging, panel) naar alle andere tabs. */
  broadcastInteractie?: (token: string, interactieNaam: string, waarde: any) => Promise<void>;
  /** Zichtbare kalendermaand (gesynchroniseerd met andere deelnemers). */
  visibleMonth?: Date | null;
  /** Stelt de zichtbare kalendermaand in (bij ontvangst van andere deelnemer). */
  setVisibleMonth?: (maand: Date | null) => void;
  /** Remote scroll-top ontvangen van de penhouder (alleen penhouder stuurt). */
  remoteScrollTop?: number | null;
  /** Incrementele typ-tekst ontvangen van de andere tab (live typ-animatie). */
  remoteTyptTekst?: string;
  /** ReX typt remote (ontvangen via typt_wijziging broadcast). */
  rexTyptRemote?: boolean;
}

type CoordinateValue = number | string;

interface RouteCoordinateSource {
  lat?: CoordinateValue;
  lng?: CoordinateValue;
  lon?: CoordinateValue;
  latitude?: CoordinateValue;
  longitude?: CoordinateValue;
  coords?: { lat?: CoordinateValue; lng?: CoordinateValue } | [CoordinateValue, CoordinateValue];
}

interface PlannedDay extends RouteCoordinateSource {
  eindpunt?: string;
  titel?: string;
  foto?: string;
  rijAfstandKm?: number;
  rijUren?: number;
}

interface PlannedHighlight extends RouteCoordinateSource {
  id?: string;
  naam?: string;
  foto?: string;
  aanbevolenDag?: number | string;
}

function createFlyDriveRoundTripPreview(origin: [number, number], totalNights: number | null): [number, number][] {
  const [longitude, latitude] = origin;
  const latitudeRadius = Math.min(1.8, Math.max(0.45, 0.25 + (totalNights ?? 7) * 0.1));
  const longitudeRadius = latitudeRadius / Math.max(Math.cos(latitude * Math.PI / 180), 0.35);
  const route: [number, number][] = [[longitude, latitude]];

  for (let index = 0; index <= 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2;
    const radiusVariation = 1 + 0.05 * Math.sin(angle * 3) + 0.025 * Math.cos(angle * 5);
    route.push([
      Math.max(-179.5, Math.min(179.5, longitude + Math.cos(angle) * longitudeRadius * radiusVariation)),
      Math.max(-84.5, Math.min(84.5, latitude + Math.sin(angle) * latitudeRadius * radiusVariation)),
    ]);
  }

  route.push([longitude, latitude]);
  return route;
}

function zonderMatchPunten(tekst: string): string {
  return tekst.replace(/\s*\(\s*[+-]?\d+(?:[.,]\d+)?\s*\)/g, '');
}

async function geocodeLocatie(locatie: string, wereldwijd = false): Promise<{ lat: number; lng: number; countryCode?: string } | null> {
  if (!locatie || locatie.trim().length === 0) return null;
  const countryFilter = wereldwijd ? '' : '&countrycodes=nl,be,de,fr,at,ch,it,es,pt,dk,no,se,fi,pl,cz,hr,si,sk,hu,ro,bg,gr,ee,lv,lt,ie,gb';
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(locatie)}&limit=1${countryFilter}`);
    if (!response.ok) {
      console.warn(`Geocoding failed (HTTP ${response.status}).`);
      return null;
    }
    const data = await response.json();
    if (!Array.isArray(data) || !data[0]) return null;
    const lat = Number(data[0].lat);
    const lng = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    const countryCode = typeof data[0].address?.country_code === 'string'
      ? data[0].address.country_code.toUpperCase()
      : undefined;
    return { lat, lng, countryCode };
  } catch (error) {
    console.warn('Geocoding failed:', error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

export const WORLD_DESTINATIONS = [
  // Europa — rijvakantie met eigen of gehuurde voertuig
  { code: 'NO', naam: 'Noorwegen', regio: 'Europa', flyDrive: false },
  { code: 'FR', naam: 'Frankrijk', regio: 'Europa', flyDrive: false },
  { code: 'IT', naam: 'Italië', regio: 'Europa', flyDrive: false },
  { code: 'ES', naam: 'Spanje', regio: 'Europa', flyDrive: false },
  { code: 'AT', naam: 'Oostenrijk', regio: 'Europa', flyDrive: false },
  { code: 'DE', naam: 'Duitsland', regio: 'Europa', flyDrive: false },
  { code: 'CH', naam: 'Zwitserland', regio: 'Europa', flyDrive: false },
  { code: 'HR', naam: 'Kroatië', regio: 'Europa', flyDrive: false },
  { code: 'SE', naam: 'Zweden', regio: 'Europa', flyDrive: false },
  { code: 'DK', naam: 'Denemarken', regio: 'Europa', flyDrive: false },
  { code: 'PT', naam: 'Portugal', regio: 'Europa', flyDrive: false },
  { code: 'BE', naam: 'België', regio: 'Europa', flyDrive: false },
  { code: 'FI', naam: 'Finland', regio: 'Europa', flyDrive: false },
  { code: 'IS', naam: 'IJsland', regio: 'Europa', flyDrive: true },
  { code: 'IE', naam: 'Ierland', regio: 'Europa', flyDrive: true },
  { code: 'PL', naam: 'Polen', regio: 'Europa', flyDrive: false },
  { code: 'CZ', naam: 'Tsjechië', regio: 'Europa', flyDrive: false },
  { code: 'HU', naam: 'Hongarije', regio: 'Europa', flyDrive: false },
  { code: 'GR', naam: 'Griekenland', regio: 'Europa', flyDrive: false },
  { code: 'TR', naam: 'Turkije', regio: 'Europa', flyDrive: false },

  // Noord-Amerika — Fly & Drive: vlieg, huur voertuig ter plekke
  { code: 'CA', naam: 'Canada', regio: 'Noord-Amerika', flyDrive: true },
  { code: 'US', naam: 'Verenigde Staten', regio: 'Noord-Amerika', flyDrive: true },

  // Zuid-Amerika — Fly & Drive
  { code: 'BR', naam: 'Brazilië', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'AR', naam: 'Argentinië', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CL', naam: 'Chili', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'PE', naam: 'Peru', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CO', naam: 'Colombia', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'EC', naam: 'Ecuador', regio: 'Zuid-Amerika', flyDrive: true },

  // Oceanië — Fly & Drive
  { code: 'AU', naam: 'Australië', regio: 'Oceanië', flyDrive: true },
  { code: 'NZ', naam: 'Nieuw-Zeeland', regio: 'Oceanië', flyDrive: true },

  // Afrika — Fly & Drive
  { code: 'ZA', naam: 'Zuid-Afrika', regio: 'Afrika', flyDrive: true },
  { code: 'NA', naam: 'Namibië', regio: 'Afrika', flyDrive: true },
  { code: 'MA', naam: 'Marokko', regio: 'Afrika', flyDrive: true },
  { code: 'EG', naam: 'Egypte', regio: 'Afrika', flyDrive: true },
  { code: 'KE', naam: 'Kenia', regio: 'Afrika', flyDrive: true },
  { code: 'TZ', naam: 'Tanzania', regio: 'Afrika', flyDrive: true },
  { code: 'BW', naam: 'Botswana', regio: 'Afrika', flyDrive: true },
  { code: 'MW', naam: 'Malawi', regio: 'Afrika', flyDrive: true },

  // Azië — Fly & Drive
  { code: 'TH', naam: 'Thailand', regio: 'Azië', flyDrive: true },
  { code: 'JP', naam: 'Japan', regio: 'Azië', flyDrive: true },
  { code: 'IN', naam: 'India', regio: 'Azië', flyDrive: true },
  { code: 'VN', naam: 'Vietnam', regio: 'Azië', flyDrive: true },
  { code: 'ID', naam: 'Indonesië', regio: 'Azië', flyDrive: true },
  { code: 'MY', naam: 'Maleisië', regio: 'Azië', flyDrive: true },
  { code: 'LK', naam: 'Sri Lanka', regio: 'Azië', flyDrive: true },
  { code: 'NP', naam: 'Nepal', regio: 'Azië', flyDrive: true },
];

const REGIO_LABELS: Record<string, string> = {
  Europa: 'Europa',
  'Noord-Amerika': 'Noord-Amerika',
  'Zuid-Amerika': 'Zuid-Amerika',
  Oceanië: 'Oceanië',
  Afrika: 'Afrika',
  Azië: 'Azië',
};

const POPULAIRE_LANDEN = ['Noorwegen', 'Frankrijk', 'Italië', 'Spanje', 'Oostenrijk', 'Duitsland', 'Zwitserland', 'Kroatië', 'Zweden', 'Denemarken', 'Portugal', 'Canada', 'Verenigde Staten', 'Australië', 'Nieuw-Zeeland', 'Zuid-Afrika', 'Thailand', 'Japan', 'IJsland', 'Ierland'];


const SFEER_OPTIES = [
  { id: 'Natuur & Rust', label: 'Natuur & Rust', icoon: TreePine, desc: 'Bergen, bossen, meren en vrije natuur' },
  { id: 'Steden & Cultuur', label: 'Steden & Cultuur', icoon: Building2, desc: 'Historische stadjes, pleinen en musea' },
  { id: 'Kust & Stranden', label: 'Kust & Stranden', icoon: Waves, desc: 'Kustwegen, strandcampings en zonsondergangen' },
  { id: 'Avontuur & Hikes', label: 'Avontuur & Hikes', icoon: Zap, desc: 'Bergpassen, uitdagende wandelingen en outdoor' },
];

const INTERESSE_OPTIES = [
  'Watervallen', 'Uitzichtpunten', 'Meren & fjorden', 'Wandelen & trails',
  'Historische steden', 'Musea & cultuur', 'Lokaal eten & drinken', 'Kindvriendelijke stops',
  'Wildlife & natuur', 'Stranden', 'Rustdagen op camping', 'Fotogenieke plekken',
];

const HUUR_VOERTUIG_LUXE_OPTIES = [
  { label: 'Zelfvoorzienend', beschrijving: 'Veel eigen voorzieningen aan boord' },
  { label: 'Luxe', beschrijving: 'Extra comfort en hoogwaardige uitrusting' },
  { label: 'Basic', beschrijving: 'Praktisch en eenvoudig ingericht' },
  { label: 'Offgrid', beschrijving: 'Zo onafhankelijk mogelijk van aansluitingen' },
];

const GEZELSCHAP_OPTIES = [
  { id: 'Solo', label: 'Solo', desc: 'Alleen op reis', icoon: User },
  { id: 'Stel', label: 'Stel', desc: 'Twee samen', icoon: Users },
  { id: 'Gezin', label: 'Gezin', desc: 'Met kinderen', icoon: Users },
  { id: 'Persoonlijk', label: 'Cadeau-reis', desc: 'Voor iemand anders', icoon: Gift },
];

export default function ChatWizard({
  berichten,
  setBerichten,
  rexTypt,
  setRexTypt,
  stap,
  setStap,
  returnToStap,
  setReturnToStap,
  profiel,
  setProfiel,
  voertuigenLaden,
  intelligenteVoertuigen,
  genereerVolledigeDagPlanning,
  displayVertrek,
  displayBestemming,
  onDeelReis,
  deelcodeWaarde,
  onDeelcodeChange,
  onDeelcodeOpen,
  toonDeelcodeInvoer,
  skipIntro,
  introTekst,
  onBevestigStap,
  generationInfo,
  generationError = null,
  isSharedMode,
  shareRole,
  isPenHolder = true,
  penHolderNaam,
  penHolderTypt,
  onNeemPen,
  stapBevestigingen,
  sharedToken,
  broadcastKalenderMaand,
  broadcastScroll,
  broadcastInteractie,
  visibleMonth,
  setVisibleMonth,
  eigenNaam,
  remoteTyptTekst,
  rexTyptRemote,
}: ChatWizardProps) {
  const chatEindeRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [isPlanningGenereren, setIsPlanningGenereren] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const reviewHeropenenRef = useRef(false);
  const directNaarReviewRef = useRef(false);
  const tempoBevestigdRef = useRef(false);
  const [tempoWachtOpRex, setTempoWachtOpRex] = useState(false);
  useEffect(() => {
    if (stap === 'tempo_budget') {
      tempoBevestigdRef.current = false;
      setTempoWachtOpRex(false);
    }
  }, [stap]);
  const [meerlandenAkkoord, setMeerlandenAkkoord] = useState(false);
  const landenSanitatieRef = useRef('');
  const meerlandenAkkoordSleutel = `${(profiel.multiCountryLijst || []).join('|')}::${profiel.totaalNachten || 0}::${profiel.startDatum || ''}::${profiel.eindDatum || ''}::${profiel.datumsFlexibel ? 'f' : 'v'}`;
  const meerlandenAkkoordSleutelRef = useRef(meerlandenAkkoordSleutel);
  useEffect(() => {
    if (meerlandenAkkoordSleutelRef.current !== meerlandenAkkoordSleutel) {
      meerlandenAkkoordSleutelRef.current = meerlandenAkkoordSleutel;
      setMeerlandenAkkoord(false);
    }
  }, [meerlandenAkkoordSleutel]);
  // Het fullscreen "live reisverslag" (ReXLiveJourney) verschijnt pas zodra
  // iedereen heeft bevestigd en de generatie echt loopt (status 'generating').
  const toonGeneratieScherm = Boolean(isPlanningGenereren || (isSharedMode && generationInfo?.status === 'generating') || generationError);
  const eigenGeneratieNaam = (eigenNaam || '').trim();
  const eigenGeneratieBevestigd = Boolean(
    isSharedMode
    && eigenGeneratieNaam
    && Array.isArray(generationInfo?.confirmedBy)
    && generationInfo.confirmedBy.includes(eigenGeneratieNaam)
  );
  const wachtOpGeneratieBevestiging = Boolean(
    isSharedMode
    && eigenGeneratieBevestigd
    && !generationInfo?.quorumComplete
    && generationInfo?.status !== 'generating'
    && generationInfo?.status !== 'done'
  );
  const [bestemmingBezig, setBestemmingBezig] = useState(false);
  const bestemmingBezigRef = useRef(false);
  // Reisstijl is een gedeelde keuze (profielveld, zit in KEUZE_VELDEN): direct
  // uit profiel afleiden en bij klikken meteen wegschrijven, zodat penhouder
  // én viewer live dezelfde stand zien. Lokale state syncde nooit mee.
  const reisStijl = (profiel as any).reisStijl as 'rijvakantie' | 'fly_drive' | undefined;
  const setReisStijl = (stijl: 'rijvakantie' | 'fly_drive') => setProfiel((p: any) => ({ ...p, reisStijl: stijl }));
  const campingStrategieRaw = (profiel as any).campingStrategie;
  const campingStrategie: CampingStrategie | undefined = campingStrategieRaw === 'alles' || campingStrategieRaw === 'mix' || campingStrategieRaw === 'afwisselend'
    ? campingStrategieRaw
    : undefined;
  const overnachtingsDagen = Math.max(1, (Number((profiel as any).totaalNachten) || 7) - 1);
  const andereAccommodaties = normaleerAndereAccommodaties((profiel as any).andereAccommodaties);
  const campingSpecifiekeDagen = normaleerCampingDagen((profiel as any).campingSpecifiekeDagen, overnachtingsDagen);

  const kiesCampingStrategie = (strategie: CampingStrategie) => {
    setProfiel((p: any) => ({
      ...p,
      campingStrategie: strategie,
      campingOvernachtingen: true,
      ...(strategie === 'alles'
        ? {
            campingSpecifiekeDagen: [],
            andereAccommodaties: [],
            hotelOvernachtingen: false,
            hotelComfortNiveau: '',
          }
        : {
            hotelOvernachtingen: normaleerAndereAccommodaties(p.andereAccommodaties).length > 0,
            ...(strategie === 'mix' ? { campingSpecifiekeDagen: [] } : {}),
          }),
    }));
  };

  const toggleAndereAccommodatie = (type: AndereAccommodatieType) => {
    setProfiel((p: any) => {
      const huidig = normaleerAndereAccommodaties(p.andereAccommodaties);
      const next = huidig.includes(type) ? huidig.filter((item) => item !== type) : [...huidig, type];
      return {
        ...p,
        andereAccommodaties: next,
        hotelOvernachtingen: next.length > 0,
        ...(next.length === 0 ? { hotelComfortNiveau: '' } : {}),
      };
    });
  };

  const toggleCampingDag = (dag: number) => {
    setProfiel((p: any) => {
      const huidig = normaleerCampingDagen(p.campingSpecifiekeDagen, overnachtingsDagen);
      const next = huidig.includes(dag) ? huidig.filter((item) => item !== dag) : [...huidig, dag].sort((a, b) => a - b);
      return { ...p, campingSpecifiekeDagen: next };
    });
  };
  const [showMatchWarning, setShowMatchWarning] = useState(false);
  const [pendingVoertuig, setPendingVoertuig] = useState<any>(null);
  const [matchDetailVoertuig, setMatchDetailVoertuig] = useState<any>(null);
  const [voertuigPaginering, setVoertuigPaginering] = useState({ sleutel: '', limiet: 5 });
  // Campertype is eveneens een gedeeld profielveld: direct uit profiel lezen
  // (lokale spiegel liep bij medereizigers achter).
  const camperType = ((profiel as any).camperType as string | null) || null;
  const caravanType = ((profiel as any).caravanType as string | null) || null;
  const selectCamperType = (t: string) => {
    setProfiel((p: any) => ({ ...p, camperType: t }));
  };
  const selectCaravanType = (t: string) => {
    setProfiel((p: any) => ({ ...p, caravanType: t }));
  };
  const [introVoltooid, setIntroVoltooid] = useState(!!skipIntro);
  useEffect(() => { if (skipIntro) setIntroVoltooid(true); }, [skipIntro]);
  const introGespeeldRef = useRef(false);
  const introSessieSleutel = `${isSharedMode ? 'gedeeld' : 'solo'}:${sharedToken || 'default'}`;
  const typingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const typeBerichtRef = useRef<{ tekst: string; isIntro?: boolean; volgendeStap?: string } | null>(null);
  const stapOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Vlag om programmatische scroll (van remote) te markeren zodat de
  // onScroll-handler geen nieuwe broadcast triggert (feedback-loop voorkomen).
  const programmaticScrollRef = useRef(false);
  // Throttle-ref voor chat-scroll-broadcast (max ~100 ms, alleen penhouder).
  const chatScrollThrottleRef = useRef<{ t: number; timer: ReturnType<typeof setTimeout> | null }>({ t: 0, timer: null });
  // Throttle voor typt-tekst broadcasts (max ~100 ms) om te veel broadcasts te voorkomen.
  const typtThrottleRef = useRef<{ t: number; timer: ReturnType<typeof setTimeout> | null }>({ t: 0, timer: null });
  useEffect(() => () => {
    if (typingIntervalRef.current) {
      clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
    if (stapOpenTimerRef.current) {
      clearTimeout(stapOpenTimerRef.current);
      stapOpenTimerRef.current = null;
    }
    typeBerichtRef.current = null;
    // Bij een echte unmount of StrictMode-remount mag de intro opnieuw starten;
    // anders blijft de intro-flag staan terwijl de type-interval is gestopt.
    // Alleen een nog lopende ('bezig') intro vrijgeven; een afgeronde intro
    // ('klaar') blijft gemarkeerd zodat pen-overname hem niet opnieuw afspeelt.
    if (introGestartPerSessie.get(introSessieSleutel) === 'bezig') {
      introGestartPerSessie.delete(introSessieSleutel);
    }
    introGespeeldRef.current = false;
  }, []);
  const [toasts, setToasts] = useState<Array<{id: number; message: string; type: 'error' | 'info' | 'success'}>>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('populair');
  const [showAllCountries, setShowAllCountries] = useState(false);
  // Populaire landen worden dynamisch bepaald door de meest opgeslagen
  // bestemmingen (fallback: vaste selectie zolang er te weinig data is).
  const [populaireLanden, setPopulaireLanden] = useState<string[]>(POPULAIRE_LANDEN);
  const [countryImages, setCountryImages] = useState<Record<string, string>>({});
  const [reisverslag, setReisverslag] = useState<string[]>([]);
  const [seizoenOpgehaald, setSeizoenOpgehaald] = useState<{ sleutel: string; landen: Array<{ landCode: string; landNaam: string; blokken: Array<{ label: string; waarschuwing: string; startMaand: number | null; eindMaand: number | null }> }> }>({ sleutel: '', landen: [] });

  // Sleutel van de huidige combinatie land(en) + reisdata; de opgehaalde
  // waarschuwingen horen alleen bij deze sleutel (anders niets tonen).
  const seizoenLandNamen: string[] = Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 0
    ? profiel.multiCountryLijst
    : (profiel.bestemming ? String(profiel.bestemming).split(',').map((n: string) => n.trim()).filter(Boolean) : []);
  const seizoenSleutel = `${[...new Set(seizoenLandNamen.map((naam: string) => WORLD_DESTINATIONS.find((d) => d.naam === naam)?.code).filter((c): c is string => Boolean(c)))].join(',')}|${profiel.startDatum || ''}|${profiel.eindDatum || ''}`;

  // Seizoenswaarschuwingen uit de database ophalen zodra land én reisdata bekend zijn.
  useEffect(() => {
    if (profiel.datumsFlexibel || !profiel.startDatum || !profiel.eindDatum) return;
    const [codesDeel, startDeel, eindDeel] = seizoenSleutel.split('|');
    const codes = codesDeel.split(',').filter(Boolean);
    if (codes.length === 0 || !startDeel || !eindDeel) return;
    const sleutel = seizoenSleutel;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/seizoen?landen=${codes.join(',')}&start=${startDeel}&eind=${eindDeel}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const alleLanden = Array.isArray(data?.landen) ? data.landen : [];
          const landen = alleLanden.filter((l: { blokken?: unknown }) => Array.isArray(l.blokken) && l.blokken.length > 0);
          setSeizoenOpgehaald({ sleutel, landen });
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [seizoenSleutel, profiel.datumsFlexibel, profiel.startDatum, profiel.eindDatum]);

  const isHuurCamperOfCaravan = profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan';
  const huurVoertuigVoorkeurVeld = isHuurCamperOfCaravan && reisStijl !== 'fly_drive' ? (
    <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
      <div>
        <label className="block text-xs font-bold text-[#0B2735] mb-1">
          Welk comfortniveau verwachten jullie van de {profiel.voertuigType === 'huur_caravan' ? 'caravan' : 'camper'}?
        </label>
        <p className="text-[10px] text-gray-500">ReX gebruikt dit om de voertuigmatches beter op jullie wensen af te stemmen.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {HUUR_VOERTUIG_LUXE_OPTIES.map((optie) => {
          const actief = profiel.verwachtLuxeNiveau === optie.label;
          return (
            <button
              key={optie.label}
              type="button"
              aria-pressed={actief}
              onClick={() => setProfiel((p: Record<string, unknown>) => ({ ...p, verwachtLuxeNiveau: optie.label }))}
              className={`relative p-3.5 ${selectieKaartClass(actief)}`}
            >
              <span className="block text-xs font-extrabold">{optie.label}</span>
              <span className={`block text-[10px] mt-1 ${actief ? 'text-white/60' : 'text-gray-500'}`}>{optie.beschrijving}</span>
              {actief && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
            </button>
          );
        })}
      </div>
      <div>
        <label htmlFor="voertuig-eigen-voorkeuren" className={PREMIUM_LABEL_CLASS}>
          Eigen voorkeuren (optioneel)
        </label>
        <textarea
          key={profiel.voertuigEigenVoorkeuren || ''}
          id="voertuig-eigen-voorkeuren"
          defaultValue={profiel.voertuigEigenVoorkeuren || ''}
          onBlur={(e) => {
            const voorkeuren = e.currentTarget.value.trim();
            if (voorkeuren !== (profiel.voertuigEigenVoorkeuren || '')) {
              setProfiel((p: Record<string, unknown>) => ({ ...p, voertuigEigenVoorkeuren: voorkeuren }));
            }
          }}
          rows={2}
          placeholder="Bijv. eigen douche, zonnepanelen of een ruime koelkast..."
          className={`${PREMIUM_FIELD_CLASS} resize-y font-medium`}
        />
      </div>
    </div>
  ) : null;
  const [geocodeBestemming, setGeocodeBestemming] = useState<{
    query: string;
    coords: [number, number];
    countryCode?: string;
  } | null>(null);
  const [geocodeReisStart, setGeocodeReisStart] = useState<{
    query: string;
    coords: [number, number];
  } | null>(null);
  const bestemmingLabel = displayBestemming === 'Nog te kiezen' ? '' : displayBestemming;
  // De vrije-tekst invoer is bedoeld voor een specifieke regio/stad. Landen die
  // via de kaartkaarten zijn gekozen horen daar niet als "regio" te verschijnen.
  const bestemmingVeldDelen = String(profiel.bestemming || '').split(',').map((n: string) => n.trim()).filter(Boolean);
  const bestemmingVeldIsAlleenLanden = bestemmingVeldDelen.length > 0
    && bestemmingVeldDelen.every((naam: string) => WORLD_DESTINATIONS.some((land) => land.naam === naam));
  const specifiekeRegioWaarde = bestemmingVeldIsAlleenLanden ? '' : (profiel.bestemming || '');
  function clearCountrySelection<T extends { bestemming?: string; multiCountryLijst?: string[] }>(profile: T) {
    const countryNames = profile.bestemming
      ? profile.bestemming.split(',').map((name) => name.trim()).filter(Boolean)
      : [];
    const bestemmingIsLanden = countryNames.length > 0
      && countryNames.every((name) => WORLD_DESTINATIONS.some((country) => country.naam === name));
    return {
      ...profile,
      bestemming: bestemmingIsLanden ? '' : profile.bestemming,
      multiCountryLijst: [] as string[],
    };
  }
  const eindpuntQuery = reisStijl === 'fly_drive'
    ? (profiel.locatiesZelfde ? profiel.vertrekLocatie : profiel.aankomstLocatie).trim()
    : '';
  const bestemmingQuery = (reisStijl === 'fly_drive'
    ? eindpuntQuery
    : bestemmingLabel || profiel.bestemming
  ).trim();
  const bestemmingCoords = geocodeBestemming && geocodeBestemming.query === bestemmingQuery
    ? geocodeBestemming.coords
    : null;
  const startpuntQuery = profiel.vertrekLocatie.trim();
  const autoDetectedCountry = reisStijl === 'fly_drive'
    && startpuntQuery
    && eindpuntQuery
    && geocodeBestemming
    && geocodeBestemming.query === eindpuntQuery
    && geocodeBestemming.countryCode
    ? WORLD_DESTINATIONS.find((country) => country.code === geocodeBestemming.countryCode)
    : undefined;
  const reisStartCoords = geocodeReisStart && geocodeReisStart.query === startpuntQuery
    ? geocodeReisStart.coords
    : null;

  const meerlandenLijst: string[] = React.useMemo(
    () => (Array.isArray(profiel.multiCountryLijst) ? profiel.multiCountryLijst : []),
    [profiel.multiCountryLijst],
  );
  const meerlandenWaarschuwingenLijst = meerlandenWaarschuwingen(meerlandenLijst, {
    nachten: Number(profiel.totaalNachten) || null,
    isFlyDrive: reisStijl === 'fly_drive',
  });
  const heeftWeinigNachten = meerlandenWaarschuwingenLijst.some((w) => w.id === 'weinig-nachten');
  const landenCombinatie = controleerLandenCombinatie(meerlandenLijst);
  const autoDetectGebied = autoDetectedCountry ? landReisgebied(autoDetectedCountry.naam) : null;
  const autoDetectConflicten = autoDetectGebied
    ? meerlandenLijst.filter((naam: string) => {
        const gebied = landReisgebied(naam);
        return gebied !== null && gebied.id !== autoDetectGebied.id;
      })
    : [];
  const autoDetectConflictMelding = autoDetectedCountry && autoDetectConflicten.length > 0
    ? `Je start- en eindpunt liggen in ${autoDetectedCountry.naam} (${autoDetectGebied?.label}). De gekozen landen ${autoDetectConflicten.join(', ')} vallen buiten dit reisgebied. Verwijder ${autoDetectConflicten.length === 1 ? 'dit land' : 'deze landen'} of pas je locaties aan.`
    : null;
  const landenBlokkade = !landenCombinatie.compatibel
    ? landenCombinatie.melding
    : autoDetectConflictMelding;

  // Geocode bestemming voor de live journey-kaart
  useEffect(() => {
    let cancelled = false;
    if (!bestemmingQuery) return;
    const timer = setTimeout(() => {
      geocodeLocatie(bestemmingQuery, true).then((place) => {
        if (!cancelled && place) {
          setGeocodeBestemming({
            query: bestemmingQuery,
            coords: [place.lng, place.lat],
            countryCode: place.countryCode,
          });
        }
      });
    }, 800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bestemmingQuery, reisStijl]);

  useEffect(() => {
    if (!startpuntQuery) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      geocodeLocatie(startpuntQuery, reisStijl === 'fly_drive').then((coords) => {
        if (!cancelled && coords) {
          setGeocodeReisStart({
            query: startpuntQuery,
            coords: [coords.lng, coords.lat],
          });
        }
      });
    }, 800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [startpuntQuery, reisStijl]);

  useEffect(() => {
    if (reisStijl !== 'fly_drive' || !startpuntQuery || !eindpuntQuery || !geocodeBestemming) return;
    if (geocodeBestemming.query !== eindpuntQuery || !geocodeBestemming.countryCode) return;
    const country = WORLD_DESTINATIONS.find((item) => item.code === geocodeBestemming.countryCode);
    if (!country) return;

    setProfiel((previous: { multiCountryLijst?: string[]; [key: string]: unknown }) => (
      previous.multiCountryLijst && previous.multiCountryLijst.length > 0
        ? previous
        : { ...previous, multiCountryLijst: [country.naam] }
    ));
  }, [reisStijl, startpuntQuery, eindpuntQuery, geocodeBestemming, setProfiel]);

  // Bouw de kaart uitsluitend uit locatiegegevens van de reiziger en de AI-planning.
  const journeyData = React.useMemo<JourneyData>(() => {
    const isFlyDrive = reisStijl === 'fly_drive';
    const startCoords = reisStartCoords;
    const stops: JourneyStop[] = [];
    const lijst: PlannedDay[] = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    const highlights: PlannedHighlight[] = Array.isArray(profiel.interessanteBezienswaardighedenKaart)
      ? profiel.interessanteBezienswaardighedenKaart
      : [];
    const selectedDestination = bestemmingLabel || profiel.bestemming || profiel.multiCountryLijst?.join(', ') || '';
    const destination = selectedDestination || (isFlyDrive ? eindpuntQuery : '');
    const routeEndName = isFlyDrive ? eindpuntQuery || destination : destination;
    const imageCountry = WORLD_DESTINATIONS.find((country) => country.naam === selectedDestination)
      || WORLD_DESTINATIONS.find((country) => country.naam === profiel.multiCountryLijst?.[0]);
    const destinationImage = imageCountry ? countryImages[imageCountry.code] || IMAGE_MAP[imageCountry.code] || fallbackImage(imageCountry.naam) : undefined;
    const travelers = profiel.gezelschap === 'Solo'
      ? 1
      : profiel.gezelschap === 'Stel'
        ? 2
        : profiel.gezelschap
          ? (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0)
          : null;
    const hasTravelDates = Boolean(profiel.startDatum || profiel.eindDatum || profiel.datumsFlexibel);
    const nightsFromDates = profiel.startDatum && profiel.eindDatum
      ? Math.round(
          (Date.parse(`${profiel.eindDatum}T00:00:00Z`) - Date.parse(`${profiel.startDatum}T00:00:00Z`))
          / (1000 * 60 * 60 * 24)
        )
      : null;
    const estimatedNights = Number(profiel.totaalNachten);
    const totalNights = profiel.datumsFlexibel
      ? (estimatedNights > 0 ? estimatedNights : null)
      : hasTravelDates
        ? (nightsFromDates && nightsFromDates > 0 ? nightsFromDates : null)
        : (estimatedNights > 0 ? estimatedNights : null);
    const readCoordinates = (item?: RouteCoordinateSource | null): [number, number] | null => {
      const coords = item?.coords;
      const latValue = item?.lat ?? item?.latitude ?? (Array.isArray(coords) ? coords[1] : coords?.lat);
      const lngValue = item?.lng ?? item?.lon ?? item?.longitude ?? (Array.isArray(coords) ? coords[0] : coords?.lng);
      if (latValue == null || lngValue == null) return null;
      const lat = Number(latValue);
      const lng = Number(lngValue);
      return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
        ? [lng, lat]
        : null;
    };
    const highlightForDay = (dayNumber: number) => highlights.find((highlight) => {
      const recommendedDay = Number(String(highlight?.aanbevolenDag ?? '').match(/\d+/)?.[0]);
      return recommendedDay === dayNumber && readCoordinates(highlight);
    });

    lijst.forEach((day, index) => {
      const highlight = highlightForDay(index + 1) || highlights[index];
      const coordinates = readCoordinates(day) || readCoordinates(highlight);
      if (!coordinates) return;
      stops.push({
        id: `day-${index + 1}`,
        name: day.eindpunt || highlight?.naam || day.titel || `Dag ${index + 1}`,
        coordinates,
        type: index === lijst.length - 1 ? 'destination' : 'stop',
        nights: 1,
        image: day.foto || highlight?.foto || destinationImage,
      });
    });

    // Meerlanden-routepreview: zolang er nog geen dagplanning is, teken een
    // route door alle gekozen landen in routevolgorde (met bewegende camper).
    let landenPreviewActief = false;
    if (stops.length === 0 && lijst.length === 0 && meerlandenLijst.length >= 2) {
      const landStops: JourneyStop[] = [];
      meerlandenLijst.forEach((naam: string, index: number) => {
        const land = WORLD_DESTINATIONS.find((item) => item.naam === naam);
        const centrum = land ? LAND_CENTRA[land.code] : undefined;
        if (!centrum) return;
        landStops.push({
          id: `land-${index}-${land?.code ?? naam}`,
          name: naam,
          coordinates: [centrum[1], centrum[0]],
          type: index === meerlandenLijst.length - 1 ? 'destination' : 'stop',
          image: land
            ? countryImages[land.code] || IMAGE_MAP[land.code] || fallbackImage(naam)
            : fallbackImage(naam),
        });
      });
      if (landStops.length >= 2) {
        stops.push(...landStops);
        landenPreviewActief = true;
      }
    }

    if (stops.length === 0 && lijst.length === 0) {
      highlights.forEach((highlight, index) => {
        const coordinates = readCoordinates(highlight);
        if (!coordinates) return;
        stops.push({
          id: highlight.id || `highlight-${index}`,
          name: highlight.naam || `Stop ${index + 1}`,
          coordinates,
          type: 'stop',
          image: highlight.foto || destinationImage,
        });
      });
    }

    const lastStop = stops[stops.length - 1];
    const bestemmingIsLaatsteStop = Boolean(
      lastStop &&
      bestemmingCoords &&
      Math.abs(lastStop.coordinates[0] - bestemmingCoords[0]) < 0.01 &&
      Math.abs(lastStop.coordinates[1] - bestemmingCoords[1]) < 0.01
    );
    if (bestemmingCoords && !landenPreviewActief && (isFlyDrive || stops.length === 0) && !bestemmingIsLaatsteStop) {
      stops.push({
        id: 'destination-endpoint',
        name: routeEndName || 'Bestemming',
        coordinates: bestemmingCoords,
        type: 'destination',
        nights: profiel.totaalNachten || undefined,
        image: destinationImage,
      });
    }

    const hasOnlyEndpointStop = stops.length === 0 || (stops.length === 1 && stops[0].id === 'destination-endpoint');
    const sameFlyDriveEndpoint = profiel.locatiesZelfde
      || (startpuntQuery !== '' && startpuntQuery.toLowerCase() === eindpuntQuery.toLowerCase());
    const previewRouteCoordinates = isFlyDrive
      && sameFlyDriveEndpoint
      && startCoords
      && bestemmingCoords
      && lijst.length === 0
      && hasOnlyEndpointStop
      ? createFlyDriveRoundTripPreview(startCoords, totalNights)
      : undefined;

    const originName = isFlyDrive
      ? startpuntQuery || selectedDestination
      : profiel.vertrekLocatie || (displayVertrek === 'Nog te kiezen' ? '' : displayVertrek) || '';
    const dagTotaalKm = lijst.reduce((som, dag) => som + (Number(dag.rijAfstandKm) || 0), 0);
    const dagTotaalUren = lijst.reduce((som, dag) => som + (Number(dag.rijUren) || 0), 0);
    const vehicleLabels: Record<string, string> = {
      huur_camper: 'Camper huren',
      huur_caravan: 'Caravan huren',
      eigen_camper: 'Eigen camper',
      eigen_caravan: 'Eigen caravan',
    };
    return {
      trip: {
        origin: {
          name: originName,
          coordinates: startCoords || undefined,
        },
        destination,
        routeEndName,
        travelers,
        totalNights,
        travelPace: profiel.reisritme || null,
        budgetLevel: profiel.budgetNiveau || null,
        startDate: profiel.startDatum || null,
        endDate: profiel.eindDatum || null,
        datesFlexible: Boolean(profiel.datumsFlexibel),
        vehicleLabel: profiel.gekozenHuurVoertuig?.title
          || (profiel.voertuigType === 'eigen_camper' ? `Eigen camper - ${profiel.camperType || 'camper'}` : profiel.voertuigType === 'eigen_caravan' ? `Eigen caravan - ${profiel.caravanType || profiel.autoMerkModel || 'caravan'}` : vehicleLabels[profiel.voertuigType])
          || null,
        comfortLevel: profiel.verwachtLuxeNiveau || null,
        vehiclePreferences: profiel.voertuigEigenVoorkeuren?.trim() || null,
        campingIncluded: typeof profiel.campingOvernachtingen === 'boolean' ? profiel.campingOvernachtingen : null,
        hotelIncluded: typeof profiel.hotelOvernachtingen === 'boolean' ? profiel.hotelOvernachtingen : null,
        hotelComfortLevel: profiel.hotelComfortNiveau || null,
        mustHaves: Array.isArray(profiel.specifiekeInteresses) ? profiel.specifiekeInteresses : [],
        specificWishes: profiel.specifiekeWensen?.trim() || null,
        routeStyle: profiel.gekozenRouteOptie || null,
      },
      stops,
      previewRouteCoordinates,
      multiCountryPreview: landenPreviewActief,
      nextStop: previewRouteCoordinates ? undefined : stops[0]?.name,
      routeDistanceKm: dagTotaalKm > 0 ? Math.round(dagTotaalKm) : undefined,
      routeDurationMin: dagTotaalUren > 0 ? Math.round(dagTotaalUren * 60) : undefined,
    };
  }, [profiel, bestemmingCoords, reisStartCoords, displayBestemming, displayVertrek, countryImages, reisStijl, bestemmingLabel, eindpuntQuery, startpuntQuery, meerlandenLijst]);

  // Houd de kaartreferentie stabiel zolang de inhoud gelijk blijft: voorkomt
  // flikker/herstart van route-, camper- en markeranimaties bij bevestigingen.
  const journeyDataSleutel = React.useMemo(() => JSON.stringify(journeyData), [journeyData]);
  const stabieleJourneyData = React.useMemo(() => journeyData, [journeyDataSleutel]);

  const handleJourneyEdit = (section: JourneyEditSection) => {
    if (toonGeneratieScherm) return;

    const targetStep = {
      destination: 'reisstijl',
      dates: 'datums',
      travelers: 'gezelschap',
      pace: 'tempo_budget',
      vehicle: reisStijl === 'fly_drive' ? 'genereren_klaar' : 'voertuig_details',
      preferences: 'tempo_budget',
      routeStyle: 'genereren_klaar',
    }[section];
    setReturnToStap('overzicht_afronding');
    setStap(targetStep);
    if (isPenHolder && sharedToken && broadcastInteractie) {
      broadcastInteractie(sharedToken, 'stap_wijziging', { stap: targetStep, by: eigenNaam || penHolderNaam || null });
    }
  };

  const filteredDestinations = React.useMemo(() => {
    let lijst = WORLD_DESTINATIONS;
    if (!showAllCountries) {
      if (activeTab === 'populair') {
        lijst = WORLD_DESTINATIONS.filter((d) => populaireLanden.includes(d.naam));
      } else if (activeTab === 'europa') {
        lijst = WORLD_DESTINATIONS.filter((d) => d.regio === 'Europa');
      } else if (activeTab === 'noord_amerika') {
        lijst = WORLD_DESTINATIONS.filter((d) => d.regio === 'Noord-Amerika');
      } else if (activeTab === 'zuid_amerika') {
        lijst = WORLD_DESTINATIONS.filter((d) => d.regio === 'Zuid-Amerika');
      } else if (activeTab === 'oceanie') {
        lijst = WORLD_DESTINATIONS.filter((d) => d.regio === 'Oceanië');
      } else if (activeTab === 'afrika') {
        lijst = WORLD_DESTINATIONS.filter((d) => d.regio === 'Afrika');
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      lijst = lijst.filter((d) => d.naam.toLowerCase().includes(q));
    }
    return lijst;
  }, [activeTab, searchQuery, showAllCountries, autoDetectedCountry, populaireLanden]);

  // Haal de meest gekozen landen op uit alle opgeslagen reizen en vul daarmee
  // het "Populair"-tabblad. Bij te weinig data blijft de vaste selectie staan.
  useEffect(() => {
    let actief = true;
    (async () => {
      try {
        const res = await fetch('/api/populaire-reizen?limit=12');
        const data = await res.json();
        if (!actief || !data?.success || !Array.isArray(data.reizen)) return;
        const namen = WORLD_DESTINATIONS.map((d) => d.naam);
        const gekozen = data.reizen
          .map((r: any) => {
            const land = String(r?.land || '').trim();
            return namen.find((n) => n.toLowerCase() === land.toLowerCase());
          })
          .filter((n: string | undefined): n is string => Boolean(n));
        if (gekozen.length >= 3) {
          setPopulaireLanden(Array.from(new Set(gekozen)));
        }
      } catch {
        // Stil falen: de vaste selectie blijft dan zichtbaar.
      }
    })();
    return () => {
      actief = false;
    };
  }, []);

  // Landfoto's pas laden wanneer de bestemmingsstap echt open is, met een
  // kleine concurrency: niet 40+ Wikipedia-verzoeken tegelijk bij het openen
  // van de wizard (dat gaf rate-limits/404-flood en trage UI).
  useEffect(() => {
    if (stap !== 'reisstijl') return;
    let cancelled = false;
    const fetchAllImages = async () => {
      const missing = WORLD_DESTINATIONS.filter((d) => !countryImages[d.code]);
      if (missing.length === 0) return;
      const wachtrij = [...missing];
      const worker = async () => {
        while (!cancelled && wachtrij.length > 0) {
          const land = wachtrij.shift()!;
          const src = await fetchDestinationImage(land.naam);
          if (cancelled) return;
          if (src) {
            setCountryImages((prev) => (prev[land.code] ? prev : { ...prev, [land.code]: src }));
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, wachtrij.length) }, () => worker()));
    };
    void fetchAllImages();
    return () => { cancelled = true; };
  }, [stap]);

  const showToast = (message: string, type: 'error' | 'info' | 'success' = 'error') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Vangnet: ook bij geladen, gedeelde of razendsnel gekozen profielen mag er
  // nooit een onlogische landencombinatie in de state blijven staan.
  useEffect(() => {
    if (meerlandenLijst.length < 2 || landenCombinatie.compatibel) return;
    const eersteGebied = landReisgebied(meerlandenLijst[0]);
    if (!eersteGebied) return;
    const behouden = meerlandenLijst.filter((naam, index) => index === 0 || landReisgebied(naam)?.id === eersteGebied.id);
    const verwijderd = meerlandenLijst.filter((naam) => !behouden.includes(naam));
    if (verwijderd.length === 0) return;
    const sleutel = meerlandenLijst.join('|');
    if (landenSanitatieRef.current === sleutel) return;
    landenSanitatieRef.current = sleutel;
    setProfiel((prev: any) => {
      const vorigeLijst: string[] = Array.isArray(prev.multiCountryLijst) ? prev.multiCountryLijst : [];
      const magBlijven = (naam: string) => behouden.includes(naam);
      const nieuweLijst = vorigeLijst.filter(magBlijven);
      const vorigeAlsTekst = vorigeLijst.join(', ');
      return {
        ...prev,
        multiCountryLijst: nieuweLijst,
        bestemming: String(prev.bestemming || '').trim() === vorigeAlsTekst ? nieuweLijst.join(', ') : prev.bestemming,
      };
    });
    showToast(`${verwijderd.join(', ')} ${verwijderd.length === 1 ? 'valt' : 'vallen'} buiten het reisgebied van ${meerlandenLijst[0]} en ${verwijderd.length === 1 ? 'is' : 'zijn'} verwijderd.`, 'info');
  }, [meerlandenLijst, landenCombinatie.compatibel]);

  // Swipe gesture handler for step navigation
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
      const currentIndex = STAPPEN_LIJST.findIndex(s => s.id === stap);
      if (currentIndex === -1) return;
      
      if (deltaX < 0 && currentIndex < STAPPEN_LIJST.length - 1) {
        // Swipe left - next step
        const nextStep = STAPPEN_LIJST[currentIndex + 1].id;
        if (profiel.gekozenHuurVoertuig || nextStep !== 'voertuig_keuze') {
          setStap(nextStep);
          if (isPenHolder && sharedToken && broadcastInteractie) {
            broadcastInteractie(sharedToken, 'stap_wijziging', { stap: nextStep });
          }
        }
      } else if (deltaX > 0 && currentIndex > 0) {
        // Swipe right - previous step
        const prevStep = STAPPEN_LIJST[currentIndex - 1].id;
        setStap(prevStep);
        if (isPenHolder && sharedToken && broadcastInteractie) {
          broadcastInteractie(sharedToken, 'stap_wijziging', { stap: prevStep });
        }
      }
    }
    touchStartRef.current = null;
  };

  const gebruikersNaam = eigenNaam && eigenNaam.trim() !== '' && eigenNaam !== 'Reiziger' ? eigenNaam : (profiel.username && profiel.username.trim() !== '' && profiel.username !== 'Reiziger' ? profiel.username : '');

  const reisVoorNaam = profiel.voorWie && profiel.voorWie.trim() !== '' ? profiel.voorWie.trim() : gebruikersNaam;

  // Single scroll effect: scroll the chat container directly (no page jump)
  useEffect(() => {
    const shouldScroll = berichten.length > 0 || gebezigdeTekst || rexTypt;
    if (!shouldScroll) return;

    const container = chatContainerRef.current;
    if (!container) return;

    const isTyping = rexTypt && gebezigdeTekst;
    requestAnimationFrame(() => {
      if (isTyping) {
        // Instant incremental scroll during typing (smooth because updates are small)
        container.scrollTop = container.scrollHeight;
      } else {
        // Smooth scroll to bottom for new messages
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      }
    });
  }, [berichten, gebezigdeTekst, rexTypt, stap]);

  // Initial scroll to bottom on mount
  useEffect(() => {
    requestAnimationFrame(() => {
      const container = chatContainerRef.current;
      if (container) container.scrollTop = container.scrollHeight;
    });
  }, []);

  // Broadcast stap-wijziging naar alle andere tabs, zodat iedereen dezelfde
  // stap ziet (ook bij 'Bevestig' knoppen, niet alleen swipe en handleJourneyEdit).
  // Alleen de penhouder zendt uit: viewers volgen de penhouder via de
  // server-presence. Zo kan een (reloadende) viewer de penhouder nooit
  // terugzetten naar een oude stap.
  useEffect(() => {
    if (!isSharedMode || !sharedToken || !broadcastInteractie || !isPenHolder) return;
    broadcastInteractie(sharedToken, 'stap_wijziging', { stap, by: eigenNaam || penHolderNaam || null });
  }, [stap, isSharedMode, sharedToken, broadcastInteractie, isPenHolder, eigenNaam, penHolderNaam]);

  useEffect(() => {
    if (skipIntro || stap !== 'gezelschap') return;
    const introNaam = eigenNaam && eigenNaam.trim() !== '' && eigenNaam !== 'Reiziger'
      ? eigenNaam
      : (profiel.voorWie && profiel.voorWie.trim() !== '' ? profiel.voorWie : '');
    const naam = introNaam ? `, ${introNaam}` : '';
    // In gedeelde modus: altijd lokale eigenNaam gebruiken, introTekst negeren
    const tekst = isSharedMode
      ? `Hoi${naam}! 👋 Ik ben ReX, jullie persoonlijke reisassistent. Vertel me stap voor stap wat jullie willen — ik denk mee over de mooiste route, fijne campings en een planning die écht past. Jullie plannen samen, dus we beginnen met de groep: met wie gaan jullie op reis?`
      : `Hoi${naam}! 👋 Ik ben ReX, jouw persoonlijke reisassistent. Vertel me stap voor stap wat je wilt — ik denk mee over de mooiste route, fijne campings en een planning die écht bij jou past. Laten we beginnen: met wie ga je op reis?`;
    // Elke tab mag zijn eigen intro afspelen met zijn eigen eigenNaam, ook in
    // gedeelde modus. introTekst (gedeelde introductie) wordt dan genegeerd
    // zodat elke tab zijn eigen naam in de ReX-tekst ziet.
    const introAanwezig = berichten.some((m: any) =>
      m.afzender === 'rex' && m.tekst.startsWith('Hoi') && m.tekst.includes('Ik ben ReX')
    );
    if (introAanwezig) {
      introGestartPerSessie.set(introSessieSleutel, 'klaar');
      setIntroVoltooid(true);
      return;
    }
    // Intro is in deze sessie al afgerond (bijv. pen-overname/remount):
    // nooit opnieuw afspelen.
    if (introGestartPerSessie.get(introSessieSleutel) === 'klaar' || introGespeeldRef.current) {
      setIntroVoltooid(true);
      return;
    }
    if (rexTypt) return;
    introGespeeldRef.current = true;
    introGestartPerSessie.set(introSessieSleutel, 'bezig');
    setIntroVoltooid(false);
    startTypeAnimatie(tekst, undefined, true);
  }, [stap, isPenHolder, penHolderTypt, eigenNaam, berichten]);

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => {
      // Voorkom dubbele identieke berichten (bijv. lokale afronding + server-sync).
      const genormaliseerd = String(tekst || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (prev.some((m: any) => m?.afzender === afzender && String(m?.tekst || '').replace(/\s+/g, ' ').trim().toLowerCase() === genormaliseerd)) {
        return prev;
      }
      return [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, afzender, tekst, tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
      ];
    });
  };

  // De persoonlijke intro hoort altijd bovenaan de chat, ook als hij later
  // klaar is dan een gesynchroniseerd bericht van een reisgenoot.
  const voegIntroBerichtToe = (tekst: string) => {
    setBerichten((prev) => {
      const heeftIntro = prev.some((m: any) => m?.afzender === 'rex' && typeof m.tekst === 'string' && m.tekst.startsWith('Hoi') && m.tekst.includes('Ik ben ReX'));
      if (heeftIntro) return prev;
      return [
        { id: `${Date.now()}-${Math.random()}`, afzender: 'rex', tekst, tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
        ...prev,
      ];
    });
  };

  // Als een gebruiker al een keuze bevestigt terwijl ReX nog typt (bijv. de
  // intro), de lopende tekst eerst als bericht afronden. Anders verdwijnt dat
  // bericht stil doordat startTypeAnimatie de interval vervangt.
  const finaliseerTypAnimatie = () => {
    const pending = typeBerichtRef.current;
    if (typingIntervalRef.current) {
      clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
    if (pending?.volgendeStap && pending.volgendeStap !== 'genereren_klaar' && stapOpenTimerRef.current) {
      clearTimeout(stapOpenTimerRef.current);
      stapOpenTimerRef.current = null;
      setStap(pending.volgendeStap);
    }
    if (!pending) return;
    typeBerichtRef.current = null;
    setRexTypt(false);
    setGebezigdeTekst('');
    if (pending.isIntro) {
      voegIntroBerichtToe(pending.tekst);
      introGestartPerSessie.set(introSessieSleutel, 'klaar');
      setIntroVoltooid(true);
    } else {
      voegBerichtToe('rex', pending.tekst);
    }
    // De persoonlijke intro wordt niet als remote-typstatus gedeeld.
    if (!pending.isIntro && isSharedMode && sharedToken) {
      void broadcastTypt(sharedToken, false);
    }
  };

  const startTypeAnimatie = (volledigeTekst: string, volgendeStap?: string, isIntro?: boolean) => {
    // Tijd-gebaseerd typen: duur schaalt met de lengte maar blijft begrensd,
    // zodat ReX rustig typt en de volgende vraag/popup pas daarna verschijnt.
    // Een iets langzamer tarief (22ms/teken in plaats van 16) maakt het
    // op beide schermen beter zichtbaar en werkt goed met interval-throttling.
    if (typingIntervalRef.current || typeBerichtRef.current) finaliseerTypAnimatie();
    typeBerichtRef.current = { tekst: volledigeTekst, isIntro, volgendeStap };
    setRexTypt(true);
    setGebezigdeTekst('');
    // ReX begint eerst met typen; het formulier verschijnt na een korte beat
    // (nooit pas na de volledige typemachine). De intro wacht wel volledig.
    if (stapOpenTimerRef.current) {
      clearTimeout(stapOpenTimerRef.current);
      stapOpenTimerRef.current = null;
    }
    // De laatste generatiestap pas tonen als ReX volledig is uitgetypt;
    // overige stappen verschijnen na de korte beat zodat de flow vlot blijft.
    if (volgendeStap && volgendeStap !== 'genereren_klaar') {
      const korteBeat = Math.min(900, Math.max(450, volledigeTekst.length * 3));
      stapOpenTimerRef.current = setTimeout(() => {
        stapOpenTimerRef.current = null;
        setStap(volgendeStap);
      }, korteBeat);
    }
    // Live typindicator naar alle gedeelde-reis tabs (penhouder stuurt,
    // viewers ontvangen via typt_wijziging broadcast). Niet voor de intro:
    // elke browser typt zijn eigen intro met zijn eigen naam.
    const stuurTyptBroadcast = Boolean(isSharedMode && sharedToken && !isIntro);
    const zendTypt = (typt: boolean, tekst?: string) => {
      if (stuurTyptBroadcast && sharedToken) {
        void broadcastTypt(sharedToken, typt, tekst);
      }
    };
    zendTypt(true);
    // Rustig type-tempo (±30ms per teken, begrensd) zodat ReX goed leesbaar
    // typt. De intro mag iets vlotter zodat het wachten op het formulier kort blijft.
    const duurMs = isIntro
      ? Math.min(4200, Math.max(1400, volledigeTekst.length * 22))
      : Math.min(1800, Math.max(700, volledigeTekst.length * 9));
    const gestartOp = Date.now();
    const interval = setInterval(() => {
      const voortgang = Math.min(1, (Date.now() - gestartOp) / duurMs);
      const nieuweTekst = volledigeTekst.slice(0, Math.floor(voortgang * volledigeTekst.length));
      setGebezigdeTekst(nieuweTekst);
      // Throttled broadcast van de incrementele typ-tekst zodat medereizigers
      // dezelfde typ-animatie zien (niet pas de finale tekst).
      // Geen incrementele tekst meer sturen: de viewer toont een nette
      // generieke 'ReX typt…-indicator en krijgt de tekst als 1 bericht.
      if (voortgang >= 1) {
        clearInterval(interval);
        if (typingIntervalRef.current === interval) typingIntervalRef.current = null;
        typeBerichtRef.current = null;
        setRexTypt(false);
        setGebezigdeTekst('');
        if (isIntro) {
          voegIntroBerichtToe(volledigeTekst);
          introGestartPerSessie.set(introSessieSleutel, 'klaar');
          setIntroVoltooid(true);
        } else {
          voegBerichtToe('rex', volledigeTekst);
        }
        if (volgendeStap === 'genereren_klaar') {
          setStap(volgendeStap);
        }
        // Typindicator uitzetten voor alle andere tabs (niet voor de intro).
        zendTypt(false);
      }
    }, 50);
    typingIntervalRef.current = interval;
  };

  // Bij het wijzigen vanuit de eindcontrole (review) keren we na bevestiging
  // direct terug naar de eindcontrole in plaats van de hele wizard opnieuw
  // door te lopen. Alleen de voertuigdetails-stap blijft verplicht.
  const volgendeStapNaBevestiging = (standaard: string) =>
    directNaarReviewRef.current && returnToStap === 'genereren_klaar' && standaard !== 'voertuig_details' ? 'genereren_klaar' : standaard;

  const vorigeStapVoor = (huidige: string): string | null => {
    if (huidige === 'reisstijl') return 'gezelschap';
    if (huidige === 'datums') return 'reisstijl';
    if (huidige === 'voertuig_keuze') return 'datums';
    if (huidige === 'voertuig_details') return 'voertuig_keuze';
    if (huidige === 'tempo_budget') {
      const vt = profiel.voertuigType;
      const heeftDetails = vt === 'eigen_camper' || vt === 'eigen_caravan'
        || ((vt === 'huur_camper' || vt === 'huur_caravan') && reisStijl !== 'fly_drive');
      return heeftDetails ? 'voertuig_details' : 'voertuig_keuze';
    }
    if (huidige === 'genereren_klaar') return 'tempo_budget';
    return null;
  };

  const vraagTekstVoorStap = (doel: string): string => {
    if (doel === 'gezelschap') {
      return 'Laten we het gezelschap opnieuw bekijken: met wie gaan jullie op avontuur?';
    }
    if (doel === 'reisstijl') {
      return `Jullie kozen eerder voor ${profiel.bestemming || displayBestemming || 'deze bestemming'}. Willen jullie de reisstijl of bestemming aanpassen?`;
    }
    if (doel === 'datums') {
      const periode = profiel.datumsFlexibel
        ? (Number(profiel.totaalNachten) > 0 ? `flexibel, circa ${profiel.totaalNachten} nachten` : 'nog flexibel')
        : (profiel.startDatum && profiel.eindDatum ? `${profiel.startDatum} t/m ${profiel.eindDatum}` : 'nog niet gekozen');
      return `Jullie reisperiode stond op ${periode}. Klopt dat nog, of passen we de datums aan?`;
    }
    if (doel === 'voertuig_keuze') {
      return `Jullie voertuig stond eerder op ${profiel.voertuigType || 'nog geen keuze'}. Willen jullie een ander voertuig kiezen?`;
    }
    if (doel === 'voertuig_details') {
      return 'Laten we de voertuigdetails opnieuw bekijken. Kies het type dat het beste bij jullie past.';
    }
    if (doel === 'tempo_budget') {
      return 'Jullie sfeer, reistempo en budget zijn bijna rond. Willen jullie hier nog iets aan aanpassen?';
    }
    if (doel === 'genereren_klaar') {
      return 'Jullie wensen zijn compleet. Kijk de laatste controle na of pas iets aan.';
    }
    return 'Laten we de vorige keuze nog eens bekijken.';
  };

  const gaNaarVorigeVraag = () => {
    const vorige = vorigeStapVoor(stap);
    if (!vorige) return;
    if (typingIntervalRef.current || typeBerichtRef.current) finaliseerTypAnimatie();
    directNaarReviewRef.current = false;
    reviewHeropenenRef.current = false;
    setStap(vorige);
    startTypeAnimatie(vraagTekstVoorStap(vorige));
    if (isPenHolder && sharedToken && broadcastInteractie) {
      broadcastInteractie(sharedToken, 'stap_wijziging', { stap: vorige, by: eigenNaam || penHolderNaam || null });
    }
  };

  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    // Eerst een eventueel nog lopend ReX-bericht afronden, zodat de volgorde
    // (ReX eerder, dan deze gebruikerskeuze, dan het nieuwe antwoord) klopt.
    if (typingIntervalRef.current || typeBerichtRef.current) finaliseerTypAnimatie();
    voegBerichtToe('gebruiker', gebruikersTekst);
    setReisverslag((prev) => [...prev, gebruikersTekst].slice(-6));
    startTypeAnimatie(rexAntwoord, volgendeStap);
  };

  // Stapbevestiging in gedeelde modus: eerst naar de server (penhouder),
  // daarna altijd door naar de volgende stap. Het pen-model maakt een
  // losse conflictmelding overbodig: wie de pen heeft, beslist.
  const gaVerderNaBevestiging = (stapSleutel: string, profielVoorServer: any, gaVerder: () => void) => {
    // Serverbevestiging op de achtergrond: de gebruiker ziet direct de volgende
    // ReX-chat en de stapovergang, zonder te wachten op een netwerkroundtrip.
    if (isSharedMode && shareRole !== 'view' && onBevestigStap) {
      void onBevestigStap(stapSleutel, profielVoorServer).catch(() => null);
    }
    // Elke gebruiker die bevestigt, gaat lokaal door naar de volgende stap.
    // De stap_wijziging-broadcast (via useEffect op stap) zorgt ervoor dat
    // alle medereizigers dezelfde stap zien. Alleen de penhouder schrijft
    // daadwerkelijk naar de server; viewers zenden hun stap-wijziging uit
    // als UI-sync, maar de server-keuze van de penhouder blijft leidend.
    gaVerder();
  };

  const handleBevestigGezelschap = () => {
    if (!profiel.gezelschap) {
      showToast('Kies eerst met wie je op avontuur gaat.');
      return;
    }
    if ((profiel.gezelschap !== 'Solo' && profiel.gezelschap !== 'Stel') && (!profiel.aantalPersonen || profiel.aantalPersonen < 1)) {
      showToast('Voer het aantal volwassenen in.');
      return;
    }
    const totaalPers = (profiel.aantalPersonen || 2) + (profiel.aantalKinderen || 0);
    const gezelschap = profiel.gezelschap || 'Stel';
    
    // Contextual ReX response based on group type
    let rexReactie = '';
    if (gezelschap === 'Gezin' && profiel.aantalKinderen > 0) {
      rexReactie = `Perfect! Een gezin met ${profiel.aantalKinderen} kind${profiel.aantalKinderen > 1 ? 'eren' : ''} ik focus op fijne, korte etappes en kind vriendelijke stops en verblijven.`;
    } else if (gezelschap === 'Solo') {
      rexReactie = `Lekker! Solo op pad — dan heb je alle vrijheid. Ik zoek de meest avontuurlijke routes en solo-vriendelijke campings voor je uit.`;
    } else if (gezelschap === 'Persoonlijk' && profiel.voorWie) {
      rexReactie = `Wat een mooi gebaar een roadtrip voor ${profiel.voorWie}! Daar maken we samen een onvergetelijke reis van.`;
    } else {
      rexReactie = `Mooi! ${totaalPers} personen aan boord${profiel.huisdierenMee ? ' — inclusief huisdier(en) 🐾, ik zoek alleen huisdiervriendelijke overnachtingslocaties en activiteiten' : ''}.`;
    }
    
    void gaVerderNaBevestiging('gezelschap', profiel, () => reageerLokaal(
      `${gezelschap}: ${profiel.aantalPersonen || 2} volwassenen${profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kinderen` : ''}${profiel.huisdierenMee ? ' 🐾' : ''}`,
      rexReactie,
      volgendeStapNaBevestiging('reisstijl')
    ));
  };

  const handleBevestigDatums = () => {
    if (landenBlokkade) {
      showToast(landenBlokkade);
      return;
    }
    if (profiel.datumsFlexibel) {
      const nachten = Number(profiel.totaalNachten) || 0;
      if (nachten < 1) {
        showToast('Vul een geschatte reisduur van minimaal 1 nacht in.');
        return;
      }
      if ((profiel.multiCountryLijst?.length || 0) >= 2 && heeftEchtTeWeinigNachten(profiel.multiCountryLijst || [], nachten) && !meerlandenAkkoord) {
        showToast('Bevestig eerst dat je begrijpt dat er weinig nachten per land zijn.');
        return;
      }
      void gaVerderNaBevestiging('datums', profiel, () => reageerLokaal(
        `Flexibele data (circa ${nachten} nachten)`,
        `Geen probleem, de exacte data kunnen later. Ik houd voorlopig rekening met ongeveer ${nachten} nachten en plan daarop de route.`,
        volgendeStapNaBevestiging('voertuig_keuze')
      ));
      return;
    }
    if (!profiel.startDatum || !profiel.eindDatum) {
      showToast('Selecteer eerst een begin- en einddatum voor je reis.');
      return;
    }
    if (profiel.eindDatum < profiel.startDatum) {
      showToast('Einddatum moet na begindatum liggen.');
      return;
    }
    if ((profiel.totaalNachten || 0) === 0) {
      showToast('Kies een reisperiode van minimaal 1 nacht.');
      return;
    }
    const nachten = profiel.totaalNachten || 0;
    if ((profiel.multiCountryLijst?.length || 0) >= 2 && heeftEchtTeWeinigNachten(profiel.multiCountryLijst || [], nachten) && !meerlandenAkkoord) {
      showToast('Bevestig eerst dat je begrijpt dat er weinig nachten per land zijn.');
      return;
    }
    let rexReactie = '';
    if (nachten >= 21) {
      rexReactie = `${nachten} nachten — dat is genoeg voor een lange reis.`;
    } else if (nachten >= 14) {
      rexReactie = `${nachten} nachten — de perfecte lengte voor een diepgaande reis. Jullie kunnen comfortabel 2-3 regio's ontdekken.`;
    } else if (nachten >= 7) {
      rexReactie = `${nachten} nachten — compact maar volwaardig. Ik plan een focusroute met de beste highlights in één regio.`;
    } else {
      rexReactie = `${nachten} nachten — een heerlijk kort uitje! Ik houd de etappes kort en de highlights dichtbij.`;
    }
    void gaVerderNaBevestiging('datums', profiel, () => reageerLokaal(
`Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${nachten} nachten)`,
      rexReactie,
      volgendeStapNaBevestiging('voertuig_keuze')
    ));
  };

  const handleBevestigReisstijl = () => {
setProfiel((prev: any) => {
      const updates: any = { ...prev, reisStijl };
      if (reisStijl === 'fly_drive') {
        updates.vertrekLocatie = '';
      }
      return updates;
    });
  };

  const toggleLand = (landNaam: string) => {
    const huidigeLijst: string[] = Array.isArray(profiel.multiCountryLijst) ? profiel.multiCountryLijst : [];
    if (!huidigeLijst.includes(landNaam)) {
      const check = kanLandToevoegen(huidigeLijst, landNaam);
      if (!check.toegestaan) {
        showToast(check.melding || 'Dit land valt buiten het gekozen reisgebied.');
        return;
      }
    }
    setProfiel((prev: any) => {
      const lijst: string[] = Array.isArray(prev.multiCountryLijst) ? [...prev.multiCountryLijst] : [];
      if (!lijst.includes(landNaam)) {
        const check = kanLandToevoegen(lijst, landNaam);
        if (!check.toegestaan) return prev;
      }
      const nieuweLijst = lijst.includes(landNaam)
        ? lijst.filter((l) => l !== landNaam)
        : [...lijst, landNaam];
      return {
        ...prev,
        multiCountryLijst: nieuweLijst,
        // bestemming niet overschrijven: de vrije tekst invoer en handleBevestigBestemming bepalen dat
      };
    });
  };

  const toggleSfeer = (sfeerId: string) => {
    setProfiel((prev: any) => {
      const huidigeSfeer: string[] = Array.isArray(prev.sfeer) ? [...prev.sfeer] : [];
      let nieuweSfeer: string[];
      if (huidigeSfeer.includes(sfeerId)) {
        nieuweSfeer = huidigeSfeer.filter((s) => s !== sfeerId);
      } else {
        nieuweSfeer = [...huidigeSfeer, sfeerId];
      }
      return { ...prev, sfeer: nieuweSfeer };
    });
  };

  const verplaatsMeerland = (index: number, richting: -1 | 1) => {
    setProfiel((prev: any) => {
      const lijst: string[] = Array.isArray(prev.multiCountryLijst) ? [...prev.multiCountryLijst] : [];
      const doel = index + richting;
      if (doel < 0 || doel >= lijst.length) return prev;
      [lijst[index], lijst[doel]] = [lijst[doel], lijst[index]];
      return { ...prev, multiCountryLijst: lijst };
    });
  };
  const verwijderMeerland = (landNaam: string) => {
    setProfiel((prev: any) => ({
      ...prev,
      multiCountryLijst: (Array.isArray(prev.multiCountryLijst) ? prev.multiCountryLijst : []).filter((l: string) => l !== landNaam),
    }));
  };

  const toggleInteresse = (item: string) => {
    setProfiel((prev: any) => {
      const huidig: string[] = Array.isArray(prev.specifiekeInteresses) ? [...prev.specifiekeInteresses] : [];
      const nieuw = huidig.includes(item) ? huidig.filter((i: string) => i !== item) : [...huidig, item];
      return { ...prev, specifiekeInteresses: nieuw };
    });
  };

  const handleBevestigBestemming = async () => {
    if (!reisStijl) {
      showToast('Kies eerst je reisstijl: zelf rijden of vliegen & rijden ter plaatse.');
      return;
    }
    if (landenBlokkade) {
      showToast(landenBlokkade);
      return;
    }
    if (reisStijl === 'fly_drive') {
      if (!profiel.vertrekLocatie || profiel.vertrekLocatie.trim().length === 0) {
        showToast('Vul eerst je vertreklocatie in.');
        return;
      }
      if (!profiel.locatiesZelfde && (!profiel.aankomstLocatie || profiel.aankomstLocatie.trim().length === 0)) {
        return;
      }
    } else {
      if (!profiel.vertrekLocatie || profiel.vertrekLocatie.trim().length === 0) {
        showToast('Vul eerst je vertreklocatie in.');
        return;
      }
    }

    const heeftLandKaart = Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 0;
    const heeftVrijeBestemming = typeof profiel.bestemming === 'string' && profiel.bestemming.trim().length > 0;
    if (!heeftLandKaart && !heeftVrijeBestemming && !autoDetectedCountry) {
      showToast('Kies een land of vul je bestemming in.');
      return;
    }
    // Dubbelklik-guard: de geocode-awaits hieronder kunnen seconden duren;
    // zonder guard zou elke extra klik de handler opnieuw draaien en het
    // gesprek met dubbele berichten vullen.
    if (bestemmingBezigRef.current) return;
    bestemmingBezigRef.current = true;
    setBestemmingBezig(true);
    try {
    // Geocode vertrekLocatie naar lat/lng voor afstand filtering
    const vertrekCoords = await geocodeLocatie(profiel.vertrekLocatie)
      || await geocodeLocatie(profiel.vertrekLocatie, true);
    if (vertrekCoords) {
      setProfiel((prev: any) => ({ ...prev, vertrekLat: vertrekCoords.lat, vertrekLng: vertrekCoords.lng }));
    }
    const isFlyDrive = reisStijl === 'fly_drive';
    const routeStart = isFlyDrive
      ? await geocodeLocatie(startpuntQuery, true)
      : vertrekCoords;
    if (routeStart) {
      setGeocodeReisStart({
        query: startpuntQuery,
        coords: [routeStart.lng, routeStart.lat],
      });
    }
    const routeEnd = isFlyDrive && eindpuntQuery
      ? await geocodeLocatie(eindpuntQuery, true)
      : null;
    if (routeEnd) {
      setGeocodeBestemming({
        query: eindpuntQuery,
        coords: [routeEnd.lng, routeEnd.lat],
        countryCode: routeEnd.countryCode,
      });
    }
    
    const landVanEindpunt = routeEnd?.countryCode
      ? WORLD_DESTINATIONS.find((land) => land.code === routeEnd.countryCode)?.naam
      : undefined;
    if (landVanEindpunt && !(profiel.multiCountryLijst && profiel.multiCountryLijst.length > 0)) {
      setProfiel((prev: { multiCountryLijst?: string[]; [key: string]: unknown }) => ({
        ...prev,
        multiCountryLijst: [landVanEindpunt],
      }));
    }
    const gekozenBestemming = profiel.multiCountryLijst?.length > 0
      ? profiel.multiCountryLijst.join(', ')
      : landVanEindpunt || profiel.bestemming || 'Noorwegen';
    const isMulti = (profiel.multiCountryLijst?.length > 1) || gekozenBestemming.includes(',');

    // Leg de gekozen bestemming vast in profiel.bestemming zodat dashboard, header,
    // autosave en de API dezelfde bestemming zien (fixes "niet overgenomen"-regressie).
    setProfiel((prev: any) => {
      const gekozen = prev.multiCountryLijst?.length > 0 ? prev.multiCountryLijst.join(', ') : (prev.bestemming || 'Noorwegen');
      const updates: any = {
        ...prev,
        bestemming: prev.bestemming && prev.bestemming.trim().length > 0 ? prev.bestemming : gekozen,
        reisStijl,
      };
      return updates;
    });

    // Destination-specific personal insights
    const destinationInsights: Record<string, string> = {
      'Noorwegen': 'Noorwegen is een reisparadijs — fjorden, watervallen en de middernachtzon. Ik ken honderden off-the-beaten-path campings langs de fjorden.',
      'Italië': 'Italië heeft alles: dolce vita, Dolomieten, kust én cultuur. Ik plan slimme routes die de touristentrap omzeilen.',
      'Frankrijk': 'Frankrijk is zo groot en divers — ik focus op de regio die het best bij jullie sfeer past.',
      'Spanje': 'Spanje heeft het langste reisseizoen van Europa. Ik zoek de rustigere plekken buiten de massa.',
      'Kroatië': 'Kroatië heeft de mooiste kustlijn van de Adriatische Zee. Ik plan de route langs de beste baaitjes en eilanden.',
      'Zwitserland': 'Zwitserland is spectaculair maar vereist planning — hoogtebeperkingen, smalle pasroutes. Ik hou dit voor jou bij.',
      'Canada': 'Canada is het ultieme Fly & Drive land — eindeloze bossen, meren en de Rockies. Je vliegt naar de bestemming en huurt ter plekke een voertuig.',
      'Verenigde Staten': 'Van de Pacific Coast Highway tot de nationale parken van de VS. Vlieg naar de bestemming en huur een voertuig ter plekke.',
      'Australië': 'De Great Ocean Road, de Outback en de Whitsundays. Fly & Drive is hier de standaard: vlieg naar de bestemming en huur een voertuig.',
      'Nieuw-Zeeland': 'Van Noord- tot Zuidereiland — Nieuw-Zeeland is gebouwd voor reisreizen. Vlieg naar de bestemming en huur ter plekke.',
      'Zuid-Afrika': 'De Garden Route en de wildreservaten. Vlieg naar de bestemming en huur een 4x4 voertuig ter plekke.',
      'Namibië': 'Woestijn, dune en sterrenhemel. Een avontuurlijk Fly & Drive met een gehuurde 4x4 voertuig.',
      'IJsland': 'Vulkaan, gletsjer en waterval. De Ring Road is een reisklassieker; vlieg naar de bestemming en huur ter plekke.',
      'Ierland': 'De Wild Atlantic Way en groene heuvels. Ideaal voor een korte Fly & Drive reis.',
      'Polen': 'Polen biedt bergen, meren en historische steden. Perfect voor een voertuigreis door Oost-Europa.',
      'Tsjechië': 'Prag, Boheemse wouden en mooie campings. Een gemakkelijke bestemming voor een voertuigreis.',
      'Hongarije': 'De Balaton, Thermale baden en Boedapest. Ideaal voor een ontspannen voertuigreis.',
      'Griekenland': 'Eilanden, azuurblauwe zee en oude ruïnes. Een zonbestemming voor voertuig en ferry.',
      'Turkije': 'Van Istanboel naar Cappadocië — een avontuurlijk voertuigland met diverse landschappen.',
      'Brazilië': 'Amazoneregenwoud, stranden en de Pantanal. Vlieg naar de bestemming en huur ter plekke.',
      'Argentinië': 'Van noord naar zuid — eindeloze afstanden voor een epische Fly & Drive.',
      'Chili': 'De Atacama-woestijn, wijngaarden en Patagonië. Vlieg naar de bestemming en huur ter plekke.',
      'Peru': 'Machu Picchu, de Nazca-lijnen en Amazone. Een cultuur- en natuurbestemming voor avonturiers.',
      'Colombia': 'Koffieplantages, Cartagena en de Andes. Een opkomende Fly & Drive bestemming in Zuid-Amerika.',
      'Ecuador': 'Galápagos-eilanden, de Amazone en de Andes. Compact maar heel divers.',
      'Marokko': 'Woestijn, bergen en souks. Een klassieke Fly & Drive bestemming in Noord-Afrika.',
      'Egypte': 'Piramiden, de Nijl en de Rode Zee. Combineer cultuur met strandvakantie.',
      'Kenia': 'Safari, de Masai Mara en de kust van Mombasa. Het ultieme Afrika-avontuur.',
      'Tanzania': 'Serengeti, Kilimanjaro en Zanzibar. Een top safari-bestemming voor 4x4 voertuigen.',
      'Botswana': 'Okavango-delta en Chobe National Park. Wilde natuur in Southern Africa.',
      'Malawi': 'Malawimeer en vriendelijke mensen. Een verborgen juweel in Zuid-Afrika.',
      'Thailand': 'Tempels, stranden en jungle. Vlieg naar de bestemming en huur ter plekke.',
      'Japan': 'Tempels, kersenbloesem en berglandschaften. Een perfecte mix van traditie en moderniteit.',
      'India': 'De Taj Mahal, Rajasthan en de Himalaya. Kleurrijk en intens.',
      'Vietnam': 'Ha Long Bay, Hoi An en de Mekong-delta. Een parel in Zuidoost-Azië.',
      'Indonesië': 'Bali, Java en duizenden eilanden. Vlieg naar de bestemming en huur ter plekke.',
      'Maleisië': 'De Maleisische archipel, Borneo en straffe steden. Vlieg naar de bestemming en huur ter plekke.',
      'Sri Lanka': 'Theeplantages, olifanten en stranden. Compact en makkelijk te verkennen.',
      'Nepal': 'De Himalaya, Everest en oude tempels. Voor de echte avontuurlijke reiziger.',
    };
    
    const landen = profiel.multiCountryLijst || [];
    let rexTekst = '';
    
    if (isMulti) {
      rexTekst = `Wat een ambitieuze rondreis door ${gekozenBestemming}! Ik stippel een aaneengesloten corridor uit met logische grensovergangen en de mooiste doorgaande routes.`;
    } else {
      const insight = destinationInsights[gekozenBestemming] || `${gekozenBestemming} staat op mijn lijst als top bestemming. Ik ken er de mooiste routes en verborgen campingplekken.`;
     
    }

    const vertrekLabel = reisStijl === 'fly_drive'
      ? `${profiel.vertrekLocatie} → ${profiel.locatiesZelfde ? profiel.vertrekLocatie : profiel.aankomstLocatie}`
      : profiel.vertrekLocatie || 'Nederland';

    const gesprekstitel = reisStijl === 'fly_drive'
      ? `Rondreis ${vertrekLabel} door ${gekozenBestemming}`
      : `Naar ${gekozenBestemming} vanuit ${vertrekLabel}`;
    const volgendProfiel = {
      ...profiel,
      bestemming: profiel.bestemming && profiel.bestemming.trim().length > 0 ? profiel.bestemming : (profiel.multiCountryLijst?.length > 0 ? profiel.multiCountryLijst.join(', ') : landVanEindpunt || 'Noorwegen'),
      reisStijl,
      multiCountryLijst: profiel.multiCountryLijst && profiel.multiCountryLijst.length > 0 ? profiel.multiCountryLijst : (landVanEindpunt ? [landVanEindpunt] : []),
      ...(vertrekCoords ? { vertrekLat: vertrekCoords.lat, vertrekLng: vertrekCoords.lng } : {}),
    };
    await gaVerderNaBevestiging('bestemming_sfeer', volgendProfiel, () => reageerLokaal(
      gesprekstitel,
      rexTekst,
      volgendeStapNaBevestiging('datums')
    ));
    } catch {
      // Bevestiging mislukt (bijv. geocoding): gebruiker kan opnieuw bevestigen.
    } finally {
      bestemmingBezigRef.current = false;
      setBestemmingBezig(false);
    }
  };

  const handleBevestigTempoBudget = () => {
    if (tempoBevestigdRef.current) return;
    const sfeerArr = Array.isArray(profiel.sfeer) && profiel.sfeer.length ? profiel.sfeer : [];
    if (sfeerArr.length === 0) {
      showToast('Kies eerst de sfeer van jullie reis.');
      return;
    }
    if (!profiel.reisritme) {
      showToast('Kies het reistempo.');
      return;
    }
    if (!campingStrategie) {
      showToast('Kies hoe jullie willen overnachten: alle nachten op een camping, een mix of afwisselen.');
      return;
    }
    if (!['Budget', 'Comfort'].includes(String(profiel.budgetNiveau || ''))) {
      showToast('Kies het campingcomfort & dagbudget (Budget of Comfort).');
      return;
    }
    if (campingStrategie !== 'alles' && andereAccommodaties.length === 0) {
      showToast('Kies minimaal één andere accommodatie: Hotels, B&B of Vakantiehuizen.');
      return;
    }
    if (campingStrategie !== 'alles' && !profiel.hotelComfortNiveau) {
      showToast('Kies het comfort & dagbudget voor de andere accommodaties.');
      return;
    }
    if (campingStrategie === 'afwisselend') {
      if (campingSpecifiekeDagen.length === 0) {
        showToast('Kies minimaal één dag waarop jullie op een camping overnachten.');
        return;
      }
      if (campingSpecifiekeDagen.length >= overnachtingsDagen) {
        showToast('Kies ook minimaal één dag voor een andere accommodatie, of kies "Alle nachten op een camping".');
        return;
      }
    }
    const isFlyDriveReis = reisStijl === 'fly_drive';
    const rijHeenNummer = Number(profiel.maxRijUrenHeenreis);
    const rijLokaalNummer = Number(profiel.maxRijUrenOpBestemming);
    if (!isFlyDriveReis && (!(rijHeenNummer > 0) || !(rijLokaalNummer > 0))) {
      showToast('Vul bij beide velden een maximaal aantal rij-uren groter dan 0 in.');
      return;
    }
    const rijHeen = isFlyDriveReis ? 4 : rijHeenNummer;
    const rijLokaal = isFlyDriveReis ? 2 : rijLokaalNummer;
    const sfeer = sfeerArr;
    const interesses = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length ? profiel.specifiekeInteresses : [];
    const strategie: CampingStrategie = campingStrategie;
    const andereTypes = strategie === 'alles' ? [] : andereAccommodaties;
    const campingDagen = strategie === 'afwisselend' ? campingSpecifiekeDagen : [];
    const budget = profiel.budgetNiveau || 'Comfort';
    const hotelBudget = strategie === 'alles' ? '' : (profiel.hotelComfortNiveau || 'Comfort');
    const andereSamenvatting = andereTypes.map((type) => ANDERE_ACCOMMODATIE_LABELS[type]).join(' & ');
    const overnachtingKort = strategie === 'alles'
      ? `Campings: alle nachten (${budget})`
      : strategie === 'mix'
        ? `Mix: campings (${budget}) + ${andereSamenvatting} (${hotelBudget}), ReX bepaalt de verdeling`
        : `Afwisselend: campings op dag ${campingDagen.join(', ')} + ${andereSamenvatting} (${hotelBudget})`;
    const overnachtingRex = strategie === 'alles'
      ? `alle nachten op campings (${budget}-budget)`
      : strategie === 'mix'
        ? `een evenwichtige mix van campings (${budget}-budget) en ${andereSamenvatting} (${hotelBudget}-budget), waarvan ik de verdeling afstem op jullie route`
        : `afwisselend overnachten: campings op dag ${campingDagen.join(', ')} en ${andereSamenvatting} (${hotelBudget}-budget) op de overige nachten`;
    
    // Build a genuinely personalized summary
    let sfeerSamenvatting = sfeer.length > 0 ? sfeer.join(' & ') : 'Avontuur';
    let interesseSamenvatting = interesses.length > 0 ? interesses.slice(0, 3).join(', ') : '';
    
    let rexReactie = `Helder! Ik heb jullie profiel goed begrepen: ${sfeerSamenvatting}, ${overnachtingRex}, max ${rijLokaal}u rijden per dag op locatie`;
    if (interesseSamenvatting) rexReactie += `, met nadruk op ${interesseSamenvatting}`;
    if (profiel.specifiekeWensen?.trim()) rexReactie += `. En ik heb jullie must-sees genoteerd — die komen zeker terug in de planning`;
    rexReactie += `. Jullie wensen zijn compleet — ik ben klaar om jullie route, etappes en overnachtingen uit te werken.`;
    
    const bevestigdProfiel = {
      ...profiel,
      campingStrategie: strategie,
      campingOvernachtingen: true,
      campingSpecifiekeDagen: campingDagen,
      andereAccommodaties: andereTypes,
      hotelOvernachtingen: strategie !== 'alles',
      hotelComfortNiveau: strategie === 'alles' ? '' : (profiel.hotelComfortNiveau || ''),
    };
    tempoBevestigdRef.current = true;
    setTempoWachtOpRex(true);
    void gaVerderNaBevestiging('tempo_budget', bevestigdProfiel, () => reageerLokaal(
      `Heenreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag | ${overnachtingKort}${sfeer.length ? ` | ${sfeerSamenvatting}` : ''}`,
rexReactie,
      volgendeStapNaBevestiging('genereren_klaar')
    ));
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    const isFlyDriveHuur = reisStijl === 'fly_drive' && (optie === 'huur_camper' || optie === 'huur_caravan' || optie === 'huur_auto');
    const isHuurCamperOfCaravan = optie === 'huur_camper' || optie === 'huur_caravan';
    setProfiel((p: any) => ({
      ...p,
      voertuigType: optie,
      gekozenHuurVoertuig: undefined,
      camperType: optie === 'eigen_camper' ? p.camperType : '',
      caravanType: optie === 'eigen_caravan' ? p.caravanType : '',
      verwachtLuxeNiveau: isHuurCamperOfCaravan ? p.verwachtLuxeNiveau : '',
      voertuigEigenVoorkeuren: isHuurCamperOfCaravan ? p.voertuigEigenVoorkeuren : '',
      huurVoertuigTerPlekke: isFlyDriveHuur ? label : p.huurVoertuigTerPlekke,
    }));
    let rexReactie = '';
    const aantal = profiel.aantalPersonen + (profiel.aantalKinderen || 0);
    const bestemming = profiel.bestemming || displayBestemming || 'de bestemming';

    if (isFlyDriveHuur) {
      if (optie === 'huur_camper') {
        rexReactie = `Goed gekozen! Jullie huren een camper ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis.`;
      } else if (optie === 'huur_caravan') {
        rexReactie = `Goed gekozen! Jullie huren een caravan ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis.`;
      } else if (optie === 'huur_auto') {
        rexReactie = `Goed gekozen! Jullie huren een auto ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis.`;
      } else {
        rexReactie = `Goed gekozen! Jullie huren een voertuig ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis.`;
      }
    } else if (optie === 'huur_camper') {
      rexReactie = `Goed gekozen! Ik koppel een huurcamper aan jullie profiel — volledig uitgerust en direct rijgereed. De AI-matchscore baseert zich op jullie reisinput: ${profiel.sfeer?.join(', ') || 'natuur & vrijheid'}, ${aantal} personen, route naar ${bestemming}. Ik bereken welk model optimaal past bij jullie reisdoel:`;
    } else if (optie === 'huur_caravan') {
      rexReactie = `Goed gekozen! Een huurcaravan geeft jullie de vrijheid om de auto los te laten op de camping. Ik zoek modellen die geschikt zijn voor jullie groep van ${aantal} personen:`;
    } else if (optie === 'eigen_camper') {
      rexReactie = `Jullie eigen camper — top! Kies hieronder het campertype (buscamper, alkoof, half integraal of integraal). Dan stem ik de route, hoogte- en lengtebeperkingen en campings daarop af:`;
    } else if (optie === 'eigen_caravan') {
      rexReactie = `Eigen caravan, dat geeft veel vrijheid! Dan kies ik zo meteen het reistempo en de sfeer die bij jullie caravanvakantie passen:`;
    } else if (optie === 'huur_auto') {
      rexReactie = `Auto huren ter plekke! Jullie vliegen naar ${bestemming} en huren daar een auto. Ik bereken de route op basis van een auto:`;
    } else {
      rexReactie = `Fly & Drive gekozen! Jullie vliegen naar ${bestemming} en huren daar een voertuig. Geen lange heenreis — de rondreis start op locatie. Kies nu jullie sfeer, reistempo en dagbudget:`;
    }
    
    const isEigenVoertuig = optie === 'eigen_camper' || optie === 'eigen_caravan' || optie === 'eigen_auto';
    const volgendProfiel = {
      ...profiel,
      voertuigType: optie,
      gekozenHuurVoertuig: undefined,
      verwachtLuxeNiveau: isHuurCamperOfCaravan ? profiel.verwachtLuxeNiveau : '',
      voertuigEigenVoorkeuren: isHuurCamperOfCaravan ? profiel.voertuigEigenVoorkeuren : '',
      huurVoertuigTerPlekke: isFlyDriveHuur ? label : profiel.huurVoertuigTerPlekke,
    };
    void gaVerderNaBevestiging('voertuig_keuze', volgendProfiel, () => {
      if (isEigenVoertuig) {
        // Eigen auto heeft geen voertuigdetails-popup of camperlijst nodig.
        if (optie === 'eigen_auto') {
          setStap(volgendeStapNaBevestiging('tempo_budget'));
          return;
        }
        // Geen ReX-chat ertussen: direct vloeiend doorschuiven naar de
        // voertuigtype-popup (campertype of caravantype).
        setStap(volgendeStapNaBevestiging('voertuig_details'));
        return;
      }
      reageerLokaal(label, rexReactie, volgendeStapNaBevestiging(isFlyDriveHuur ? 'tempo_budget' : 'voertuig_details'));
    });
  };

  const handleBevestigVoertuigDetails = () => {
    if (profiel.voertuigType === 'eigen_camper' && !profiel.camperType) {
      showToast('Selecteer eerst je camper type (buscamper, Alkoof, Half integraal of integraal).');
      return;
    }
    if (profiel.voertuigType === 'eigen_caravan' && !profiel.caravanType) {
      showToast('Selecteer eerst je caravan type (Vouwwagen, Mini / Compact of Standaard).');
      return;
    }
    const naam = gebruikersNaam ? ` ${gebruikersNaam}` : '';
    const voertuig = profiel.gekozenHuurVoertuig;
    const huurTerPlekke = profiel.huurVoertuigTerPlekke;
    const bestemming = profiel.bestemming || displayBestemming || 'je bestemming';
    
    let rexReactie = '';
    if (voertuig) {
      rexReactie = `Uitstekende keuze${naam}! De ${voertuig.title} heeft een ${voertuig.matchPct}% match met jullie reisprofiel. Ik heb alle voertuiggegevens voor ${bestemming}. Kies nu jullie sfeer, reistempo en dagbudget:`;
    } else if (huurTerPlekke) {
      rexReactie = `Goed gekozen${naam}! Jullie huren een ${huurTerPlekke} ter plekke bij ${bestemming}. Ik heb deze informatie opgeslagen. Kies nu jullie sfeer, reistempo en dagbudget:`;
    } else if (profiel.voertuigType === 'eigen_caravan') {
      rexReactie = `Perfect${naam}! Ik heb jullie voertuiggegevens opgeslagen en houd rekening met jullie caravantype${profiel.caravanType ? ` ${profiel.caravanType}` : ''} bij de route. Kies nu jullie sfeer, reistempo en dagbudget:`;
    } else {
      rexReactie = `Perfect${naam}! Ik heb jullie voertuiggegevens opgeslagen en houd rekening met jullie campertype${profiel.camperType ? ` ${profiel.camperType}` : ''} bij de route. Kies nu jullie sfeer, reistempo en dagbudget:`;
    }
    
    void gaVerderNaBevestiging('voertuig_details', profiel, () => reageerLokaal(
      voertuig ? `${voertuig.title} geselecteerd (${voertuig.matchPct}% match)` : huurTerPlekke ? `Huurtherplekke: ${huurTerPlekke}` : 'Eigen voertuig ingesteld',
      rexReactie,
      volgendeStapNaBevestiging('tempo_budget')
    ));
  };

  const handleKiesRouteOptie = (optieNaam: string) => {
    setProfiel((p: any) => ({ ...p, gekozenRouteOptie: optieNaam }));
    
    const bestemming = profiel.bestemming || displayBestemming || 'je bestemming';
    const nachten = profiel.totaalNachten || 0;
    const aantalEtappes = Math.max(Math.round(nachten * 0.7), 3);
    
    // Route-specific personalized confirmations
    let rexReactie = '';
    if (optieNaam.includes('Natuur') || optieNaam.includes('Scenic')) {
      rexReactie = `Perfecte keuze! De scenic route door ${bestemming} geeft jullie de mooiste landschappen. Ik plan nu ${aantalEtappes} etappes langs de meest fotogenieke plekken — inclusief verborgen passen en meren die de meeste toeristen nooit zien. Genereer de volledige planning:`;
    } else if (optieNaam.includes('Comfort') || optieNaam.includes('Direct')) {
      rexReactie = `Slim gekozen! Ontspannen rijden is de beste start van een vakantie. Ik zoek de mooiste ACSI-campings langs brede doorgaande routes, zodat jullie altijd comfortabel aankomen. Genereer de planning:`;
    } else if (optieNaam.includes('Kind') || optieNaam.includes('Thema')) {
      rexReactie = `Dit wordt een geweldige familiereis! Ik houd de etappes kort (max 2u), plan speelterreinen, zwemplekken en interactieve bezienswaardigheden in. De kinderen zullen het geweldig vinden. Klaar om te starten:`;
    } else {
      rexReactie = `Avonturiers! De ontdekkers-route geeft jullie ${bestemming} zoals de locals het kennen — geen toeristentrap, maar authentieke dorpjes en geheime plekken. Ik plan ${aantalEtappes} etappes vol verrassingen. Start de generatie:`;
    }
    
    void gaVerderNaBevestiging('route_voorstellen', { ...profiel, gekozenRouteOptie: optieNaam }, () => reageerLokaal(
      optieNaam,
      rexReactie,
      volgendeStapNaBevestiging('tempo_budget')
    ));
  };

  const wijzigVanuitReview = async (target: string) => {
    // Ook een viewer op telefoon/tablet mag vanuit de eindcontrole wijzigen:
    // daarvoor wordt eerst netjes de pen overgenomen.
    if (isSharedMode && isPenHolder === false && shareRole !== 'view') {
      const gelukt = await onNeemPen?.();
      if (gelukt === false) return;
    }
    setShowReviewModal(false);
    reviewHeropenenRef.current = true;
    directNaarReviewRef.current = true;
    setReturnToStap('genereren_klaar');
    setStap(target);
    if (isPenHolder && sharedToken && broadcastInteractie) {
      broadcastInteractie(sharedToken, 'stap_wijziging', { stap: target, by: eigenNaam || penHolderNaam || null });
    }
  };

  const handleStartGeneratie = async () => {
    if (isPlanningGenereren || wachtOpGeneratieBevestiging) return;
    if (landenBlokkade) {
      showToast(landenBlokkade);
      return;
    }
    if (heeftEchtTeWeinigNachten(profiel.multiCountryLijst || [], profiel.totaalNachten) && !meerlandenAkkoord) {
      showToast('Bevestig eerst dat je begrijpt dat er weinig nachten per land zijn.');
      return;
    }
    // Bij opnieuw proberen vanuit de foutmelding direct het generatiescherm
    // vasthouden (geen flits terug naar de chatwizard).
    if (generationError) setIsPlanningGenereren(true);
    try {
      // onStart wordt pas aangeroepen als alle deelnemers bevestigd hebben en
      // de AI-generatie echt start; daarvoor blijft de wizard gewoon zichtbaar.
      await genereerVolledigeDagPlanning(() => setIsPlanningGenereren(true));
    } finally {
      setIsPlanningGenereren(false);
    }
  };

  useEffect(() => {
    if (stap === 'genereren_klaar' && reviewHeropenenRef.current) {
      reviewHeropenenRef.current = false;
      setShowReviewModal(true);
    }
  }, [stap]);

  const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);

  // ----- Review-samenvatting vóór de AI-run (premium check-out) -----
  const formatReviewDatum = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
  };
  const reviewNachten = (() => {
    if (profiel.datumsFlexibel) return Math.max(0, Number(profiel.totaalNachten) || 0);
    if (profiel.startDatum && profiel.eindDatum) {
      const start = new Date(profiel.startDatum).getTime();
      const eind = new Date(profiel.eindDatum).getTime();
      if (Number.isFinite(start) && Number.isFinite(eind) && eind > start) {
        return Math.round((eind - start) / (1000 * 60 * 60 * 24));
      }
    }
    return Math.max(0, Number(profiel.totaalNachten) || 0);
  })();
  const reviewGezelschap = profiel.gezelschap === 'Stel'
    ? `Stel · ${Number(profiel.aantalPersonen) || 2} volwassenen`
    : profiel.gezelschap === 'Gezin'
      ? `Gezin · ${Number(profiel.aantalPersonen) || 2} volwassenen${Number(profiel.aantalKinderen) ? `, ${profiel.aantalKinderen} kinderen` : ''}`
      : profiel.gezelschap === 'Solo'
        ? 'Solo'
        : profiel.gezelschap === 'Persoonlijk'
          ? `Cadeau-reis${profiel.voorWie ? ` voor ${profiel.voorWie}` : ''}`
          : 'Nog niet gekozen';
  const reviewPeriode = profiel.datumsFlexibel
    ? `Flexibel · circa ${reviewNachten || '?'} nachten`
    : (profiel.startDatum && profiel.eindDatum
      ? `${formatReviewDatum(profiel.startDatum)} – ${formatReviewDatum(profiel.eindDatum)} · ${reviewNachten} nachten`
      : (reviewNachten ? `${reviewNachten} nachten` : 'Nog niet gekozen'));
  const isFlyDriveVoertuig = reisStijl === 'fly_drive';
  const reviewVoertuig = profiel.gekozenHuurVoertuig?.title
    || (profiel.voertuigType === 'eigen_camper'
      ? `Eigen camper${profiel.camperType ? ` · ${profiel.camperType}` : ''}`
      : profiel.voertuigType === 'eigen_caravan'
        ? `Eigen caravan${profiel.caravanType ? ` · ${profiel.caravanType}` : ''}${profiel.autoMerkModel ? ` · ${profiel.autoMerkModel}` : ''}`
        : profiel.voertuigType === 'huur_camper'
          ? (isFlyDriveVoertuig ? 'Camper' : 'Huurcamper via RoadXplorer')
          : profiel.voertuigType === 'huur_caravan'
            ? (isFlyDriveVoertuig ? 'Caravan' : 'Huurcaravan via RoadXplorer')
            : profiel.voertuigType === 'eigen_auto'
              ? 'Eigen auto'
              : profiel.voertuigType === 'huur_auto'
                ? 'Auto'
                : profiel.voertuigType === 'fly_drive'
                ? 'Vlieg & Huur ter plekke'
                : 'Nog niet gekozen');
  const reviewSfeer = Array.isArray(profiel.sfeer) && profiel.sfeer.length > 0 ? profiel.sfeer.join(' & ') : 'Nog niet gekozen';
  const reviewAndereAccommodaties = andereAccommodaties.map((type) => ANDERE_ACCOMMODATIE_LABELS[type]).join(' & ');
  const reviewOvernachting = campingStrategie === 'alles'
    ? `Overnachtingen: alle nachten campings (${profiel.budgetNiveau || 'Comfort'})`
    : campingStrategie === 'mix'
      ? `Overnachtingen: mix campings (${profiel.budgetNiveau || 'Comfort'}) + ${reviewAndereAccommodaties || 'andere accommodaties'} (${profiel.hotelComfortNiveau || 'Comfort'}), ReX verdeelt`
      : campingStrategie === 'afwisselend'
        ? `Overnachtingen: campings op dag ${campingSpecifiekeDagen.length ? campingSpecifiekeDagen.join(', ') : '—'} + ${reviewAndereAccommodaties || 'andere accommodaties'} (${profiel.hotelComfortNiveau || 'Comfort'})`
        : profiel.campingOvernachtingen === false
          ? 'Geen campingovernachtingen'
          : (profiel.budgetNiveau ? `Campingcomfort/budget: ${profiel.budgetNiveau}` : null);
  const reviewOvernachtingKort = campingStrategie === 'alles'
    ? `Alle nachten campings (${profiel.budgetNiveau || 'Comfort'})`
    : campingStrategie === 'mix'
      ? `Mix campings + ${reviewAndereAccommodaties || 'andere accommodaties'}`
      : campingStrategie === 'afwisselend'
        ? `Afwisselend: camping dag ${campingSpecifiekeDagen.length ? campingSpecifiekeDagen.join(', ') : '—'} + ${reviewAndereAccommodaties || 'andere accommodaties'}`
        : (profiel.budgetNiveau || 'Geen camping');
  const reviewTempoBudget = [
    profiel.reisritme ? `Tempo: ${profiel.reisritme}` : null,
    reviewOvernachting,
    campingStrategie ? null : (profiel.hotelOvernachtingen === true
      ? `Hotels: ${profiel.hotelComfortNiveau || 'Comfort'}`
      : profiel.hotelOvernachtingen === false ? 'Geen hotels' : null),
    reviewSfeer !== 'Nog niet gekozen' ? `Sfeer: ${reviewSfeer}` : null,
  ].filter(Boolean).join(' · ') || 'Nog niet gekozen';

  const reviewCampingBand = profiel.campingOvernachtingen !== false && profiel.budgetNiveau === 'Budget'
    ? { min: 20, max: 75 }
    : profiel.campingOvernachtingen !== false && profiel.budgetNiveau === 'Comfort'
      ? { min: 75, max: 150 }
      : null;
  const reviewHotelBand = profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Budget'
    ? { min: 45, max: 75 }
    : profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Comfort'
      ? { min: 90, max: 150 }
      : profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Luxe'
        ? { min: 180, max: null as number | null }
        : null;
  const reviewBudgetBand = reviewCampingBand || reviewHotelBand;
  const reviewBudgetIndicatie = reviewBudgetBand && reviewNachten > 0
    ? reviewBudgetBand.max
      ? `€ ${reviewBudgetBand.min * reviewNachten} – € ${reviewBudgetBand.max * reviewNachten}`
      : `vanaf € ${reviewBudgetBand.min * reviewNachten}`
    : null;
  const reviewBudgetKeuzes = [
    profiel.campingOvernachtingen !== false && profiel.budgetNiveau
      ? `Campings: ${profiel.budgetNiveau} (${profiel.budgetNiveau === 'Budget' ? '€20–€75' : '€75–€150'} p.d.)`
      : null,
    profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau
      ? `${campingStrategie ? `Overige accommodaties (${reviewAndereAccommodaties || 'hotels'})` : 'Hotels'}: ${profiel.hotelComfortNiveau} (${profiel.hotelComfortNiveau === 'Budget' ? '€45–€75' : profiel.hotelComfortNiveau === 'Comfort' ? '€90–€150' : '€180+'} p.d.)`
      : null,
  ].filter(Boolean) as string[];

  // Aandachtspunten op basis van het gekozen voertuigtype; afmetingen alleen
  // als de gebruiker (of het gekozen huurvoertuig) die daadwerkelijk opgaf.
  const reviewVoertuigWaarschuwingen: string[] = [];
  {
    const vt = String(profiel.voertuigType || '');
    const gekozen = profiel.gekozenHuurVoertuig || null;
    const hoogte = Number(profiel.hoogteMeter) || Number(gekozen?.hoogte) || 0;
    const lengte = Number(profiel.lengteMeter) || Number(gekozen?.lengte) || 0;
    const gewicht = Number(profiel.gewichtKg) || 0;
    const maxTrek = Number(profiel.maxTrekgewichtKg) || 0;
    const camperType = String(profiel.camperType || '').toLowerCase();
    const caravanType = String(profiel.caravanType || '').toLowerCase();

    if (reisStijl === 'fly_drive') {
      reviewVoertuigWaarschuwingen.push('Fly & drive: check je rijbewijs (soms is een internationaal rijbewijs verplicht), bagageregels van de vlucht en de huurvoorwaarden/borg van het huurvoertuig.');
    } else if (vt === 'eigen_auto' || vt === 'huur_auto') {
      reviewVoertuigWaarschuwingen.push('Auto: let in steden op milieuzones, parkeertarieven en tolwegen; snelheidsregels en alcoholgrenzen verschillen per land.');
      if (vt === 'huur_auto') reviewVoertuigWaarschuwingen.push('Huurauto: controleer verzekering, borg, brandstofregeling en of je het voertuig in een ander land mag gebruiken.');
    } else if (vt === 'eigen_camper' || vt === 'huur_camper') {
      if (camperType.includes('bus')) {
        reviewVoertuigWaarschuwingen.push('Buscamper: lekker wendbaar, maar let op parkeren in steden, smalle bergwegen en beperkte stahoogte/lengte.');
      } else if (camperType.includes('alkoof') || camperType.includes('half') || camperType.includes('integraal')) {
        reviewVoertuigWaarschuwingen.push('Camper: let op doorrijhoogte (tunnels, bruggen, campings), smalle bergwegen en manoeuvreren in oudere stadscentra.');
      } else {
        reviewVoertuigWaarschuwingen.push('Camper: let onderweg op doorrijhoogte, smalle bergwegen en parkeergelegenheid in oude steden.');
      }
      if (vt === 'huur_camper') reviewVoertuigWaarschuwingen.push('Huurcamper: check borg, verzekering, inleverlocatie en de voorwaarden voor campings/veerboten.');
    } else if (vt === 'eigen_caravan' || vt === 'huur_caravan') {
      if (caravanType.includes('vouw')) {
        reviewVoertuigWaarschuwingen.push('Vouwwagen: licht en makkelijk, maar let op stabiliteit bij wind en voldoende trekgewicht van de auto.');
      } else {
        reviewVoertuigWaarschuwingen.push('Caravan: let op trekgewicht, snelheid en hellingen op bergpassen, extra spiegels en ruimte op veerboten/campings.');
      }
      if (gewicht > 0 && maxTrek > 0 && gewicht > maxTrek) {
        reviewVoertuigWaarschuwingen.push(`Caravangewicht (${gewicht} kg) ligt boven het opgegeven max trekgewicht (${maxTrek} kg). Controleer dit voordat je gaat rijden.`);
      }
      reviewVoertuigWaarschuwingen.push('Controleer of je rijbewijs het combinatiegewicht van auto en caravan dekt.');
      if (vt === 'huur_caravan') reviewVoertuigWaarschuwingen.push('Huurcaravan: check borg, verzekering en inleverlocatie.');
    }

    if ((vt === 'eigen_camper' || vt === 'huur_camper' || vt === 'eigen_caravan' || vt === 'huur_caravan')) {
      if (hoogte >= 3) {
        reviewVoertuigWaarschuwingen.push(`Opgegeven hoogte ${hoogte} m: let op lage tunnels, bruggen en hoogteborden.`);
      }
      if (lengte >= 6) {
        reviewVoertuigWaarschuwingen.push(`smalle bergwegen en drukke centra vragen extra aandacht bij het manoeuvreren.`);
      }
    }
  }

  const geschikteVoertuigen = intelligenteVoertuigen.filter((v) =>
    Number(v.personen) >= totaalReizigers &&
    Number(v.slaapplaatsen) >= totaalReizigers
  );
  const voertuigLijstSleutel = JSON.stringify([
    profiel.voertuigType,
    totaalReizigers,
    profiel.sfeer,
    profiel.budgetNiveau,
    profiel.multiCountryLijst,
    profiel.bestemming,
    profiel.gekozenRouteOptie,
    profiel.camperType,
    profiel.maxAfstandVerhuurder,
  ]);

const aantalVoertuigenGetoond = voertuigPaginering.sleutel === voertuigLijstSleutel
    ? voertuigPaginering.limiet
    : 5;

  // Compleetheid van het reisprofiel (0-100%)
  const compleetheid = (stap === 'genereren_klaar' || stap === 'overzicht_afronding' || (Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0))
    ? 100
    : Math.round(
      [
        profiel.gezelschap ? 1 : 0,
        (profiel.datumsFlexibel ? Number(profiel.totaalNachten) > 0 : Boolean(profiel.startDatum && profiel.eindDatum)) ? 1 : 0,
        (profiel.multiCountryLijst?.length || 0) > 0 || profiel.bestemming ? 1 : 0,
        profiel.voertuigType ? 1 : 0,
        (reisStijl === 'fly_drive' || (Number(profiel.maxRijUrenHeenreis) > 0 && Number(profiel.maxRijUrenOpBestemming) > 0))
          && Boolean(campingStrategie)
          && ['Budget', 'Comfort'].includes(String(profiel.budgetNiveau || ''))
          && (campingStrategie === 'alles' || (andereAccommodaties.length > 0 && Boolean(profiel.hotelComfortNiveau)))
          && (campingStrategie !== 'afwisselend' || (campingSpecifiekeDagen.length > 0 && campingSpecifiekeDagen.length < overnachtingsDagen)) ? 1 : 0,
        profiel.gekozenRouteOptie ? 1 : 0,
        profiel.specifiekeWensen?.trim() ? 1 : 0,
      ].reduce((a, b) => a + b, 0) / 6 * 100
    );

  // Stepper stappen indicator
  // Werkelijke wizardvolgorde (7 stappen): gezelschap ? reisstijl/bestemming ?
  // datums ? voertuigkeuze ? voertuigdetails ? sfeer/tempo ? genereren.
  const STAPPEN_LIJST = [
    { id: 'gezelschap', nr: 1, label: 'Gezelschap' },
    { id: 'reisstijl', nr: 2, label: 'Reisstijl & bestemming' },
    { id: 'datums', nr: 3, label: 'Datums' },
    { id: 'voertuig_keuze', nr: 4, label: 'Voertuigkeuze' },
    { id: 'voertuig_details', nr: 5, label: 'Voertuigdetails' },
    { id: 'tempo_budget', nr: 6, label: 'Sfeer & tempo' },
    { id: 'genereren_klaar', nr: 7, label: 'Klaar om te starten' },
  ];

  // AI insight that updates live as selections change
  const getLiveInsight = (): string => {
    if (stap === 'gezelschap') {
      if (!profiel.gezelschap) return 'Vertel me met wie je reist — dan pas ik alles aan op jullie groep.';
      if (profiel.gezelschap === 'Gezin') return `Ik selecteer automatisch kindvriendelijke campings en korte etappes voor ${profiel.aantalKinderen || 0} kind${(profiel.aantalKinderen || 0) !== 1 ? 'eren' : ''}.`;
      if (profiel.gezelschap === 'Solo') return 'Solo? Dan krijg je de meest avontuurlijke routes én budgetvriendelijke solo-campings van mij.';
      if (profiel.gezelschap === 'Stel') return 'Voor jullie tweeën zoek ik de mooiste rustige plekken en romantische stopplaatsen.';
      return `${profiel.aantalPersonen || 2} personen — ik houd rekening met capaciteit, slaapcomfort en gezelligheid.`;
    }
    if (stap === 'datums') {
      if (profiel.datumsFlexibel) {
        return Number(profiel.totaalNachten) > 0
          ? `De precieze data zijn flexibel; ik houd rekening met ongeveer ${profiel.totaalNachten} nachten.`
          : 'Kies ongeveer hoeveel nachten jullie weg willen; exacte reisdata kunnen later.';
      }
      if (!profiel.startDatum || !profiel.eindDatum) return 'Zodra ik de data weet, bereken ik hoeveel etappes en highlights er passen.';
    const nachten = profiel.totaalNachten || 0;
      if (nachten >= 14) return `${nachten} nachten — perfect voor een echte rondreis. Ik kan meerdere regio’s of zelfs meerdere landen combineren in één logische route.`;
      if (nachten >= 7) return `${nachten} nachten — de ideale lengte voor een volwaardige reis.`;
      return `${nachten} nachten — compact maar waardevol. Ik plan de beste highlights dichtbij.`;
    }
    if (stap === 'reisstijl') {
      const landen = profiel.multiCountryLijst || [];
      if (landen.length === 0) return 'Kies je bestemming — ik geef je een route met de mooiste plekken die erbij passen.';
      if (landen.length >= 3) return `${landen.length} landen — ambitieus! Ik plan logische grensovergangen en de beste doorgaande routes.`;
      if (landen.length === 2) return `${landen.join(' → ')} — mooie combinatie. Ik optimaliseer de overgang tussen de landen.`;
      return `${landen[0]} is een top bestemming. Ik ken er honderden ACSI-campings en verborgen routes.`;
    }
    if (stap === 'tempo_budget') {
      const sfeer = profiel.sfeer || [];
      const budget = profiel.budgetNiveau || 'Comfort';
      const hotelDeel = campingStrategie && campingStrategie !== 'alles'
        ? ` en ${andereAccommodaties.map((type) => ANDERE_ACCOMMODATIE_LABELS[type]).join(' / ') || 'andere accommodaties'} (${profiel.hotelComfortNiveau || 'Comfort'})`
        : '';
      if (sfeer.length === 0) return 'Je sfeerkeuze bepaalt welke highlights en overnachtingen ik voor je selecteer.';
      return `${sfeer.join(' + ')} met ${budget}-budget${hotelDeel} — ik zoek nu overnachtingen die hier perfect bij passen.`;
    }
    if (stap === 'voertuig_keuze') {
      return 'Het voertuig bepaalt mee welke routes en campings geschikt zijn — brede voertuigen kunnen niet overal.';
    }
    if (stap === 'voertuig_details') {
      const voertuig = profiel.gekozenHuurVoertuig;
      if (voertuig) return `✓ ${voertuig.title} geselecteerd (${voertuig.matchPct}% match). Ik pas routes aan op de afmetingen.`;
      return 'Ik bereken real-time welk voertuig het best past bij jouw reisprofiel en gezelschap.';
    }
    if (stap === 'genereren_klaar') {
      const bestemming = displayBestemming || profiel.bestemming || '';
      const isEuropa = (profiel.multiCountryLijst || []).some((l: string) => WORLD_DESTINATIONS.some((d) => d.naam === l && d.regio === 'Europa'));
      const campingText = isEuropa ? 'de beste ACSI-campings' : 'de beste campings en vakantieparken';
      return `Ik analyseer ${bestemming}, bereken alle etappes op basis van jullie tempo en zoek ${campingText} per stop.`;
    }
    return 'ReX is klaar om jouw perfecte route samen te stellen.';
  };

  // Step-specific "what ReX is thinking" labels
  const STAP_CONTEXT: Record<string, { label: string; vraag: string }> = {
    gezelschap: { label: 'voertuigcapaciteit, campingtype, etappelengte', vraag: 'Met wie ga je op avontuur?' },
    datums: { label: 'Aantal etappes, haalbaarheid, seizoensadvies', vraag: 'Wanneer wil je vertrekken?' },
    reisstijl: { label: 'routes, grensovergangen en regionale highlights', vraag: 'Kies je reisstijl en bestemming' },
    tempo_budget: { label: 'campings, dagafstanden, highlights per sfeer', vraag: 'Kies jullie sfeer, reistempo & budget' },
    voertuig_keuze: { label: 'ReX matcht: campings op voertuigtype, routes op toegankelijkheid', vraag: 'Met welk voertuig gaan jullie?' },
    voertuig_details: { label: 'ReX analyseert: camper type, capaciteit en match met route', vraag: 'Kies het meest passende voertuig' },
    genereren_klaar: { label: 'route, etappes en overnachtingen', vraag: 'Jullie wensen zijn compleet' },
  };

  const seizoenWaarschuwingen = seizoenOpgehaald.sleutel === seizoenSleutel ? seizoenOpgehaald.landen : [];

  // Seizoenswaarschuwingen (tekst komt letterlijk uit de database, zie /api/seizoen)
  const seizoenKaarten = seizoenWaarschuwingen.length === 0 ? null : (
    <div className="space-y-3">
      {seizoenWaarschuwingen.map((land) => (
        <div key={land.landCode} className="bg-[#FFF8E6] border border-[#D6A23A]/50 rounded-2xl px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-extrabold text-[#0B2735]">
            <AlertTriangle className="w-4 h-4 text-[#D6A23A] shrink-0" />
            Seizoenswaarschuwing {land.landNaam}
          </p>
          <div className="space-y-2 mt-2">
            {land.blokken.map((blok, i) => (
              <p key={`${land.landCode}-${i}`} className="text-[11px] leading-relaxed text-gray-700">
                <span className="font-extrabold text-[#0B2735]">{blok.label}:</span> {blok.waarschuwing}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  // Pen-model (steal-on-click): wie niet stuurt, ziet de stapbediening in
  // viewer-modus (inert). De generatiestap blijft vrij: bevestigen voor het
  // generatie-quorum moet voor iedereen kunnen. De 'view'-rol krijgt van
  // page.tsx isPenHolder=false en neemt via de handler hieronder nooit over.
  const stapInert = isSharedMode === true && isPenHolder === false && stap !== 'genereren_klaar';
  // Definitieve render-dedupe: identieke ReX/gebruikersteksten nooit dubbel tonen,
  // ook niet als een server-sync en een lokale animatie even naast elkaar staan.
  const zichtbareBerichten = (() => {
    const gezien = new Set<string>();
    const uniek: typeof berichten = [];
    for (const m of berichten) {
      const sleutel = `${m?.afzender || 'rex'}|${String(m?.tekst || '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
      if (gezien.has(sleutel)) continue;
      gezien.add(sleutel);
      uniek.push(m);
    }
    return uniek;
  })();

  // Klik/typ in de wizard neemt de pen over. Capture-fase op de root vangt
  // ook kliks op inerte elementen (hit-testing slaat inert over; het doel
  // valt dan op een voorouder — de capture loopt daar alsnog langs).
  // Vrije zones (chatvenster, gemarkeerd met data-geen-pen) stelen nooit;
  // de deelchat zelf staat buiten deze component en werkt altijd.
  const handlePenSteal = (e: React.PointerEvent | React.FocusEvent) => {
    if (!isSharedMode || shareRole === 'view' || isPenHolder !== false) return;
    // De generatiestap is voor iedereen vrij (quorum-bevestiging): een klik
    // op 'Genereer' mag de pen niet stiekem overnemen.
    if (stap === 'genereren_klaar') return;
    const doel = e.target as HTMLElement | null;
    if (doel?.closest?.('[data-geen-pen]')) return;
    onNeemPen?.();
  };

  return (
    <div 
      className={`rex-wizard ${toonGeneratieScherm
        ? 'fixed inset-0 z-[10000] grid h-dvh w-full grid-cols-1 gap-0 overflow-hidden bg-[#061923] p-2 sm:p-4'
        : 'w-full grid grid-cols-1 lg:grid-cols-12 gap-7 items-start'}`}
      onTouchStart={toonGeneratieScherm ? undefined : handleTouchStart}
      onTouchEnd={toonGeneratieScherm ? undefined : handleTouchEnd}
      onPointerDownCapture={handlePenSteal}
      onFocusCapture={handlePenSteal}
    >

      {/* LINKER KOLOM: CHAT EN INTERACTIEVE WIZARD (6 COLS) */}
      <div className={toonGeneratieScherm ? 'hidden' : 'w-full min-w-0 lg:col-span-5 flex flex-col space-y-3 sm:space-y-5 print:hidden min-h-0 h-auto pb-24 lg:pb-0'}>

        {/* DEELCODE — samen plannen met reisgenoten (gratis, geen account/betaling) */}
        {(onDeelReis || toonDeelcodeInvoer) && (
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-white/60 shadow-[0_8px_40px_-12px_rgba(11,122,123,0.25)] px-4 sm:px-5 py-3 space-y-3">
            {onDeelReis && (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0B2735]">Samen plannen?</p>
                  <p className="text-[11px] text-gray-500 truncate">Deel je reis met een deelcode — gratis, zonder account.</p>
                </div>
                <button
                  type="button"
                  onClick={onDeelReis}
                  className="shrink-0 flex items-center gap-1.5 bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-black px-3.5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Deelcode
                </button>
              </div>
            )}
            {toonDeelcodeInvoer && (
              <div className="border-t border-gray-100 pt-3">
                <p className="text-xs font-bold text-[#0B2735] mb-2">Heb je al een deelcode? Voer die dan hier in.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={deelcodeWaarde ?? ''}
                    onChange={(e) => onDeelcodeChange?.(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={(e) => { if (e.key === 'Enter') onDeelcodeOpen?.(); }}
                    placeholder="12345678"
                    className="flex-1 min-w-0 rounded-xl border border-[#0B2735]/10 bg-white px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition-colors focus:border-[#0B7A7B]/50 font-mono tracking-widest text-center"
                  />
                  <button
                    type="button"
                    disabled={(deelcodeWaarde ?? '').length !== 8}
                    onClick={onDeelcodeOpen}
                    className="px-4 py-2.5 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Open
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CHAT BERICHTEN VENSTER */}
          <div ref={chatContainerRef} data-geen-pen className="relative w-full bg-white/90 backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-[#0B7A7B]/10 shadow-[0_10px_40px_-16px_rgba(11,39,53,0.28)] p-3.5 sm:p-5 space-y-3 max-h-[44dvh] sm:max-h-[380px] overflow-y-auto overscroll-contain scroll-smooth-touch">
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none" />
          {zichtbareBerichten.map((msg: any) => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold shrink-0 shadow-lg overflow-hidden ${msg.afzender === 'rex' ? 'bg-white' : 'bg-gradient-to-br from-[#D6A23A] to-[#B8892F] text-[#0B2735]'}`}>
                {msg.afzender === 'rex' ? <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /> : (gebruikersNaam ? gebruikersNaam.charAt(0).toUpperCase() : 'U')}
              </div>
              <div className={`max-w-[85%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-lg ${msg.afzender === 'rex' ? 'bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-tl-sm border border-white/80' : 'bg-gradient-to-br from-[#0B2735] to-[#071F29] text-white rounded-tr-sm'}`}>
                <p>{msg.tekst}</p>
              </div>
            </div>
          ))}

          {(() => {
            // Eigen typ-animatie (bijv. de persoonlijke intro) gaat altijd
            // vóór een remote typindicator, anders kan de naam van de
            // reisgenoot kort in jouw ReX-bubbel verschijnen.
            const lokaleTypActief = Boolean(rexTypt && gebezigdeTekst);
            const typTekst = String(lokaleTypActief ? gebezigdeTekst : remoteTyptTekst || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const staatAlInChat = typTekst.length > 0 && zichtbareBerichten.some(
              (m: any) => m?.afzender === 'rex' && String(m?.tekst || '').replace(/\s+/g, ' ').trim().toLowerCase() === typTekst
            );
            const toonLokaleTyp = lokaleTypActief && !staatAlInChat;
            const toonRemoteTyp = !toonLokaleTyp && Boolean(isSharedMode && rexTyptRemote && remoteTyptTekst) && !staatAlInChat;
            if (toonLokaleTyp || toonRemoteTyp) {
              return (
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white flex items-center justify-center text-xs sm:text-sm shrink-0 shadow-lg overflow-hidden"><img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /></div>
                  <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                    <p>{toonLokaleTyp ? gebezigdeTekst : remoteTyptTekst}<span className="inline-block w-1.5 h-3.5 bg-gradient-to-b from-[#0B7A7B] to-[#054849] ml-1 animate-pulse"></span></p>
                  </div>
                </div>
              );
            }
            if (!rexTypt && penHolderTypt) {
              // Viewer in gedeelde modus: ReX typt bij de penhouder (presence-flag),
              // zodat ook de meekijker ziet dat ReX bezig is.
              return (
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-sm shrink-0 shadow-lg overflow-hidden"><img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /></div>
                  <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                    <p>ReX typt<span className="animate-pulse">.</span><span className="animate-pulse" style={{ animationDelay: '0.2s' }}>.</span><span className="animate-pulse" style={{ animationDelay: '0.4s' }}>.</span></p>
                  </div>
                </div>
              );
            }
            return null;
          })()}
          <div ref={chatEindeRef} />
        </div>

        {/* INTERACTIEVE STAP FORMULIEREN — bij de intro pas tonen na ReX' welkom */}
        {stap !== 'intro' && (stap !== 'gezelschap' || introVoltooid) && (
          <div className="bg-gradient-to-br from-white via-white to-[#F7FCFB] rounded-3xl border border-[#0B7A7B]/15 shadow-[0_20px_52px_-28px_rgba(11,39,53,0.42)] overflow-hidden min-h-[200px]">
            
            {/* AI CONTEXT HEADER — wat ReX op basis van deze stap berekent */}
            {STAP_CONTEXT[stap] && (
              <div className="bg-gradient-to-r from-[#0B2735] via-[#0B3445] to-[#0B4455] px-5 py-3 flex items-center gap-3 border-b border-[#D6A63A]/25">
                <div className="w-6 h-6 rounded-full bg-[#D6A23A]/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-white font-extrabold text-xs leading-none">{STAP_CONTEXT[stap]?.vraag}</p>
                </div>
                <span className="text-[10px] text-white/40 font-bold shrink-0">
                  {(STAPPEN_LIJST.find(s => s.id === stap)?.nr || 1)} / {STAPPEN_LIJST.length}
                </span>
              </div>
            )}
            
            <div key={stap} className="p-4 sm:p-6 space-y-4 sm:space-y-5 animate-unfold">
            
            {/* Terug naar de vorige vraag (bij iedere stap met een voorganger) */}
            {vorigeStapVoor(stap) && (
              <div className="mb-1">
                <button 
                  type="button"
                  onClick={gaNaarVorigeVraag}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B7A7B]/20 bg-[#F6FBFB] px-2.5 py-1.5 text-[11px] font-bold text-[#0B7A7B] hover:bg-[#EEF9F9] hover:border-[#0B7A7B]/40 transition cursor-pointer min-h-9"
                >
                  <span aria-hidden="true">←</span>
                  Vorige vraag
                </button>
              </div>
            )}

            {/* Gedeelde modus: bevestigingschip per stap */}
            {isSharedMode && stapBevestigingen?.[stap]?.by && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#EEF9F9] border border-teal-200 px-2.5 py-1 text-[10px] font-bold text-[#0B7A7B]">
                <CheckCircle2 className="w-3 h-3" />
                Laatst bevestigd door {stapBevestigingen[stap].by}
              </div>
            )}
            
            {/* Pen-model: als viewer uitleggen waarom de bediening niet reageert */}
            {isSharedMode && isPenHolder === false && shareRole !== 'view' && stap !== 'genereren_klaar' && (
              <div className="rounded-xl bg-[#EEF9F9] border border-teal-200 px-3 py-2.5 text-[11px] font-bold text-[#0B4455] leading-snug">
                Je kijkt mee — {penHolderNaam || 'een reisgenoot'} stuurt nu. Klik op een keuze om over te nemen; chatten kan altijd.
              </div>
            )}

            {/* Stapbediening: inert als een reisgenoot stuurt (viewer-modus) */}
            <div data-stappen-zone inert={stapInert} className={stapInert ? 'opacity-60 transition-opacity' : undefined}>

            {/* 1. GEZELSCHAP */}
            {stap === 'gezelschap' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GEZELSCHAP_OPTIES.map((optie) => {
                    const Icon = optie.icoon;
                    return (
                      <button 
                        key={optie.id} 
                        type="button" 
                        onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie.id, aantalKinderen: optie.id === 'Stel' ? 0 : p.aantalKinderen }))} 
                        className={`relative p-3.5 text-xs font-bold cursor-pointer touch-action-manipulation ${selectieKaartClass(profiel.gezelschap === optie.id)}`}
                      >
                        <span className={selectieIcoonClass(profiel.gezelschap === optie.id, 'mx-auto mb-2 h-9 w-9')}>
                          <Icon className="h-4 w-4" strokeWidth={2.2} />
                        </span>
                        <p className="font-extrabold text-xs">{optie.label}</p>
                        <span className={`text-[10px] mt-0.5 block ${profiel.gezelschap === optie.id ? 'text-white/60' : 'text-gray-500'}`}>{optie.desc}</span>
                        {profiel.gezelschap === optie.id && (
                          <Check className="w-3.5 h-3.5 absolute top-2.5 right-2.5 text-[#F1C96B]" strokeWidth={3} />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Persoonlijk: field for who the trip is for */}
                {profiel.gezelschap === 'Persoonlijk' && (
                  <div className={`p-3.5 ${PREMIUM_PANE_CLASS}`}>
                    <label className={PREMIUM_LABEL_CLASS}>Voor wie is deze reis?</label>
                    <input 
                      type="text" 
                      value={profiel.voorWie || ''} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, voorWie: e.target.value }))} 
                      placeholder="Bijv. Mijn partner, ouders, collega..." 
                      className={PREMIUM_FIELD_CLASS}
                    />
                  </div>
                )}

                {/* Aantal volwassenen en kinderen (kinderen niet vragen bij Stel) */}
                {profiel.gezelschap && (
                  <div className={`grid grid-cols-1 ${profiel.gezelschap !== 'Stel' ? 'sm:grid-cols-2' : ''} gap-3 pt-1`}>
                    <AantalStapper
                      label="Aantal volwassenen"
                      value={Number(profiel.aantalPersonen) || 2}
                      min={1}
                      max={8}
                      suffix="volwassenen"
                      onChange={(next) => setProfiel((p: any) => ({ ...p, aantalPersonen: next }))}
                    />
                    {profiel.gezelschap !== 'Stel' && (
                      <AantalStapper
                        label="Aantal kinderen"
                        value={Number(profiel.aantalKinderen) || 0}
                        min={0}
                        max={6}
                        suffix="kinderen"
                        onChange={(next) => setProfiel((p: any) => ({ ...p, aantalKinderen: next }))}
                      />
                    )}
                  </div>
                )}

                <label className={`flex items-center space-x-3 px-4 py-3 cursor-pointer ${PREMIUM_PANE_CLASS}`}>
                  <div className="relative flex items-center justify-center">
                    <input 
                      type="checkbox" 
                      checked={profiel.huisdierenMee} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked, aantalHuisdieren: e.target.checked ? p.aantalHuisdieren : 0 }))}
                      className="w-5 h-5 appearance-none rounded-lg border-2 border-[#0B2735]/20 bg-white checked:bg-[#0B7A7B] checked:border-[#0B7A7B] checked:after:content-['✓'] checked:after:absolute checked:after:text-white checked:after:text-xs checked:after:font-bold checked:after:top-[-1px] checked:after:left-[4px] cursor-pointer transition-all"
                    />
                  </div>
                  <span className={`text-xs font-bold ${profiel.huisdierenMee ? 'text-[#0B7A7B]' : 'text-[#0B2735]'}`}>
                    <PawPrint className="w-4 h-4 inline mr-1" /> Huisdieren gaan gezellig mee
                  </span>
                </label>

                {profiel.huisdierenMee && (
                  <AantalStapper
                    label="Aantal huisdieren"
                    value={Number(profiel.aantalHuisdieren) || 0}
                    min={0}
                    max={8}
                    suffix="huisdieren"
                    onChange={(next) => setProfiel((p: any) => ({ ...p, aantalHuisdieren: next }))}
                  />
                )}

                <button
                  onClick={handleBevestigGezelschap} 
                  className={bevestigKnopClass()}
                >
                  Bevestig gezelschap &rarr;
                </button>
              </div>
            )}

{/* 2. DATUMS */}
            {stap === 'datums' && (
              <div className="space-y-4">
                <div className={`p-4 ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4 text-[#0B7A7B]" />
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]/80 mb-0 shrink-0">Reisdatum</label>
                  </div>
                  <label className="mb-3 flex items-start gap-3 rounded-xl border border-[#0B2735]/10 bg-white p-3 cursor-pointer shadow-[0_8px_20px_-18px_rgba(11,39,53,0.4)]">
                    <input
                      type="checkbox"
                      checked={Boolean(profiel.datumsFlexibel)}
                      onChange={(e) => {
                        const flexibel = e.currentTarget.checked;
                        setProfiel((p: Record<string, unknown>) => ({
                          ...p,
                          datumsFlexibel: flexibel,
                          startDatum: flexibel ? '' : p.startDatum,
                          eindDatum: flexibel ? '' : p.eindDatum,
                          totaalNachten: flexibel ? p.totaalNachten : 0,
                        }));
                      }}
                      className="mt-0.5 h-4 w-4 accent-[#0B7A7B]"
                    />
                    <span>
                      <span className="block text-xs font-bold text-[#0B2735]">Mijn reisdata zijn flexibel</span>
                      <span className="mt-0.5 block text-[11px] text-gray-500">Kies dan alleen een geschatte reisduur.</span>
                    </span>
                  </label>

                  {profiel.datumsFlexibel ? (
                    <div className="rounded-2xl border border-[#0B2735]/10 bg-white p-4">
                      <label htmlFor="geschatte-reisduur" className="mb-2 block text-xs font-bold text-[#0B2735]">
                        Hoeveel nachten willen jullie ongeveer reizen?
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="geschatte-reisduur"
                          type="number"
                          min={1}
                          max={60}
                          step={1}
                          value={profiel.totaalNachten || ''}
                          onChange={(e) => {
                            const nachten = Number(e.currentTarget.value) || 0;
                            setProfiel((p: Record<string, unknown>) => ({
                              ...p,
                              totaalNachten: Math.min(60, Math.max(0, Math.floor(nachten))),
                            }));
                          }}
                          className="w-24 rounded-xl border border-[#0B2735]/10 bg-white px-3 py-2 text-sm font-bold text-[#0B2735] outline-none transition-colors focus:border-[#0B7A7B]/50"
                        />
                        <span className="text-xs font-medium text-gray-600">nachten (1–60)</span>
                      </div>
                      <p className="mt-2 text-[11px] text-gray-500">De route wordt alvast op deze geschatte duur afgestemd; exacte data kun je later toevoegen.</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-[#0B2735]/10 p-3 shadow-[0_10px_26px_-20px_rgba(11,39,53,0.4)] overflow-x-auto">
                    <DayPicker
                      mode="range"
                      numberOfMonths={1}
                      month={visibleMonth ?? (profiel.startDatum ? parseISO(profiel.startDatum) : new Date())}
                      onMonthChange={(maand) => {
                        setVisibleMonth?.(maand);
                        if (isSharedMode && sharedToken && broadcastKalenderMaand) {
                          void broadcastKalenderMaand(sharedToken, maand);
                        }
                      }}
                      locale={nl}
                      weekStartsOn={1}
                      formatters={{
                        formatWeekdayName: (date) => ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'][date.getDay()],
                      }}
                      selected={{
                        from: profiel.startDatum ? parseISO(profiel.startDatum) : undefined,
                        to: profiel.eindDatum ? parseISO(profiel.eindDatum) : undefined,
                      }}
                      onSelect={(range) => {
                        setProfiel((p: any) => ({
                          ...p,
                          datumsFlexibel: false,
                          startDatum: range?.from ? format(range.from, 'yyyy-MM-dd') : '',
                          eindDatum: range?.to ? format(range.to, 'yyyy-MM-dd') : '',
                          totaalNachten: range?.from && range?.to ? p.totaalNachten : 0,
                        }));
                      }}
                      disabled={{ before: new Date() }}
                      showOutsideDays={false}
                      classNames={{
                        root: 'rdp',
                        month: 'space-y-2',
                        months: 'relative flex flex-row gap-4 justify-center',
                        month_caption: 'flex items-center justify-center py-1 px-16',
                        caption_label: 'font-bold text-sm text-[#0B2735]',
                        nav: 'absolute top-0 left-0 z-10 flex items-center gap-1',
                        button_previous: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                        button_next: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                        weeks: 'flex flex-col gap-1.5 min-h-[15rem]',
                        week: 'flex gap-[2px]',
                        weekdays: 'flex gap-[2px]',
                        weekday: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] text-center text-[10px] font-bold text-gray-500 uppercase',
                        day: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] h-[1.75rem] sm:h-[2rem] md:h-[2.2rem] flex items-center justify-center text-xs font-medium text-[#0B2735] rounded-lg hover:bg-[#0B7A7B]/10 transition',
                        day_button: 'w-full h-full flex items-center justify-center',
                        selected: 'bg-[#0B7A7B] text-white hover:bg-[#0B4455]',
                        range_start: 'bg-[#0B7A7B] text-white rounded-l-lg',
                        range_end: 'bg-[#0B7A7B] text-white rounded-r-lg',
                        range_middle: 'bg-[#0B7A7B]/20 text-[#0B7A7B] rounded-none',
                        today: 'ring-2 ring-[#D6A23A]',
                        outside: 'text-gray-300',
                        disabled: 'text-gray-300 cursor-not-allowed opacity-50 line-through',
                      }}
                    />
                  </div>
                  )}
                </div>

                {/* Live calculation preview */}
                {profiel.totaalNachten > 0 && (
                  <div className="bg-[#EEF9F9] border border-teal-200 rounded-2xl px-4 py-3 flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-[#0B7A7B] shrink-0" />
                    <div>
                      <p className="text-xs font-extrabold text-[#0B2735]">{profiel.datumsFlexibel ? 'Circa ' : ''}{profiel.totaalNachten} nachten — {profiel.totaalNachten >= 14 ? 'een volwaardige rondreis!' : profiel.totaalNachten >= 7 ? 'een mooie vakantielengte.' : 'compact en krachtig.'}</p>
                      <p className="text-[11px] text-[#0B7A7B] font-medium">ReX plant ca. {Math.max(Math.round(profiel.totaalNachten * 0.75), 3)} etappes voor deze reisduur.</p>
                    </div>
                  </div>
                )}

                {seizoenKaarten}

                {landenBlokkade && (
                  <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                    <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                    </p>
                    <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                  </div>
                )}

                {!landenBlokkade && meerlandenLijst.length >= 2 && meerlandenWaarschuwingenLijst.length > 0 && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
                    <p className="text-xs font-extrabold text-[#0B2735]">Let op: reisduur en landen</p>
                    <ul className="space-y-1.5">
                      {meerlandenWaarschuwingenLijst.map((w) => (
                        <li key={w.id} className="text-[11px] text-amber-950 flex items-start gap-2">
                          <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                          <span><strong>{w.titel}:</strong> {w.tekst}</span>
                        </li>
                      ))}
                    </ul>
                    {heeftWeinigNachten && (
                      <label className="flex items-start gap-2.5 rounded-xl bg-white/80 border border-amber-200 p-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={meerlandenAkkoord}
                          onChange={(e) => setMeerlandenAkkoord(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#0B2735]"
                        />
                        <span className="text-[11px] font-bold text-[#0B2735] leading-snug">
                          Ik begrijp dat er weinig nachten per land zijn; ReX plant kortere stops en verdeelt de dagen zo goed mogelijk.
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <button 
                  onClick={handleBevestigDatums} 
                  disabled={Boolean(landenBlokkade) || (heeftWeinigNachten && !meerlandenAkkoord)}
                  className={bevestigKnopClass()}
                >
                  Bevestig reisperiode &rarr;
                </button>
              </div>
            )}

            {/* 3. REISSTIJL (Zelf rijden of vliegen) */}
            {stap === 'reisstijl' && (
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
                    { id: 'fly_drive' as const, titel: 'Vliegen & rijden ter plaatse', sub: 'Vlucht + huurvoertuig op locatie', Icon: Plane },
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
            )}

            {/* 5. BESTEMMING & MEERDERE LANDEN (MULTI-COUNTRY) */}
            {stap === 'reisstijl' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-t border-gray-100 pt-4">
                  <Globe className="w-4 h-4 text-[#0B7A7B]" />
                  <h4 className="font-extrabold text-sm text-[#0B2735]">Bestemming kiezen</h4>
                </div>

                {/* Vertrek vanaf input */}
                <div className="relative group">
                  {reisStijl === 'fly_drive' && (
                    <label htmlFor="rondreis-startpunt" className="mb-1.5 block text-xs font-bold text-[#0B2735]">
                      Startpunt rondreis
                    </label>
                  )}
                  <MapPin className={`absolute left-3.5 ${reisStijl === 'fly_drive' ? 'top-[2.25rem]' : 'top-3.5'} w-4 h-4 text-[#0B7A7B]`} />
                  <input
                    id="rondreis-startpunt"
                    type="text"
                    value={profiel.vertrekLocatie}
                    onChange={(e) => setProfiel((p: any) => ({
                      ...(reisStijl === 'fly_drive' ? clearCountrySelection(p) : p),
                      vertrekLocatie: e.target.value,
                      aankomstLocatie: reisStijl === 'fly_drive' && p.locatiesZelfde ? e.target.value : p.aankomstLocatie,
                    }))}
                    placeholder={reisStijl === 'fly_drive' ? 'Bijv. Vancouver' : 'Waar vertrek je vandaan?'}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-sm font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-sm placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                    style={{ fontSize: '14px' }}
                    required
                  />
                </div>

                {/* Popup wanneer vertreklocatie leeg is */}
                {/* Fly & drive route endpoint */}
                {reisStijl === 'fly_drive' && (
                  <div className="relative group">
                    <label htmlFor="rondreis-eindpunt" className="mb-1.5 block text-xs font-bold text-[#0B2735]">
                      Eindpunt rondreis
                    </label>
                    <MapPin className="absolute left-3.5 top-[2.25rem] w-4 h-4 text-[#0B7A7B]" />
                    <input
                      id="rondreis-eindpunt"
                      type="text"
                      value={profiel.aankomstLocatie}
                      onChange={(e) => setProfiel((p: any) => ({
                        ...clearCountrySelection(p),
                        aankomstLocatie: e.target.value,
                      }))}
                      placeholder="Bijv. Calgary"
                      className={`w-full pl-10 pr-4 py-3 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-sm font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-sm placeholder:text-gray-400 focus:border-[#0B7A7B]/50 ${profiel.locatiesZelfde ? 'bg-[#F0FDF4] border-[#10B981]/30' : ''}`}
                      style={{ fontSize: '14px' }}
                      required
                      disabled={profiel.locatiesZelfde}
                    />
                  </div>
                )}

                {/* Sync checkbox */}
                {reisStijl === 'fly_drive' && (
                  <label className={`flex items-center space-x-2 px-4 py-3 cursor-pointer ${PREMIUM_PANE_CLASS}`}>
                    <input
                      type="checkbox"
                      checked={profiel.locatiesZelfde}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setProfiel((p: any) => ({
                          ...clearCountrySelection(p),
                          locatiesZelfde: checked,
                          aankomstLocatie: checked ? p.vertrekLocatie : p.aankomstLocatie,
                        }));
                      }}
                      className="w-4 h-4 accent-[#0B7A7B]"
                    />
                    <span className="text-sm font-bold text-[#0B2735]">Rondreis begint en eindigt op hetzelfde punt</span>
                  </label>
                )}

                {/* Filter & Search */}
                <div className="space-y-3">
                  {autoDetectedCountry ? (
                    <div className={`flex items-center gap-2 p-3 text-sm text-[#0B2735] ${PREMIUM_PANE_CLASS}`}>
                      <MapPin className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
                      <span>
                        Land automatisch herkend op basis van start- en eindpunt: <strong>{autoDetectedCountry.naam}</strong>.
                        Pas een rondreislocatie aan om dit te wijzigen.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full min-w-[0]">
                        {[
                          { id: 'populair', label: 'Populaire Keuzes', Icon: Sparkles },
                          { id: 'europa', label: 'Europa', Icon: Globe },
                          { id: 'noord_amerika', label: 'Noord-Amerika', Icon: Map },
                          { id: 'zuid_amerika', label: 'Zuid-Amerika', Icon: Map },
                          { id: 'oceanie', label: 'Oceanië', Icon: Waves },
                          { id: 'afrika', label: 'Afrika', Icon: Sun },
                        ].map((tab) => {
                          const actief = activeTab === tab.id;
                          const Icon = tab.Icon;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => { setActiveTab(tab.id); setShowAllCountries(false); }}
                              aria-pressed={actief}
                              className={`flex items-center gap-2 px-2.5 py-2 ${selectieKaartClass(actief)}`}
                            >
                              <span className={selectieIcoonClass(actief, 'h-7 w-7')}>
                                <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                              </span>
                              <span className="min-w-0 flex-1 text-[11px] font-extrabold leading-tight">{tab.label}</span>
                              {actief && <Check className="h-3.5 w-3.5 shrink-0 text-[#F4D28A]" strokeWidth={3} />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Zoek land of regio..."
                          className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-[10px] placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                          style={{ fontSize: '14px' }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Geselecteerde landen in routevolgorde */}
                  {meerlandenLijst.length > 1 && (
                    <div className={`p-3.5 space-y-2 ${PREMIUM_PANE_CLASS}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Gekozen landen · routevolgorde</p>
                        <span className="text-[10px] font-bold text-gray-500">
                          {meerlandenLijst.length} {meerlandenLijst.length === 1 ? 'land' : 'landen'}
                          {Number(profiel.totaalNachten) > 0 ? ` · ${profiel.totaalNachten} nachten · ±${Math.max(1, Math.floor(Number(profiel.totaalNachten) / meerlandenLijst.length))} per land` : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {meerlandenLijst.map((landNaam, idx) => (
                          <span key={landNaam} className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A637]/40 bg-white/95 px-2 py-1.5 text-[11px] font-extrabold text-[#0B2735] shadow-[0_6px_16px_-8px_rgba(11,39,53,0.35)]">
                            <span className="rex-medaille rex-medaille--sm relative shrink-0" aria-hidden="true">
                              <span className="rex-medaille-inner">{idx + 1}</span>
                            </span>
                            {landNaam}
                            <button type="button" onClick={() => verplaatsMeerland(idx, -1)} disabled={idx === 0} aria-label="Land naar voren" className="text-gray-400 hover:text-[#0B2735] disabled:opacity-25 cursor-pointer px-0.5">↑</button>
                            <button type="button" onClick={() => verplaatsMeerland(idx, 1)} disabled={idx === meerlandenLijst.length - 1} aria-label="Land naar achteren" className="text-gray-400 hover:text-[#0B2735] disabled:opacity-25 cursor-pointer px-0.5">↓</button>
                            <button type="button" onClick={() => verwijderMeerland(landNaam)} aria-label={`${landNaam} verwijderen`} className="text-gray-400 hover:text-rose-600 cursor-pointer px-0.5">×</button>
                          </span>
                        ))}
                      </div>
                      {meerlandenLijst.length >= 2 && (
                        <p className="text-[10px] text-[#0B4455] leading-snug">
                          De volgorde hierboven is de routevolgorde die ReX aanhoudt. Gebruik ↑↓ om te wisselen.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Destination Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {filteredDestinations.map((land) => {
                      const isAutomatischGekozen = autoDetectedCountry?.code === land.code;
                      const isGekozen = isAutomatischGekozen || (profiel.multiCountryLijst || []).includes(land.naam);
                      const volgordeNummer = meerlandenLijst.indexOf(land.naam) + 1;
                      const toevoegCheck = isGekozen ? { toegestaan: true } : kanLandToevoegen(meerlandenLijst, land.naam);
                      const isNietCombineerbaar = !isGekozen && !toevoegCheck.toegestaan;
                      return (
                        <button
                          key={land.code}
                          type="button"
                          aria-pressed={isGekozen}
                          disabled={isAutomatischGekozen || isNietCombineerbaar}
                          title={isNietCombineerbaar ? (toevoegCheck.melding || 'Niet combineerbaar met de gekozen landen') : undefined}
                          onClick={() => toggleLand(land.naam)}
                          className={`relative group rounded-2xl overflow-hidden border transition-all duration-200 ${
                            isNietCombineerbaar
                              ? 'border-gray-100 opacity-45 saturate-50 cursor-not-allowed'
                              : isGekozen
                                ? 'border-[#D6A637] shadow-[0_0_0_2px_rgba(214,166,55,0.45),0_18px_34px_-20px_rgba(6,25,35,0.55)]'
                                : 'border-gray-100 hover:border-[#0B7A7B]/50 hover:shadow-md'
                          }`}
                        >
                          <img
                            src={countryImages[land.code] || IMAGE_MAP[land.code] || fallbackImage(land.naam)}
                            alt={land.naam}
                            className="w-full h-44 object-cover"
                            loading="lazy"
                            onError={(e) => {
                              const img = e.target as HTMLImageElement;
                              const vervanger = IMAGE_MAP[land.code] || fallbackImage(land.naam);
                              if (!img.dataset.fallbackGebruikt && img.src !== vervanger) {
                                img.dataset.fallbackGebruikt = '1';
                                img.src = vervanger;
                              }
                            }}
                          />
                          <div className="absolute inset-0 bg-black/45 group-hover:bg-black/35 transition-all duration-200"></div>
                          <div className="absolute bottom-0 left-0 right-0 p-3">
<div className="flex items-center gap-2">
                               <span className="text-sm font-bold text-white truncate">{land.naam}</span>
                             </div>
                          </div>
                          {isGekozen && meerlandenLijst.length > 1 && (
                            <span
                              className="rex-medaille absolute top-2.5 right-2.5"
                              aria-label={volgordeNummer > 0 ? `${volgordeNummer}e land in de route` : 'Gekozen'}
                            >
                              <span className="rex-medaille-inner">
                                {volgordeNummer > 0 ? volgordeNummer : <Check className="w-4 h-4" />}
                              </span>
                            </span>
                          )}
                          {isNietCombineerbaar && (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#061923]/80 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-white/85 backdrop-blur-sm">
                              <Lock className="h-3 w-3 text-[#E9C16F]" /> Ander gebied
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer button */}
                  <button
                    onClick={() => { setShowAllCountries(true); setActiveTab('populair'); setSearchQuery(''); }}
                    className="w-full py-3 rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-[#0B2735] font-extrabold text-xs shadow-[0_10px_24px_-20px_rgba(11,39,53,0.4)] hover:border-[#0B7A7B]/50 hover:bg-white transition cursor-pointer"
                  >
                    Toon alle {WORLD_DESTINATIONS.length} landen
                  </button>
                </div>

                {/* Vrij invoerveld */}
                <div>
                  <label className={PREMIUM_LABEL_CLASS}>Specifieke regio, stad of bestemming (optioneel)</label>
                  <input
                    type="text"
                    value={specifiekeRegioWaarde}
                    onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))}
                    placeholder={reisStijl === 'fly_drive' ? 'Bijv. Vancouver, Calgary, Kaapstad...' : 'Bijv. Loire-vallei, Dolomieten, Geirangerfjord...'}
                    className="w-full px-4 py-2.5 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-[10px] placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                    style={{ fontSize: '14px' }}
                  />
                  {reisStijl === 'fly_drive' && (
                    <p className="text-[10px] text-[#0B7A7B] font-bold mt-1">
                      Je vliegt naar de bestemming en huurt er een voertuig ter plekke. Geen lange heenreis met het voertuig.
                    </p>
                  )}
                </div>

                {seizoenKaarten}

                {landenBlokkade && (
                  <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                    <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                    </p>
                    <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                  </div>
                )}

                {!landenBlokkade && meerlandenLijst.length >= 2 && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
                    <p className="text-xs font-extrabold text-[#0B2735]">Meerdere landen: controleer de route</p>
                    <p className="text-[11px] text-amber-900/90 leading-snug">
                      Jullie bezoeken: {meerlandenLijst.map((l, i) => `${i + 1}. ${l}`).join(' → ')}. ReX plant logische grensovergangen en verdeelt de dagen over deze landen.
                    </p>
                    {meerlandenWaarschuwingenLijst.length > 0 && (
                      <ul className="space-y-1.5">
                        {meerlandenWaarschuwingenLijst.map((w) => (
                          <li key={w.id} className="text-[11px] text-amber-950 flex items-start gap-2">
                            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span><strong>{w.titel}:</strong> {w.tekst}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button
                  onClick={handleBevestigBestemming}
                  disabled={!reisStijl || bestemmingBezig || Boolean(landenBlokkade)}
                  className={bevestigKnopClass()}
                >
                  {bestemmingBezig ? 'Bezig met zoeken…' : <>Bevestig bestemming &rarr;</>}
                </button>
              </div>
            )}

            {/* 4. TEMPO & SFEER SELECTIE */}
            {stap === 'tempo_budget' && !tempoWachtOpRex && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Gauge className="w-5 h-5 text-[#0B7A7B]" /> Sfeervoorkeur &amp; Reistempo
                  </h3>
                  <span className="rounded-full border border-[#0B7A7B]/15 bg-[#F4FAF9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]">Stap 6 van 7</span>
                </div>

                {/* Sfeer cards (Natuur vs Steden vs Kust vs Avontuur) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 block">Wat voor soort reis zoeken jullie?</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SFEER_OPTIES.map((sf) => {
                      const Icon = sf.icoon;
                      const isActief = (profiel.sfeer || []).includes(sf.id);
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => toggleSfeer(sf.id)}
                          className={`relative flex items-start gap-3 p-3.5 ${selectieKaartClass(isActief)}`}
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

                {/* Rijtijden: touch-vriendelijke steppers i.p.v. lastige mobiele sliders */}
                {reisStijl !== 'fly_drive' && (
                  <div className="space-y-3">
                    <AantalStapper
                      label="Max rij-uren per dag naar de bestemming (heenreis)"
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
                )}

                {/* Overnachtingsstrategie: campings + eventueel andere accommodaties */}
                <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                  <div>
                    <label className="block text-xs font-extrabold text-[#0B2735]">Hoe willen jullie overnachten?</label>
                    <p className="mt-0.5 text-[10px] font-medium text-gray-500">Kies hoe de overnachtingen over de reis verdeeld worden.</p>
                  </div>
                  <div className="space-y-2">
                    {CAMPING_STRATEGIE_OPTIES.map(({ id, titel, beschrijving, Icon }) => {
                      const actief = campingStrategie === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => kiesCampingStrategie(id)}
                          aria-pressed={actief}
                          className={`flex w-full items-center gap-3 px-3.5 py-3 ${selectieKaartClass(actief)}`}
                        >
                          <span className={selectieIcoonClass(actief, 'h-8 w-8')}>
                            <Icon className="h-4 w-4" strokeWidth={2.2} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-extrabold leading-tight">{titel}</span>
                            <span className={`mt-0.5 block text-[10px] leading-snug ${actief ? 'text-white/60' : 'text-gray-500'}`}>{beschrijving}</span>
                          </span>
                          {actief && <Check className="h-3.5 w-3.5 shrink-0 text-[#F1C96B]" strokeWidth={3} />}
                        </button>
                      );
                    })}
                  </div>
                  {campingStrategie === 'afwisselend' && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-extrabold text-[#0B2735]">Specifieke dagen — op welke dagen op een camping?</p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {Array.from({ length: overnachtingsDagen }, (_, index) => index + 1).map((dag) => {
                          const actief = campingSpecifiekeDagen.includes(dag);
                          return (
                            <button
                              key={dag}
                              type="button"
                              onClick={() => toggleCampingDag(dag)}
                              aria-pressed={actief}
                              className={`py-2 text-center text-[11px] font-extrabold ${selectieKaartClass(actief, 'text-center')}`}
                            >
                              DAG {dag}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] leading-relaxed text-gray-500">
                        Geselecteerde dagen zijn campingdagen; de overige nachten plannen we in de gekozen andere accommodatie.
                      </p>
                    </div>
                  )}
                </div>

                {campingStrategie && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#0B2735] block">Welk campingcomfort en dagbudget past bij jullie?</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {[
                          { niveau: 'Budget', prijs: '€20 - €75 p.d.', desc: 'Eenvoudige campings' },
                          { niveau: 'Comfort', prijs: '€75 - €150 p.d.', desc: 'Goede campings' },
                        ].map((item) => (
                          <button
                            key={item.niveau}
                            type="button"
                            onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: item.niveau }))}
                            className={`relative p-3.5 ${selectieKaartClass(profiel.budgetNiveau === item.niveau)}`}
                          >
                            <p className="font-extrabold text-xs">{item.niveau}</p>
                            <p className={`text-[11px] font-bold mt-0.5 ${profiel.budgetNiveau === item.niveau ? 'text-[#F1C96B]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                            <p className={`text-[10px] mt-1 ${profiel.budgetNiveau === item.niveau ? 'text-white/60' : 'text-gray-500'}`}>{item.desc}</p>
                            {profiel.budgetNiveau === item.niveau && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={PREMIUM_LABEL_CLASS}>Campingvoorkeur</label>
                      <div className="relative">
                        <select value={profiel.campingVoorkeur || 'Kwaliteitscampings met goede faciliteiten'} onChange={(e) => setProfiel((p: any) => ({ ...p, campingVoorkeur: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                          <option>Kwaliteitscampings met goede faciliteiten</option>
                          <option>Kleine Natuurcampings</option>
                          <option>Familiecampings</option>
                          <option>Luxe campings</option>
                          <option>Camperplaatsen</option>
                          <option>Mix van campings & Camperplaatsen</option>
                        </select>
                        <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {campingStrategie && campingStrategie !== 'alles' && (
                  <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                    <div>
                      <label className="block text-xs font-extrabold text-[#0B2735]">Hotels, B&amp;B of vakantiehuizen?</label>
                      <p className="mt-0.5 text-[10px] font-medium text-gray-500">Kies welke andere accommodaties ReX mag meenemen (meerdere mogelijk).</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {ANDERE_ACCOMMODATIE_OPTIES.map(({ id, label, Icon }) => {
                        const actief = andereAccommodaties.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => toggleAndereAccommodatie(id)}
                            aria-pressed={actief}
                            className={`flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-extrabold ${selectieKaartClass(actief, 'text-center')}`}
                          >
                            <span className={selectieIcoonClass(actief, 'h-7 w-7')}>
                              <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                            </span>
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {andereAccommodaties.length > 0 && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#0B2735] block">Welk comfort en dagbudget past bij deze accommodaties?</label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {[
                            { niveau: 'Budget', prijs: '€45 - €75 p.d.', desc: 'Eenvoudige accommodaties' },
                            { niveau: 'Comfort', prijs: '€90 - €150 p.d.', desc: 'Goede hotels, B&B & huizen' },
                            { niveau: 'Luxe', prijs: '€180+ p.d.', desc: 'Luxe hotels & resorts' },
                          ].map((item) => (
                            <button
                              key={item.niveau}
                              type="button"
                              onClick={() => setProfiel((p: any) => ({ ...p, hotelComfortNiveau: item.niveau }))}
                              className={`relative p-3.5 ${selectieKaartClass(profiel.hotelComfortNiveau === item.niveau)}`}
                            >
                              <p className="font-extrabold text-xs">{item.niveau}</p>
                              <p className={`text-[11px] font-bold mt-0.5 ${profiel.hotelComfortNiveau === item.niveau ? 'text-[#F1C96B]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                              <p className={`text-[10px] mt-1 ${profiel.hotelComfortNiveau === item.niveau ? 'text-white/60' : 'text-gray-500'}`}>{item.desc}</p>
                              {profiel.hotelComfortNiveau === item.niveau && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[#F1C96B]" strokeWidth={3} />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Extra voorkeuren voor rijkere AI-output */}
                <div className={`space-y-3 p-4 ${PREMIUM_PANE_CLASS}`}>
                  <p className="text-xs font-extrabold text-[#0B2735]">Deze voorkeuren maken jullie route persoonlijker</p>
                  <div className="space-y-3">
                    <div>
                      <label className={PREMIUM_LABEL_CLASS}>Reisritme</label>
                      <div className="relative">
                        <select value={profiel.reisritme} onChange={(e) => setProfiel((p: any) => ({ ...p, reisritme: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                          <option value="">Selecteer reisritme...</option>
                          <option>Rustig (veel rustdagen, 2 nachten per plek)</option>
                          <option>Evenwichtig tempo</option>
                          <option>Actief (Ik plan meer highlights per dag in en beperk langere rustdagen.)</option>
                        </select>
                        <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </span>
                      </div>
                    </div>
                    {reisStijl !== 'fly_drive' && (
                      <div>
                        <label className={PREMIUM_LABEL_CLASS}>Tolwegen/vignetten</label>
                        <div className="relative">
                          <select value={profiel.tolwegenVoorkeur || 'Snelste route'} onChange={(e) => setProfiel((p: any) => ({ ...p, tolwegenVoorkeur: e.target.value }))} className={PREMIUM_SELECT_CLASS}>
                            <option>Snelste route (tol/vignet mag)</option>
                            <option>Liever tolwegen vermijden waar mogelijk</option>
                          </select>
                          <span className="pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F] shadow-sm" aria-hidden="true">
                            <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">Interesses / bezienswaardigheden (kies meerdere)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {INTERESSE_OPTIES.filter((item) => item !== 'Rustdagen op camping' || Boolean(profiel.campingOvernachtingen)).map((item) => {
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

                <button
                  type="button"
                  onClick={handleBevestigTempoBudget}
                  className={bevestigKnopClass()}
                >
                  Bevestig tempo &amp; voorkeuren &rarr;
                </button>
              </div>
            )}

            {stap === 'tempo_budget' && tempoWachtOpRex && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-[#F7FCFB] to-[#FFF9EC] px-4 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <p className="text-xs font-extrabold text-[#0B2735]">ReX verwerkt jullie voorkeuren…</p>
                <p className="text-[10px] font-semibold text-gray-500">Even geduld, ReX bevestigt jullie keuzes in de chat.</p>
              </div>
            )}

            {/* 5. VERVOERMIDDEL KEUZE */}
            {stap === 'voertuig_keuze' && (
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
            )}

            {/* 6. INTELLIGENTE VOERTUIG MATCH LIJST */}
            {stap === 'voertuig_details' && (
              <div className="space-y-4">
                {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan' || profiel.voertuigType === 'huur_auto') ? (
                  <>
                    {/* Max afstand slider - direct na kiezen voertuig type */}
                    {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') && huurVoertuigVoorkeurVeld}
                    {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') && (
                      <div className={`space-y-3 p-4 mb-3 ${PREMIUM_PANE_CLASS}`}>
                        <label className="flex items-center gap-2 text-xs font-bold text-gray-700 block"><MapPin className="w-4 h-4" /> Max afstand tussen vertrek locatie en camperverhuur locatie</label>
                        <input 
                          type="range" 
                          min={0} 
                          max={300} 
                          step={25} 
                          value={profiel.maxAfstandVerhuurder || 100} 
                          onChange={(e) => {
                            const newValue = Number(e.target.value);
                            setProfiel((p: any) => ({ ...p, maxAfstandVerhuurder: newValue }));
                            // Trigger herladen van voertuigen listing
                            if (typeof window !== 'undefined') {
                              window.dispatchEvent(new CustomEvent('herlaadVoertuigen', { detail: { maxAfstand: newValue } }));
                            }
                          }} 
                          onInput={(e: React.FormEvent<HTMLInputElement>) => {
                            const newValue = Number(e.currentTarget.value);
                            setProfiel((p: any) => ({ ...p, maxAfstandVerhuurder: newValue }));
                          }}
                          className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#0B7A7B] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#0B7A7B]" 
                          style={{ fontSize: '12px' }}
                        />
                        <p className="text-xs font-extrabold text-[#0B7A7B] flex justify-between">
                          <span>Max {profiel.maxAfstandVerhuurder || 100} km van vertrek locatie tot camper ophalen</span>
                          <span>{profiel.maxAfstandVerhuurder === 0 ? 'Elke afstand' : ''}</span>
                        </p>
                        <p className="text-[10px] text-gray-500">Voertuigen buiten deze afstand worden niet getoond. AI match score rekent hiermee.</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-base text-[#0B2735]">Beschikbare voertuigen & voertuig Match-Score van ReX</h3>
                        <p className="text-[11px] text-gray-500">Berekend op basis van jullie gezelschap, reisstijl en route-eisen.</p>
                      </div>
                      <span className="text-[11px] bg-teal-50 text-[#0B7A7B] font-bold px-3 py-1 rounded-full border border-teal-200 shrink-0">
                        <Users className="w-4 h-4 inline mr-1" /> Gezelschap: {totaalReizigers} pers.
                      </span>
                    </div>

                    {voertuigenLaden ? (
                      <div className={`p-6 text-center text-xs text-gray-500 ${PREMIUM_PANE_CLASS}`}>Voertuigen ophalen en matches berekenen...</div>
                    ) : geschikteVoertuigen.length === 0 ? (
                      <div className="p-5 bg-amber-50 rounded-2xl text-xs text-amber-900">Geen voertuigen voldoen aan het aantal zitplaatsen en slaapplaatsen voor jullie reisgezelschap.</div>
                    ) : (
                      <div className="space-y-3">
                        {geschikteVoertuigen.slice(0, aantalVoertuigenGetoond).map((v) => {
                          const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                          const matchPct = v.matchPct || 80;

                          const matchKleur = matchPct >= 90 
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                            : matchPct >= 75 
                            ? 'bg-amber-100 text-amber-800 border-amber-300' 
                            : 'bg-rose-100 text-rose-800 border-rose-300';

  return (
                            <div 
                              key={v.id} 
                              className={`p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${selectieKaartClass(isGekozen)}`}
                            >
                              <Link
                                href={`/voertuigen/${v.id}?terug=chatwizard`}
                                aria-label={`Bekijk voertuigdetails van ${v.title}`}
                                className="flex items-center gap-3 min-w-0 flex-1 group/voertuig"
                              >
                                <img
                                  src={v.foto || '/homepage background.webp'}
                                  alt=""
                                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200 shadow-2xs"
                                  onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="font-extrabold text-xs sm:text-sm text-[#0B2735] group-hover/voertuig:text-[#0B7A7B] truncate">{v.title}</p>
                                    <span className={`text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${matchKleur}`}>
                                      {matchPct}% match
                                    </span>
                                  </div>

                                  <p className="text-[11px] text-gray-500 mt-0.5">
                                    €{v.prijs}/dag | {v.personen} zitplaatsen | {v.slaapplaatsen} slaapplaatsen | Lengte: {v.lengte}m {v.offgrid ? '| Zonnepaneel' : ''}
                                  </p>
                                  {v.locatie && (
                                    <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                                      <MapPin className="w-3 h-3 shrink-0" /> {v.locatie}
                                    </p>
                                  )}

                                  {/* AI Match toelichting */}
                                  {v.aiReden && (
                                    <p className="text-[10px] font-semibold mt-1 flex items-center gap-1 text-[#0B7A7B]">
                                      <Info className="w-3 h-3 shrink-0" /> {v.aiReden}
                                    </p>
                                  )}
                                </div>
                              </Link>

                               <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                                 <button
                                  type="button"
                                  onClick={() => setMatchDetailVoertuig(v)}
                                  className="flex-1 sm:flex-none justify-center px-2 sm:px-3 py-2.5 rounded-xl text-[9px] sm:text-[10px] font-bold text-[#0B7A7B] border border-[#0B7A7B]/40 hover:bg-[#0B7A7B]/10 transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                                  title="Bekijk match score details"
                                >
                                  <Info className="w-3.5 h-3.5" /> Voertuig match details
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => {
                                    const bestMatch = Math.max(...geschikteVoertuigen.map((x: any) => x.matchPct || 0));
                                    if ((v.matchPct || 80) < bestMatch) {
                                      setPendingVoertuig(v);
                                      setShowMatchWarning(true);
                                    } else {
                                      setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: v }));
                                    }
                                  }} 
                                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                                    isGekozen
                                      ? 'bg-gradient-to-r from-[#D6A23A] to-[#F1C96B] text-[#0B2735] shadow-[0_10px_22px_-12px_rgba(214,162,58,0.9)]'
                                      : 'bg-[#0B2735] text-[#E9C16F] hover:bg-[#0B4455]'
                                  }`}
                                >
                                  {isGekozen ? 'Gekozen ✓' : 'Kies'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        {geschikteVoertuigen.length > aantalVoertuigenGetoond && (
                          <button
                            type="button"
                            onClick={() => setVoertuigPaginering({
                              sleutel: voertuigLijstSleutel,
                              limiet: aantalVoertuigenGetoond + 5,
                            })}
                            className="w-full py-3 rounded-xl border border-[#0B7A7B]/40 text-xs font-bold text-[#0B7A7B] hover:bg-[#0B7A7B]/10 transition"
                          >
                            Laad meer voertuigen ({geschikteVoertuigen.length - aantalVoertuigenGetoond} resterend)
                          </button>
                        )}
                      </div>
                    )}
                  </>
                ) : (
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
                )}

                <button 
                  onClick={handleBevestigVoertuigDetails} 
                  className={bevestigKnopClass()}
                >
                  Kies route-stijlen &rarr;
                </button>
              </div>
            )}

            {/* 7. KLAAR VOOR REALTIME GENERATIE */}
            {stap === 'genereren_klaar' && !rexTypt && !gebezigdeTekst && (
              <div className="space-y-4">
                {landenBlokkade && (
                  <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                    <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                    </p>
                    <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                  </div>
                )}

                <div className="relative overflow-hidden rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-[#F4FBFA] via-white to-[#FFF9EC] p-4 sm:p-5">
                  <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#D6A23A]/15 blur-2xl" aria-hidden="true" />
                  <div className="relative flex items-start gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-[#0B7A7B]/20 bg-white shadow-sm">
                      <img src="/chat-avatar.jpg" alt="ReX" className="h-full w-full object-contain" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">ReX · klaar voor vertrek</p>
                      <p className="mt-1 text-sm font-black leading-snug text-[#0B2735]">
                        Ik zet jullie wensen om in één vloeiend reisplan.
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                        Eerst de route en etappes, daarna de overnachtingen en highlights. Jullie kunnen alles achteraf nog aanpassen.
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-4 grid grid-cols-2 gap-2">
                    {[
                      { label: 'Route & etappes', icon: Route },
                      { label: 'Overnachtingen', icon: Building2 },
                      { label: 'Highlights', icon: Sparkles },
                      { label: 'Kaart & overzicht', icon: Map },
                    ].map(({ label, icon: Icon }) => (
                      <div key={label} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#0B7A7B]/10 bg-white/80 px-2.5 py-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F]">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-[10px] font-extrabold text-[#0B2735]">{label}</span>
                      </div>
                    ))}
                  </div>

                  {!(isSharedMode && shareRole === 'view') && (
                    <div className="relative mt-4">
                      <button
                        onClick={() => setShowReviewModal(true)}
                        disabled={isPlanningGenereren || wachtOpGeneratieBevestiging || Boolean(landenBlokkade)}
                        aria-busy={isPlanningGenereren || wachtOpGeneratieBevestiging}
                        className="w-full bg-gradient-to-r from-[#D6A23A] via-[#E9C16F] to-[#D6A23A] hover:brightness-105 text-[#0B2735] font-black py-3.5 rounded-2xl text-xs shadow-[0_12px_28px_-12px_rgba(214,162,58,0.9)] flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-70 disabled:cursor-default"
                      >
                        {wachtOpGeneratieBevestiging ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                            <span>Wachten op bevestiging van je reisgenoot…</span>
                          </>
                        ) : isPlanningGenereren ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                            <span>ReX bouwt jullie reisplanning op...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>Genereer mijn reisplanning</span>
                            <span className="text-base leading-none">→</span>
                          </>
                        )}
                      </button>
                      <p className="mt-2 text-center text-[10px] font-semibold text-gray-500">
                        ReX bouwt de route stap voor stap op in het live reisverslag.
                      </p>
                    </div>
                  )}
                  {isSharedMode && shareRole === 'view' && (
                    <p className="relative mt-4 text-center text-[11px] font-bold text-gray-500">
                      Genereren kan alleen door een medeplanner met bewerkingsrecht.
                    </p>
                  )}
                </div>

                {isSharedMode && generationInfo && (
                  <div className="rounded-2xl border border-[#0B7A7B]/15 bg-[#F4FBFA] px-3.5 py-3 space-y-1.5">
                    <p className="text-[11px] font-extrabold text-[#0B2735] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#0B7A7B]" /> Samen bevestigen om te genereren
                    </p>
                    {(generationInfo.requiredBy || []).map((naam: string) => {
                      const heeftBevestigd = (generationInfo.confirmedBy || []).includes(naam);
                      return (
                        <div key={naam} className="flex items-center justify-between text-[11px]">
                          <span className={heeftBevestigd ? 'text-[#0B2735] font-bold' : 'text-gray-500'}>{naam}</span>
                          <span className={heeftBevestigd ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                            {heeftBevestigd ? '✓ bevestigd' : 'wacht op bevestiging'}
                          </span>
                        </div>
                      );
                    })}
                    {generationInfo.status === 'generating' && generationInfo.claimedBy && (
                      <p className="text-[11px] font-bold text-[#0B7A7B] flex items-center gap-1.5 pt-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {generationInfo.claimedBy} genereert de route…
                      </p>
                    )}
                    {generationInfo.alKlaar && (
                      <p className="text-[11px] font-bold text-emerald-700 pt-1">Route is al gegenereerd voor deze versie.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Match score detail popup */}
            {matchDetailVoertuig && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none p-4">
                <div className="bg-white rounded-2xl border border-[#0B7A7B] p-6 max-w-md w-full max-h-[80vh] overflow-y-auto shadow-xl pointer-events-auto animate-slide-up">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-[#0B7A7B]/10 text-[#0B7A7B] rounded-full p-2">
                        <Info className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-[#0B2735] text-base">Match Score Details</h3>
                        <p className="text-[11px] text-gray-600 mt-0.5">{matchDetailVoertuig.title}</p>
                      </div>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setMatchDetailVoertuig(null)} 
                      className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1"
                    >
                      &times;
                    </button>
                  </div>
                  
                  <div className="space-y-3 mb-4">
                        <div className="rounded-xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white to-[#F4FAF9] p-3">
                      <p className="text-[10px] font-bold text-[#0B7A7B] uppercase mb-1">AI Match Score</p>
                      <p className="text-3xl font-extrabold text-[#0B7A7B]">{matchDetailVoertuig.matchPct || 0}%</p>
                      <p className="text-[11px] text-gray-500 mt-1">{zonderMatchPunten(matchDetailVoertuig.aiReden || 'Geen toelichting beschikbaar')}</p>
                    </div>
                    
                    {(matchDetailVoertuig.alleRedenen && matchDetailVoertuig.alleRedenen.length > 0) && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-gray-500 uppercase">Waarom deze score?</p>
                        {matchDetailVoertuig.alleRedenen.map((redenering: string, idx: number) => (
                          <div key={idx} className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                            <p className="text-[10px] text-[#0B2735] leading-relaxed">{zonderMatchPunten(redenering)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {(!matchDetailVoertuig.alleRedenen || matchDetailVoertuig.alleRedenen.length === 0) && (
                      <div className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                        <p className="text-[10px] text-gray-500 text-center">Geen gedetailleerde redeneringen beschikbaar voor dit voertuig.</p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end pt-4 border-t border-gray-100">
                    <button 
                      type="button" 
                      onClick={() => setMatchDetailVoertuig(null)} 
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0B7A7B] hover:bg-[#0B4455] transition shadow"
                    >
                      Sluiten
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showMatchWarning && pendingVoertuig && (
              <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
                <div className="bg-white rounded-2xl border border-[#0B7A7B] p-6 max-w-md w-full mx-4 shadow-xl pointer-events-auto">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="bg-rose-50 text-rose-600 rounded-full p-2">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-[#0B2735] text-base">Niet de hoogste Match score</h3>
                      <p className="text-[11px] text-gray-600 mt-1">
                        {pendingVoertuig.title} heeft een match van {pendingVoertuig.matchPct || 80}%, maar er is een betere optie beschikbaar.
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3 mb-4">
                    <div className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                      <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">Jouw keuze:</p>
                      <p className="text-xs font-bold text-[#0B2735]">{pendingVoertuig.title}</p>
                      <p className="text-[10px] text-rose-600 font-semibold mt-1">{pendingVoertuig.matchPct || 80}% match</p>
                    </div>
                    
                    {(() => {
                      const bestMatch = Math.max(...geschikteVoertuigen.map((x: any) => x.matchPct || 0));
                      const bestVoertuig = geschikteVoertuigen.find((x: any) => (x.matchPct || 0) === bestMatch);
                      if (bestVoertuig && bestVoertuig.id !== pendingVoertuig.id) {
                        return (
                          <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                            <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Betere match:</p>
                            <p className="text-xs font-bold text-[#0B2735]">{bestVoertuig.title}</p>
                            <p className="text-[10px] text-emerald-700 font-semibold mt-1">{bestMatch}% match</p>
                            {bestVoertuig.aiReden && (
                              <p className="text-[10px] text-emerald-700 mt-1">
                                <Info className="w-3 h-3 inline shrink-0" /> {bestVoertuig.aiReden}
                              </p>
                            )}
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <button 
                      type="button" 
                      onClick={() => { setShowMatchWarning(false); setPendingVoertuig(null); }}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:text-[#0B2735] transition"
                    >
                      Annuleren
                    </button>
                    <button 
                      type="button" 
                      onClick={() => { 
                        setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: pendingVoertuig })); 
                        setShowMatchWarning(false); 
                        setPendingVoertuig(null); 
                      }}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0B7A7B] hover:bg-[#0B4455] transition shadow"
                    >
                      Toch kiezen
                    </button>
                  </div>
                </div>
              </div>
            )}

            </div>
          </div>
          </div>
        )}

      </div>

      {/* RECHTER KOLOM: LIVE DOSSIER KAART (6 COLS) */}
      <div className={toonGeneratieScherm ? 'relative col-span-full h-full min-h-0 w-full' : 'hidden lg:block lg:col-span-7 space-y-4 lg:sticky lg:top-20'}>
        
        {/* ReX Live Journey - cinematic 3D roadtrip visualisatie */}
        <div className={toonGeneratieScherm ? 'h-full min-h-0' : 'h-[800px] sm:h-[840px] lg:h-[800px]'}>
          <ReXLiveJourney
            key={toonGeneratieScherm ? 'generating' : 'preview'}
            data={stabieleJourneyData}
            onEdit={handleJourneyEdit}
            isGenerating={toonGeneratieScherm}
          />
        </div>
        {generationError && (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-[#04151E]/78 backdrop-blur-md p-4">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/30 bg-[#0B2735] p-6 text-center text-white shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-200">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="mt-4 text-lg font-black">ReX kon de planning niet afronden</h3>
              <p className="mt-2 text-xs leading-relaxed text-white/75">{generationError}</p>
              <p className="mt-1.5 text-[11px] text-teal-100/60">Tijdens een storing proberen we het automatisch opnieuw. Je blijft op dit scherm.</p>
              <button
                type="button"
                onClick={() => { void handleStartGeneratie(); }}
                disabled={isPlanningGenereren}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] font-black text-sm px-6 py-3 disabled:opacity-60 cursor-pointer"
              >
                {isPlanningGenereren ? 'ReX probeert het opnieuw�' : 'Opnieuw proberen'}
              </button>
            </div>
          </div>
        )}
        {false && (
        <div>
          <LiveReisOverzicht
            profiel={profiel}
            displayVertrek={displayVertrek}
            displayBestemming={displayBestemming}
            backgroundImage={countryImages[WORLD_DESTINATIONS.find((d) => d.naam === displayBestemming)?.code || ''] || ''}
            landCode={WORLD_DESTINATIONS.find((d) => d.naam === displayBestemming)?.code || ''}
          />
        </div>
        )}
        {false && (
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B] flex items-center gap-1.5">
                <Home className="w-3 h-3" /> Jouw Reisprofiel
              </span>
            </div>
            <span className="text-[10px] bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold px-2.5 py-1 rounded-full">Live Overzicht</span>
          </div>
          
          {/* Voortgangsbalk */}
          <div className="mb-4">
            <div className="flex items-center justify-between text-[9px] font-bold text-gray-400 mb-1">
              <span>Voltooid</span>
              <span>{compleetheid}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div className="bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A] h-1.5 rounded-full" style={{ width: `${compleetheid}%` }} />
            </div>
          </div>

          {/* Dossier kaarten - in logische volgorde */}
          <div className="space-y-2.5">
            {/* 1. Gezelschap */}
            <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                  <span key={`${profiel.gezelschap}-${profiel.aantalPersonen}-${profiel.aantalKinderen}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                    {profiel.gezelschap || 'Stel'} ({profiel.aantalPersonen || 2} volwassenen{profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kinderen` : ''}) {profiel.huisdierenMee ? <PawPrint className="w-3 h-3 inline" /> : ''}
                    {profiel.gezelschap === 'Persoonlijk' && profiel.voorWie ? ` | Voor: ${profiel.voorWie}` : ''}
                  </span>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('gezelschap'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

            {/* 3. Datums */}
            <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Calendar className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Reisperiode</span>
                  <span key={profiel.startDatum || 'leeg'} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                    {profiel.datumsFlexibel
                      ? `Flexibele data${profiel.totaalNachten > 0 ? ` · circa ${profiel.totaalNachten} nachten` : ' · reisduur nog kiezen'}`
                      : profiel.totaalNachten > 0
                        ? `${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`
                        : 'Nog niet geselecteerd'}
                  </span>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('datums'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

            {/* 2. Bestemming & Landen */}
            <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Globe className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Bestemming &amp; Landen</span>
                  <span key={`${displayVertrek}-${displayBestemming}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                    {displayVertrek || 'Aankomst'} &rarr; {displayBestemming || 'Bestemming'}
                  </span>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('reisstijl'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

            {/* 4. Vervoermiddel */}
            <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Van className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Vervoermiddel</span>
                  <span key={profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'leeg'} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                    {profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Nog te kiezen'}
                  </span>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('voertuig_keuze'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

{/* 5. Reistempo & Budget */}
            <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Gauge className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Reistempo & Budget</span>
                  <div className="space-y-0.5">
                    {!profiel.reisritme && !profiel.budgetNiveau && !profiel.maxRijUrenHeenreis && !profiel.maxRijUrenOpBestemming && !profiel.hotelOvernachtingen && !profiel.hotelComfortNiveau ? (
                      <div className="font-extrabold text-[#0B2735] text-xs font-sans">Nog te kiezen</div>
                    ) : (
                      <>
                        <div key={`${profiel.maxRijUrenHeenreis}-${profiel.maxRijUrenOpBestemming}-${campingStrategie}-${profiel.budgetNiveau}-${profiel.hotelComfortNiveau}-${andereAccommodaties.join(',')}-${campingSpecifiekeDagen.join(',')}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                          {reisStijl === 'fly_drive' ? `Vliegtuig | ${reviewOvernachtingKort}` : `Heen: max ${profiel.maxRijUrenHeenreis}u | Lokaal: max ${profiel.maxRijUrenOpBestemming}u | ${reviewOvernachtingKort}`}
                        </div>
                        {profiel.reisritme && (
                          <div key={profiel.reisritme} className="text-[10px] font-medium text-gray-500 font-sans animate-dossier-in">{profiel.reisritme}</div>
                        )}
                        {(profiel.sfeer && profiel.sfeer.length > 0) && (
                          <div className="text-[10px] font-medium text-gray-500 font-sans">{profiel.sfeer.join(', ')}</div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('tempo_budget'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>
            {/* 6. Route-stijl */}
            {profiel.gekozenRouteOptie && (
              <div className="bg-[#0B7A7B]/10 border border-[#0B7A7B]/30 p-3.5 rounded-2xl flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-xl bg-[#0B7A7B] flex items-center justify-center">
                    <Route className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div>
                    <span className="text-[9px] font-extrabold text-[#0B7A7B] uppercase block">Route-stijl</span>
                    <span className="font-extrabold text-[#0B2735] text-xs font-sans">{profiel.gekozenRouteOptie}</span>
                  </div>
                </div>
                <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('genereren_klaar'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
              </div>
            )}

            {/* 7. Specifieke wensen */}
            {(profiel.specifiekeWensen && profiel.specifiekeWensen.trim()) && (
              <div className="p-3.5 rounded-2xl flex items-center justify-between border border-[#D6A637]/25 bg-gradient-to-br from-white via-white to-[#FFF9EC] shadow-[0_14px_36px_-26px_rgba(11,39,53,0.45)] group">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-xl bg-amber-100 flex items-center justify-center">
                    <Star className="w-3.5 h-3.5 text-amber-600" />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-gray-400 uppercase block">Specifieke wensen</span>
                    <span className="font-extrabold text-[#0B2735] text-xs truncate max-w-[200px]">{profiel.specifiekeWensen}</span>
                  </div>
                </div>
                <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('tempo_budget'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {/* PREMIUM REVIEW-MODAL — controleer alles vóór de AI-reisplanning start */}
      {showReviewModal && (
        <div
          className="fixed inset-0 z-[10002] flex items-center justify-center bg-[#061923]/80 p-3 sm:p-5 backdrop-blur-md animate-fade-in"
          data-geen-pen
          role="dialog"
          aria-modal="true"
          aria-label="Controleer je reis vóór de AI-generatie"
        >
          <div className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl sm:rounded-[28px] bg-gradient-to-br from-[#0B2735] via-[#0B3445] to-[#071F29] text-white shadow-2xl border border-white/15 animate-unfold">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#D6A23A] to-transparent" />
            <div className="p-5 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#D6A23A]/20 border border-[#D6A23A]/40 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-[#E9C16F]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#E9C16F]">Laatste controle</p>
                    <h3 className="text-lg sm:text-xl font-black leading-tight">Klaar voor jullie AI-reisplanning?</h3>
                    <p className="text-[11px] sm:text-xs text-teal-100/75 mt-1 leading-snug">
                      Controleer jullie keuzes. ReX (Gemini) start pas nadat {isSharedMode ? 'alle reisgenoten hebben bevestigd' : 'jij bevestigt'}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  aria-label="Review sluiten"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition cursor-pointer text-lg leading-none"
                >
                  &times;
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { icon: Users, label: 'Gezelschap', value: reviewGezelschap, target: 'gezelschap' },
                  { icon: MapPin, label: 'Bestemming', value: bestemmingLabel || "Nog niet gekozen", target: 'reisstijl' },
                  { icon: Calendar, label: 'Reisperiode', value: reviewPeriode, target: 'datums' },
                  { icon: Van, label: 'Vervoermiddel', value: reviewVoertuig, target: 'voertuig_keuze' },
                  { icon: Gauge, label: 'Tempo, sfeer & budget', value: reviewTempoBudget, target: 'tempo_budget' },
                ].map((item) => {
                  const Icon = item.icon;
                  const kanWijzigen = !isSharedMode || shareRole !== 'view';
                  return (
                    <div key={item.label} className="rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-3 flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#0B7A7B]/25 border border-teal-300/20 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#7EE3DD]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black uppercase tracking-wider text-teal-200/60">{item.label}</p>
                        <p className="text-xs font-bold leading-snug mt-0.5 break-words">{item.value}</p>
                      </div>
                      {kanWijzigen && (
                        <button
                          type="button"
                          onClick={() => { void wijzigVanuitReview(item.target); }}
                          className="min-h-9 px-2.5 rounded-lg bg-white/10 border border-white/15 text-[10px] font-black text-[#E9C16F] hover:bg-white/20 active:scale-95 shrink-0 cursor-pointer touch-manipulation transition"
                        >
                          Wijzig
                        </button>
                      )}
                    </div>
                  );
                })}
                {Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length > 0 && (
                  <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-3 sm:col-span-2">
                    <p className="text-[9px] font-black uppercase tracking-wider text-teal-200/60">Interesses &amp; must-sees</p>
                    <p className="text-xs font-bold leading-snug mt-1">
                      {profiel.specifiekeInteresses.join(', ')}
                      {profiel.specifiekeWensen?.trim() ? ` · ${profiel.specifiekeWensen.trim()}` : ''}
                    </p>
                  </div>
                )}
              </div>

              {/* Transparante indicatie: alleen rekenwerk op basis van jullie eigen invoer */}
              <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-4 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#E9C16F] flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5" /> Indicatieve budgetindicatie
                </p>
                {reviewBudgetIndicatie ? (
                  <p className="text-sm font-black">
                    {reviewBudgetIndicatie} <span className="text-[11px] font-semibold text-teal-100/70">voor {reviewNachten} nachten</span>
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-teal-100/70">
                    {profiel.campingOvernachtingen === false && profiel.hotelOvernachtingen === false
                      ? 'Geen campings of hotels meegenomen — er is daarom geen dagbudget-indicatie.'
                      : (reviewBudgetBand ? 'Vul het aantal nachten in voor een indicatie.' : 'Kies een camping- of accommodatiecomfort/dagbudget in de vorige stap voor een indicatie.')}
                  </p>
                )}
                {reviewBudgetKeuzes.length > 0 && (
                  <p className="text-[10px] font-semibold leading-relaxed text-teal-100/70">
                    Gekozen budget: {reviewBudgetKeuzes.join(' · ')}
                  </p>
                )}
                <p className="text-[10px] leading-relaxed text-teal-100/65">
                  Dit is een indicatieve bandbreedte op basis van jullie invoer en de dagbudgetten uit de wizard.Geen AI-schatting en exclusief brandstof, tol, veerboten{profiel.reisStijl === 'fly_drive' || reisStijl === 'fly_drive' ? ', vluchten en huur van het voertuig' : ''}. De definitieve kostenraming volgt in het reisdashboard nadat de route gegenereerd is.
                </p>
              </div>

              {reviewVoertuigWaarschuwingen.length > 0 && (
                <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-4 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Voertuig-aandachtspunten
                  </p>
                  <ul className="space-y-1.5">
                    {reviewVoertuigWaarschuwingen.map((waarschuwing, i) => (
                      <li key={i} className="text-[11px] leading-snug text-amber-50/90 flex items-start gap-2">
                        <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                        <span>{waarschuwing}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[10px] text-amber-100/60">Deze aandachtspunten zijn afgeleid van de gegevens die jullie zelf invulden en worden meegenomen in de routeopdracht aan ReX.</p>
                </div>
              )}

              {isSharedMode && (
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-teal-200/70">Bevestiging reisgenoten</p>
                  <div className="space-y-1.5">
                    {(generationInfo?.requiredBy || [eigenNaam || 'Jij']).map((naam: string) => {
                      const bevestigd = Boolean(generationInfo?.confirmedBy?.includes(naam));
                      return (
                        <div key={naam} className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white/85">{naam}</span>
                          <span className={`font-black text-[11px] flex items-center gap-1 ${bevestigd ? 'text-emerald-300' : 'text-amber-300'}`}>
                            {bevestigd ? <><Check className="w-3 h-3" /> bevestigd</> : 'wacht op bevestiging'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {landenBlokkade && (
                <div className="rounded-2xl border border-rose-300/40 bg-rose-500/10 p-4 space-y-1.5" role="alert">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-rose-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Landen niet combineerbaar
                  </p>
                  <p className="text-[11px] font-semibold text-rose-50/90 leading-snug">{landenBlokkade}</p>
                </div>
              )}

              {!landenBlokkade && meerlandenLijst.length >= 2 && (
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-teal-200/70">Landen &amp; routevolgorde</p>
                  <p className="text-xs font-bold text-white">
                    {meerlandenLijst.map((l, i) => `${i + 1}. ${l}`).join(' → ')}
                    {Number(profiel.totaalNachten) > 0 ? ` · ${profiel.totaalNachten} nachten · ±${Math.max(1, Math.floor(Number(profiel.totaalNachten) / meerlandenLijst.length))} per land` : ''}
                  </p>
                  {meerlandenWaarschuwingenLijst.length > 0 && (
                    <ul className="space-y-1">
                      {meerlandenWaarschuwingenLijst.map((w) => (
                        <li key={w.id} className="text-[10px] text-amber-100/90 leading-snug"><strong>{w.titel}:</strong> {w.tekst}</li>
                      ))}
                    </ul>
                  )}
                  {heeftWeinigNachten && !meerlandenAkkoord && (
                    <label className="flex items-start gap-2.5 rounded-xl bg-white/10 border border-white/10 p-2.5 cursor-pointer">
                      <input type="checkbox" checked={meerlandenAkkoord} onChange={(e) => setMeerlandenAkkoord(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#E9C16F]" />
                      <span className="text-[11px] font-bold text-white leading-snug">Ik begrijp dat er weinig nachten per land zijn; ReX plant kortere stops en verdeelt de dagen zo goed mogelijk.</span>
                    </label>
                  )}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-black text-xs transition cursor-pointer"
                >
                  Terug naar wizard
                </button>
                <button
                  type="button"
                  disabled={isPlanningGenereren || wachtOpGeneratieBevestiging || Boolean(landenBlokkade) || (heeftWeinigNachten && !meerlandenAkkoord)}
                  onClick={() => {
                    setShowReviewModal(false);
                    void handleStartGeneratie();
                  }}
                  className="flex-[1.4] py-3.5 rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] ring-1 ring-[#B8862B]/30 hover:brightness-105 text-[#0B2735] font-black text-xs shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95),inset_0_1px_0_rgba(255,255,255,0.45)] transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-default cursor-pointer"
                >
                  {wachtOpGeneratieBevestiging ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Wachten op bevestiging van je reisgenoot…</>
                  ) : (
                    <><Sparkles className="w-4 h-4" /> Bevestig &amp; start AI-reisplanning</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes ping-slow {
          75%, 100% {
            transform: scale(2.5);
            opacity: 0;
          }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.15); }
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes progress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-ping-slow {
          animation: ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .animate-pulse-slow {
          animation: pulse-slow 3s ease-in-out infinite;
        }
        .animate-bounce-slow {
          animation: bounce-slow 2.5s ease-in-out infinite;
        }
      `}</style>

      {/* Toast notifications */}
      <div className="fixed bottom-6 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-80 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-slide-up px-4 py-3 rounded-2xl shadow-lg text-sm font-medium flex items-center gap-3 ${
              toast.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' :
              toast.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
              'bg-blue-50 text-blue-800 border border-blue-200'
            }`}
            role="alert"
          >
            <span className="flex-1">{toast.message}</span>
            <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} className="text-current opacity-60 hover:opacity-100 text-lg leading-none">&times;</button>
          </div>
        ))}
      </div>

    </div>
  );
}


