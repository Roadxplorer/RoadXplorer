'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Sparkles, Lock, MessageSquare, Map, Plus, ArrowRight, CheckCircle2, Loader2, User } from 'lucide-react';

import AuthModal from './components/authmodal';
import DagDetailModal from './components/dagdetailmodal';
import ChatWizard from './components/chatwizard';
import ReisDashboard from './components/reisdashboard';
import InteractieveKaart from './components/interactievekaart';

type Stap =
  | 'intro'
  | 'gezelschap'
  | 'datums'
  | 'bestemming_sfeer'
  | 'tempo_budget'
  | 'voertuig_keuze'
  | 'voertuig_details'
  | 'route_voorstellen'
  | 'overzicht_afronding';

type VoertuigKeuzeType = 'huur_camper' | 'huur_caravan' | 'eigen_camper' | 'eigen_caravan';

interface ChatBericht {
  id: string;
  afzender: 'rex' | 'gebruiker';
  tekst: string;
  tijdstip: string;
}

interface ReisProfiel {
  username: string;
  gezelschap: string;
  voorWie?: string;
  aantalPersonen: number;
  aantalKinderen: number;
  huisdierenMee: boolean;
  startDatum: string;
  eindDatum: string;
  totaalNachten: number;
  bestemming: string;
  vertrekLocatie: string;
  aankomstLocatie: string;
  locatiesZelfde: boolean;
  specifiekeWensen: string;
  sfeer: string[];
  maxRijUrenHeenreis: number;
  maxRijUrenOpBestemming: number;
  budgetNiveau: 'Budget' | 'Comfort' | 'Luxe';
  voertuigType: VoertuigKeuzeType | '';
  gekozenHuurVoertuig?: any;
  autoMerkModel: string;
  maxTrekgewichtKg: number;
  lengteMeter: number;
  hoogteMeter: number;
  gewichtKg: number;
  milieuklasse: string;
  dagPlanningsLijst: any[];
  interessanteBezienswaardighedenKaart: any[];
  rexAdvies: string;
  notities: string;
  multiCountryLijst?: string[];
  gekozenRouteOptie?: string;
  camperErvaring?: string;
  reisritme?: string;
  campingVoorkeur?: string;
  tolwegenVoorkeur?: string;
  specifiekeInteresses?: string[];
}

export default function ReisplannerPage() {
  const [ingelogdeUser, setIngelogdeUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModus, setAuthModus] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [wachtwoord, setWachtwoord] = useState('');
  const [voornaam, setVoornaam] = useState('');
  const [authFout, setAuthFout] = useState('');
  const [authBezig, setAuthBezig] = useState(false);

  const [showIntroPopup, setShowIntroPopup] = useState(false);
  const [stap, setStap] = useState<Stap>('intro');
  const [returnToStap, setReturnToStap] = useState<Stap>('overzicht_afronding');
  const [berichten, setBerichten] = useState<ChatBericht[]>([]);
  const [rexTypt, setRexTypt] = useState(false);
  const [dbVoertuigen, setDbVoertuigen] = useState<any[]>([]);
  const [voertuigenLaden, setVoertuigenLaden] = useState(true);

  const [actieveDagDetail, setActieveDagDetail] = useState<any | null>(null);
  const [premiumLimitReached, setPremiumLimitReached] = useState(false);
  const isPremium = Boolean(ingelogdeUser?.user_metadata?.is_premium === true);

  const handleUpgradePremium = async () => {
    try {
      const res = await fetch('/api/stripe-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.fout || 'Kon Premium-checkout niet starten.');
      }
    } catch (e: any) {
      alert('Fout bij starten Premium-betaling: ' + e.message);
    }
  };

  const DEFAULT_PROFIEL: ReisProfiel = {
    username: 'Reiziger',
    gezelschap: '',
    aantalPersonen: 2,
    aantalKinderen: 0,
    huisdierenMee: false,
    startDatum: '',
    eindDatum: '',
    totaalNachten: 0,
    bestemming: '',
    vertrekLocatie: '',
    aankomstLocatie: '',
    locatiesZelfde: false,
    specifiekeWensen: '',
    sfeer: [],
    maxRijUrenHeenreis: 6,
    maxRijUrenOpBestemming: 2,
    budgetNiveau: 'Comfort',
    voertuigType: '',
    autoMerkModel: '',
    maxTrekgewichtKg: 1500,
    lengteMeter: 6.0,
    hoogteMeter: 2.8,
    gewichtKg: 3100,
    milieuklasse: 'Euro 6',
    dagPlanningsLijst: [],
    interessanteBezienswaardighedenKaart: [],
    rexAdvies: '',
    notities: '',
    multiCountryLijst: [],
    gekozenRouteOptie: undefined,
    camperErvaring: undefined,
    reisritme: 'Evenwichtig tempo',
    campingVoorkeur: undefined,
    tolwegenVoorkeur: undefined,
    specifiekeInteresses: undefined,
  };

  const [profiel, setProfiel] = useState<ReisProfiel>(DEFAULT_PROFIEL);

  useEffect(() => {
    async function initData() {
      setVoertuigenLaden(true);
      setAuthLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setIngelogdeUser(user);
          let naam = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Reiziger';
          if (naam.toLowerCase() === 'rx') naam = 'Reiziger';

          // /reisplanner is ALTIJD een verse start van de ReX-chatwizard.
          // Het eerder opgeslagen reisplan (reisdashboard) wordt NIET hier geladen,
          // maar uitsluitend getoond via Mijn Account -> Reiziger -> Mijn Reis.
          setProfiel({ ...DEFAULT_PROFIEL, username: naam });
          setStap('gezelschap');

          // /reisplanner is ALTIJD een verse start van de ReX-chatwizard.
          localStorage.removeItem('roadxplorer_rex_reisplan');
        } else {
          setIngelogdeUser(null);
          setStap('intro');
        }

        const { data: voertuigenData, error } = await supabase
          .from('voertuigen')
          .select('*')
          .eq('status', 'Actief');

        if (!error && voertuigenData) {
          const mapped = voertuigenData.map((v: any) => ({
            id: v.id,
            title: v.title || 'Onbekend Voertuig',
            type: v.type?.toLowerCase().includes('caravan') ? 'caravan' : 'camper',
            prijs: Number(String(v.prijs || '0').replace(/\D/g, '')) || 0,
            personen: Number(v.personen) || 2,
            luxe: v.model || 'Standaard',
            offgrid: Boolean(v.zonnepaneel),
            lengte: Number(v.lengte) || 6.0,
            hoogte: Number(v.hoogte) || 0,
            maxToegestaanGewicht: Number(v.max_gewicht) || 1350,
            foto: v.foto_urls?.[0] || '/homepage background.webp',
            lat: v.lat ? Number(v.lat) : 51.3705,
            lng: v.lng ? Number(v.lng) : 6.1724,
          }));
          setDbVoertuigen(mapped);
        }
      } catch (err) {
        console.error('Init error:', err);
      } finally {
        setVoertuigenLaden(false);
        setAuthLoading(false);
      }
    }
    initData();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setIngelogdeUser(session.user);
        let naam = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Reiziger';
        if (naam.toLowerCase() === 'rx') naam = 'Reiziger';
        setProfiel((prev) => ({ ...prev, username: naam }));
        setStap((prev) => (prev === 'intro' ? 'gezelschap' : prev));
      } else {
        setIngelogdeUser(null);
        setStap('intro');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && profiel.bestemming) {
      localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(profiel));
    }

    // BELANGRIJK: overschrijf het opgeslagen reisplan in Supabase NIET zolang de
    // wizard nog bezig is. Er wordt pas weggeschreven zodra er een volledige
    // dagplanning is (dagPlanningsLijst gevuld). Zo blijft het eerdere
    // reisdashboard onder "Mijn Reis" intact tijdens een verse chat-sessie.
    if (ingelogdeUser?.id && profiel.bestemming && Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0) {
      const slaOpInSupabase = async () => {
        try {
          // Controleer hoeveel reizen de user al heeft opgeslagen (max 3 voor Free-account)
          const { count, error: countError } = await supabase
            .from('reisplannen')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', ingelogdeUser.id);

          if (countError) {
            const msg = countError.message || '';
            const missingTable = msg.includes('Could not find the table') || (msg.includes('relation') && msg.includes('does not exist')) || countError.code === '42P01';
            if (!missingTable) console.warn('Supabase trip-count mislukt:', countError.message);
          }

          if (!isPremium && (count || 0) >= 3) {
            setPremiumLimitReached(true);
            return;
          }

          const { error } = await supabase.from('reisplannen').insert(
            {
              user_id: ingelogdeUser.id,
              bestemming: profiel.bestemming,
              plan_data: profiel,
              updated_at: new Date().toISOString(),
            }
          );
          if (error) {
            const msg = error.message || '';
            const missingTable = msg.includes('Could not find the table') || (msg.includes('relation') && msg.includes('does not exist')) || error.code === '42P01';
            if (!missingTable) console.warn('Supabase autosave mislukt:', error.message);
          }
        } catch (e) {
          console.warn('Supabase autosave fout:', e);
        }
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
      } else {
        setProfiel((prev) => ({ ...prev, totaalNachten: 0 }));
      }
    }
  }, [profiel.startDatum, profiel.eindDatum]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFout('');
    setAuthBezig(true);
    try {
      if (authModus === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: wachtwoord,
          options: { data: { full_name: voornaam || email.split('@')[0] } },
        });
        if (error) throw error;
        if (data.user) {
          setIngelogdeUser(data.user);
          let n = voornaam || email.split('@')[0];
          if (n.toLowerCase() === 'rx') n = 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: n }));
          setShowIntroPopup(false);
          setStap('gezelschap');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: wachtwoord });
        if (error) throw error;
        if (data.user) {
          setIngelogdeUser(data.user);
          let naam = data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Reiziger';
          if (naam.toLowerCase() === 'rx') naam = 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: naam }));
          setShowIntroPopup(false);
          setStap('gezelschap');
        }
      }
    } catch (err: any) {
      setAuthFout(err.message || 'Inloggen mislukt.');
    } finally {
      setAuthBezig(false);
    }
  };

  const startGesprek = () => {
    setShowIntroPopup(false);
    setStap('gezelschap');
  };

  const intelligenteVoertuigen = useMemo(() => {
    const gewenstType = profiel.voertuigType === 'huur_caravan' ? 'caravan' : 'camper';
    const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);
    const sfeerLijst = Array.isArray(profiel.sfeer) ? profiel.sfeer : [];
    const isSteden = sfeerLijst.some((s: string) => s.toLowerCase().includes('stad') || s.toLowerCase().includes('cultuur'));
    const isNatuur = sfeerLijst.some((s: string) => s.toLowerCase().includes('natuur') || s.toLowerCase().includes('off-grid') || s.toLowerCase().includes('avontuur') || s.toLowerCase().includes('hike'));
    const isMultiCountry = Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 1;
    const bestemming = (profiel.bestemming || '').toLowerCase();

    return dbVoertuigen
      .filter((v) => v.type === gewenstType)
      .map((v) => {
        let score = 82;
        const redenen: string[] = [];

        // 1. Gezelschap & slaapplaatsen
        if (v.personen < totaalReizigers) {
          score -= 35;
          redenen.push(`⚠️ Slechts ${v.personen} slaapplaatsen (${totaalReizigers} reizigers)`);
        } else if (v.personen === totaalReizigers || v.personen === totaalReizigers + 1) {
          score += 8;
          redenen.push(`✓ Optimale capaciteit voor ${totaalReizigers} personen`);
        } else {
          score += 4;
        }

        // 2. Steden vs Voertuiglengte
        const lengte = Number(v.lengte) || 6.0;
        if (isSteden) {
          if (lengte <= 6.0) {
            score += 12;
            redenen.push(`✓ Compacte lengte (${lengte}m): uiterst wendbaar in historische steden en milieuzones`);
          } else if (lengte >= 6.8) {
            score -= 22;
            redenen.push(`⚠️ Grote camper (${lengte}m): lastiger parkeren en manoeuvreren in stadscentra`);
          }
        }

        // 3. Natuur & Off-grid vs Zonnepanelen
        if (isNatuur) {
          if (v.offgrid || v.zonnepaneel) {
            score += 12;
            redenen.push(`✓ Voorzien van zonnepaneel & off-grid stroom: ideaal voor vrije natuurcampings`);
          } else {
            score -= 10;
            redenen.push(`○ Geen zonnepaneel: afhankelijk van 230V stroomaansluiting op campings`);
          }
        }

        // 4. Route-type vs voertuiglengte
        if (isMultiCountry) {
          if (lengte >= 6.5) {
            score += 6;
            redenen.push(`✓ Ruime camper (${lengte}m): prettig voor langere multi-country rondreis`);
          }
        } else if (bestemming.includes('stad') || bestemming.includes('amsterdam') || bestemming.includes('parijs') || bestemming.includes('berlijn')) {
          if (lengte <= 6.0) {
            score += 6;
            redenen.push(`✓ Compacte lengte (${lengte}m): ideaal voor stedentrip`);
          } else if (lengte >= 7.0) {
            score -= 15;
            redenen.push(`⚠️ Grote camper (${lengte}m): minder handig in drukke steden`);
          }
        }
        const prijs = Number(v.prijs) || 100;
        if (profiel.budgetNiveau === 'Budget') {
          if (prijs <= 95) {
            score += 6;
            redenen.push(`✓ Voordelig dagtarief (€${prijs}/dag)`);
          } else if (prijs > 140) {
            score -= 10;
          }
        } else if (profiel.budgetNiveau === 'Luxe') {
          if (prijs >= 130) {
            score += 6;
            redenen.push(`✓ Hoogwaardige luxe uitvoering`);
          }
        }

        // Begrenzen tussen 35% en 99%
        const finalScore = Math.max(35, Math.min(99, score));

        return {
          ...v,
          matchPct: finalScore,
          aiReden: redenen[0] || (v.personen >= totaalReizigers ? 'Goede allround match voor jullie reis.' : 'Minder zit/slaapplaatsen dan reizigers.'),
          alleRedenen: redenen,
        };
      })
      .sort((a, b) => b.matchPct - a.matchPct);
  }, [dbVoertuigen, profiel.voertuigType, profiel.aantalPersonen, profiel.aantalKinderen, profiel.sfeer, profiel.budgetNiveau, profiel.multiCountryLijst, profiel.bestemming]);

  const genereerVolledigeDagPlanning = async (): Promise<void> => {
    // Blijf plannen genereren tot er echte AI-output is. We vallen nooit terug op
    // vaste voorbeelddata en stoppen niet bij een (tijdelijke) AI-fout: de wizard
    // blijft laden en probeert opnieuw met een korte backoff tot de planning klaar is.
    let poging = 0;
    for (;;) {
      poging += 1;
      try {
        const response = await fetch('/api/rex', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actie: 'genereer_plan',
            profiel,
          }),
        });

        const responseText = await response.text();
        let data: any;
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(`Serverfout (geen geldige JSON): ${responseText.slice(0, 150)}`);
        }

        if (
          response.ok &&
          data?.success &&
          Array.isArray(data.dagPlanningsLijst) &&
          data.dagPlanningsLijst.length > 0
        ) {
          setProfiel((prev) => ({
            ...prev,
            rexAdvies: data.persoonlijkeFeedback || '',
            dagPlanningsLijst: data.dagPlanningsLijst,
            interessanteBezienswaardighedenKaart: data.interessanteBezienswaardighedenKaart || [],
          }));
          setStap('overzicht_afronding');
          return;
        }
        console.warn(`ReX planning poging ${poging}: geen (geldige) planning ontvangen, opnieuw proberen...`);
      } catch (e: any) {
        console.error(`AI fetch error (poging ${poging}):`, e?.message || e);
      }

      // Korte backoff (max ~12s) en probeer opnieuw.
      await new Promise((resolve) => setTimeout(resolve, Math.min(3000 + poging * 1000, 12000)));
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

  const displayVertrek = profiel.vertrekLocatie.trim() || 'Nog te kiezen';
  // De API genereert de route op basis van multiCountryLijst zodra die gevuld is
  // (landen hebben voorrang op de vrije tekst). De titel in chatwizard/dashboard
  // moet datzelfde tonen, anders lijkt de gekozen bestemming "niet overgenomen".
  const displayBestemming =
    (Array.isArray(profiel.multiCountryLijst) && profiel.multiCountryLijst.length > 0
      ? profiel.multiCountryLijst.join(', ')
      : profiel.bestemming.trim()) || 'Nog te kiezen';

  const getGekozenVoertuigLabel = () => {
    if (profiel.gekozenHuurVoertuig?.title) return profiel.gekozenHuurVoertuig.title;
    if (profiel.voertuigType === 'eigen_camper') return `Eigen camper (${profiel.lengteMeter}m)`;
    if (profiel.voertuigType === 'eigen_caravan') return `Eigen caravan (${profiel.autoMerkModel || 'Auto'})`;
    return 'Nog te kiezen';
  };

  const isDashboardView = stap === 'overzicht_afronding';
  const heeftBestaandPlan = Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0;

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-24 print:bg-white print:pb-0 relative">
      
      <DagDetailModal
        actieveDagDetail={actieveDagDetail}
        setActieveDagDetail={setActieveDagDetail}
        onUpdateDag={handleUpdateDag}
      />

      <AuthModal
        showIntroPopup={showIntroPopup}
        ingelogdeUser={ingelogdeUser}
        authModus={authModus}
        setAuthModus={setAuthModus}
        email={email}
        setEmail={setEmail}
        wachtwoord={wachtwoord}
        setWachtwoord={setWachtwoord}
        voornaam={voornaam}
        setVoornaam={setVoornaam}
        authFout={authFout}
        authBezig={authBezig}
        handleAuth={handleAuth}
        profiel={profiel}
        startGesprek={startGesprek}
      />

      {/* TOPNAV HEADER BANNER */}
      <div className="bg-[#0B2735] text-white py-4 sm:py-5 px-4 sm:px-8 shadow-md print:hidden sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3 sm:space-x-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#0B7A7B] flex items-center justify-center text-xl sm:text-2xl shadow-inner border border-white/15 shrink-0">
              🤖
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-base sm:text-lg md:text-xl font-extrabold tracking-tight">
                  ReX AI Reisplanner {profiel.bestemming ? `— ${displayVertrek} naar ${displayBestemming}` : ''}
                </h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> 100% AI-Driven
                </span>
              </div>
              <p className="text-xs text-teal-100/90 mt-0.5">
                {ingelogdeUser 
                  ? `Ingelogd als ${profiel.username || 'Reiziger'} • Alles wordt automatisch opgeslagen.` 
                  : 'Start jouw ultieme roadtrip met onze intelligente AI-assistent.'}
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            {ingelogdeUser && heeftBestaandPlan && (
              <div className="flex items-center bg-white/10 p-1 rounded-2xl border border-white/15 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setStap('gezelschap')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    !isDashboardView
                      ? 'bg-[#D6A23A] text-[#0B2735] shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>💬 ReX ChatWizard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStap('overzicht_afronding')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    isDashboardView
                      ? 'bg-[#D6A23A] text-[#0B2735] shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Map className="w-3.5 h-3.5" />
                  <span>🗺️ ReisDashboard</span>
                </button>
              </div>
            )}

            {ingelogdeUser && (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Wil je een nieuw reisplan starten met ReX? Je huidige stappen worden vernieuwd.')) {
                    setProfiel({ ...DEFAULT_PROFIEL, username: profiel.username });
                    setBerichten([]);
                    setRexTypt(false);
                    setActieveDagDetail(null);
                    setStap('gezelschap');
                  }
                }}
                className="text-xs font-bold text-gray-200 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                title="Begin een nieuwe chatwizard reisplanning"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nieuwe reis</span>
              </button>
            )}

            <Link 
              href="/" 
              className="text-xs font-medium text-gray-300 hover:text-white underline px-2 py-1 transition"
            >
              &larr; Homepage
            </Link>
          </div>
        </div>
      </div>

      {/* BODY CONTENT */}
      {authLoading ? (
        <div className="max-w-md mx-auto py-24 text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">ReX AI Reisplanner initialiseren...</p>
        </div>
      ) : !ingelogdeUser ? (
        /* AUTH GATE: CHATWIZARD KAN ALLEEN GESTART WORDEN ALS INLOGD */
        <div className="max-w-xl mx-auto px-4 py-10 sm:py-16 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-gray-100 text-center space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white flex items-center justify-center text-4xl mx-auto shadow-lg ring-4 ring-[#D6A23A]/30">
              🤖
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                <Lock className="w-3 h-3" /> Inloggen vereist voor ReX ChatWizard
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2735]">
                Log in om de ChatWizard te starten
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
                Om samen met AI-assistent <strong className="text-[#0B2735]">ReX</strong> jouw gepersonaliseerde roadtrip samen te stellen, routes te genereren en campings op te slaan, moet je ingelogd zijn.
              </p>
            </div>

            <div className="flex bg-[#F4F6F7] p-1.5 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => { setAuthModus('login'); setAuthFout(''); }}
                className={`flex-1 py-2.5 rounded-xl transition cursor-pointer ${
                  authModus === 'login' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Inloggen
              </button>
              <button
                type="button"
                onClick={() => { setAuthModus('register'); setAuthFout(''); }}
                className={`flex-1 py-2.5 rounded-xl transition cursor-pointer ${
                  authModus === 'register' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Account aanmaken
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-3.5 text-left">
              {authModus === 'register' && (
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Jouw naam / voornaam</label>
                  <input
                    type="text"
                    required
                    value={voornaam}
                    onChange={(e) => setVoornaam(e.target.value)}
                    placeholder="Bijv. Sander of Familie de Vries"
                    className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] transition"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">E-mailadres</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="naam@voorbeeld.nl"
                  className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] transition"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Wachtwoord</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={wachtwoord}
                  onChange={(e) => setWachtwoord(e.target.value)}
                  placeholder="Minimaal 6 tekens"
                  className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] transition"
                />
              </div>

              {authFout && (
                <p className="text-xs text-red-600 bg-red-50 p-3 rounded-2xl font-semibold border border-red-100">
                  ⚠️ {authFout}
                </p>
              )}

              <button
                type="submit"
                disabled={authBezig}
                className="w-full py-4 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {authBezig ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Even verifiëren...</span>
                  </>
                ) : (
                  <>
                    <span>{authModus === 'login' ? 'Inloggen & Start ChatWizard' : 'Account aanmaken & Start ChatWizard'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-gray-100 flex items-center justify-center gap-4 text-[11px] text-gray-500 font-medium">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Veilig opgeslagen
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> ACSI Campings
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 100% Gratis
              </span>
            </div>
          </div>
        </div>
      ) : isDashboardView ? (
        /* REISDASHBOARD WEERGAVE */
        <>
          {premiumLimitReached && (
          <div className="max-w-[1600px] mx-auto px-3 sm:px-6 mt-6 mb-6">
            <div className="bg-[#FDF2E8] border border-[#D6A23A] rounded-3xl p-6 text-center">
              <div className="text-[#9C4A04] font-black text-lg mb-2">⭐ Premium-account vereist</div>
              <p className="text-[#0B2735] text-sm mb-4">
                Je hebt het maximum van 3 opgeslagen reizen bereikt. Upgrade naar Premium om onbeperkt reizen te bewaren.
              </p>
              <button
                onClick={handleUpgradePremium}
                className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold py-2 px-6 rounded-xl text-sm transition mb-2 block mx-auto"
              >
                ⭐ Upgrade naar Premium – eenmalig €10,00
              </button>
              <button
                onClick={() => setPremiumLimitReached(false)}
                className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold py-2 px-6 rounded-xl text-sm transition"
              >
                Sluit
              </button>
            </div>
          </div>
          )}
          <div className="max-w-[1600px] mx-auto px-3 sm:px-6 mt-6 pb-12">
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
            onOpenAuth={() => setShowIntroPopup(true)}
          />
        </div>
        </>
      ) : (
        /* CHATWIZARD WEERGAVE */
        <div className="max-w-6xl mx-auto px-2 sm:px-4 mt-4 pb-12">
          <ChatWizard
            berichten={berichten}
            setBerichten={setBerichten}
            rexTypt={rexTypt}
            setRexTypt={setRexTypt}
            stap={stap}
            setStap={setStap}
            returnToStap={returnToStap}
            setReturnToStap={setReturnToStap}
            profiel={profiel}
            setProfiel={setProfiel}
            voertuigenLaden={voertuigenLaden}
            intelligenteVoertuigen={intelligenteVoertuigen}
            genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
            displayVertrek={displayVertrek}
            displayBestemming={displayBestemming}
          />
        </div>
      )}

    </div>
  );
}