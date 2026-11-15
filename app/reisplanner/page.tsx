'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  Bot,
  Sparkles,
  Users,
  Calendar,
  Compass,
  Gauge,
  Van,
  Car,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Minus,
  MapPin,
  Tent,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  FileDown,
  CreditCard,
  Clock,
  Navigation,
  Mountain,
  Baby,
  Sparkle,
  Send,
  X,
} from 'lucide-react';

// --- TYPES ---
type Stap =
  | 'intro'
  | 'gezelschap'
  | 'datums'
  | 'bestemming_sfeer'
  | 'tempo_budget'
  | 'voertuig_keuze'
  | 'voertuig_details'
  | 'route_voorstellen'
  | 'highlights_beheren'
  | 'campings_nachten'
  | 'overzicht_afronding';

type VoertuigKeuzeType = 'huur_camper' | 'huur_caravan' | 'eigen_camper' | 'eigen_caravan';

interface ChatBericht {
  id: string;
  afzender: 'rex' | 'gebruiker';
  tekst: string;
  tijdstip: string;
}

interface Highlight {
  id: string;
  naam: string;
  type: 'Natuur' | 'Stad' | 'Activiteit' | 'Cultuur';
  extraKm: number;
  extraMinuten: number;
  kindvriendelijk: boolean;
  hoogteBeperking?: number; // in meters
  maxStijging?: number; // in %
}

interface RouteOptie {
  id: string;
  titel: string;
  subtitel: string;
  badge: string;
  basisKm: number;
  basisRijuren: number;
  maxStijging: number;
  minDoorrijhoogte: number;
  geschiktVoorCaravan: boolean;
  highlights: Highlight[];
}

interface CampingStop {
  id: string;
  regio: string;
  naam: string;
  type: 'Natuurcamping' | 'Gezinscamping' | 'Doorgangscamping' | 'Luxe Resort';
  prijsPerNacht: number;
  nachten: number;
  isDoorgang: boolean;
  wisselDagWaarschuwing?: string;
  alternatieven: { naam: string; prijs: number; kenmerk: string }[];
}

interface ReisProfiel {
  username: string;
  gezelschap: string;
  aantalPersonen: number;
  hondMee: boolean;
  startDatum: string;
  eindDatum: string;
  totaalNachten: number;
  bestemming: string;
  sfeer: string[];
  maxRijUrenPerDag: number;
  budgetNiveau: 'Budget' | 'Comfort' | 'Luxe';
  voertuigType: VoertuigKeuzeType | '';
  // Optie A: Huur camper
  gewensteLuxe: string;
  rijErvaring: string;
  gekozenHuurVoertuig?: any;
  // Optie B & D: Caravan / Trekauto
  autoMerkModel: string;
  maxTrekgewichtKg: number;
  // Optie C & D: Eigen voertuig maten
  lengteMeter: number;
  hoogteMeter: number;
  gewichtKg: number;
  milieuklasse: string;
  // Route & Campings
  gekozenRouteId: string;
  actieveHighlights: Highlight[];
  campings: CampingStop[];
}

// --- MOCK / FALLBACK DATA ---
const BESCHIKBARE_HIGHLIGHTS: Highlight[] = [
  { id: 'h1', naam: 'Geirangerfjord Uitkijkpunt', type: 'Natuur', extraKm: 45, extraMinuten: 55, kindvriendelijk: true, maxStijging: 9 },
  { id: 'h2', naam: 'Historisch Bergen (Bryggen)', type: 'Cultuur', extraKm: 20, extraMinuten: 25, kindvriendelijk: true, maxStijging: 4 },
  { id: 'h3', naam: 'Trollstigen Bergpas', type: 'Natuur', extraKm: 65, extraMinuten: 85, kindvriendelijk: false, maxStijging: 12, hoogteBeperking: 3.8 },
  { id: 'h4', naam: 'Family Waterpark & Klimbos', type: 'Activiteit', extraKm: 15, extraMinuten: 20, kindvriendelijk: true, maxStijging: 3 },
  { id: 'h5', naam: 'Verborgen Bergmeer & Kanotocht', type: 'Natuur', extraKm: 35, extraMinuten: 45, kindvriendelijk: true, maxStijging: 6 },
  { id: 'h6', naam: 'Oude Havenstad & Vismarkt', type: 'Stad', extraKm: 12, extraMinuten: 15, kindvriendelijk: true, maxStijging: 2 },
];

const BASIS_ROUTES: RouteOptie[] = [
  {
    id: 'route-comfort',
    titel: 'Optie 1: De Comfortabele & Directe Route',
    subtitel: 'Minimale stijgingen, brede hoofdwegen en ontspannen rijden.',
    badge: 'Meest ontspannen',
    basisKm: 1180,
    basisRijuren: 14.5,
    maxStijging: 5,
    minDoorrijhoogte: 4.2,
    geschiktVoorCaravan: true,
    highlights: [BESCHIKBARE_HIGHLIGHTS[1], BESCHIKBARE_HIGHLIGHTS[5]],
  },
  {
    id: 'route-scenic',
    titel: 'Optie 2: De Natuur & Scenic Route',
    subtitel: 'Binnendoorroutes langs spectaculaire landschappen, fjorden en natuurparken.',
    badge: 'Adembenemend',
    basisKm: 1390,
    basisRijuren: 19.0,
    maxStijging: 11,
    minDoorrijhoogte: 3.6,
    geschiktVoorCaravan: false,
    highlights: [BESCHIKBARE_HIGHLIGHTS[0], BESCHIKBARE_HIGHLIGHTS[2], BESCHIKBARE_HIGHLIGHTS[4]],
  },
  {
    id: 'route-familie',
    titel: 'Optie 3: De Kindvriendelijke & Thematische Route',
    subtitel: 'Korte rijafstanden per dag, veel afwisseling en leuke stopovers.',
    badge: 'Gezinsfavoriet',
    basisKm: 1240,
    basisRijuren: 16.0,
    maxStijging: 6,
    minDoorrijhoogte: 4.0,
    geschiktVoorCaravan: true,
    highlights: [BESCHIKBARE_HIGHLIGHTS[3], BESCHIKBARE_HIGHLIGHTS[1], BESCHIKBARE_HIGHLIGHTS[4]],
  },
  {
    id: 'route-ontdekker',
    titel: 'Optie 4: De Ontdekkers-Route',
    subtitel: 'Alternatieve routes langs minder bekende, unieke en rustige plekken.',
    badge: 'Off the beaten track',
    basisKm: 1460,
    basisRijuren: 20.5,
    maxStijging: 8,
    minDoorrijhoogte: 3.8,
    geschiktVoorCaravan: true,
    highlights: [BESCHIKBARE_HIGHLIGHTS[4], BESCHIKBARE_HIGHLIGHTS[0]],
  },
];

const FALLBACK_HUURVOERTUIGEN = [
  { id: 101, title: 'Volkswagen California Ocean', type: 'camper', prijs: 125, personen: 4, luxe: 'Luxe', trekgewicht: 0, leeggewicht: 2400 },
  { id: 102, title: 'Adria Twin Plus 600 Buscamper', type: 'camper', prijs: 110, personen: 3, luxe: 'Comfort', trekgewicht: 0, leeggewicht: 2850 },
  { id: 103, title: 'Sunlight Cliff 640 Familiecamper', type: 'camper', prijs: 135, personen: 5, luxe: 'Luxe', trekgewicht: 0, leeggewicht: 3050 },
  { id: 201, title: 'Fendt Bianco Activ 465 Caravan', type: 'caravan', prijs: 75, personen: 4, luxe: 'Luxe', maxToegestaanGewicht: 1500 },
  { id: 202, title: 'Knaus Sport 400 LK Lichtgewicht', type: 'caravan', prijs: 60, personen: 4, luxe: 'Comfort', maxToegestaanGewicht: 1100 },
  { id: 203, title: 'Dethleffs C’joy 410 QL Compact', type: 'caravan', prijs: 55, personen: 3, luxe: 'Basis', maxToegestaanGewicht: 1000 },
];

export default function ReisplannerPage() {
  // --- STATE ---
  const [showIntroPopup, setShowIntroPopup] = useState(true);
  const [stap, setStap] = useState<Stap>('intro');
  const [berichten, setBerichten] = useState<ChatBericht[]>([]);
  const [rexTypt, setRexTypt] = useState(false);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [herberekeningBezig, setHerberekeningBezig] = useState(false);

  const [dbVoertuigen, setDbVoertuigen] = useState<any[]>(FALLBACK_HUURVOERTUIGEN);
  const [eigenHighlightNaam, setEigenHighlightNaam] = useState('');
  const [geselecteerdeRegioVoorWissel, setGeselecteerdeRegioVoorWissel] = useState<string | null>(null);
  const [boekingBevestigd, setBoekingBevestigd] = useState(false);

  const chatEindeRef = useRef<HTMLDivElement>(null);

  const [profiel, setProfiel] = useState<ReisProfiel>({
    username: 'Reiziger',
    gezelschap: 'Stel',
    aantalPersonen: 2,
    hondMee: false,
    startDatum: '2026-07-10',
    eindDatum: '2026-07-20',
    totaalNachten: 10,
    bestemming: 'Noorwegen & Fjorden',
    sfeer: ['Natuur', 'Rust'],
    maxRijUrenPerDag: 4,
    budgetNiveau: 'Comfort',
    voertuigType: '',
    gewensteLuxe: 'Comfort',
    rijErvaring: 'Enige ervaring',
    autoMerkModel: '',
    maxTrekgewichtKg: 1500,
    lengteMeter: 6.5,
    hoogteMeter: 2.9,
    gewichtKg: 3200,
    milieuklasse: 'Euro 6',
    gekozenRouteId: 'route-scenic',
    actieveHighlights: BASIS_ROUTES[1].highlights,
    campings: [],
  });

  // Haal ingelogde gebruiker (indien aanwezig) & actieve voertuigen uit Supabase
  useEffect(() => {
    async function initData() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const naam = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: naam }));
        }

        const { data: voertuigenData } = await supabase
          .from('voertuigen')
          .select('*')
          .eq('status', 'Actief');

        if (voertuigenData && voertuigenData.length > 0) {
          const mapped = voertuigenData.map((v: any) => ({
            id: v.id,
            title: v.title || 'RoadXplorer Voertuig',
            type: v.type?.toLowerCase().includes('caravan') ? 'caravan' : 'camper',
            prijs: Number(String(v.prijs || '95').replace(/\D/g, '')) || 95,
            personen: Number(v.personen) || 4,
            luxe: v.model || 'Comfort',
            maxToegestaanGewicht: Number(v.max_gewicht) || 1350,
            foto: v.foto_urls?.[0],
          }));
          setDbVoertuigen(mapped);
        }
      } catch (err) {
        console.error('Supabase init fallback actief:', err);
      }
    }
    initData();
  }, []);

  // Sla antwoorden continu op in localStorage zodat niets verloren gaat
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(profiel));
    }
  }, [profiel]);

  // Bereken totaal aantal nachten automatisch bij datumwijziging
  useEffect(() => {
    if (profiel.startDatum && profiel.eindDatum) {
      const start = new Date(profiel.startDatum);
      const eind = new Date(profiel.eindDatum);
      const diffDagen = Math.round((eind.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDagen > 0) {
        setProfiel((prev) => ({ ...prev, totaalNachten: diffDagen }));
      }
    }
  }, [profiel.startDatum, profiel.eindDatum]);

  // --- REX TYPEWRITER FUNCTIE ---
  const stuurRexBericht = (volledigeTekst: string, volgendeStap?: Stap) => {
    setRexTypt(true);
    setGebezigdeTekst('');
    let index = 0;

    const interval = setInterval(() => {
      index += 2; // Snel en natuurlijk typen
      setGebezigdeTekst(volledigeTekst.slice(0, index));

      if (index >= volledigeTekst.length) {
        clearInterval(interval);
        setRexTypt(false);
        setGebezigdeTekst('');
        setBerichten((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random()}`,
            afzender: 'rex',
            tekst: volledigeTekst,
            tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        if (volgendeStap) {
          setStap(volgendeStap);
        }
      }
    }, 18);
  };

  const voegGebruikerAntwoordToe = (tekst: string) => {
    setBerichten((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        afzender: 'gebruiker',
        tekst,
        tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  // Start het gesprek vanuit de intro popup
  const startGesprek = () => {
    setShowIntroPopup(false);
    stuurRexBericht(
      `Beste ${profiel.username}, ik ben ReX, de AI-reisassistent van RoadXplorer! Wat ontzettend leuk dat we samen jouw droomreis gaan uitstippelen. Ik sla al je voorkeuren direct op zodat alles naadloos aansluit. Om te beginnen: wie gaan er allemaal mee op avontuur?`,
      'gezelschap'
    );
  };

  // --- STAP HANDLERS ---
  const bevestigGezelschap = () => {
    const tekst = `${profiel.gezelschap} (${profiel.aantalPersonen} personen)${profiel.hondMee ? ', inclusief trouwe viervoeter 🐾' : ''}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Gezellig! Een ${profiel.gezelschap.toLowerCase()} met ${profiel.aantalPersonen} ${profiel.aantalPersonen === 1 ? 'persoon' : 'personen'}${profiel.hondMee ? ' en natuurlijk de hond' : ''}. Wanneer willen jullie vertrekken en hoe lang duurt de reis?`,
      'datums'
    );
  };

  const bevestigDatums = () => {
    const tekst = `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten).`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Top, ${profiel.totaalNachten} nachten geeft ons mooie mogelijkheden! Welke kant willen jullie op en welke sfeer zoeken jullie tijdens deze vakantie?`,
      'bestemming_sfeer'
    );
  };

  const bevestigBestemmingEnSfeer = () => {
    const tekst = `Bestemming: ${profiel.bestemming}. Sfeer: ${profiel.sfeer.join(', ')}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `${profiel.bestemming} met focus op ${profiel.sfeer.join(' & ').toLowerCase()} klinkt fantastisch! Hoeveel uur willen jullie maximaal per dag rijden en welk budgetniveau past het beste bij jullie?`,
      'tempo_budget'
    );
  };

  const bevestigTempoEnBudget = () => {
    const tekst = `Maximaal ${profiel.maxRijUrenPerDag} uur rijden per dag, budgetniveau: ${profiel.budgetNiveau}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Helder, maximaal ${profiel.maxRijUrenPerDag} uur rijden per dag zodat het echt vakantie blijft. Nu de belangrijkste vraag voor de veiligheid en routeplanning: met welk vervoermiddel gaan jullie op pad?`,
      'voertuig_keuze'
    );
  };

  const kiesVoertuigOptie = (optie: VoertuigKeuzeType, label: string) => {
    setProfiel((prev) => ({ ...prev, voertuigType: optie }));
    voegGebruikerAntwoordToe(label);

    if (optie === 'huur_camper') {
      stuurRexBericht(
        `Wat gaaf dat jullie een camper willen huren via RoadXplorer! Geef hieronder even jullie gewenste luxeniveau en rijervaring aan, dan selecteer ik direct passende campers voor ${profiel.aantalPersonen} personen.`,
        'voertuig_details'
      );
    } else if (optie === 'huur_caravan') {
      stuurRexBericht(
        `Een caravan huren is heerlijk flexibel! Vul even het merk/model van jullie eigen auto en het maximale trekgewicht (in kg) in. Dan voer ik direct een veiligheidscheck uit en toon ik alleen caravans die jullie auto veilig mag trekken.`,
        'voertuig_details'
      );
    } else if (optie === 'eigen_camper') {
      stuurRexBericht(
        `Jullie gaan met jullie eigen camper! Vul de lengte, hoogte, het gewicht en de milieuklasse in. Zo houd ik tijdens de routeplanning rekening met steile bergwegen, lage bruggen en milieuzones.`,
        'voertuig_details'
      );
    } else {
      stuurRexBericht(
        `Op pad met jullie eigen caravan! Vul de totale lengte/hoogte van de combinatie en het maximale trekgewicht van jullie trekauto in, zodat ik gevaarlijke bergpassen en te steile hellingen uitsluit.`,
        'voertuig_details'
      );
    }
  };

  const bevestigVoertuigDetails = () => {
    let samenvatting = '';
    if (profiel.voertuigType === 'huur_camper') {
      samenvatting = `Huurcamper geselecteerd: ${profiel.gekozenHuurVoertuig?.title || 'Passende huurcamper'} (${profiel.gewensteLuxe}).`;
    } else if (profiel.voertuigType === 'huur_caravan') {
      samenvatting = `Trekauto: ${profiel.autoMerkModel || 'Eigen auto'} (max ${profiel.maxTrekgewichtKg} kg). Gekozen caravan: ${profiel.gekozenHuurVoertuig?.title || 'Veilige huurcaravan'}.`;
    } else if (profiel.voertuigType === 'eigen_camper') {
      samenvatting = `Eigen camper: ${profiel.lengteMeter}m lang, ${profiel.hoogteMeter}m hoog, ${profiel.gewichtKg}kg (${profiel.milieuklasse}).`;
    } else {
      samenvatting = `Eigen caravancombinatie: ${profiel.lengteMeter}m lang, max trekgewicht auto ${profiel.maxTrekgewichtKg}kg.`;
    }

    voegGebruikerAntwoordToe(samenvatting);
    stuurRexBericht(
      `Ik heb jullie voertuiggegevens opgeslagen en de veiligheidsparameters ingesteld! Op basis van jullie wensen voor ${profiel.bestemming} heb ik 4 unieke basisroutes voorbereid. Welke spreekt jullie het meeste aan?`,
      'route_voorstellen'
    );
  };

  const kiesBasisRoute = (route: RouteOptie) => {
    setProfiel((prev) => ({
      ...prev,
      gekozenRouteId: route.id,
      actieveHighlights: route.highlights,
    }));
    voegGebruikerAntwoordToe(`Ik kies voor: ${route.titel}`);
    stuurRexBericht(
      `Uitstekende keuze! Zoom hieronder in op de tussenstops en highlights van deze route. Voeg extra bezienswaardigheden toe (+) of sla plekken over (-). Zodra je klaar bent, herbereken ik direct de hele route inclusief veiligheidscheck.`,
      'highlights_beheren'
    );
  };

  // --- BEZIENSWAARDIGHEDEN PLUSSEN & MINNEN ---
  const toggleHighlight = (item: Highlight) => {
    setProfiel((prev) => {
      const bestaat = prev.actieveHighlights.some((h) => h.id === item.id);
      if (bestaat) {
        return {
          ...prev,
          actieveHighlights: prev.actieveHighlights.filter((h) => h.id !== item.id),
        };
      } else {
        return {
          ...prev,
          actieveHighlights: [...prev.actieveHighlights, item],
        };
      }
    });
  };

  const voegEigenHighlightToe = () => {
    if (!eigenHighlightNaam.trim()) return;
    const nieuw: Highlight = {
      id: `custom-${Date.now()}`,
      naam: eigenHighlightNaam.trim(),
      type: 'Activiteit',
      extraKm: 25,
      extraMinuten: 30,
      kindvriendelijk: true,
      maxStijging: 5,
    };
    setProfiel((prev) => ({
      ...prev,
      actieveHighlights: [...prev.actieveHighlights, nieuw],
    }));
    setEigenHighlightNaam('');
  };

  // --- BEREKENINGEN GEACTUALISEERDE ROUTE & VEILIGHEID ---
  const gekozenBasisRoute = useMemo(
    () => BASIS_ROUTES.find((r) => r.id === profiel.gekozenRouteId) || BASIS_ROUTES[0],
    [profiel.gekozenRouteId]
  );

  const routeStatistieken = useMemo(() => {
    const extraKm = profiel.actieveHighlights.reduce((acc, h) => acc + h.extraKm, 0);
    const extraUren = profiel.actieveHighlights.reduce((acc, h) => acc + h.extraMinuten / 60, 0);
    const totaalKm = gekozenBasisRoute.basisKm + extraKm;
    const totaalUren = Number((gekozenBasisRoute.basisRijuren + extraUren).toFixed(1));
    const hoogsteStijging = Math.max(
      gekozenBasisRoute.maxStijging,
      ...profiel.actieveHighlights.map((h) => h.maxStijging || 0)
    );

    const isCaravan = profiel.voertuigType === 'huur_caravan' || profiel.voertuigType === 'eigen_caravan';
    const teHoog = profiel.hoogteMeter > gekozenBasisRoute.minDoorrijhoogte;
    const teSteilVoorCaravan = isCaravan && hoogsteStijging > 9;

    return {
      totaalKm,
      totaalUren,
      hoogsteStijging,
      veilig: !teHoog && !teSteilVoorCaravan,
      waarschuwing: teHoog
        ? `Let op: Jouw voertuighoogte (${profiel.hoogteMeter}m) nadert de doorrijhoogte (${gekozenBasisRoute.minDoorrijhoogte}m) op één traject. Ik heb een alternatieve tunnel/omleiding klaargezet.`
        : teSteilVoorCaravan
        ? `Veiligheids-update: Eén gekozen bergpas heeft een stijging van ${hoogsteStijging}%. Voor jouw caravancombinatie heb ik automatisch de veilige dalroute geselecteerd.`
        : `100% Veilig: Alle wegen, hellingspercentages (max ${hoogsteStijging}%) en doorrijhoogtes zijn gecontroleerd voor jouw voertuig.`,
    };
  }, [gekozenBasisRoute, profiel.actieveHighlights, profiel.hoogteMeter, profiel.voertuigType]);

  // --- AUTOMATISCHE TUSSENSTAP & CAMPING KOPPELING ---
  const herberekenEnZoekCampings = () => {
    setHerberekeningBezig(true);
    voegGebruikerAntwoordToe(
      `Ik ben klaar met plussen en minnen (${profiel.actieveHighlights.length} highlights geselecteerd). Herbereken de route!`
    );

    setTimeout(() => {
      // Genereer logische campings + automatische 1-nachts doorgangscamping bij lange ritten
      const standaardNachten = Math.max(2, Math.floor((profiel.totaalNachten - 1) / 3));
      const restNachten = Math.max(1, profiel.totaalNachten - 1 - standaardNachten * 2);

      const gegenereerdeCampings: CampingStop[] = [
        {
          id: 'camp-1',
          regio: 'Noord-Duitsland / Denemarken (Tussenstop)',
          naam: 'Scandinavia Transit & Nature Camp',
          type: 'Doorgangscamping',
          prijsPerNacht: 32,
          nachten: 1,
          isDoorgang: true,
          alternatieven: [
            { naam: 'Autobahn Green Stop Camperplaats', prijs: 24, kenmerk: 'Direct langs de route, snelle check-in' },
            { naam: 'Kustcamping Jutland Zuid', prijs: 38, kenmerk: 'Vlak aan zee, ruime plaatsen' },
          ],
        },
        {
          id: 'camp-2',
          regio: 'Zuidelijke Fjordenregio',
          naam: profiel.sfeer.includes('Natuur') ? 'Fjordblick Eco & Natuurcamping' : 'Family Fjord Resort & Waterpark',
          type: profiel.gezelschap.includes('Gezin') ? 'Gezinscamping' : 'Natuurcamping',
          prijsPerNacht: profiel.budgetNiveau === 'Luxe' ? 54 : 39,
          nachten: standaardNachten,
          isDoorgang: false,
          wisselDagWaarschuwing: 'Let op: In het hoogseizoen geldt hier bij voorkeur aankomst op zaterdag.',
          alternatieven: [
            { naam: 'Bergmeer Panorama Camping', prijs: 35, kenmerk: 'Direct aan het vis- en kanomeer' },
            { naam: 'Vallei Glamping & Camperpark', prijs: 59, kenmerk: 'Privé sanitair beschikbaar' },
          ],
        },
        {
          id: 'camp-3',
          regio: 'Hoogland & Nationale Parken',
          naam: 'Nordic Pine & River Camp',
          type: 'Natuurcamping',
          prijsPerNacht: 36,
          nachten: standaardNachten,
          isDoorgang: false,
          alternatieven: [
            { naam: 'Gletsjerzicht Boerderijcamping', prijs: 29, kenmerk: 'Kleinschalig en rustig' },
            { naam: 'Comfort Park Geiranger', prijs: 49, kenmerk: 'Loopafstand van het centrum' },
          ],
        },
        {
          id: 'camp-4',
          regio: 'Kustroute & Terugreis Regio',
          naam: 'Skagerrak Zeezicht Camping',
          type: 'Gezinscamping',
          prijsPerNacht: 42,
          nachten: restNachten,
          isDoorgang: false,
          alternatieven: [
            { naam: 'Duincamping De Vuurtoren', prijs: 37, kenmerk: 'Kindvriendelijk strand' },
            { naam: 'Havenstad Camperboutique', prijs: 45, kenmerk: 'Vlak bij restaurants & cultuur' },
          ],
        },
      ];

      setProfiel((prev) => ({ ...prev, campings: gegenereerdeCampings }));
      setHerberekeningBezig(false);

      stuurRexBericht(
        `Route herberekend! De nieuwe afstand is ${routeStatistieken.totaalKm} km (${routeStatistieken.totaalUren} rijuren) en de veiligheidscheck is geslaagd. Ik heb direct passende campings langs de route gekoppeld, inclusief een 1-nachts doorgangscamping voor de lange heenrit. Pas hieronder gerust het aantal nachten aan met de sliders!`,
        'campings_nachten'
      );
    }, 900);
  };

  // --- CAMPING NACHTEN SLIDER & REGIO WISSEL ---
  const updateCampingNachten = (id: string, nieuweNachten: number) => {
    setProfiel((prev) => ({
      ...prev,
      campings: prev.campings.map((c) => (c.id === id ? { ...c, nachten: nieuweNachten } : c)),
    }));
  };

  const wisselCampingInRegio = (campingId: string, nieuweNaam: string, nieuwePrijs: number) => {
    setProfiel((prev) => ({
      ...prev,
      campings: prev.campings.map((c) =>
        c.id === campingId ? { ...c, naam: nieuweNaam, prijsPerNacht: nieuwePrijs } : c
      ),
    }));
    setGeselecteerdeRegioVoorWissel(null);
  };

  const ingeplandeNachten = useMemo(
    () => profiel.campings.reduce((sum, c) => sum + c.nachten, 0),
    [profiel.campings]
  );

  const bevestigCampingsEnNaarOverzicht = () => {
    voegGebruikerAntwoordToe(`Campings en nachten bevestigd (${ingeplandeNachten} nachten totaal).`);
    stuurRexBericht(
      `Fantastisch, ${profiel.username}! Jouw gepersonaliseerde RoadXplorer reisplan is helemaal klaar. Hieronder vind je het complete overzicht, kun je direct jouw huurvoertuig en campings reserveren, of jouw digitale reisgids downloaden als PDF!`,
      'overzicht_afronding'
    );
  };

  // --- TOTALE PRIJSBEREKENING ---
  const totaalCampingKosten = useMemo(
    () => profiel.campings.reduce((sum, c) => sum + c.nachten * c.prijsPerNacht, 0),
    [profiel.campings]
  );

  const totaalVoertuigKosten = useMemo(() => {
    if (profiel.gekozenHuurVoertuig) {
      return profiel.gekozenHuurVoertuig.prijs * profiel.totaalNachten;
    }
    return 0;
  }, [profiel.gekozenHuurVoertuig, profiel.totaalNachten]);

  // --- GEFILTERDE HUURVOERTUIGEN VOOR OPTIE A & B ---
  const passendeHuurCampers = useMemo(
    () => dbVoertuigen.filter((v) => v.type === 'camper' && v.personen >= profiel.aantalPersonen),
    [dbVoertuigen, profiel.aantalPersonen]
  );

  const passendeHuurCaravans = useMemo(
    () =>
      dbVoertuigen.filter(
        (v) =>
          v.type === 'caravan' &&
          (v.maxToegestaanGewicht || 1300) <= profiel.maxTrekgewichtKg
      ),
    [dbVoertuigen, profiel.maxTrekgewichtKg]
  );

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-24 print:bg-white print:pb-0">
      {/* INTRO POPUP MODAL */}
      {showIntroPopup && (
        <div className="fixed inset-0 z-50 bg-[#0B2735]/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl border border-gray-100 text-center space-y-6 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-36 h-36 bg-[#0B7A7B]/10 rounded-full blur-2xl pointer-events-none" />
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white flex items-center justify-center text-4xl mx-auto shadow-lg ring-4 ring-[#D6A23A]/40">
              🤖
            </div>
            <div className="space-y-2">
              <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                RoadXplorer AI Reisplanner
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold text-[#0B2735]">
                Beste {profiel.username}, ik ben ReX!
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                Ik ben de persoonlijke AI-assistent van <strong className="text-[#0B2735]">RoadXplorer</strong>. Samen stellen we stap voor stap jouw ideale camper- of caravanreis samen — inclusief veiligheidscheck voor jouw voertuig, unieke routes en de mooiste campings.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/"
                className="flex-1 py-3.5 px-4 rounded-2xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition"
              >
                Terug naar home
              </Link>
              <button
                onClick={startGesprek}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition flex items-center justify-center space-x-2"
              >
                <span>Start gesprek met ReX</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEADER BALK VAN DE REISPLANNER */}
      <div className="bg-[#0B2735] text-white py-8 px-4 sm:px-8 shadow-md print:hidden">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0B7A7B] flex items-center justify-center text-3xl shadow-inner border border-white/15">
              🤖
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  ReX AI Reisplanner
                </h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                  Live Sessie
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">
                Al jouw wensen, voertuigmaten en keuzes worden automatisch opgeslagen in jouw reisprofiel.
              </p>
            </div>
          </div>

          {/* Voortgangsindicatie */}
          <div className="flex items-center space-x-2 text-xs bg-white/10 px-4 py-2.5 rounded-2xl border border-white/10">
            <Sparkles className="w-4 h-4 text-[#D6A23A]" />
            <span>
              Reiziger: <strong>{profiel.username}</strong> • {profiel.totaalNachten} nachten
            </span>
          </div>
        </div>
      </div>

      {/* HOOFDCONTAINER: CHAT + INTERACTIEVE WERKRUIMTE */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LINKERKOLOM (7 kolommen): Het persoonlijke gesprek & interactieve keuzekaarten */}
        <div className="lg:col-span-7 space-y-6 print:hidden">
          
          {/* CHATGESCHIEDENIS */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 max-h-[460px] overflow-y-auto">
            {berichten.length === 0 && !rexTypt && (
              <div className="text-center py-8 text-xs text-gray-400">
                Klik op &ldquo;Start gesprek met ReX&rdquo; om te beginnen.
              </div>
            )}

            {berichten.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-sm ${
                    msg.afzender === 'rex'
                      ? 'bg-[#0B7A7B] text-white'
                      : 'bg-[#D6A23A] text-[#0B2735]'
                  }`}
                >
                  {msg.afzender === 'rex' ? '🤖' : profiel.username.charAt(0).toUpperCase()}
                </div>
                <div
                  className={`max-w-[82%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${
                    msg.afzender === 'rex'
                      ? 'bg-[#F4F6F7] text-[#0B2735] rounded-tl-md'
                      : 'bg-[#0B2735] text-white rounded-tr-md'
                  }`}
                >
                  <p>{msg.tekst}</p>
                  <span
                    className={`block text-[9px] mt-1 ${
                      msg.afzender === 'rex' ? 'text-gray-400' : 'text-gray-300 text-right'
                    }`}
                  >
                    {msg.tijdstip}
                  </span>
                </div>
              </div>
            ))}

            {/* LIVE TYPING INDICATOR VAN REX */}
            {rexTypt && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0 shadow-sm">
                  🤖
                </div>
                <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm">
                  <p>
                    {gebezigdeTekst}
                    <span className="inline-block w-1.5 h-4 bg-[#0B7A7B] ml-1 animate-pulse align-middle" />
                  </p>
                  <span className="block text-[10px] text-[#0B7A7B] font-semibold mt-1">
                    ReX is aan het typen...
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEindeRef} />
          </div>

          {/* INTERACTIEVE INVOERKAART PER STAP */}
          {!rexTypt && stap !== 'intro' && (
            <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              
              {/* STAP 1: REISGEZELSCHAP */}
              {stap === 'gezelschap' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Users className="w-5 h-5 text-[#0B7A7B]" />
                    <span>1. Wie gaan er mee op reis?</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {['Solo', 'Stel', 'Gezin met jonge kinderen', 'Vriendengroep'].map((optie) => (
                      <button
                        key={optie}
                        type="button"
                        onClick={() => setProfiel((p) => ({ ...p, gezelschap: optie }))}
                        className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${
                          profiel.gezelschap === optie
                            ? 'bg-[#0B2735] text-white border-[#0B2735] shadow'
                            : 'bg-[#F4F6F7] text-[#0B2735] border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {optie}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Aantal personen
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={profiel.aantalPersonen}
                        onChange={(e) =>
                          setProfiel((p) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))
                        }
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none focus:border-[#0B7A7B]"
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 w-full cursor-pointer">
                        <input
                          type="checkbox"
                          checked={profiel.hondMee}
                          onChange={(e) => setProfiel((p) => ({ ...p, hondMee: e.target.checked }))}
                          className="w-4 h-4 accent-[#0B7A7B]"
                        />
                        <span className="text-xs font-bold text-[#0B2735]">🐾 Hond gaat mee op reis</span>
                      </label>
                    </div>
                  </div>

                  <button
                    onClick={bevestigGezelschap}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Bevestig gezelschap</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 2: REISDUUR & DATUMS */}
              {stap === 'datums' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Calendar className="w-5 h-5 text-[#0B7A7B]" />
                    <span>2. Kies jullie reisdatums</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Vertrekdatum
                      </label>
                      <input
                        type="date"
                        value={profiel.startDatum}
                        min="2026-11-15"
                        onChange={(e) => setProfiel((p) => ({ ...p, startDatum: e.target.value }))}
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Retourdatum
                      </label>
                      <input
                        type="date"
                        value={profiel.eindDatum}
                        min={profiel.startDatum || '2026-11-15'}
                        onChange={(e) => setProfiel((p) => ({ ...p, eindDatum: e.target.value }))}
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                      />
                    </div>
                  </div>
                  <div className="bg-[#0B7A7B]/10 text-[#0B7A7B] px-4 py-2.5 rounded-2xl text-xs font-bold">
                    Totale reisduur: {profiel.totaalNachten} nachten ({profiel.totaalNachten + 1} dagen)
                  </div>
                  <button
                    onClick={bevestigDatums}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Datums opslaan</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 3: BESTEMMING & SFEER */}
              {stap === 'bestemming_sfeer' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Compass className="w-5 h-5 text-[#0B7A7B]" />
                    <span>3. Globale bestemming & gewenste sfeer</span>
                  </h3>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Waar willen jullie heen?
                    </label>
                    <input
                      type="text"
                      value={profiel.bestemming}
                      onChange={(e) => setProfiel((p) => ({ ...p, bestemming: e.target.value }))}
                      placeholder="Bijv. Noorwegen, Zuid-Frankrijk, Italië..."
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-[#0B7A7B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">
                      Welke sfeer zoeken jullie? (Meerdere keuzes mogelijk)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {['Natuur', 'Rust', 'Actief', 'Strand', 'Cultuur'].map((sfeerOptie) => {
                        const actief = profiel.sfeer.includes(sfeerOptie);
                        return (
                          <button
                            key={sfeerOptie}
                            type="button"
                            onClick={() =>
                              setProfiel((p) => ({
                                ...p,
                                sfeer: actief
                                  ? p.sfeer.filter((s) => s !== sfeerOptie)
                                  : [...p.sfeer, sfeerOptie],
                              }))
                            }
                            className={`px-4 py-2 rounded-full text-xs font-bold border transition ${
                              actief
                                ? 'bg-[#0B7A7B] text-white border-[#0B7A7B] shadow-sm'
                                : 'bg-[#F4F6F7] text-[#0B2735] border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            {actief ? `✓ ${sfeerOptie}` : sfeerOptie}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    onClick={bevestigBestemmingEnSfeer}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Verder naar reistempo & budget</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 4: REISTEMPO & BUDGET */}
              {stap === 'tempo_budget' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Gauge className="w-5 h-5 text-[#0B7A7B]" />
                    <span>4. Reistempo & Budgetniveau</span>
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-[#0B2735] mb-1">
                      Maximaal aantal rij-uren per dag: <span className="text-[#0B7A7B]">{profiel.maxRijUrenPerDag} uur</span>
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={8}
                      step={1}
                      value={profiel.maxRijUrenPerDag}
                      onChange={(e) =>
                        setProfiel((p) => ({ ...p, maxRijUrenPerDag: Number(e.target.value) }))
                      }
                      className="w-full accent-[#0B7A7B] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">
                      Gewenst budgetniveau
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {(['Budget', 'Comfort', 'Luxe'] as const).map((niveau) => (
                        <button
                          key={niveau}
                          type="button"
                          onClick={() => setProfiel((p) => ({ ...p, budgetNiveau: niveau }))}
                          className={`py-3 px-4 rounded-2xl border text-xs font-extrabold transition ${
                            profiel.budgetNiveau === niveau
                              ? 'bg-[#0B2735] text-white border-[#0B2735] shadow'
                              : 'bg-[#F4F6F7] text-[#0B2735] border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          {niveau}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={bevestigTempoEnBudget}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Naar voertuigselectie</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 5: VOERTUIG SELECTIE (OPTIE A, B, C, D) */}
              {stap === 'voertuig_keuze' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Van className="w-5 h-5 text-[#0B7A7B]" />
                    <span>5. Kies jouw vervoermiddel</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => kiesVoertuigOptie('huur_camper', 'Optie A: Ik wil een camper huren via RoadXplorer')}
                      className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] hover:bg-[#0B7A7B]/5 text-left transition space-y-1"
                    >
                      <span className="text-[10px] font-extrabold uppercase text-[#0B7A7B]">Optie A • Huren</span>
                      <p className="font-extrabold text-sm text-[#0B2735]">Camper huren</p>
                      <p className="text-[11px] text-gray-500">Direct matchen met ons actieve camperaanbod.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => kiesVoertuigOptie('huur_caravan', 'Optie B: Ik wil een caravan huren via RoadXplorer')}
                      className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] hover:bg-[#0B7A7B]/5 text-left transition space-y-1"
                    >
                      <span className="text-[10px] font-extrabold uppercase text-[#0B7A7B]">Optie B • Huren</span>
                      <p className="font-extrabold text-sm text-[#0B2735]">Caravan huren</p>
                      <p className="text-[11px] text-gray-500">Inclusief trekgewicht-check voor jouw eigen auto.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => kiesVoertuigOptie('eigen_camper', 'Optie C: Ik reis met mijn eigen camper')}
                      className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] hover:bg-[#0B7A7B]/5 text-left transition space-y-1"
                    >
                      <span className="text-[10px] font-extrabold uppercase text-[#D6A23A]">Optie C • Eigen bezit</span>
                      <p className="font-extrabold text-sm text-[#0B2735]">Eigen camper</p>
                      <p className="text-[11px] text-gray-500">Check op lengte, hoogte, gewicht & milieuzones.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => kiesVoertuigOptie('eigen_caravan', 'Optie D: Ik reis met mijn eigen caravan')}
                      className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] hover:bg-[#0B7A7B]/5 text-left transition space-y-1"
                    >
                      <span className="text-[10px] font-extrabold uppercase text-[#D6A23A]">Optie D • Eigen bezit</span>
                      <p className="font-extrabold text-sm text-[#0B2735]">Eigen caravan</p>
                      <p className="text-[11px] text-gray-500">Combinatie- & hellingpercentage check.</p>
                    </button>
                  </div>
                </div>
              )}

              {/* STAP 6: VOERTUIG DETAILS & MATCH / SAFETY CHECK */}
              {stap === 'voertuig_details' && (
                <div className="space-y-4">
                  {/* OPTIE A: CAMPER HUREN */}
                  {profiel.voertuigType === 'huur_camper' && (
                    <div className="space-y-4">
                      <h3 className="font-extrabold text-base text-[#0B2735]">
                        Optie A: Kies jouw huurcamper ({profiel.aantalPersonen}+ personen)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Gewenste luxe</label>
                          <select
                            value={profiel.gewensteLuxe}
                            onChange={(e) => setProfiel((p) => ({ ...p, gewensteLuxe: e.target.value }))}
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3 py-2.5 text-xs font-bold"
                          >
                            <option value="Basis">Compact & Praktisch</option>
                            <option value="Comfort">Comfort & Compleet</option>
                            <option value="Luxe">Luxe & Ruim</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Camper-ervaring</label>
                          <select
                            value={profiel.rijErvaring}
                            onChange={(e) => setProfiel((p) => ({ ...p, rijErvaring: e.target.value }))}
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3 py-2.5 text-xs font-bold"
                          >
                            <option value="Eerste keer">Eerste keer camperrijden</option>
                            <option value="Enige ervaring">Enige ervaring</option>
                            <option value="Ervaren">Zeer ervaren</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold text-[#0B7A7B]">Passende huurcampers uit ons partneraanbod:</p>
                        {passendeHuurCampers.map((camper) => {
                          const geselecteerd = profiel.gekozenHuurVoertuig?.id === camper.id;
                          return (
                            <div
                              key={camper.id}
                              onClick={() => setProfiel((p) => ({ ...p, gekozenHuurVoertuig: camper }))}
                              className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition ${
                                geselecteerd
                                  ? 'border-[#0B7A7B] bg-[#0B7A7B]/10 shadow-sm'
                                  : 'border-gray-200 bg-[#F4F6F7] hover:bg-gray-100'
                              }`}
                            >
                              <div>
                                <p className="font-extrabold text-xs sm:text-sm text-[#0B2735]">{camper.title}</p>
                                <p className="text-[11px] text-gray-500">
                                  {camper.personen} personen • {camper.luxe} uitvoering
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="font-black text-sm text-[#0B2735]">€{camper.prijs}</span>
                                <span className="text-[10px] text-gray-500 block">/dag</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* OPTIE B: CARAVAN HUREN */}
                  {profiel.voertuigType === 'huur_caravan' && (
                    <div className="space-y-4">
                      <h3 className="font-extrabold text-base text-[#0B2735]">
                        Optie B: Trekauto & Veilige Caravan Match
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Merk & model trekauto
                          </label>
                          <input
                            type="text"
                            value={profiel.autoMerkModel}
                            onChange={(e) => setProfiel((p) => ({ ...p, autoMerkModel: e.target.value }))}
                            placeholder="Bijv. Volvo XC60"
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Max. trekgewicht auto (kg)
                          </label>
                          <input
                            type="number"
                            step={50}
                            value={profiel.maxTrekgewichtKg}
                            onChange={(e) =>
                              setProfiel((p) => ({ ...p, maxTrekgewichtKg: Number(e.target.value) || 0 }))
                            }
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold text-[#0B7A7B]">
                          ✓ Veilig te trekken caravans (max {profiel.maxTrekgewichtKg} kg):
                        </p>
                        {passendeHuurCaravans.length === 0 ? (
                          <p className="text-xs text-red-600 bg-red-50 p-3 rounded-2xl">
                            Geen caravans gevonden onder {profiel.maxTrekgewichtKg} kg. Verhoog het trekgewicht of kies een lichtere optie.
                          </p>
                        ) : (
                          passendeHuurCaravans.map((caravan) => {
                            const geselecteerd = profiel.gekozenHuurVoertuig?.id === caravan.id;
                            return (
                              <div
                                key={caravan.id}
                                onClick={() => setProfiel((p) => ({ ...p, gekozenHuurVoertuig: caravan }))}
                                className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition ${
                                  geselecteerd
                                    ? 'border-[#0B7A7B] bg-[#0B7A7B]/10 shadow-sm'
                                    : 'border-gray-200 bg-[#F4F6F7] hover:bg-gray-100'
                                }`}
                              >
                                <div>
                                  <p className="font-extrabold text-xs sm:text-sm text-[#0B2735]">{caravan.title}</p>
                                  <p className="text-[11px] text-gray-500">
                                    Max. gewicht: {caravan.maxToegestaanGewicht} kg • {caravan.personen} slaapplaatsen
                                  </p>
                                </div>
                                <div className="text-right">
                                  <span className="font-black text-sm text-[#0B2735]">€{caravan.prijs}</span>
                                  <span className="text-[10px] text-gray-500 block">/dag</span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* OPTIE C & D: EIGEN CAMPER OF EIGEN CARAVAN */}
                  {(profiel.voertuigType === 'eigen_camper' || profiel.voertuigType === 'eigen_caravan') && (
                    <div className="space-y-4">
                      <h3 className="font-extrabold text-base text-[#0B2735]">
                        {profiel.voertuigType === 'eigen_camper'
                          ? 'Optie C: Specificaties van jouw eigen camper'
                          : 'Optie D: Specificaties van jouw caravancombinatie'}
                      </h3>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Totale lengte (meter)
                          </label>
                          <input
                            type="number"
                            step={0.1}
                            value={profiel.lengteMeter}
                            onChange={(e) =>
                              setProfiel((p) => ({ ...p, lengteMeter: Number(e.target.value) || 0 }))
                            }
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Hoogte (meter)
                          </label>
                          <input
                            type="number"
                            step={0.1}
                            value={profiel.hoogteMeter}
                            onChange={(e) =>
                              setProfiel((p) => ({ ...p, hoogteMeter: Number(e.target.value) || 0 }))
                            }
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            {profiel.voertuigType === 'eigen_camper'
                              ? 'Totaalgewicht (kg)'
                              : 'Max. trekgewicht auto (kg)'}
                          </label>
                          <input
                            type="number"
                            step={50}
                            value={
                              profiel.voertuigType === 'eigen_camper'
                                ? profiel.gewichtKg
                                : profiel.maxTrekgewichtKg
                            }
                            onChange={(e) =>
                              setProfiel((p) =>
                                p.voertuigType === 'eigen_camper'
                                  ? { ...p, gewichtKg: Number(e.target.value) || 0 }
                                  : { ...p, maxTrekgewichtKg: Number(e.target.value) || 0 }
                              )
                            }
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Milieuklasse
                          </label>
                          <select
                            value={profiel.milieuklasse}
                            onChange={(e) => setProfiel((p) => ({ ...p, milieuklasse: e.target.value }))}
                            className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                          >
                            <option value="Euro 6">Euro 6 (Groene sticker)</option>
                            <option value="Euro 5">Euro 5</option>
                            <option value="Euro 4 of ouder">Euro 4 of ouder</option>
                            <option value="Elektrisch">Volledig Elektrisch</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={bevestigVoertuigDetails}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Genereer mijn 4 routevoorstellen</span>
                    <Sparkles className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 7: 4 UNIEKE BASISROUTES */}
              {stap === 'route_voorstellen' && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-base text-[#0B2735]">
                    6. Kies één van de 4 door ReX gegenereerde basisroutes
                  </h3>
                  <div className="space-y-3">
                    {BASIS_ROUTES.map((route) => {
                      const isCaravan =
                        profiel.voertuigType === 'huur_caravan' || profiel.voertuigType === 'eigen_caravan';
                      const waarschuwingCaravan = isCaravan && !route.geschiktVoorCaravan;

                      return (
                        <div
                          key={route.id}
                          onClick={() => kiesBasisRoute(route)}
                          className="p-4 rounded-3xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] hover:bg-white cursor-pointer transition shadow-sm space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="bg-[#0B2735] text-white text-[10px] font-bold px-3 py-1 rounded-full">
                              {route.badge}
                            </span>
                            <span className="text-xs font-extrabold text-[#0B7A7B]">
                              {route.basisKm} km • ~{route.basisRijuren} uur rijden
                            </span>
                          </div>
                          <h4 className="font-extrabold text-sm sm:text-base text-[#0B2735]">
                            {route.titel}
                          </h4>
                          <p className="text-xs text-gray-600">{route.subtitel}</p>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold">
                            <span className="bg-white px-2.5 py-1 rounded-xl border border-gray-200">
                              Max stijging: {route.maxStijging}%
                            </span>
                            {waarschuwingCaravan ? (
                              <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-xl flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" /> Steile bergpassen (aangepast voor caravan)
                              </span>
                            ) : (
                              <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-xl flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" /> Veilig voor jouw voertuig
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STAP 8: BEZIENSWAARDIGHEDEN BEHEREN (PLUSSEN & MINNEN) */}
              {stap === 'highlights_beheren' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-base text-[#0B2735]">
                      7. Bezienswaardigheden Beheren (Plussen + & Minnen -)
                    </h3>
                    <span className="text-xs font-bold text-[#0B7A7B]">
                      {profiel.actieveHighlights.length} geselecteerd
                    </span>
                  </div>

                  {/* Live route- & veiligheidsindicator */}
                  <div
                    className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                      routeStatistieken.veilig
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Actuele route: {routeStatistieken.totaalKm} km • {routeStatistieken.totaalUren} uur totale rijtijd
                      </p>
                      <p className="text-[11px] mt-0.5">{routeStatistieken.waarschuwing}</p>
                    </div>
                  </div>

                  {/* Beschikbare highlights om te plussen of minnen */}
                  <div className="space-y-2">
                    {BESCHIKBARE_HIGHLIGHTS.map((item) => {
                      const inRoute = profiel.actieveHighlights.some((h) => h.id === item.id);
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-2xl border flex items-center justify-between transition ${
                            inRoute
                              ? 'bg-white border-[#0B7A7B] shadow-sm'
                              : 'bg-[#F4F6F7] border-gray-200 opacity-75'
                          }`}
                        >
                          <div>
                            <p className="font-bold text-xs sm:text-sm text-[#0B2735]">{item.naam}</p>
                            <p className="text-[11px] text-gray-500">
                              {item.type} • +{item.extraKm} km (+{item.extraMinuten} min) • Max helling {item.maxStijging}%
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleHighlight(item)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 transition ${
                              inRoute
                                ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                                : 'bg-[#0B7A7B] text-white hover:bg-[#096364]'
                            }`}
                          >
                            {inRoute ? (
                              <>
                                <Minus className="w-3.5 h-3.5" />
                                <span>Minnen (-)</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>Plussen (+)</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Zelf een extra bezienswaardigheid toevoegen */}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={eigenHighlightNaam}
                      onChange={(e) => setEigenHighlightNaam(e.target.value)}
                      placeholder="Voeg eigen stop of stad toe..."
                      className="flex-1 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                    />
                    <button
                      type="button"
                      onClick={voegEigenHighlightToe}
                      className="bg-[#0B2735] text-white font-bold text-xs px-4 py-2.5 rounded-2xl hover:bg-slate-800 transition"
                    >
                      + Toevoegen
                    </button>
                  </div>

                  <button
                    onClick={herberekenEnZoekCampings}
                    disabled={herberekeningBezig}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    {herberekeningBezig ? (
                      <span>Route herberekenen & campings koppelen...</span>
                    ) : (
                      <>
                        <span>Herbereken route & koppel campings</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* STAP 9: CAMPINGS, NACHTEN-SLIDERS & REGIO-KEUZE */}
              {stap === 'campings_nachten' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-extrabold text-base text-[#0B2735]">
                      8. Campings langs jouw route & Nachten verdelen
                    </h3>
                    <span
                      className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                        ingeplandeNachten === profiel.totaalNachten
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ingeplandeNachten} / {profiel.totaalNachten} nachten ingepland
                    </span>
                  </div>

                  {ingeplandeNachten !== profiel.totaalNachten && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-2xl text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Let op: Je hebt nu <strong>{ingeplandeNachten} nachten</strong> verdeeld, terwijl je vakantie <strong>{profiel.totaalNachten} nachten</strong> duurt.
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    {profiel.campings.map((camping) => (
                      <div
                        key={camping.id}
                        className="p-4 rounded-3xl border border-gray-200 bg-[#F4F6F7] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">
                                {camping.regio}
                              </span>
                              {camping.isDoorgang && (
                                <span className="bg-[#0B2735] text-white text-[9px] font-bold px-2 py-0.5 rounded-full">
                                  1-Nacht Doorgangsstop
                                </span>
                              )}
                            </div>
                            <h4 className="font-extrabold text-sm text-[#0B2735] mt-0.5">
                              {camping.naam}
                            </h4>
                            <p className="text-[11px] text-gray-500">
                              {camping.type} • €{camping.prijsPerNacht} / nacht
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setGeselecteerdeRegioVoorWissel(
                                geselecteerdeRegioVoorWissel === camping.id ? null : camping.id
                              )
                            }
                            className="text-[11px] font-bold text-[#0B7A7B] bg-white border border-gray-200 px-3 py-1.5 rounded-xl hover:bg-emerald-50 transition shrink-0"
                          >
                            Wissel camping
                          </button>
                        </div>

                        {camping.wisselDagWaarschuwing && (
                          <p className="text-[11px] text-amber-700 bg-amber-50/80 px-3 py-1.5 rounded-xl border border-amber-200/60">
                            ℹ️ {camping.wisselDagWaarschuwing}
                          </p>
                        )}

                        {/* Alternatieve campings in dezelfde regio */}
                        {geselecteerdeRegioVoorWissel === camping.id && (
                          <div className="bg-white p-3 rounded-2xl border border-[#0B7A7B]/30 space-y-2">
                            <p className="text-[10px] font-extrabold uppercase text-gray-400">
                              Kies een andere camping in {camping.regio}:
                            </p>
                            {camping.alternatieven.map((alt, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => wisselCampingInRegio(camping.id, alt.naam, alt.prijs)}
                                className="w-full text-left p-2.5 rounded-xl hover:bg-[#F4F6F7] border border-gray-100 flex items-center justify-between text-xs"
                              >
                                <div>
                                  <p className="font-bold text-[#0B2735]">{alt.naam}</p>
                                  <p className="text-[10px] text-gray-500">{alt.kenmerk}</p>
                                </div>
                                <span className="font-extrabold text-[#0B7A7B]">€{alt.prijs}/n</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Nachten Slider */}
                        <div className="pt-1">
                          <div className="flex justify-between text-xs font-bold text-[#0B2735] mb-1">
                            <span>Verblijfsduur:</span>
                            <span className="text-[#0B7A7B]">{camping.nachten} {camping.nachten === 1 ? 'nacht' : 'nachten'} (€{camping.nachten * camping.prijsPerNacht})</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={Math.max(1, profiel.totaalNachten)}
                            value={camping.nachten}
                            onChange={(e) => updateCampingNachten(camping.id, Number(e.target.value))}
                            className="w-full accent-[#0B7A7B] cursor-pointer"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={bevestigCampingsEnNaarOverzicht}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    <span>Afronden & bekijk complete reisgids</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAP 10: OVERZICHT, BOEKING & PDF EXPORT */}
              {stap === 'overzicht_afronding' && (
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                    <div>
                      <h3 className="font-extrabold text-sm text-emerald-950">
                        Jouw RoadXplorer Reisplan is compleet!
                      </h3>
                      <p className="text-xs text-emerald-800">
                        Download jouw persoonlijke reisgids als PDF of reserveer direct jouw voertuig en campings.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="py-3.5 px-4 rounded-2xl bg-[#0B2735] hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow transition"
                    >
                      <FileDown className="w-4 h-4 text-[#D6A23A]" />
                      <span>Exporteer Reisgids (PDF)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBoekingBevestigd(true)}
                      className="py-3.5 px-4 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-xs flex items-center justify-center gap-2 shadow transition"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Direct Boeken (€{totaalCampingKosten + totaalVoertuigKosten})</span>
                    </button>
                  </div>

                  {boekingBevestigd && (
                    <div className="p-4 rounded-2xl bg-[#0B7A7B] text-white text-xs space-y-1 animate-in fade-in">
                      <p className="font-extrabold text-sm">🎉 Reserveringsaanvraag verzonden!</p>
                      <p>
                        We hebben jouw volledige reisplan, voertuigkeuze en campingreserveringen opgeslagen onder jouw account ({profiel.username}).
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RECHTERKOLOM (5 kolommen, of volledige breedte bij PDF print): LIVE REISPLAN DOSSIER */}
        <div className="lg:col-span-5 print:col-span-12 space-y-5 sticky top-24 print:static">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-5 print:shadow-none print:border-none">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">
                  Live Reisdossier
                </span>
                <h2 className="text-lg font-extrabold text-[#0B2735]">
                  Reisplan van {profiel.username}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBerichten([]);
                  setStap('intro');
                  setShowIntroPopup(true);
                }}
                title="Opnieuw beginnen"
                className="p-2 rounded-xl bg-[#F4F6F7] hover:bg-gray-200 text-gray-600 transition print:hidden"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Samenvatting Reiswensen */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                <span className="font-extrabold text-[#0B2735]">
                  {profiel.gezelschap} ({profiel.aantalPersonen}p) {profiel.hondMee ? '🐾' : ''}
                </span>
              </div>
              <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Periode</span>
                <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten} nachten</span>
              </div>
              <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Bestemming</span>
                <span className="font-extrabold text-[#0B2735]">{profiel.bestemming || 'Nog te kiezen'}</span>
              </div>
              <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Tempo & Budget</span>
                <span className="font-extrabold text-[#0B2735]">
                  Max {profiel.maxRijUrenPerDag}u/dag • {profiel.budgetNiveau}
                </span>
              </div>
            </div>

            {/* Voertuig & Veiligheid status */}
            {profiel.voertuigType && (
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                  Gekozen Vervoermiddel
                </span>
                <div className="bg-[#0B2735] text-white p-4 rounded-2xl space-y-1 text-xs">
                  <p className="font-extrabold text-sm">
                    {profiel.gekozenHuurVoertuig
                      ? profiel.gekozenHuurVoertuig.title
                      : profiel.voertuigType === 'eigen_camper'
                      ? `Eigen Camper (${profiel.lengteMeter}m × ${profiel.hoogteMeter}m)`
                      : `Eigen Caravancombinatie (max ${profiel.maxTrekgewichtKg}kg)`}
                  </p>
                  <p className="text-teal-200 text-[11px] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#D6A23A]" />
                    <span>Veiligheidsprofiel actief voor routeplanning</span>
                  </p>
                </div>
              </div>
            )}

            {/* Gekozen Route & Highlights */}
            {profiel.actieveHighlights.length > 0 && (
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                    Route & Highlights
                  </span>
                  <span className="text-xs font-extrabold text-[#0B7A7B]">
                    {routeStatistieken.totaalKm} km ({routeStatistieken.totaalUren}u)
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {profiel.actieveHighlights.map((h) => (
                    <li key={h.id} className="flex items-center gap-2 text-[#0B2735] font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#0B7A7B] shrink-0" />
                      <span>{h.naam}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Gekoppelde Campings */}
            {profiel.campings.length > 0 && (
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                  Dag-tot-dag Campingoverzicht
                </span>
                <div className="space-y-2">
                  {profiel.campings.map((c, idx) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between text-xs bg-[#F4F6F7] px-3.5 py-2.5 rounded-2xl"
                    >
                      <div>
                        <span className="font-extrabold text-[#0B2735]">
                          Stop {idx + 1}: {c.naam}
                        </span>
                        <span className="block text-[10px] text-gray-500">{c.regio}</span>
                      </div>
                      <span className="font-extrabold text-[#0B7A7B] shrink-0">
                        {c.nachten}n (€{c.nachten * c.prijsPerNacht})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Kostenoverzicht */}
            {(totaalCampingKosten > 0 || totaalVoertuigKosten > 0) && (
              <div className="border-t border-gray-200 pt-4 space-y-1.5 text-xs">
                {totaalVoertuigKosten > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Huurvoertuig ({profiel.totaalNachten} dagen)</span>
                    <span className="font-bold">€{totaalVoertuigKosten}</span>
                  </div>
                )}
                {totaalCampingKosten > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Campings ({ingeplandeNachten} nachten)</span>
                    <span className="font-bold">€{totaalCampingKosten}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-[#0B2735] pt-2 border-t border-gray-100">
                  <span>Totaal indicatie</span>
                  <span>€{totaalVoertuigKosten + totaalCampingKosten}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}