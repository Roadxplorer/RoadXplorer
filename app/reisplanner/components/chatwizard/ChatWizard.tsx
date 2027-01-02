'use client';

import React, { useRef, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { broadcastTypt } from '@/lib/realtime-reisplannen';
import type { JourneyData, JourneyEditSection } from '../rex-live-journey';
import { fetchDestinationImage } from '../destination-images';
import {
  meerlandenWaarschuwingen,
  controleerLandenCombinatie,
  kanLandToevoegen,
  landReisgebied,
  heeftEchtTeWeinigNachten,
} from '@/lib/landgrenzen';
import DeelcodePaneel from './DeelcodePaneel';
import ChatVenster from './ChatVenster';
import StapShell from './StapShell';
import Toasts from './Toasts';
import GezelschapStap from './steps/GezelschapStap';
import ReisstijlStap from './steps/ReisstijlStap';
import BestemmingStap from './steps/BestemmingStap';
import ReistempoStap from './steps/ReistempoStap';
import TempoBudgetStap from './steps/TempoBudgetStap';
import VoertuigKeuzeStap from './steps/VoertuigKeuzeStap';
import VoertuigDetailsStap from './steps/VoertuigDetailsStap';
import GenereerStap from './steps/GenereerStap';
import DossierKolom from './DossierKolom';

const DatumsStap = dynamic(() => import('./steps/DatumsStap'), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-2xl bg-gray-100" />,
});
const ReviewModal = dynamic(() => import('./ReviewModal'), { ssr: false });
import { buildJourneyPreview } from './journey-preview';
import { buildReviewSummary } from './review';
import { bevestigKnopClass } from './style-utils';

const EUROPA_RIJ_LANDEN = new Set([
  'NL', 'BE', 'DE', 'FR', 'AT', 'CH', 'IT', 'ES', 'PT', 'DK', 'NO', 'SE', 'FI',
  'PL', 'CZ', 'HR', 'SI', 'SK', 'HU', 'RO', 'BG', 'GR', 'EE', 'LV', 'LT', 'IE',
  'GB', 'IS', 'LU', 'MT', 'CY', 'LI', 'AD', 'MC', 'SM', 'VA', 'BA', 'RS', 'ME',
  'MK', 'AL', 'XK', 'MD', 'UA', 'BY', 'TR', 'MA',
]);
import {
  ANDERE_ACCOMMODATIE_LABELS,
  WORLD_DESTINATIONS,
  STAPPEN_LIJST,
  interessesVoorSfeer,
} from './constants';
import {
  normaleerAndereAccommodaties,
  normaleerCampingDagen,
  geocodeLocatie,
} from './helpers';
import type { ChatWizardProps, CampingStrategie, AndereAccommodatieType } from './types';
import { Sparkles, AlertTriangle } from 'lucide-react';

// Houdt per gedeelde reis/sessie bij of de ReX-intro al gestart/klaar is.
// Zo kan een pen-overname (of remount) de intro nooit opnieuw afspelen, terwijl
// React StrictMode in dev de animatie wel netjes opnieuw kan starten.
const introGestartPerSessie = new globalThis.Map<string, 'bezig' | 'klaar'>();






export default function ChatWizard({
  berichten,
  setBerichten,
  onVervangWizardBerichten,
  rexTypt,
  setRexTypt,
  stap,
  setStap,
  returnToStap,
  setReturnToStap,
  profiel,
  setProfiel,
  genereerVolledigeDagPlanning,
  displayVertrek,
  displayBestemming,
  onDeelReis,
  deelcodeWaarde,
  onDeelcodeChange,
  onDeelcodeOpen,
  toonDeelcodeInvoer,
  skipIntro,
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
  broadcastInteractie,
  visibleMonth,
  setVisibleMonth,
  eigenNaam,
  remoteTyptTekst,
  rexTyptRemote,
}: ChatWizardProps) {
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const stapRef = useRef(stap);
  stapRef.current = stap;
  const berichtenRef = useRef<any[]>(berichten);
  berichtenRef.current = berichten;
  const negeerStapGrensRef = useRef(false);
  const laatsteGrensStapRef = useRef<string | null>(null);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [isPlanningGenereren, setIsPlanningGenereren] = useState(false);
  const [generatieVoortgang, setGeneratieVoortgang] = useState('');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const reviewHeropenenRef = useRef(false);
  const directNaarReviewRef = useRef(false);
  const tempoBevestigdRef = useRef(false);
  const [tempoWachtOpRex, setTempoWachtOpRex] = useState(false);
  const [toonInteresseWaarschuwing, setToonInteresseWaarschuwing] = useState(false);
  const interesseWaarschuwingAkkoordRef = useRef(false);
  const reistempoBevestigdRef = useRef(false);
  const [reistempoWachtOpRex, setReistempoWachtOpRex] = useState(false);
  useEffect(() => {
    if (stap === 'tempo_budget') {
      tempoBevestigdRef.current = false;
      setTempoWachtOpRex(false);
      setToonInteresseWaarschuwing(false);
      interesseWaarschuwingAkkoordRef.current = false;
    }
    if (stap === 'reistempo') {
      reistempoBevestigdRef.current = false;
      setReistempoWachtOpRex(false);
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
  // ----- State, refs en gedeelde sessie -----
  // Het fullscreen "live reisverslag" (ReXLiveJourney) verschijnt pas zodra
  // iedereen heeft bevestigd en de generatie echt loopt (status 'generating').
  const isFeitelijkAanHetGenereren = Boolean(isPlanningGenereren || (isSharedMode && generationInfo?.status === 'generating'));
  const toonGeneratieScherm = Boolean(isFeitelijkAanHetGenereren || generationError);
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
  const campingStrategie: CampingStrategie | undefined = campingStrategieRaw === 'alles' || campingStrategieRaw === 'mix' || campingStrategieRaw === 'afwisselend' || campingStrategieRaw === 'geen'
    ? campingStrategieRaw
    : undefined;
  const overnachtingsDagen = Math.max(1, (Number((profiel as any).totaalNachten) || 7) - 1);
  const andereAccommodaties = normaleerAndereAccommodaties((profiel as any).andereAccommodaties);
  const campingSpecifiekeDagen = normaleerCampingDagen((profiel as any).campingSpecifiekeDagen, overnachtingsDagen);

  const kiesCampingStrategie = (strategie: CampingStrategie) => {
    setProfiel((p: any) => ({
      ...p,
      campingStrategie: strategie,
      campingOvernachtingen: strategie !== 'geen',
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
            ...(strategie === 'geen' ? { campingSpecifiekeDagen: [] } : {}),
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
  // Populaire keuzes zijn uitsluitend bestemmingen van reizen die in de
  // laatste 30 dagen zijn opgeslagen; geen statische fallback.
  const [populaireLanden, setPopulaireLanden] = useState<string[]>([]);
  const [populaireLandenGeladen, setPopulaireLandenGeladen] = useState(false);
  const [countryImages, setCountryImages] = useState<Record<string, string>>({});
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

  const [geocodeBestemming, setGeocodeBestemming] = useState<{
    query: string;
    coords: [number, number];
    countryCode?: string;
  } | null>(null);
  const [geocodeReisStart, setGeocodeReisStart] = useState<{
    query: string;
    coords: [number, number];
    countryCode?: string;
  } | null>(null);
  const [vertrekWaarschuwingGesloten, setVertrekWaarschuwingGesloten] = useState<string | null>(null);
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
  const vertrekLandCode = geocodeReisStart && geocodeReisStart.query === startpuntQuery
    ? geocodeReisStart.countryCode
    : undefined;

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

  const bestemmingBuitenRijgebied = React.useMemo(() => {
    const namen = meerlandenLijst.length > 0 ? meerlandenLijst : (bestemmingLabel ? [bestemmingLabel] : []);
    const viaNaam = namen.some((naam) => {
      const land = WORLD_DESTINATIONS.find((item) => item.naam.toLowerCase() === naam.trim().toLowerCase());
      if (land) return land.regio !== 'Europa';
      const gebied = landReisgebied(naam);
      if (gebied) return gebied.id !== 'europa';
      return false;
    });
    if (viaNaam) return true;
    const code = geocodeBestemming && geocodeBestemming.query === bestemmingQuery
      ? geocodeBestemming.countryCode
      : undefined;
    return Boolean(code && !EUROPA_RIJ_LANDEN.has(code));
  }, [meerlandenLijst, bestemmingLabel, geocodeBestemming, bestemmingQuery]);

  const vertrekBuitenRijgebied = Boolean(vertrekLandCode && !EUROPA_RIJ_LANDEN.has(vertrekLandCode));
  const bestemmingBekendVoorWaarschuwing = meerlandenLijst.length > 0
    || Boolean(bestemmingLabel)
    || Boolean(bestemmingCoords);
  const vertrekWaarschuwingSleutel = `${startpuntQuery}|${meerlandenLijst.join(',') || bestemmingQuery}`;
  const toonVertrekWaarschuwing = Boolean(
    reisStijl !== 'fly_drive'
    && vertrekLandCode
    && bestemmingBekendVoorWaarschuwing
    && (vertrekBuitenRijgebied || bestemmingBuitenRijgebied)
    && vertrekWaarschuwingGesloten !== vertrekWaarschuwingSleutel
  );
  const vertrekWaarschuwingNaam = startpuntQuery || displayVertrek || 'jullie vertrekpunt';
  const bestemmingWaarschuwingNaam = meerlandenLijst.length > 0
    ? meerlandenLijst.join(', ')
    : (bestemmingLabel || bestemmingQuery || displayBestemming || 'de bestemming');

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
      geocodeLocatie(startpuntQuery, reisStijl === 'fly_drive').then(async (coords) => {
        const gevonden = coords || await geocodeLocatie(startpuntQuery, true);
        if (!cancelled && gevonden) {
          setGeocodeReisStart({
            query: startpuntQuery,
            coords: [gevonden.lng, gevonden.lat],
            countryCode: gevonden.countryCode,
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
  // Tijdens actieve generatie mag een oude planning geen route/afstand tonen:
  // gebruik dan alleen vertrekpunt en bestemming als directe preview.
  const journeyData = React.useMemo<JourneyData>(() => {
    const profielVoorJourney = isFeitelijkAanHetGenereren
      ? { ...profiel, dagPlanningsLijst: [], interessanteBezienswaardighedenKaart: [] }
      : profiel;
    return buildJourneyPreview({
      profiel: profielVoorJourney,
      bestemmingCoords,
      reisStartCoords,
      displayBestemming,
      displayVertrek,
      countryImages,
      reisStijl,
      bestemmingLabel,
      eindpuntQuery,
      startpuntQuery,
      meerlandenLijst,
    });
  }, [profiel, isFeitelijkAanHetGenereren, bestemmingCoords, reisStartCoords, displayBestemming, displayVertrek, countryImages, reisStijl, bestemmingLabel, eindpuntQuery, startpuntQuery, meerlandenLijst]);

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
      pace: 'reistempo',
      vehicle: reisStijl === 'fly_drive'
        ? 'genereren_klaar'
        : ((profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') ? 'voertuig_keuze' : 'voertuig_details'),
      preferences: 'tempo_budget',
      routeStyle: 'reistempo',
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

  // Populaire keuzes = de meest opgeslagen bestemmingen van de laatste 30 dagen.
  useEffect(() => {
    let actief = true;
    (async () => {
      try {
        const res = await fetch('/api/populaire-reizen?limit=12');
        const data = await res.json();
        if (!actief) return;
        if (!data?.success || !Array.isArray(data.reizen)) {
          setPopulaireLanden([]);
          setPopulaireLandenGeladen(true);
          return;
        }
        const namen = WORLD_DESTINATIONS.map((d) => d.naam);
        const gekozen = data.reizen
          .map((r: any) => {
            const land = String(r?.land || '').trim();
            return namen.find((n) => n.toLowerCase() === land.toLowerCase());
          })
          .filter((n: string | undefined): n is string => Boolean(n));
        setPopulaireLanden(Array.from(new Set(gekozen)));
        setPopulaireLandenGeladen(true);
      } catch {
        if (!actief) return;
        setPopulaireLanden([]);
        setPopulaireLandenGeladen(true);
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

  const gebruikersNaam = (eigenNaam && eigenNaam.trim() !== '' && eigenNaam !== 'Reiziger'
    ? eigenNaam
    : (profiel.username && profiel.username.trim() !== '' && profiel.username !== 'Reiziger' ? profiel.username : '')
  ).trim();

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
    // De intro is nu lokaal aan het typen (bijv. door een tussentijdse
    // berichten-update zoals een stapgrens): niet voortijdig als voltooid
    // markeren.
    if (typeBerichtRef.current?.isIntro) return;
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

  const isStapGrensBericht = (m: any): boolean => m?.soort === 'stap_grens';

  const isWizardStap = (waarde: string): boolean => STAPPEN_LIJST.some((s) => s.id === waarde);

  const maakStapGrens = (doelStap: string) => ({
    id: `stapgrens-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    afzender: 'rex' as const,
    tekst: '',
    tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
    soort: 'stap_grens' as const,
    stap: doelStap,
  });

  const knipTotStapGrens = (lijst: any[], doelStap: string): any[] | null => {
    for (let i = lijst.length - 1; i >= 0; i -= 1) {
      const m = lijst[i];
      if (isStapGrensBericht(m) && m?.stap === doelStap) {
        return lijst.slice(0, i + 1);
      }
    }
    return null;
  };

  const markeerStapGrens = (doelStap: string) => {
    if (!isWizardStap(doelStap)) return;
    const grens = maakStapGrens(doelStap);
    berichtenRef.current = [...berichtenRef.current, grens];
    setBerichten((prev) => {
      if (prev.some((m: any) => m?.id === grens.id)) return prev;
      return [...prev, grens];
    });
  };

  useEffect(() => {
    const huidigeStap = stap;
    const vorigeStap = laatsteGrensStapRef.current;
    laatsteGrensStapRef.current = huidigeStap;
    if (!isWizardStap(huidigeStap)) return;
    if (negeerStapGrensRef.current) {
      negeerStapGrensRef.current = false;
      return;
    }
    if (isSharedMode && !isPenHolder) return;
    if (vorigeStap === huidigeStap) return;
    markeerStapGrens(huidigeStap);
  }, [stap, isSharedMode, isPenHolder]);

  const normaliseerBerichtVoorDedupe = (waarde: string) => {
    let s = String(waarde || '');
    // Namen in ReX-antwoorden (bijv. "Perfect Roel!") verschillen per client;
    // voor dedupe moeten ze tot dezelfde sleutel herleiden.
    s = s.replace(/,\s*[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!');
    s = s.replace(/\s[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!');
    return s.replace(/\s+/g, ' ').trim().toLowerCase();
  };

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => {
      // Voorkom dubbele identieke berichten (bijv. lokale afronding + server-sync).
      const genormaliseerd = normaliseerBerichtVoorDedupe(tekst);
      if (prev.some((m: any) => {
        if (isStapGrensBericht(m)) return false;
        if (m?.afzender !== afzender) return false;
        const bestaand = String(m?.tekst || '');
        if (afzender === 'gebruiker') {
          return bestaand.replace(/\s+/g, ' ').trim().toLowerCase() === genormaliseerd;
        }
        return normaliseerBerichtVoorDedupe(bestaand) === genormaliseerd;
      })) {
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

  const zendTyptUit = () => {
    if (isSharedMode && sharedToken) {
      void broadcastTypt(sharedToken, false);
    }
  };

  // Annuleer een lopende typanimatie zonder het hangende bericht te committen
  // en zonder een nog geplande vervolgstap toe te passen. Gebruikt bij
  // teruggaan: de verlaten tak mag geen oud bericht of oude stap achterlaten.
  const annuleerTypAnimatie = () => {
    const pending = typeBerichtRef.current;
    if (typingIntervalRef.current) {
      clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
    if (stapOpenTimerRef.current) {
      clearTimeout(stapOpenTimerRef.current);
      stapOpenTimerRef.current = null;
    }
    typeBerichtRef.current = null;
    setRexTypt(false);
    setGebezigdeTekst('');
    if (pending && !pending.isIntro && isSharedMode && sharedToken) {
      zendTyptUit();
    }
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
      ? Math.min(6500, Math.max(2200, volledigeTekst.length * 40))
      : Math.min(4200, Math.max(1100, volledigeTekst.length * 22));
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
    if (huidige === 'tempo_budget' && reisStijl === 'fly_drive') return 'voertuig_keuze';
    if (huidige === 'reisstijl') return 'gezelschap';
    if (huidige === 'datums') return 'reisstijl';
    if (huidige === 'voertuig_keuze') return 'datums';
    if (huidige === 'voertuig_details') return 'voertuig_keuze';
    if (huidige === 'reistempo') {
      const vt = profiel.voertuigType;
      const heeftDetails = vt === 'eigen_camper' || vt === 'eigen_caravan';
      return heeftDetails ? 'voertuig_details' : 'voertuig_keuze';
    }
    if (huidige === 'tempo_budget') return 'reistempo';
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
    if (doel === 'reistempo') {
      return 'Jullie reistempo en rijtijden staan vast. Willen jullie dit nog aanpassen?';
    }
    if (doel === 'tempo_budget') {
      return 'Jullie sfeer, interesses en overnachtingen zijn bijna rond. Willen jullie hier nog iets aan aanpassen?';
    }
    if (doel === 'genereren_klaar') {
      return 'Jullie wensen zijn compleet. Kijk de laatste controle na of pas iets aan.';
    }
    return 'Laten we de vorige keuze nog eens bekijken.';
  };

  const gaNaarVorigeVraag = () => {
    const huidigeStap = stapRef.current;
    const vorige = vorigeStapVoor(huidigeStap);
    if (!vorige) return;
    annuleerTypAnimatie();
    directNaarReviewRef.current = false;
    reviewHeropenenRef.current = false;
    const afgeknipt = knipTotStapGrens(berichtenRef.current, vorige);
    if (afgeknipt) {
      berichtenRef.current = afgeknipt;
      if (onVervangWizardBerichten) {
        void onVervangWizardBerichten(afgeknipt);
      } else {
        setBerichten(afgeknipt);
      }
    }
    stapRef.current = vorige;
    negeerStapGrensRef.current = true;
    setStap(vorige);
    startTypeAnimatie(vraagTekstVoorStap(vorige));
    if (isPenHolder && sharedToken && broadcastInteractie) {
      broadcastInteractie(sharedToken, 'stap_wijziging', { stap: vorige, by: eigenNaam || penHolderNaam || null });
    }
  };

  // ----- Chat, typanimatie en stapovergangen -----
  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    // Eerst een eventueel nog lopend ReX-bericht afronden, zodat de volgorde
    // (ReX eerder, dan deze gebruikerskeuze, dan het nieuwe antwoord) klopt.
    if (typingIntervalRef.current || typeBerichtRef.current) finaliseerTypAnimatie();
    voegBerichtToe('gebruiker', gebruikersTekst);
    const antwoord = String(rexAntwoord || '').trim();
    if (!antwoord) {
      console.error('ReX-antwoord ontbreekt voor stap:', stapRef.current);
      startTypeAnimatie('Top! Ik ga verder met de volgende stap.', volgendeStap);
      return;
    }
    startTypeAnimatie(antwoord, volgendeStap);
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

  // ----- Stapbevestigingen en validatie -----
  const handleBevestigGezelschap = () => {
    if (!profiel.gezelschap) {
      showToast('Kies eerst met wie je op avontuur gaat.');
      return;
    }
    if ((profiel.gezelschap !== 'Solo' && profiel.gezelschap !== 'Stel') && (!profiel.aantalPersonen || profiel.aantalPersonen < 1)) {
      showToast('Voer het aantal volwassenen in.');
      return;
    }
    const gezelschap = profiel.gezelschap || 'Stel';
    const aantalVolwassenen = gezelschap === 'Solo' ? 1 : (profiel.aantalPersonen || 2);
    const aantalKinderen = gezelschap === 'Solo' ? 0 : (profiel.aantalKinderen || 0);
    const totaalPers = aantalVolwassenen + aantalKinderen;
    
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
    
    const bevestigdGezelschap = {
      ...profiel,
      aantalPersonen: aantalVolwassenen,
      aantalKinderen,
    };
    void gaVerderNaBevestiging('gezelschap', bevestigdGezelschap, () => reageerLokaal(
      gezelschap === 'Solo'
        ? `Solo${profiel.huisdierenMee ? ' 🐾' : ''}`
        : `${gezelschap}: ${aantalVolwassenen} volwassenen${aantalKinderen ? `, ${aantalKinderen} kinderen` : ''}${profiel.huisdierenMee ? ' 🐾' : ''}`,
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
    if (nachten >= 45) {
      rexReactie = `${nachten} nachten — een echte grand tour! Ik bouw een ontspannen route met ruime etappes, mooie campings en volop ruimte voor rustdagen en verborgen plekken.`;
    } else if (nachten >= 21) {
      rexReactie = `${nachten} nachten — heerlijk veel tijd om te reizen. Ik spreid de etappes comfortabel over jullie reis, met ruimte voor natuur, cultuur en genieten onderweg.`;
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
    const aliasNaarNieuw: Record<string, string> = {
      'Natuur & Rust': 'Natuur & rust',
      'Steden & Cultuur': 'Steden & cultuur',
      'Kust & Stranden': 'Kust & stranden',
      'Avontuur & Hikes': 'Avontuur & hikes',
    };
    setProfiel((prev: any) => {
      const huidigeSfeer: string[] = (Array.isArray(prev.sfeer) ? [...prev.sfeer] : [])
        .map((s: string) => aliasNaarNieuw[s] || s);
      let nieuweSfeer: string[];
      if (huidigeSfeer.includes(sfeerId)) {
        nieuweSfeer = huidigeSfeer.filter((s) => s !== sfeerId);
      } else {
        nieuweSfeer = [...huidigeSfeer, sfeerId];
      }
      const toegestaneInteresses = new Set(interessesVoorSfeer(nieuweSfeer));
      const huidigeInteresses: string[] = Array.isArray(prev.specifiekeInteresses) ? prev.specifiekeInteresses : [];
      const nieuweInteresses = nieuweSfeer.length > 0
        ? huidigeInteresses.filter((i: string) => toegestaneInteresses.has(i))
        : huidigeInteresses;
      return { ...prev, sfeer: nieuweSfeer, specifiekeInteresses: nieuweInteresses };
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
        countryCode: routeStart.countryCode,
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
        ...(isFlyDrive ? { reistempo: '', reistempoToepassing: 'beide', tolwegenVoorkeur: '', maxRijUrenHeenreis: 0 } : {}),
      };
      return updates;
    });

    const vertrekLabel = reisStijl === 'fly_drive'
      ? `${profiel.vertrekLocatie} → ${profiel.locatiesZelfde ? profiel.vertrekLocatie : profiel.aankomstLocatie}`
      : profiel.vertrekLocatie || 'Nederland';

    let rexTekst = '';
    if (isMulti) {
      rexTekst = `Wat een ambitieuze rondreis door ${gekozenBestemming}! Ik stippel een aaneengesloten corridor uit met logische grensovergangen en de mooiste doorgaande routes.`;
    } else if (isFlyDrive) {
      rexTekst = `Top! Jullie vliegen naar ${gekozenBestemming} en starten daar de rondreis vanuit ${vertrekLabel}. Ik plan de route, overnachtingen en highlights ter plaatse.`;
    } else {
      rexTekst = `Leuk! Jullie gaan met de camper naar ${gekozenBestemming} vanuit ${vertrekLabel}. Ik zoek de mooiste route en tussenstops voor jullie uit.`;
    }

    const gesprekstitel = reisStijl === 'fly_drive'
      ? `Rondreis ${vertrekLabel} door ${gekozenBestemming}`
      : `Naar ${gekozenBestemming} vanuit ${vertrekLabel}`;
    const volgendProfiel = {
      ...profiel,
      bestemming: profiel.bestemming && profiel.bestemming.trim().length > 0 ? profiel.bestemming : (profiel.multiCountryLijst?.length > 0 ? profiel.multiCountryLijst.join(', ') : landVanEindpunt || 'Noorwegen'),
      reisStijl,
      multiCountryLijst: profiel.multiCountryLijst && profiel.multiCountryLijst.length > 0 ? profiel.multiCountryLijst : (landVanEindpunt ? [landVanEindpunt] : []),
      ...(isFlyDrive ? { reistempo: '', reistempoToepassing: 'beide', tolwegenVoorkeur: '', maxRijUrenHeenreis: 0 } : {}),
      ...(vertrekCoords ? { vertrekLat: vertrekCoords.lat, vertrekLng: vertrekCoords.lng } : {}),
    };
    await gaVerderNaBevestiging('bestemming_sfeer', volgendProfiel, () => reageerLokaal(
      gesprekstitel,
      rexTekst,
      volgendeStapNaBevestiging('datums')
    ));
    } catch (fout) {
      console.error('Bevestigen bestemming mislukt:', fout);
      // Bevestiging mislukt (bijv. geocoding): gebruiker kan opnieuw bevestigen.
    } finally {
      bestemmingBezigRef.current = false;
      setBestemmingBezig(false);
    }
  };

  const handleBevestigReistempo = () => {
    if (reistempoBevestigdRef.current) return;
    if (!profiel.reistempo) {
      showToast('Kies eerst jullie reistempo.');
      return;
    }
    const toegestaneToepassingen = ['beide', 'heen', 'terug'];
    const toepassing = toegestaneToepassingen.includes(String(profiel.reistempoToepassing || ''))
      ? String(profiel.reistempoToepassing)
      : 'beide';
    if (profiel.reistempo === 'reis_is_de_vakantie' && !toegestaneToepassingen.includes(toepassing)) {
      showToast('Kies waarop het reistempo moet worden toegepast.');
      return;
    }
    const isFlyDriveReis = reisStijl === 'fly_drive';
    const rijHeen = Number(profiel.maxRijUrenHeenreis) || 0;
    const rijLokaal = Number(profiel.maxRijUrenOpBestemming) || 0;
    if (!isFlyDriveReis && !(rijHeen > 0)) {
      showToast('Vul de maximale rijtijd op de heen-/terugreis (doorreis) in.');
      return;
    }
    if (!(rijLokaal > 0)) {
      showToast('Vul de maximale rijtijd per dag op de bestemming in.');
      return;
    }
    if (!isFlyDriveReis && !profiel.tolwegenVoorkeur) {
      showToast('Kies hoe jullie met tolwegen en vignetten omgaan.');
      return;
    }
    const tempoLabels: Record<string, string> = {
      snel_op_bestemming: 'Snel op bestemming',
      leuke_tussenstops: 'Leuke tussenstops',
      reis_is_de_vakantie: 'De reis is de vakantie',
    };
    const toepassingLabels: Record<string, string> = {
      beide: 'heen- en terugreis',
      heen: 'alleen heenreis',
      terug: 'alleen terugreis',
    };
    const tempLabel = tempoLabels[String(profiel.reistempo)] || 'Reistempo';
    const toepassingTekst = profiel.reistempo === 'reis_is_de_vakantie'
      ? ` (${toepassingLabels[toepassing]})`
      : '';
    const rijtijdTekst = isFlyDriveReis
      ? `max ${rijLokaal}u per dag op locatie`
      : `doorreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag, tol/vignet: ${profiel.tolwegenVoorkeur}`;
    const bevestigdProfiel = {
      ...profiel,
      reistempoToepassing: profiel.reistempo === 'reis_is_de_vakantie' ? toepassing : 'beide',
    };
    reistempoBevestigdRef.current = true;
    setReistempoWachtOpRex(true);
    void gaVerderNaBevestiging('reistempo', bevestigdProfiel, () => reageerLokaal(
      `Reistempo: ${tempLabel}${toepassingTekst} | ${rijtijdTekst}`,
      `Top! Jullie reistempo staat op “${tempLabel}”${toepassingTekst}. ${profiel.reistempo === 'snel_op_bestemming'
        ? 'Ik plan de doorreisdagen efficiënt zonder omwegen en kies overnachtingen dicht bij de snelweg.'
        : profiel.reistempo === 'leuke_tussenstops'
          ? 'Ik reserveer onderweg 1 à 2 uur voor een hoogwaardige tussenstop of mooi stadje binnen 30–60 minuten omrijden.'
          : 'Ik behandel de gekozen doorreisdagen als vakantiedagen met kortere etappes, mooie routes en highlights.'} Kies nu jullie sfeer, interesses en overnachtingen:`,
      volgendeStapNaBevestiging('tempo_budget')
    ));
  };

  const handleBevestigTempoBudget = () => {
    if (tempoBevestigdRef.current) return;
    const sfeerArr = Array.isArray(profiel.sfeer) && profiel.sfeer.length ? profiel.sfeer : [];
    if (sfeerArr.length === 0) {
      showToast('Kies eerst de sfeer van jullie reis.');
      return;
    }
    if (!profiel.reisritme) {
      showToast('Kies jullie reisritme.');
      return;
    }
    if (!campingStrategie) {
      showToast('Kies hoe jullie willen overnachten: alle nachten op een camping, een mix, afwisselen of geen campings.');
      return;
    }
    if (campingStrategie !== 'geen' && !['Budget', 'Comfort'].includes(String(profiel.budgetNiveau || ''))) {
      showToast('Kies het campingcomfort & dagbudget (Budget of Comfort).');
      return;
    }
    if ((campingStrategie === 'mix' || campingStrategie === 'afwisselend') && andereAccommodaties.length === 0) {
      showToast('Kies minimaal één andere accommodatie: Hotels, B&B of Vakantiehuizen.');
      return;
    }
    if ((campingStrategie === 'mix' || campingStrategie === 'afwisselend') && !profiel.hotelComfortNiveau) {
      showToast('Kies het comfort & dagbudget voor de andere accommodaties.');
      return;
    }
    if (campingStrategie === 'geen' && andereAccommodaties.length > 0 && !profiel.hotelComfortNiveau) {
      showToast('Kies het comfort & dagbudget voor de gekozen andere accommodaties.');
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
    const heeftInteresses = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length > 0;
    const heeftBezienswaardigheden = typeof profiel.specifiekeWensen === 'string' && profiel.specifiekeWensen.trim().length > 0;
    if (!heeftInteresses && !heeftBezienswaardigheden && !interesseWaarschuwingAkkoordRef.current) {
      setToonInteresseWaarschuwing(true);
      return;
    }
    const isFlyDriveReis = reisStijl === 'fly_drive';
    if (isFlyDriveReis && !(Number(profiel.maxRijUrenOpBestemming) > 0)) {
      showToast('Vul de maximale rijtijd per dag op de bestemming in.');
      return;
    }
    const rijHeen = isFlyDriveReis ? 0 : (Number(profiel.maxRijUrenHeenreis) || 0);
    const rijLokaal = Number(profiel.maxRijUrenOpBestemming) || 0;
    const sfeer = sfeerArr;
    const interesses = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length ? profiel.specifiekeInteresses : [];
    const strategie: CampingStrategie = campingStrategie;
    const heeftCampings = strategie !== 'geen';
    const andereTypes = strategie === 'alles' ? [] : andereAccommodaties;
    const campingDagen = strategie === 'afwisselend' ? campingSpecifiekeDagen : [];
    const budget = heeftCampings ? (profiel.budgetNiveau || 'Comfort') : '';
    const hotelBudget = andereTypes.length > 0 ? (profiel.hotelComfortNiveau || 'Comfort') : '';
    const andereSamenvatting = andereTypes.map((type) => ANDERE_ACCOMMODATIE_LABELS[type]).join(' & ');
    const overnachtingKort = strategie === 'alles'
      ? `Campings: alle nachten (${budget})`
      : strategie === 'mix'
        ? `Mix: campings (${budget}) + ${andereSamenvatting} (${hotelBudget}), ReX bepaalt de verdeling`
        : strategie === 'afwisselend'
          ? `Afwisselend: campings op dag ${campingDagen.join(', ')} + ${andereSamenvatting} (${hotelBudget})`
          : andereTypes.length > 0
            ? `Geen campings; ${andereSamenvatting} (${hotelBudget})`
            : 'Geen campings of andere overnachtingen';
    const overnachtingRex = strategie === 'alles'
      ? `alle nachten op campings (${budget}-budget)`
      : strategie === 'mix'
        ? `een evenwichtige mix van campings (${budget}-budget) en ${andereSamenvatting} (${hotelBudget}-budget), waarvan ik de verdeling afstem op jullie route`
        : strategie === 'afwisselend'
          ? `afwisselend overnachten: campings op dag ${campingDagen.join(', ')} en ${andereSamenvatting} (${hotelBudget}-budget) op de overige nachten`
          : andereTypes.length > 0
            ? `geen campings, maar overnachten in ${andereSamenvatting} (${hotelBudget}-budget)`
            : 'geen campings en geen andere overnachtingen';
    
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
      campingOvernachtingen: heeftCampings,
      campingSpecifiekeDagen: campingDagen,
      andereAccommodaties: andereTypes,
      hotelOvernachtingen: andereTypes.length > 0,
      hotelComfortNiveau: hotelBudget,
      ...(isFlyDriveReis ? { reistempo: '', reistempoToepassing: 'beide', tolwegenVoorkeur: '', maxRijUrenHeenreis: 0 } : {}),
    };
    tempoBevestigdRef.current = true;
    setTempoWachtOpRex(true);
    void gaVerderNaBevestiging('tempo_budget', bevestigdProfiel, () => reageerLokaal(
      isFlyDriveReis
        ? `Op locatie max ${rijLokaal}u/dag | ${overnachtingKort}${sfeer.length ? ` | ${sfeerSamenvatting}` : ''}`
        : `Heenreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag | ${overnachtingKort}${sfeer.length ? ` | ${sfeerSamenvatting}` : ''}`,
rexReactie,
      volgendeStapNaBevestiging('genereren_klaar')
    ));
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    const isFlyDriveVoertuig = reisStijl === 'fly_drive' && (optie === 'huur_camper' || optie === 'huur_caravan' || optie === 'huur_auto');
    const isHuurCamperOfCaravan = optie === 'huur_camper' || optie === 'huur_caravan';
    const isHuurvoertuigZelfRijden = reisStijl !== 'fly_drive' && (optie === 'huur_camper' || optie === 'huur_caravan');
    const slaHuurVoertuigLabelOp = isFlyDriveVoertuig || isHuurvoertuigZelfRijden;
    const schoneFlyDriveVelden = isFlyDriveVoertuig
      ? { reistempo: '', reistempoToepassing: 'beide', tolwegenVoorkeur: '', maxRijUrenHeenreis: 0 }
      : {};
    setProfiel((p: any) => ({
      ...p,
      voertuigType: optie,
      gekozenHuurVoertuig: undefined,
      camperType: optie === 'eigen_camper' ? p.camperType : '',
      caravanType: optie === 'eigen_caravan' ? p.caravanType : '',
      verwachtLuxeNiveau: isHuurCamperOfCaravan ? p.verwachtLuxeNiveau : '',
      voertuigEigenVoorkeuren: isHuurCamperOfCaravan ? p.voertuigEigenVoorkeuren : '',
      huurVoertuigTerPlekke: slaHuurVoertuigLabelOp ? label : '',
      ...schoneFlyDriveVelden,
    }));
    let rexReactie = '';
    const bestemming = profiel.bestemming || displayBestemming || 'de bestemming';

    if (isFlyDriveVoertuig) {
      const voertuigNaam = optie === 'huur_camper' ? 'camper' : optie === 'huur_caravan' ? 'caravan' : 'auto';
      rexReactie = `Jullie kiezen een ${voertuigNaam} ter plekke bij ${bestemming} — eigen vervoer of gehuurd. Geen lange heenreis: jullie vliegen naar de bestemming en starten daar jullie rondreis. Kies nu jullie sfeer, interesses en overnachtingen:`;
    } else if (isHuurvoertuigZelfRijden) {
      const huurVoertuigNaam = optie === 'huur_caravan' ? 'caravan' : 'camper';
      rexReactie = `Jullie huren een ${huurVoertuigNaam} — top! Kies nu jullie reistempo:`;
    } else if (optie === 'eigen_camper') {
      rexReactie = `Jullie eigen camper — top! Kies hieronder het campertype (buscamper, alkoof, half integraal of integraal). Dan stem ik de route, hoogte- en lengtebeperkingen en campings daarop af:`;
    } else if (optie === 'eigen_caravan') {
      rexReactie = `Eigen caravan, dat geeft veel vrijheid! Kies nu jullie reistempo:`;
    } else {
      rexReactie = `Jullie reizen naar ${bestemming} en regelen ter plekke jullie vervoer. Geen lange heenreis — de rondreis start op locatie. Kies nu jullie reistempo:`;
    }
    
    const isEigenVoertuig = optie === 'eigen_camper' || optie === 'eigen_caravan' || optie === 'eigen_auto';
    const volgendProfiel = {
      ...profiel,
      voertuigType: optie,
      gekozenHuurVoertuig: undefined,
      verwachtLuxeNiveau: isHuurCamperOfCaravan ? profiel.verwachtLuxeNiveau : '',
      voertuigEigenVoorkeuren: isHuurCamperOfCaravan ? profiel.voertuigEigenVoorkeuren : '',
      huurVoertuigTerPlekke: slaHuurVoertuigLabelOp ? label : '',
      ...schoneFlyDriveVelden,
    };
    void gaVerderNaBevestiging('voertuig_keuze', volgendProfiel, () => {
      if (isEigenVoertuig) {
        // Eigen auto heeft geen voertuigdetails-popup of camperlijst nodig.
        if (optie === 'eigen_auto') {
          setStap(volgendeStapNaBevestiging('reistempo'));
          return;
        }
        // Geen ReX-chat ertussen: direct vloeiend doorschuiven naar de
        // voertuigtype-popup (campertype of caravantype).
        setStap(volgendeStapNaBevestiging('voertuig_details'));
        return;
      }
      const standaardVolgendeStap = isFlyDriveVoertuig
        ? 'tempo_budget'
        : (isHuurvoertuigZelfRijden ? 'reistempo' : 'voertuig_details');
      reageerLokaal(label, rexReactie, volgendeStapNaBevestiging(standaardVolgendeStap));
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
    const isCamperOfCaravan = profiel.voertuigType === 'eigen_camper' || profiel.voertuigType === 'eigen_caravan';
    const isCaravan = profiel.voertuigType === 'eigen_caravan';
    const genormaliseerdeMaten = {
      lengteMeter: Number(profiel.lengteMeter) > 0 ? Number(profiel.lengteMeter) : (isCaravan ? 5.0 : 6.0),
      hoogteMeter: Number(profiel.hoogteMeter) > 0 ? Number(profiel.hoogteMeter) : (isCaravan ? 2.6 : 2.8),
      breedteMeter: Number(profiel.breedteMeter) > 0 ? Number(profiel.breedteMeter) : 2.3,
      gewichtKg: Number(profiel.gewichtKg) > 0 ? Number(profiel.gewichtKg) : (isCaravan ? 3500 : 3100),
    };
    if (isCamperOfCaravan) {
      const ruweMaten = [profiel.lengteMeter, profiel.hoogteMeter, profiel.breedteMeter, profiel.gewichtKg];
      if (ruweMaten.some((waarde) => waarde !== undefined && waarde !== null && waarde !== '' && !(Number(waarde) > 0))) {
        showToast('Vul de lengte, hoogte, breedte en het gewicht van jullie voertuig in.');
        return;
      }
    }
    const bevestigdProfiel = isCamperOfCaravan ? { ...profiel, ...genormaliseerdeMaten } : profiel;
    // In gedeelde modus geen persoonsnaam in het gesynchroniseerde ReX-bericht:
    // elke deelnemer genereert lokaal dezelfde stap en zou anders een eigen
    // naamvariant (of dezelfde naam dubbel) in de gedeelde chat zetten.
    const naam = !isSharedMode && gebruikersNaam ? ` ${gebruikersNaam}` : '';
    
    let rexReactie = '';
    if (profiel.voertuigType === 'eigen_caravan') {
      rexReactie = `Perfect${naam}! Ik heb jullie voertuiggegevens opgeslagen en houd rekening met jullie caravantype${profiel.caravanType ? ` ${profiel.caravanType}` : ''} bij de route. Kies nu jullie reistempo:`;
    } else {
      rexReactie = `Perfect${naam}! Ik heb jullie voertuiggegevens opgeslagen en houd rekening met jullie campertype${profiel.camperType ? ` ${profiel.camperType}` : ''} bij de route. Kies nu jullie reistempo:`;
    }
    
    void gaVerderNaBevestiging('voertuig_details', bevestigdProfiel, () => reageerLokaal(
      'Eigen voertuig ingesteld',
      rexReactie,
      volgendeStapNaBevestiging('reistempo')
    ));
  };

  // ----- Review, wijzig-flow en generatie -----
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
      await genereerVolledigeDagPlanning(
        () => setIsPlanningGenereren(true),
        (tekst) => setGeneratieVoortgang(tekst),
      );
    } finally {
      setIsPlanningGenereren(false);
      setGeneratieVoortgang('');
    }
  };

  useEffect(() => {
    if (stap === 'genereren_klaar' && reviewHeropenenRef.current) {
      reviewHeropenenRef.current = false;
      setShowReviewModal(true);
    }
  }, [stap]);

  const {
    reviewNachten,
    reviewGezelschap,
    reviewPeriode,
    reviewVoertuig,
    reviewReistempo,
    reviewSfeerOvernachting,
    reviewBudgetBand,
    reviewBudgetIndicatie,
    reviewBudgetKeuzes,
    reviewVoertuigWaarschuwingen,
    reviewOvernachtingKort,
  } = buildReviewSummary({ profiel, campingStrategie, andereAccommodaties, campingSpecifiekeDagen, reisStijl });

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
          && (campingStrategie === 'geen' || ['Budget', 'Comfort'].includes(String(profiel.budgetNiveau || '')))
          && (campingStrategie === 'alles'
            || (campingStrategie === 'geen'
              ? (andereAccommodaties.length === 0 || Boolean(profiel.hotelComfortNiveau))
              : (andereAccommodaties.length > 0 && Boolean(profiel.hotelComfortNiveau))))
          && (campingStrategie !== 'afwisselend' || (campingSpecifiekeDagen.length > 0 && campingSpecifiekeDagen.length < overnachtingsDagen)) ? 1 : 0,
        profiel.gekozenRouteOptie ? 1 : 0,
        profiel.specifiekeWensen?.trim() ? 1 : 0,
      ].reduce((a, b) => a + b, 0) / 6 * 100
    );

  // Stepper stappen indicator
  // Werkelijke wizardvolgorde (7 stappen): gezelschap ? reisstijl/bestemming ?
  // datums ? voertuigkeuze ? voertuigdetails ? sfeer/tempo ? genereren.



  // Step-specific "what ReX is thinking" labels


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
      if (isStapGrensBericht(m)) continue;
      const afzender = m?.afzender || 'rex';
      const ruweTekst = String(m?.tekst || '');
      const tekstSleutel = afzender === 'gebruiker'
        ? ruweTekst.replace(/\s+/g, ' ').trim().toLowerCase()
        : normaliseerBerichtVoorDedupe(ruweTekst);
      const sleutel = `${afzender}|${tekstSleutel}`;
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

  // ----- Render: chat + wizard links, live dossier rechts -----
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

        <DeelcodePaneel
          onDeelReis={onDeelReis}
          deelcodeWaarde={deelcodeWaarde}
          onDeelcodeChange={onDeelcodeChange}
          onDeelcodeOpen={onDeelcodeOpen}
          toonDeelcodeInvoer={toonDeelcodeInvoer}
        />

        <ChatVenster
          chatContainerRef={chatContainerRef}
          zichtbareBerichten={zichtbareBerichten}
          gebruikersNaam={gebruikersNaam}
          rexTypt={rexTypt}
          gebezigdeTekst={gebezigdeTekst}
          remoteTyptTekst={remoteTyptTekst}
          isSharedMode={isSharedMode}
          rexTyptRemote={rexTyptRemote}
          penHolderTypt={penHolderTypt}
        />

        {/* INTERACTIEVE STAP FORMULIEREN — bij de intro pas tonen na ReX' welkom */}
        {stap !== 'intro' && (stap !== 'gezelschap' || introVoltooid) && (
          <StapShell
            stap={stap}
            vorigeStap={vorigeStapVoor(stap)}
            onVorige={gaNaarVorigeVraag}
            isSharedMode={isSharedMode}
            stapBevestigingen={stapBevestigingen}
            isPenHolder={isPenHolder}
            shareRole={shareRole}
            penHolderNaam={penHolderNaam}
            stapInert={stapInert}
          >

            {/* 1. GEZELSCHAP */}
            {stap === 'gezelschap' && (
              <GezelschapStap profiel={profiel} setProfiel={setProfiel} handleBevestigGezelschap={handleBevestigGezelschap} />
            )}

{/* 2. DATUMS */}
            {stap === 'datums' && (
              <DatumsStap
                profiel={profiel}
                setProfiel={setProfiel}
                visibleMonth={visibleMonth}
                setVisibleMonth={setVisibleMonth}
                isSharedMode={isSharedMode}
                sharedToken={sharedToken}
                broadcastKalenderMaand={broadcastKalenderMaand}
                seizoenKaarten={seizoenKaarten}
                landenBlokkade={landenBlokkade}
                meerlandenLijst={meerlandenLijst}
                meerlandenWaarschuwingenLijst={meerlandenWaarschuwingenLijst}
                heeftWeinigNachten={heeftWeinigNachten}
                meerlandenAkkoord={meerlandenAkkoord}
                setMeerlandenAkkoord={setMeerlandenAkkoord}
                handleBevestigDatums={handleBevestigDatums}
              />
            )}

            {/* 3. REISSTIJL (Zelf rijden of vliegen) */}
            {stap === 'reisstijl' && (
              <ReisstijlStap reisStijl={reisStijl} setReisStijl={setReisStijl} setProfiel={setProfiel} />
            )}

            {/* 5. BESTEMMING & MEERDERE LANDEN (MULTI-COUNTRY) */}
            {stap === 'reisstijl' && (
              <BestemmingStap
                reisStijl={reisStijl}
                profiel={profiel}
                setProfiel={setProfiel}
                clearCountrySelection={clearCountrySelection}
                autoDetectedCountry={autoDetectedCountry}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                setShowAllCountries={setShowAllCountries}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                meerlandenLijst={meerlandenLijst}
                verplaatsMeerland={verplaatsMeerland}
                verwijderMeerland={verwijderMeerland}
                toggleLand={toggleLand}
                filteredDestinations={filteredDestinations}
                populaireLandenGeladen={populaireLandenGeladen}
                countryImages={countryImages}
                specifiekeRegioWaarde={specifiekeRegioWaarde}
                seizoenKaarten={seizoenKaarten}
                landenBlokkade={landenBlokkade}
                meerlandenWaarschuwingenLijst={meerlandenWaarschuwingenLijst}
                handleBevestigBestemming={handleBevestigBestemming}
                bestemmingBezig={bestemmingBezig}
              />
            )}

            {/* 4. REISTEMPO */}
            {stap === 'reistempo' && !reistempoWachtOpRex && (
              <ReistempoStap
                profiel={profiel}
                setProfiel={setProfiel}
                reisStijl={reisStijl}
                handleBevestigReistempo={handleBevestigReistempo}
              />
            )}

            {stap === 'reistempo' && reistempoWachtOpRex && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-[#F7FCFB] to-[#FFF9EC] px-4 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <p className="text-xs font-extrabold text-[#0B2735]">ReX verwerkt jullie reistempo…</p>
                <p className="text-[10px] font-semibold text-gray-500">Even geduld, ReX bevestigt jullie keuze in de chat.</p>
              </div>
            )}

            {/* 7. SFEER & OVERNACHTINGEN */}
            {stap === 'tempo_budget' && !tempoWachtOpRex && (
              <TempoBudgetStap
                profiel={profiel}
                setProfiel={setProfiel}
                reisStijl={reisStijl}
                campingStrategie={campingStrategie}
                overnachtingsDagen={overnachtingsDagen}
                campingSpecifiekeDagen={campingSpecifiekeDagen}
                andereAccommodaties={andereAccommodaties}
                toggleSfeer={toggleSfeer}
                toggleInteresse={toggleInteresse}
                kiesCampingStrategie={kiesCampingStrategie}
                toggleCampingDag={toggleCampingDag}
                toggleAndereAccommodatie={toggleAndereAccommodatie}
                handleBevestigTempoBudget={handleBevestigTempoBudget}
              />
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
              <VoertuigKeuzeStap reisStijl={reisStijl} profiel={profiel} handleKiesVoertuig={handleKiesVoertuig} />
            )}

            {/* 6. VOERTUIGDETAILS (eigen camper/caravan) */}
            {stap === 'voertuig_details' && (
              <VoertuigDetailsStap
                profiel={profiel}
                setProfiel={setProfiel}
                camperType={camperType}
                selectCamperType={selectCamperType}
                caravanType={caravanType}
                selectCaravanType={selectCaravanType}
                handleBevestigVoertuigDetails={handleBevestigVoertuigDetails}
                onTerugNaarVoertuigKeuze={() => setStap('voertuig_keuze')}
              />
            )}

            {/* 7. KLAAR VOOR REALTIME GENERATIE */}
            {stap === 'genereren_klaar' && !rexTypt && !gebezigdeTekst && (
              <GenereerStap
                landenBlokkade={landenBlokkade}
                isSharedMode={isSharedMode}
                shareRole={shareRole}
                setShowReviewModal={setShowReviewModal}
                isPlanningGenereren={isPlanningGenereren}
                wachtOpGeneratieBevestiging={wachtOpGeneratieBevestiging}
                generationInfo={generationInfo}
              />
            )}

          </StapShell>
        )}

      </div>

      {/* RECHTER KOLOM: LIVE DOSSIER KAART (6 COLS) */}
      <DossierKolom
        toonGeneratieScherm={toonGeneratieScherm}
        stabieleJourneyData={stabieleJourneyData}
        handleJourneyEdit={handleJourneyEdit}
        generationError={generationError}
        handleStartGeneratie={handleStartGeneratie}
        isPlanningGenereren={isPlanningGenereren}
        generatieVoortgang={generatieVoortgang}
        profiel={profiel}
        displayVertrek={displayVertrek}
        displayBestemming={displayBestemming}
        countryImages={countryImages}
        compleetheid={compleetheid}
        setReturnToStap={setReturnToStap}
        setStap={setStap}
        campingStrategie={campingStrategie}
        andereAccommodaties={andereAccommodaties}
        campingSpecifiekeDagen={campingSpecifiekeDagen}
        reisStijl={reisStijl}
        overnachtingKort={reviewOvernachtingKort}
        laatsteControle={stap === 'genereren_klaar'}
      />

      {/* PREMIUM REVIEW-MODAL — controleer alles vóór de AI-reisplanning start */}
      <ReviewModal
        showReviewModal={showReviewModal}
        isSharedMode={isSharedMode}
        setShowReviewModal={setShowReviewModal}
        reviewGezelschap={reviewGezelschap}
        bestemmingLabel={bestemmingLabel}
        reviewPeriode={reviewPeriode}
        reviewVoertuig={reviewVoertuig}
        reviewReistempo={reviewReistempo}
        reviewSfeerOvernachting={reviewSfeerOvernachting}
        shareRole={shareRole}
        wijzigVanuitReview={wijzigVanuitReview}
        profiel={profiel}
        reviewBudgetIndicatie={reviewBudgetIndicatie}
        reviewNachten={reviewNachten}
        reviewBudgetBand={reviewBudgetBand}
        reviewBudgetKeuzes={reviewBudgetKeuzes}
        reisStijl={reisStijl}
        reviewVoertuigWaarschuwingen={reviewVoertuigWaarschuwingen}
        generationInfo={generationInfo}
        eigenNaam={eigenNaam}
        landenBlokkade={landenBlokkade}
        meerlandenLijst={meerlandenLijst}
        meerlandenWaarschuwingenLijst={meerlandenWaarschuwingenLijst}
        heeftWeinigNachten={heeftWeinigNachten}
        meerlandenAkkoord={meerlandenAkkoord}
        setMeerlandenAkkoord={setMeerlandenAkkoord}
        isPlanningGenereren={isPlanningGenereren}
        wachtOpGeneratieBevestiging={wachtOpGeneratieBevestiging}
        handleStartGeneratie={handleStartGeneratie}
      />



      {toonVertrekWaarschuwing && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#04151E]/60 px-4 backdrop-blur-sm" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vertrek-rijden-waarschuwing-titel"
            className="w-full max-w-md rounded-3xl border border-[#D6A63A]/30 bg-gradient-to-br from-white via-white to-[#FFF8E6] p-5 shadow-[0_28px_70px_-24px_rgba(4,21,30,0.65)]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 id="vertrek-rijden-waarschuwing-titel" className="text-sm font-extrabold text-[#0B2735]">
                  Niet direct te rijden vanaf {vertrekWaarschuwingNaam}
                </h3>
                <p className="mt-1 text-[11px] font-medium leading-relaxed text-gray-600">
                  Vanaf {vertrekWaarschuwingNaam} kun je niet direct met een auto, camper of caravan naar {bestemmingWaarschuwingNaam} rijden.
                  {reisStijl !== 'fly_drive' && ' Willen jullie vliegen en ter plaatse een voertuig huren?'}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setReisStijl('fly_drive');
                  setVertrekWaarschuwingGesloten(vertrekWaarschuwingSleutel);
                }}
                className={bevestigKnopClass()}
              >
                Ja, vliegen &amp; rijden
              </button>
              <button
                type="button"
                onClick={() => setVertrekWaarschuwingGesloten(vertrekWaarschuwingSleutel)}
                className="w-full rounded-2xl border border-[#0B2735]/15 bg-white px-4 py-3.5 text-xs font-extrabold text-[#0B2735] shadow-sm transition hover:border-[#0B7A7B]/40 hover:bg-[#F8FAFB] cursor-pointer"
              >
                Nee, zelf rijden
              </button>
            </div>
          </div>
        </div>
      )}

      {toonInteresseWaarschuwing && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-[#04151E]/60 px-4 backdrop-blur-sm" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interesse-waarschuwing-titel"
            className="w-full max-w-md rounded-3xl border border-[#D6A63A]/30 bg-gradient-to-br from-white via-white to-[#FFF8E6] p-5 shadow-[0_28px_70px_-24px_rgba(4,21,30,0.65)]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B2735] text-[#E9C16F] shadow-[0_10px_24px_-12px_rgba(11,39,53,0.7)]">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 id="interesse-waarschuwing-titel" className="text-sm font-extrabold text-[#0B2735]">
                  Nog geen interesses of bezienswaardigheden ingevuld
                </h3>
                <p className="mt-1 text-[11px] font-medium leading-relaxed text-gray-600">
                  Je kunt gewoon doorgaan, maar ReX kan dan minder gerichte highlights en bezienswaardigheden inplannen.
                  Wil je eerst interesses of must-sees toevoegen, of doorgaan zoals het nu staat?
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setToonInteresseWaarschuwing(false)}
                className="w-full rounded-2xl border border-[#0B2735]/15 bg-white px-4 py-3.5 text-xs font-extrabold text-[#0B2735] shadow-sm transition hover:border-[#0B7A7B]/40 hover:bg-[#F8FAFB] cursor-pointer"
              >
                Terug aanpassen
              </button>
              <button
                type="button"
                onClick={() => {
                  interesseWaarschuwingAkkoordRef.current = true;
                  setToonInteresseWaarschuwing(false);
                  handleBevestigTempoBudget();
                }}
                className={bevestigKnopClass()}
              >
                Ja, doorgaan
              </button>
            </div>
          </div>
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

    </div>
  );
}


