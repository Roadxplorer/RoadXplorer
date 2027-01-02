import type React from 'react';

export type ReisProfiel = { [key: string]: any };
export type WizardStep = 'intro' | 'gezelschap' | 'reisstijl' | 'datums' | 'voertuig_keuze' | 'voertuig_details' | 'reistempo' | 'tempo_budget' | 'genereren_klaar' | 'overzicht_afronding';
export interface WizardChatBericht {
  id: string;
  afzender: 'rex' | 'gebruiker';
  tekst: string;
  tijdstip: string;
  soort?: 'stap_grens';
  stap?: WizardStep | string;
}
export type ReisTempo = 'snel_op_bestemming' | 'leuke_tussenstops' | 'reis_is_de_vakantie';
export type ReisTempoToepassing = 'beide' | 'heen' | 'terug';
export type ToastType = 'error' | 'info' | 'success';
export type ToastFn = (message: string, type?: ToastType) => void;
export type CampingStrategie = 'alles' | 'mix' | 'afwisselend' | 'geen';
export type AndereAccommodatieType = 'hotel' | 'bnb' | 'vakantiehuis';

export interface ChatWizardProps {
  berichten: any[];
  setBerichten: React.Dispatch<React.SetStateAction<any[]>>;
  /** Vervangt de wizard-chatgeschiedenis (bijv. na terugspoelen) en synchroniseert die in gedeelde modus. */
  onVervangWizardBerichten?: (nieuw: any[]) => void | Promise<void>;
  rexTypt: boolean;
  setRexTypt: (val: boolean) => void;
  stap: string;
  setStap: (stap: any) => void;
  returnToStap: string;
  setReturnToStap: (stap: any) => void;
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  genereerVolledigeDagPlanning: (onStart?: () => void, onProgress?: (tekst: string) => void) => Promise<void>;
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

export type CoordinateValue = number | string;

export interface RouteCoordinateSource {
  lat?: CoordinateValue;
  lng?: CoordinateValue;
  lon?: CoordinateValue;
  latitude?: CoordinateValue;
  longitude?: CoordinateValue;
  coords?: { lat?: CoordinateValue; lng?: CoordinateValue } | [CoordinateValue, CoordinateValue];
}

export interface PlannedDay extends RouteCoordinateSource {
  eindpunt?: string;
  titel?: string;
  foto?: string;
  rijAfstandKm?: number;
  rijUren?: number;
}

export interface PlannedHighlight extends RouteCoordinateSource {
  id?: string;
  naam?: string;
  foto?: string;
  aanbevolenDag?: number | string;
}
