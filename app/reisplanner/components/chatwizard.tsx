'use client';

import React, { useRef, useEffect, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { parseISO, format } from 'date-fns';
import { nl } from 'date-fns/locale';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import LiveReisOverzicht from './live-reis-overzicht';
import type { JourneyData, JourneyEditSection, JourneyStop } from './rex-live-journey';

const ReXLiveJourney = dynamic(() => import('./rex-live-journey'), { ssr: false });
import {
  Home,
  User,
  Users,
  Calendar,
  Compass,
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
  Star,
  Lightbulb,
  AlertTriangle,
  Car,
  Sun,
  PawPrint,
  Truck,
  Fuel,
  Settings,
  CheckCircle,
  ExternalLink,
  Map,
  Heart,
  Shield,
} from 'lucide-react';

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
  genereerVolledigeDagPlanning: () => Promise<void>;
  displayVertrek: string;
  displayBestemming: string;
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
}

interface PlannedHighlight extends RouteCoordinateSource {
  id?: string;
  naam?: string;
  foto?: string;
  aanbevolenDag?: number | string;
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

const WORLD_DESTINATIONS = [
  // Europa — rijvakantie met eigen of gehuurde voertuig
  { code: 'NO', naam: 'Noorwegen', vlag: '🇳🇴', regio: 'Europa', flyDrive: false },
  { code: 'FR', naam: 'Frankrijk', vlag: '🇫🇷', regio: 'Europa', flyDrive: false },
  { code: 'IT', naam: 'Italië', vlag: '🇮🇹', regio: 'Europa', flyDrive: false },
  { code: 'ES', naam: 'Spanje', vlag: '🇪🇸', regio: 'Europa', flyDrive: false },
  { code: 'AT', naam: 'Oostenrijk', vlag: '🇦🇹', regio: 'Europa', flyDrive: false },
  { code: 'DE', naam: 'Duitsland', vlag: '🇩🇪', regio: 'Europa', flyDrive: false },
  { code: 'CH', naam: 'Zwitserland', vlag: '🇨🇭', regio: 'Europa', flyDrive: false },
  { code: 'HR', naam: 'Kroatië', vlag: '🇭🇷', regio: 'Europa', flyDrive: false },
  { code: 'SE', naam: 'Zweden', vlag: '🇸🇪', regio: 'Europa', flyDrive: false },
  { code: 'DK', naam: 'Denemarken', vlag: '🇩🇰', regio: 'Europa', flyDrive: false },
  { code: 'PT', naam: 'Portugal', vlag: '🇵🇹', regio: 'Europa', flyDrive: false },
  { code: 'BE', naam: 'België', vlag: '🇧🇪', regio: 'Europa', flyDrive: false },
  { code: 'FI', naam: 'Finland', vlag: '🇫🇮', regio: 'Europa', flyDrive: false },
  { code: 'IS', naam: 'IJsland', vlag: '🇮🇸', regio: 'Europa', flyDrive: true },
  { code: 'IE', naam: 'Ierland', vlag: '🇮🇪', regio: 'Europa', flyDrive: true },
  { code: 'PL', naam: 'Polen', vlag: '🇵🇱', regio: 'Europa', flyDrive: false },
  { code: 'CZ', naam: 'Tsjechië', vlag: '🇨🇿', regio: 'Europa', flyDrive: false },
  { code: 'HU', naam: 'Hongarije', vlag: '🇭🇺', regio: 'Europa', flyDrive: false },
  { code: 'GR', naam: 'Griekenland', vlag: '🇬🇷', regio: 'Europa', flyDrive: false },
  { code: 'TR', naam: 'Turkije', vlag: '🇹🇷', regio: 'Europa', flyDrive: false },

  // Noord-Amerika — Fly & Drive: vlieg, huur voertuig ter plekke
  { code: 'CA', naam: 'Canada', vlag: '🇨🇦', regio: 'Noord-Amerika', flyDrive: true },
  { code: 'US', naam: 'Verenigde Staten', vlag: '🇺🇸', regio: 'Noord-Amerika', flyDrive: true },

  // Zuid-Amerika — Fly & Drive
  { code: 'BR', naam: 'Brazilië', vlag: '🇧🇷', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'AR', naam: 'Argentinië', vlag: '🇦🇷', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CL', naam: 'Chili', vlag: '🇨🇱', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'PE', naam: 'Peru', vlag: '🇵🇪', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CO', naam: 'Colombia', vlag: '🇨🇴', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'EC', naam: 'Ecuador', vlag: '🇪🇨', regio: 'Zuid-Amerika', flyDrive: true },

  // Oceanië — Fly & Drive
  { code: 'AU', naam: 'Australië', vlag: '🇦🇺', regio: 'Oceanië', flyDrive: true },
  { code: 'NZ', naam: 'Nieuw-Zeeland', vlag: '🇳🇿', regio: 'Oceanië', flyDrive: true },

  // Afrika — Fly & Drive
  { code: 'ZA', naam: 'Zuid-Afrika', vlag: '🇿🇦', regio: 'Afrika', flyDrive: true },
  { code: 'NA', naam: 'Namibië', vlag: '🇳🇦', regio: 'Afrika', flyDrive: true },
  { code: 'MA', naam: 'Marokko', vlag: '🇲🇦', regio: 'Afrika', flyDrive: true },
  { code: 'EG', naam: 'Egypte', vlag: '🇪🇬', regio: 'Afrika', flyDrive: true },
  { code: 'KE', naam: 'Kenia', vlag: '🇰🇪', regio: 'Afrika', flyDrive: true },
  { code: 'TZ', naam: 'Tanzania', vlag: '🇹🇿', regio: 'Afrika', flyDrive: true },
  { code: 'BW', naam: 'Botswana', vlag: '🇧🇼', regio: 'Afrika', flyDrive: true },
  { code: 'MW', naam: 'Malawi', vlag: '🇲🇼', regio: 'Afrika', flyDrive: true },

  // Azië — Fly & Drive
  { code: 'TH', naam: 'Thailand', vlag: '🇹🇭', regio: 'Azië', flyDrive: true },
  { code: 'JP', naam: 'Japan', vlag: '🇯🇵', regio: 'Azië', flyDrive: true },
  { code: 'IN', naam: 'India', vlag: '🇮🇳', regio: 'Azië', flyDrive: true },
  { code: 'VN', naam: 'Vietnam', vlag: '🇻🇳', regio: 'Azië', flyDrive: true },
  { code: 'ID', naam: 'Indonesië', vlag: '🇮🇩', regio: 'Azië', flyDrive: true },
  { code: 'MY', naam: 'Maleisië', vlag: '🇲🇾', regio: 'Azië', flyDrive: true },
  { code: 'LK', naam: 'Sri Lanka', vlag: '🇱🇰', regio: 'Azië', flyDrive: true },
  { code: 'NP', naam: 'Nepal', vlag: '🇳🇵', regio: 'Azië', flyDrive: true },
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

const LANDMARK_MAP: Record<string, string> = {
  NO: 'Geirangerfjord',
  FR: 'Paris',
  IT: 'Dolomites',
  ES: 'Sagrada Família',
  AT: 'Hallstatt',
  DE: 'Neuschwanstein Castle',
  CH: 'Matterhorn',
  HR: 'Dubrovnik',
  SE: 'Stockholm',
  DK: 'Copenhagen',
  PT: 'Lisbon',
  BE: 'Bruges',
  FI: 'Helsinki',
  IS: 'Skógafoss',
  IE: 'Cliffs of Moher',
  PL: 'Kraków',
  CZ: 'Prague',
  HU: 'Budapest',
  GR: 'Santorini',
  TR: 'Cappadocia',
  CA: 'Banff National Park',
  US: 'Grand Canyon',
  BR: 'Rio de Janeiro',
  AR: 'Perito Moreno Glacier',
  CL: 'Torres del Paine',
  PE: 'Machu Picchu',
  CO: 'Cartagena, Colombia',
  EC: 'Galápagos Islands',
  AU: 'Great Barrier Reef',
  NZ: 'Milford Sound',
  ZA: 'Cape Town',
  NA: 'Sossusvlei',
  MA: 'Marrakesh',
  EG: 'Pyramids of Giza',
  KE: 'Maasai Mara',
  TZ: 'Serengeti',
  BW: 'Okavango Delta',
  MW: 'Lake Malawi',
  TH: 'Bangkok',
  JP: 'Mount Fuji',
  IN: 'Taj Mahal',
  VN: 'Ha Long Bay',
  ID: 'Bali',
  MY: 'Petronas Towers',
  LK: 'Sigiriya',
  NP: 'Mount Everest',
};

const IMAGE_MAP: Record<string, string> = {
  NO: 'https://picsum.photos/seed/NO/600/400',
  FR: 'https://picsum.photos/seed/FR/600/400',
  IT: 'https://picsum.photos/seed/IT/600/400',
  ES: 'https://picsum.photos/seed/ES/600/400',
  AT: 'https://picsum.photos/seed/AT/600/400',
  DE: 'https://picsum.photos/seed/DE/600/400',
  CH: 'https://picsum.photos/seed/CH/600/400',
  HR: 'https://picsum.photos/seed/HR/600/400',
  SE: 'https://picsum.photos/seed/SE/600/400',
  DK: 'https://picsum.photos/seed/DK/600/400',
  PT: 'https://picsum.photos/seed/PT/600/400',
  BE: 'https://picsum.photos/seed/BE/600/400',
  FI: 'https://picsum.photos/seed/FI/600/400',
  IS: 'https://picsum.photos/seed/IS/600/400',
  IE: 'https://picsum.photos/seed/IE/600/400',
  PL: 'https://picsum.photos/seed/PL/600/400',
  CZ: 'https://picsum.photos/seed/CZ/600/400',
  HU: 'https://picsum.photos/seed/HU/600/400',
  GR: 'https://picsum.photos/seed/GR/600/400',
  TR: 'https://picsum.photos/seed/TR/600/400',
  CA: 'https://picsum.photos/seed/CA/600/400',
  US: 'https://picsum.photos/seed/US/600/400',
  BR: 'https://picsum.photos/seed/BR/600/400',
  AR: 'https://picsum.photos/seed/AR/600/400',
  CL: 'https://picsum.photos/seed/CL/600/400',
  PE: 'https://picsum.photos/seed/PE/600/400',
  CO: 'https://picsum.photos/seed/CO/600/400',
  EC: 'https://picsum.photos/seed/EC/600/400',
  AU: 'https://picsum.photos/seed/AU/600/400',
  NZ: 'https://picsum.photos/seed/NZ/600/400',
  ZA: 'https://picsum.photos/seed/ZA/600/400',
  NA: 'https://picsum.photos/seed/NA/600/400',
  MA: 'https://picsum.photos/seed/MA/600/400',
  EG: 'https://picsum.photos/seed/EG/600/400',
  KE: 'https://picsum.photos/seed/KE/600/400',
  TZ: 'https://picsum.photos/seed/TZ/600/400',
  BW: 'https://picsum.photos/seed/BW/600/400',
  MW: 'https://picsum.photos/seed/MW/600/400',
  TH: 'https://picsum.photos/seed/TH/600/400',
  JP: 'https://picsum.photos/seed/JP/600/400',
  IN: 'https://picsum.photos/seed/IN/600/400',
  VN: 'https://picsum.photos/seed/VN/600/400',
  ID: 'https://picsum.photos/seed/ID/600/400',
  MY: 'https://picsum.photos/seed/MY/600/400',
  LK: 'https://picsum.photos/seed/LK/600/400',
  NP: 'https://picsum.photos/seed/NP/600/400',
};

const SFEER_OPTIES = [
  { id: 'Natuur & Rust', label: 'Natuur & Rust', icoon: TreePine, desc: 'Bergen, bossen, meren en vrije natuur' },
  { id: 'Steden & Cultuur', label: 'Steden & Cultuur', icoon: Building2, desc: 'Historische stadjes, pleinen en musea' },
  { id: 'Kust & Stranden', label: 'Kust & Stranden', icoon: Waves, desc: 'Kustwegen, strandcampings en zonsondergangen' },
  { id: 'Avontuur & Hikes', label: 'Avontuur & Hikes', icoon: Zap, desc: 'Bergpassen, uitdagende wandelingen en outdoor' },
];

const INTERESSE_OPTIES = [
  'Watervallen', 'Uitzichtpunten', 'Meren & fjorden', 'Wandelen & trails',
  'Historische steden', 'Musea & cultuur', 'Lokale eten & drinken', 'Kindvriendelijke stops',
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
}: ChatWizardProps) {
  const chatEindeRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [isPlanningGenereren, setIsPlanningGenereren] = useState(false);
  const [reisStijl, setReisStijl] = useState<'rijvakantie' | 'fly_drive'>(profiel.reisStijl || 'rijvakantie');
  const [showMatchWarning, setShowMatchWarning] = useState(false);
  const [pendingVoertuig, setPendingVoertuig] = useState<any>(null);
  const [matchDetailVoertuig, setMatchDetailVoertuig] = useState<any>(null);
  const [voertuigPaginering, setVoertuigPaginering] = useState({ sleutel: '', limiet: 5 });
  const [introVoltooid, setIntroVoltooid] = useState(false);
  const [toasts, setToasts] = useState<Array<{id: number; message: string; type: 'error' | 'info' | 'success'}>>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('populair');
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [countryImages, setCountryImages] = useState<Record<string, string>>({});
  const [reisverslag, setReisverslag] = useState<string[]>([]);
  const isHuurCamperOfCaravan = profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan';
  const huurVoertuigVoorkeurVeld = isHuurCamperOfCaravan ? (
    <div className="space-y-3 bg-[#F8FAFB] p-4 rounded-2xl border border-gray-200">
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">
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
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                actief ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]'
              }`}
            >
              <span className="block text-xs font-extrabold">{optie.label}</span>
              <span className={`block text-[10px] mt-1 ${actief ? 'text-gray-300' : 'text-gray-500'}`}>{optie.beschrijving}</span>
            </button>
          );
        })}
      </div>
      <div>
        <label htmlFor="voertuig-eigen-voorkeuren" className="block text-[10px] font-bold text-gray-600 mb-1">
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
          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y placeholder:text-gray-400 focus:border-[#0B7A7B]"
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
      previous.multiCountryLijst?.length === 1 && previous.multiCountryLijst[0] === country.naam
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
    const destinationImage = imageCountry ? countryImages[imageCountry.code] || undefined : undefined;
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
    if (bestemmingCoords && (isFlyDrive || stops.length === 0) && !bestemmingIsLaatsteStop) {
      stops.push({
        id: 'destination-endpoint',
        name: routeEndName || 'Bestemming',
        coordinates: bestemmingCoords,
        type: 'destination',
        nights: profiel.totaalNachten || undefined,
        image: destinationImage,
      });
    }

    const originName = isFlyDrive
      ? startpuntQuery || selectedDestination
      : profiel.vertrekLocatie || (displayVertrek === 'Nog te kiezen' ? '' : displayVertrek) || '';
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
        vehicleLabel: profiel.gekozenHuurVoertuig?.title || vehicleLabels[profiel.voertuigType] || null,
        comfortLevel: profiel.verwachtLuxeNiveau || null,
        vehiclePreferences: profiel.voertuigEigenVoorkeuren?.trim() || null,
        campingIncluded: typeof profiel.campingOvernachtingen === 'boolean' ? profiel.campingOvernachtingen : null,
        mustHaves: Array.isArray(profiel.specifiekeInteresses) ? profiel.specifiekeInteresses : [],
        specificWishes: profiel.specifiekeWensen?.trim() || null,
        routeStyle: profiel.gekozenRouteOptie || null,
      },
      stops,
      nextStop: stops[0]?.name,
    };
  }, [profiel, bestemmingCoords, reisStartCoords, displayBestemming, displayVertrek, countryImages, reisStijl, bestemmingLabel, eindpuntQuery, startpuntQuery]);

  const handleJourneyEdit = (section: JourneyEditSection) => {
    const targetStep = {
      destination: 'bestemming_sfeer',
      dates: 'datums',
      travelers: 'gezelschap',
      pace: 'tempo_budget',
      vehicle: reisStijl === 'fly_drive' ? 'route_voorstellen' : 'voertuig_details',
      preferences: 'tempo_budget',
      routeStyle: 'route_voorstellen',
    }[section];
    setReturnToStap('overzicht_afronding');
    setStap(targetStep);
  };

  const filteredDestinations = React.useMemo(() => {
    if (autoDetectedCountry) return [autoDetectedCountry];

    let lijst = WORLD_DESTINATIONS;
    if (!showAllCountries) {
      if (activeTab === 'populair') {
        lijst = WORLD_DESTINATIONS.filter((d) => POPULAIRE_LANDEN.includes(d.naam));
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
  }, [activeTab, searchQuery, showAllCountries, autoDetectedCountry]);

  // Fetch landafbeeldingen van Wikipedia REST API (Wikimedia Commons)
  useEffect(() => {
    let cancelled = false;
    const fetchImages = async () => {
      const missing = filteredDestinations.filter((d) => !countryImages[d.code]);
      if (missing.length === 0) return;
      const results = await Promise.all(
        missing.map(async (land) => {
          try {
            const query = LANDMARK_MAP[land.code] || land.naam;
            const res = await fetch(
              `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
            );
            if (!res.ok) return null;
            const data = await res.json();
            const src = data.originalimage?.source || data.thumbnail?.source;
            return src ? { code: land.code, src } : null;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      const newImages: Record<string, string> = {};
      results.forEach((r) => { if (r) newImages[r.code] = r.src; });
      if (Object.keys(newImages).length > 0) {
        setCountryImages((prev) => ({ ...prev, ...newImages }));
      }
    };
    fetchImages();
    return () => { cancelled = true; };
  }, [filteredDestinations]);

  const showToast = (message: string, type: 'error' | 'info' | 'success' = 'error') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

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
        }
      } else if (deltaX > 0 && currentIndex > 0) {
        // Swipe right - previous step
        const prevStep = STAPPEN_LIJST[currentIndex - 1].id;
        setStap(prevStep);
      }
    }
    touchStartRef.current = null;
  };

  const gebruikersNaam = profiel.username && profiel.username.trim() !== '' && profiel.username !== 'Reiziger' ? profiel.username : '';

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

  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      setIntroVoltooid(false);
      const introNaam = profiel.voorWie && profiel.voorWie.trim() !== ''
        ? profiel.voorWie
        : (profiel.username && profiel.username.trim() !== '' ? profiel.username : '');
      const naam = introNaam ? `, ${introNaam}` : '';
      startTypeAnimatie(`Hoi${naam}! 👋 Ik ben ReX — de AI die jouw perfecte roadtrip samenstelt. Ik analyseer jouw wensen, combineer duizenden campings en routes, en maak een plan dat écht bij jullie past. Laten we beginnen: met wie ga je op avontuur?`, undefined, true);
    }
  }, [stap]);

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, afzender, tekst, tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
    ]);
  };

  const startTypeAnimatie = (volledigeTekst: string, volgendeStap?: string, isIntro?: boolean) => {
    setRexTypt(true);
    setGebezigdeTekst('');
    let index = 0;

    const interval = setInterval(() => {
      index += 1;
      setGebezigdeTekst(volledigeTekst.slice(0, index));

      if (index >= volledigeTekst.length) {
        clearInterval(interval);
        setRexTypt(false);
        setGebezigdeTekst('');
        voegBerichtToe('rex', volledigeTekst);
        if (isIntro) setIntroVoltooid(true);
        if (volgendeStap) {
          setStap(volgendeStap);
        }
      }
    }, 25);
  };

  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    voegBerichtToe('gebruiker', gebruikersTekst);
    setReisverslag((prev) => [...prev, gebruikersTekst].slice(-6));
    startTypeAnimatie(rexAntwoord, volgendeStap);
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
      rexReactie = `Perfect! Een gezin met ${profiel.aantalKinderen} kind${profiel.aantalKinderen > 1 ? 'eren' : ''} — ik selecteer (bij voorkeur) kindvriendelijke campings met zwemplassen, korte etappes en genoeg avontuur voor iedereen. Kies jullie reisdata of geef aan dat die flexibel zijn.`;
    } else if (gezelschap === 'Solo') {
      rexReactie = `Lekker! Solo op pad — dan heb je alle vrijheid. Ik zoek de meest avontuurlijke routes en solo-vriendelijke campings voor je uit. Kies je reisdata of geef aan dat die flexibel zijn.`;
    } else if (gezelschap === 'Persoonlijk' && profiel.voorWie) {
      rexReactie = `Wat een mooi gebaar — een roadtrip voor ${profiel.voorWie}! Ik maak er iets speciaals van. Kies de reisdata of geef aan dat die flexibel zijn.`;
    } else {
      rexReactie = `Mooi! ${totaalPers} personen aan boord${profiel.huisdierenMee ? ' — inclusief huisdier(en) 🐾, ik zoek alleen huisdiervriendelijke overnachtingslocaties en activiteiten' : ''}. Welke periode hebben jullie in gedachten? Precieze data nog niet bekend? Je kunt ook flexibele data kiezen.`;
    }
    
    reageerLokaal(
      `${gezelschap}: ${profiel.aantalPersonen || 2} volw.${profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kind.` : ''}${profiel.huisdierenMee ? ' 🐾' : ''}`,
      rexReactie,
      'datums'
    );
  };

  const handleBevestigDatums = () => {
    if (profiel.datumsFlexibel) {
      const nachten = Number(profiel.totaalNachten) || 0;
      if (nachten < 1) {
        showToast('Vul een geschatte reisduur van minimaal 1 nacht in.');
        return;
      }
      reageerLokaal(
        `Flexibele data (circa ${nachten} nachten)`,
        `Geen probleem, de exacte data kunnen later. Ik houd voorlopig rekening met ongeveer ${nachten} nachten en plan daarop de route.`,
        'reisstijl'
      );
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
    let rexReactie = '';
    if (nachten >= 21) {
      rexReactie = `${nachten} nachten — dat is genoeg voor een lange reis. Kies eerst hoe jullie reizen: zelf rijden of vliegen en ter plaatse reizen.`;
    } else if (nachten >= 14) {
      rexReactie = `${nachten} nachten — de perfecte lengte voor een diepgaande reis. Jullie kunnen comfortabel 2-3 regio's ontdekken. Kies eerst hoe jullie reizen: zelf rijden of vliegen en ter plaatse reizen.`;
    } else if (nachten >= 7) {
      rexReactie = `${nachten} nachten — compact maar volwaardig. Ik plan een focusroute met de beste highlights in één regio. Kies eerst hoe jullie reizen: zelf rijden of vliegen en ter plaatse reizen.`;
    } else {
      rexReactie = `${nachten} nachten — een heerlijk kort uitje! Ik houd de etappes kort en de highlights dichtbij. Kies eerst hoe jullie reizen: zelf rijden of vliegen en ter plaatse reizen.`;
    }
    reageerLokaal(
      `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${nachten} nachten)`, 
      rexReactie,
      'reisstijl'
    );
  };

  const handleBevestigReisstijl = () => {
    setProfiel((prev: any) => {
      const updates: any = { ...prev, reisStijl };
      if (reisStijl === 'fly_drive') {
        updates.vertrekLocatie = '';
      }
      return updates;
    });

    const isFly = reisStijl === 'fly_drive';
    const reisStijlLabel = isFly ? '✈️ Fly & Drive — vliegen en huur ter plekke' : '🚐 Rijvakantie — zelf rijden vanaf huis';
    const rexReactie = isFly
      ? 'Vliegen & rijden gekozen! Jullie vliegen naar de bestemming en huren daar een voertuig. De rondreis start op locatie.'
      : `Rijvakantie gekozen! Jullie rijden zelf vanaf ${profiel.vertrekLocatie || 'huis'} naar de bestemming met het voertuig.`;

    reageerLokaal(reisStijlLabel, rexReactie, 'tempo_budget');
  };

  const toggleLand = (landNaam: string) => {
    setProfiel((prev: any) => {
      const huidigeLijst: string[] = Array.isArray(prev.multiCountryLijst) ? [...prev.multiCountryLijst] : [];
      let nieuweLijst: string[];
      if (huidigeLijst.includes(landNaam)) {
        nieuweLijst = huidigeLijst.filter((l) => l !== landNaam);
      } else {
        nieuweLijst = [...huidigeLijst, landNaam];
      }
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

  const toggleInteresse = (item: string) => {
    setProfiel((prev: any) => {
      const huidig: string[] = Array.isArray(prev.specifiekeInteresses) ? [...prev.specifiekeInteresses] : [];
      const nieuw = huidig.includes(item) ? huidig.filter((i: string) => i !== item) : [...huidig, item];
      return { ...prev, specifiekeInteresses: nieuw };
    });
  };

  const handleBevestigBestemming = async () => {
    if (reisStijl === 'fly_drive') {
      if (!profiel.vertrekLocatie || profiel.vertrekLocatie.trim().length === 0) {
        return;
      }
      if (!profiel.locatiesZelfde && (!profiel.aankomstLocatie || profiel.aankomstLocatie.trim().length === 0)) {
        return;
      }
    } else {
      if (!profiel.vertrekLocatie || profiel.vertrekLocatie.trim().length === 0) {
        return;
      }
    }
    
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
    if (landVanEindpunt) {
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
      'Spanje': 'Spanje heeft de langste reis-seizoen van Europa. Ik zoek de rustiger plekken buiten de massamassa.',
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
      rexTekst = `Wat een ambitieuze rondreis door ${gekozenBestemming}! Ik stippel een aaneengesloten corridor uit met logische grensovergangen en de mooiste doorgaande routes. Met welk voertuig wil je graag reizen?`;
    } else {
      const insight = destinationInsights[gekozenBestemming] || `${gekozenBestemming} staat op mijn lijst als top bestemming. Ik ken er de mooiste routes en verborgen campingplekken.`;
      rexTekst = `${insight} Met welk voertuig wil je graag reizen?`;
    }

    const vertrekLabel = reisStijl === 'fly_drive'
      ? `${profiel.vertrekLocatie} → ${profiel.locatiesZelfde ? profiel.vertrekLocatie : profiel.aankomstLocatie}`
      : profiel.vertrekLocatie || 'Nederland';

    const gesprekstitel = reisStijl === 'fly_drive'
      ? `Rondreis ${vertrekLabel} door ${gekozenBestemming}`
      : `Naar ${gekozenBestemming} vanuit ${vertrekLabel}`;
    reageerLokaal(
      gesprekstitel,
      rexTekst, 
      'voertuig_keuze'
    );
  };

  const handleBevestigTempoBudget = () => {
    const sfeerArr = Array.isArray(profiel.sfeer) && profiel.sfeer.length ? profiel.sfeer : [];
    if (sfeerArr.length === 0) {
      showToast('Kies eerst de sfeer van jullie reis.');
      return;
    }
    if (!profiel.reisritme) {
      showToast('Kies het reistempo.');
      return;
    }
    if (!profiel.budgetNiveau) {
      showToast('Kies het dagbudget voor campings & uitgaven.');
      return;
    }
    const rijHeen = profiel.maxRijUrenHeenreis || 6;
    const rijLokaal = profiel.maxRijUrenOpBestemming || 2.5;
    const sfeer = sfeerArr;
    const interesses = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length ? profiel.specifiekeInteresses : [];
    const budget = profiel.budgetNiveau || 'Comfort';
    
    // Build a genuinely personalized summary
    let sfeerSamenvatting = sfeer.length > 0 ? sfeer.join(' & ') : 'Avontuur';
    let interesseSamenvatting = interesses.length > 0 ? interesses.slice(0, 3).join(', ') : '';
    
    let rexReactie = `Helder! Ik heb jullie profiel goed begrepen: ${sfeerSamenvatting}, ${budget}-budget, max ${rijLokaal}u rijden per dag op locatie`;
    if (interesseSamenvatting) rexReactie += `, met nadruk op ${interesseSamenvatting}`;
    if (profiel.specifiekeWensen?.trim()) rexReactie += `. En ik heb jullie must-sees genoteerd — die komen zeker terug in de planning`;
    if (reisStijl === 'fly_drive') {
      rexReactie += `. Kies nu je bestemming:`;
    } else {
      rexReactie += `. Kies nu je bestemming:`;
    }
    
    reageerLokaal(
      `Heenreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag | Budget: ${budget}${sfeer.length ? ` | ${sfeerSamenvatting}` : ''}`,
      rexReactie,
      'bestemming_sfeer'
    );
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    const isFlyDriveHuur = reisStijl === 'fly_drive' && (optie === 'huur_camper' || optie === 'huur_caravan' || optie === 'huur_auto');
    const isHuurCamperOfCaravan = optie === 'huur_camper' || optie === 'huur_caravan';
    setProfiel((p: any) => ({
      ...p,
      voertuigType: optie,
      gekozenHuurVoertuig: undefined,
      verwachtLuxeNiveau: isHuurCamperOfCaravan ? p.verwachtLuxeNiveau : '',
      voertuigEigenVoorkeuren: isHuurCamperOfCaravan ? p.voertuigEigenVoorkeuren : '',
      huurVoertuigTerPlekke: isFlyDriveHuur ? label : p.huurVoertuigTerPlekke,
    }));
    
    let rexReactie = '';
    const aantal = profiel.aantalPersonen + (profiel.aantalKinderen || 0);
    const bestemming = profiel.bestemming || displayBestemming || 'de bestemming';

    if (isFlyDriveHuur) {
      if (optie === 'huur_camper') {
        rexReactie = `Goed gekozen! Jullie huren een camper ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis. Ik stel nu een route op die past bij ${aantal} personen en een gehuurde camper:`;
      } else if (optie === 'huur_caravan') {
        rexReactie = `Goed gekozen! Jullie huren een caravan ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis. Ik stel nu een route op die past bij ${aantal} personen en een gehuurde caravan:`;
      } else if (optie === 'huur_auto') {
        rexReactie = `Goed gekozen! Jullie huren een auto ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis. Ik stel nu een route op die past bij ${aantal} personen en een gehuurde auto:`;
      } else {
        rexReactie = `Goed gekozen! Jullie huren een voertuig ter plekke bij ${bestemming}. Geen lange heenreis — jullie vliegen naar de bestemming en starten daar jullie rondreis. Ik stel nu een route op die past bij ${aantal} personen:`;
      }
    } else if (optie === 'huur_camper') {
      rexReactie = `Goed gekozen! Ik koppel een huurcamper aan jullie profiel — volledig uitgerust en direct rijgereed. De AI-matchscore baseert zich op jullie reisinput: ${profiel.sfeer?.join(', ') || 'natuur & vrijheid'}, ${aantal} personen, route naar ${bestemming}. Ik bereken welk model optimaal past bij jullie reisdoel:`;
    } else if (optie === 'huur_caravan') {
      rexReactie = `Goed gekozen! Een huurcaravan geeft jullie de vrijheid om de auto los te laten op de camping. Ik zoek modellen die geschikt zijn voor jullie groep van ${aantal} personen:`;
    } else if (optie === 'eigen_camper') {
      rexReactie = `Jullie eigen camper — dan weet jullie precies wat je hebt. Vul de afmetingen in zodat ik routes kan plannen die passen voor jullie camper (bruggen, bergpassen, parkeerplekken):`;
    } else if (optie === 'eigen_caravan') {
      rexReactie = `Eigen caravan, dat geeft veel vrijheid! Vul de specificaties in zodat ik rekening houd met de juiste routes en campings:`;
    } else if (optie === 'huur_auto') {
      rexReactie = `Auto huren ter plekke! Jullie vliegen naar ${bestemming} en huren daar een auto. Ik bereken de route op basis van een auto:`;
    } else {
      rexReactie = `Fly & Drive gekozen! Jullie vliegen naar ${bestemming} en huren daar een voertuig. Geen lange heenreis — de rondreis start op locatie. Ik stel nu een route op die past bij ${aantal} personen:`;
    }
    
    if (isFlyDriveHuur) {
      reageerLokaal(label, rexReactie, 'route_voorstellen');
    } else {
      reageerLokaal(label, rexReactie, 'voertuig_details');
    }
  };

  const handleBevestigVoertuigDetails = () => {
    const naam = gebruikersNaam ? ` ${gebruikersNaam}` : '';
    const voertuig = profiel.gekozenHuurVoertuig;
    const huurTerPlekke = profiel.huurVoertuigTerPlekke;
    const bestemming = profiel.bestemming || displayBestemming || 'je bestemming';
    
    let rexReactie = '';
    if (voertuig) {
      rexReactie = `Uitstekende keuze${naam}! De ${voertuig.title} heeft een ${voertuig.matchPct}% match met jullie reisprofiel. Nu heb ik alle informatie om 4 unieke route-stijlen voor ${bestemming} samen te stellen. Kies de stijl die het beste bij jullie past:`;
    } else if (huurTerPlekke) {
      rexReactie = `Goed gekozen${naam}! Jullie huren een ${huurTerPlekke} ter plekke bij ${bestemming}. Ik heb deze informatie opgeslagen en stel nu 4 unieke route-stijlen voor jullie samen. Kies de stijl die het beste bij jullie past:`;
    } else {
      rexReactie = `Perfect${naam}! Ik heb jullie voertuiggegevens opgeslagen. Op basis hiervan filter ik routes die passen voor jullie afmetingen. Welke route-stijl spreekt jullie aan?`;
    }
    
    reageerLokaal(
      voertuig ? `${voertuig.title} geselecteerd (${voertuig.matchPct}% match)` : huurTerPlekke ? `Huurtherplekke: ${huurTerPlekke}` : 'Eigen voertuig ingesteld', 
      rexReactie, 
      'route_voorstellen'
    );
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
    
    reageerLokaal(
      optieNaam, 
      rexReactie,
      'genereren_klaar'
    );
  };

  const handleStartGeneratie = async () => {
    setIsPlanningGenereren(true);
    try {
      await genereerVolledigeDagPlanning();
      setStap('overzicht_afronding');
    } finally {
      setIsPlanningGenereren(false);
    }
  };

  const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);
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
    profiel.lengteMeter,
    profiel.hoogteMeter,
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
        profiel.maxRijUrenHeenreis && profiel.budgetNiveau ? 1 : 0,
        profiel.gekozenRouteOptie ? 1 : 0,
        profiel.specifiekeWensen?.trim() ? 1 : 0,
      ].reduce((a, b) => a + b, 0) / 7 * 100
    );

  const aantalReizigers = profiel.gezelschap === 'Solo'
    ? 1
    : profiel.gezelschap === 'Stel'
      ? 2
      : (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);
  const reisperiodeSamenvatting = profiel.datumsFlexibel
    ? Number(profiel.totaalNachten) > 0
      ? `Flexibele data · circa ${profiel.totaalNachten} nachten`
      : 'Flexibele data · reisduur nog kiezen'
    : profiel.startDatum && profiel.eindDatum
      ? `${profiel.startDatum} t/m ${profiel.eindDatum} · ${profiel.totaalNachten || 0} nachten`
      : 'Nog niet gekozen';
  const startEindpuntSamenvatting = reisStijl === 'fly_drive'
    ? `${profiel.vertrekLocatie || 'Startpunt nog te kiezen'} → ${profiel.locatiesZelfde ? (profiel.vertrekLocatie || 'zelfde plek') : (profiel.aankomstLocatie || 'Eindpunt nog te kiezen')}`
    : `${profiel.vertrekLocatie || (displayVertrek !== 'Nog te kiezen' ? displayVertrek : 'Vertrekpunt nog te kiezen')} → ${displayBestemming || profiel.bestemming || 'Bestemming nog te kiezen'}`;
  const eindcontroleItems = [
    { label: 'Gezelschap', value: profiel.gezelschap ? `${profiel.gezelschap} · ${aantalReizigers} reiziger${aantalReizigers === 1 ? '' : 's'}${profiel.huisdierenMee ? ' · huisdier mee' : ''}` : 'Nog niet gekozen', step: 'gezelschap' },
    { label: 'Reisperiode', value: reisperiodeSamenvatting, step: 'datums' },
    { label: 'Start- en eindpunt', value: startEindpuntSamenvatting, step: 'bestemming_sfeer' },
    { label: 'Bestemming', value: displayBestemming || profiel.bestemming || profiel.multiCountryLijst?.join(', ') || 'Nog niet gekozen', step: 'bestemming_sfeer' },
    { label: 'Reiswijze', value: reisStijl === 'fly_drive' ? 'Vliegen & rijden ter plaatse' : reisStijl === 'rijvakantie' ? 'Zelf rijden' : 'Nog niet gekozen', step: 'reisstijl' },
    { label: 'Sfeer, tempo & budget', value: `${Array.isArray(profiel.sfeer) && profiel.sfeer.length ? profiel.sfeer.join(', ') : 'Sfeer nog te kiezen'} · ${profiel.reisritme || 'Tempo nog te kiezen'} · ${profiel.budgetNiveau || 'Budget nog te kiezen'}`, step: 'tempo_budget' },
    { label: 'Voertuig', value: profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Nog niet gekozen', step: 'voertuig_details' },
    { label: 'Route-stijl', value: profiel.gekozenRouteOptie || 'Nog niet gekozen', step: 'route_voorstellen' },
  ];

  // Stepper stappen indicator
  const STAPPEN_LIJST = [
    { id: 'gezelschap', nr: 1, label: 'Gezelschap' },
    { id: 'datums', nr: 2, label: 'Datums' },
    { id: 'reisstijl', nr: 3, label: 'Reisstijl' },
    { id: 'tempo_budget', nr: 4, label: 'Sfeer & budget' },
    { id: 'bestemming_sfeer', nr: 5, label: 'Bestemming' },
    { id: 'voertuig_keuze', nr: 6, label: 'Vervoer' },
    { id: 'voertuig_details', nr: 7, label: 'AI Match' },
    { id: 'route_voorstellen', nr: 8, label: 'Route-stijl' },
    { id: 'genereren_klaar', nr: 9, label: 'Klaar om te starten' },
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
    if (stap === 'bestemming_sfeer') {
      const landen = profiel.multiCountryLijst || [];
      if (landen.length === 0) return 'Kies je bestemming — ik geef je een route met de mooiste plekken die erbij passen.';
      if (landen.length >= 3) return `${landen.length} landen — ambitieus! Ik plan logische grensovergangen en de beste doorgaande routes.`;
      if (landen.length === 2) return `${landen.join(' → ')} — mooie combinatie. Ik optimaliseer de overgang tussen de landen.`;
      return `${landen[0]} is een top bestemming. Ik ken er honderden ACSI-campings en verborgen routes.`;
    }
    if (stap === 'tempo_budget') {
      const sfeer = profiel.sfeer || [];
      const budget = profiel.budgetNiveau || 'Comfort';
      if (sfeer.length === 0) return 'Je sfeerkeuze bepaalt welke highlights en campings ik voor je selecteer.';
      return `${sfeer.join(' + ')} met ${budget}-budget — ik zoek nu campings die hier perfect bij passen.`;
    }
    if (stap === 'voertuig_keuze') {
      return 'Het voertuig bepaalt mee welke routes en campings geschikt zijn — brede voertuigen kunnen niet overal.';
    }
    if (stap === 'voertuig_details') {
      const voertuig = profiel.gekozenHuurVoertuig;
      if (voertuig) return `✓ ${voertuig.title} geselecteerd (${voertuig.matchPct}% match). Ik pas routes aan op de afmetingen.`;
      return 'Ik bereken real-time welk voertuig het best past bij jouw reisprofiel en gezelschap.';
    }
    if (stap === 'route_voorstellen') {
      return 'De route-stijl is de DNA van je reis — dit bepaalt de mix van snelwegen, bergpassen en verborgen weggetjes.';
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
    reisstijl: { label: 'Heenreis, voertuigtype en voertuig-opties', vraag: 'Hoe reizen jullie naar de bestemming?' },
    bestemming_sfeer: { label: 'routes, grensovergangen, regionale highlights', vraag: 'Welke bestemming trekt jullie?' },
    tempo_budget: { label: 'campings, dagafstanden, highlights per sfeer', vraag: 'Wat is jullie reistijl & budget?' },
    voertuig_keuze: { label: 'ReX matcht: campings op afmeting, routes op breedte & hoogte', vraag: 'Met welk voertuig gaan jullie?' },
    voertuig_details: { label: 'ReX analyseert: capaciteit, afmetingen, match met route', vraag: 'Kies het meest passende voertuig' },
    route_voorstellen: { label: 'ReX genereert: 4 routes op maat van jullie profiel', vraag: 'Welke reisstijl past bij jullie?' },
    genereren_klaar: { label: 'ReX is klaar: alle info is verwerkt, planning kan starten', vraag: 'Start jullie AI-reisplanning' },
  };

  return (
    <div 
      className="w-full grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >

      {/* REX BEREKENING OVERLAY — volledige scherm animatie terwijl ReX de route uitwerkt */}
      {isPlanningGenereren && (
        <div className="fixed inset-0 z-[10000] bg-[#0B2735]/95 backdrop-blur-sm flex flex-col items-center justify-center text-center">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <div className="absolute inset-0 border-8 border-[#0B7A7B]/30 rounded-full animate-ping-slow" />
            <div className="absolute inset-0 border-4 border-[#D6A23A] rounded-full animate-ping-slow" style={{ animationDelay: '0.5s' }} />
            <div className="relative w-full h-full flex items-center justify-center">
              <Sparkles className="w-10 h-10 text-[#0B7A7B] animate-pulse-slow" />
              <Compass className="w-8 h-8 text-[#D6A23A] animate-bounce-slow" />
            </div>
          </div>
          <div className="mt-8 space-y-3">
            <h3 className="text-2xl font-extrabold text-white mb-2">ReX werkt aan jullie perfecte route…</h3>
            <p className="text-[#D6A23A]/90 text-lg font-bold">Berekent etappes, wandelroutes, ACSI-campings en regionale highlights</p>
            <p className="text-teal-200 text-sm mt-4 max-w-md mx-auto leading-relaxed">
              Dit kan een paar minuten duren. ReX probeert automatisch opnieuw bij een tijdelijke storing — er is geen actie nodig van jullie kant.
            </p>
          </div>
          <div className="mt-10 w-64 h-2 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A] w-1/3 animate-[progress_2s_ease-in-out_infinite]" />
          </div>
        </div>
      )}

      {/* LINKER KOLOM: CHAT EN INTERACTIEVE WIZARD (6 COLS) */}
      <div className="lg:col-span-5 flex flex-col space-y-5 print:hidden min-h-0 h-[calc(100vh-var(--safe-top)-var(--safe-bottom)-60px)] lg:h-auto">
        
        {/* CHAT BERICHTEN VENSTER */}
        <div ref={chatContainerRef} className="relative bg-white/80 backdrop-blur-xl rounded-3xl border border-white/60 shadow-[0_8px_40px_-12px_rgba(11,122,123,0.25)] p-4 sm:p-5 space-y-3 flex-1 min-h-0 h-full lg:max-h-[380px] overflow-y-auto overscroll-contain">
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none" />
          {berichten.map((msg: any) => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-lg overflow-hidden ${msg.afzender === 'rex' ? 'bg-white' : 'bg-gradient-to-br from-[#D6A23A] to-[#B8892F] text-[#0B2735]'}`}>
                {msg.afzender === 'rex' ? <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /> : (gebruikersNaam ? gebruikersNaam.charAt(0).toUpperCase() : 'U')}
              </div>
              <div className={`max-w-[85%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-lg ${msg.afzender === 'rex' ? 'bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-tl-sm border border-white/80' : 'bg-gradient-to-br from-[#0B2735] to-[#071F29] text-white rounded-tr-sm'}`}>
                <p>{msg.tekst}</p>
              </div>
            </div>
          ))}

          {rexTypt && gebezigdeTekst && (
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-sm shrink-0 shadow-lg overflow-hidden"><img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /></div>
              <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-3.5 bg-gradient-to-b from-[#0B7A7B] to-[#054849] ml-1 animate-pulse"></span></p>
              </div>
            </div>
          )}
          <div ref={chatEindeRef} />
        </div>

        {/* INTERACTIEVE STAP FORMULIEREN */}
        {!rexTypt && stap !== 'intro' && (introVoltooid || stap !== 'gezelschap') && (
          <div className="bg-white rounded-3xl border border-[#0B7A7B]/20 shadow-md overflow-hidden min-h-[200px]">
            
            {/* AI CONTEXT HEADER — wat ReX op basis van deze stap berekent */}
            {STAP_CONTEXT[stap] && (
              <div className="bg-gradient-to-r from-[#0B2735] to-[#0B4455] px-5 py-3 flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-[#D6A23A]/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-white font-extrabold text-xs leading-none">{STAP_CONTEXT[stap]?.vraag}</p>
                  <p className="text-teal-300/80 text-[10px] mt-0.5 font-medium truncate">ReX berekent op basis hiervan: {STAP_CONTEXT[stap]?.label}</p>
                </div>
                <span className="text-[10px] text-white/40 font-bold shrink-0">
                  {(STAPPEN_LIJST.find(s => s.id === stap)?.nr || 1)} / {STAPPEN_LIJST.length}
                </span>
              </div>
            )}
            
            <div key={stap} className="p-6 space-y-5 animate-unfold">
            
            {/* Terug naar overzicht knop (wordt getoond bij wijzigen vanuit dossier) */}
            {(returnToStap === 'overzicht_afronding' || returnToStap === 'genereren_klaar') && (
              <div className="mb-3">
                <button 
                  onClick={() => setStap(returnToStap)}
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#0B7A7B] hover:text-[#0B4455] hover:underline cursor-pointer"
                >
                  <span className="w-3 h-3">←</span>
                  {returnToStap === 'genereren_klaar' ? 'Terug naar eindcontrole' : 'Terug naar overzicht'}
                </button>
              </div>
            )}
            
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
                        onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie.id }))} 
                        className={`p-3.5 rounded-2xl border text-xs font-bold transition text-left cursor-pointer relative touch-action-manipulation ${profiel.gezelschap === optie.id ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-sm' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B] hover:bg-white'}`}
                      >
                        <div className="flex items-center justify-center mb-1.5">
                          <Icon className={`w-5 h-5 ${profiel.gezelschap === optie.id ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`} />
                        </div>
                        <p className="font-extrabold text-xs">{optie.label}</p>
                        <span className={`text-[10px] mt-0.5 block ${profiel.gezelschap === optie.id ? 'text-gray-300' : 'text-gray-500'}`}>{optie.desc}</span>
                        {profiel.gezelschap === optie.id && (
                          <Check className="w-3.5 h-3.5 absolute top-2 right-2 text-[#D6A23A]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Persoonlijk: field for who the trip is for */}
                {profiel.gezelschap === 'Persoonlijk' && (
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Voor wie is deze reis?</label>
<input 
                        type="text" 
                        value={profiel.voorWie || ''} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, voorWie: e.target.value }))} 
                        placeholder="Bijv. Mijn partner, ouders, collega..." 
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none placeholder:text-xs placeholder:text-gray-400" 
                      />
                  </div>
                )}

                {/* Aantal volwassenen en kinderen (verborgen voor Solo en Stel) */}
                {profiel.gezelschap !== 'Solo' && profiel.gezelschap !== 'Stel' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal volwassenen</label>
                      <input 
                        type="number" 
                        min={1} 
                        max={8} 
                        value={profiel.aantalPersonen || 2} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} 
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" 
                        style={{ fontSize: '12px' }}
                      />
                    </div>
                    <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal kinderen</label>
                      <input 
                        type="number" 
                        min={0} 
                        max={6} 
                        value={profiel.aantalKinderen || 0} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, aantalKinderen: Number(e.target.value) || 0 }))} 
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" 
                        style={{ fontSize: '12px' }}
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 cursor-pointer">
                  <div className="relative flex items-center justify-center">
                    <input 
                      type="checkbox" 
                      checked={profiel.huisdierenMee} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} 
                      className="w-5 h-5 appearance-none rounded-lg border-2 border-gray-300 bg-white checked:bg-[#0B7A7B] checked:border-[#0B7A7B] checked:after:content-['✓'] checked:after:absolute checked:after:text-white checked:after:text-xs checked:after:font-bold checked:after:top-[-1px] checked:after:left-[4px] cursor-pointer transition-all"
                    />
                  </div>
                  <span className={`text-xs font-bold ${profiel.huisdierenMee ? 'text-[#0B7A7B]' : 'text-[#0B2735]'}`}>
                    <PawPrint className="w-4 h-4 inline mr-1" /> Huisdieren gaan gezellig mee
                  </span>
                </label>

                <button 
                  onClick={handleBevestigGezelschap} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  Bevestig gezelschap &rarr;
                </button>
              </div>
            )}

{/* 2. DATUMS */}
            {stap === 'datums' && (
              <div className="space-y-4">
                <div className="bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4 text-[#0B7A7B]" />
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-0 shrink-0">Reisdatum</label>
                  </div>
                  <label className="mb-3 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 cursor-pointer">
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
                    <div className="rounded-2xl border border-gray-200 bg-white p-4">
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
                          className="w-24 rounded-xl border border-gray-200 px-3 py-2 text-sm font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                        />
                        <span className="text-xs font-medium text-gray-600">nachten (1–60)</span>
                      </div>
                      <p className="mt-2 text-[11px] text-gray-500">De route wordt alvast op deze geschatte duur afgestemd; exacte data kun je later toevoegen.</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-gray-200 p-3 shadow-sm overflow-x-auto">
                    <DayPicker
                      mode="range"
                      numberOfMonths={1}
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
                        months: 'flex flex-row gap-4',
                        month_caption: 'flex items-center justify-between py-1',
                        caption_label: 'font-bold text-sm text-[#0B2735]',
                        nav: 'flex items-center gap-1',
                        button_previous: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                        button_next: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                        weeks: 'flex flex-col gap-1.5',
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

                <button 
                  onClick={handleBevestigDatums} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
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
                    <MapPin className="w-5 h-5 text-[#0B7A7B]" /> Reisstijl kiezen
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 3 van 9</span>
                </div>

                <p className="text-sm text-[#0B2735] leading-relaxed">
                  Voordat we de bestemming bepalen: rijden jullie met een voertuig naar de bestemming, of vliegen jullie en reizen jullie daar verder met een huurvoertuig?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => { setReisStijl('rijvakantie'); setProfiel((p: any) => ({ ...p, voertuigType: '' })) }}
                    className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
                      reisStijl === 'rijvakantie'
                        ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md'
                        : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Truck className="text-2xl text-[#0B7A7B]" />
                      <div>
                        <p className="font-extrabold text-sm">Zelf rijden naar de bestemming</p>
                        <p className="text-[11px] text-gray-500">Met een eigen of gehuurd voertuig op weg naar de bestemming.</p>
                      </div>
                    </div>
                    {reisStijl === 'rijvakantie' && <Check className="w-4 h-4 text-[#D6A23A] ml-auto" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setReisStijl('fly_drive'); setProfiel((p: any) => ({ ...p, voertuigType: '' })) }}
                    className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
                      reisStijl === 'fly_drive'
                        ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md'
                        : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">✈️</span>
                      <div>
                        <p className="font-extrabold text-sm">Vliegen &amp; rijden ter plaatse</p>
                        <p className="text-[11px] text-gray-500">Jullie vliegen naar de bestemming en huren daar zelf een voertuig.</p>
                      </div>
                    </div>
                    {reisStijl === 'fly_drive' && <Check className="w-4 h-4 text-[#D6A23A] ml-auto" />}
                  </button>
                </div>

                <button 
                  onClick={handleBevestigReisstijl}
                  disabled={!reisStijl}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  Bevestig reisstijl &rarr;
                </button>
              </div>
            )}

            {/* 5. BESTEMMING & MEERDERE LANDEN (MULTI-COUNTRY) */}
            {stap === 'bestemming_sfeer' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Globe className="w-5 h-5 text-[#0B7A7B]" /> Bestemming
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 5 van 9</span>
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
                    className="w-full pl-10 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-semibold text-[#0B2735] outline-none placeholder:text-sm placeholder:text-gray-500"
                    style={{ fontSize: '14px' }}
                    required
                  />
                </div>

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
                      className={`w-full pl-10 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold text-[#0B2735] outline-none placeholder:text-sm placeholder:text-gray-500 ${profiel.locatiesZelfde ? 'bg-[#F0FDF4] border-[#10B981]/30' : ''}`}
                      style={{ fontSize: '14px' }}
                      required
                      disabled={profiel.locatiesZelfde}
                    />
                  </div>
                )}

                {/* Sync checkbox */}
                {reisStijl === 'fly_drive' && (
                  <label className="flex items-center space-x-2 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 cursor-pointer">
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
                    <div className="flex items-center gap-2 rounded-xl border border-[#0B7A7B]/20 bg-[#0B7A7B]/5 p-3 text-sm text-[#0B2735]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
                      <span>
                        Land automatisch herkend op basis van start- en eindpunt: <strong>{autoDetectedCountry.naam}</strong>.
                        Pas een rondreislocatie aan om dit te wijzigen.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5 w-full min-w-[0]">
                        {[
                          { id: 'populair', label: 'Populaire Keuzes' },
                          { id: 'europa', label: 'Europa' },
                          { id: 'noord_amerika', label: 'Noord-Amerika' },
                          { id: 'zuid_amerika', label: 'Zuid-Amerika' },
                          { id: 'oceanie', label: 'Oceanië' },
                          { id: 'afrika', label: 'Afrika' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => { setActiveTab(tab.id); setShowAllCountries(false); }}
                            className={`flex-1 min-w-[80px] text-center px-2 py-1.5 rounded-lg text-xs font-bold transition ${
                              activeTab === tab.id
                                ? 'bg-[#0B7A7B] text-white'
                                : 'bg-[#F4F6F7] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Zoek land of regio..."
                          className="w-full pl-10 pr-4 bg-[#F4F6F7] border border-gray-200 rounded-xl py-2 font-semibold outline-none placeholder:text-[10px] placeholder:text-gray-400"
                          style={{ fontSize: '14px' }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Destination Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {filteredDestinations.map((land) => {
                      const isAutomatischGekozen = autoDetectedCountry?.code === land.code;
                      const isGekozen = isAutomatischGekozen || (profiel.multiCountryLijst || []).includes(land.naam);
                      const isFlyDrive = land.flyDrive;
                      return (
                        <button
                          key={land.code}
                          type="button"
                          aria-pressed={isGekozen}
                          disabled={isAutomatischGekozen}
                          onClick={() => {
                            if (isFlyDrive) {
                              if ((profiel.multiCountryLijst || []).includes(land.naam)) {
                                setProfiel((p: any) => ({ ...p, multiCountryLijst: [] }));
                              } else {
                                setProfiel((p: any) => ({ ...p, multiCountryLijst: [land.naam] }));
                              }
                            } else {
                              toggleLand(land.naam);
                            }
                          }}
                          className={`relative group rounded-2xl overflow-hidden border transition-all duration-200 ${
                            isGekozen
                              ? 'border-[#0B7A7B] shadow-[0_0_0_2px_rgba(11,122,123,0.3)]'
                              : 'border-gray-100 hover:border-[#0B7A7B]/50 hover:shadow-md'
                          }`}
                        >
                          <img
                            src={countryImages[land.code] || IMAGE_MAP[land.code] || 'https://picsum.photos/seed/world/600/400'}
                            alt={land.naam}
                            className="w-full h-44 object-cover"
                            loading="lazy"
                            onError={(e) => { (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/world/600/400'; }}
                          />
                          <div className="absolute inset-0 bg-black/45 group-hover:bg-black/35 transition-all duration-200"></div>
                          <div className="absolute bottom-0 left-0 right-0 p-3">
                            <div className="flex items-center gap-2">
                              <img
                                src={`https://flagcdn.com/w40/${land.code.toLowerCase()}.png`}
                                alt={land.naam}
                                className="w-5 h-5 object-cover rounded-sm border border-white/30 shrink-0"
                              />
                              <span className="text-sm font-bold text-white truncate">{land.naam}</span>
                            </div>
                          </div>
                          {isGekozen && (
                            <div className="absolute top-2 right-2 bg-[#10B981]/90 backdrop-blur-sm">
                              <Check className="w-5 h-5 text-white" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer button */}
                  <button
                    onClick={() => { setShowAllCountries(true); setActiveTab('populair'); setSearchQuery(''); }}
                    className="w-full py-3 rounded-2xl border border-gray-200 bg-gray-50 text-[#0B2735] font-extrabold text-xs hover:bg-gray-100 transition"
                  >
                    Toon alle {WORLD_DESTINATIONS.length} landen
                  </button>
                </div>

                {/* Vrij invoerveld */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Specifieke regio, stad of bestemming (optioneel)</label>
                  <input
                    type="text"
                    value={profiel.bestemming}
                    onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))}
                    placeholder={reisStijl === 'fly_drive' ? 'Bijv. Vancouver, Calgary, Kaapstad...' : 'Bijv. Loire-vallei, Dolomieten, Geirangerfjord...'}
                    className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-semibold outline-none placeholder:text-[10px] placeholder:text-gray-400"
                    style={{ fontSize: '14px' }}
                  />
                  {reisStijl === 'fly_drive' && (
                    <p className="text-[10px] text-[#0B7A7B] font-bold mt-1">
                      Je vliegt naar de bestemming en huurt er een voertuig ter plekke. Geen lange heenreis met het voertuig.
                    </p>
                  )}
                </div>

                <button
                  onClick={handleBevestigBestemming}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  Bevestig bestemming &rarr;
                </button>
              </div>
            )}

            {/* 4. TEMPO & SFEER SELECTIE */}
            {stap === 'tempo_budget' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Sfeer, tempo &amp; budget
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 4 van 9</span>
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
                          className={`p-3 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer ${
                            isActief 
                              ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-xs' 
                              : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'
                          }`}
                        >
                          <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${isActief ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`} />
                          <div>
                            <p className="font-extrabold text-xs">{sf.label}</p>
                            <p className={`text-[10px] mt-0.5 ${isActief ? 'text-gray-300' : 'text-gray-500'}`}>{sf.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reisritme" className="text-xs font-bold text-gray-700 block">Welk reistempo past bij jullie?</label>
                  <select id="reisritme" value={profiel.reisritme || ''} onChange={(e) => setProfiel((p: Record<string, unknown>) => ({ ...p, reisritme: e.target.value }))} className="chatwizard-select w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B2735]">
                    <option value="">Kies een reistempo...</option>
                    <option>Rustig (veel rustdagen, 2 nachten per plek)</option>
                    <option>Evenwichtig tempo</option>
                    <option>Actief (meer highlights per dag, minder rustdagen)</option>
                  </select>
                </div>
                
                {/* Sliders voor rijtijden */}
                {reisStijl !== 'fly_drive' && (
                  <details className="rounded-2xl border border-gray-200 bg-[#F8FAFB]">
                    <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs font-bold text-[#0B2735]">
                      Rijafstanden instellen <span className="text-[10px] font-semibold text-gray-500">Optioneel · openklappen</span>
                    </summary>
                    <div className="space-y-3 rounded-b-2xl border-t border-gray-200 bg-[#F4F6F7] p-4">
                    <div className="space-y-1">
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-700 block"><Car className="w-4 h-4" /> Max rij-uren per dag <strong>naar de bestemming toe</strong> (heenreis)</label>
                      <input 
                        type="range" 
                        min={4} 
                        max={16} 
                        value={profiel.maxRijUrenHeenreis || 6} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenHeenreis: Number(e.target.value) }))} 
                        className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#0B7A7B] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#0B7A7B]" 
                      />
                      <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenHeenreis || 6} uur per dag rijden tijdens de doorreis</p>
                    </div>

                    <div className="space-y-1 pt-2 border-t border-gray-200">
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-700 block"><Home className="w-4 h-4" /> Max rij-uren per dag <strong>eenmaal op bestemming</strong></label>
                      <input 
                        type="range" 
                        min={1} 
                        max={5} 
                        value={profiel.maxRijUrenOpBestemming || 2} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenOpBestemming: Number(e.target.value) }))} 
                        className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#0B7A7B] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#0B7A7B]" 
                      />
                      <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenOpBestemming || 2} uur per dag op locatie</p>
                    </div>
                  </div>
                  </details>
                )}

                {/* Budget */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-600 block">Kies jullie dagbudget (campings &amp; uitgaven)</label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      { niveau: 'Budget', prijs: '€45 - €75 p.d.', desc: 'Eenvoudige campings' },
                      { niveau: 'Comfort', prijs: '€90 - €150 p.d.', desc: 'Goede campings' },
                      { niveau: 'Luxe', prijs: '€180+ p.d.', desc: 'Luxe plekken & culinair' },
                    ].map((item) => (
                      <button
                        key={item.niveau}
                        type="button"
                        onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: item.niveau }))}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${profiel.budgetNiveau === item.niveau ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <p className="font-extrabold text-xs">{item.niveau}</p>
                        <p className={`text-[11px] font-bold mt-0.5 ${profiel.budgetNiveau === item.niveau ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                        <p className={`text-[10px] mt-1 ${profiel.budgetNiveau === item.niveau ? 'text-gray-300' : 'text-gray-500'}`}>{item.desc}</p>
                      </button>
                    ))}
                  </div>
</div>

{/* Extra voorkeuren voor rijkere AI-output */}
                <details className="rounded-2xl border border-gray-200 bg-[#F8FAFB]">
                  <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs font-bold text-[#0B2735]">
                    Meer route- en campingvoorkeuren <span className="text-[10px] font-semibold text-gray-500">Optioneel · openklappen</span>
                  </summary>
                  <div className="space-y-3 border-t border-gray-200 p-4">
                  <div className="space-y-3">
                    {/* Camping overnachtingen ja/nee */}
                    {reisStijl !== 'fly_drive' && (
                      <div>
                        <label className="block text-xs leading-snug font-bold text-gray-600 mb-2">Camping overnachtingen meenemen in de planning?</label>
                        <div className="flex gap-3 mb-2">
                          {['Ja', 'Nee'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setProfiel((p: any) => {
                                const updatedProfile = { ...p, campingOvernachtingen: opt === 'Ja' };
                                if (opt === 'Nee' && Array.isArray(p.specifiekeInteresses)) {
                                  updatedProfile.specifiekeInteresses = p.specifiekeInteresses.filter(
                                    (interesse: string) => interesse !== 'Rustdagen op camping'
                                  );
                                }
                                return updatedProfile;
                              })}
                              className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${profiel.campingOvernachtingen === (opt === 'Ja') ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-xs' : 'bg-white text-[#0B2735] border-gray-200 hover:border-[#0B7A7B]'}`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        {/* Campingvoorkeur - alleen tonen als camping overnachtingen = Ja */}
                        {profiel.campingOvernachtingen && (
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Campingvoorkeur</label>
                            <select value={profiel.campingVoorkeur || 'Kwaliteitscampings met goede faciliteiten'} onChange={(e) => setProfiel((p: any) => ({ ...p, campingVoorkeur: e.target.value }))} className="chatwizard-select w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]" style={{ fontSize: '12px' }}>
                              <option>Kleine Natuurcampings</option>
                              <option>Familiecampings</option>
                              <option>Luxe campings</option>
                              <option>Camperplaatsen</option>
                              <option>Mix van campings & Camperplaatsen</option>
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                    {reisStijl !== 'fly_drive' && (
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Tolwegen/vignetten</label>
                        <select value={profiel.tolwegenVoorkeur || 'Snelste route'} onChange={(e) => setProfiel((p: any) => ({ ...p, tolwegenVoorkeur: e.target.value }))} className="chatwizard-select w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]" style={{ fontSize: '12px' }}>
                          <option>Snelste route (tol/vignet mag)</option>
                          <option>Liever tolwegen vermijden waar mogelijk</option>
                        </select>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">Interesses / bezienswaardigheden (kies meerdere)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {INTERESSE_OPTIES.filter((item) => item !== 'Rustdagen op camping' || Boolean(profiel.campingOvernachtingen)).map((item) => {
                        const actief = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.includes(item);
                        return (
                          <button key={item} type="button" onClick={() => toggleInteresse(item)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-white text-gray-700 border-gray-200 hover:border-[#0B7A7B]'}`}>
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
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y placeholder:text-xs placeholder:text-gray-400"
                    />
                    <p className="text-[10px] text-gray-500 mt-1">Hoe concreter je wensen, hoe meer passende highlights en bezienswaardigheden per dag ReX kan inplannen.</p>
                  </div>
                </div>
                </details>

                <button
                  onClick={handleBevestigTempoBudget}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  Bevestig tempo &amp; voorkeuren &rarr;
                </button>
              </div>
            )}

            {/* 5. VERVOERMIDDEL KEUZE */}
            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B7A7B]">
                    <Van className="w-5 h-5 text-[#0B7A7B]" /> 6. Kies jullie vervoermiddel
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 6 van 9</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'huur_camper', titel: 'Camper huren via RoadXplorer', sub: 'Luxe huurcampers met volledige uitrusting' },
                    { id: 'huur_caravan', titel: 'Caravan huren via RoadXplorer', sub: 'Comfortabele huurcaravans voor onderweg' },
                    { id: 'eigen_camper', titel: 'Eigen camper', sub: 'Reizen met je eigen vertrouwde camper' },
                    { id: 'eigen_caravan', titel: 'Eigen caravan', sub: 'Op pad met je eigen caravan achter de auto' },
                    { id: 'fly_drive', titel: 'Vlieg &amp; Huur ter plekke', sub: 'Vlieg naar bestemming en huur een camper ter plekke' },
                    { id: 'huur_auto', titel: 'Auto', sub: 'Huur een auto ter plekke' },
                  ].filter((v) => {
                    if (reisStijl === 'fly_drive') return v.id === 'huur_camper' || v.id === 'huur_caravan' || v.id === 'huur_auto';
                    return v.id !== 'fly_drive';
                  }).map((v) => {
                    const titel = v.id === 'huur_auto' && reisStijl !== 'fly_drive' ? 'Eigen auto' : v.titel;
                    const sub = v.id === 'huur_auto' && reisStijl !== 'fly_drive' ? 'Reizen met je eigen auto' : v.sub;
                    const isGekozen = profiel.voertuigType === v.id;
                    return (
                      <button 
                        key={v.id} 
                        type="button" 
                        onClick={() => handleKiesVoertuig(v.id, titel)} 
                        className={`p-4 rounded-2xl border text-left transition cursor-pointer ${isGekozen ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <span className={`text-[9px] font-extrabold uppercase tracking-wider ${isGekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                        <p className="font-extrabold text-sm mt-0.5">{titel}</p>
                        <p className={`text-[11px] mt-1 ${isGekozen ? 'text-gray-300' : 'text-gray-500'}`}>{sub}</p>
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
                      <div className="space-y-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200 mb-3">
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
                      <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">Voertuigen ophalen en matches berekenen...</div>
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
                              className={`p-3.5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                                isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10 shadow-sm' : 'border-gray-200 bg-[#F4F6F7]'
                              }`}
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
                                    isGekozen ? 'bg-[#0B7A7B] text-white shadow' : 'bg-[#0B2735] text-white hover:bg-[#0B7A7B]'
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
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Totale Lengte (meter)</label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={profiel.lengteMeter || 6.0} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, lengteMeter: Number(e.target.value) }))} 
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Hoogte (meter)</label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={profiel.hoogteMeter || 2.8} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, hoogteMeter: Number(e.target.value) }))} 
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" 
                      />
                    </div>
                  </div>
                )}

                <button 
                  onClick={handleBevestigVoertuigDetails} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  Kies route-stijlen &rarr;
                </button>
              </div>
            )}

            {/* 7. ROUTE VOORSTELLEN */}
            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                {reisStijl === 'fly_drive' && huurVoertuigVoorkeurVeld}
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Route className="w-5 h-5 text-[#0B7A7B]" /> 8. Kies jullie favoriete Route-Stijl
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 8 van 9</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { naam: 'De Comfortabele / Directe Route', desc: 'Minimale stijgingen, brede hoofdwegen, ontspannen rijden met caravan of grote camper.' },
                    { naam: 'De Natuur & Scenic Route', desc: 'Binnendoorroutes langs adembenemende landschappen, fjorden, meren en natuurparken.' },
                    { naam: 'De Kindvriendelijke / Thematische Route', desc: 'Korte rijafstanden, veel afwisseling, zwemmeertjes en kindvriendelijke stopovers.' },
                    { naam: 'De Ontdekkers-Route', desc: 'Alternatieve routes langs minder bekende pareltjes, authentieke dorpen en lokale bezienswaardigheden.' }
                  ].map((opt) => (
                    <button 
                      key={opt.naam} 
                      type="button" 
                      onClick={() => handleKiesRouteOptie(opt.naam)}
                      className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                        profiel.gekozenRouteOptie === opt.naam 
                          ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md' 
                          : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'
                      }`}
                    >
                      <p className="font-extrabold text-xs">{opt.naam}</p>
                      <p className={`text-[11px] mt-1 ${profiel.gekozenRouteOptie === opt.naam ? 'text-gray-300' : 'text-gray-500'}`}>{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 8. KLAAR VOOR REALTIME GENERATIE */}
            {stap === 'genereren_klaar' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0B7A7B]" /> Klaar om jullie unieke reisplanning te genereren
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {eindcontroleItems.map((item) => (
                    <div key={item.label} className="rounded-xl border border-[#D5E6EB] bg-[#F8FAFB] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-gray-500">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setReturnToStap('genereren_klaar');
                            setStap(item.step);
                          }}
                          className="shrink-0 text-[10px] font-bold text-[#0B7A7B] hover:underline"
                          aria-label={`${item.label} wijzigen`}
                        >
                          Wijzig
                        </button>
                      </div>
                      <p className="mt-1 text-xs font-extrabold text-[#0B2735]">{item.value}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs font-bold text-[#0B7A7B]">ReX berekent realtime de etappes, wandelroutes, ACSI-campings en regionale highlights.</p>

                <button
                  onClick={handleStartGeneratie}
                  disabled={isPlanningGenereren}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  {isPlanningGenereren ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                      <span>ReX berekent de complete route en highlights...</span>
                    </>
                  ) : (
                    <span>Genereer complete AI-reisplanning &rarr;</span>
                  )}
                </button>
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
                    <div className="bg-[#0B7A7B]/5 border border-[#0B7A7B]/20 rounded-xl p-3">
                      <p className="text-[10px] font-bold text-[#0B7A7B] uppercase mb-1">AI Match Score</p>
                      <p className="text-3xl font-extrabold text-[#0B7A7B]">{matchDetailVoertuig.matchPct || 0}%</p>
                      <p className="text-[11px] text-gray-500 mt-1">{zonderMatchPunten(matchDetailVoertuig.aiReden || 'Geen toelichting beschikbaar')}</p>
                    </div>
                    
                    {(matchDetailVoertuig.alleRedenen && matchDetailVoertuig.alleRedenen.length > 0) && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-gray-500 uppercase">Waarom deze score?</p>
                        {matchDetailVoertuig.alleRedenen.map((redenering: string, idx: number) => (
                          <div key={idx} className="bg-[#F8FAFB] rounded-xl p-3 border border-gray-200/60">
                            <p className="text-[10px] text-[#0B2735] leading-relaxed">{zonderMatchPunten(redenering)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {(!matchDetailVoertuig.alleRedenen || matchDetailVoertuig.alleRedenen.length === 0) && (
                      <div className="bg-[#F4F6F7] rounded-xl p-3 border border-gray-200">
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
                    <div className="bg-[#F4F6F7] rounded-xl p-3 border border-gray-200">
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
        )}

      </div>

      {/* RECHTER KOLOM: LIVE DOSSIER KAART (6 COLS) */}
      <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-20">
        
        {/* ReX Live Journey - cinematic 3D roadtrip visualisatie */}
        <div className="h-[800px] sm:h-[840px] lg:h-[800px]">
          <ReXLiveJourney data={journeyData} onEdit={handleJourneyEdit} />
        </div>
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
            <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-gray-200/60 group">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                  <span key={`${profiel.gezelschap}-${profiel.aantalPersonen}-${profiel.aantalKinderen}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                    {profiel.gezelschap || 'Stel'} ({profiel.aantalPersonen || 2} volw. {profiel.aantalKinderen ? `+ ${profiel.aantalKinderen} kind.` : ''}) {profiel.huisdierenMee ? <PawPrint className="w-3 h-3 inline" /> : ''}
                    {profiel.gezelschap === 'Persoonlijk' && profiel.voorWie ? ` | Voor: ${profiel.voorWie}` : ''}
                  </span>
                </div>
              </div>
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('gezelschap'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

            {/* 2. Reisperiode */}
            <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-gray-200/60 group">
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

            {/* 3. Bestemming & Landen */}
            <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-gray-200/60 group">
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
              <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('bestemming_sfeer'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
            </div>

            {/* 4. Vervoermiddel */}
            <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-gray-200/60 group">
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
            <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-gray-200/60 group">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                  <Gauge className="w-3.5 h-3.5 text-[#0B7A7B]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[9px] font-bold text-gray-400 uppercase block">Reistempo & Budget</span>
                  <div className="space-y-0.5">
                    {!profiel.reisritme && !profiel.budgetNiveau && !profiel.maxRijUrenHeenreis && !profiel.maxRijUrenOpBestemming ? (
                      <div className="font-extrabold text-[#0B2735] text-xs font-sans">Nog te kiezen</div>
                    ) : (
                      <>
                        <div key={`${profiel.maxRijUrenHeenreis}-${profiel.maxRijUrenOpBestemming}-${profiel.budgetNiveau}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                          {reisStijl === 'fly_drive' ? `Vliegtuig | ${profiel.budgetNiveau}` : `Heen: max ${profiel.maxRijUrenHeenreis}u | Lokaal: max ${profiel.maxRijUrenOpBestemming}u | ${profiel.budgetNiveau}`}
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
                <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('route_voorstellen'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
              </div>
            )}

            {/* 7. Specifieke wensen */}
            {(profiel.specifiekeWensen && profiel.specifiekeWensen.trim()) && (
              <div className="bg-[#F8FAFB] p-3.5 rounded-2xl flex items-center justify-between border border-amber-200/60 group">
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


