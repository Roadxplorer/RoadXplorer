'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Image from 'next/image';
import { generateReisId } from '@/lib/reisplannen';
import { verrijkOvernachtingenMetEchteData, vulOntbrekendeOvernachtingenAan } from './lodging-client';
import { abonneerOpDeelUpdates, getClientId, broadcastKalenderMaand, broadcastScroll, broadcastInteractie, type DeelWaarschuwing, type DeelChatBericht, type DeelChatWaarschuwing, type DeelBelSignalering, type DeelKalenderMaand, type DeelTyptSignalering, type DeelScrollSignalering, type DeelInteractieWaarde } from '@/lib/realtime-reisplannen';
import { Sparkles, Lock, MessageSquare, Map, Plus, CheckCircle2, Copy, CreditCard, Share2, Mail, Link2 } from 'lucide-react';

import { WORLD_DESTINATIONS } from './components/chatwizard/constants';
import { PrivacyConsentBanner, hasAIConsent } from './components/PrivacyConsentBanner';
import type { Reisvoorziening } from './reisvoorzieningen';

const ChatWizard = dynamic(() => import('./components/chatwizard'), { ssr: false });
const ReisDashboard = dynamic(() => import('./components/reisdashboard'), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-[#F4F6F7]" />,
});
const DagDetailModal = dynamic(() => import('./components/dagdetailmodal'), { ssr: false });
const DeelChat = dynamic(() => import('./components/deelchat'), { ssr: false });

type Stap =
  | 'intro'
  | 'gezelschap'
  | 'reisstijl'
  | 'bestemming_sfeer'
  | 'datums'
  | 'reistempo'
  | 'tempo_budget'
  | 'voertuig_keuze'
  | 'voertuig_details'
  | 'route_voorstellen'
  | 'genereren_klaar'
  | 'overzicht_afronding';

type VoertuigKeuzeType = 'huur_camper' | 'huur_caravan' | 'eigen_camper' | 'eigen_caravan' | 'eigen_auto' | 'huur_auto' | 'fly_drive';
type VerwachtLuxeNiveau = 'Zelfvoorzienend' | 'Luxe' | 'Basic' | 'Offgrid' | '';

interface ChatBericht {
  id: string;
  afzender: 'rex' | 'gebruiker';
  tekst: string;
  tijdstip: string;
  soort?: 'stap_grens';
  stap?: string;
}

interface ReisProfiel {
  username: string;
  reisId?: string;
  gezelschap: string;
  voorWie?: string;
  aantalPersonen: number;
  aantalKinderen: number;
  huisdierenMee: boolean;
  aantalHuisdieren: number;
  startDatum: string;
  eindDatum: string;
  datumsFlexibel: boolean;
  totaalNachten: number;
  bestemming: string;
  vertrekLocatie: string;
  vertrekLat?: number;
  vertrekLng?: number;
  aankomstLocatie: string;
  locatiesZelfde: boolean;
  specifiekeWensen: string;
  sfeer: string[];
  maxRijUrenHeenreis: number;
  maxRijUrenOpBestemming: number;
  budgetNiveau: 'Budget' | 'Comfort' | 'Luxe' | '';
  voertuigType: VoertuigKeuzeType | '';
  verwachtLuxeNiveau: VerwachtLuxeNiveau;
  voertuigEigenVoorkeuren: string;
  gekozenHuurVoertuig?: any;
  autoMerkModel: string;
  maxTrekgewichtKg: number;
  lengteMeter: number;
  hoogteMeter: number;
  breedteMeter: number;
  gewichtKg: number;
  milieuklasse: string;
  dagPlanningsLijst: any[];
  interessanteBezienswaardighedenKaart: any[];
  reisvoorzieningen: Reisvoorziening[];
  rexAdvies: string;
  routeVerhaal?: string;
  routeKernzin?: string;
  routeRedenen?: Array<{ thema?: string; titel: string; uitleg: string }>;
  notities: string;
  multiCountryLijst?: string[];
  gekozenRouteOptie?: string;
  camperErvaring?: string;
  reisritme?: string;
  reistempo?: 'snel_op_bestemming' | 'leuke_tussenstops' | 'reis_is_de_vakantie' | '';
  reistempoToepassing?: 'beide' | 'heen' | 'terug';
  campingVoorkeur?: string;
  campingOvernachtingen?: boolean;
  campingStrategie?: 'alles' | 'mix' | 'afwisselend' | 'geen';
  campingSpecifiekeDagen?: number[];
  andereAccommodaties?: Array<'hotel' | 'bnb' | 'vakantiehuis'>;
  hotelOvernachtingen?: boolean;
  hotelComfortNiveau?: 'Budget' | 'Comfort' | 'Luxe' | '';
  tolwegenVoorkeur?: string;
  specifiekeInteresses?: string[];
  maxAfstandVerhuurder?: number;
  camperType?: string;
  caravanType?: string;
  shareToken?: string;
  sharePaid?: boolean;
}

// Payload voor gedeelde reizen: volledige profiel minus username en
// server-eigen keys (_activity/_lastChange/_participants/_session/_chat/
// _generation/_stepConfirmations/_fieldConfirmations).
function gedeeldePayload(p: any): Record<string, any> {
  const out: Record<string, any> = { ...(p || {}) };
  delete out.username;
  delete out._activity;
  delete out._lastChange;
  for (const key of ['_shareExpiresAt', '_participants', '_session', '_chat', '_wizardChat', '_wizardChatVersie', '_generation', '_stepConfirmations', '_fieldConfirmations']) {
    delete out[key];
  }
  return out;
}

// Canonieke serialisatie (objectkeys gesorteerd) voor sync-vergelijkingen:
// Postgres jsonb bewaart de sleutelvolgorde niet.
function canoniekStringify(value: any): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(canoniekStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canoniekStringify(value[k])).join(',') + '}';
}

// Alle wizard-keuzevelden die in gedeelde modus 1-op-1 live syncen naar alle
// deelnemers (last click wins): iedereen ziet altijd dezelfde keuzes.
// Vrije-tekstvelden blijven debounced autosave en worden niet overschreven
// terwijl ze lokaal vuil zijn (zie TEKST_VELDEN in mergeRemotePlan).
// Het klik-logboek (klikLogRef) beschermt een verse eigen klik (<15s)
// tegen overschrijven door een binnenkomende wijziging.
// Spiegel van `DRAFT_VELDEN` in app/api/reisplannen/share/[token]/route.ts —
// bij wijzigen beide aanpassen.
const KEUZE_VELDEN = [
  'gezelschap', 'voorWie', 'aantalPersonen', 'aantalKinderen', 'huisdierenMee',
  'startDatum', 'eindDatum', 'totaalNachten', 'datumsFlexibel',
  'bestemming', 'vertrekLocatie', 'aankomstLocatie', 'locatiesZelfde', 'multiCountryLijst', 'reisStijl',
  'sfeer', 'specifiekeInteresses', 'budgetNiveau', 'reisritme', 'campingVoorkeur', 'campingOvernachtingen',
  'campingStrategie', 'campingSpecifiekeDagen', 'andereAccommodaties',
  'hotelOvernachtingen', 'hotelComfortNiveau',
  'tolwegenVoorkeur', 'maxRijUrenHeenreis', 'maxRijUrenOpBestemming',
  'voertuigType', 'gekozenHuurVoertuig', 'gekozenRouteOptie', 'autoMerkModel',
  'lengteMeter', 'hoogteMeter', 'breedteMeter', 'gewichtKg', 'maxTrekgewichtKg', 'camperType', 'caravanType', 'maxAfstandVerhuurder', 'verwachtLuxeNiveau',
  'specifiekeWensen', 'voertuigEigenVoorkeuren', 'milieuklasse', 'camperErvaring',
] as const;

// ReX-introbericht ("Hoi, Naam! ... Ik ben ReX ..."). In gedeelde modus speelt
// elke browser zijn eigen intro met zijn eigen naam; deze berichten worden
// daarom niet tussen browsers gesynchroniseerd.
function isStapGrensBericht(m: any): boolean {
  return m?.soort === 'stap_grens';
}

function beperkWizardChatBerichten(lijst: any[], maxZichtbaar = 50): any[] {
  if (!Array.isArray(lijst)) return [];
  let zichtbaar = 0;
  let start = lijst.length;
  for (let i = lijst.length - 1; i >= 0; i -= 1) {
    start = i;
    if (!isStapGrensBericht(lijst[i])) {
      zichtbaar += 1;
      if (zichtbaar >= maxZichtbaar) break;
    }
  }
  return lijst.slice(start);
}

function wizardChatVersieUitPlan(plan: any): number {
  const n = Number(plan?._wizardChatVersie);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function isRexIntroBericht(m: any): boolean {
  return Boolean(
    m
    && m.afzender === 'rex'
    && typeof m.tekst === 'string'
    && m.tekst.startsWith('Hoi')
    && m.tekst.includes('Ik ben ReX')
  );
}

// Deelnemerslijst samenvoegen zonder iemand te laten "verdwijnen" bij een
// trage/oudere poll: namen blijven behouden, velden worden per naam gemerged
// (startedAt blijft sticky, stap volgt de nieuwste stapAt, typt de nieuwste seen).
function smeltDeelnemersSamen(oud: any, nieuw: any): any[] {
  const perNaam = new globalThis.Map<string, any>();
  const volgorde: string[] = [];
  const voegSamen = (bron: any) => {
    if (!Array.isArray(bron)) return;
    for (const p of bron) {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) continue;
      const naam = p.name.trim();
      const naamSleutel = naam.toLowerCase();
      const bestaand = perNaam.get(naamSleutel);
      if (!bestaand) {
        perNaam.set(naamSleutel, { ...p, name: naam });
        volgorde.push(naamSleutel);
        continue;
      }
      const nieuwer = (p.lastSeenAt || '') >= (bestaand.lastSeenAt || '');
      const nieuwste = nieuwer ? p : bestaand;
      const oudste = nieuwer ? bestaand : p;
      const kiesNieuwsteStap = (p.stapAt || '') > (bestaand.stapAt || '');
      const kiesOudsteStap = (bestaand.stapAt || '') > (p.stapAt || '');
      const stap = kiesNieuwsteStap ? p.stap : (kiesOudsteStap ? bestaand.stap : (p.stap || bestaand.stap));
      const stapAt = kiesNieuwsteStap ? p.stapAt : (kiesOudsteStap ? bestaand.stapAt : (p.stapAt || bestaand.stapAt));
      perNaam.set(naamSleutel, {
        ...oudste,
        ...nieuwste,
        name: nieuwste.name?.trim() || naam,
        startedAt: bestaand.startedAt || p.startedAt || nieuwste.startedAt || null,
        lastSeenAt: (p.lastSeenAt || '') > (bestaand.lastSeenAt || '') ? p.lastSeenAt : bestaand.lastSeenAt,
        ...(stap ? { stap } : {}),
        ...(stapAt ? { stapAt } : {}),
        ...(typeof nieuwste.typt === 'boolean' ? { typt: nieuwste.typt } : {}),
      });
    }
  };
  voegSamen(oud);
  voegSamen(nieuw);
  return volgorde.map((sleutel) => perNaam.get(sleutel)).filter(Boolean);
}

// Weergavenaam per deelcode (sessionStorage, geen account nodig).
function getShareNaam(token: string | null): string {
  if (!token || typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(`rx_share_naam_${token}`) || '';
  } catch {
    return '';
  }
}

function setShareNaam(token: string | null, naam: string) {
  if (!token || typeof window === 'undefined') return;
  try {
    const key = `rx_share_naam_${token}`;
    const trimmed = naam.trim().slice(0, 40);
    if (trimmed) window.sessionStorage.setItem(key, trimmed);
    else window.sessionStorage.removeItem(key);
  } catch {
    // sessionStorage niet beschikbaar — naam blijft anoniem ('Reisgenoot')
  }
}

// Toon altijd een vast datum/tijd formaat in plaats van relatieve tijd,
/// anders zien verschillende gebruikers verschillende waarden (zie Issue #2).
// Gebruikt de ISO-string van de server direct voor consistente weergave.
function relatieveTijd(iso?: string | null | undefined): string {
  if (!iso) return '';
  // Toon het tijdstip (geen datum) — voor de starttijd in de lobby.
  return new Date(iso).toLocaleTimeString('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Eerste onvolledige wizardstap o.b.v. een (gedeeld) profiel.
function eersteOnvolledigeStap(p: any): Stap {
  // Bestaande (gegenereerde) planning → altijd direct het dashboard, ook voor
  // oudere opgeslagen reizen zonder nieuwere velden zoals campingOvernachtingen.
  if (
    (Array.isArray(p?.dagPlanningsLijst) && p.dagPlanningsLijst.length > 0) ||
    p?._generation?.status === 'done'
  ) return 'overzicht_afronding';
  if (!p?.gezelschap) return 'gezelschap';
  if (!p.datumsFlexibel && !(p.startDatum && p.eindDatum) && !(p.totaalNachten > 0)) return 'datums';
  if (!(typeof p.bestemming === 'string' && p.bestemming.trim()) && !(Array.isArray(p.multiCountryLijst) && p.multiCountryLijst.length > 0)) return 'reisstijl';
  const geldigeReistempos = ['snel_op_bestemming', 'leuke_tussenstops', 'reis_is_de_vakantie'];
  if (p.reisStijl !== 'fly_drive' && !(Number(p.maxRijUrenHeenreis) > 0)) return 'reistempo';
  if (p.reisStijl !== 'fly_drive' && !p.tolwegenVoorkeur) return 'reistempo';
  if (!(Number(p.maxRijUrenOpBestemming) > 0)) return 'reistempo';
  if (!geldigeReistempos.includes(String(p.reistempo || ''))) return 'reistempo';
  if (p.reistempo === 'reis_is_de_vakantie' && !['beide', 'heen', 'terug'].includes(String(p.reistempoToepassing || ''))) return 'reistempo';
  const strategie = p.campingStrategie;
  if (strategie !== 'alles' && strategie !== 'mix' && strategie !== 'afwisselend' && strategie !== 'geen') return 'tempo_budget';
  if (strategie !== 'geen' && !['Budget', 'Comfort'].includes(String(p.budgetNiveau || ''))) return 'tempo_budget';
  const andere = Array.isArray(p.andereAccommodaties) ? p.andereAccommodaties.filter((t: any) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis') : [];
  if (strategie === 'mix' || strategie === 'afwisselend') {
    if (andere.length === 0) return 'tempo_budget';
    if (!p.hotelComfortNiveau) return 'tempo_budget';
  }
  if (strategie === 'geen' && andere.length > 0 && !p.hotelComfortNiveau) return 'tempo_budget';
  if (strategie === 'afwisselend') {
    const maxDagen = Math.max(1, (Number(p.totaalNachten) || 7) - 1);
    const dagen = Array.isArray(p.campingSpecifiekeDagen)
      ? Array.from(new Set(p.campingSpecifiekeDagen.map((d: any) => Number(d)).filter((d: number) => Number.isInteger(d) && d >= 1 && d <= maxDagen)))
      : [];
    if (dagen.length === 0 || dagen.length >= maxDagen) return 'tempo_budget';
  }
  if (!p.voertuigType) return 'voertuig_keuze';
  return 'gezelschap';
}

export default function ReisplannerPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [privacyPopupShown, setPrivacyPopupShown] = useState(false);
  const [stap, setStap] = useState<Stap>('intro');
  const [returnToStap, setReturnToStap] = useState<Stap | ''>('');
  const [berichten, setBerichten] = useState<ChatBericht[]>([]);
  const [rexTypt, setRexTypt] = useState(false);

  const [actieveDagDetail, setActieveDagDetail] = useState<any | null>(null);

  // Gedeelde reis (zonder account, gratis). De URL-token wordt pas na hydratie
  // in een effect ingelezen, zodat server- en client-render identiek zijn en er
  // geen hydratie-mismatch (#418) ontstaat.
  const [sharedTokenFromUrl, setSharedTokenFromUrl] = useState('');
  const [sharedToken, setSharedToken] = useState<string | null>(null);
  const [isSharedMode, setIsSharedMode] = useState(false);
  const sharedTokenFromUrlRef = useRef('');
  const nieuwShareRef = useRef(false);
  // Eigen reiscode (persoonlijke opgeslagen reis) — openen via ?c= of genereren na AI-run
  const [eigenReiscode, setEigenReiscode] = useState<string | null>(null);
  const [isReiscodeGeopend, setIsReiscodeGeopend] = useState(false);
  const [isReiscodeLaden, setIsReiscodeLaden] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const reiscodeUitUrlRef = useRef('');
  const prefillUitUrlRef = useRef(false);
  const forceerIntroRef = useRef(false);
  const [reiscodeFout, setReiscodeFout] = useState<string | null>(null);
  const [isVoorbeeldLaden, setIsVoorbeeldLaden] = useState(false);
  const [voorbeeldFout, setVoorbeeldFout] = useState<string | null>(null);
  const [isVoorbeeldReis, setIsVoorbeeldReis] = useState(false);
  const [isOpgeslagenReis, setIsOpgeslagenReis] = useState(false);
  const [showHerstel, setShowHerstel] = useState(false);
  const [herstelEmail, setHerstelEmail] = useState('');
  const [herstelBezig, setHerstelBezig] = useState(false);
  const [herstelMelding, setHerstelMelding] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Expliciete verse start (bv. via header "Reisplanner" of homepage CTA):
    // wist een eventueel eerder geopend dashboard/gedeelde reis en start de wizard.
    if (params.get('start') === '1') {
      prefillUitUrlRef.current = true;
      forceerIntroRef.current = true;
      setIsVoorbeeldReis(false);
      setIsOpgeslagenReis(false);
      setIsReiscodeGeopend(false);
      sharedTokenFromUrlRef.current = '';
      reiscodeUitUrlRef.current = '';
      setAlleenPlannen(true);
      setProfiel({ ...DEFAULT_PROFIEL, reisId: generateReisId() });
      setEigenReiscode(null);
      setIsReiscodeLaden(false);
      setSharedToken(null);
      setSharedTokenFromUrl('');
      setIsSharedMode(false);
      setAlleenPlannen(false);
      setStap('intro');
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }
    const tokenFromUrl = params.get('t') || params.get('token') || '';
    const codeUitUrl = params.get('c') || params.get('code') || '';
    const voorbeeldParam = params.get('voorbeeld') || params.get('demo') || '';
    sharedTokenFromUrlRef.current = tokenFromUrl;
    if (!tokenFromUrl && !codeUitUrl && voorbeeldParam) {
      prefillUitUrlRef.current = true;
      setAlleenPlannen(true);
      setReiscodeFout(null);
      setVoorbeeldFout(null);
      setIsVoorbeeldLaden(true);
      void (async () => {
        try {
          const res = await fetch(`/api/populaire-reizen/voorbeeld?land=${encodeURIComponent(voorbeeldParam)}`);
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data.plan_data) {
            const pd = data.plan_data;
            setProfiel((prev: any) => ({ ...prev, ...pd, username: pd.username || 'Reiziger' }));
            setStap('overzicht_afronding');
            setIsVoorbeeldReis(true);
            setIsOpgeslagenReis(true);
            setIsReiscodeGeopend(false);
            setEigenReiscode(null);
            reiscodeUitUrlRef.current = '';
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            setVoorbeeldFout(data?.fout || 'Geen voorbeeldreis gevonden voor deze bestemming.');
          }
        } catch {
          setVoorbeeldFout('Kon de voorbeeldreis niet laden. Probeer het opnieuw.');
        } finally {
          setIsVoorbeeldLaden(false);
        }
      })();
    }
    if (codeUitUrl && /^\d{8}$/.test(codeUitUrl)) {
      reiscodeUitUrlRef.current = codeUitUrl;
      setEigenReiscode(codeUitUrl);
      setAlleenPlannen(true);
      setReiscodeFout(null);
      setIsReiscodeLaden(true);
      void (async () => {
        try {
          const res = await fetch(`/api/reisplannen/reiscode/${codeUitUrl}`);
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.success) {
            setReiscodeFout(data?.fout || 'Reis niet gevonden met deze reiscode.');
            return;
          }
          const pd = data.plan_data || {};
          setProfiel((prev: any) => ({ ...prev, ...pd, username: pd.username || prev.username || 'Reiziger' }));
          setIsOpgeslagenReis(true);
          setIsReiscodeGeopend(data.mode !== 'shared');
          setStap('overzicht_afronding');
        } catch {
          setReiscodeFout('Kon de reis niet laden. Probeer het opnieuw.');
        } finally {
          setIsReiscodeLaden(false);
        }
      })();
    }
    // Prefill vanuit de homepage-zoekbalk (Plan met ReX)
    const vehicleParam = params.get('vehicle');
    const destParam = params.get('destination');
    const daysParam = Number(params.get('days'));
    const travelersParam = Number(params.get('travelers'));
    const startDateParam = params.get('startDate') || '';
    const endDateParam = params.get('endDate') || '';
    if (!tokenFromUrl && !codeUitUrl && (vehicleParam || destParam || daysParam || travelersParam || startDateParam || endDateParam)) {
      prefillUitUrlRef.current = true;
      setAlleenPlannen(true);
      const vehicleMap: Record<string, string> = { camper: 'eigen_camper', caravan: 'eigen_caravan', auto: 'eigen_auto' };
      const gekozenVoertuig = vehicleParam ? vehicleMap[String(vehicleParam).toLowerCase()] : undefined;
      const landMatch = destParam
        ? WORLD_DESTINATIONS.find((l) => l.naam.toLowerCase() === String(destParam).trim().toLowerCase())
        : undefined;
      const geldigeStart = /^\d{4}-\d{2}-\d{2}$/.test(startDateParam) ? startDateParam : null;
      const geldigeEind = /^\d{4}-\d{2}-\d{2}$/.test(endDateParam) ? endDateParam : null;
      let aantalDagen = Number.isFinite(daysParam) && daysParam > 1 ? Math.round(daysParam) : null;
      if (geldigeStart && geldigeEind) {
        const s = new Date(`${geldigeStart}T00:00:00`);
        const e = new Date(`${geldigeEind}T00:00:00`);
        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e >= s) {
          aantalDagen = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
        }
      }
      let datumVelden: Record<string, any> = {};
      if (geldigeStart && geldigeEind) {
        datumVelden = {
          startDatum: geldigeStart,
          eindDatum: geldigeEind,
          datumsFlexibel: false,
          totaalNachten: Math.max(1, (aantalDagen || 2) - 1),
        };
      } else if (geldigeStart) {
        const start = new Date(`${geldigeStart}T00:00:00`);
        let eindDatum: string | undefined;
        if (!Number.isNaN(start.getTime()) && aantalDagen) {
          const eind = new Date(start);
          eind.setDate(eind.getDate() + Math.max(0, aantalDagen - 1));
          eindDatum = eind.toISOString().slice(0, 10);
        }
        datumVelden = {
          startDatum: geldigeStart,
          ...(eindDatum ? { eindDatum } : {}),
          datumsFlexibel: false,
          ...(aantalDagen ? { totaalNachten: Math.max(1, aantalDagen - 1) } : {}),
        };
      } else if (aantalDagen) {
        datumVelden = { datumsFlexibel: true, totaalNachten: Math.max(1, aantalDagen - 1) };
      }
      setProfiel((prev: any) => ({
        ...prev,
        ...(destParam ? { bestemming: landMatch ? landMatch.naam : String(destParam).trim(), ...(landMatch ? { multiCountryLijst: [landMatch.naam] } : {}) } : {}),
        ...datumVelden,
        ...(Number.isFinite(travelersParam) && travelersParam >= 1 ? { aantalPersonen: Math.max(1, Math.round(travelersParam)) } : {}),
        ...(gekozenVoertuig ? { reisStijl: 'rijvakantie', voertuigType: gekozenVoertuig } : {}),
      }));
      setStap('gezelschap');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    let nieuwGemaakt = params.get('nieuw') === '1';
    if (!nieuwGemaakt && tokenFromUrl) {
      try {
        nieuwGemaakt = window.sessionStorage.getItem('roadxplorer_share_nieuw') === tokenFromUrl;
      } catch {}
    }
    nieuwShareRef.current = nieuwGemaakt;
    if (tokenFromUrl) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSharedTokenFromUrl(tokenFromUrl);
      setSharedToken(tokenFromUrl);
      setIsSharedMode(true);
      // Naamvraag direct tonen (niet pas na het laden van de gedeelde reis),
      // zodat de popup niet vertraagd verschijnt. Bij een zojuist aangemaakte
      // reis staat eerst de deelcode-popup voorop; de naamvraag volgt daarna.
      if (/^\d{8}$/.test(tokenFromUrl) && !nieuwGemaakt) {
        setNaamInput('');
        setShowNaamModal(true);
      }
    }
  }, []);

  // Token-formaat validatie (berekend tijdens render, geen setState in effect).
  const tokenFormatError = sharedTokenFromUrl && (sharedTokenFromUrl.length !== 8 || !/^\d+$/.test(sharedTokenFromUrl))
    ? 'Ongeldige token (moet 8 cijfers zijn).'
    : null;
  const [sharedPlanData, setSharedPlanData] = useState<any>(null);
  const [isLoadingShared, setIsLoadingShared] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharePayError, setSharePayError] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSharedActivity, setShowSharedActivity] = useState(false);
  // True wanneer de deelcode-modal direct na aanmaken van een gedeelde reis
  // verschijnt: 'Sluiten' brengt je dan terug naar de oorspronkelijke pagina.
  const [shareModalVanAanmaak, setShareModalVanAanmaak] = useState(false);
  // Solo gepland via "Plan voor jezelf" / directe wizard-start: dan blijft
  // de deelcode-banner in de ChatWizard weg (geen samen-plannen gekozen).
  const [alleenPlannen, setAlleenPlannen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const openDeelcode = async () => {
    if (tokenInput.length !== 8 || typeof window === 'undefined') return;
    setReiscodeFout(null);
    try {
      const res = await fetch(`/api/reisplannen/reiscode/${tokenInput}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const pad = data.mode === 'shared' ? 't' : 'c';
        window.location.href = `/reisplanner?${pad}=${tokenInput}`;
        return;
      }
      if (res.status === 404 || res.status === 410) {
        setReiscodeFout(data?.fout || 'Reiscode niet gevonden.');
        return;
      }
    } catch {}
    // Fallback: bestaande gedeelde link-flow
    window.location.href = `/reisplanner?t=${tokenInput}`;
  };

  const stuurHerstelEmail = async () => {
    const mail = herstelEmail.trim().toLowerCase();
    if (!mail || !mail.includes('@')) {
      setHerstelMelding('Vul een geldig e-mailadres in.');
      return;
    }
    setHerstelBezig(true);
    setHerstelMelding(null);
    try {
      const res = await fetch('/api/reisplannen/reiscode/herstel/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: mail }),
      });
      const data = await res.json().catch(() => null);
      setHerstelMelding(data?.melding || data?.fout || 'Als dit e-mailadres aan een reis gekoppeld en bevestigd is, ontvang je een herstelbericht.');
    } catch {
      setHerstelMelding('Versturen mislukt. Probeer het later opnieuw.');
    } finally {
      setHerstelBezig(false);
    }
  };
  const [gekopieerd, setGekopieerd] = useState<'code' | 'link' | null>(null);
  const deelLink = sharedToken && typeof window !== 'undefined' ? `${window.location.origin}/reisplanner?t=${sharedToken}` : '';
  const deelcodeWeergave = sharedToken ? `${sharedToken.slice(0, 4)} ${sharedToken.slice(4)}` : '';
  const deelTekst = sharedToken
    ? `Samen je reis plannen\nPlan live samen verder aan deze reis via RoadXplorer.\nDeelcode: ${deelcodeWeergave}\nOpen de link hieronder of vul de code in op de website.`
    : '';
  const kopieerDeel = async (soort: 'code' | 'link') => {
    const waarde = soort === 'code' ? sharedToken : deelLink;
    if (!waarde) return;
    try {
      await navigator.clipboard.writeText(waarde).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = waarde;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('copy_failed');
      });
      setSharePayError(null);
      setGekopieerd(soort);
      window.setTimeout(() => setGekopieerd(null), 2000);
    } catch {}
  };
  const handleNativeDelen = async () => {
    if (!sharedToken || typeof window === 'undefined') return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'RoadXplorer · Samen je reis plannen', text: deelTekst, url: deelLink });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    void kopieerDeel('link');
  };
  const [toonMailPaneel, setToonMailPaneel] = useState(false);
  const [mailInvoer, setMailInvoer] = useState<string[]>(Array(5).fill(''));
  const [mailBezig, setMailBezig] = useState(false);
  const [mailMelding, setMailMelding] = useState<{ type: 'ok' | 'fout'; tekst: string } | null>(null);
  const verstuurUitnodigingen = async () => {
    if (!sharedToken || mailBezig) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const adressen = [...new Set(mailInvoer.map((e) => e.trim().toLowerCase()).filter(Boolean))];
    if (adressen.length === 0) {
      setMailMelding({ type: 'fout', tekst: 'Vul minimaal één e-mailadres in.' });
      return;
    }
    if (adressen.length > 5) {
      setMailMelding({ type: 'fout', tekst: 'Maximaal 5 adressen per uitnodiging.' });
      return;
    }
    if (!adressen.every((e) => emailRegex.test(e))) {
      setMailMelding({ type: 'fout', tekst: 'Vul geldige e-mailadressen in.' });
      return;
    }
    setMailBezig(true);
    setMailMelding(null);
    try {
      const res = await fetch('/api/reisplannen/share-uitnodigen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: sharedToken, emails: adressen }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.fout || 'Versturen is mislukt. Probeer het later opnieuw of deel de code handmatig.');
      }
      setMailMelding({
        type: 'ok',
        tekst: data.mislukt > 0
          ? `Uitnodiging verstuurd naar ${data.verzonden} adres(sen); ${data.mislukt} mislukt.`
          : `Uitnodiging verstuurd naar ${data.verzonden} adres(sen).`,
      });
      setMailInvoer(Array(5).fill(''));
      setTimeout(() => setToonMailPaneel(false), 3000);
    } catch (e) {
      setMailMelding({
        type: 'fout',
        tekst: e instanceof Error ? e.message : 'Versturen is mislukt. Probeer het later opnieuw of deel de code handmatig.',
      });
    } finally {
      setMailBezig(false);
    }
  };
  // Samengeplande reis: naamvraag, activiteitenweergave en sync-tracking
  const [showNaamModal, setShowNaamModal] = useState(false);
  const [naamInput, setNaamInput] = useState('');
  const lastSyncedRef = useRef<string>('');
  // Klik-logboek: laatste lokale wijziging per keuzeveld (ser + tijdstip),
  // gebruikt voor de verse-klikbescherming in mergeRemotePlan.
  const klikLogRef = useRef<Record<string, { ser: string; at: number }>>({});
  const seededVoorTokenRef = useRef<string>('');
  const gateOpenTokenRef = useRef<string>('');
  const sharedLoadTokenRef = useRef<string>('');
  // Lobby/startscherm state (§ lobby): wizard gaat pas open zodra de
  // server-side gate (_session.startedAt) geopend is (≥2 gestart of beginNu).
  const [sharedGestart, setSharedGestart] = useState(false);
  const [sharedParticipants, setSharedParticipants] = useState<any[]>([]);
  const [mijnGestart, setMijnGestart] = useState(false);
  const [startBezig, setStartBezig] = useState(false);
  const startBezigRef = useRef(false);
  const [startFout, setStartFout] = useState('');
  // Live-status van de gedeelde reis (realtime via Cloudflare Durable Objects)
  const [shareRole, setShareRole] = useState<'edit' | 'view'>('edit');
  // Laatste stap in een ref voor de realtime-callback (die anders een
  // verouderde stap uit zijn closure zou gebruiken en daardoor naar een
  // eerdere stap kan terugspringen).
  const stapRef = useRef<Stap>(stap);
  useEffect(() => { stapRef.current = stap; }, [stap]);
  const [liveVerbonden, setLiveVerbonden] = useState(false);
  const [sharedOpslagStatus, setSharedOpslagStatus] = useState<'idle' | 'bezig' | 'opgeslagen'>('idle');
  const [chatBerichten, setChatBerichten] = useState<DeelChatBericht[]>([]);
  // Bel-indicatie: wie er belt in deze gedeelde reis (met vervaltijd; een
  // afgesloten tab zonder stop-signaal dooft zo vanzelf uit).
  const [belActief, setBelActief] = useState<{ naam: string; tot: number } | null>(null);
  // Belknop-zichtbaarheid server-gestuurd (share-API `bellenAan` ← BELLEN_UIT);
  // fallback naar true in shared-mode zodat de knop ook op localhost zichtbaar is.
  const [bellenAan, setBellenAan] = useState<boolean | null>(null);
  const [externeMelding, setExterneMelding] = useState<DeelWaarschuwing | null>(null);
  const meldingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Zichtbare kalendermaand, gesynchroniseerd met reisgenoten via realtime.
  const [visibleMonth, setVisibleMonth] = useState<Date | null>(null);
  // Live typindicator: ReX typt bij de penhouder, ontvangen via typt_wijziging broadcast.
  // Timer vangt het geval op dat de afsluitende typt=false-broadcast wegvalt
  // (broadcasts zijn ephemeral), zodat de viewer-typbubbel nooit blijft hangen.
  const [rexTyptRemote, setRexTyptRemote] = useState(false);
  const remoteTyptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Incrementele typ-tekst die de penhouder (of typer) live uitzendt, zodat
  // medereizigers dezelfde typ-animatie zien in plaats van pas de finale tekst.
  const [remoteTyptTekst, setRemoteTyptTekst] = useState('');
  // Remote scroll-top ontvangen van de penhouder (alleen penhouder stuurt).
  const [remoteScrollTop, setRemoteScrollTop] = useState<number | null>(null);
  // Hoofd-pagina container ref voor scroll-sync.
  const pageScrollContainerRef = useRef<HTMLDivElement>(null);
  const pageProgrammaticScrollRef = useRef(false);
  // Throttle-refs voor scroll-broadcasts (max ~100 ms).
  const pageScrollThrottleRef = useRef<{ t: number; timer: ReturnType<typeof setTimeout> | null }>({ t: 0, timer: null });
  // Laatst naar de server gestuurde aanwezigheidsstap (token:stap), zodat
  // stapwissel-presence niet dubbel wordt verstuurd.
  const stapPresenceRef = useRef<string>('');
  // Laatste self-healing presence-poging (timestamp): throttle zodat een
  // aanhoudende afwijking tussen eigen stap en serverstand geen POST-storm
  // geeft bij elke poll/broadcast.
  const stapSelfHealRef = useRef<number>(0);
  // Laatst naar de server gestuurde wizard-berichten (canonieke serialisatie):
  // voorkomt POST-loops wanneer de eigen broadcast terugkomt als merge.
  const wizardChatVerstuurdRef = useRef<string>('');
  // Laatst toegepaste serverversie van de wizard-chat (monotone teller).
  // Een hogere versie betekent dat de serverstand leidend is (incl. terugspoelen).
  const wizardChatVersieRef = useRef<number>(0);
  // Seriële schrijfacties voor wizard-chat (replace/append nooit tegelijk).
  const wizardChatWriteRef = useRef<Promise<void>>(Promise.resolve());
  const wizardChatPendingAantalRef = useRef<number>(0);
  // Pen-model (steal-on-click): penPendingRef = ik heb zojuist geklikt om
  // over te nemen; de volgende inhouds-POST stuurt penTakeover mee tot de
  // server bevestigt. isPenHolderRef spiegelt de afgeleide penhouder-status
  // voor effects (autosave, kliklogboek) zonder extra re-renders.
  const penPendingRef = useRef(false);
  // startPendingRef = gebruiker heeft op start geklikt, maar moet eerst een
  // naam invullen. Wordt na naam-bevestiging gebruikt om de start af te maken.
  const startPendingRef = useRef<{ requested: boolean; beginNu: boolean } | null>(null);
  // Openstaande debounced autosave-timer in gedeelde modus. Bij een expliciete
  // stapbevestiging wordt deze geannuleerd: de bevestiging stuurt de volledige
  // payload al, en zo lopen twee eigen POSTs elkaar niet meer voor de voeten.
  const sharedAutosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Houdt bij of een viewer op 'genereren_klaar' stond toen een (nieuwe)
  // generatie afrondde, zodat die automatisch doorschuift naar het dashboard.
  const sharedGenerationWatchRef = useRef<{ actief: boolean; hadDagen: boolean; genId: string | null }>({
    actief: false, hadDagen: false, genId: null,
  });
  const vorigeGenStatusRef = useRef<string | null>(null);
  // Laatst toegepaste penhouder-stap (met server-tijdstempel) voor de viewer,
  // zodat een trage poll geen oudere stap terugzet.
  const lastFollowedStepRef = useRef<{ token: string | null; houder: string | null; stapAt: string }>({
    token: null, houder: null, stapAt: '',
  });
  // Zojuist via broadcast ontvangen penhouder-stap. De server-presence loopt
  // daar soms enkele tientallen ms op achter; zolang die nog niet gelijk is,
  // mag een oude poll de viewer niet terugzetten.
  const pendingBroadcastStapRef = useRef<{ token: string | null; stap: string | null; at: number }>({
    token: null, stap: null, at: 0,
  });
  const isPenHolderRef = useRef(true);
  // Pen-afleiding (al hier, vóór de sync-effects die isPenHolder in hun deps
  // gebruiken): de server-penhouder (_session.penHolder) stuurt; alle anderen
  // zijn viewer tot ze klikken/typen in de wizard. Zonder penhouder (nog
  // niemand actief geweest) mag iedereen schrijven — de eerste schrijver
  // claimt de pen server-side. De view-rol stuurt nooit.
  const eigenNaam = getShareNaam(sharedToken) || '';
  const penHolderNaamServer: string | null = typeof (sharedPlanData as any)?._session?.penHolder === 'string' && (sharedPlanData as any)._session.penHolder
    ? (sharedPlanData as any)._session.penHolder
    : null;
  const penHolderNaamRef = useRef<string | null>(null);
  useEffect(() => { penHolderNaamRef.current = penHolderNaamServer; }, [penHolderNaamServer]);
  const isSharedModeRef = useRef(false);
  useEffect(() => { isSharedModeRef.current = isSharedMode; }, [isSharedMode]);
  const isPenHolder = shareRole === 'view'
    ? false
    : (!isSharedMode || !penHolderNaamServer || penHolderNaamServer === eigenNaam);
  useEffect(() => { isPenHolderRef.current = isPenHolder; }, [isPenHolder]);
  // Typindicator van de penhouder wordt nu via de typt_wijziging broadcast
  // binnengekomen (rexTyptRemote state), niet via de zware plan_gewijzigd
  // presence-flag die afhankelijk is van plan_data in de broadcast.
  // Ref: plan_data uit claim-response (als de claim slaagde, voor AI-input).
  const claimPlanRef = useRef<any>(null);

  const DEFAULT_PROFIEL: ReisProfiel = {
    username: 'Reiziger',
    reisId: '',
    gezelschap: '',
    aantalPersonen: 2,
    aantalKinderen: 0,
    huisdierenMee: false,
    aantalHuisdieren: 0,
    startDatum: '',
    eindDatum: '',
    datumsFlexibel: false,
    totaalNachten: 0,
    bestemming: '',
    vertrekLocatie: '',
    vertrekLat: undefined,
    vertrekLng: undefined,
    aankomstLocatie: '',
    locatiesZelfde: false,
    specifiekeWensen: '',
    sfeer: [],
    reistempo: '',
    reistempoToepassing: 'beide',
    maxRijUrenHeenreis: 0,
    maxRijUrenOpBestemming: 0,
    budgetNiveau: '',
    campingOvernachtingen: undefined,
    campingStrategie: undefined,
    campingSpecifiekeDagen: [],
    andereAccommodaties: [],
    hotelOvernachtingen: undefined,
    hotelComfortNiveau: '',
    voertuigType: '',
    verwachtLuxeNiveau: '',
    voertuigEigenVoorkeuren: '',
    autoMerkModel: '',
    maxTrekgewichtKg: 1500,
    lengteMeter: 6.0,
    hoogteMeter: 2.8,
    breedteMeter: 2.3,
    gewichtKg: 3100,
    milieuklasse: 'Euro 6',
    dagPlanningsLijst: [],
    interessanteBezienswaardighedenKaart: [],
    reisvoorzieningen: [],
    rexAdvies: '',
    routeVerhaal: '',
    routeKernzin: '',
    routeRedenen: [],
    notities: '',
    multiCountryLijst: [],
    gekozenRouteOptie: undefined,
    camperErvaring: undefined,
    reisritme: '',
    campingVoorkeur: undefined,
    tolwegenVoorkeur: undefined,
    specifiekeInteresses: undefined,
    maxAfstandVerhuurder: 0,
  };

  const [profiel, setProfiel] = useState<ReisProfiel>(DEFAULT_PROFIEL);

  useEffect(() => {
    setAuthLoading(false);
    if (!sharedTokenFromUrlRef.current && !reiscodeUitUrlRef.current && !prefillUitUrlRef.current) {
      setStap('intro');
    }
  }, []);

  // Laad een gedeelde reis via ?t=<token> (geen login vereist).
  // LET OP: isLoadingShared/isSharedMode horen NIET in de deps/guard — de
  // loader zet die states zelf tijdens het laden; dan draait de cleanup
  // (active=false) de async loader om zeep (eeuwige laadspinner op traag netwerk).
  useEffect(() => {
    if (!sharedTokenFromUrl || tokenFormatError) return;
    if (sharedLoadTokenRef.current === sharedTokenFromUrl) return;
    sharedLoadTokenRef.current = sharedTokenFromUrl;

    let active = true;
    let finished = false;
    const laadGedeeldeReis = async () => {
      setIsLoadingShared(true);
      setShareError(null);
      try {
        const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedTokenFromUrl)}`);
        if (!res.ok) {
          if (res.status === 404) {
            setShareError('Reis met deze token niet gevonden.');
          } else if (res.status === 403) {
            setShareError('Deze reis kan niet worden bewerkt of bekeken.');
          } else {
            setShareError('Kon gedeelde reis niet laden.');
          }
          setShowNaamModal(false);
          setIsLoadingShared(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (!data.success) {
          setShareError(data.fout || 'Kon gedeelde reis niet laden.');
          setShowNaamModal(false);
          setIsLoadingShared(false);
          return;
        }
        setSharedPlanData(data.plan_data || {});
        setSharedToken(sharedTokenFromUrl);
        setIsSharedMode(true);
        setIsOpgeslagenReis(true);
        setShareRole(data.share_role === 'view' ? 'view' : 'edit');
        setBellenAan(data.bellenAan ?? true);
        // Bestaande gedeelde reis met een dagplanning of afgeronde generatie
        // openen direct in het reisdashboard (niet opnieuw in de
        // chatwizard/lobby belanden).
        if (
          (Array.isArray(data.plan_data?.dagPlanningsLijst) &&
            data.plan_data.dagPlanningsLijst.length > 0) ||
          data.plan_data?._generation?.status === 'done'
        ) {
          setStap('overzicht_afronding');
        }
        // Oude gedeelde plannen kunnen de placeholder 'Gedeelde reis' als
        // bestemming bevatten; normaliseer naar leeg zodat het veld echt
        // leeg is en de wizard naar een bestemming vraagt.
        const planDataGenorm = { ...(data.plan_data || {}) };
        if ((planDataGenorm as any).bestemming === 'Gedeelde reis') (planDataGenorm as any).bestemming = '';
        const doelProfiel: any = { ...DEFAULT_PROFIEL, ...planDataGenorm, reisId: sharedTokenFromUrl };
        // Sync-baseline vastleggen vóór de profiel-update, zodat de autosave
        // de ongewijzigde initiële snapshot niet direct terugschrijft. Seeden
        // uit het mergede profiel (incl. DEFAULT_PROFIEL), niet uit het kale
        // serverplan: anders tellen default-waarden als "door mij gewijzigd"
        // en verschijnt er valse verse-klikbescherming voor onaangeraakte velden.
        lastSyncedRef.current = canoniekStringify(gedeeldePayload(doelProfiel));
        if (data.plan_data) {
          setProfiel((prev) => ({ ...prev, ...planDataGenorm, reisId: sharedTokenFromUrl }));
        }
        // Lobby-state initialiseren uit het gedeelde plan. De wizard-stap
        // wordt pas gezet zodra de gate open is (zie gate-effect hieronder).
        setSharedGestart(Boolean(data.plan_data?._session?.startedAt));
        setSharedParticipants(smeltDeelnemersSamen([], Array.isArray(data.plan_data?._participants) ? data.plan_data._participants : []));
        const eigenNaamInit = getShareNaam(sharedTokenFromUrl);
        if (eigenNaamInit) {
          const mij = (Array.isArray(data.plan_data?._participants) ? data.plan_data._participants : []).find((p: any) => p.name === eigenNaamInit);
          setMijnGestart(Boolean(mij?.startedAt));
        }
        // Chatgeschiedenis van DEZE gedeelde reis laden (niet oud lokaal bericht
        // van een vorige reis/token laten staan). Zo zie je op elk apparaat
        // dezelfde actuele ReX-berichten van deze token.
        if (seededVoorTokenRef.current !== sharedTokenFromUrl) {
          seededVoorTokenRef.current = sharedTokenFromUrl;
          setBerichten([]);
          wizardChatVerstuurdRef.current = '';
          wizardChatVersieRef.current = wizardChatVersieUitPlan(data.plan_data);
          const bestaandeChat = Array.isArray(data.plan_data?._wizardChat) ? data.plan_data._wizardChat : [];
          if (bestaandeChat.length > 0) {
            syncWizardBerichten(bestaandeChat, true, true);
          }
          const heeftInhoud = (typeof doelProfiel.bestemming === 'string' && doelProfiel.bestemming.trim())
            || (Array.isArray(doelProfiel.dagPlanningsLijst) && doelProfiel.dagPlanningsLijst.length > 0);
          // Direct contextbericht alleen als de wizard verderop in het proces
          // opent; bij 'gezelschap' speelt de samengevoegde ReX-intro in de
          // ChatWizard (incl. bestemming/dagen/laatste wijziging).
          if (bestaandeChat.length === 0 && heeftInhoud && eersteOnvolledigeStap(doelProfiel) !== 'gezelschap') {
            const bestemmingTekst = Array.isArray(doelProfiel.multiCountryLijst) && doelProfiel.multiCountryLijst.length > 0
              ? doelProfiel.multiCountryLijst.join(', ')
              : doelProfiel.bestemming;
            const dagenTekst = Array.isArray(doelProfiel.dagPlanningsLijst) && doelProfiel.dagPlanningsLijst.length > 0
              ? ` Er staan al ${doelProfiel.dagPlanningsLijst.length} dagen in de planning.`
              : '';
            const wijzigingTekst = data.plan_data?._lastChange
              ? ` Laatste wijziging door ${data.plan_data._lastChange.by}: ${data.plan_data._lastChange.changes.join(', ')}.`
              : '';
            setBerichten([{
              id: `gedeeld-${sharedTokenFromUrl}`,
              afzender: 'rex',
              tekst: `Je plant samen aan deze reis naar ${bestemmingTekst}.${dagenTekst}${wijzigingTekst} Wijzigingen worden automatisch gedeeld met je reisgenoten.`,
              tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
            }]);
          }
        }
        // Naamvraag voor een join-link is al direct in het URL-effect getoond.
        // Zojuist aangemaakt via "samen plannen": toon de deelcode-modal direct
        // op de voorgrond, zodat de 8-cijferige token en de deel/e-mail-knoppen
        // meteen zichtbaar zijn.
        if (nieuwShareRef.current) {
          nieuwShareRef.current = false;
          try { window.sessionStorage.removeItem('roadxplorer_share_nieuw'); } catch {}
          setShowShareModal(true);
          setShareModalVanAanmaak(true);
        }
      } catch (e: any) {
        if (!active) return;
        setShowNaamModal(false);
        setShareError(e.message || 'Fout bij laden gedeelde reis.');
      } finally {
        finished = true;
        if (active) setIsLoadingShared(false);
      }
    };

    laadGedeeldeReis();
    return () => {
      active = false;
      // Afgebroken lading (bijv. StrictMode-remount) mag een nieuwe poging niet blokkeren
      if (!finished && sharedLoadTokenRef.current === sharedTokenFromUrl) {
        sharedLoadTokenRef.current = '';
      }
    };
  }, [sharedTokenFromUrl, tokenFormatError]);

  // Chatgeschiedenis uit een planstand samenvoegen met de lokale berichten
  // (uniek op bericht-id, chronologisch, laatste 50). Zo blijft de chat
  // compleet, ook als een plan-merge een (tijdelijk) oudere stand bevat.
  const syncChatBerichten = useCallback((nieuw: any[]) => {
    if (!Array.isArray(nieuw) || nieuw.length === 0) return;
    setChatBerichten((prev) => {
      const opId: Record<string, DeelChatBericht> = {};
      for (const m of prev) {
        if (m?.id) opId[m.id] = m as DeelChatBericht;
      }
      // Bail-out: geen nieuwe/gewijzigde berichten → oude referentie houden
      // (voorkomt een volledige her-render bij elke poll in lobby/wizard).
      const heeftNieuw = nieuw.some((m: any) => {
        if (!m?.id || typeof m.tekst !== 'string') return false;
        const bestaand = opId[m.id];
        return !bestaand || bestaand.tekst !== m.tekst;
      });
      if (!heeftNieuw) return prev;
      for (const m of nieuw) {
        if (m?.id && typeof m.tekst === 'string') {
          opId[m.id] = {
            id: m.id,
            by: typeof m.by === 'string' ? m.by : 'Reisgenoot',
            tekst: m.tekst,
            at: typeof m.at === 'string' ? m.at : new Date().toISOString(),
          };
        }
      }
      return Object.values(opId)
        .sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)))
        .slice(-50);
    });
  }, []);

  // Wizard-chat (ReX ↔ gebruiker) uit een serverstand samenvoegen met de
  // lokale berichten: uniek op id én op afzender+tekst (de intro speelt bij
  // elke gebruiker lokaal met een eigen id — zonder tekst-dedupe zou hij
  // dubbel verschijnen zodra de penhouder-versie binnenkomt). Servervolgorde
  // wint; alleen-lokale (nog niet-gesyncede) berichten blijven achteraan.
  const syncWizardBerichten = useCallback((nieuw: any[], filterIntro = false, vervangen = false) => {
    if (!Array.isArray(nieuw)) return;
    // In gedeelde modus nooit de intro van een ander doorgeven: elke browser
    // speelt en toont zijn eigen "Hoi, <eigen naam>!"-intro.
    const bron = filterIntro ? nieuw.filter((m: any) => !isRexIntroBericht(m)) : nieuw;
    if (bron.length === 0 && !vervangen) return;
    setBerichten((prev) => {
      const gezienId = new Set<string>();
      const gezienTekst = new Set<string>();
      const uit: ChatBericht[] = [];
      const voegToe = (m: any) => {
        if (!m?.id) return;
        const isGrens = isStapGrensBericht(m);
        if (!isGrens && typeof m.tekst !== 'string') return;
        const tekst = isGrens ? '' : m.tekst;
        // Canonieke dedupe-sleutel: ReX-berichten bevatten soms de lokale naam
        // ("Hoi, Roel!", "Uitstekende keuze, Stan!") — bij pen-overname maakt
        // de andere client hetzelfde bericht met z'n eigen naam erin. Naam
        // normaliseren zodat zulke dubbels op één sleutel vallen.
        let tekstVoorSleutel = tekst;
        tekstVoorSleutel = tekstVoorSleutel.replace(/,\s*[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!');
        tekstVoorSleutel = tekstVoorSleutel.replace(/\s[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!');
        tekstVoorSleutel = tekstVoorSleutel.replace(/\s+/g, ' ').trim().toLowerCase();
        const tekstSleutel = isGrens
          ? `grens|${m.id}`
          : m.afzender === 'gebruiker'
            ? `${m.afzender}|${tekst}`
            : (tekst.startsWith('Hoi') && tekst.includes('Ik ben ReX'))
              ? 'rex|__intro__'
              : `rex|${tekstVoorSleutel}`;
        if (gezienId.has(m.id) || (!isGrens && gezienTekst.has(tekstSleutel))) return;
        gezienId.add(m.id);
        if (!isGrens) gezienTekst.add(tekstSleutel);
        uit.push({
          id: m.id,
          afzender: m.afzender === 'gebruiker' ? 'gebruiker' : 'rex',
          tekst,
          tijdstip: typeof m.tijdstip === 'string' ? m.tijdstip : '',
          ...(isGrens ? { soort: 'stap_grens' as const, stap: typeof m.stap === 'string' ? m.stap : undefined } : {}),
        });
      };
      // 1) Eigen intro altijd bovenaan (nooit door servervolgorde laten
      //    verschuiven naar onderen, wat als "opnieuw verschijnen" oogt).
      for (const m of prev) {
        if (isRexIntroBericht(m)) voegToe(m);
      }
      // 2) Serverberichten in servervolgorde.
      for (const m of bron as any[]) voegToe(m);
      // 3) Alleen-lokale, nog niet gesynchroniseerde berichten achteraan.
      //    Bij een expliciete vervanging (terugspoelen) is de serverstand
      //    leidend en mogen oude lokale berichten niet terugkomen.
      if (!vervangen) {
        for (const m of prev) {
          if (!isRexIntroBericht(m)) voegToe(m);
        }
      }
      const beperkt = beperkWizardChatBerichten(uit, 50);
      return canoniekStringify(beperkt) === canoniekStringify(prev) ? prev : beperkt;
    });
  }, []);

  // Merge een nieuwe serverstand in het lokale profiel: server-side
  // gewijzigde velden worden overgenomen, behalve vrije-tekstvelden die
  // lokaal vuil zijn (eigen bewerking die nog niet is opgeslagen). Zo
  // verschijnen selecties van reisgenoten direct, zonder dat eigen typen
  // wordt overschreven.
  const mergeRemotePlan = useCallback((nieuwPlan: any) => {
    if (!nieuwPlan || typeof nieuwPlan !== 'object') return;
    const nieuwPayload = gedeeldePayload(nieuwPlan);
    if (nieuwPayload.bestemming === 'Gedeelde reis') nieuwPayload.bestemming = '';
    const nieuwSerialized = canoniekStringify(nieuwPayload);

    // Alleen sharedPlanData bijwerken als _participants of _session echt veranderd zijn
    // (voorkomt knipperen door onnodige re-renders bij polling zonder wijziging).
    setSharedPlanData((prev: any) => {
      if (!prev) return nieuwPlan;
      // Deelnemers samenvoegen (unie per naam): een trage/oudere poll zonder
      // een zojuist binnengekomen deelnemer mag die niet uit de lobby laten
      // verdwijnen.
      const metDeelnemers = {
        ...nieuwPlan,
        _participants: smeltDeelnemersSamen(prev._participants, nieuwPlan._participants),
      };
      const prevParticipants = canoniekStringify(prev._participants);
      const newParticipants = canoniekStringify(metDeelnemers._participants);
      const prevSession = canoniekStringify(prev._session);
      const newSession = canoniekStringify(metDeelnemers._session);
      const prevGeneration = canoniekStringify(prev._generation);
      const newGeneration = canoniekStringify(metDeelnemers._generation);
      const prevConfirmations = canoniekStringify(prev._stepConfirmations);
      const newConfirmations = canoniekStringify(metDeelnemers._stepConfirmations);
      if (
        prevParticipants === newParticipants
        && prevSession === newSession
        && prevGeneration === newGeneration
        && prevConfirmations === newConfirmations
      ) {
        // Geen presence/generatie/bevestiging-wijziging: behoud oude referentie
        // om onnodige re-renders te voorkomen.
        return prev;
      }
      // Pen-hardening: een vertraagde poll/broadcast kan een oudere
      // _session.penHolder meebrengen dan de huidige. Nooit de penhouder
      // "terugdraaien" op basis van een oudere penAt (ISO-tijd → stringcmp).
      const prevPenAt = typeof prev._session?.penAt === 'string' ? prev._session.penAt : null;
      const nieuwPenAt = typeof metDeelnemers._session?.penAt === 'string' ? metDeelnemers._session.penAt : null;
      if (prevPenAt && nieuwPenAt && nieuwPenAt < prevPenAt) {
        return { ...metDeelnemers, _session: prev._session };
      }
      return metDeelnemers;
    });
    if (Array.isArray(nieuwPlan._chat)) syncChatBerichten(nieuwPlan._chat);
    if (wizardChatPendingAantalRef.current === 0) {
      const heeftRemoteVersie = typeof nieuwPlan._wizardChatVersie === 'number' && Number.isFinite(nieuwPlan._wizardChatVersie);
      const inkomendeWizardVersie = wizardChatVersieUitPlan(nieuwPlan);
      const isVerouderdeWizardStand = heeftRemoteVersie && inkomendeWizardVersie < wizardChatVersieRef.current;
      if (!isVerouderdeWizardStand) {
        const wizardMoetVervangen = heeftRemoteVersie && inkomendeWizardVersie > wizardChatVersieRef.current;
        if (heeftRemoteVersie && inkomendeWizardVersie > wizardChatVersieRef.current) {
          wizardChatVersieRef.current = inkomendeWizardVersie;
        }
        if (Array.isArray(nieuwPlan._wizardChat)) {
          syncWizardBerichten(nieuwPlan._wizardChat, isSharedModeRef.current, wizardMoetVervangen);
        }
      }
    }

    if (nieuwSerialized === lastSyncedRef.current) {
      // Geen inhoudelijke wijziging — alleen activiteitsinfo bijwerken als die echt veranderd is
      setProfiel((prev) => {
        const lastChangeJson = canoniekStringify((prev as any)._lastChange);
        const newLastChangeJson = canoniekStringify(nieuwPlan._lastChange);
        const activityJson = canoniekStringify((prev as any)._activity);
        const newActivityJson = canoniekStringify(nieuwPlan._activity);
        if (lastChangeJson === newLastChangeJson && activityJson === newActivityJson) {
          return prev; // Geen verandering: voorkom re-render
        }
        return { ...prev, _lastChange: nieuwPlan._lastChange, _activity: nieuwPlan._activity } as any;
      });
      return;
    }

    let oudObj: Record<string, any> = {};
    try {
      oudObj = JSON.parse(lastSyncedRef.current || '{}');
    } catch {
      oudObj = {};
    }
    // Vrije-tekstvelden: alleen déze velden beschermen tegen overschrijven
    // als ze lokaal al zijn aangepast maar nog niet opgeslagen, zodat typen
    // niet wordt verstoord door een binnenkomende wijziging. Alle selecties
    // (landen, datums, voertuig, tempo, ...) worden juist wél direct
    // overgenomen — dat is de kern van samen plannen.
    const TEKST_VELDEN = new Set([
      'vertrekLocatie', 'aankomstLocatie', 'voorWie', 'specifiekeWensen',
      'voertuigEigenVoorkeuren', 'autoMerkModel', 'notities',
    ]);
    lastSyncedRef.current = nieuwSerialized;
    // Pen-model: geen conflictmelding meer. Alleen velden die ikzelf <15s
    // geleden heb aangeklikt (verse klik, bijv. net na een pen-overname)
    // worden niet overschreven door een binnenkomende serverwaarde; de
    // penhouder-autosave duwt die keuze daarna alsnog door. Alle overige
    // serverwijzigingen neem ik direct over (wie de pen heeft, beslist).
    const klikLog = klikLogRef.current;
    const nuMs = Date.now();
    const versGeklikteVelden: Set<string> = new Set(
      KEUZE_VELDEN.filter((k) => {
        if (!(k in nieuwPayload)) return false;
        const klik = klikLog[k];
        return !!klik && nuMs - klik.at < 15000 && klik.ser !== canoniekStringify(nieuwPayload[k]);
      }),
    );
    setProfiel((prev) => {
      const merged: any = { ...prev };
      for (const k of Object.keys(nieuwPayload)) {
        // Alleen server-side gewijzigde velden overnemen...
        if (canoniekStringify(nieuwPayload[k]) === canoniekStringify(oudObj[k])) continue;
        // ...behalve vrije-tekstvelden die lokaal vuil zijn (eigen invoer
        // die nog niet is opgeslagen): die behouden tot de autosave ze
        // alsnog meestuurt.
        if (TEKST_VELDEN.has(k) && canoniekStringify((prev as any)[k]) !== canoniekStringify(oudObj[k])) continue;
        // Verse eigen klik (<15s geleden): niet overschrijven met de inkomende waarde.
        if (versGeklikteVelden.has(k)) continue;
        merged[k] = nieuwPayload[k];
      }
      merged._lastChange = nieuwPlan._lastChange;
      merged._activity = nieuwPlan._activity;
      return merged;
    });
  }, []);

  // Seriële wizard-chat-schrijver voor gedeelde reizen. De basisversie wordt
  // pas bij uitvoering van de taak gelezen, zodat een replace en de direct
  // volgende append nooit met dezelfde oude versie kunnen racen.
  const verstuurWizardChat = useCallback((lijst: any[], modus: 'vervang' | 'aanvullen', force = false) => {
    if (!isSharedMode || !sharedToken || shareRole === 'view') return;
    if (!isPenHolderRef.current && !penPendingRef.current) return;
    const teSyncen = beperkWizardChatBerichten(
      (Array.isArray(lijst) ? lijst : []).filter((m: any) => !isRexIntroBericht(m)),
      50,
    );
    if (teSyncen.length === 0 && modus !== 'vervang') {
      wizardChatVerstuurdRef.current = '';
      return;
    }
    const ser = canoniekStringify(teSyncen);
    if (!force && ser === wizardChatVerstuurdRef.current) return;
    wizardChatVerstuurdRef.current = ser;
    wizardChatPendingAantalRef.current += 1;
    const taak = async () => {
      let verlaagd = false;
      const verlaagPending = () => {
        if (verlaagd) return;
        verlaagd = true;
        wizardChatPendingAantalRef.current = Math.max(0, wizardChatPendingAantalRef.current - 1);
      };
      try {
        const basisVersie = wizardChatVersieRef.current;
        const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            wizardBerichten: teSyncen,
            wizardChatModus: modus,
            wizardChatVersie: basisVersie,
            participant: getShareNaam(sharedToken) || undefined,
            editedBy: getShareNaam(sharedToken) || undefined,
            clientId: getClientId(),
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          const plan = data.plan_data;
          if (plan) {
            const nieuweVersie = wizardChatVersieUitPlan(plan);
            if (nieuweVersie > wizardChatVersieRef.current) {
              wizardChatVersieRef.current = nieuweVersie;
            }
          }
          verlaagPending();
          if (wizardChatPendingAantalRef.current === 0 && Array.isArray(plan?._wizardChat)) {
            syncWizardBerichten(plan._wizardChat, true, false);
          }
          return;
        }
        const conflictPlan = res.status === 409 ? data?.plan_data : null;
        wizardChatVerstuurdRef.current = '';
        verlaagPending();
        if (conflictPlan && wizardChatPendingAantalRef.current === 0) {
          mergeRemotePlan(conflictPlan);
        }
      } catch {
        wizardChatVerstuurdRef.current = '';
        verlaagPending();
      }
    };
    wizardChatWriteRef.current = wizardChatWriteRef.current.then(taak);
  }, [isSharedMode, sharedToken, shareRole, syncWizardBerichten, mergeRemotePlan]);

  const vervangWizardBerichten = useCallback((nieuw: any[]) => {
    setBerichten(nieuw);
    if (!isSharedMode || !sharedToken || shareRole === 'view') return;
    verstuurWizardChat(nieuw, 'vervang', true);
  }, [isSharedMode, sharedToken, shareRole, verstuurWizardChat]);

  // Haal de laatste stand van de gedeelde reis op (focus, realtime-vangnet
  // en langzame fallback-polling). Dedupliceer gelijktijdige aanvragen en
  // respecteer Retry-After bij een 429, zodat één tab de rate limits nooit
  // zelf kan overschrijden.
  const sharedRefreshInFlightRef = useRef(false);
  const sharedRefreshBackoffUntilRef = useRef(0);
  const verversGedeeldeReis = useCallback(async (): Promise<any | null> => {
    if (!sharedToken || !isSharedMode) return null;
    if (sharedRefreshInFlightRef.current) return null;
    if (Date.now() < sharedRefreshBackoffUntilRef.current) return null;
    sharedRefreshInFlightRef.current = true;
    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, { cache: 'no-store' });
      if (res.status === 429) {
        const ruw = Number(res.headers.get('Retry-After'));
        const wachtMs = Number.isFinite(ruw) && ruw > 0
          ? Math.min(120_000, Math.max(5_000, ruw * 1000))
          : 60_000;
        sharedRefreshBackoffUntilRef.current = Date.now() + wachtMs;
        return null;
      }
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.success || !data.plan_data) return null;
      sharedRefreshBackoffUntilRef.current = 0;
      if (typeof data.bellenAan === 'boolean') setBellenAan(data.bellenAan); else if (data.bellenAan === undefined) setBellenAan(true);
      mergeRemotePlan(data.plan_data);
      return data.plan_data;
    } catch (e) {
      console.warn('Ververs gedeelde reis mislukt:', e);
      return null;
    } finally {
      sharedRefreshInFlightRef.current = false;
    }
  }, [sharedToken, isSharedMode, mergeRemotePlan]);

  // Zorg dat de huidige penhouder-stap zichtbaar blijft in de lobby zonder
  // spelers te verliezen bij een trage poll. Wordt gebruikt in mergeRemotePlan
  // en in de start-/penresponses.
  const voegDeelnemersSamenToeAanPlan = useCallback((vorige: any, nieuwPlan: any) => {
    if (!nieuwPlan || typeof nieuwPlan !== 'object') return nieuwPlan;
    const samengevoegd = smeltDeelnemersSamen(vorige?._participants, nieuwPlan._participants);
    return { ...nieuwPlan, _participants: samengevoegd };
  }, []);

  // Start de gedeelde reis met een gegeven naam. Wordt aangeroepen vanuit
  // registreerAanwezigheid (via startPendingRef) en vanuit bevestigDeelNaam
  // nadat de gebruiker een naam heeft ingevuld.
  const startGedeeldeReis = useCallback(async (naam: string, startRequested: boolean, beginNu: boolean) => {
    if (!sharedToken || !isSharedMode) return;


    if (startRequested) {
      setStartBezig(true);
      startBezigRef.current = true;
      setStartFout('');
      setMijnGestart(true);
    }


    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presenceOnly: true,
          participant: naam,
          startRequested,
          beginNu,
          editedBy: naam || undefined,
          clientId: getClientId(),
        }),
      });
      if (!res.ok) {
        console.warn('Registreer aanwezigheid mislukt:', res.status);
        if (startRequested) {
          setStartBezig(false);
          startBezigRef.current = false;
          setMijnGestart(false);
          setStartFout('Starten lukte niet. Probeer het opnieuw.');
        }
        return;
      }
      const data = await res.json();
      if (data.success && data.plan_data) {
        setSharedPlanData((prev: any) => {
          const metDeelnemers = prev
            ? voegDeelnemersSamenToeAanPlan(prev, data.plan_data)
            : data.plan_data;
          if (!prev) return metDeelnemers;
          const zelfdeDeelnemers = canoniekStringify(prev._participants) === canoniekStringify(metDeelnemers._participants);
          const zelfdeSessie = canoniekStringify(prev._session) === canoniekStringify(metDeelnemers._session);
          return zelfdeDeelnemers && zelfdeSessie ? prev : metDeelnemers;
        });
        setSharedParticipants((prev) => {
          const volgende = smeltDeelnemersSamen(prev, data.plan_data._participants || []);
          return canoniekStringify(prev) === canoniekStringify(volgende) ? prev : volgende;
        });
        const sessionStarted = Boolean(data.plan_data._session?.startedAt);
        setSharedGestart(sessionStarted);
        if (sessionStarted && gateOpenTokenRef.current !== sharedToken) {
          gateOpenTokenRef.current = sharedToken;
          const heeftBestaandePlanning =
            (Array.isArray(data.plan_data?.dagPlanningsLijst) &&
              data.plan_data.dagPlanningsLijst.length > 0) ||
            data.plan_data?._generation?.status === 'done';
          // Bestaande reis met dagplanning of afgeronde generatie: na het
          // invullen van de naam direct in het dashboard blijven, niet
          // terugvallen naar de eerste onvolledige wizardstap.
          setStap(heeftBestaandePlanning ? 'overzicht_afronding' : eersteOnvolledigeStap(profiel));
        }
        if (naam) {
          const mij = (data.plan_data._participants || []).find((p: any) => p.name === naam);
          setMijnGestart(Boolean(mij?.startedAt));
        }
      }
    } catch (e) {
      console.warn('Registreer aanwezigheid mislukt:', e);
      if (startRequested) {
        setMijnGestart(false);
        setStartFout('Starten lukte niet. Probeer het opnieuw.');
      }
    }
    if (startRequested) {
      setStartBezig(false);
      startBezigRef.current = false;
    }
  }, [sharedToken, isSharedMode, profiel]);

  // Schrijft aanwezigheid/startvoorkeur van de huidige gebruiker naar de
  // gedeelde reis (server-side mergePresence). Geregistreerd via de
  // lobby-knoppen; er wordt niets aan de planinhoud gewijzigd.
  const registreerAanwezigheid = useCallback(async (startRequested: boolean, beginNu: boolean) => {
    if (!sharedToken || !isSharedMode) return;
    // Naam is in deze browser al bekend (naam-modal bij laden/aanmaken):
    // dan direct aanmelden/starten zonder de naam opnieuw te vragen.
    const bestaandeNaam = getShareNaam(sharedToken).trim();
    if (bestaandeNaam) {
      startPendingRef.current = null;
      await startGedeeldeReis(bestaandeNaam, startRequested, beginNu);
      return;
    }
    setNaamInput('');
    setShowNaamModal(true);
    if (startRequested) {
      startPendingRef.current = { requested: true, beginNu };
    }
  }, [sharedToken, isSharedMode, startGedeeldeReis]);

  // Pen overnemen (steal-on-click): claimt de pen direct via een
  // presence-POST met penTakeover, nog vóórdat er inhoud volgt. Tot de
  // server bevestigt blijft penPendingRef aan, zodat een gelijktijdige
  // autosave/stapbevestiging penTakeover meestuurt. Geeft terug of de pen
  // (waarschijnlijk) bij mij is.
  const neemPen = useCallback(async (): Promise<boolean> => {
    if (!sharedToken || !isSharedMode || shareRole === 'view') return false;
    if (isPenHolderRef.current) return true;
    const naam = getShareNaam(sharedToken);
    if (!naam) return false;
    if (penPendingRef.current) return true;
    penPendingRef.current = true;
    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presenceOnly: true,
          participant: naam,
          editedBy: naam,
          // Geef direct de stap mee waarop de pen wordt overgenomen, zodat de
          // antwoord-stand niet met een oude stap van mij terugkomt.
          stap: stapRef.current !== 'intro' ? stapRef.current : undefined,
          stapClientAt: Date.now(),
          penTakeover: true,
          clientId: getClientId(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.plan_data) {
        setSharedPlanData((prev: any) => {
          if (!prev) return data.plan_data;
          const metDeelnemers = voegDeelnemersSamenToeAanPlan(prev, data.plan_data);
          return canoniekStringify(prev._session) === canoniekStringify(metDeelnemers._session)
            && canoniekStringify(prev._participants) === canoniekStringify(metDeelnemers._participants)
            ? prev
            : metDeelnemers;
        });
      }
      return res.ok;
    } catch (e) {
      console.warn('Pen overnemen mislukt:', e);
      return false;
    } finally {
      penPendingRef.current = false;
    }
  }, [sharedToken, isSharedMode, shareRole]);

  // Helper om gedeelde inhoud naar de server te schrijven (autosave, pen-overname, etc.).
  // De pen wisselt nooit als bijwerking van een achtergrondsave: penTakeover gaat
  // alleen mee zolang een expliciete overname via neemPen loopt (penPendingRef).
  const postSharedContent = useCallback(async (maakBody: (penTakeover: boolean) => Record<string, any>): Promise<{ res: Response; data: any }> => {
    const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken!)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(maakBody(penPendingRef.current)),
    });
    const data = await res.json().catch(() => null);
    return { res, data };
  }, [sharedToken]);

  // Naam opslaan én direct als deelnemer registreren, zodat je meteen in de
  // lobby zichtbaar bent voor je reisgenoten (apart starten blijft nodig
  // om de gezamenlijke gate te openen).
  const bevestigDeelNaam = useCallback(() => {
    setShareNaam(sharedToken, naamInput);
    setShowNaamModal(false);
    const pending = startPendingRef.current;
    startPendingRef.current = null;
    if (pending) {
      void startGedeeldeReis(naamInput, pending.requested, pending.beginNu);
    } else {
      void startGedeeldeReis(naamInput, false, false);
    }
  }, [sharedToken, naamInput, startGedeeldeReis]);

  // Deelcode-popup sluiten. Bij een zojuist aangemaakte gedeelde reis brengt
  // 'Sluiten' de gebruiker terug naar de pagina waar hij/zij vandaan kwam
  // (zonder eerst een naam te hoeven invullen).
  const sluitShareModal = useCallback(() => {
    if (!shareModalVanAanmaak) {
      setShowShareModal(false);
      return;
    }
    setShowShareModal(false);
    setShareModalVanAanmaak(false);
    setShowNaamModal(false);
    if (typeof window === 'undefined') return;
    let origin: string | null = null;
    try {
      origin = window.sessionStorage.getItem('roadxplorer_share_origin');
      window.sessionStorage.removeItem('roadxplorer_share_origin');
      window.sessionStorage.removeItem('roadxplorer_share_nieuw');
    } catch {}
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = origin || '/reisplanner';
    }
  }, [shareModalVanAanmaak]);

  // Naar de lobby vanuit de deelcode-popup (blijft in de gedeelde reis).
  const gaNaarLobbyVanuitShareModal = useCallback(() => {
    setShowShareModal(false);
    setShareModalVanAanmaak(false);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem('roadxplorer_share_origin');
        window.sessionStorage.removeItem('roadxplorer_share_nieuw');
      } catch {}
    }
    if (!isSharedMode && sharedToken) {
      window.location.href = `/reisplanner?t=${sharedToken}`;
      return;
    }
    // De gedeelde reis is al geladen: als er nog geen naam is, vraag die nu.
    if (sharedToken && !getShareNaam(sharedToken).trim()) {
      setNaamInput('');
      setShowNaamModal(true);
    }
  }, [isSharedMode, sharedToken]);

  // Gate-open effect: zodra de server-side gate (_session.startedAt) geopend
  // is (≥2 deelnemers gestart of iemand drukte op Toch beginnen), opent de
  // wizard en wordt de lobby weggeschreven.
  useEffect(() => {
    if (!isSharedMode || !sharedPlanData || !sharedToken) return;
    // Lobby-state spiegelt de serverstand, zodat de deelnemerslijst ook
    // bijwerkt als een reisgenoot start (via verversGedeeldeReis/polling).
    const deelnemers = Array.isArray(sharedPlanData._participants) ? sharedPlanData._participants : [];
    setSharedParticipants((prev) => (canoniekStringify(prev) === canoniekStringify(deelnemers) ? prev : deelnemers));
    const naam = getShareNaam(sharedToken);
    const mij = Array.isArray(sharedPlanData._participants)
      ? sharedPlanData._participants.find((p: any) => p.name === naam)
      : undefined;
    // Startstatus is eenrichtingsverkeer: wie gestart is, blijft gestart.
    // Nooit terugdraaien op een vertraagde/verouderde planstand — dat liet
    // de lobby knipperen en gooide gebruikers terug uit de wizard.
    setMijnGestart((prev) => prev || Boolean(mij?.startedAt));
    // Gate vergrendelen: zodra geopend voor deze token, blijft de gedeelde
    // sessie gestart, welke planstand er later ook binnenkomt.
    if (gateOpenTokenRef.current === sharedToken) {
      setSharedGestart(true);
      return;
    }
    const started = Boolean(sharedPlanData._session?.startedAt);
    setSharedGestart(started);
    if (!started) return;
    gateOpenTokenRef.current = sharedToken;
    if (stap === 'intro') {
      setStap(eersteOnvolledigeStap(profiel));
    }
  }, [sharedToken, sharedPlanData, isSharedMode, profiel]);

  // Stap volgen (pen-model): de penhouder is de bestuurder — bevestigt die
  // een stap met de gele knop en gaat door naar de volgende, dan springt de
  // wizard bij alle viewers mee naar dezelfde stap. De stap van de
  // penhouder volgt uit diens presence-stap in _participants (het
  // stap-presence-effect post hem bij elke stapwissel van de bestuurder).
  useEffect(() => {
    // Volgen zodra de wizard voor mij open is: eigen start (mijnGestart) óf
    // gedeelde server-gate (sharedGestart). Alleen sharedGestart eisen was
    // kwetsbaar: de server-gate opent pas als álle deelnemers gestart zijn
    // en genoemde niet-starters nooit vervallen — één achtergebleven naam
    // blokkeerde het volgen voor altijd, terwijl de wizard via mijnGestart
    // al open stond.
    if (!isSharedMode || (!sharedGestart && !mijnGestart) || isPenHolder || !penHolderNaamServer) return;
    const deelnemers = Array.isArray((sharedPlanData as any)?._participants) ? (sharedPlanData as any)._participants : [];
    const houder = deelnemers.find((p: any) => p?.name === penHolderNaamServer);
    const houderStap = typeof houder?.stap === 'string' ? houder.stap : null;
    // 'intro' is de lobby: nooit volgen (het gate-effect opent de wizard).
    if (!houderStap || houderStap === 'intro') return;
    const pendingBroadcast = pendingBroadcastStapRef.current;
    if (pendingBroadcast.token === sharedToken && pendingBroadcast.stap) {
      if (houderStap === pendingBroadcast.stap) {
        pendingBroadcastStapRef.current = { token: sharedToken, stap: null, at: 0 };
      } else if (Date.now() - pendingBroadcast.at < 6000) {
        // Presence van de penhouder is nog niet bijgewerkt: niet terugspringen.
        return;
      } else {
        pendingBroadcastStapRef.current = { token: sharedToken, stap: null, at: 0 };
      }
    }
    const houderStapAt = typeof houder?.stapAt === 'string' ? houder.stapAt : '';
    const vorigeFollow = lastFollowedStepRef.current;
    if (
      houderStapAt
      && vorigeFollow.token === sharedToken
      && vorigeFollow.houder === penHolderNaamServer
      && vorigeFollow.stapAt
      && houderStapAt < vorigeFollow.stapAt
    ) {
      return;
    }
    if (houderStapAt) {
      lastFollowedStepRef.current = { token: sharedToken, houder: penHolderNaamServer || '', stapAt: houderStapAt };
    }
    // De reiziger bevindt zich al in het reisdashboard van een bestaande reis;
    // een verouderde penhouder-presence (bijv. 'genereren_klaar') mag hem daar
    // niet meer uit trekken.
    if (stapRef.current === 'overzicht_afronding' && houderStap !== 'overzicht_afronding') {
      return;
    }
    setStap((prev) => (prev === houderStap ? prev : (houderStap as Stap)));
  }, [isSharedMode, sharedGestart, mijnGestart, isPenHolder, penHolderNaamServer, sharedPlanData, sharedToken]);

  // Viewer op de generatiestap: zodra de penhouder de generatie afrondt
  // (nieuw generationId met status 'done' en dagen in het plan), schuift de
  // viewer automatisch door naar het reisdashboard.
  useEffect(() => {
    if (!isSharedMode || !sharedGestart) {
      sharedGenerationWatchRef.current.actief = false;
      return;
    }
    if (stap !== 'genereren_klaar') {
      sharedGenerationWatchRef.current.actief = false;
      return;
    }
    const g = (sharedPlanData as any)?._generation;
    const genId = typeof g?.generationId === 'string' ? g.generationId : null;
    const dagen = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst.length : 0;
    if (!sharedGenerationWatchRef.current.actief) {
      sharedGenerationWatchRef.current = { actief: true, hadDagen: dagen > 0, genId };
    }
    // Tijdens het bewust wijzigen vanuit review/dashboard niet automatisch
    // wegsturen; anders zou de gebruiker de wizard niet meer in kunnen.
    const inBewerking = returnToStap === 'genereren_klaar' || returnToStap === 'overzicht_afronding';
    // Zodra de generatie klaar is (status done + dagplanning aanwezig) gaan we
    // altijd naar het dashboard. Ook als een oude presence-snapshot de viewer
    // terugduwt naar 'genereren_klaar', voorkomt dit dat hij daar vastzit.
    const klaar = Boolean(!inBewerking && g?.status === 'done' && dagen > 0);
    if (klaar) {
      sharedGenerationWatchRef.current.actief = false;
      // Voorkom dat een trage poll/follow de stap direct weer terugzet.
      pendingBroadcastStapRef.current = { token: sharedToken, stap: 'overzicht_afronding', at: Date.now() };
      setStap('overzicht_afronding');
    }
  }, [isSharedMode, sharedGestart, stap, profiel.dagPlanningsLijst, sharedPlanData, returnToStap, sharedToken]);

  // Als de generatie voor een viewer van 'generating' naar 'idle' springt
  // zonder dagplanning (bijv. AI-crash of weggevallen claimer), blijft hij op
  // het generatiescherm met een duidelijke fout/opnieuw-proberen-melding in
  // plaats van terug te vallen in de chatwizard.
  useEffect(() => {
    if (!isSharedMode || !sharedGestart) {
      vorigeGenStatusRef.current = null;
      return;
    }
    const g = (sharedPlanData as any)?._generation;
    const status = typeof g?.status === 'string' ? g.status : null;
    const dagen = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst.length : 0;
    if (vorigeGenStatusRef.current === 'generating' && status === 'idle' && dagen === 0 && g?.quorumComplete) {
      setGenerationError('De generatie is onverwacht gestopt of overgenomen. Probeer het opnieuw.');
    }
    vorigeGenStatusRef.current = status;
  }, [isSharedMode, sharedGestart, sharedPlanData, profiel.dagPlanningsLijst]);

  // Klik-logboek bijhouden: zodra een keuzeveld lokaal afwijkt van de laatst
  // gesynchroniseerde baseline, onthouden we de ser + het tijdstip. Zo kan
  // mergeRemotePlan een recent eigen klikje kan beschermen tegen overschrijven.
  useEffect(() => {
    if (!isSharedMode || !sharedToken || !sharedGestart || shareRole === 'view') return;
    // Pen-model: alleen de actieve stuurder kan lokale klikwijzigingen
    // hebben; als viewer wordt het logboek niet bijgewerkt.
    if (!isPenHolderRef.current) return;
    let baseline: Record<string, any> = {};
    try { baseline = JSON.parse(lastSyncedRef.current || '{}'); } catch { baseline = {}; }
    for (const k of KEUZE_VELDEN) {
      const ser = canoniekStringify((profiel as any)[k]);
      if (ser === canoniekStringify(baseline[k])) {
        // Gelijk aan de baseline: geen lokale afwijking meer.
        delete klikLogRef.current[k];
        continue;
      }
      const bestaande = klikLogRef.current[k];
      if (!bestaande || bestaande.ser !== ser) {
        klikLogRef.current[k] = { ser, at: Date.now() };
      }
    }
  }, [profiel, sharedToken, isSharedMode, sharedGestart, shareRole]);

  // Wijzigingen van reisgenoten ophalen zodra dit tabblad weer actief wordt
  useEffect(() => {
    if (!isSharedMode || !sharedToken) return;
    const handleFocus = () => { void verversGedeeldeReis(); };
    const handleVisibility = () => { if (document.visibilityState === 'visible') void verversGedeeldeReis(); };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isSharedMode, sharedToken, verversGedeeldeReis]);

  // Langzame fallback-polling. Realtime is leidend; deze controle vangt alleen
  // verloren events op. Nooit pollen op een verborgen tabblad en ruim onder de
  // serverlimieten (max. 12/min i.p.v. de oude 75/min).
  useEffect(() => {
    if (!isSharedMode || !sharedToken) return;
    const intervalMs = liveVerbonden
      ? (sharedGestart ? 45_000 : 15_000)
      : (sharedGestart ? 15_000 : 5_000);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void verversGedeeldeReis();
    }, intervalMs);
    return () => clearInterval(interval);
  }, [isSharedMode, sharedToken, sharedGestart, liveVerbonden, verversGedeeldeReis]);

  // Live-updates via realtime: zodra een reisgenoot iets opslaat,
  // broadcast de API dit naar alle tabs — hier direct vernieuwen + waarschuwen.
  useEffect(() => {
    if (!isSharedMode || !sharedToken) return;
    const unsubscribe = abonneerOpDeelUpdates(
      sharedToken,
      (waarschuwing) => {
        // Plan direct meesturen → lokaal mergen (geen extra GET nodig).
        // Zonder payload (te groot plan): zelf ophalen als vangnet.
        if (waarschuwing.plan_data) {
          mergeRemotePlan(waarschuwing.plan_data);
        } else {
          void verversGedeeldeReis();
        }
        if (waarschuwing.presenceOnly) return;
        const eigenNaamLive = getShareNaam(sharedToken);
        if (eigenNaamLive && waarschuwing.by === eigenNaamLive) return;
        setExterneMelding(waarschuwing);
        if (meldingTimerRef.current) clearTimeout(meldingTimerRef.current);
        meldingTimerRef.current = setTimeout(() => setExterneMelding(null), 5000);
      },
      (status) => {
        setLiveVerbonden(status === 'SUBSCRIBED');
        // Catch-up: events die vóór de verbinding vielen alsnog ophalen.
        if (status === 'SUBSCRIBED') void verversGedeeldeReis();
      },
      (waarschuwing: DeelChatWaarschuwing) => {
        syncChatBerichten([waarschuwing]);
      },
      (signalering: DeelBelSignalering) => {
        if (signalering.aan) {
          setBelActief({ naam: signalering.naam, tot: Date.now() + 180_000 });
        } else {
          setBelActief((prev) => (prev && prev.naam === signalering.naam ? null : prev));
        }
      },
      (signalering: DeelKalenderMaand) => {
        setVisibleMonth(new Date(signalering.maand));
      },
      (signalering: DeelTyptSignalering) => {
        if (remoteTyptTimerRef.current) clearTimeout(remoteTyptTimerRef.current);
        if (signalering.typt) {
          setRexTyptRemote(true);
          // Alleen een generieke 'ReX typt…-indicator tonen; de volledige
          // tekst komt als definitief bericht binnen. Zo ontstaan geen
          // dubbele of kortstondig verdwijnende ReX-bubbels.
          setRemoteTyptTekst('');
          remoteTyptTimerRef.current = setTimeout(() => {
            remoteTyptTimerRef.current = null;
            setRexTyptRemote(false);
            setRemoteTyptTekst('');
          }, 7000);
        } else {
          setRexTyptRemote(false);
          setRemoteTyptTekst('');
        }
      },
      (signalering: DeelScrollSignalering) => {
        // Programmatische scroll (geen broadcast doorzetten).
        setRemoteScrollTop(signalering.scrollTop);
      },
      (signalering: DeelInteractieWaarde) => {
        // Interactie van de penhouder (klik, stap-wijziging, panel openen).
        // Spiegel de UI-state lokaal zodat alle gebruikers hetzelfde zien.
        const { interactieNaam, waarde } = signalering;
        if (interactieNaam === 'stap_wijziging' && waarde?.stap) {
          // Alleen de penhouder stuurt stapwijzigingen door; negeer een
          // eventuele oude tab die (als viewer) een andere stap meldt.
          if (waarde.by && penHolderNaamRef.current && waarde.by !== penHolderNaamRef.current) return;
          // Een reiziger die al in het dashboard van een bestaande reis staat,
          // mag door een verlate/oude stap-broadcast niet terug naar de wizard.
          if (stapRef.current === 'overzicht_afronding' && waarde.stap !== 'overzicht_afronding') return;
          const geldigeStappen = ['gezelschap', 'reisstijl', 'datums', 'voertuig_keuze', 'voertuig_details', 'reistempo', 'tempo_budget', 'genereren_klaar', 'overzicht_afronding'];
          if (geldigeStappen.includes(waarde.stap) && waarde.stap !== stapRef.current) {
            pendingBroadcastStapRef.current = { token: sharedToken, stap: waarde.stap, at: Date.now() };
            setStap(waarde.stap);
          }
        } else if (interactieNaam === 'panelde_openen' && waarde?.geopend !== undefined) {
          setActieveDagDetail(waarde.geopend ? (waarde.dag ?? null) : null);
        }
      }
    );
    return () => {
      unsubscribe();
      setLiveVerbonden(false);
    };
  }, [isSharedMode, sharedToken, verversGedeeldeReis, mergeRemotePlan, syncChatBerichten]);

  // Bel-indicatie laten uitdoven als het laatste heartbeat-signaal te lang
  // geleden is (bellende tab gesloten zonder ophang-signaal).
  useEffect(() => {
    if (!belActief) return;
    const timer = setTimeout(() => setBelActief(null), Math.max(0, belActief.tot - Date.now()));
    return () => clearTimeout(timer);
  }, [belActief]);

  // Huidige wizardstap als aanwezigheid naar de server sturen, zodat
  // reisgenoten live zien waar je bent ("Piet is bij Datums"). Alleen bij
  // een daadwerkelijke stapwissel; de server stuurt dit als presenceOnly
  // broadcast door naar alle andere tabs.
  useEffect(() => {
    if (!isSharedMode || !sharedToken) return;
    const naam = getShareNaam(sharedToken);
    if (!naam) return;
    // In de lobby geen stap-presence sturen (intro): aanwezigheid loopt daar
    // via de lobbyknoppen, en elke extra POST is een kans op schrijfconflicten.
    if (stap === 'intro') return;
    const sleutel = `${sharedToken}:${stap}`;
    if (stapPresenceRef.current === sleutel) return;
    stapPresenceRef.current = sleutel;
    // Bewust met res.ok-check + retries: een HTTP-fout (bijv. 409 na een
    // versieconflict onder gelijktijdige autosaves) mag niet stil verloren
    // gaan — anders volgt de viewer de penhouder nooit naar deze stap.
    void (async () => {
      const body = JSON.stringify({
        presenceOnly: true,
        participant: naam,
        startRequested: false,
        beginNu: false,
        stap,
        stapClientAt: Date.now(),
        editedBy: naam,
        clientId: getClientId(),
      });
      for (let poging = 0; poging < 3; poging++) {
        // Inmiddels naar een andere stap gegaan: deze poging is achterhaald.
        if (stapPresenceRef.current !== sleutel) return;
        try {
          const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
          });
          if (res.ok) return;
        } catch {
          // Netwerkfout: val door naar de volgende poging.
        }
        if (poging < 2) await new Promise((r) => setTimeout(r, 800));
      }
      // Alle pogingen mislukt: dedupe wissen zodat een volgende render/
      // stapwissel het opnieuw post; de stap zit intussen ook in de
      // autosave- en bevestig-POSTs als vangnet.
      if (stapPresenceRef.current === sleutel) stapPresenceRef.current = '';
    })();
  }, [stap, isSharedMode, sharedToken]);

  // Self-healing presence (penhouder): het stapwissel-effect hierboven vuurt
  // alleen bij een dep-wissel — mislukt de POST definitief (3 retries/409),
  // dan wordt de stap nooit meer gepost en volgt de viewer nooit. Vergelijk
  // daarom bij elke serverstand-update (poll/broadcast) de eigen stap met
  // de stap die de server van mij kent in _participants; wijkt die af, post
  // de aanwezigheid opnieuw (gethrottled). Herstelt binnen één poll (~5s).
  useEffect(() => {
    if (!isSharedMode || !sharedToken || !sharedPlanData || shareRole === 'view') return;
    if (!isPenHolder) return;
    if (stap === 'intro') return;
    const naam = getShareNaam(sharedToken);
    if (!naam) return;
    const deelnemers = Array.isArray((sharedPlanData as any)?._participants) ? (sharedPlanData as any)._participants : [];
    const mij = deelnemers.find((p: any) => p?.name === naam);
    if (mij && mij.stap === stap) return;
    const nuMs = Date.now();
    if (nuMs - stapSelfHealRef.current < 3000) return;
    stapSelfHealRef.current = nuMs;
    void (async () => {
      const body = JSON.stringify({
        presenceOnly: true,
        participant: naam,
        startRequested: false,
        beginNu: false,
        stap,
        stapClientAt: Date.now(),
        editedBy: naam,
        clientId: getClientId(),
      });
      for (let poging = 0; poging < 3; poging++) {
        try {
          const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
          });
          if (res.ok) {
            stapPresenceRef.current = `${sharedToken}:${stap}`;
            return;
          }
        } catch {
          // Netwerkfout: val door naar de volgende poging.
        }
        if (poging < 2) await new Promise((r) => setTimeout(r, 800));
      }
    })();
  }, [sharedPlanData, stap, isSharedMode, sharedToken, shareRole, isPenHolder]);

  // Typindicator delen: zodra ReX bij mij typt, gaat de presence-flag `typt`
  // mee naar de server, zodat medereizigers live "ReX typt…" zien.
  useEffect(() => {
    if (!isSharedMode || !sharedToken || shareRole === 'view') return;
    if (stap === 'intro') return;
    const naam = getShareNaam(sharedToken);
    if (!naam) return;
    void fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presenceOnly: true,
        participant: naam,
        startRequested: false,
        beginNu: false,
        typt: rexTypt,
        editedBy: naam,
        clientId: getClientId(),
      }),
    }).catch(() => null);
  }, [rexTypt, stap, isSharedMode, sharedToken, shareRole]);

  // Wizard-chat (ReX-berichten) naar de server syncen: alleen de penhouder
  // post, zodat alle medereizigers exact dezelfde ReX-teksten zien. Debounced;
  // de verstuurd-ref voorkomt POST-loops via de broadcast-terugkeer.
  useEffect(() => {
    if (!isSharedMode || !sharedToken || shareRole === 'view') return;
    if (!isPenHolderRef.current && !penPendingRef.current) return;
    if (berichten.length === 0) return;
    // Gedeelde modus: sla de lokale intro niet op (elke browser heeft zijn
    // eigen naam-intro), zodat een andere browser nooit andermans naam ziet.
    const teSyncen = beperkWizardChatBerichten(
      berichten.filter((m) => !isRexIntroBericht(m)),
      50,
    );
    if (teSyncen.length === 0) {
      wizardChatVerstuurdRef.current = '';
      return;
    }
    const ser = canoniekStringify(teSyncen);
    if (ser === wizardChatVerstuurdRef.current) return;
    const timer = setTimeout(() => {
      verstuurWizardChat(berichten, 'aanvullen');
    }, 150);
    return () => clearTimeout(timer);
  }, [berichten, isSharedMode, sharedToken, shareRole, verstuurWizardChat]);

  // Pas remote scroll (van penhouder) toe op de pagina-container.
  // Programmatische wijziging → geen broadcast terug (vermijd feedback-loop).
  useEffect(() => {
    if (!isSharedMode || remoteScrollTop === null) return;
    // Bij de bestemmingskeuze verschilt de layout sterk tussen mobiel (gestapeld)
    // en desktop (meerdere kolommen); scroll-sync zou dan springen.
    if (stap === 'reisstijl') return;
    if (pageProgrammaticScrollRef.current) return;
    // Alleen als het verschil groot genoeg is (voorkomt schudden bij micro-verschillen).
    if (Math.abs(window.scrollY - remoteScrollTop) < 2) return;
    pageProgrammaticScrollRef.current = true;
    window.scrollTo(0, remoteScrollTop);
    // Reset vlag na een frame.
    requestAnimationFrame(() => { pageProgrammaticScrollRef.current = false; });
  }, [remoteScrollTop, isSharedMode, stap]);

  // Broadcast lokale pagina-scroll (throttled ~100 ms). Elke gebruiker mag
  // scrolen; de ontvanger past remoteScrollTop toe. Programmatische scrolls
  // (van remote) worden niet doorgezet (voorkomt feedback-loop).
  const handlePageScroll = useCallback(() => {
    if (!isSharedMode || !sharedToken) return;
    if (stap === 'reisstijl') return;
    if (pageProgrammaticScrollRef.current) return;
    const now = Date.now();
    const scrollTop = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ref = pageScrollThrottleRef.current;
    if (now - ref.t < 100) {
      if (ref.timer) clearTimeout(ref.timer);
      ref.timer = setTimeout(() => {
        void broadcastScroll(sharedToken, scrollTop, maxScroll);
        ref.t = Date.now();
      }, 100 - (now - ref.t));
      return;
    }
    ref.t = now;
    void broadcastScroll(sharedToken, scrollTop, maxScroll);
  }, [isSharedMode, sharedToken, stap]);

  // Koppel window-scroll-listener zodat scroll-sync werkt op body-scrollen.
  useEffect(() => {
    if (!isSharedMode) return;
    window.addEventListener('scroll', handlePageScroll, { passive: true });
    return () => window.removeEventListener('scroll', handlePageScroll);
  }, [isSharedMode, handlePageScroll]);

  // Timer voor de live-melding opruimen bij unmount
  useEffect(() => () => {
    if (meldingTimerRef.current) clearTimeout(meldingTimerRef.current);
    if (remoteTyptTimerRef.current) clearTimeout(remoteTyptTimerRef.current);
  }, []);

  // Houd de lokale reisplan-kopie bij en sla op in D1 (of via share-API in shared mode).
  // Alleen minimale, niet-PII data in localStorage (geen username, wensen, notities, etc.)
  useEffect(() => {
    if (!isVoorbeeldReis && !(profiel as any)?._voorbeeldReis && typeof window !== 'undefined' && profiel.bestemming) {
      const minimalPlanData = {
        bestemming: profiel.bestemming,
        vertrekLocatie: profiel.vertrekLocatie,
        aankomstLocatie: profiel.aankomstLocatie,
        startDatum: profiel.startDatum,
        eindDatum: profiel.eindDatum,
        totaalNachten: profiel.totaalNachten,
        dagPlanningsLijst: profiel.dagPlanningsLijst,
        interessanteBezienswaardighedenKaart: profiel.interessanteBezienswaardighedenKaart,
        reisvoorzieningen: profiel.reisvoorzieningen,
        multiCountryLijst: profiel.multiCountryLijst,
        gekozenRouteOptie: profiel.gekozenRouteOptie,
        sfeer: profiel.sfeer,
        voertuigType: profiel.voertuigType,
        gekozenHuurVoertuig: profiel.gekozenHuurVoertuig,
        aantalPersonen: profiel.aantalPersonen,
        aantalKinderen: profiel.aantalKinderen,
        huisdierenMee: profiel.huisdierenMee,
        budgetNiveau: profiel.budgetNiveau,
        campingOvernachtingen: profiel.campingOvernachtingen,
        campingStrategie: profiel.campingStrategie,
        campingSpecifiekeDagen: profiel.campingSpecifiekeDagen,
        andereAccommodaties: profiel.andereAccommodaties,
        hotelOvernachtingen: profiel.hotelOvernachtingen,
        hotelComfortNiveau: profiel.hotelComfortNiveau,
        reisId: profiel.reisId,
        shareToken: profiel.shareToken,
        sharePaid: profiel.sharePaid,
      };
      localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(minimalPlanData));
    }
    const isShared = isSharedMode && Boolean(sharedToken);

    // Gedeelde modus: álle profielwijzigingen worden live gesynced (debounced):
    // keuzevelden én vrije tekst — iedereen ziet altijd dezelfde keuzes
    // (wie de pen heeft, beslist).
    if (isShared) {
      // Alleen-beheer: nooit inhoud opslaan (server weigert dit ook met 403).
      if (shareRole === 'view') return;
      // Autosaven zodra de wizard voor mij open is (eigen start óf server-gate):
      // alleen sharedGestart eisen blokkeert live sync als de server-gate nooit
      // opent (bijv. een achtergebleven, niet-gestarte deelnemer in de lijst).
      if (!sharedGestart && !mijnGestart) return;
      // Pen-model: alleen de penhouder slaat inhoud op (de server weigert
      // anderen met PEN_BIJ_ANDER). Wie de pen zojuist aan het overnemen is
      // (klik gedaan, takeover onderweg) mag alvast meesturen.
      if (!isPenHolderRef.current && !penPendingRef.current) return;
      // Opslaan als de payload afwijkt van de laatst gesynchroniseerde stand.
      const payload = gedeeldePayload(profiel);
      const serialized = canoniekStringify(payload);
      if (serialized === lastSyncedRef.current) return;

      // Alleen keuzevelden die t.o.v. mijn baseline zijn veranderd expliciet
      // meesturen: de server behoudt voor de overige keuzevelden de actuele
      // stand, zodat deze volledige payload vanuit een verouderde tab nooit
      // ongemerkt andermans recente keuzes terugdraait.
      let baselineVoorDiff: Record<string, any> = {};
      try { baselineVoorDiff = JSON.parse(lastSyncedRef.current || '{}'); } catch { baselineVoorDiff = {}; }
      const gewijzigdeVelden = KEUZE_VELDEN.filter(
        (k) => canoniekStringify((profiel as any)[k]) !== canoniekStringify(baselineVoorDiff[k]),
      );

      let timeoutIdShared: ReturnType<typeof setTimeout>;
      const slaOpShared = async () => {
        if (sharedAutosaveTimerRef.current === timeoutIdShared) sharedAutosaveTimerRef.current = null;
        // Opnieuw checken bij het vuren: de pen kan zijn overgenomen sinds
        // deze debounce gepland werd, of een stapbevestiging kan dezelfde
        // stand inmiddels al hebben opgeslagen. Stil afbreken.
        if (!isPenHolderRef.current && !penPendingRef.current) return;
        if (serialized === lastSyncedRef.current) {
          setSharedOpslagStatus('idle');
          return;
        }
        setSharedOpslagStatus('bezig');
        try {
          // Via postSharedContent: stuurt penTakeover alleen mee zolang mijn
          // expliciete overname (klik in de wizard) nog niet bevestigd is.
          const { res } = await postSharedContent((metPenTakeover) => ({
            plan_data: payload,
            gewijzigdeVelden,
            editedBy: getShareNaam(sharedToken) || undefined,
            participant: getShareNaam(sharedToken),
            startRequested: false,
            beginNu: false,
            presenceOnly: false,
            penTakeover: metPenTakeover || undefined,
            clientId: getClientId(),
          }));
          if (res.ok) {
            lastSyncedRef.current = serialized;
            setSharedOpslagStatus('opgeslagen');
          } else {
            console.warn('Shared autosave mislukt:', res.status);
            setSharedOpslagStatus('idle');
          }
        } catch (e) {
          console.warn('Shared autosave mislukt:', e);
          setSharedOpslagStatus('idle');
        }
      };
      timeoutIdShared = setTimeout(slaOpShared, 180); // korte debounce: voelt direct
      sharedAutosaveTimerRef.current = timeoutIdShared;
      return () => {
        clearTimeout(timeoutIdShared);
        if (sharedAutosaveTimerRef.current === timeoutIdShared) sharedAutosaveTimerRef.current = null;
      };
    }

  }, [profiel, isVoorbeeldReis, isSharedMode, sharedToken, shareRole, stap, sharedGestart, mijnGestart, postSharedContent, isPenHolder]);

  useEffect(() => {
    if (!profiel.datumsFlexibel && profiel.startDatum && profiel.eindDatum) {
      const start = new Date(profiel.startDatum);
      const eind = new Date(profiel.eindDatum);
      const diffDagen = Math.round((eind.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDagen > 0) {
        setProfiel((prev) => ({ ...prev, totaalNachten: diffDagen }));
      } else {
        setProfiel((prev) => ({ ...prev, totaalNachten: 0 }));
      }
    }
  }, [profiel.startDatum, profiel.eindDatum, profiel.datumsFlexibel]);

  const verwijderHuidigeReis = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!isReiscodeGeopend || !eigenReiscode || isVoorbeeldReis || isSharedMode) {
      return { ok: false, error: 'Alleen reizen die met een reiscode zijn geopend kunnen worden verwijderd.' };
    }
    try {
      const res = await fetch(`/api/reisplannen/reiscode/${encodeURIComponent(eigenReiscode)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        return { ok: false, error: data?.fout || 'Verwijderen mislukt. Probeer het later opnieuw.' };
      }
      try {
        if (localStorage.getItem('roadxplorer_reiscode') === eigenReiscode) localStorage.removeItem('roadxplorer_reiscode');
        localStorage.removeItem('roadxplorer_rex_reisplan');
      } catch {}
      resetNaVerwijderenReis();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Verwijderen mislukt. Controleer je verbinding en probeer het opnieuw.' };
    }
  };

  const resetNaVerwijderenReis = () => {
    setEigenReiscode(null);
    setIsReiscodeGeopend(false);
    setIsOpgeslagenReis(false);
    setIsVoorbeeldReis(false);
    reiscodeUitUrlRef.current = '';
    setBerichten([]);
    setProfiel({ ...DEFAULT_PROFIEL, username: profiel.username || 'Reiziger', reisId: generateReisId() });
    setStap('intro');
    window.history.replaceState({}, document.title, window.location.pathname);
  };

  const slaOpReiscode = async (planData: any) => {
    if (isVoorbeeldReis || (profiel as any)?._voorbeeldReis) {
      return { ok: false, error: 'Voorbeeldreis: wijzigingen worden niet opgeslagen.' };
    }
    try {
      const res = await fetch('/api/reisplannen/reiscode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: eigenReiscode || undefined,
          plan_data: planData,
          bestemming: planData?.bestemming || '',
          mode: 'personal',
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success && typeof d.token === 'string') {
        setEigenReiscode(d.token);
        try { localStorage.setItem('roadxplorer_reiscode', d.token); } catch {}
        return { ok: true, token: d.token };
      }
      return { ok: false, error: d?.fout || 'Opslaan mislukt' };
    } catch {
      return { ok: false, error: 'Opslaan mislukt' };
    }
  };

  const startGesprek = () => {
    setAlleenPlannen(true);
    if (!hasAIConsent()) {
      setPrivacyPopupShown(true);
      return;
    }
    setStap('gezelschap');
  };

  // Start het delen van de reis: roep server-side API aan die token genereert en plan opslaat (gratis).
  const initieerShareBetaling = async () => {
    setAlleenPlannen(false);
    setShareModalVanAanmaak(false);
    try {
      const bestemmingVoorShare = profiel.bestemming?.trim() || '';

      // Volledige gedeelde payload (minus username/server-keys), zelfde set als de autosave
      const planDataToShare = { ...gedeeldePayload(profiel), bestemming: bestemmingVoorShare };

      const payRes = await fetch('/api/reisplannen/share-pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_data: planDataToShare,
          bestemming: bestemmingVoorShare,
        }),
      });
      const payData = await payRes.json();
      if (!payData.success || !payData.token) {
        setSharePayError(payData.fout || 'Kon deeltoken niet aanmaken.');
        setShowShareModal(true);
        return;
      }

      // Token ontvangen: navigeer naar de shared-URL zodat isSharedMode true wordt,
      // laadGedeeldeReis draait en zowel de naam-modal als de deelcode-modal verschijnen.
      // Bewaar de token ook in sessionStorage: dan blijft de deelcode-popup ook
      // verschijnen als de URL-parameter onderweg verloren gaat.
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem('roadxplorer_share_nieuw', payData.token);
          // Onthoud van welke pagina de gebruiker kwam: bij 'Sluiten' van de
          // deelcode-popup keren we daarheen terug zonder naam in te vullen.
          window.sessionStorage.setItem('roadxplorer_share_origin', window.location.pathname + window.location.search);
        } catch {}
        window.location.href = `/reisplanner?t=${payData.token}&nieuw=1`;
      }
    } catch (e: any) {
      setSharePayError(e.message || 'Fout bij starten delen.');
      setShowShareModal(true);
    }
  };

// Clean up URL after shared plan loaded (remove token from URL).
// sharedToken/isSharedMode/showShareModal worden al via useState-initializer gezet;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sharedToken && isSharedMode && sharedPlanData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProfiel((prev) => ({ ...prev, shareToken: sharedToken }));
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [sharedToken, isSharedMode, sharedPlanData]);

  // Generatieacties (confirm/claim/heartbeat/complete/release) in gedeelde modus.
  const genereerActie = useCallback(async (
    actie: string,
    generationId?: string | null,
    extra?: { planData?: any; stap?: Stap },
  ): Promise<{ ok: boolean; status: number; data: any }> => {
    if (!sharedToken || !isSharedMode || shareRole === 'view') {
      return { ok: false, status: 0, data: null };
    }
    const naam = getShareNaam(sharedToken) || 'Reisgenoot';
    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generationAction: actie,
          generationId: generationId || undefined,
          participant: naam,
          editedBy: naam,
          clientId: getClientId(),
          ...(extra?.planData ? { plan_data: extra.planData } : {}),
          ...(extra?.stap ? { stap: extra.stap } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        return { ok: false, status: res.status, data };
      }
      if (data.plan_data) mergeRemotePlan(data.plan_data);
      return { ok: true, status: res.status, data };
    } catch (e) {
      console.warn('Generatieactie mislukt:', actie, e);
      return { ok: false, status: 0, data: null };
    }
  }, [sharedToken, isSharedMode, shareRole, mergeRemotePlan]);

  const bouwVoorzieningenRoutePuntenVoorGeneratie = (dagen: any[], prof: any): Array<{ lat: number; lng: number }> => {
    const punten: Array<{ lat: number; lng: number }> = [];
    const voegToe = (punt: { lat: number; lng: number } | null) => {
      if (!punt) return;
      const vorige = punten[punten.length - 1];
      if (vorige && Math.abs(vorige.lat - punt.lat) < 0.0005 && Math.abs(vorige.lng - punt.lng) < 0.0005) return;
      punten.push(punt);
    };
    const coordVan = (obj: any): { lat: number; lng: number } | null => {
      if (!obj || typeof obj !== 'object') return null;
      const lat = Number(obj.lat ?? obj.latitude);
      const lng = Number(obj.lng ?? obj.lon ?? obj.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
      return { lat, lng };
    };
    voegToe(coordVan({ lat: prof?.vertrekLat, lng: prof?.vertrekLng }));
    for (const dag of Array.isArray(dagen) ? dagen : []) {
      for (const highlight of Array.isArray(dag?.extraHighlights) ? dag.extraHighlights : []) {
        voegToe(coordVan(highlight));
      }
      const camping = dag?.acsiCamping || dag?.camping || dag?.overnachting || dag?.accommodatie;
      voegToe(coordVan(camping));
      voegToe(coordVan({
        lat: dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat,
        lng: dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng,
      }));
    }
    return punten.slice(0, 25);
  };

  const haalVoorzieningenVoorGeneratie = async (
    dagen: any[],
    prof: any,
    onProgress?: (tekst: string) => void,
  ): Promise<any[]> => {
    const routePunten = bouwVoorzieningenRoutePuntenVoorGeneratie(dagen, prof);
    if (routePunten.length === 0) return [];
    const isFlyDrive = String(prof?.reisStijl || '') === 'fly_drive' || String(prof?.voertuigType || '') === 'fly_drive';
    const maxPogingen = isFlyDrive ? 2 : 4;
    const startTijd = Date.now();
    let laatste: any[] = [];
    for (let poging = 0; poging < maxPogingen; poging += 1) {
      onProgress?.(poging === 0 ? 'Voorzieningen langs de route laden…' : `Voorzieningen langs de route laden… (poging ${poging + 1}/${maxPogingen})`);
      if (poging > 0) await new Promise((resolve) => setTimeout(resolve, 1200 * poging));
      try {
        const res = await fetch('/api/rex', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actie: 'genereer_reisvoorzieningen',
            dagPlanningsLijst: dagen,
            bestemming: prof?.bestemming || displayBestemming,
            vertrekLocatie: prof?.vertrekLocatie || displayVertrek,
            landen: prof?.multiCountryLijst,
            profiel: { ...prof, reisvoorzieningen: [] },
            routePunten,
            alleenPraktisch: true,
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const nieuw = Array.isArray(data?.reisvoorzieningen) ? data.reisvoorzieningen : [];
        if (nieuw.length >= laatste.length) laatste = nieuw;
        if (data?.volledig !== false) {
          console.info(`[voorzieningen] prefetch volledig: ${nieuw.length} items in ${Date.now() - startTijd} ms`);
          return nieuw;
        }
        console.warn(`[voorzieningen] generatie-prefetch onvolledig (${data?.gelukteGroepen ?? '?'}/${data?.totaalGroepen ?? '?'})`);
      } catch {
        /* volgende poging */
      }
    }
    console.warn(`[voorzieningen] prefetch na ${maxPogingen} pogingen gedeeltelijk: ${laatste.length} items in ${Date.now() - startTijd} ms`);
    return laatste;
  };

  const genereerVolledigeDagPlanning = async (
    onStart?: () => void,
    onProgress?: (tekst: string) => void,
  ): Promise<void> => {
    if (isVoorbeeldReis || (profiel as any)?._voorbeeldReis) return;
    if (!hasAIConsent()) {
      setPrivacyPopupShown(true);
      return;
    }
    setGenerationError(null);
    const wacht = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const claimActief: { gedeeld: boolean; generationId: string | null; heartbeatTimer: ReturnType<typeof setInterval> | null; verloren: boolean } =
      { gedeeld: false, generationId: null, heartbeatTimer: null, verloren: false };
    const stopHartslag = () => {
      if (claimActief.heartbeatTimer) clearInterval(claimActief.heartbeatTimer);
      claimActief.heartbeatTimer = null;
    };

    try {
      if (isSharedMode && sharedToken && shareRole !== 'view') {
        claimActief.gedeeld = true;

        // 1) Eigen bevestiging registreren; de server berekent het quorum.
        //    De huidige (nog niet gesynchroniseerde) profielstand eerst naar
        //    de server schrijven, zodat de snapshot-hash klopt.
        if (!getShareNaam(sharedToken)) {
          setNaamInput('');
          setShowNaamModal(true);
          return;
        }
        // 1) Eigen bevestiging met retries voor gelijktijdige updates.
        let conf: any = null;
        for (let poging = 0; poging < 5; poging++) {
          await syncSharedProfielNaarServer('genereren_klaar', profiel).catch(() => false);
          conf = await genereerActie('confirm');
          if (conf.ok) break;
          const code = conf.data?.foutCode;
          if (code === 'VERSIE_CONFLICT' || code === 'PROFIEL_GE_CHANGED') {
            await verversGedeeldeReis();
            await wacht(300 + poging * 250);
            continue;
          }
          break;
        }
        if (!conf?.ok) {
          console.warn('Confirmeren van generatie mislukt:', conf?.data?.fout, conf?.data?.foutCode);
          setGenerationError(conf?.data?.fout || 'Bevestiging van de generatie mislukte. Probeer het opnieuw.');
          return;
        }
        // Nog niet iedereen heeft bevestigd: geen claim en zeker geen AI-call.
        if (!conf.data?.quorumComplete) {
          return;
        }

        // 2) Claim proberen. Alleen de claimende tab roept de AI aan.
        let claim: any = null;
        for (let poging = 0; poging < 8; poging++) {
          claim = await genereerActie('claim');
          if (claim.ok) break;
          const code = claim.data?.foutCode;
          if (code === 'AL_KLAAR') {
            const laatstePlan = await verversGedeeldeReis();
            if (Array.isArray(laatstePlan?.dagPlanningsLijst) && laatstePlan.dagPlanningsLijst.length > 0) {
              setStap('overzicht_afronding');
            }
            return;
          }
          if (code === 'AL_BEZIG' || code === 'WACHT_OP_BEVESTIGING' || code === 'VERSIE_CONFLICT' || code === 'PROFIEL_GE_CHANGED' || code === 'GEEN_CLAIM') {
            await verversGedeeldeReis();
            await wacht(Math.min(1200 + poging * 500, 3000));
            continue;
          }
          await wacht(500 + poging * 300);
        }
        if (!claim?.ok) {
          const code = claim?.data?.foutCode;
          if (code === 'AL_BEZIG' || code === 'WACHT_OP_BEVESTIGING') {
            setGenerationError(`${claim?.data?.fout || 'Een reisgenoot is nog aan het genereren.'} Probeer het opnieuw als de andere tab niet doorgaat.`);
            return;
          }
          console.warn('Claim mislukt zonder code:', claim?.data?.fout);
          setGenerationError(claim?.data?.fout || 'Kon de generatie niet starten. Probeer het opnieuw.');
          return;
        }
        claimActief.generationId = claim.data?.generation?.generationId ?? claim.data?.plan_data?._generation?.generationId ?? null;
        // Bevestigde serverstand (geschoond) als AI-input. De claim-response
        // bevat de plan_data; als die ontbreekt, val terug op de lokale stand.
        claimPlanRef.current = claim.data?.plan_data || null;
        // Vanaf hier start de echte AI-generatie (iedereen heeft bevestigd):
        // toon het live reisverslag-scherm.
        onStart?.();

        // 3) Hartslag elke 30s zolang de AI-call loopt (takeover na 90s stilte).
        claimActief.heartbeatTimer = setInterval(async () => {
          if (claimActief.verloren) return;
          const hb = await genereerActie('heartbeat', claimActief.generationId);
          if (!hb.ok && hb.data?.foutCode === 'GEEN_CLAIM') {
            claimActief.verloren = true;
            stopHartslag();
          }
        }, 15000);
      }

      // Lokale (niet-gedeelde) modus: één gebruiker, dus direct starten.
      if (!claimActief.gedeeld) onStart?.();
      onProgress?.('Route en etappes opbouwen…');

      // AI-input: in gedeelde modus de bevestigde serverstand uit de claim-
      // response (geschoond via gedeeldePayload), anders het lokale profiel.
      let aiProfiel: any = profiel;
      if (claimActief.gedeeld) {
        const serverPlan = claimPlanRef.current;
        if (serverPlan && typeof serverPlan === 'object') {
          aiProfiel = gedeeldePayload(serverPlan);
        }
      }

      // Verdeel lange reizen in kleinere delen (maximaal 8 dagen). Kleinere
      // AI-calls zijn sneller, kansrijker binnen de time-out en vriendelijker
      // voor gratis Gemini-quota. De dagplanning, highlights en voorzieningen
      // worden daarna samengevoegd.
      const totaalDagen = Math.max(1, Number(aiProfiel?.totaalNachten) || 7);
      const chunkGrootte = totaalDagen <= 7
        ? totaalDagen
        : Math.min(8, Math.max(4, Math.ceil(totaalDagen / 3)));
      const MAX_POGINGEN_PER_DEEL = 2;
      const fetchExtra = async (payload: Record<string, unknown>) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 150_000);
        try {
          const res = await fetch('/api/rex', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(payload),
          });
          clearTimeout(timeoutId);
          const data = await res.json().catch(() => null);
          return res.ok && data?.success ? data : null;
        } catch {
          clearTimeout(timeoutId);
          return null;
        }
      };
      let deelStart = 1;
      let laatsteAiFout = '';
      const verzameldeDagen: any[] = [];
      const verzameldeHighlights: any[] = [];
      const verzameldeVoorzieningen: any[] = [];
      const highlightKeys = new Set<string>();
      const voorzieningKeys = new Set<string>();
      let eersteKern = { rexAdvies: '', routeKernzin: '', routeRedenen: [] as any[] };

      while (deelStart <= totaalDagen) {
        if (claimActief.verloren) {
          setGenerationError('Een andere reisgenoot heeft de generatie overgenomen. Probeer het opnieuw als de andere tab niet doorgaat.');
          return;
        }
        const deelEind = Math.min(totaalDagen, deelStart + chunkGrootte - 1);
        onProgress?.(totaalDagen > chunkGrootte
          ? `Route en etappes opbouwen (dag ${deelStart}-${deelEind})…`
          : 'Route en etappes opbouwen…');
        const vorigeEindpunt = verzameldeDagen.length > 0
          ? String((verzameldeDagen[verzameldeDagen.length - 1] as any)?.eindpunt || '')
          : String(aiProfiel?.vertrekLocatie || '');
        let deelGelukt = false;

        for (let poging = 1; poging <= MAX_POGINGEN_PER_DEEL && !deelGelukt; poging += 1) {
          if (claimActief.verloren) {
            setGenerationError('Een andere reisgenoot heeft de generatie overgenomen. Probeer het opnieuw als de andere tab niet doorgaat.');
            return;
          }
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 120_000);
          try {
            const response = await fetch('/api/rex', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                actie: 'genereer_plan',
                profiel: aiProfiel,
                deelStart,
                deelEind,
                totaalDagen,
                vorigeEindpunt,
                eerdereDagen: verzameldeDagen.slice(-60).map((d: any) => ({
                  dagNr: String(d?.dagNr || '').slice(0, 40),
                  etappeType: String(d?.etappeType || '').slice(0, 20),
                  startpunt: String(d?.startpunt || '').slice(0, 80),
                  eindpunt: String(d?.eindpunt || '').slice(0, 80),
                  eindpuntLat: Number.isFinite(Number(d?.eindpuntLat)) ? Number(d.eindpuntLat) : undefined,
                  eindpuntLng: Number.isFinite(Number(d?.eindpuntLng)) ? Number(d.eindpuntLng) : undefined,
                })),
              }),
            });
            clearTimeout(timeoutId);
            if (!response.ok) {
              const foutData = await response.json().catch(() => null);
              throw new Error(foutData?.fout || foutData?.error || `Serverfout (${response.status})`);
            }

            const responseText = await response.text();
            let data: any;
            try {
              data = JSON.parse(responseText);
            } catch {
              throw new Error(`Serverfout (geen geldige JSON): ${responseText.slice(0, 150)}`);
            }

            if (
              data?.success &&
              Array.isArray(data.dagPlanningsLijst) &&
              data.dagPlanningsLijst.length > 0
            ) {
              if (deelStart === 1) {
                eersteKern = {
                  rexAdvies: data.persoonlijkeFeedback || '',
                  routeKernzin: data.routeKernzin || '',
                  routeRedenen: Array.isArray(data.routeRedenen) ? data.routeRedenen : [],
                };
              }
              for (const dag of data.dagPlanningsLijst) verzameldeDagen.push(dag);
              for (const h of Array.isArray(data.interessanteBezienswaardighedenKaart) ? data.interessanteBezienswaardighedenKaart : []) {
                const key = String(h?.naam || h?.titel || '').trim().toLowerCase();
                if (key && !highlightKeys.has(key)) {
                  highlightKeys.add(key);
                  verzameldeHighlights.push(h);
                }
              }
              for (const v of Array.isArray(data.reisvoorzieningen) ? data.reisvoorzieningen : []) {
                const key = `${v?.type || ''}|${v?.naam || ''}|${v?.plaats || ''}`.toLowerCase();
                if (key && !voorzieningKeys.has(key)) {
                  voorzieningKeys.add(key);
                  verzameldeVoorzieningen.push(v);
                }
              }
              deelGelukt = true;
              break;
            }
            laatsteAiFout = data?.fout || 'ReX gaf geen geldige planning terug.';
            console.warn(`ReX deel ${deelStart}-${deelEind} poging ${poging}: geen (geldige) planning ontvangen, opnieuw proberen...`);
          } catch (e: any) {
            clearTimeout(timeoutId);
            laatsteAiFout = e?.name === 'AbortError'
              ? 'De AI-aanvraag duurde te lang. ReX probeert het opnieuw.'
              : (e?.message || 'Netwerkfout bij de AI-aanvraag.');
            console.error(`AI fetch error (deel ${deelStart}-${deelEind}, poging ${poging}):`, laatsteAiFout);
          }
          if (!deelGelukt && poging < MAX_POGINGEN_PER_DEEL) {
            // Exponentiële backoff met jitter voor tijdelijke AI-drukte.
            const wachttijd = Math.min(1500 + poging * 2000, 8000) + Math.floor(Math.random() * 800);
            await new Promise((resolve) => setTimeout(resolve, wachttijd));
          }
        }

        if (!deelGelukt) {
          setGenerationError(laatsteAiFout || 'ReX kon de planning niet afronden. Probeer het opnieuw.');
          return;
        }
        deelStart = deelEind + 1;
      }

      // Start highlight-batches pas nadat de dagplanning klaar is, zodat we
      // niet onnodig veel gelijktijdige Gemini-calls doen naast genereer_plan.
      const highlightsPromise = totaalDagen > 7
        ? fetchExtra({
            actie: 'haal_bezienswaardigheden',
            profiel: aiProfiel,
            bestemming: aiProfiel?.bestemming || displayBestemming || '',
          })
        : null;
      const mergeHighlights = (highlightsData: any) => {
        let toegevoegd = false;
        for (const h of Array.isArray(highlightsData?.highlights) ? highlightsData.highlights : []) {
          const key = String(h?.naam || h?.titel || '').trim().toLowerCase();
          if (key && !highlightKeys.has(key)) {
            highlightKeys.add(key);
            verzameldeHighlights.push(h);
            toegevoegd = true;
          }
        }
        return toegevoegd;
      };
      // Blijf in het live reisverslag totdat highlights, overnachtingen en
      // voorzieningen klaar zijn. De drie taken lopen zoveel mogelijk parallel
      // zodat Fly & Drive niet achter elkaar op elke fase hoeft te wachten.
      const basisDagen = verzameldeDagen;
      const isFlyDriveGeneratie = String((profiel as any)?.reisStijl || '') === 'fly_drive' || String(profiel?.voertuigType || '') === 'fly_drive';
      const maakPlanMetDagen = (
        dagen: any[],
        voorzieningen: any[] = verzameldeVoorzieningen,
        updatedAt = new Date().toISOString(),
      ) => ({
        ...profiel,
        rexAdvies: eersteKern.rexAdvies,
        routeKernzin: eersteKern.routeKernzin || profiel.routeKernzin || '',
        routeRedenen: eersteKern.routeRedenen.length > 0 ? eersteKern.routeRedenen : profiel.routeRedenen || [],
        dagPlanningsLijst: dagen,
        interessanteBezienswaardighedenKaart: [...verzameldeHighlights],
        reisvoorzieningen: voorzieningen,
        updated_at: updatedAt,
      });

      onProgress?.('Overnachtingen, highlights en voorzieningen laden…');
      const startVerrijking = Date.now();
      const highlightsTaak = highlightsPromise
        ? highlightsPromise.then((highlightsData) => { if (highlightsData) mergeHighlights(highlightsData); }).catch(() => null)
        : Promise.resolve(null);
      const overnachtingenTaak = (async () => {
        try {
          let dagen = await verrijkOvernachtingenMetEchteData(profiel, basisDagen, {
            onVoortgang: (verwerkt, totaal) => {
              onProgress?.(`Overnachtingen laden (${verwerkt}/${totaal})…`);
            },
            onUpdate: (tussen) => {
              setProfiel((prev: any) => ({ ...prev, dagPlanningsLijst: tussen }));
            },
          });
          // Fly & Drive: geen trage reparatierondes met herhaalde time-outs.
          if (!isFlyDriveGeneratie && dagen.some((dag: any, idx: number) => idx < dagen.length - 1 && !String(dag?.acsiCamping?.naam || '').trim())) {
            onProgress?.('Ontbrekende overnachtingen aanvullen…');
            dagen = await vulOntbrekendeOvernachtingenAan(profiel, dagen, {
              onUpdate: (tussen) => {
                setProfiel((prev: any) => ({ ...prev, dagPlanningsLijst: tussen }));
              },
            });
          }
          return dagen;
        } catch {
          return basisDagen;
        }
      })();
      const voorzieningenTaak = (async () => {
        try {
          return await haalVoorzieningenVoorGeneratie(basisDagen, profiel, onProgress);
        } catch {
          return verzameldeVoorzieningen;
        }
      })();
      const [, verrijkteDagen, geladenVoorzieningen] = await Promise.all([
        highlightsTaak,
        overnachtingenTaak,
        voorzieningenTaak,
      ]);
      console.info(`[generatie] verrijking klaar in ${Date.now() - startVerrijking} ms (fly_drive=${isFlyDriveGeneratie})`);

      let eindVoorzieningen = verzameldeVoorzieningen;
      if (Array.isArray(geladenVoorzieningen) && geladenVoorzieningen.length > 0) {
        eindVoorzieningen = geladenVoorzieningen;
      }

      const eindPlan = maakPlanMetDagen(verrijkteDagen, eindVoorzieningen);
      setProfiel((prev: any) => ({
        ...prev,
        rexAdvies: eersteKern.rexAdvies,
        routeKernzin: eersteKern.routeKernzin || prev.routeKernzin || '',
        routeRedenen: eersteKern.routeRedenen.length > 0 ? eersteKern.routeRedenen : prev.routeRedenen || [],
        dagPlanningsLijst: verrijkteDagen,
        interessanteBezienswaardighedenKaart: [...verzameldeHighlights],
        reisvoorzieningen: eindVoorzieningen,
        updated_at: eindPlan.updated_at,
      }));

      let opgeslagenReiscode: string | null = eigenReiscode || null;
      if (!claimActief.gedeeld) {
        try {
          const res = await fetch('/api/reisplannen/reiscode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: opgeslagenReiscode || undefined,
              plan_data: eindPlan,
              bestemming: profiel.bestemming || displayBestemming || '',
              mode: 'personal',
            }),
          });
          const d = await res.json().catch(() => null);
          if (res.ok && d?.success && typeof d.token === 'string') {
            opgeslagenReiscode = d.token;
            setEigenReiscode(d.token);
            try { localStorage.setItem('roadxplorer_reiscode', d.token); } catch {}
          }
        } catch {
          /* dashboard blijft werken; opslaan kan later opnieuw */
        }
      } else if (claimActief.gedeeld && claimActief.generationId) {
        const comp = await genereerActie('complete', claimActief.generationId, {
          planData: eindPlan,
          stap: 'overzicht_afronding',
        });
        if (comp.ok) stopHartslag();
      } else if (claimActief.gedeeld && sharedToken && shareRole !== 'view') {
        const naam = getShareNaam(sharedToken) || 'Reisgenoot';
        await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan_data: eindPlan,
            editedBy: naam,
            participant: naam,
            clientId: getClientId(),
            stap: 'overzicht_afronding',
          }),
        }).catch(() => null);
      }

      onProgress?.('');
      setStap('overzicht_afronding');
      return;
    } finally {
      stopHartslag();
      if (claimActief.gedeeld && claimActief.generationId) {
        // Claim vrijgeven bij verlaten zonder completion (fout/afbreken).
        // 'complete' heeft de claim al als 'done' gemarkeerd; release is dan een no-op.
        await genereerActie('release', claimActief.generationId).catch(() => null);
      }
    }
  };

  const voegDagToe = () => {
    setProfiel((prev) => {
      const nieuweDag = {
        dagNr: `Dag ${prev.dagPlanningsLijst.length + 1}`,
        titel: 'Extra ontdekkingsdag',
        beschrijving: 'Dynamisch toegevoegd tijdens de reis.',
        ochtendActiviteit: 'Verkenning van unieke lokale cultuur',
        middagActiviteit: 'Culinaire stop en ontspanning',
        rijUren: 2,
        rijAfstandKm: 100,
        acsiCamping: {
          naam: 'ACSI Geverifieerde Stopover',
          prijs: null,
          affiliateUrl: 'https://www.acsi.eu',
          kenmerk: 'Direct beschikbaar',
        },
      };
      return { ...prev, totaalNachten: prev.totaalNachten + 1, dagPlanningsLijst: [...prev.dagPlanningsLijst, nieuweDag] };
    });
  };

  const verstuurChatBericht = async (tekst: string) => {
    if (!sharedToken) throw new Error('Geen deelcode actief.');
    const clientId = getClientId();
    const berichtId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const eigenNaam = getShareNaam(sharedToken) || 'Reisgenoot';
    const schoneTekst = tekst.trim().slice(0, 500);
    if (!schoneTekst) return;

    // Direct lokaal tonen met dezelfde id als straks op de server: realtime,
    // polling en de POST-response blijven zo één bericht (geen dubbele bubbles).
    syncChatBerichten([{
      id: berichtId,
      by: eigenNaam,
      tekst: schoneTekst,
      at: new Date().toISOString(),
    }]);

    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatBericht: schoneTekst,
          chatId: berichtId,
          editedBy: eigenNaam,
          clientId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.fout || 'Bericht verzenden mislukt.');
      }
      if (Array.isArray(data.chat)) {
        syncChatBerichten(data.chat);
      } else if (data.bericht) {
        syncChatBerichten([data.bericht]);
      }
    } catch (e) {
      setChatBerichten((prev) => prev.filter((m) => m.id !== berichtId));
      throw e;
    }
  };

  // Stuur het huidige profiel (optioneel met expliciete payload-overschrijving)
  // naar de server met een stap-bevestiging. Retourneert altijd null
  // (het pen-model beslist; er is geen conflictmelding meer).
  const syncSharedProfielNaarServer = useCallback(async (stapSleutel: string, profielOverride?: any): Promise<any | null> => {
    if (!sharedToken || !isSharedMode || shareRole === 'view') return null;
    // Pen-model: alleen de penhouder bevestigt stappen (de wizard is voor
    // anderen inert). Wie de pen zojuist overneemt, stuurt met penTakeover.
    if (!isPenHolderRef.current && !penPendingRef.current) return null;
    // Een lopende debounced autosave is overbodig: deze bevestiging stuurt
    // dezelfde (volledige) payload direct mee.
    if (sharedAutosaveTimerRef.current) {
      clearTimeout(sharedAutosaveTimerRef.current);
      sharedAutosaveTimerRef.current = null;
    }
    const naam = getShareNaam(sharedToken) || 'Reisgenoot';
    const payload = gedeeldePayload(profielOverride ?? profiel);
    if (!payload || typeof payload !== 'object') return null;
    const serialized = canoniekStringify(payload);
    // Zie autosave: alleen expliciet gewijzigde keuzevelden laten de
    // serverstand overschrijven (voorkomt stale terugdraaien via bevestiging).
    let baselineVoorDiff: Record<string, any> = {};
    try { baselineVoorDiff = JSON.parse(lastSyncedRef.current || '{}'); } catch { baselineVoorDiff = {}; }
    const gewijzigdeVelden = KEUZE_VELDEN.filter(
      (k) => canoniekStringify(payload[k]) !== canoniekStringify(baselineVoorDiff[k]),
    );
    // Bewust géén vroegtijdige return als de payload al gesynced is: de
    // stap-bevestiging zelf moet altijd server-side worden geregistreerd
    // (stapchips, generatiequorum), ook als de live
    // autosave de inhoud zojuist al heeft opgeslagen.
    try {
      const { res, data } = await postSharedContent((metPenTakeover) => ({
        plan_data: payload,
        gewijzigdeVelden,
        editedBy: naam,
        participant: naam,
        stepConfirmation: stapSleutel,
        penTakeover: metPenTakeover || undefined,
        clientId: getClientId(),
      }));
      if (!res.ok || !data?.success) {
        console.warn('Stapbevestiging mislukt:', res.status, data?.fout);
        return null;
      }
      // Baseline = werkelijke serverstand uit de response.
      lastSyncedRef.current = (data.plan_data && typeof data.plan_data === 'object')
        ? canoniekStringify(gedeeldePayload(data.plan_data))
        : serialized;
      setSharedOpslagStatus('opgeslagen');
      return null;
    } catch (e) {
      console.warn('Stapbevestiging mislukt:', e);
      return null;
    }
  }, [sharedToken, isSharedMode, shareRole, profiel, canoniekStringify, lastSyncedRef, setSharedOpslagStatus, postSharedContent]);

  const verwijderDag = (index: number) => {
    setProfiel((prev) => {
      if (prev.dagPlanningsLijst.length <= 1) return prev;
      const kopie = [...prev.dagPlanningsLijst];
      kopie.splice(index, 1);
      return { ...prev, totaalNachten: Math.max(1, prev.totaalNachten - 1), dagPlanningsLijst: kopie };
    });
  };

  const handleUpdateDag = (bijgewerkteDag: any) => {
    setProfiel((prev) => {
      const idx = prev.dagPlanningsLijst.findIndex(
        (d: any) => (d.dagNr && d.dagNr === bijgewerkteDag.dagNr) || (d.datum && d.datum === bijgewerkteDag.datum)
      );
      let nieuweLijst = [...prev.dagPlanningsLijst];
      if (idx !== -1) {
        nieuweLijst[idx] = bijgewerkteDag;
      } else {
        nieuweLijst.push(bijgewerkteDag);
      }
      return { ...prev, dagPlanningsLijst: nieuweLijst };
    });
  };

  const displayVertrek = profiel.vertrekLocatie.trim() || '';
  // De API genereert de route op basis van multiCountryLijst zodra die gevuld is
  // (landen hebben voorrang op de vrije tekst). De titel in chatwizard/dashboard
  // moet datzelfde tonen, anders lijkt de gekozen bestemming "niet overgenomen".
  const vrijeBestemming = typeof profiel?.bestemming === 'string' ? profiel.bestemming.trim() : '';
  const landenBestemming = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
    ? profiel.multiCountryLijst.join(', ')
    : '';
  const displayBestemming = vrijeBestemming || landenBestemming || '';

  const getGekozenVoertuigLabel = () => {
    const isFlyDrive = (profiel as any).reisStijl === 'fly_drive' || profiel.voertuigType === 'fly_drive';
    if (!isFlyDrive && profiel.gekozenHuurVoertuig?.title) return profiel.gekozenHuurVoertuig.title;
    if (profiel.voertuigType === 'eigen_camper') return `Eigen camper - ${profiel.camperType || 'camper'}`;
    if (profiel.voertuigType === 'eigen_auto') return 'Eigen auto';
    if (profiel.voertuigType === 'eigen_caravan') return `Eigen caravan - ${profiel.caravanType || profiel.autoMerkModel || 'caravan'}`;
    if (profiel.voertuigType === 'huur_camper') return 'Camper';
    if (profiel.voertuigType === 'huur_caravan') return 'Caravan';
    if (profiel.voertuigType === 'huur_auto') return 'Auto';
    return 'Voertuig';
  };

  const isDashboardView = stap === 'overzicht_afronding';
  const heeftBestaandPlan = Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0;

  // Banner in gedeelde modus: wie paste wat aan + activiteitenlijst
  const sharedLastChange = (profiel as any)._lastChange || sharedPlanData?._lastChange || null;
  const sharedActivity: any[] = Array.isArray((sharedPlanData as any)?._activity)
    ? (sharedPlanData as any)._activity
    : (Array.isArray((profiel as any)._activity) ? (profiel as any)._activity : []);
  // Samengevoegde ReX-intro voor gedeelde reizen: de gewone introductie plus
  // context over de gedeelde reis (bestemming, dagen, laatste wijziging).
  const gedeeldeIntroTekst = (() => {
    const dagenAantal = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst.length : 0;
    const camperOfCaravanGekozen = Boolean(profiel.voertuigType);
    const delen: string[] = [
      camperOfCaravanGekozen
        ? `Hoi${eigenNaam ? `, ${eigenNaam}` : ''}! 👋 Ik ben ReX, jullie persoonlijke reisassistent. Ik denk graag mee over de mooiste camperroute, fijne campings en een planning die écht bij jullie past.`
        : `Hoi${eigenNaam ? `, ${eigenNaam}` : ''}! 👋 Ik ben ReX, jouw persoonlijke reisassistent. Ik denk graag mee over de mooiste route, fijne campings en een planning die écht bij jou past.`,
    ];
    if (displayBestemming) {
      delen.push(`Jullie plannen samen aan deze reis naar ${displayBestemming}.${dagenAantal > 0 ? ` Er staan al ${dagenAantal} dagen in de planning.` : ''}`);
    } else {
      delen.push('Jullie plannen samen aan deze reis.');
    }
    if (sharedLastChange?.by && Array.isArray(sharedLastChange.changes) && sharedLastChange.changes.length > 0) {
      delen.push(`Laatste wijziging door ${sharedLastChange.by}: ${sharedLastChange.changes.join(', ')}.`);
    }
    delen.push('Laten we beginnen: met wie gaan jullie op avontuur?');
    return delen.join(' ');
  })();
  const STAP_LABELS: Record<string, string> = {
    intro: 'Lobby',
    gezelschap: 'Gezelschap',
    datums: 'Datums',
    reisstijl: 'Reisstijl',
    bestemming_sfeer: 'Bestemming',
    reistempo: 'Reistempo',
    tempo_budget: 'Sfeer & overnachtingen',
    voertuig_keuze: 'Voertuig',
    voertuig_details: 'Voertuigdetails',
    route_voorstellen: 'Route kiezen',
    genereren_klaar: 'Route genereren',
    overzicht_afronding: 'Reisdashboard',
  };
  const bannerDeelnemers: any[] = Array.isArray((sharedPlanData as any)?._participants)
    ? (sharedPlanData as any)._participants
    : sharedParticipants;
  const eigenNaamSleutel = String(eigenNaam || '').trim().toLowerCase();
  const andereDeelnemers = bannerDeelnemers
    .filter((p: any) => p?.name && String(p.name).trim().toLowerCase() !== eigenNaamSleutel)
    .filter((p: any, index: number, lijst: any[]) =>
      lijst.findIndex((q: any) => String(q?.name || '').trim().toLowerCase() === String(p.name).trim().toLowerCase()) === index
    );
  const sharedBanner = isSharedMode ? (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[#0B7A7B]/30 shadow-sm px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xs font-bold text-[#0B2735] flex-1 min-w-0 sm:min-w-[220px]">
            <span
              className={`inline-block w-2 h-2 rounded-full mr-1.5 align-middle ${liveVerbonden ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`}
              title={liveVerbonden ? 'Live verbonden — wijzigingen verschijnen direct' : 'Verbinden met live-updates…'}
            />
            Je plant samen{liveVerbonden ? ' · live' : ''}
            {shareRole === 'view' ? ' · alleen bekijken' : ''}
            {shareRole !== 'view' && eigenNaam && penHolderNaamServer === eigenNaam ? ' · jij stuurt' : ''}
            {sharedLastChange ? (
              <>
                {' '}• Laatst aangepast door{' '}
                <span className="text-[#0B7A7B]">
                  {eigenNaam && sharedLastChange.by === eigenNaam ? 'jou' : (sharedLastChange.by || 'Reisgenoot')}
                </span>
                {' '}• {relatieveTijd(sharedLastChange.at)}
                {Array.isArray(sharedLastChange.changes) && sharedLastChange.changes.length > 0 ? `: ${sharedLastChange.changes.join(', ')}` : ''}
              </>
            ) : (
              <> • Nog geen wijzigingen door reisgenoten</>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2 w-full min-w-0 sm:w-auto sm:shrink-0">
            {sharedToken && (
              <button
                type="button"
                onClick={() => { setShareModalVanAanmaak(false); setShowShareModal(true); }}
                className="inline-flex items-center gap-1.5 text-[11px] font-black bg-[#0B2735] hover:bg-[#0B4455] text-white px-3 py-1.5 rounded-lg transition cursor-pointer"
              >
                <Share2 className="w-3 h-3" />
                Deelcode / Uitnodigen
              </button>
            )}
            {andereDeelnemers.map((p: any) => (
              <span
                key={p.name}
                className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#0B7A7B] bg-[#EEF9F9] border border-teal-200 px-2 py-1 rounded-lg"
                title={p.stap ? `${p.name} is bij ${STAP_LABELS[p.stap] || p.stap}` : `${p.name} is online`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                {p.name}{p.name === penHolderNaamServer && shareRole !== 'view' ? ' · stuurt' : ''}{p.stap ? `: ${STAP_LABELS[p.stap] || p.stap}` : ''}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setShowSharedActivity((v) => !v)}
              aria-expanded={showSharedActivity}
              className="inline-flex items-center gap-1.5 text-[11px] font-black bg-white border border-[#0B7A7B]/30 hover:border-[#0B7A7B] text-[#0B4455] px-3 py-1.5 rounded-lg transition cursor-pointer"
            >
              Activiteit{sharedActivity.length > 0 ? ` (${Math.min(sharedActivity.length, 25)})` : ''}
            </button>
            <button
              type="button"
              onClick={() => { setNaamInput(eigenNaam); setShowNaamModal(true); }}
              className="text-[11px] font-black bg-[#0B7A7B]/10 hover:bg-[#0B7A7B]/20 text-[#0B7A7B] px-3 py-1.5 rounded-lg transition cursor-pointer"
            >
              Naam: {eigenNaam || 'instellen'}
            </button>
          </div>
        </div>
        {showSharedActivity && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0B7A7B] mb-2">Activiteitengeschiedenis</p>
            {sharedActivity.length === 0 ? (
              <p className="text-[11px] text-gray-500">Nog geen wijzigingen vastgelegd.</p>
            ) : (
              <ul className="max-h-56 overflow-y-auto divide-y divide-gray-100 pr-1">
                {sharedActivity.slice(0, 15).map((entry: any, idx: number) => (
                  <li key={`${entry?.at || idx}-${idx}`} className="py-2 flex items-start gap-2.5 text-[11px]">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0B7A7B] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#0B2735] leading-snug">
                        {eigenNaam && entry?.by === eigenNaam ? 'Jij' : (entry?.by || 'Reisgenoot')}
                        {Array.isArray(entry?.changes) && entry.changes.length > 0 ? (
                          <span className="font-semibold text-gray-600"> · {entry.changes.join(', ')}</span>
                        ) : null}
                      </p>
                      {entry?.at && (
                        <p className="text-[10px] text-gray-400 mt-0.5">{relatieveTijd(entry.at)}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  ) : null;

  // Generatiestatus uit het gedeelde plan (server-side _generation) met lokale
  // quorum-berekening voor de wizard-UI (bevestigen / genereren / genomen claim).
  const generationInfo = useMemo(() => {
    const g = (sharedPlanData as any)?._generation;
    if (!g) return null;
    const deelnemers = Array.isArray(sharedPlanData._participants) ? sharedPlanData._participants : [];
    const gestart = deelnemers
      .filter((p: any) => p?.startedAt && typeof p.name === 'string' && p.name.trim())
      .map((p: any) => p.name.trim());
    const requiredBy = gestart.length > 0 ? gestart : [getShareNaam(sharedToken) || 'Reisgenoot'];
    const confirmedBy = Array.isArray(g.confirmedBy) ? g.confirmedBy : [];
    return {
      status: g.status,
      claimedBy: g.claimedBy,
      generationId: g.generationId,
      alKlaar: g.status === 'done',
      requiredBy,
      confirmedBy,
      missingBy: requiredBy.filter((n: string) => !confirmedBy.includes(n)),
      quorumComplete: requiredBy.length > 0 && requiredBy.every((n: string) => confirmedBy.includes(n)),
    };
  }, [sharedPlanData, sharedToken]);

  // Bevestigingen per stap uit het gedeelde plan (server-side _stepConfirmations).
  const stapBevestigingen = useMemo(() => (sharedPlanData as any)?._stepConfirmations ?? null, [sharedPlanData]);

  return (
    <div ref={pageScrollContainerRef} className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-safe print:bg-white print:pb-0 relative">
      
      {actieveDagDetail && (
        <DagDetailModal
          actieveDagDetail={actieveDagDetail}
          setActieveDagDetail={setActieveDagDetail}
          onUpdateDag={handleUpdateDag}
          profiel={profiel}
        />
      )}

      {/* TOPNAV HEADER BANNER - Desktop only, mobile uses bottom nav */}
      <div className="hidden lg:block bg-[#0B2735] text-white py-2 sm:py-2.5 px-4 sm:px-8 shadow-md sticky top-0 z-40">
        <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-center space-x-2 sm:space-x-3">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white flex items-center justify-center shadow-inner border border-white/15 shrink-0 overflow-hidden">
              <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-1.5">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight">
                  ReX AI Reisplanner {profiel.bestemming && profiel.vertrekLocatie ? `— ${displayVertrek} naar ${displayBestemming}` : ''}
                </h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" /> AI-Driven
                </span>
              </div>
              <p className="text-[10px] text-teal-100/90 mt-0.5">
                {'Start jouw ultieme roadtrip met onze intelligente AI-assistent. ReX is AI en kan fouten maken.'}
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {heeftBestaandPlan && !isDashboardView && (
              <div className="flex items-center bg-white/10 p-0.5 rounded-xl border border-white/15 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setStap('gezelschap')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition flex items-center gap-1.5 cursor-pointer ${
                    !isDashboardView
                      ? 'bg-[#D6A23A] text-[#0B2735] shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>💬 ReX ChatWizard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStap('overzicht_afronding')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition flex items-center gap-1.5 cursor-pointer ${
                    isDashboardView
                      ? 'bg-[#D6A23A] text-[#0B2735] shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Map className="w-3 h-3" />
                  <span>🗺️ ReisDashboard</span>
                </button>
              </div>
            )}

            {!isDashboardView && (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Wil je een nieuw reisplan starten met ReX? Je huidige stappen worden vernieuwd.')) {
                    setProfiel({ ...DEFAULT_PROFIEL, username: profiel.username });
                    setBerichten([]);
                    setRexTypt(false);
                    setActieveDagDetail(null);
                    setAlleenPlannen(true);
                    setStap('gezelschap');
                  }
                }}
                className="text-[11px] font-bold text-gray-200 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                title="Begin een nieuwe chatwizard reisplanning"
              >
                <Plus className="w-3 h-3" />
                <span className="hidden sm:inline">Nieuwe reis</span>
              </button>
            )}

            <Link 
              href="/" 
              className="inline-flex min-h-6 items-center text-[11px] font-medium text-gray-300 hover:text-white underline px-1.5 py-0.5 transition"
            >
              &larr; Homepage
            </Link>
          </div>
        </div>
      </div>

      {/* FOUTMELDING GEDEELDE REIS — verkeerde/verlopen code of laadprobleem */}
      {(tokenFormatError || shareError) && (
        <div className="w-full px-3 sm:px-5 lg:px-8 mt-4">
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl px-4 py-3 text-sm font-bold">
            {tokenFormatError || shareError}
          </div>
        </div>
      )}
      {voorbeeldFout && (
        <div className="w-full px-3 sm:px-5 lg:px-8 mt-4">
          <div className="rounded-2xl border border-[#D6A23A]/35 bg-[#FFF8E6] px-4 py-3 text-sm font-bold text-[#7A5514]">
            {voorbeeldFout}
          </div>
        </div>
      )}
      {isLoadingShared && (
        <div className="w-full px-3 sm:px-5 lg:px-8 mt-4">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-500">
            <span className="w-4 h-4 border-2 border-[#0B7A7B] border-t-transparent rounded-full animate-spin" />
            Gedeelde reis laden…
          </div>
        </div>
      )}

      {/* BODY CONTENT */}
      {authLoading || isVoorbeeldLaden ? (
        <div className="max-w-md mx-auto py-24 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">
            {isVoorbeeldLaden ? 'Voorbeeldreis laden...' : 'ReX AI Reisplanner initialiseren...'}
          </p>
        </div>
) : isReiscodeLaden ? (
        <div className="max-w-md mx-auto py-24 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Je opgeslagen reis laden…</p>
        </div>
) : isSharedMode && (isLoadingShared || (!sharedPlanData && !shareError && !tokenFormatError)) ? (
        <div className="max-w-md mx-auto py-24 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Gedeelde reis laden…</p>
        </div>
      ) : isSharedMode ? (
        /* GEGEDEELDE REIS (via ?t=<token>) — geen login vereist */
        <>
        {!isDashboardView && sharedBanner && (
          <div className="w-full px-3 sm:px-5 lg:px-8 mt-4 print:hidden">{sharedBanner}</div>
        )}
        {sharedGestart && !isDashboardView ? (
          <>
            <div className="w-full px-2 sm:px-4 lg:px-6 mt-4 pb-safe">
              <ChatWizard
                berichten={berichten}
                setBerichten={setBerichten}
                onVervangWizardBerichten={vervangWizardBerichten}
                rexTypt={rexTypt}
                setRexTypt={setRexTypt}
                stap={stap}
                setStap={setStap}
                returnToStap={returnToStap}
                setReturnToStap={setReturnToStap}
                profiel={profiel}
                setProfiel={setProfiel}
                genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
                displayVertrek={displayVertrek}
                displayBestemming={displayBestemming}
                introTekst={gedeeldeIntroTekst}
                skipIntro={false}
                onBevestigStap={syncSharedProfielNaarServer}
                generationInfo={generationInfo}
                generationError={generationError}
                isSharedMode={isSharedMode}
                shareRole={shareRole}
                isPenHolder={isPenHolder}
                penHolderNaam={penHolderNaamServer}
                penHolderTypt={rexTyptRemote && !isPenHolder}
                onNeemPen={neemPen}
                rexTyptRemote={rexTyptRemote}
                stapBevestigingen={stapBevestigingen}
                sharedToken={sharedToken}
                broadcastKalenderMaand={broadcastKalenderMaand}
                broadcastScroll={broadcastScroll}
                broadcastInteractie={broadcastInteractie}
            visibleMonth={visibleMonth}
            setVisibleMonth={setVisibleMonth}
            eigenNaam={getShareNaam(sharedToken) || ''}
            remoteTyptTekst={remoteTyptTekst}
          />
        </div>
        </>
      ) : isDashboardView ? (
          <>
            <div className="w-full mt-0 pb-safe" inert={shareRole === 'view'}>
              <ReisDashboard
                profiel={profiel}
                setProfiel={setProfiel}
                setStap={setStap}
                displayVertrek={displayVertrek}
                displayBestemming={displayBestemming}
                getGekozenVoertuigLabel={getGekozenVoertuigLabel}
                voegDagToe={voegDagToe}
                verwijderDag={verwijderDag}
                setActieveDagDetail={setActieveDagDetail}
                genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
                onUpdateDag={handleUpdateDag}
                autoGenereerPlanning={false}
                rexUitgeschakeld={isVoorbeeldReis}
                isVoorbeeldReis={isVoorbeeldReis}
                isOpgeslagenReis={isOpgeslagenReis}
                isSharedMode={isSharedMode}
                shareRole={shareRole}
                generationInfo={generationInfo}
                reisCode={isVoorbeeldReis ? null : (isSharedMode ? sharedToken : eigenReiscode)}
                reisModus={isSharedMode ? 'shared' : 'personal'}
                onSaveReiscode={!isSharedMode && !isVoorbeeldReis ? slaOpReiscode : undefined}
                onDeleteTrip={isReiscodeGeopend && !isVoorbeeldReis && !isSharedMode && eigenReiscode ? verwijderHuidigeReis : undefined}
                samenBanner={isSharedMode ? sharedBanner : null}
              />
            </div>
          </>
        ) : (
          <>
            <div className="w-full px-2 sm:px-4 lg:px-6 mt-6 pb-safe">
              <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#0B7A7B]/30 shadow-md px-5 py-7 sm:px-8 mb-6">
                <h3 className="text-2xl font-extrabold text-[#0B2735] mb-2 text-center">Samen beginnen</h3>
                <p className="text-sm text-[#0B2735]/80 mb-1 text-center">
                  De reis gaat open zodra alle deelnemers hebben gestart. Druk op start en wacht op je reisgenoten.
                </p>
                <p className="text-xs font-bold text-[#0B7A7B] mb-5 text-center">
                  {sharedParticipants.filter((p: any) => p.startedAt).length} van {Math.max(1, sharedParticipants.length)} gestart
                </p>
                {sharedParticipants.filter((p: any) => p.startedAt).length > 0 && (
                  <p className="text-xs font-bold text-[#0B7A7B] mb-2 text-center">
                    Bezig met plannen:{' '}
                    {sharedParticipants
                      .filter((p: any) => p.startedAt)
                      .map((p: any) => p.name || 'Onbekend')
                      .join(', ')}
                  </p>
                )}
                {/* Deelnemer-lijst */}
                {sharedParticipants.map((deelnemer: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 mb-3 px-3 py-2 rounded-lg border-b border-[#E2E8E8]">
                    <div className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xs font-bold">
                      {deelnemer.name?.charAt(0) || '?' }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#0B2735]">{deelnemer.name || 'Onbekend'}</p>
                      {deelnemer.startedAt ? (
                        <p className="text-xs text-[#0B7A7B] font-bold">✓ Gestart {relatieveTijd(deelnemer.startedAt)}</p>
                      ) : (
                        <p className="text-xs text-gray-400">Nog niet gestart</p>
                      )}
                    </div>
                  </div>
                ))}
                {sharedParticipants.length === 0 && (

                    eigenNaam ? (
                      <div className="flex items-center gap-3 mb-3 px-3 py-2 rounded-lg border-b border-[#E2E8E8]">
                        <div className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xs font-bold">
                          {eigenNaam.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-[#0B2735]">{eigenNaam}</p>
                          <p className="text-xs text-gray-400">Online · aanmelden…</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#0B2735]/80">Nog geen deelnemers</p>
                    )
                )}
                {/* Actie-knoppen */}
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={mijnGestart || startBezig || sharedGestart || sharedParticipants.length < 2}
                    aria-busy={startBezig}
                    onClick={() => registreerAanwezigheid(true, false)}
                    className="w-full py-3 rounded-2xl bg-[#0B7A7B] hover:bg-[#0B4455] disabled:opacity-60 text-white font-black text-sm transition cursor-pointer disabled:cursor-default"
                  >
                    {startBezig ? 'Bezig met starten…' : mijnGestart ? '✓ Gestart — wachten op reisgenoten…' : 'Ik ben klaar - start gezamenlijke reis'}
                  </button>
                  {startFout && (
                    <p className="text-xs font-bold text-red-600 text-center" role="alert">{startFout}</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
        </>
      ) : isLoadingShared && sharedTokenFromUrl ? (
        <div className="max-w-md mx-auto py-24 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Gedeelde reis laden…</p>
        </div>
      ) : stap === 'intro' ? (
        /* ENTREE-SCHERM: geen account — kies persoonlijk (gratis) of gedeeld (gratis) */
        <div className="max-w-xl mx-auto px-4 py-10 sm:py-16 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-gray-100 text-center space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-white flex items-center justify-center mx-auto shadow-lg ring-4 ring-[#D6A23A]/30 overflow-hidden">
              <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                RoadXplorer ReX AI Reisplanner
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2735]">
                Jouw roadtrip begint hier
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
                Stel met ReX een reis op maat samen. Ga alleen op pad of plan en deel samen met je reisgenoten.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={startGesprek}
                className="w-full py-4 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Plan voor jezelf</span>
              </button>

              <button
                type="button"
                onClick={() => { initieerShareBetaling(); setSharePayError(null); }}
                className="w-full py-4 px-6 rounded-2xl bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>Plan samen met reisgenoten</span>
              </button>

              <div>
                <p className="text-xs font-bold text-[#0B2735] mb-2">Heb je al een reiscode of deelcode? Voer die dan hier in.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={tokenInput}
                    onChange={(e) => { setTokenInput(e.target.value.replace(/\D/g, '')); setReiscodeFout(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') void openDeelcode(); }}
                    placeholder="12345678"
                    className="flex-1 min-w-0 bg-[#F4F6F7] border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] font-mono tracking-widest text-center"
                  />
                  <button
                    type="button"
                    disabled={tokenInput.length !== 8}
                    onClick={() => void openDeelcode()}
                    className="px-4 py-2.5 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Open
                  </button>
                </div>
                {reiscodeFout && (
                  <p className="mt-2 text-[11px] font-bold text-rose-600">{reiscodeFout}</p>
                )}
                <div className="mt-2 text-center">
                  <button
                    type="button"
                    onClick={() => { setShowHerstel((v) => !v); setHerstelMelding(null); }}
                    className="text-[11px] font-bold text-[#0B7A7B] hover:underline cursor-pointer"
                  >
                    Reiscode kwijt? Stuur hem opnieuw naar mijn e-mail
                  </button>
                </div>
                {showHerstel && (
                  <div className="mt-2 rounded-2xl bg-[#F4F6F7] border border-gray-200 p-3 space-y-2 text-left">
                    <p className="text-[10px] font-bold text-gray-600">Vul het e-mailadres in dat je aan je reis hebt gekoppeld en bevestigd. We sturen je een herstellink.</p>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={herstelEmail}
                        onChange={(e) => setHerstelEmail(e.target.value)}
                        placeholder="naam@voorbeeld.nl"
                        className="flex-1 min-w-0 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                      />
                      <button
                        type="button"
                        disabled={herstelBezig}
                        onClick={() => void stuurHerstelEmail()}
                        className="px-3 py-2 rounded-xl bg-[#0B7A7B] hover:bg-[#0B4455] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {herstelBezig ? 'Bezig…' : 'Stuur'}
                      </button>
                    </div>
                    {herstelMelding && <p className="text-[10px] font-semibold text-[#0B4455]">{herstelMelding}</p>}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-center gap-2 text-[11px] text-gray-500 font-medium">
                <Lock className="w-3.5 h-3.5 text-gray-400" />
                <span>Geen account nodig — je reis wordt bewaard onder een 8-cijferige reiscode.</span>
              </div>
            </div>
          </div>
        </div>
      ) : isDashboardView ? (
        /* REISDASHBOARD WEERGAVE - Responsive: mobile stack, desktop sidebar */
        <>
          <div className="w-full mt-0 pb-safe">
            <ReisDashboard
            profiel={profiel}
            setProfiel={setProfiel}
            setStap={setStap}
            displayVertrek={displayVertrek}
            displayBestemming={displayBestemming}
            getGekozenVoertuigLabel={getGekozenVoertuigLabel}
            voegDagToe={voegDagToe}
            verwijderDag={verwijderDag}
            setActieveDagDetail={setActieveDagDetail}
            genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
            onUpdateDag={handleUpdateDag}
                rexUitgeschakeld={isVoorbeeldReis}
                isVoorbeeldReis={isVoorbeeldReis}
                isOpgeslagenReis={isOpgeslagenReis}
                reisCode={isVoorbeeldReis ? null : (isSharedMode ? sharedToken : eigenReiscode)}
                reisModus={isSharedMode ? 'shared' : 'personal'}
                onSaveReiscode={!isSharedMode && !isVoorbeeldReis ? slaOpReiscode : undefined}
                onDeleteTrip={isReiscodeGeopend && !isVoorbeeldReis && !isSharedMode && eigenReiscode ? verwijderHuidigeReis : undefined}
                samenBanner={isSharedMode ? sharedBanner : null}
          />
        </div>
        </>
      ) : (
        /* CHATWIZARD WEERGAVE - Mobile full screen, desktop grid with sidebar */
        <div className="w-full px-2 sm:px-4 lg:px-6 mt-4 pb-safe">
          <ChatWizard
            berichten={berichten}
            setBerichten={setBerichten}
            onVervangWizardBerichten={vervangWizardBerichten}
            rexTypt={rexTypt}
            setRexTypt={setRexTypt}
            stap={stap}
            setStap={setStap}
              returnToStap={returnToStap}
              setReturnToStap={setReturnToStap}
              profiel={profiel}
              setProfiel={setProfiel}
              genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
              displayVertrek={displayVertrek}
              displayBestemming={displayBestemming}
              generationError={generationError}
              onDeelReis={alleenPlannen ? undefined : () => { setSharePayError(null); initieerShareBetaling(); }}
              skipIntro={false}
            deelcodeWaarde={tokenInput}
            onDeelcodeChange={setTokenInput}
            onDeelcodeOpen={openDeelcode}
            toonDeelcodeInvoer={!alleenPlannen && !isSharedMode && sharedTokenFromUrl === ''}
            sharedToken={sharedToken}
            broadcastKalenderMaand={broadcastKalenderMaand}
            broadcastScroll={broadcastScroll}
            broadcastInteractie={broadcastInteractie}
            visibleMonth={visibleMonth}
            setVisibleMonth={setVisibleMonth}
            eigenNaam={getShareNaam(sharedToken) || ''}
            remoteTyptTekst={remoteTyptTekst}
            rexTyptRemote={rexTyptRemote}
          />
        </div>
      )}

      {/* SHARE MODAL — toon 8-cijferige deelcode om te delen met reisgenoten.
          Hoger dan de naam-modal (z-10000): bij aanmaken eerst de token + deelknoppen. */}
      {showShareModal && (
        <div className="fixed inset-0 z-[10001] bg-[#0B2735]/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-8 max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 text-center space-y-6">
            <Image
              src="/logo.png"
              alt="RoadXplorer logo"
              width={2047}
              height={1228}
              priority
              className="h-16 w-auto mx-auto object-contain"
            />

            <div className="space-y-2">
              <h3 className="text-xl font-extrabold text-[#0B2735]">Je reis is klaar om te delen</h3>
              <p className="text-sm text-gray-600">
                Deel deze 8-cijferige code met je reisgenoten. Zij kunnen deze invullen op de website om jouw reis te bekijken én aan te vullen.
              </p>
            </div>

            <div className="bg-[#F4F6F7] rounded-2xl p-4 border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold text-gray-500 uppercase">Je deelcode</span>
                <button
                  type="button"
                  disabled={!sharedToken}
                  onClick={() => kopieerDeel('code')}
                  className="inline-flex items-center gap-1 text-[10px] text-[#0B7A7B] font-bold hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {gekopieerd === 'code' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {gekopieerd === 'code' ? 'Gekopieerd' : 'Kopieer code'}
                </button>
              </div>
              {sharePayError && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs text-left">
                  {sharePayError}
                </div>
              )}
              <div className="flex justify-center">
                <span className="text-3xl font-black text-[#0B2735] tracking-[0.15em] font-mono">
                  {deelcodeWeergave}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Deel via e-mail of kopieer de code of link hierboven</p>
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                <button
                  type="button"
                  disabled={!sharedToken}
                  onClick={() => kopieerDeel('link')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-[11px] font-bold text-[#0B2735] hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {gekopieerd === 'link' ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A7B]" /> : <Link2 className="w-3.5 h-3.5 text-[#0B7A7B]" />}
                  {gekopieerd === 'link' ? 'Gekopieerd' : 'Kopieer link'}
                </button>
                <button
                  type="button"
                  disabled={!sharedToken}
                  onClick={() => setToonMailPaneel((t) => !t)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-[11px] font-bold text-[#0B2735] hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Mail className="w-3.5 h-3.5 text-[#0B7A7B]" />
                  Uitnodigen per e-mail
                </button>
              </div>

              {toonMailPaneel && (
                <div className="mt-4 pt-3 border-t border-gray-200 text-left space-y-2">
                  <label htmlFor="deel-mail-invoer" className="text-xs font-bold text-[#0B2735]">
                    E-mailadres(sen) van je reisgenoten
                  </label>
                  {mailInvoer.map((email, i) => (
                    <input
                      key={i}
                      id={`deel-mail-invoer-${i}`}
                      type="email"
                      value={email}
                      onChange={(e) => {
                        const next = [...mailInvoer];
                        next[i] = e.target.value;
                        setMailInvoer(next);
                      }}
                      placeholder={`E-mailadres ${i + 1}`}
                      disabled={mailBezig}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] disabled:opacity-50"
                    />
                  ))}
                  <p className="text-[10px] text-gray-400">
                    Maximaal 5 adressen, één per invoerveld. Je code en link staan in de uitnodiging.
                  </p>
                  <button
                    type="button"
                    disabled={!sharedToken || mailBezig || !mailInvoer.some((e) => e.trim())}
                    onClick={verstuurUitnodigingen}
                    className="w-full py-2.5 rounded-xl bg-[#0B7A7B] hover:bg-[#0B4455] text-white text-xs font-black transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {mailBezig ? 'Versturen…' : 'Verstuur uitnodiging'}
                  </button>
                  {mailMelding && (
                    <p className={`text-[11px] font-bold rounded-xl px-3 py-2 ${mailMelding.type === 'ok' ? 'bg-[#0B7A7B]/10 text-[#0B7A7B]' : 'bg-red-50 text-red-700'}`}>
                      {mailMelding.tekst}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <button
                type="button"
                disabled={!sharedToken}
                onClick={handleNativeDelen}
                className="w-full py-3.5 rounded-2xl bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Share2 className="w-4 h-4" />
                <span>Deel deze reis</span>
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!sharedToken}
                  onClick={gaNaarLobbyVanuitShareModal}
                  className="py-3 rounded-2xl bg-[#0B7A7B] hover:bg-[#0B4455] text-white font-bold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Ga naar lobby
                </button>
                <button
                  type="button"
                  onClick={sluitShareModal}
                  className="py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-[#0B2735] font-bold text-sm transition"
                >
                  Sluiten
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NAAM MODAL — eenmalig vragen wat je naam is, zodat reisgenoten je wijzigingen herkennen */}
      {showNaamModal && (
        <div className="fixed inset-0 z-[10000] bg-[#0B2735]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-gray-100 text-center space-y-4">
            <h3 className="text-lg font-extrabold text-[#0B2735]">Wat is je naam?</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Je naam verschijnt bij je wijzigingen in de activiteitenlijst, zodat je reisgenoten zien wie wat aanpaste. Optioneel — zonder naam sta je als 'Reisgenoot'.
            </p>
            <input
              type="text"
              maxLength={40}
              value={naamInput}
              onChange={(e) => setNaamInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { bevestigDeelNaam(); } }}
              placeholder="Bijv. Sanne"
              className="w-full bg-[#F4F6F7] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
            />
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => setShowNaamModal(false)}
                className="flex-1 py-3 sm:py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#0B2735] font-bold text-sm transition cursor-pointer"
              >
                Overslaan
              </button>
              <button
                type="button"
                onClick={bevestigDeelNaam}
                className="flex-1 py-3 sm:py-2.5 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold text-sm transition cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIVE-MELDING — rechtsboven onder de header (zelfde lichte kaartstijl als de chat-popup), zodat hij geen knoppen/onderbalk onderaan bedekt */}
      {externeMelding && (
        <div className="fixed top-24 right-3 sm:right-4 z-[9999] w-[calc(100%-1.5rem)] max-w-sm animate-in slide-in-from-top-4 fade-in duration-200" role="status" aria-live="polite">
          <div className="flex items-start gap-3 bg-white text-[#0B2735] rounded-2xl shadow-2xl px-4 py-3 border border-[#0B7A7B]/25">
            <span className="mt-0.5 w-2.5 h-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-snug">
                {externeMelding.by === 'Reisgenoot' ? 'Een reisgenoot' : externeMelding.by} heeft iets aangepast
                {externeMelding.changes.length > 0 ? `: ${externeMelding.changes.join(', ')}` : ''}
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">{relatieveTijd(externeMelding.at)} — de planning is automatisch bijgewerkt</p>
            </div>
            <button
              type="button"
              onClick={() => setExterneMelding(null)}
              aria-label="Melding sluiten"
              className="shrink-0 text-gray-400 hover:text-gray-600 text-sm leading-none px-1 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* CHAT MET REISGENOTEN — zwevende knop + uitklapbaar paneel in gedeelde modus */}
      {isSharedMode && sharedToken && (
        <DeelChat
          berichten={chatBerichten}
          eigenNaam={getShareNaam(sharedToken) || ''}
          relatieveTijd={relatieveTijd}
          onVerstuur={verstuurChatBericht}
          sharedToken={sharedToken}
          belEnabled={bellenAan ?? true}
          belActiefNaam={belActief?.naam ?? null}
          onBelAfwijzen={() => setBelActief(null)}
        />
      )}

      <PrivacyConsentBanner
        forceShow={privacyPopupShown}
        onConsentChange={(given) => {
          setPrivacyPopupShown(false);
          if (!given) return;
          if (stap === 'genereren_klaar') {
            // Toestemming gegeven tijdens de generatiestap: ga verder met
            // bevestigen/genereren in plaats van terug te vallen naar de wizard.
            void genereerVolledigeDagPlanning();
          } else if (stap === 'intro') {
            setStap('gezelschap');
          }
        }}
      />

    </div>
  );
}