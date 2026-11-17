'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Sparkles } from 'lucide-react';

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
  const [dbVoertuigen, setDbVoertuigen] = useState<any[]>([]);
  const [voertuigenLaden, setVoertuigenLaden] = useState(true);

  const [actieveDagDetail, setActieveDagDetail] = useState<any | null>(null);

  const [profiel, setProfiel] = useState<ReisProfiel>({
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
    gekozenRouteOptie: 'De Natuur & Scenic Route',
    camperErvaring: 'Ervaren',
    reisritme: 'Rustig (2-3 nachten per camping)',
    campingVoorkeur: 'Natuurcampings met goede faciliteiten',
    tolwegenVoorkeur: 'Snelste route',
    specifiekeInteresses: ['Natuur & Panoramas', 'Lokale cultuur'],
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
        try {
          const { error } = await supabase.from('reisplannen').upsert(
            {
              user_id: ingelogdeUser.id,
              bestemming: profiel.bestemming,
              plan_data: profiel,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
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

        // 4. Budget match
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
  }, [dbVoertuigen, profiel.voertuigType, profiel.aantalPersonen, profiel.aantalKinderen, profiel.sfeer, profiel.budgetNiveau]);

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

      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (err) {
        throw new Error(`Serverfout (geen geldige JSON): ${responseText.slice(0, 150)}`);
      }

      if (!response.ok || !data.success) {
        alert(`Fout vanuit Gemini API: ${data.fout || 'Onbekende serverfout'}`);
        return;
      }

      if (data.dagPlanningsLijst && data.dagPlanningsLijst.length > 0) {
        setProfiel((prev) => ({
          ...prev,
          rexAdvies: data.persoonlijkeFeedback || '',
          dagPlanningsLijst: data.dagPlanningsLijst,
          interessanteBezienswaardighedenKaart: data.interessanteBezienswaardighedenKaart || [],
        }));
        setStap('overzicht_afronding');
      } else {
        alert('Gemini gaf een leeg antwoord terug. Probeer het opnieuw.');
      }
    } catch (e: any) {
      console.error('AI fetch error:', e);
      alert(`Netwerkfout bij ophalen reisplan: ${e.message}`);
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
  const displayBestemming = profiel.bestemming.trim() || 'Nog te kiezen';

  const getGekozenVoertuigLabel = () => {
    if (profiel.gekozenHuurVoertuig?.title) return profiel.gekozenHuurVoertuig.title;
    if (profiel.voertuigType === 'eigen_camper') return `Eigen camper (${profiel.lengteMeter}m)`;
    if (profiel.voertuigType === 'eigen_caravan') return `Eigen caravan (${profiel.autoMerkModel || 'Auto'})`;
    return 'Nog te kiezen';
  };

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

      {stap === 'overzicht_afronding' ? (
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
      ) : (
        <ChatWizard
          berichten={berichten}
          setBerichten={setBerichten}
          rexTypt={rexTypt}
          setRexTypt={setRexTypt}
          stap={stap}
          setStap={setStap}
          profiel={profiel}
          setProfiel={setProfiel}
          voertuigenLaden={voertuigenLaden}
          intelligenteVoertuigen={intelligenteVoertuigen}
          genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
          displayVertrek={displayVertrek}
          displayBestemming={displayBestemming}
        />
      )}

    </div>
  );
}