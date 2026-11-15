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
  Heart,
  Send,
  X,
  Check,
  Backpack,
  BookOpen,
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
  maxStijging?: number;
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
  alternatieven: { naam: string; prijs: number; kenmerk: string }[];
}

interface ReisProfiel {
  username: string;
  gezelschap: string;
  aantalPersonen: number;
  huisdierenMee: boolean;
  startDatum: string;
  eindDatum: string;
  totaalNachten: number;
  bestemming: string;
  sfeer: string[];
  maxRijUrenPerDag: number;
  budgetNiveau: 'Budget' | 'Comfort' | 'Luxe';
  voertuigType: VoertuigKeuzeType | '';
  gewensteLuxe: string;
  rijErvaring: string;
  gekozenHuurVoertuig?: any;
  autoMerkModel: string;
  maxTrekgewichtKg: number;
  lengteMeter: number;
  hoogteMeter: number;
  gewichtKg: number;
  milieuklasse: string;
  gekozenRouteId: string;
  actieveHighlights: Highlight[];
  campings: CampingStop[];
}

// --- MOCK / DYNAMISCHE DATA ---
const BESCHIKBARE_HIGHLIGHTS: Highlight[] = [
  { id: 'h1', naam: 'Panoramisch Uitzichtpunt & Natuurgebied', type: 'Natuur', extraKm: 45, extraMinuten: 55, kindvriendelijk: true, maxStijging: 9 },
  { id: 'h2', naam: 'Historisch Stadscentrum & Cultuur', type: 'Cultuur', extraKm: 20, extraMinuten: 25, kindvriendelijk: true, maxStijging: 4 },
  { id: 'h3', naam: 'Spectaculaire Bergpas & Serpentines', type: 'Natuur', extraKm: 65, extraMinuten: 85, kindvriendelijk: false, maxStijging: 12 },
  { id: 'h4', naam: 'Family Waterpark & Klimbos', type: 'Activiteit', extraKm: 15, extraMinuten: 20, kindvriendelijk: true, maxStijging: 3 },
  { id: 'h5', naam: 'Verborgen Bergmeer & Kanotocht', type: 'Natuur', extraKm: 35, extraMinuten: 45, kindvriendelijk: true, maxStijging: 6 },
  { id: 'h6', naam: 'Oude Havenstad & Lokale Vismarkt', type: 'Stad', extraKm: 12, extraMinuten: 15, kindvriendelijk: true, maxStijging: 2 },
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
    titel: 'Optie 2: De Natuur & Offgrid Scenic Route',
    subtitel: 'Binnendoorroutes langs spectaculaire landschappen en natuurparken.',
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
  { id: 101, title: 'Volkswagen California Ocean (Compact & Offgrid)', type: 'camper', prijs: 125, personen: 4, luxe: 'Luxe', offgrid: true, stadGeschikt: true, trekgewicht: 0, leeggewicht: 2400 },
  { id: 102, title: 'Adria Twin Plus 600 Buscamper', type: 'camper', prijs: 110, personen: 3, luxe: 'Comfort', offgrid: false, stadGeschikt: true, trekgewicht: 0, leeggewicht: 2850 },
  { id: 103, title: 'Sunlight Cliff 640 Familiecamper', type: 'camper', prijs: 135, personen: 5, luxe: 'Luxe', offgrid: true, stadGeschikt: false, trekgewicht: 0, leeggewicht: 3050 },
  { id: 201, title: 'Fendt Bianco Activ 465 Caravan', type: 'caravan', prijs: 75, personen: 4, luxe: 'Luxe', maxToegestaanGewicht: 1500 },
  { id: 202, title: 'Knaus Sport 400 LK Lichtgewicht', type: 'caravan', prijs: 60, personen: 4, luxe: 'Comfort', maxToegestaanGewicht: 1100 },
  { id: 203, title: 'Dethleffs C’joy 410 QL Compact', type: 'caravan', prijs: 55, personen: 3, luxe: 'Basis', maxToegestaanGewicht: 1000 },
];

export default function ReisplannerPage() {
  const [ingelogdeUser, setIngelogdeUser] = useState<any>(null);
  const [authModus, setAuthModus] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [wachtwoord, setWachtwoord] = useState('');
  const [voornaam, setVoornaam] = useState('');
  const [authFout, setAuthFout] = useState('');
  const [authBezig, setAuthBezig] = useState(false);

  const [showIntroPopup, setShowIntroPopup] = useState(true);
  const [stap, setStap] = useState<Stap>('intro');
  const [berichten, setBerichten] = useState<ChatBericht[]>([]);
  const [rexTypt, setRexTypt] = useState(false);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [herberekeningBezig, setHerberekeningBezig] = useState(false);

  const [dbVoertuigen, setDbVoertuigen] = useState<any[]>(FALLBACK_HUURVOERTUIGEN);
  const [eigenHighlightNaam, setEigenHighlightNaam] = useState('');

  const chatEindeRef = useRef<HTMLDivElement>(null);

  const [profiel, setProfiel] = useState<ReisProfiel>({
    username: 'Reiziger',
    gezelschap: 'Stel',
    aantalPersonen: 2,
    huisdierenMee: false,
    startDatum: '2026-08-14',
    eindDatum: '2026-09-05',
    totaalNachten: 22,
    bestemming: '',
    sfeer: ['Natuur', 'Rust'],
    maxRijUrenPerDag: 4,
    budgetNiveau: 'Comfort',
    voertuigType: '',
    gewensteLuxe: 'Comfort',
    rijErvaring: 'Enige ervaring',
    autoMerkModel: '',
    maxTrekgewichtKg: 1500,
    lengteMeter: 6.0,
    hoogteMeter: 2.8,
    gewichtKg: 3100,
    milieuklasse: 'Euro 6',
    gekozenRouteId: 'route-scenic',
    actieveHighlights: BASIS_ROUTES[1].highlights,
    campings: [],
  });

  // --- AUTH & SUPABASE INITIALISATIE ---
  useEffect(() => {
    async function initData() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setIngelogdeUser(user);
          const naam = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: naam }));

          const { data: bestaandPlan } = await supabase
            .from('reisplannen')
            .select('plan_data')
            .eq('user_id', user.id)
            .single();

          if (bestaandPlan?.plan_data) {
            setProfiel(bestaandPlan.plan_data);
          }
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
            offgrid: !!v.zonnepaneel || true,
            stadGeschikt: true,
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

  // --- OPSLAAN IN LOCALSTORAGE EN SUPABASE ---
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(profiel));
    }

    if (ingelogdeUser?.id) {
      const slaOpInSupabase = async () => {
        await supabase.from('reisplannen').upsert(
          {
            user_id: ingelogdeUser.id,
            bestemming: profiel.bestemming,
            plan_data: profiel,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      };
      slaOpInSupabase();
    }
  }, [profiel, ingelogdeUser]);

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

  // --- HANDLE LOGIN / REGISTER ---
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFout('');
    setAuthBezig(true);

    try {
      if (authModus === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: wachtwoord,
          options: {
            data: { full_name: voornaam || email.split('@')[0] },
          },
        });
        if (error) throw error;
        if (data.user) {
          setIngelogdeUser(data.user);
          setProfiel((prev) => ({ ...prev, username: voornaam || email.split('@')[0] }));
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: wachtwoord,
        });
        if (error) throw error;
        if (data.user) {
          setIngelogdeUser(data.user);
          const naam = data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: naam }));
        }
      }
    } catch (err: any) {
      setAuthFout(err.message || 'Inloggen mislukt. Controleer je gegevens.');
    } finally {
      setAuthBezig(false);
    }
  };

  // --- REX TRAGE NATUURLIJKE TYPEWRITER (45ms) ---
  const stuurRexBericht = (volledigeTekst: string, volgendeStap?: Stap) => {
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
    }, 45);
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

  const startGesprek = () => {
    setShowIntroPopup(false);
    stuurRexBericht(
      `Beste ${profiel.username}, ik ben ReX, de AI-reisassistent van RoadXplorer! Wat ontzettend leuk dat we samen jouw droomreis gaan uitstippelen. Om te beginnen: wie gaan er allemaal mee op avontuur?`,
      'gezelschap'
    );
  };

  const bevestigGezelschap = () => {
    const tekst = `${profiel.gezelschap} (${profiel.aantalPersonen} personen)${profiel.huisdierenMee ? ', inclusief huisdieren 🐾' : ''}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Gezellig! Een ${profiel.gezelschap.toLowerCase()} met ${profiel.aantalPersonen} personen${profiel.huisdierenMee ? ' en huisdieren' : ''}. Wanneer willen jullie vertrekken en hoeveel nachten duurt de reis?`,
      'datums'
    );
  };

  const bevestigDatums = () => {
    const tekst = `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten).`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Top, ${profiel.totaalNachten} nachten is een prachtige reistijd! Naar welk land of regio willen jullie toe en welke sfeer zoeken jullie?`,
      'bestemming_sfeer'
    );
  };

  const bevestigBestemmingEnSfeer = () => {
    const bestemmingNaam = profiel.bestemming.trim() || 'Jullie droombestemming';
    const tekst = `Bestemming: ${bestemmingNaam}. Sfeer: ${profiel.sfeer.join(', ')}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `${bestemmingNaam} met focus op ${profiel.sfeer.join(' & ').toLowerCase()} klinkt fantastisch! Hoeveel uur willen jullie maximaal per dag rijden en welk budgetniveau past het beste bij jullie?`,
      'tempo_budget'
    );
  };

  const bevestigTempoAndBudget = () => {
    const tekst = `Maximaal ${profiel.maxRijUrenPerDag} uur rijden per dag, budgetniveau: ${profiel.budgetNiveau}.`;
    voegGebruikerAntwoordToe(tekst);
    stuurRexBericht(
      `Helder! Met welk vervoermiddel willen jullie reizen?`,
      'voertuig_keuze'
    );
  };

  const kiesVoertuigOptie = (optie: VoertuigKeuzeType, label: string) => {
    setProfiel((prev) => ({ ...prev, voertuigType: optie }));
    voegGebruikerAntwoordToe(label);

    if (optie === 'huur_camper') {
      stuurRexBericht(
        `Ik selecteer op basis van jullie wensen de beste huurcampers met slimme match-percentages!`,
        'voertuig_details'
      );
    } else if (optie === 'huur_caravan') {
      stuurRexBericht(
        `Vul het merk/model van jullie auto en het maximale trekgewicht in voor een veilige match.`,
        'voertuig_details'
      );
    } else {
      stuurRexBericht(
        `Vul jullie voertuigspecificaties in zodat ik steile wegen en milieuzones kan controleren.`,
        'voertuig_details'
      );
    }
  };

  const bevestigVoertuigDetails = () => {
    voegGebruikerAntwoordToe(`Voertuigspecificaties en match-check opgeslagen.`);
    stuurRexBericht(
      `Alle gegevens zijn verwerkt! Ik heb 4 unieke routes voor ${profiel.bestemming || 'jullie bestemming'} gegenereerd. Welke spreekt jullie het meeste aan?`,
      'route_voorstellen'
    );
  };

  const kiesBasisRoute = (route: RouteOptie) => {
    setProfiel((prev) => ({ ...prev, gekozenRouteId: route.id, actieveHighlights: route.highlights }));
    voegGebruikerAntwoordToe(`Gekozen route: ${route.titel}`);
    stuurRexBericht(
      `Uitstekende keuze! Beheer hieronder de tussenstops met "Voeg toe (+)" of "Verwijder (-)".`,
      'highlights_beheren'
    );
  };

  const toggleHighlight = (item: Highlight) => {
    setProfiel((prev) => {
      const bestaat = prev.actieveHighlights.some((h) => h.id === item.id);
      return {
        ...prev,
        actieveHighlights: bestaat
          ? prev.actieveHighlights.filter((h) => h.id !== item.id)
          : [...prev.actieveHighlights, item],
      };
    });
  };

  const herberekenEnZoekCampings = () => {
    setHerberekeningBezig(true);
    voegGebruikerAntwoordToe(`Highlights bijgewerkt (${profiel.actieveHighlights.length} stuks). Route herberekend.`);

    setTimeout(() => {
      const n = profiel.totaalNachten;
      const best = profiel.bestemming || 'de regio';
      const gegenereerdeCampings: CampingStop[] = [
        {
          id: 'camp-1',
          regio: `Doorgangsregio ${best}`,
          naam: 'Transit & Nature Camp',
          type: 'Doorgangscamping',
          prijsPerNacht: 32,
          nachten: 2,
          isDoorgang: true,
          alternatieven: [{ naam: 'Groene Autobahn Stop', prijs: 25, kenmerk: 'Snelle check-in' }],
        },
        {
          id: 'camp-2',
          regio: `Hart van ${best}`,
          naam: profiel.sfeer.includes('Natuur') ? 'Eco & Natuurcamping' : 'City & Nature Resort',
          type: 'Natuurcamping',
          prijsPerNacht: 42,
          nachten: Math.max(5, Math.floor(n / 2)),
          isDoorgang: false,
          alternatieven: [{ naam: 'Panorama Bergmeer Camping', prijs: 38, kenmerk: 'Direct aan water' }],
        },
        {
          id: 'camp-3',
          regio: `Kust & Terugreis ${best}`,
          naam: 'Zeezicht Camping',
          type: 'Gezinscamping',
          prijsPerNacht: 45,
          nachten: n - 2 - Math.max(5, Math.floor(n / 2)),
          isDoorgang: false,
          alternatieven: [{ naam: 'Duincamping De Vuurtoren', prijs: 39, kenmerk: 'Kindvriendelijk' }],
        },
      ];

      setProfiel((prev) => ({ ...prev, campings: gegenereerdeCampings }));
      setHerberekeningBezig(false);
      stuurRexBericht(`Campings gekoppeld! Pas hierna de nachten aan.`, 'campings_nachten');
    }, 800);
  };

  const updateCampingNachten = (id: string, nieuweNachten: number) => {
    setProfiel((prev) => ({
      ...prev,
      campings: prev.campings.map((c) => (c.id === id ? { ...c, nachten: nieuweNachten } : c)),
    }));
  };

  const ingeplandeNachten = useMemo(
    () => profiel.campings.reduce((sum, c) => sum + c.nachten, 0),
    [profiel.campings]
  );

  const bevestigCampingsEnNaarOverzicht = () => {
    voegGebruikerAntwoordToe(`Campings bevestigd (${ingeplandeNachten} nachten).`);
    stuurRexBericht(`Jouw reisplan is gereed! Bekijk hieronder het eindoverschot.`, 'overzicht_afronding');
  };

  const bewijsbareMatchVoertuigen = useMemo(() => {
    return dbVoertuigen.map((v) => {
      let score = 75;
      if (profiel.sfeer.includes('Natuur') && v.offgrid) score += 15;
      if (profiel.sfeer.includes('Stad') && v.stadGeschikt) score += 10;
      if (v.personen >= profiel.aantalPersonen) score += 10;
      if (profiel.budgetNiveau === 'Luxe' && v.luxe === 'Luxe') score += 10;
      if (profiel.budgetNiveau === 'Budget' && v.prijs < 70) score += 15;
      const matchPct = Math.min(98, Math.max(62, score));
      return { ...v, matchPct };
    }).sort((a, b) => b.matchPct - a.matchPct);
  }, [dbVoertuigen, profiel.sfeer, profiel.aantalPersonen, profiel.budgetNiveau]);

  const displayBestemming = profiel.bestemming.trim() || 'Jouw bestemming';

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-24 print:bg-white print:pb-0">
      
      {/* INTRO POPUP MODAL (VERPLICHT INLOGGEN / REGISTREREN) */}
      {showIntroPopup && (
        <div className="fixed inset-0 z-50 bg-[#0B2735]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl border border-gray-100 text-center space-y-6 relative overflow-hidden">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white flex items-center justify-center text-4xl mx-auto shadow-lg ring-4 ring-[#D6A23A]/40">
              🤖
            </div>

            {!ingelogdeUser ? (
              <div className="space-y-4 text-left">
                <div className="text-center space-y-1">
                  <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                    Persoonlijk Reisprofiel
                  </span>
                  <h2 className="text-xl font-extrabold text-[#0B2735]">
                    Log in om je reis met ReX op te slaan
                  </h2>
                  <p className="text-xs text-gray-500">
                    Zo blijven al jouw routes, voertuiggegevens en campings veilig bewaard in jouw account.
                  </p>
                </div>

                <div className="flex bg-[#F4F6F7] p-1 rounded-2xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setAuthModus('login')}
                    className={`flex-1 py-2 rounded-xl transition ${
                      authModus === 'login' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'
                    }`}
                  >
                    Inloggen
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModus('register')}
                    className={`flex-1 py-2 rounded-xl transition ${
                      authModus === 'register' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'
                    }`}
                  >
                    Account aanmaken
                  </button>
                </div>

                <form onSubmit={handleAuth} className="space-y-3">
                  {authModus === 'register' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                        Voornaam (zo spreekt ReX je aan)
                      </label>
                      <input
                        type="text"
                        required
                        value={voornaam}
                        onChange={(e) => setVoornaam(e.target.value)}
                        placeholder="Bijv. Sander"
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                      E-mailadres
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="naam@voorbeeld.nl"
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                      Wachtwoord
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={wachtwoord}
                      onChange={(e) => setWachtwoord(e.target.value)}
                      placeholder="Minimaal 6 tekens"
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                    />
                  </div>

                  {authFout && (
                    <p className="text-[11px] text-red-600 bg-red-50 p-2.5 rounded-xl font-semibold">
                      {authFout}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBezig}
                    className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition"
                  >
                    {authBezig
                      ? 'Even geduld...'
                      : authModus === 'login'
                      ? 'Inloggen & doorgaan'
                      : 'Registreren & doorgaan'}
                  </button>
                </form>

                <div className="text-center pt-1">
                  <Link href="/" className="text-xs text-gray-400 hover:text-gray-600 underline">
                    Terug naar homepage
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                    Ingelogd als {profiel.username}
                  </span>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#0B2735]">
                    Beste {profiel.username}, ik ben ReX!
                  </h2>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Ik ben de persoonlijke AI-assistent van <strong className="text-[#0B2735]">RoadXplorer</strong>. Al jouw antwoorden en routes worden direct opgeslagen in jouw account.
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
              </>
            )}
          </div>
        </div>
      )}

      {/* HEADER BALK */}
      <div className="bg-[#0B2735] text-white py-6 px-4 sm:px-8 shadow-md print:hidden">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0B7A7B] flex items-center justify-center text-2xl shadow-inner border border-white/15">
              🤖
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  ReX AI Reisplanner {profiel.bestemming ? `— Bestemming: ${profiel.bestemming}` : ''}
                </h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                  Live
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">
                Volledig gepersonaliseerd voor {profiel.username} ({profiel.totaalNachten} nachten).
              </p>
            </div>
          </div>
          <Link href="/" className="text-xs text-gray-300 hover:text-white underline">
            &larr; Terug naar homepage
          </Link>
        </div>
      </div>

      {/* ALS DE REIS KLAAR IS: TOON DE EXACTE FOTO-LAYOUT */}
      {stap === 'overzicht_afronding' ? (
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8 animate-in fade-in duration-500">
          
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Reis</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">Reis naar {displayBestemming}</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">{profiel.startDatum} t/m {profiel.eindDatum} ({profiel.totaalNachten} dagen)</p>
              </div>
              <button onClick={() => setStap('bestemming_sfeer')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
                <span>Bekijk reis</span> &rarr;
              </button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Voertuig</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{profiel.gekozenHuurVoertuig?.title || 'Volkswagen Crafter'}</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Van {profiel.startDatum} - {profiel.eindDatum}</p>
              </div>
              <button onClick={() => setStap('voertuig_keuze')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
                <span>Bekijk voertuig</span> &rarr;
              </button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Campings</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{profiel.campings.length} campings</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Geselecteerd &amp; gekoppeld</p>
              </div>
              <button onClick={() => setStap('campings_nachten')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
                <span>Bekijk campings</span> &rarr;
              </button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Uitrusting</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">Pakket B - Gezin</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Gereserveerd</p>
              </div>
              <button onClick={() => alert('Uitrusting beheer geopend')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
                <span>Bekijk uitrusting</span> &rarr;
              </button>
            </div>

            <div className="bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white rounded-3xl p-5 shadow-md flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-teal-200 uppercase tracking-wider">Reis gereed</span>
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-10 h-10 rounded-full bg-[#D6A23A] text-[#0B2735] font-black flex items-center justify-center text-xs shadow">
                    78%
                  </div>
                  <div className="text-[11px] space-y-0.5">
                    <p>✓ Voertuig geregeld</p>
                    <p>✓ Route gepland</p>
                  </div>
                </div>
              </div>
              <button onClick={() => window.print()} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-2xl transition text-xs font-bold">
                Checklist &rarr;
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4 max-h-[700px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-[#0B2735]">Dagplanning</h3>
                <span className="text-xs font-bold text-gray-400">{profiel.totaalNachten} dagen</span>
              </div>

              <div className="space-y-3">
                {profiel.actieveHighlights.map((h, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-[#F4F6F7] border border-gray-100 flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-[#0B7A7B] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="text-xs space-y-0.5">
                      <p className="font-extrabold text-[#0B2735]">Dag {idx + 1} • {h.naam}</p>
                      <p className="text-gray-500">+{h.extraKm} km • ~{h.extraMinuten} min rijden</p>
                    </div>
                  </div>
                ))}
              </div>

              <button onClick={() => setStap('highlights_beheren')} className="w-full bg-[#0B2735] text-white font-bold py-3 rounded-2xl text-xs hover:bg-slate-800 transition shadow">
                Volledige dagplanning &amp; highlights beheren
              </button>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl p-4 border border-gray-200 shadow-sm relative h-[700px] flex flex-col justify-between overflow-hidden">
              <div className="absolute inset-0 bg-cover bg-center opacity-85" style={{ backgroundImage: `url('/homepage background.webp')` }} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              <div className="relative z-10 flex justify-between items-center bg-white/90 backdrop-blur px-4 py-2.5 rounded-2xl shadow">
                <span className="font-bold text-xs text-[#0B2735]">📍 Bestemming: {displayBestemming}</span>
                <span className="text-xs text-emerald-700 font-extrabold">● Live GPS Actief</span>
              </div>

              <div className="relative z-10 space-y-3 bg-white/95 backdrop-blur p-4 rounded-2xl shadow-xl">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Weer op je bestemming</span>
                  <span className="text-amber-500">☀️ 22°C</span>
                </div>
                <div className="border-t pt-2 text-xs">
                  <p className="font-extrabold text-[#0B2735]">Notities voor jouw reis:</p>
                  <p className="text-gray-600 text-[11px] mt-0.5">• Paspoorten &amp; rijbewijzen gecheckt<br />• Campingcard ACSI meegenomen</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="flex items-center gap-3 border-b pb-3">
                <div className="w-10 h-10 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xl shadow">🤖</div>
                <div>
                  <h4 className="font-extrabold text-sm text-[#0B2735]">ReX • Online</h4>
                  <p className="text-[10px] text-gray-500">Jouw AI reismaatje</p>
                </div>
              </div>

              <div className="space-y-3 text-xs bg-[#F4F6F7] p-3.5 rounded-2xl">
                <p className="font-semibold text-[#0B2735]">Hoi {profiel.username}! 👋</p>
                <p className="text-gray-600">Jouw reis naar {displayBestemming} ziet er geweldig uit! Wil je nog tips voor onderweg of extra campings toevoegen?</p>
              </div>

              <div className="space-y-2">
                <button onClick={() => alert('ReX past de route aan op basis van jouw wensen!')} className="w-full bg-[#0B2735] text-white text-xs font-bold py-2.5 rounded-xl hover:bg-slate-800 transition">
                  Pas route aan
                </button>
                <button onClick={() => window.print()} className="w-full bg-[#D6A23A] text-[#0B2735] text-xs font-extrabold py-2.5 rounded-xl hover:bg-yellow-500 transition">
                  Exporteer complete reisgids (PDF)
                </button>
              </div>
            </div>

          </div>

        </div>
      ) : (
        /* NORMAAL GESPREK MET REX */
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          <div className="lg:col-span-7 space-y-6 print:hidden">
            
            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 max-h-[460px] overflow-y-auto">
              {berichten.map((msg) => (
                <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-sm ${msg.afzender === 'rex' ? 'bg-[#0B7A7B] text-white' : 'bg-[#D6A23A] text-[#0B2735]'}`}>
                    {msg.afzender === 'rex' ? '🤖' : profiel.username.charAt(0).toUpperCase()}
                  </div>
                  <div className={`max-w-[82%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${msg.afzender === 'rex' ? 'bg-[#F4F6F7] text-[#0B2735] rounded-tl-md' : 'bg-[#0B2735] text-white rounded-tr-md'}`}>
                    <p>{msg.tekst}</p>
                    <span className={`block text-[9px] mt-1 ${msg.afzender === 'rex' ? 'text-gray-400' : 'text-gray-300 text-right'}`}>{msg.tijdstip}</span>
                  </div>
                </div>
              ))}

              {rexTypt && (
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0 shadow-sm">🤖</div>
                  <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm">
                    <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-4 bg-[#0B7A7B] ml-1 animate-pulse align-middle" /></p>
                    <span className="block text-[10px] text-[#0B7A7B] font-semibold mt-1">ReX typt zorgvuldig...</span>
                  </div>
                </div>
              )}
              <div ref={chatEindeRef} />
            </div>

            {!rexTypt && stap !== 'intro' && (
              <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5">
                
                {stap === 'gezelschap' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                      <Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Wie gaan er mee op reis?
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {['Solo', 'Stel', 'Gezin met jonge kinderen', 'Vriendengroep'].map((optie) => (
                        <button
                          key={optie} type="button"
                          onClick={() => setProfiel((p) => ({ ...p, gezelschap: optie }))}
                          className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B2735]' : 'bg-[#F4F6F7] text-[#0B2735] border-gray-200 hover:bg-gray-100'}`}
                        >
                          {optie}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Aantal personen</label>
                        <input
                          type="number" min={1} max={8}
                          value={profiel.aantalPersonen}
                          onChange={(e) => setProfiel((p) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))}
                          className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none"
                        />
                      </div>
                      <div className="flex items-end">
                        <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 w-full cursor-pointer">
                          <input
                            type="checkbox"
                            checked={profiel.huisdierenMee}
                            onChange={(e) => setProfiel((p) => ({ ...p, huisdierenMee: e.target.checked }))}
                            className="w-4 h-4 accent-[#0B7A7B]"
                          />
                          <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren mee op reis</span>
                        </label>
                      </div>
                    </div>

                    <button onClick={bevestigGezelschap} className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2">
                      <span>Bevestig gezelschap</span> <Send className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {stap === 'datums' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                      <Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Kies jullie reisdatums
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Vertrekdatum</label>
                        <input
                          type="date" value={profiel.startDatum}
                          onChange={(e) => setProfiel((p) => ({ ...p, startDatum: e.target.value }))}
                          className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Retourdatum</label>
                        <input
                          type="date" value={profiel.eindDatum}
                          onChange={(e) => setProfiel((p) => ({ ...p, eindDatum: e.target.value }))}
                          className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none"
                        />
                      </div>
                    </div>
                    <div className="bg-[#0B7A7B]/10 text-[#0B7A7B] px-4 py-2.5 rounded-2xl text-xs font-bold">
                      Totale reisduur: {profiel.totaalNachten} nachten
                    </div>
                    <button onClick={bevestigDatums} className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2">
                      <span>Datums opslaan</span> <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {stap === 'bestemming_sfeer' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                      <Compass className="w-5 h-5 text-[#0B7A7B]" /> 3. Bestemming &amp; Sfeer
                    </h3>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Waar willen jullie heen?</label>
                      <input
                        type="text" value={profiel.bestemming}
                        onChange={(e) => setProfiel((p) => ({ ...p, bestemming: e.target.value }))}
                        placeholder="Bijv. Zweden, Frankrijk, Italië..."
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">Gewenste sfeer</label>
                      <div className="flex flex-wrap gap-2">
                        {['Natuur', 'Rust', 'Actief', 'Strand', 'Stad', 'Cultuur'].map((sfeerOptie) => {
                          const actief = profiel.sfeer.includes(sfeerOptie);
                          return (
                            <button
                              key={sfeerOptie} type="button"
                              onClick={() => setProfiel((p) => ({ ...p, sfeer: actief ? p.sfeer.filter((s) => s !== sfeerOptie) : [...p.sfeer, sfeerOptie] }))}
                              className={`px-4 py-2 rounded-full text-xs font-bold border transition ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735] border-gray-200'}`}
                            >
                              {actief ? `✓ ${sfeerOptie}` : sfeerOptie}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <button onClick={bevestigBestemmingEnSfeer} className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2">
                      <span>Verder naar tempo &amp; budget</span> <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {stap === 'tempo_budget' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                      <Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Reistempo &amp; Budgetniveau
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-[#0B2735] mb-1">
                        Max rij-uren per dag: <span className="text-[#0B7A7B]">{profiel.maxRijUrenPerDag} uur</span>
                      </label>
                      <input
                        type="range" min={2} max={8} step={1} value={profiel.maxRijUrenPerDag}
                        onChange={(e) => setProfiel((p) => ({ ...p, maxRijUrenPerDag: Number(e.target.value) }))}
                        className="w-full accent-[#0B7A7B] cursor-pointer"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {(['Budget', 'Comfort', 'Luxe'] as const).map((niveau) => (
                        <button
                          key={niveau} type="button"
                          onClick={() => setProfiel((p) => ({ ...p, budgetNiveau: niveau }))}
                          className={`py-3 px-4 rounded-2xl border text-xs font-extrabold ${profiel.budgetNiveau === niveau ? 'bg-[#0B2735] text-white border-[#0B2735]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}
                        >
                          {niveau}
                        </button>
                      ))}
                    </div>
                    <button onClick={bevestigTempoAndBudget} className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2">
                      <span>Naar voertuigselectie</span> <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {stap === 'voertuig_keuze' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                      <Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Kies jouw vervoermiddel
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button type="button" onClick={() => kiesVoertuigOptie('huur_camper', 'Camper huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie A</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Camper huren (met Match %)</p>
                      </button>
                      <button type="button" onClick={() => kiesVoertuigOptie('huur_caravan', 'Caravan huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie B</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Caravan huren &amp; trekauto check</p>
                      </button>
                    </div>
                  </div>
                )}

                {stap === 'voertuig_details' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base text-[#0B2735]">
                      Slimme Voertuig Match voor {displayBestemming}
                    </h3>
                    <div className="space-y-2">
                      {bewijsbareMatchVoertuigen.map((v) => {
                        const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                        return (
                          <div
                            key={v.id}
                            onClick={() => setProfiel((p) => ({ ...p, gekozenHuurVoertuig: v }))}
                            className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition ${isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10' : 'border-gray-200 bg-[#F4F6F7]'}`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="bg-emerald-800 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                                  {v.matchPct}% Match
                                </span>
                                <p className="font-extrabold text-xs text-[#0B2735]">{v.title}</p>
                              </div>
                              <p className="text-[11px] text-gray-500 mt-1">{v.personen} personen • €{v.prijs}/dag {v.offgrid ? '• ⚡ Offgrid geschikt' : ''}</p>
                            </div>
                            <span className="text-xs font-bold text-[#0B7A7B]">{isGekozen ? 'Geselecteerd ✓' : 'Kies'}</span>
                          </div>
                        );
                      })}
                    </div>
                    <button onClick={bevestigVoertuigDetails} className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow transition flex items-center justify-center gap-2">
                      <span>Genereer 4 routevoorstellen</span> <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {stap === 'route_voorstellen' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base text-[#0B2735]">6. Kies basisroute voor {displayBestemming}</h3>
                    <div className="space-y-3">
                      {BASIS_ROUTES.map((route) => (
                        <div key={route.id} onClick={() => kiesBasisRoute(route)} className="p-4 rounded-3xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] cursor-pointer space-y-1">
                          <span className="bg-[#0B2735] text-white text-[10px] font-bold px-3 py-0.5 rounded-full">{route.badge}</span>
                          <h4 className="font-extrabold text-sm text-[#0B2735]">{route.titel}</h4>
                          <p className="text-xs text-gray-600">{route.subtitel}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {stap === 'highlights_beheren' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base text-[#0B2735]">7. Voeg toe (+) / Verwijder (-)</h3>
                      <span className="text-xs font-bold text-[#0B7A7B]">{profiel.actieveHighlights.length} geselecteerd</span>
                    </div>

                    <div className="space-y-2">
                      {BESCHIKBARE_HIGHLIGHTS.map((item) => {
                        const inRoute = profiel.actieveHighlights.some((h) => h.id === item.id);
                        return (
                          <div key={item.id} className="p-3 rounded-2xl border flex items-center justify-between bg-white">
                            <div>
                              <p className="font-bold text-xs text-[#0B2735]">{item.naam}</p>
                              <p className="text-[11px] text-gray-500">+{item.extraKm} km • +{item.extraMinuten} min</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleHighlight(item)}
                              className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 ${inRoute ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-[#0B7A7B] text-white'}`}
                            >
                              {inRoute ? <><Minus className="w-3.5 h-3.5" /><span>Verwijder (-)</span></> : <><Plus className="w-3.5 h-3.5" /><span>Voeg toe (+)</span></>}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <button onClick={herberekenEnZoekCampings} disabled={herberekeningBezig} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow">
                      {herberekeningBezig ? 'Route herberekenen...' : 'Herbereken route & koppel campings'}
                    </button>
                  </div>
                )}

                {stap === 'campings_nachten' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="font-extrabold text-base text-[#0B2735]">8. Campings &amp; Nachten verdelen</h3>
                      <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                        {ingeplandeNachten} / {profiel.totaalNachten} nachten
                      </span>
                    </div>
                    <div className="space-y-3">
                      {profiel.campings.map((c) => (
                        <div key={c.id} className="p-4 rounded-3xl border bg-[#F4F6F7] space-y-2">
                          <p className="font-extrabold text-xs text-[#0B2735]">{c.naam} ({c.regio})</p>
                          <input
                            type="range" min={1} max={15} value={c.nachten}
                            onChange={(e) => updateCampingNachten(c.id, Number(e.target.value))}
                            className="w-full accent-[#0B7A7B]"
                          />
                          <p className="text-[11px] text-[#0B7A7B] font-bold">{c.nachten} nachten (€{c.nachten * c.prijsPerNacht})</p>
                        </div>
                      ))}
                    </div>
                    <button onClick={bevestigCampingsEnNaarOverzicht} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow">
                      Bekijk complete reisdashboard
                    </button>
                  </div>
                )}

              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5 sticky top-24">
            <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Live Reisdossier</span>
              <h2 className="text-lg font-extrabold text-[#0B2735]">Reis naar {displayBestemming}</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                  <span className="font-extrabold text-[#0B2735]">{profiel.gezelschap} ({profiel.aantalPersonen}p) {profiel.huisdierenMee ? '🐾' : ''}</span>
                </div>
                <div className="bg-[#F4F6F7] p-3 rounded-2xl">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Periode</span>
                  <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten} nachten</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}