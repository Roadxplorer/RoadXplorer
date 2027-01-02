import type { Reisvoorziening, ReisvoorzieningType } from '../../reisvoorzieningen';
import type { VerblijfType } from '@/lib/verblijf';
import type { RouteVoertuigContext } from '@/lib/route-voertuig';

export type LatLng = [number, number];

export interface InteractieveKaartProps {
  vertrek: string;
  bestemming: string;
  /** Dezelfde dagLijst die DagDetailModal gebruikt (incl. acsiCamping per dag) */
  dagLijst: any[];
  /** Alle highlights in de regio */
  bezienswaardigheden: any[];
  /** AI-gegenereerde ferry-, tankstation- en supermarktstops */
  reisvoorzieningen?: unknown;
  onReisvoorzieningenChange?: (reisvoorzieningen: Reisvoorziening[]) => Promise<void> | void;
  /**
   * Wordt aangeroepen als de gebruiker een highlight op de kaart aan een dag toevoegt.
   * Laat de parent (bv. de plek waar DagDetailModal z'n data vandaan haalt) de dagplanning bijwerken.
   */
  onAddHighlight?: (dagIndex: number, highlight: any) => void;
  variant?: 'standalone' | 'dashboard';
  /** Geselecteerde landencodes uit de chatwizard (bijv. ['NO', 'SE']) om highlights te filteren */
  landen?: string[];
  /** Voertuiggegevens voor de voertuiggeoptimaliseerde route (ORS/OSRM) */
  voertuig?: RouteVoertuigContext;
  /** Minimale profielcontext voor routevoorzieningen (voertuig, campings, landen). */
  reisProfiel?: {
    voertuigType?: string;
    reisStijl?: string;
    gekozenHuurVoertuig?: unknown;
    campingStrategie?: string;
    campingOvernachtingen?: boolean;
    multiCountryLijst?: unknown;
    bestemming?: string;
    [key: string]: unknown;
  };
  /** Bij een geopende opgeslagen reis: geen route-/geocode-API-calls. */
  /** Opgeslagen reis: gebruik bewaarde data en vul alleen ontbrekende onderdelen eenmalig aan. */
  isOpgeslagenReis?: boolean;
  /** ReX-knoppen/interacties uitschakelen (bijv. bij een voorbeeldreis). */
  rexUitgeschakeld?: boolean;
  /** Eerder opgeslagen routegeometrie uit de database. */
  opgeslagenRoute?: {
    source?: string | null;
    geometry?: [number, number][] | null;
    routeKey?: string;
    start?: [number, number] | null;
    dest?: [number, number] | null;
    voertuigSpecifiek?: boolean;
  } | null;
  onRouteCalculated?: (route: {
    source: string | null;
    geometry: [number, number][] | null;
    routeKey: string;
    start?: [number, number] | null;
    dest?: [number, number] | null;
    voertuigSpecifiek?: boolean;
  }) => void;
  onExportGpx?: () => void;
}

export type StopKind = 'start' | 'camping' | 'verblijf' | 'dag' | 'dest';
export type Kaartlaag = 'route' | 'overnachting' | 'camping' | 'highlight' | ReisvoorzieningType;

export interface Stop {
  key: string;
  kind: StopKind;
  dayIdx?: number;
  label: string;
  query: string;
  coords: LatLng | null;
  raw?: any;
  verblijfType?: VerblijfType;
  alternatief?: boolean;
}

export interface HighlightItem {
  key: string;
  naam: string;
  beschrijving?: string;
  query: string;
  coords: LatLng | null;
  pos?: LatLng | null;
  raw: any;
  dagIdx?: number;
  source?: 'algemeen' | 'dag';
  island?: boolean;
  ferryNodig?: boolean;
  ferryInfo?: string;
}

export interface WandelingItem {
  key: string;
  naam: string;
  beschrijving?: string;
  startpunt?: string;
  afstandKm?: number;
  wandeltijd?: string;
  intensiteit?: string;
  coords: LatLng | null;
  dagIdx: number;
  raw: any;
}

export type MapLaagKey = 'geplandeHighlights' | 'nietGeplandeHighlights' | 'campings' | 'accommodaties' | 'wandelingen';

export type LaadVoorzieningenOpties = {
  stil?: boolean;
  alleenPraktisch?: boolean;
  punten?: LatLng[];
};
