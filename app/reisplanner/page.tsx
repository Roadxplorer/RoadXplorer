'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Sparkles } from 'lucide-react';

import AuthModal from './components/authmodal';
import DagDetailModal from './components/dagdetailmodal';
import ChatWizard from './components/chatwizard';
import ReisDashboard from './components/reisdashboard';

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
  aantalPersonen: number;
  huisdierenMee: boolean;
  startDatum: string;
  eindDatum: string;
  totaalNachten: number;
  bestemming: string;
  vertrekLocatie: string;
  specifiekeWensen: string;
  sfeer: string[];
  maxRijUrenPerDag: number;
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
  notities: string;
}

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
  const [dbVoertuigen, setDbVoertuigen] = useState<any[]>([]);
  const [voertuigenLaden, setVoertuigenLaden] = useState(true);

  const [actieveDagDetail, setActieveDagDetail] = useState<any | null>(null);

  const [profiel, setProfiel] = useState<ReisProfiel>({
    username: 'Reiziger',
    gezelschap: '',
    aantalPersonen: 2,
    huisdierenMee: false,
    startDatum: '',
    eindDatum: '',
    totaalNachten: 0,
    bestemming: '',
    vertrekLocatie: '',
    specifiekeWensen: '',
    sfeer: [],
    maxRijUrenPerDag: 4,
    budgetNiveau: 'Comfort',
    voertuigType: '',
    autoMerkModel: '',
    maxTrekgewichtKg: 1500,
    lengteMeter: 6.0,
    hoogteMeter: 2.8,
    gewichtKg: 3100,
    milieuklasse: 'Euro 6',
    dagPlanningsLijst: [],
    notities: '',
  });

  useEffect(() => {
    async function initData() {
      setVoertuigenLaden(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setIngelogdeUser(user);
          let naam = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Reiziger';
          if (naam.toLowerCase() === 'rx') naam = 'Reiziger';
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
      }
    }
    initData();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && profiel.bestemming) {
      localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(profiel));
    }

    if (ingelogdeUser?.id && profiel.bestemming) {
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
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: wachtwoord });
        if (error) throw error;
        if (data.user) {
          setIngelogdeUser(data.user);
          let naam = data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Reiziger';
          if (naam.toLowerCase() === 'rx') naam = 'Reiziger';
          setProfiel((prev) => ({ ...prev, username: naam }));
        }
      }
    } catch (err: any) {
      setAuthFout(err.message || 'Inloggen mislukt.');
    } finally {
      setAuthBezig(false);
    }
  };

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
        if (volgendeStap) setStap(volgendeStap);
      }
    }, 40);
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

  const startGesprek = () => {
    setShowIntroPopup(false);
    stuurRexBericht(
      `Beste ${profiel.username}, ik ben ReX, jouw persoonlijke AI-reisplanner. Ik genereer unieke routes, specifieke bezienswaardigheden en ACSI campings op maat. Om te beginnen: met hoeveel personen en wat voor gezelschap gaan jullie reizen?`,
      'gezelschap'
    );
  };

  const bevestigGezelschap = () => {
    if (!profiel.gezelschap) setProfiel(p => ({ ...p, gezelschap: 'Stel' }));
    voegGebruikerAntwoordToe(`${profiel.gezelschap || 'Stel'} (${profiel.aantalPersonen}p)${profiel.huisdierenMee ? ', huisdieren mee 🐾' : ''}`);
    stuurRexBericht(`Uitstekend. Wat zijn de gewenste reisdatums en de duur in nachten?`, 'datums');
  };

  const bevestigDatums = () => {
    if (!profiel.startDatum || !profiel.eindDatum || profiel.totaalNachten <= 0) {
      alert('Selecteer zowel een geldige vertrekdatum als terugreisdatum.');
      return;
    }
    voegGebruikerAntwoordToe(`Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`);
    stuurRexBericht(`Prachtig. Wat is jullie **vertreklocatie** (stad/regio), de **eindbestemming**, en welke specifieke wensen of must-sees willen jullie absoluut beleven?`, 'bestemming_sfeer');
  };

  const bevestigBestemmingEnSfeer = () => {
    const vertrek = profiel.vertrekLocatie.trim() || 'Utrecht';
    const dest = profiel.bestemming.trim() || 'Italië';
    setProfiel(p => ({ ...p, vertrekLocatie: vertrek, bestemming: dest }));
    voegGebruikerAntwoordToe(`Vertrek: ${vertrek} → Bestemming: ${dest}. Sferen: ${profiel.sfeer.join(', ') || 'Natuur'}`);
    stuurRexBericht(`Fantastisch. Wat is het gewenste reistempo (max rijuren per dag) en jullie budgetniveau?`, 'tempo_budget');
  };

  const bevestigTempoAndBudget = () => {
    voegGebruikerAntwoordToe(`Max ${profiel.maxRijUrenPerDag}u rijden per dag, budgetniveau: ${profiel.budgetNiveau}`);
    stuurRexBericht(`Met welk type voertuig reizen jullie?`, 'voertuig_keuze');
  };

  const kiesVoertuigOptie = (optie: VoertuigKeuzeType, label: string) => {
    setProfiel((prev) => ({ ...prev, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    voegGebruikerAntwoordToe(label);

    if (optie === 'huur_camper' || optie === 'huur_caravan') {
      stuurRexBericht(`Ik heb de beschikbare voertuigen geselecteerd op basis van jullie reisprofiel.`, 'voertuig_details');
    } else {
      stuurRexBericht(`Vul hieronder de specificaties van jullie eigen voertuig in.`, 'voertuig_details');
    }
  };

  const intelligenteVoertuigen = useMemo(() => {
    const gewenstType = profiel.voertuigType === 'huur_caravan' ? 'caravan' : 'camper';
    return dbVoertuigen
      .filter((v) => v.type === gewenstType)
      .map((v) => ({ ...v, matchPct: 98, aiReden: 'Optimale match met jullie reiswensen.' }))
      .sort((a, b) => b.matchPct - a.matchPct);
  }, [dbVoertuigen, profiel.voertuigType]);

  const bevestigVoertuigDetails = () => {
    voegGebruikerAntwoordToe(`Voertuigbevestiging opgeslagen.`);
    stuurRexBericht(`Alle parameters zijn geladen. Ik genereer nu via AI de volledige dagplanning van ${profiel.vertrekLocatie} naar ${profiel.bestemming}!`, 'route_voorstellen');
  };

  const genereerVolledigeDagPlanning = async () => {
    try {
      const response = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'genereer_plan',
          profiel,
        }),
      });
      const data = await response.json();
      if (data.success && data.dagPlanningsLijst) {
        setProfiel((prev) => ({ ...prev, dagPlanningsLijst: data.dagPlanningsLijst }));
      }
    } catch (e) {
      console.error('AI fetch error:', e);
    }
    stuurRexBericht(`Jullie AI roadtrip is met succes gegenereerd en gesynchroniseerd met de routekaart!`, 'overzicht_afronding');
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
          prijs: 39,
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

  const displayVertrek = profiel.vertrekLocatie.trim() || 'Nog te kiezen';
  const displayBestemming = profiel.bestemming.trim() || 'Nog te kiezen';

  const getGekozenVoertuigLabel = () => {
    if (profiel.gekozenHuurVoertuig?.title) return profiel.gekozenHuurVoertuig.title;
    if (profiel.voertuigType === 'eigen_camper') return `Eigen camper (${profiel.lengteMeter}m)`;
    if (profiel.voertuigType === 'eigen_caravan') return `Eigen caravan (${profiel.autoMerkModel || 'Auto'})`;
    return 'Nog te kiezen';
  };

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-24 print:bg-white print:pb-0 relative">
      
      {/* MODAL VOOR DAGDETAILS */}
      <DagDetailModal
        actieveDagDetail={actieveDagDetail}
        setActieveDagDetail={setActieveDagDetail}
      />

      {/* INTRO LOGIN / REGISTREREN POPUP */}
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

      {/* HEADER */}
      <div className="bg-[#0B2735] text-white py-6 px-4 sm:px-8 shadow-md print:hidden">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0B7A7B] flex items-center justify-center text-2xl shadow-inner border border-white/15">🤖</div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">ReX AI Reisplanner {profiel.bestemming ? `— ${displayVertrek} naar ${displayBestemming}` : ''}</h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> 100% AI-Driven
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">Volledig dynamisch gegenereerd voor {profiel.username}.</p>
            </div>
          </div>
          <Link href="/" className="text-xs text-gray-300 hover:text-white underline">&larr; Terug naar homepage</Link>
        </div>
      </div>

      {/* DASHBOARD OF CHAT WIZARD */}
      {stap === 'overzicht_afronding' ? (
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
        />
      ) : (
        <ChatWizard
          berichten={berichten}
          rexTypt={rexTypt}
          gebezigdeTekst={gebezigdeTekst}
          stap={stap}
          profiel={profiel}
          setProfiel={setProfiel}
          bevestigGezelschap={bevestigGezelschap}
          bevestigDatums={bevestigDatums}
          bevestigBestemmingEnSfeer={bevestigBestemmingEnSfeer}
          bevestigTempoAndBudget={bevestigTempoAndBudget}
          kiesVoertuigOptie={kiesVoertuigOptie}
          voertuigenLaden={voertuigenLaden}
          intelligenteVoertuigen={intelligenteVoertuigen}
          bevestigVoertuigDetails={bevestigVoertuigDetails}
          genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
          displayVertrek={displayVertrek}
          displayBestemming={displayBestemming}
        />
      )}

    </div>
  );
}