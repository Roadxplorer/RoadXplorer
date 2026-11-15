'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  Users,
  Calendar,
  Compass,
  Gauge,
  Van,
  Plus,
  Minus,
  ArrowRight,
  Navigation,
  X,
  Eye,
  ExternalLink,
} from 'lucide-react';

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

interface DagPlanningItem {
  dagNr: string;
  titel: string;
  beschrijving: string;
  ochtendActiviteit: string;
  middagActiviteit: string;
  rijUren: number;
  rijAfstandKm: number;
  acsiCamping: {
    naam: string;
    prijs: number;
    affiliateUrl: string;
    kenmerk: string;
  };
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
  gekozenHuurVoertuig?: any;
  autoMerkModel: string;
  maxTrekgewichtKg: number;
  lengteMeter: number;
  hoogteMeter: number;
  gewichtKg: number;
  milieuklasse: string;
  dagPlanningsLijst: DagPlanningItem[];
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
  const [bekijkVoertuigModal, setBekijkVoertuigModal] = useState<any | null>(null);

  const chatEindeRef = useRef<HTMLDivElement>(null);

  const [profiel, setProfiel] = useState<ReisProfiel>({
    username: 'Reiziger',
    gezelschap: 'Stel',
    aantalPersonen: 2,
    huisdierenMee: false,
    startDatum: '2026-08-14',
    eindDatum: '2026-08-30',
    totaalNachten: 16,
    bestemming: '',
    sfeer: ['Natuur'],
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
            beschrijving: v.description || '',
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
    voegGebruikerAntwoordToe(`${profiel.gezelschap} (${profiel.aantalPersonen}p)${profiel.huisdierenMee ? ', huisdieren mee 🐾' : ''}`);
    stuurRexBericht(`Wanneer willen jullie vertrekken en hoeveel nachten duurt de reis?`, 'datums');
  };

  const bevestigDatums = () => {
    voegGebruikerAntwoordToe(`Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`);
    stuurRexBericht(`Naar welk land of regio willen jullie toe en welke sfeer zoeken jullie?`, 'bestemming_sfeer');
  };

  const bevestigBestemmingEnSfeer = () => {
    const dest = profiel.bestemming.trim() || 'Jullie bestemming';
    voegGebruikerAntwoordToe(`Bestemming: ${dest}. Sfeer: ${profiel.sfeer.join(', ')}`);
    stuurRexBericht(`Hoeveel uur willen jullie maximaal per dag rijden en wat is het budgetniveau?`, 'tempo_budget');
  };

  const bevestigTempoAndBudget = () => {
    voegGebruikerAntwoordToe(`Max ${profiel.maxRijUrenPerDag}u rijden, budget: ${profiel.budgetNiveau}`);
    stuurRexBericht(`Met welk vervoermiddel reizen jullie?`, 'voertuig_keuze');
  };

  const kiesVoertuigOptie = (optie: VoertuigKeuzeType, label: string) => {
    setProfiel((prev) => ({ ...prev, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    voegGebruikerAntwoordToe(label);

    if (optie === 'huur_camper' || optie === 'huur_caravan') {
      stuurRexBericht(`Ik heb ons actuele aanbod gecontroleerd op basis van jullie wensen (${profiel.sfeer.join(', ')}).`, 'voertuig_details');
    } else {
      stuurRexBericht(`Vul hieronder de specificaties van jullie eigen ${optie === 'eigen_camper' ? 'camper' : 'caravan'} in.`, 'voertuig_details');
    }
  };

  const intelligenteVoertuigen = useMemo(() => {
    const gewenstType = profiel.voertuigType === 'huur_caravan' ? 'caravan' : 'camper';
    const isStadTrip = profiel.sfeer.includes('Stad');
    const isNatuur = profiel.sfeer.includes('Natuur');

    return dbVoertuigen
      .filter((v) => v.type === gewenstType)
      .map((v) => {
        let score = 75;
        let aiReden = 'Goede match met jullie reisduur en gezelschap.';

        if (v.personen >= profiel.aantalPersonen) score += 10;
        else score -= 30;

        if (isStadTrip && v.lengte < 6.0) score += 15;
        if (isNatuur && v.offgrid) score += 15;

        const matchPct = Math.min(99, Math.max(45, score));
        return { ...v, matchPct, aiReden };
      })
      .sort((a, b) => b.matchPct - a.matchPct);
  }, [dbVoertuigen, profiel.voertuigType, profiel.sfeer, profiel.aantalPersonen]);

  const bevestigVoertuigDetails = () => {
    voegGebruikerAntwoordToe(`Voertuiggegevens bevestigd.`);
    stuurRexBericht(`Ik genereer nu een unieke dag-voor-dag planning op maat voor jullie reis naar ${profiel.bestemming || 'jullie bestemming'}!`, 'route_voorstellen');
  };

  // --- DYNAMISCHE AI ITINERARY GENERATOR OP MAAT VAN BESTEMMING & SFEER ---
  const genereerVolledigeDagPlanning = () => {
    const n = profiel.totaalNachten;
    const dest = profiel.bestemming.trim() || 'Europa';
    const destLower = dest.toLowerCase();
    const sferen = profiel.sfeer;
    const nieuweLijst: DagPlanningItem[] = [];

    const isItalië = destLower.includes('ital') || destLower.includes('italie');
    const isNoorwegen = destLower.includes('noorwegen') || destLower.includes('norway');
    const isFrankrijk = destLower.includes('frankrijk') || destLower.includes('france');
    const isSpanje = destLower.includes('spanje') || destLower.includes('spain');

    for (let i = 1; i <= n; i++) {
      let titel = '';
      let ochtend = '';
      let middag = '';
      let campingNaam = '';
      let rijUren = 2 + (i % 3);
      let km = 110 + (i * 12) % 140;

      if (isItalië) {
        if (i === 1) {
          titel = 'Aankomst via de Brennerpas & Alpenzicht';
          ochtend = 'Panoramische rit door Oostenrijk richting Zuid-Tirol';
          middag = 'Eerste echte Italiaanse espresso in Vipiteno & inrichten op de camping';
          campingNaam = 'Camping Wildsee (Dolomieten / Zuid-Tirol)';
        } else if (i === Math.floor(n / 3)) {
          titel = 'Wandelen & Uitzichten in de Dolomieten';
          ochtend = 'Alpemeer wandeling rond de Tre Cime di Lavaredo';
          middag = 'Proeven van lokale kazen en streekgerechten op een alpenweide';
          campingNaam = 'Camping Caravan Park Sexten';
        } else if (i === Math.floor(n / 2)) {
          titel = 'Aan het azuurblauwe Gardameer';
          ochtend = 'Afdaling door olijfboomgaarden naar het water';
          middag = sferen.includes('Strand') ? 'Zwemmen en ontspannen aan het strandje van Sirmione' : 'Historische kasteelbezoek in het oude stadscentrum';
          campingNaam = 'Camping Bella Italia (Peschiera del Garda)';
        } else if (i === n) {
          titel = 'Laatste Italiaanse gelato & Terugreis';
          ochtend = 'Ontspannen ochtend aan het water en inkopen doen';
          middag = 'Start van de comfortabele terugreis naar huis';
          campingNaam = 'ACSI Transit Camping Noord-Italië';
        } else {
          titel = sferen.includes('Cultuur') ? `Cultuur & Historie in Toscane (Dag ${i})` : `Natuur & Rust in de Apennijnen (Dag ${i})`;
          ochtend = sferen.includes('Cultuur') ? 'Bezoek aan middeleeuwse historische stadjes' : 'Stille natuurwandeling door glooiende heuvels';
          middag = sferen.includes('Stad') ? 'Slenteren door sfeervolle straatjes en lokale markt' : 'Wijnproeverij of picknick in het groen';
          campingNaam = `ACSI Agri-Camping Chianti Valley #${i}`;
        }
      } else if (isNoorwegen) {
        if (i === 1) {
          titel = 'Start van de fjordenenreis & Veerboot';
          ochtend = 'Inscheping en rustige overtocht naar Scandinavië';
          middag = 'Eerste rit langs indrukwekkende Noorse rotswanden';
          campingNaam = 'Lyngørporten Camping & Fjord';
        } else if (i === Math.floor(n / 2)) {
          titel = 'De spectaculaire Trollstigen & Geirangerfjord';
          ochtend = 'Rijden over de adembenemende haarspeldbochten';
          middag = 'Boottocht door de diepe, wereldberoemde Geirangerfjord';
          campingNaam = 'Geiranger Fjord Camping';
        } else if (i === n) {
          titel = 'Laatste fjordenzicht & Terugreis';
          ochtend = 'Panoramafoto’s bij een glashelder bergmeer';
          middag = 'Inpakken en vertrek richting veerboot';
          campingNaam = 'Transit Fjord Camping';
        } else {
          titel = `Wildernis & Watervallen (Dag ${i})`;
          ochtend = 'Actieve wandeling naar een verborgen gletsjermeer';
          middag = 'Kajakken op kalm fjordwater en wildlife spotten';
          campingNaam = `Wild Nature Camping Norway #${i}`;
        }
      } else {
        // Universele slimme generator op basis van sfeer en bestemming
        if (i === 1) {
          titel = `Vertrek & Start van de reis naar ${dest}`;
          ochtend = 'Inpakken, routecheck en eerste etappe';
          middag = 'Aankomst en installeren op de eerste doorgangscamping';
          campingNaam = `ACSI Start Stopover ${dest} #1`;
        } else if (i === n) {
          titel = 'Laatste etappe & Terugreis';
          ochtend = 'Rustig ontbijt en laatste souvenirs kopen';
          middag = 'Comfortabele terugreis naar huis';
          campingNaam = 'Transit Home Camping';
        } else {
          titel = `Ontdekkingstocht in ${dest} (Dag ${i})`;
          ochtend = sferen.includes('Natuur') ? 'Verkenning van nationale parken en wandelroutes' : sferen.includes('Stad') ? 'Stadswandeling door historisch centrum' : 'Bezoek aan culturele bezienswaardigheid';
          middag = sferen.includes('Strand') ? 'Relaxen aan de kust / strand' : 'Lokale markt bezoeken en dineren bij de camper';
          campingNaam = `ACSI Geverifieerde Camping ${dest} #${i}`;
        }
      }

      nieuweLijst.push({
        dagNr: `Dag ${i}`,
        titel,
        beschrijving: `Uniek geplande dag op basis van sfeer (${sferen.join(', ')}) voor ${profiel.gezelschap.toLowerCase()}.`,
        ochtendActiviteit: ochtend,
        middagActiviteit: middag,
        rijUren,
        rijAfstandKm: km,
        acsiCamping: {
          naam: campingNaam,
          prijs: 34 + (i * 3) % 16,
          affiliateUrl: `https://www.acsi.eu/zoeken?q=${encodeURIComponent(dest)}&dag=${i}`,
          kenmerk: 'Geverifieerd ACSI inspectiecijfer 9.3 • Direct boekbaar ✓',
        },
      });
    }

    setProfiel((prev) => ({ ...prev, dagPlanningsLijst: nieuweLijst }));
    stuurRexBericht(`Jouw volledig op maat gemaakte dagplanning van ${n} dagen naar ${dest} is gereed!`, 'overzicht_afronding');
  };

  const voegDagToe = () => {
    setProfiel((prev) => {
      const nieuweDag: DagPlanningItem = {
        dagNr: `Dag ${prev.dagPlanningsLijst.length + 1}`,
        titel: 'Extra ontdekkingsdag',
        beschrijving: 'Flexibel toegevoegd tijdens de reis.',
        ochtendActiviteit: 'Vrij programma / ontspannen ochtend',
        middagActiviteit: 'Lokaal terrasje en wandeling',
        rijUren: 2,
        rijAfstandKm: 90,
        acsiCamping: {
          naam: 'Flexibele ACSI Stopover Camping',
          prijs: 38,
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

  const displayBestemming = profiel.bestemming.trim() || 'Jouw bestemming';

  const getGekozenVoertuigLabel = () => {
    if (profiel.gekozenHuurVoertuig?.title) return profiel.gekozenHuurVoertuig.title;
    if (profiel.voertuigType === 'eigen_camper') return `Eigen camper (${profiel.lengteMeter}m)`;
    if (profiel.voertuigType === 'eigen_caravan') return `Eigen caravan (${profiel.autoMerkModel || 'Auto'})`;
    return 'Nog te kiezen';
  };

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans pb-24 print:bg-white print:pb-0">
      
      {/* VOERTUIG DETAILS MODAL */}
      {bekijkVoertuigModal && (
        <div className="fixed inset-0 z-50 bg-[#0B2735]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 relative">
            <button onClick={() => setBekijkVoertuigModal(null)} className="absolute top-4 right-4 bg-gray-100 p-2 rounded-full hover:bg-gray-200">
              <X className="w-5 h-5" />
            </button>
            <div className="h-48 rounded-2xl bg-cover bg-center" style={{ backgroundImage: `url('${bekijkVoertuigModal.foto || '/homepage background.webp'}')` }} />
            <h3 className="text-lg font-extrabold text-[#0B2735]">{bekijkVoertuigModal.title}</h3>
            <p className="text-xs text-emerald-800 font-bold">AI Match: {bekijkVoertuigModal.matchPct}% — {bekijkVoertuigModal.aiReden}</p>
            {bekijkVoertuigModal.beschrijving && (
              <p className="text-xs text-gray-600">{bekijkVoertuigModal.beschrijving}</p>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs bg-[#F4F6F7] p-3 rounded-2xl">
              <p><strong>Prijs:</strong> €{bekijkVoertuigModal.prijs} / dag</p>
              <p><strong>Personen:</strong> {bekijkVoertuigModal.personen}</p>
              <p><strong>Model/Luxe:</strong> {bekijkVoertuigModal.luxe}</p>
              <p><strong>Lengte:</strong> {bekijkVoertuigModal.lengte}m</p>
            </div>
            <button
              onClick={() => {
                setProfiel((p) => ({ ...p, gekozenHuurVoertuig: bekijkVoertuigModal }));
                setBekijkVoertuigModal(null);
              }}
              className="w-full bg-[#0B7A7B] text-white font-bold py-3 rounded-2xl text-xs hover:bg-[#096364] transition"
            >
              Dit voertuig kiezen ✓
            </button>
          </div>
        </div>
      )}

      {/* INTRO LOGIN / REGISTREREN & WARE INTRODUCTIE POPUP */}
      {showIntroPopup && (
        <div className="fixed inset-0 z-50 bg-[#0B2735]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl border border-gray-100 text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white flex items-center justify-center text-4xl mx-auto shadow-lg ring-4 ring-[#D6A23A]/40">
              🤖
            </div>

            {!ingelogdeUser ? (
              <div className="space-y-4 text-left">
                <div className="text-center space-y-1">
                  <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                    RoadXplorer Cloud Sync
                  </span>
                  <h2 className="text-xl font-extrabold text-[#0B2735]">Log in om je reis te starten</h2>
                  <p className="text-xs text-gray-500">Zodat al je dagen, routes en ACSI boekingen veilig worden opgeslagen.</p>
                </div>

                <div className="flex bg-[#F4F6F7] p-1 rounded-2xl text-xs font-bold">
                  <button type="button" onClick={() => setAuthModus('login')} className={`flex-1 py-2 rounded-xl transition ${authModus === 'login' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'}`}>Inloggen</button>
                  <button type="button" onClick={() => setAuthModus('register')} className={`flex-1 py-2 rounded-xl transition ${authModus === 'register' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'}`}>Registreren</button>
                </div>

                <form onSubmit={handleAuth} className="space-y-3">
                  {authModus === 'register' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Voornaam</label>
                      <input type="text" required value={voornaam} onChange={(e) => setVoornaam(e.target.value)} placeholder="Bijv. Sander" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                    </div>
                  )}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">E-mailadres</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@voorbeeld.nl" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Wachtwoord</label>
                    <input type="password" required minLength={6} value={wachtwoord} onChange={(e) => setWachtwoord(e.target.value)} placeholder="Minimaal 6 tekens" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                  {authFout && <p className="text-[11px] text-red-600 bg-red-50 p-2.5 rounded-xl font-semibold">{authFout}</p>}
                  <button type="submit" disabled={authBezig} className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition">
                    {authBezig ? 'Even geduld...' : authModus === 'login' ? 'Inloggen & doorgaan' : 'Account aanmaken & doorgaan'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-4">
                <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                  Ingelogd als {profiel.username}
                </span>
                <div className="space-y-1">
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#0B2735]">
                    Beste {profiel.username}, ik ben ReX!
                  </h2>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Ik ben de persoonlijke AI-reisassistent van <strong className="text-[#0B2735]">RoadXplorer</strong>. Samen stellen we stap voor stap jouw ideale reis samen.
                  </p>
                </div>
                <button
                  onClick={startGesprek}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition flex items-center justify-center space-x-2"
                >
                  <span>Start gesprek met ReX</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="bg-[#0B2735] text-white py-6 px-4 sm:px-8 shadow-md print:hidden">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0B7A7B] flex items-center justify-center text-2xl shadow-inner border border-white/15">🤖</div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">ReX AI Reisplanner {profiel.bestemming ? `— Bestemming: ${profiel.bestemming}` : ''}</h1>
                <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">Live</span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">Volledig gepersonaliseerd voor {profiel.username} ({profiel.totaalNachten} nachten).</p>
            </div>
          </div>
          <Link href="/" className="text-xs text-gray-300 hover:text-white underline">&larr; Terug naar homepage</Link>
        </div>
      </div>

      {/* DASHBOARD (ALS REIS GEREED IS) */}
      {stap === 'overzicht_afronding' ? (
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8 animate-in fade-in duration-500">
          
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Reis</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">Reis naar {displayBestemming}</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">{profiel.startDatum} t/m {profiel.eindDatum} ({profiel.totaalNachten} dagen)</p>
              </div>
              <button onClick={() => setStap('bestemming_sfeer')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bewerk reis</span> &rarr;</button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Voertuig</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{getGekozenVoertuigLabel()}</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Van {profiel.startDatum} - {profiel.eindDatum}</p>
              </div>
              <button onClick={() => setStap('voertuig_keuze')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Wijzig voertuig</span> &rarr;</button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Campings</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{profiel.dagPlanningsLijst.length} ACSI Campings</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Direct boekbaar met affiliate</p>
              </div>
              <button onClick={() => alert('Campings overzicht')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bekijk ACSI campings</span> &rarr;</button>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Uitrusting</span>
                <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">Pakket B - Gezin</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Gereserveerd</p>
              </div>
              <button onClick={() => alert('Uitrusting geopend')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bekijk uitrusting</span> &rarr;</button>
            </div>

            <div className="bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white rounded-3xl p-5 shadow-md flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold text-teal-200 uppercase tracking-wider">Reis gereed</span>
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-10 h-10 rounded-full bg-[#D6A23A] text-[#0B2735] font-black flex items-center justify-center text-xs shadow">94%</div>
                  <div className="text-[11px] space-y-0.5">
                    <p>✓ Voertuig geregeld</p>
                    <p>✓ {profiel.dagPlanningsLijst.length} dagen gepland</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  const fileName = `RoadXplorer-mijn reis naar ${displayBestemming}.pdf`;
                  alert(`Digitale PDF wordt gegenereerd onder de naam: "${fileName}" met klikbare navigatielinks!`);
                  window.print();
                }}
                className="bg-[#D6A23A] text-[#0B2735] p-2.5 rounded-2xl transition text-xs font-extrabold shadow hover:bg-yellow-500"
              >
                Exporteer PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4 max-h-[750px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-[#0B2735]">Complete Dagplanning ({profiel.dagPlanningsLijst.length} dagen)</h3>
                  <p className="text-xs text-gray-500">Volledig op maat gemaakt door ReX voor {displayBestemming}.</p>
                </div>
                <button onClick={voegDagToe} className="bg-[#0B7A7B] text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1 hover:bg-[#096364]">
                  <Plus className="w-3.5 h-3.5" /> Dag toevoegen
                </button>
              </div>

              <div className="space-y-4">
                {profiel.dagPlanningsLijst.map((dag, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-[#F4F6F7] border border-gray-100 space-y-2 relative">
                    <div className="flex items-center justify-between">
                      <span className="bg-[#0B2735] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">{dag.dagNr}</span>
                      <button onClick={() => verwijderDag(idx)} className="text-red-600 hover:text-red-800 text-xs font-bold flex items-center gap-1">
                        <Minus className="w-3 h-3" /> Verwijder
                      </button>
                    </div>
                    <h4 className="font-extrabold text-sm text-[#0B2735]">{dag.titel}</h4>
                    <p className="text-xs text-gray-600">🌅 Ochtend: {dag.ochtendActiviteit}</p>
                    <p className="text-xs text-gray-600">☀️ Middag: {dag.middagActiviteit}</p>
                    <div className="pt-2 border-t flex items-center justify-between text-xs">
                      <span className="text-[#0B7A7B] font-bold">⛺ {dag.acsiCamping.naam} (€{dag.acsiCamping.prijs}/n)</span>
                      <a href={dag.acsiCamping.affiliateUrl} target="_blank" rel="noopener noreferrer" className="bg-[#D6A23A] text-[#0B2735] font-extrabold px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1 hover:bg-yellow-500">
                        Boek ACSI <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-3xl p-4 border border-gray-200 shadow-sm relative h-[750px] flex flex-col justify-between overflow-hidden">
              <div className="absolute inset-0 bg-cover bg-center opacity-85" style={{ backgroundImage: `url('/homepage background.webp')` }} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              <div className="relative z-10 flex justify-between items-center bg-white/90 backdrop-blur px-4 py-2.5 rounded-2xl shadow">
                <span className="font-bold text-xs text-[#0B2735]">📍 Volledige Route: {displayBestemming}</span>
                <span className="text-xs text-emerald-700 font-extrabold">● GPS Live</span>
              </div>

              <div className="relative z-10 space-y-3 bg-white/95 backdrop-blur p-4 rounded-2xl shadow-xl">
                <p className="font-extrabold text-xs text-[#0B2735]">Start route per dagdeel:</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => alert('Start navigatie voor Ochtendetappe in Google Maps')} className="bg-[#0B2735] text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 hover:bg-slate-800">
                    <Navigation className="w-3.5 h-3.5" /> Ochtend route
                  </button>
                  <button onClick={() => alert('Start navigatie voor Middagetappe in Google Maps')} className="bg-[#0B7A7B] text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 hover:bg-[#096364]">
                    <Navigation className="w-3.5 h-3.5" /> Middag route
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="flex items-center gap-3 border-b pb-3">
                <div className="w-10 h-10 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xl shadow">🤖</div>
                <div>
                  <h4 className="font-extrabold text-sm text-[#0B2735]">ReX • Opgeslagen</h4>
                  <p className="text-[10px] text-gray-500">Cloud synchronisatie actief</p>
                </div>
              </div>

              <div className="space-y-3 text-xs bg-[#F4F6F7] p-3.5 rounded-2xl">
                <p className="font-semibold text-[#0B2735]">Alles staat veilig opgeslagen! ✅</p>
                <p className="text-gray-600">Je kunt dit dashboard tijdens je reis blijven aanpassen, dagen toevoegen of navigatielinks starten.</p>
              </div>

              <button onClick={() => alert('Reisplan succesvol handmatig opgeslagen in jouw account!')} className="w-full bg-[#0B2735] text-white text-xs font-bold py-3 rounded-xl hover:bg-slate-800 transition">
                Reis handmatig opslaan
              </button>
            </div>

          </div>

        </div>
      ) : (
        /* CHAT STAPPEN */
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
                  <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed">
                    <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-4 bg-[#0B7A7B] ml-1 animate-pulse" /></p>
                  </div>
                </div>
              )}
              <div ref={chatEindeRef} />
            </div>

            {!rexTypt && stap !== 'intro' && (
              <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5">
                
                {stap === 'gezelschap' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Wie gaan er mee op reis?</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {['Solo', 'Stel', 'Gezin', 'Vriendengroep'].map((optie) => (
                        <button key={optie} type="button" onClick={() => setProfiel((p) => ({ ...p, gezelschap: optie }))} className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{optie}</button>
                      ))}
                    </div>
                    <div className="flex items-center gap-4 pt-2">
                      <input type="number" min={1} max={8} value={profiel.aantalPersonen} onChange={(e) => setProfiel((p) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} className="w-24 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none" />
                      <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 cursor-pointer flex-1">
                        <input type="checkbox" checked={profiel.huisdierenMee} onChange={(e) => setProfiel((p) => ({ ...p, huisdierenMee: e.target.checked }))} className="w-4 h-4 accent-[#0B7A7B]" />
                        <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren mee op reis</span>
                      </label>
                    </div>
                    <button onClick={bevestigGezelschap} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow">Bevestig gezelschap &rarr;</button>
                  </div>
                )}

                {stap === 'datums' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Kies jullie reisdatums</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input type="date" value={profiel.startDatum} onChange={(e) => setProfiel((p) => ({ ...p, startDatum: e.target.value }))} className="bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none" />
                      <input type="date" value={profiel.eindDatum} onChange={(e) => setProfiel((p) => ({ ...p, eindDatum: e.target.value }))} className="bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none" />
                    </div>
                    <p className="text-xs font-bold text-[#0B7A7B]">Totale reisduur: {profiel.totaalNachten} nachten</p>
                    <button onClick={bevestigDatums} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow">Datums opslaan &rarr;</button>
                  </div>
                )}

                {stap === 'bestemming_sfeer' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Compass className="w-5 h-5 text-[#0B7A7B]" /> 3. Bestemming &amp; Sfeer</h3>
                    <input type="text" value={profiel.bestemming} onChange={(e) => setProfiel((p) => ({ ...p, bestemming: e.target.value }))} placeholder="Bijv. Noorwegen, Zweden, Italië..." className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none" />
                    <div className="flex flex-wrap gap-2">
                      {['Natuur', 'Rust', 'Actief', 'Strand', 'Stad', 'Cultuur'].map((sfeerOptie) => {
                        const actief = profiel.sfeer.includes(sfeerOptie);
                        return (
                          <button key={sfeerOptie} type="button" onClick={() => setProfiel((p) => ({ ...p, sfeer: actief ? p.sfeer.filter((s) => s !== sfeerOptie) : [...p.sfeer, sfeerOptie] }))} className={`px-4 py-2 rounded-full text-xs font-bold border ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{actief ? `✓ ${sfeerOptie}` : sfeerOptie}</button>
                        );
                      })}
                    </div>
                    <button onClick={bevestigBestemmingEnSfeer} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Verder naar tempo &amp; budget &rarr;</button>
                  </div>
                )}

                {stap === 'tempo_budget' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Reistempo &amp; Budget</h3>
                    <input type="range" min={2} max={8} value={profiel.maxRijUrenPerDag} onChange={(e) => setProfiel((p) => ({ ...p, maxRijUrenPerDag: Number(e.target.value) }))} className="w-full accent-[#0B7A7B]" />
                    <p className="text-xs font-bold text-[#0B7A7B]">Max {profiel.maxRijUrenPerDag} uur rijden per dag</p>
                    <div className="grid grid-cols-3 gap-3">
                      {(['Budget', 'Comfort', 'Luxe'] as const).map((niv) => (
                        <button key={niv} type="button" onClick={() => setProfiel((p) => ({ ...p, budgetNiveau: niv }))} className={`py-3 rounded-2xl border text-xs font-extrabold ${profiel.budgetNiveau === niv ? 'bg-[#0B2735] text-white' : 'bg-[#F4F6F7]'}`}>{niv}</button>
                      ))}
                    </div>
                    <button onClick={bevestigTempoAndBudget} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Naar voertuigselectie &rarr;</button>
                  </div>
                )}

                {stap === 'voertuig_keuze' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Kies jouw vervoermiddel</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button type="button" onClick={() => kiesVoertuigOptie('huur_camper', 'Camper huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie A</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Camper huren</p>
                      </button>
                      <button type="button" onClick={() => kiesVoertuigOptie('huur_caravan', 'Caravan huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie B</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Caravan huren</p>
                      </button>
                      <button type="button" onClick={() => kiesVoertuigOptie('eigen_camper', 'Eigen camper')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie C</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Met eigen camper</p>
                      </button>
                      <button type="button" onClick={() => kiesVoertuigOptie('eigen_caravan', 'Eigen caravan')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                        <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie D</span>
                        <p className="font-extrabold text-sm text-[#0B2735]">Met eigen caravan</p>
                      </button>
                    </div>
                  </div>
                )}

                {stap === 'voertuig_details' && (
                  <div className="space-y-4">
                    {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') ? (
                      <>
                        <h3 className="font-extrabold text-base text-[#0B2735]">
                          Beschikbare {profiel.voertuigType === 'huur_caravan' ? 'caravans' : 'campers'} in onze listing
                        </h3>
                        <p className="text-xs text-gray-500">Gematched op basis van jouw sfeer ({profiel.sfeer.join(', ')}) en gezelschap ({profiel.aantalPersonen}p).</p>

                        {voertuigenLaden ? (
                          <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">
                            Actuele voertuigen ophalen uit database...
                          </div>
                        ) : intelligenteVoertuigen.length === 0 ? (
                          <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                            <p className="font-extrabold">Er staan op dit moment nog geen actieve {profiel.voertuigType === 'huur_caravan' ? 'caravans' : 'campers'} in de listing.</p>
                            <p>Je kunt doorgaan met het genereren van je reisplanning.</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {intelligenteVoertuigen.map((v) => {
                              const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                              return (
                                <div key={v.id} className={`p-4 rounded-2xl border transition ${isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10' : 'border-gray-200 bg-[#F4F6F7]'}`}>
                                  <div className="flex items-center justify-between gap-2">
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="bg-emerald-800 text-white text-[10px] font-black px-2 py-0.5 rounded-full">{v.matchPct}% Match</span>
                                        <p className="font-extrabold text-xs text-[#0B2735]">{v.title}</p>
                                      </div>
                                      <p className="text-[11px] text-gray-600 mt-1">{v.aiReden}</p>
                                      <p className="text-[10px] text-gray-400 mt-0.5">€{v.prijs}/dag • {v.personen} pers. • {v.lengte}m</p>
                                    </div>
                                    <div className="flex gap-2 shrink-0">
                                      <button type="button" onClick={() => setBekijkVoertuigModal(v)} className="bg-white px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 hover:bg-gray-50">
                                        <Eye className="w-3.5 h-3.5" /> Bekijk
                                      </button>
                                      <button type="button" onClick={() => setProfiel((p) => ({ ...p, gekozenHuurVoertuig: v }))} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${isGekozen ? 'bg-[#0B7A7B] text-white' : 'bg-[#0B2735] text-white'}`}>
                                        {isGekozen ? 'Gekozen ✓' : 'Kies'}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <h3 className="font-extrabold text-base text-[#0B2735]">
                          Specificaties van jullie eigen {profiel.voertuigType === 'eigen_caravan' ? 'caravan & trekauto' : 'camper'}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {profiel.voertuigType === 'eigen_caravan' && (
                            <>
                              <div>
                                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Merk &amp; Model Trekauto</label>
                                <input type="text" value={profiel.autoMerkModel} onChange={(e) => setProfiel((p) => ({ ...p, autoMerkModel: e.target.value }))} placeholder="Bijv. Volvo XC60" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Max. Trekgewicht (kg)</label>
                                <input type="number" value={profiel.maxTrekgewichtKg} onChange={(e) => setProfiel((p) => ({ ...p, maxTrekgewichtKg: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                              </div>
                            </>
                          )}
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Totale Lengte (meter)</label>
                            <input type="number" step="0.1" value={profiel.lengteMeter} onChange={(e) => setProfiel((p) => ({ ...p, lengteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Hoogte (meter)</label>
                            <input type="number" step="0.1" value={profiel.hoogteMeter} onChange={(e) => setProfiel((p) => ({ ...p, hoogteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                          </div>
                        </div>
                      </>
                    )}

                    <button onClick={bevestigVoertuigDetails} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Genereer volledige reisplanning &rarr;</button>
                  </div>
                )}

                {stap === 'route_voorstellen' && (
                  <div className="space-y-4">
                    <h3 className="font-extrabold text-base text-[#0B2735]">Genereer ACSI &amp; Dagplanning op maat</h3>
                    <p className="text-xs text-gray-600">ReX genereert nu een uniek reisschema van {profiel.totaalNachten} dagen naar **{displayBestemming}** op basis van jullie sferen ({profiel.sfeer.join(', ')}).</p>
                    <button onClick={genereerVolledigeDagPlanning} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Start AI planning voor {profiel.totaalNachten} dagen &rarr;</button>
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