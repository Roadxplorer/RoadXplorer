'use client';

import React, { useRef, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  Calendar, 
  Compass, 
  Gauge, 
  Van, 
  Sparkles, 
  Loader2, 
  Route, 
  AlertCircle,
  Globe,
  MapPin,
  Check,
  CheckCircle2,
  TreePine,
  Building2,
  Waves,
  Zap,
  Info,
  X
} from 'lucide-react';

interface ChatWizardProps {
  berichten: any[];
  setBerichten: React.Dispatch<React.SetStateAction<any[]>>;
  rexTypt: boolean;
  setRexTypt: (val: boolean) => void;
  stap: string;
  setStap: (stap: any) => void;
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  voertuigenLaden: boolean;
  intelligenteVoertuigen: any[];
  genereerVolledigeDagPlanning: () => Promise<void>;
  displayVertrek: string;
  displayBestemming: string;
}

const POPULAIRE_LANDEN = [
  { code: 'NO', naam: 'Noorwegen', vlag: '🇳🇴' },
  { code: 'FR', naam: 'Frankrijk', vlag: '🇫🇷' },
  { code: 'IT', naam: 'Italië', vlag: '🇮🇹' },
  { code: 'ES', naam: 'Spanje', vlag: '🇪🇸' },
  { code: 'AT', naam: 'Oostenrijk', vlag: '🇦🇹' },
  { code: 'DE', naam: 'Duitsland', vlag: '🇩🇪' },
  { code: 'CH', naam: 'Zwitserland', vlag: '🇨🇭' },
  { code: 'HR', naam: 'Kroatië', vlag: '🇭🇷' },
  { code: 'SE', naam: 'Zweden', vlag: '🇸🇪' },
  { code: 'DK', naam: 'Denemarken', vlag: '🇩🇰' },
  { code: 'PT', naam: 'Portugal', vlag: '🇵🇹' },
  { code: 'BE', naam: 'België', vlag: '🇧🇪' },
];

const SFEER_OPTIES = [
  { id: 'Natuur & Rust', label: 'Natuur & Rust', icoon: TreePine, desc: 'Bergen, bossen, meren en vrije natuur' },
  { id: 'Steden & Cultuur', label: 'Steden & Cultuur', icoon: Building2, desc: 'Historische stadjes, pleinen en musea' },
  { id: 'Kust & Stranden', label: 'Kust & Stranden', icoon: Waves, desc: 'Kustwegen, strandcampings en zonsondergangen' },
  { id: 'Avontuur & Hikes', label: 'Avontuur & Hikes', icoon: Zap, desc: 'Bergpassen, uitdagende wandelingen en outdoor' },
];

const INTERESSE_OPTIES = [
  'Watervallen', 'Uitzichtpunten', 'Meren & fjorden', 'Wandelen & trails',
  'Historische steden', 'Musea & cultuur', 'Lokale eten & drinken', 'Kindvriendelijke stops',
  'Wildlife & natuur', 'Stranden', 'Rustdagen op camping', 'Fotogenieke plekken',
];

const GEZELSCHAP_OPTIES = [
  { id: 'Solo', label: 'Solo', desc: 'Alleen op reis' },
  { id: 'Stel', label: 'Stel', desc: 'Twee samen' },
  { id: 'Gezin', label: 'Gezin', desc: 'Met kinderen' },
  { id: 'Persoonlijk', label: 'Persoonlijk', desc: 'Voor iemand else' },
];

export default function ChatWizard({
  berichten,
  setBerichten,
  rexTypt,
  setRexTypt,
  stap,
  setStap,
  profiel,
  setProfiel,
  voertuigenLaden,
  intelligenteVoertuigen,
  genereerVolledigeDagPlanning,
  displayVertrek,
  displayBestemming,
}: ChatWizardProps) {
  const chatEindeRef = useRef<HTMLDivElement>(null);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [isPlanningGenereren, setIsPlanningGenereren] = useState(false);
  const [rexInsight, setRexInsight] = useState<string>('');
  const [selectedVehicleDetail, setSelectedVehicleDetail] = useState<any>(null);
  const router = useRouter();

  const gebruikersNaam = profiel.username && profiel.username.trim() !== '' && profiel.username !== 'Reiziger' ? profiel.username : '';

  const reisVoorNaam = profiel.voorWie && profiel.voorWie.trim() !== '' ? profiel.voorWie.trim() : gebruikersNaam;

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      const greeting = reisVoorNaam ? `Beste ${reisVoorNaam}!` : 'Welkom!';
      startTypeAnimatie(`${greeting} Ik ben ReX, jouw persoonlijke AI-roadtrip-architect. Ik begeleid jullie stap voor stap naar een reis die volledig aansluit bij jullie wensen en stijl. Met wie gaan jullie op avontuur?`);
    }
  }, [stap]);

  // Live AI insights per stap — wat ReX "berekent" op basis van keuzes
  const getLiveInsight = (): string => {
    if (stap === 'gezelschap') {
      if (!profiel.gezelschap) return 'Vertel me met wie je reist, dan pas ik alles aan op jullie groep.';
      if (profiel.gezelschap === 'Gezin') return `Perfect voor een gezin${profiel.aantalKinderen ? ` met ${profiel.aantalKinderen} kind${profiel.aantalKinderen > 1 ? 'eren' : ''}` : ''}! Ik selecteer kindvriendelijke campings en korte etappes.`;
      if (profiel.gezelschap === 'Solo') return 'Solo-reizigers krijgen van mij de meest avontuurlijke routes — en ik zoek budgetvriendelijke solo-campings.';
      if (profiel.gezelschap === 'Stel') return 'Voor jullie tweeën zoek ik de mooiste rustige plekken en romantische stopplaatsen.';
      return `Mooi gezelschap! ${profiel.aantalPersonen || 2} personen — ik houd rekening met capaciteit en slaapcomfort.`;
    }
    if (stap === 'datums') {
      if (!profiel.startDatum || !profiel.eindDatum) return 'Zodra ik de data weet, bereken ik hoeveel etappes en highlights er passen.';
      const nachten = profiel.totaalNachten || 0;
      if (nachten < 7) return `${nachten} nachten — een compacte trip. Ik plan max 2-3 stops voor een ontspannen tempo.`;
      if (nachten >= 14) return `${nachten} nachten — genoeg ruimte voor een echte rondreis! Ik kan een multi-country route plannen.`;
      return `${nachten} nachten — de ideale lengte voor een volwaardige camperreis met genoeg variatie.`;
    }
    if (stap === 'bestemming_sfeer') {
      const landen = profiel.multiCountryLijst || [];
      if (landen.length === 0) return 'Kies je bestemming — ik geef je daarna een gepersonaliseerde route met de mooiste plekken.';
      if (landen.length === 1) return `${landen[0]} is een top camperbestemming. Ik ken er honderden ACSI-campings en verborgen pareltjes.`;
      if (landen.length >= 3) return `Ambitieuze rondreis door ${landen.length} landen! Ik plan logische grensovergangen en de mooiste doorgaande routes.`;
      return `${landen.join(' → ')} — een mooie combinatie. Ik optimaliseer de overgang tussen de landen.`;
    }
    if (stap === 'tempo_budget') {
      const sfeer = profiel.sfeer || [];
      if (sfeer.length === 0) return 'Je sfeerkeuze bepaalt welke highlights en campings ik voor je selecteer.';
      const budget = profiel.budgetNiveau || 'Comfort';
      return `${sfeer.join(' + ')} met ${budget}-budget — ik zoek nu campings en highlights die hier perfect bij passen.`;
    }
    if (stap === 'voertuig_keuze') {
      return 'Het voertuig bepaalt mee welke routes en campings geschikt zijn — brede campers kunnen niet overal.';
    }
    if (stap === 'voertuig_details') {
      const voertuig = profiel.gekozenHuurVoertuig;
      if (voertuig) return `✓ ${voertuig.title} geselecteerd (${voertuig.matchPct}% match). Ik pas de routes aan op de afmetingen.`;
      return 'Kies je voertuig — ik berekend real-time welk voertuig het best past bij jouw reisprofiel.';
    }
    if (stap === 'route_voorstellen') {
      return 'De route-stijl is de DNA van je reis — dit bepaalt de mix van snelwegen, bergpassen en verborgen weggetjes.';
    }
    if (stap === 'genereren_klaar') {
      const bestemming = displayBestemming || profiel.bestemming || '';
      return `Ik analyseer nu ${bestemming}, bereken alle etappes op basis van jullie tempo, en zoek de beste ACSI-campings per stop.`;
    }
    return 'ReX is klaar om jouw perfecte route samen te stellen.';
  };

  useEffect(() => {
    setRexInsight(getLiveInsight());
  }, [stap, profiel.gezelschap, profiel.aantalPersonen, profiel.aantalKinderen, profiel.multiCountryLijst, profiel.sfeer, profiel.budgetNiveau, profiel.gekozenHuurVoertuig, profiel.startDatum, profiel.eindDatum]);

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, afzender, tekst, tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
    ]);
  };

  const startTypeAnimatie = (volledigeTekst: string, volgendeStap?: string) => {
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
        voegBerichtToe('rex', volledigeTekst);
        if (volgendeStap) setStap(volgendeStap);
      }
    }, 25);
  };

  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    voegBerichtToe('gebruiker', gebruikersTekst);
    startTypeAnimatie(rexAntwoord, volgendeStap);
  };

  const handleBevestigGezelschap = () => {
    const totaalPers = (profiel.aantalPersonen || 2) + (profiel.aantalKinderen || 0);
    const gezelschap = profiel.gezelschap || 'Stel';
    
    // Contextual ReX response based on group type — premium tone
    let rexReactie = '';
    if (gezelschap === 'Gezin' && profiel.aantalKinderen > 0) {
      rexReactie = `Een gezin met ${profiel.aantalKinderen} kind${profiel.aantalKinderen > 1 ? 'eren' : ''} — ik selecteer automatisch kindvriendelijke campings met zwemplassen, korte etappes en genoeg avontuur voor iedereen. Wanneer vertrekken jullie?`;
    } else if (gezelschap === 'Solo') {
      rexReactie = `Solo op pad — jullie hebben alle vrijheid. Ik zoek de meest avontuurlijke routes en solo-vriendelijke campings voor jullie uit. Wanneer gaan jullie?`;
    } else if (gezelschap === 'Persoonlijk' && profiel.voorWie) {
      rexReactie = `Een roadtrip voor ${profiel.voorWie}! Ik maak er iets speciaals van. Wanneer moet de reis plaatsvinden?`;
    } else {
      rexReactie = `${totaalPers} personen aan boord${profiel.huisdierenMee ? ' — inclusief het huisdier 🐾, ik zoek alleen huisdiervriendelijke campings' : ''}. Welke data hebben jullie in gedachten?`;
    }
    
    reageerLokaal(
      `${gezelschap}: ${profiel.aantalPersonen || 2} volw.${profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kind.` : ''}${profiel.huisdierenMee ? ' 🐾' : ''}`,
      rexReactie,
      'datums'
    );
  };

  const handleBevestigDatums = () => {
    const nachten = profiel.totaalNachten || 0;
    let rexReactie = '';
    if (nachten >= 21) {
      rexReactie = `${nachten} nachten — een echte roadtrip! Dat is genoeg voor een rondreis door meerdere landen. Waar wil je naartoe? Je kunt meerdere landen combineren voor een complete route.`;
    } else if (nachten >= 14) {
      rexReactie = `${nachten} nachten — de perfecte lengte voor een diepgaande camperreis. Je kunt comfortabel 2-3 regio's ontdekken. Welke landen of regio's spreken jullie aan?`;
    } else if (nachten >= 7) {
      rexReactie = `${nachten} nachten — compact maar volwaardig. Ik plan een focus-route met de allerbeste highlights in één regio. Waar gaan jullie naartoe?`;
    } else {
      rexReactie = `${nachten} nachten — een heerlijk kort uitje! Ik houd de etappes kort en de highlights dichtbij. Welke bestemming?`;
    }
    reageerLokaal(
      `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${nachten} nachten)`, 
      rexReactie,
      'bestemming_sfeer'
    );
  };

  const toggleLand = (landNaam: string) => {
    setProfiel((prev: any) => {
      const huidigeLijst: string[] = Array.isArray(prev.multiCountryLijst) ? [...prev.multiCountryLijst] : [];
      let nieuweLijst: string[];
      if (huidigeLijst.includes(landNaam)) {
        nieuweLijst = huidigeLijst.filter((l) => l !== landNaam);
      } else {
        nieuweLijst = [...huidigeLijst, landNaam];
      }
      return {
        ...prev,
        multiCountryLijst: nieuweLijst,
        bestemming: nieuweLijst.length > 0 ? nieuweLijst.join(', ') : prev.bestemming,
      };
    });
  };

  const toggleSfeer = (sfeerId: string) => {
    setProfiel((prev: any) => {
      const huidigeSfeer: string[] = Array.isArray(prev.sfeer) ? [...prev.sfeer] : [];
      let nieuweSfeer: string[];
      if (huidigeSfeer.includes(sfeerId)) {
        nieuweSfeer = huidigeSfeer.filter((s) => s !== sfeerId);
      } else {
        nieuweSfeer = [...huidigeSfeer, sfeerId];
      }
      return { ...prev, sfeer: nieuweSfeer };
    });
  };

  const toggleInteresse = (item: string) => {
    setProfiel((prev: any) => {
      const huidig: string[] = Array.isArray(prev.specifiekeInteresses) ? [...prev.specifiekeInteresses] : [];
      const nieuw = huidig.includes(item) ? huidig.filter((i: string) => i !== item) : [...huidig, item];
      return { ...prev, specifiekeInteresses: nieuw };
    });
  };

  const handleBevestigBestemming = () => {
    const gekozenBestemming = profiel.bestemming || 'Noorwegen';
    const isMulti = (profiel.multiCountryLijst?.length > 1) || gekozenBestemming.includes(',');
    
    const destinationInsights: Record<string, string> = {
      'Noorwegen': 'Noorwegen is een camperparadijs — fjorden, watervallen en de middernachtzon. Ik ken honderden off-the-beaten-path campings langs de fjorden.',
      'Italië': 'Italië heeft alles: dolce vita, Dolomieten, kust én cultuur. Ik plan slimme routes die de touristentrap omzeilen.',
      'Frankrijk': 'Frankrijk is zo groot en divers — ik focus op de regio die het best bij jullie sfeer past.',
      'Spanje': 'Spanje heeft de langste camper-seizoen van Europa. Ik zoek de rustiger plekken buiten de massamassa.',
      'Kroatië': 'Kroatië heeft de mooiste kustlijn van de Adriatische Zee. Ik plan de route langs de beste baaitjes en eilanden.',
      'Zwitserland': 'Zwitserland is spectaculair maar vereist planning — hoogtebeperkingen, smalle pasroutes. Ik hou dit voor jou bij.',
    };
    
    const landen = profiel.multiCountryLijst || [];
    let rexTekst = '';
    
    if (isMulti) {
      rexTekst = `Wat een ambitieuze rondreis door ${gekozenBestemming}! Ik stippel een aaneengesloten corridor uit met logische grensovergangen en de mooiste doorgaande routes. Wat is jullie gewenste reistempo en dagbudget?`;
    } else {
      const insight = destinationInsights[gekozenBestemming] || `${gekozenBestemming} staat op mijn lijst als top camperbestemming. Ik ken er de mooiste routes en verborgen campingplekken.`;
      rexTekst = `${insight} Wat is jullie gewenste reistempo en dagbudget?`;
    }

    reageerLokaal(
      `Naar ${gekozenBestemming} vanuit ${profiel.vertrekLocatie || 'Nederland'}`, 
      rexTekst, 
      'tempo_budget'
    );
  };

  const handleBevestigTempoBudget = () => {
    const rijHeen = profiel.maxRijUrenHeenreis || 6;
    const rijLokaal = profiel.maxRijUrenOpBestemming || 2.5;
    const interesses = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length ? ` • Interesses: ${profiel.specifiekeInteresses.slice(0, 4).join(', ')}` : '';
    const ritme = profiel.reisritme ? ` • Ritme: ${profiel.reisritme}` : '';
    const wensen = (profiel.specifiekeWensen || '').trim() ? ' • Must-sees/wensen opgegeven' : '';
    reageerLokaal(
      `Heenreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag • Budget: ${profiel.budgetNiveau || 'Comfort'}${ritme}${interesses}${wensen}`,
      `Duidelijk. Met jullie voorkeuren en must-sees kan ik een rijkere planning maken met meer passende highlights per dag. Nu koppelen we het juiste voertuig met een realtime AI match-score!`,
      'voertuig_keuze'
    );
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    setProfiel((p: any) => ({ ...p, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    
    let rexReactie = '';
    if (optie === 'huur_camper') {
      rexReactie = `Goed gekozen! Huurcampers komen volledig uitgerust — geen zorgen over aanhangers of koppelstukken. Ik bereken nu real-time welk model het beste past bij jullie ${profiel.aantalPersonen + (profiel.aantalKinderen || 0)} personen en route:`;
    } else if (optie === 'huur_caravan') {
      rexReactie = `Slim! Een caravan huren geeft je de vrijheid om de auto los te laten op de camping. Ik zoek modellen die geschikt zijn voor jullie groep:`;
    } else if (optie === 'eigen_camper') {
      rexReactie = `Jullie eigen camper — dan weet jij precies wat je hebt! Vul de afmetingen in zodat ik routes kan plannen die passen voor jouw camper (bruggen, bergpassen, parkeerplekken):`;
    } else {
      rexReactie = `Eigen caravan, dat geeft veel vrijheid! Vul de specificaties in zodat ik rekening houd met de juiste routes en campings:`;
    }
    
    reageerLokaal(label, rexReactie, 'voertuig_details');
  };

  const handleBevestigVoertuigDetails = () => {
    const slotTekst = gebruikersNaam ? ` Uitstekend, ${gebruikersNaam}!` : ' Uitstekend!';
    reageerLokaal(
      `Voertuig ingesteld.`, 
      `${slotTekst} Ik heb op basis van jullie gezelschap, route en sfeervoorkeuren 4 unieke route-stijlen voorbereid. Kies welke stijl jullie aanspreekt:`, 
      'route_voorstellen'
    );
  };

  const handleKiesRouteOptie = (optieNaam: string) => {
    setProfiel((p: any) => ({ ...p, gekozenRouteOptie: optieNaam }));
    
    const bestemming = profiel.bestemming || displayBestemming || 'je bestemming';
    const nachten = profiel.totaalNachten || 0;
    const aantalEtappes = Math.max(Math.round(nachten * 0.7), 3);
    
    let rexReactie = '';
    if (optieNaam.includes('Natuur') || optieNaam.includes('Scenic')) {
      rexReactie = `Perfecte keuze! De scenic route door ${bestemming} geeft jullie de mooiste landschappen. Ik plan nu ${aantalEtappes} etappes langs de meest fotogenieke plekken — inclusief verborgen passen en meren die de meeste toeristen nooit zien. Genereer de volledige planning:`;
    } else if (optieNaam.includes('Comfort') || optieNaam.includes('Direct')) {
      rexReactie = `Slim gekozen! Ontspannen rijden is de beste start van een vakantie. Ik zoek de mooiste ACSI-campings langs brede doorgaande routes, zodat jullie altijd comfortabel aankomen. Genereer de planning:`;
    } else if (optieNaam.includes('Kind') || optieNaam.includes('Thema')) {
      rexReactie = `Dit wordt een geweldige familiereis! Ik houd de etappes kort (max 2u), plan speelterreinen, zwemplekken en interactieve bezienswaardigheden in. De kinderen zullen het geweldig vinden. Klaar om te starten:`;
    } else {
      rexReactie = `Avonturiers! De ontdekkers-route geeft jullie ${bestemming} zoals de locals het kennen — geen toeristentrap, maar authentieke dorpjes en geheime plekken. Ik plan ${aantalEtappes} etappes vol verrassingen. Start de generatie:`;
    }
    
    reageerLokaal(
      optieNaam, 
      rexReactie,
      'genereren_klaar'
    );
  };

  const handleStartGeneratie = async () => {
    setIsPlanningGenereren(true);
    try {
      await genereerVolledigeDagPlanning();
    } finally {
      setIsPlanningGenereren(false);
    }
  };

  // Step-specific "what ReX is thinking" labels
  const STAP_CONTEXT: Record<string, { label: string; vraag: string }> = {
    gezelschap: { label: 'ReX bepaalt: voertuigcapaciteit, campingtype, etappelengte', vraag: 'Met wie ga je op avontuur?' },
    datums: { label: 'ReX berekent: aantal etappes, haalbaarheid, seizoensadvies', vraag: 'Wanneer wil je vertrekken?' },
    bestemming_sfeer: { label: 'ReX zoekt: routes, grensovergangen, regionale highlights', vraag: 'Welke bestemming trekt jullie?' },
    tempo_budget: { label: 'ReX filtert: campings, dagafstanden, highlights per sfeer', vraag: 'Wat is jullie reistijl & budget?' },
    voertuig_keuze: { label: 'ReX matcht: campings op afmeting, routes op breedte & hoogte', vraag: 'Met welk voertuig gaan jullie?' },
    voertuig_details: { label: 'ReX analyseert: capaciteit, afmetingen, match met route', vraag: 'Kies het meest passende voertuig' },
    route_voorstellen: { label: 'ReX genereert: 4 routes op maat van jullie profiel', vraag: 'Welke reisstijl past bij jullie?' },
    genereren_klaar: { label: 'ReX is klaar: alle info is verwerkt, planning kan starten', vraag: 'Start jullie AI-reisplanning' },
  };

  const liveInsight = getLiveInsight();

  const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);

  // Stepper stappen indicator
  const STAPPEN_LIJST = [
    { id: 'gezelschap', nr: 1, label: 'Gezelschap' },
    { id: 'datums', nr: 2, label: 'Datums' },
    { id: 'bestemming_sfeer', nr: 3, label: 'Bestemming & Landen' },
    { id: 'tempo_budget', nr: 4, label: 'Tempo & Sfeer' },
    { id: 'voertuig_keuze', nr: 5, label: 'Vervoermiddel' },
    { id: 'voertuig_details', nr: 5, label: 'AI Voertuig Match' },
    { id: 'route_voorstellen', nr: 6, label: 'Route-Stijl' },
  ];

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      
      {/* LINKER KOLOM: CHAT EN INTERACTIEVE WIZARD (7 COLS) */}
      <div className="lg:col-span-7 space-y-5 print:hidden">
        
        {/* CHAT BERICHTEN VENSTER */}
        <div className="relative bg-white/80 backdrop-blur-xl rounded-3xl border border-white/60 shadow-[0_8px_40px_-12px_rgba(11,122,123,0.25)] p-5 sm:p-6 space-y-4 max-h-[440px] overflow-y-auto">
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none" />
          {berichten.map((msg: any) => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-lg ${msg.afzender === 'rex' ? 'bg-gradient-to-br from-[#0B7A7B] to-[#054849] text-white' : 'bg-gradient-to-br from-[#D6A23A] to-[#B8892F] text-[#0B2735]'}`}>
                {msg.afzender === 'rex' ? '🤖' : (gebruikersNaam ? gebruikersNaam.charAt(0).toUpperCase() : 'U')}
              </div>
              <div className={`max-w-[85%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-lg ${msg.afzender === 'rex' ? 'bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-tl-sm border border-white/80' : 'bg-gradient-to-br from-[#0B2735] to-[#071F29] text-white rounded-tr-sm'}`}>
                <p>{msg.tekst}</p>
              </div>
            </div>
          ))}

          {rexTypt && gebezigdeTekst && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0B7A7B] to-[#054849] text-white flex items-center justify-center text-sm shrink-0 shadow-lg">🤖</div>
              <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-3.5 bg-gradient-to-b from-[#0B7A7B] to-[#054849] ml-1 animate-pulse"></span></p>
              </div>
            </div>
          )}
          <div ref={chatEindeRef} />
        </div>

        {/* INTERACTIEVE STAP FORMULIEREN */}
        {!rexTypt && stap !== 'intro' && (
          <div className="bg-white rounded-3xl border border-[#0B7A7B]/30 shadow-md p-6 space-y-5 animate-fadeIn">
            
            {/* AI CONTEXT HEADER — wat ReX op basis van deze stap berekent */}
            {STAP_CONTEXT[stap] && (
              <div className="bg-gradient-to-r from-[#0B2735] to-[#0B4455] px-5 py-3 flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-[#D6A23A]/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-white font-extrabold text-xs leading-none">{STAP_CONTEXT[stap]?.vraag}</p>
                  <p className="text-teal-300/80 text-[10px] mt-0.5 font-medium truncate">ReX berekent op basis hiervan: {STAP_CONTEXT[stap]?.label}</p>
                </div>
                <span className="text-[10px] text-white/40 font-bold shrink-0">
                  {(STAPPEN_LIJST.find(s => s.id === stap)?.nr || 1)} / 6
                </span>
              </div>
            )}
            
            {/* REX INZICHT — wat ReX op basis van jullie keuzes berekent */}
            {liveInsight && (
              <div className="bg-[#EEF5F7] border border-[#D5E6EB]/60 rounded-2xl p-4 mb-2">
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 rounded-full bg-[#0B7A7B] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-2.5 h-2.5 text-white" />
                  </div>
                  <p className="text-[11px] text-[#0B2735] font-medium leading-relaxed">
                    {liveInsight}
                  </p>
                </div>
              </div>
            )}
            
            {/* 1. GEZELSCHAP */}
            {stap === 'gezelschap' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Gezelschap &amp; Samenstelling
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 1 van 6</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GEZELSCHAP_OPTIES.map((optie) => (
                    <button 
                      key={optie.id} 
                      type="button" 
                      onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie.id }))} 
                      className={`p-3 rounded-2xl border text-xs font-bold transition text-left cursor-pointer ${profiel.gezelschap === optie.id ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-xs' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                    >
                      {optie.label}
                    </button>
                  ))}
                </div>

                {/* Persoonlijk: field for who the trip is for */}
                {profiel.gezelschap === 'Persoonlijk' && (
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Voor wie is deze reis?</label>
                    <input 
                      type="text" 
                      value={profiel.voorWie || ''} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, voorWie: e.target.value }))} 
                      placeholder="Bijv. Mijn partner, ouders, collega..." 
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" 
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal volwassenen</label>
                    <input 
                      type="number" 
                      min={1} 
                      max={8} 
                      value={profiel.aantalPersonen || 2} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} 
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" 
                    />
                  </div>
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal kinderen</label>
                    <input 
                      type="number" 
                      min={0} 
                      max={6} 
                      value={profiel.aantalKinderen || 0} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, aantalKinderen: Number(e.target.value) || 0 }))} 
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" 
                    />
                  </div>
                </div>

                <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={profiel.huisdierenMee} 
                    onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} 
                    className="w-4 h-4 accent-[#0B7A7B]" 
                  />
                  <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren gaan gezellig mee (we tonen alleen huisdiervriendelijke campings)</span>
                </label>

                <button 
                  onClick={handleBevestigGezelschap} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  ReX, ik ben klaar &rarr;
                </button>
              </div>
            )}

            {/* 2. DATUMS */}
            {stap === 'datums' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Reisperiode &amp; Datums
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 2 van 6</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertrekdatum</label>
                    <input 
                      type="date" 
                      value={profiel.startDatum} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, startDatum: e.target.value }))} 
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]" 
                    />
                  </div>
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Einddatum</label>
                    <input 
                      type="date" 
                      value={profiel.eindDatum} 
                      min={profiel.startDatum} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, eindDatum: e.target.value }))} 
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]" 
                    />
                  </div>
                </div>

                <button 
                  onClick={handleBevestigDatums} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  ReX, ik ben klaar &rarr;
                </button>
              </div>
            )}

            {/* 3. BESTEMMING & MEERDERE LANDEN (MULTI-COUNTRY) */}
            {stap === 'bestemming_sfeer' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Globe className="w-5 h-5 text-[#0B7A7B]" /> Waar gaan jullie heen?
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 3 van 6</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertrekpunt</label>
                    <input 
                      type="text" 
                      value={profiel.vertrekLocatie} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, vertrekLocatie: e.target.value }))} 
                      placeholder="Bijv. Utrecht of Zwolle" 
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" 
                    />
                  </div>

                  {/* Multi-country buttons selector */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 flex items-center justify-between">
                      <span>Selecteer één of meerdere landen voor jouw rondreis:</span>
                      {profiel.multiCountryLijst?.length > 1 && (
                        <span className="text-[#0B7A7B] font-extrabold">🌟 {profiel.multiCountryLijst.length} landen gekozen (Multi-Country)</span>
                      )}
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {POPULAIRE_LANDEN.map((land) => {
                        const isGekozen = (profiel.multiCountryLijst || []).includes(land.naam);
                        return (
                          <button
                            key={land.code}
                            type="button"
                            onClick={() => toggleLand(land.naam)}
                            className={`p-2 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                              isGekozen 
                                ? 'bg-[#0B7A7B] text-white border-[#0B7A7B] shadow-xs' 
                                : 'bg-[#F4F6F7] text-gray-700 hover:bg-gray-100 border-gray-200'
                            }`}
                          >
                            <span className="text-base">{land.vlag}</span>
                            <span className="truncate">{land.naam}</span>
                            {isGekozen && <Check className="w-3.5 h-3.5 ml-auto text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Vrij invoerveld voor specifieke regio of steden */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Specifieke regio, steden of bestemming (optioneel)</label>
                    <input 
                      type="text" 
                      value={profiel.bestemming} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))} 
                      placeholder="Bijv. Loire-vallei, Dolomieten, Geirangerfjord..." 
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" 
                    />
                  </div>
                </div>

                <button 
                  onClick={handleBevestigBestemming} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  ReX, ik ben klaar &rarr;
                </button>
              </div>
            )}

            {/* 4. TEMPO & SFEER SELECTIE */}
            {stap === 'tempo_budget' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Gauge className="w-5 h-5 text-[#0B7A7B]" /> Wat is jullie reisstijl?
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 4 van 6</span>
                </div>

                {/* Sfeer cards (Natuur vs Steden vs Kust vs Avontuur) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 block">Wat voor soort reis zoeken jullie?</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SFEER_OPTIES.map((sf) => {
                      const Icon = sf.icoon;
                      const isActief = (profiel.sfeer || []).includes(sf.id);
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => toggleSfeer(sf.id)}
                          className={`p-3 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer ${
                            isActief 
                              ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-xs' 
                              : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'
                          }`}
                        >
                          <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${isActief ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`} />
                          <div>
                            <p className="font-extrabold text-xs">{sf.label}</p>
                            <p className={`text-[10px] mt-0.5 ${isActief ? 'text-gray-300' : 'text-gray-500'}`}>{sf.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                
                {/* Sliders voor rijtijden */}
                <div className="space-y-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 block">🚗 Max rij-uren per dag <strong>naar de bestemming toe</strong> (heenreis)</label>
                    <input 
                      type="range" 
                      min={4} 
                      max={9} 
                      value={profiel.maxRijUrenHeenreis || 6} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenHeenreis: Number(e.target.value) }))} 
                      className="w-full accent-[#0B7A7B]" 
                    />
                    <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenHeenreis || 6} uur per dag rijden tijdens de doorreis</p>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-gray-200">
                    <label className="text-xs font-bold text-gray-700 block">⛺ Max rij-uren per dag <strong>eenmaal op bestemming</strong></label>
                    <input 
                      type="range" 
                      min={1} 
                      max={5} 
                      value={profiel.maxRijUrenOpBestemming || 2} 
                      onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenOpBestemming: Number(e.target.value) }))} 
                      className="w-full accent-[#0B7A7B]" 
                    />
                    <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenOpBestemming || 2} uur per dag op locatie</p>
                  </div>
                </div>

                {/* Budget */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-600 block">Kies jullie dagbudget (campings &amp; uitgaven)</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { niveau: 'Budget', prijs: '€45 - €75 p.d.', desc: 'Eenvoudige campings' },
                      { niveau: 'Comfort', prijs: '€90 - €150 p.d.', desc: 'Goede campings' },
                      { niveau: 'Luxe', prijs: '€180+ p.d.', desc: 'Luxe plekken & culinair' },
                    ].map((item) => (
                      <button
                        key={item.niveau}
                        type="button"
                        onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: item.niveau }))}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${profiel.budgetNiveau === item.niveau ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <p className="font-extrabold text-xs">{item.niveau}</p>
                        <p className={`text-[11px] font-bold mt-0.5 ${profiel.budgetNiveau === item.niveau ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                        <p className={`text-[10px] mt-1 ${profiel.budgetNiveau === item.niveau ? 'text-gray-300' : 'text-gray-500'}`}>{item.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Extra voorkeuren voor rijkere AI-output */}
                <div className="space-y-3 bg-[#F8FAFB] p-4 rounded-2xl border border-gray-200">
                  <p className="text-xs font-extrabold text-[#0B2735]">Vertel ReX meer (voor meer highlights &amp; betere planning)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Camper-ervaring</label>
                      <select value={profiel.camperErvaring || 'Ervaren'} onChange={(e) => setProfiel((p: any) => ({ ...p, camperErvaring: e.target.value }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]">
                        <option>Beginner</option>
                        <option>Enige ervaring</option>
                        <option>Ervaren</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Reisritme</label>
                      <select value={profiel.reisritme || 'Evenwichtig tempo'} onChange={(e) => setProfiel((p: any) => ({ ...p, reisritme: e.target.value }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]">
                        <option>Rustig (veel rustdagen, 2 nachten per plek)</option>
                        <option>Evenwichtig tempo</option>
                        <option>Actief (veel zien en doen)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Campingvoorkeur</label>
                      <select value={profiel.campingVoorkeur || 'Kwaliteitscampings met goede faciliteiten'} onChange={(e) => setProfiel((p: any) => ({ ...p, campingVoorkeur: e.target.value }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]">
                        <option>Natuurcampings en kleinschalig</option>
                        <option>Kwaliteitscampings met goede faciliteiten</option>
                        <option>Luxe campings/resorts</option>
                        <option>Camperplaatsen dicht bij steden</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Tolwegen/vignetten</label>
                      <select value={profiel.tolwegenVoorkeur || 'Snelste route'} onChange={(e) => setProfiel((p: any) => ({ ...p, tolwegenVoorkeur: e.target.value }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735]">
                        <option>Snelste route (tol/vignet mag)</option>
                        <option>Liever tolwegen vermijden waar mogelijk</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">Interesses / bezienswaardigheden (kies meerdere)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {INTERESSE_OPTIES.map((item) => {
                        const actief = Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.includes(item);
                        return (
                          <button key={item} type="button" onClick={() => toggleInteresse(item)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-white text-gray-700 border-gray-200 hover:border-[#0B7A7B]'}`}>
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Must-sees &amp; specifieke wensen (belangrijk voor AI)</label>
                    <textarea
                      rows={3}
                      value={profiel.specifiekeWensen || ''}
                      onChange={(e) => setProfiel((p: any) => ({ ...p, specifiekeWensen: e.target.value }))}
                      placeholder="Bijv. Geirangerfjord, Trollstigen, bergen/hiken met kinderen, favoriete steden, foodspots, zwemmen..."
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                    />
                    <p className="text-[10px] text-gray-500 mt-1">Hoe concreter je wensen, hoe meer passende highlights en bezienswaardigheden per dag ReX kan inplannen.</p>
                  </div>
                </div>

                <button
                  onClick={handleBevestigTempoBudget}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  ReX, ik ben klaar &rarr;
                </button>
              </div>
            )}

            {/* 5. VERVOERMIDDEL KEUZE */}
            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B7A7B]">
                    <Van className="w-5 h-5 text-[#0B7A7B]" /> Welk voertuig past bij jullie?
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 5 van 6</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'huur_camper', titel: 'Camper huren', sub: 'Luxe huurcampers met volledige uitrusting' },
                    { id: 'huur_caravan', titel: 'Caravan huren', sub: 'Comfortabele huurcaravans voor onderweg' },
                    { id: 'eigen_camper', titel: 'Eigen camper', sub: 'Reizen met je eigen vertrouwde camper' },
                    { id: 'eigen_caravan', titel: 'Eigen caravan', sub: 'Op pad met je eigen caravan achter de auto' },
                  ].map((v) => {
                    const isGekozen = profiel.voertuigType === v.id;
                    return (
                      <button 
                        key={v.id} 
                        type="button" 
                        onClick={() => handleKiesVoertuig(v.id, v.titel)} 
                        className={`p-4 rounded-2xl border text-left transition cursor-pointer ${isGekozen ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <span className={`text-[9px] font-extrabold uppercase tracking-wider ${isGekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                        <p className="font-extrabold text-sm mt-0.5">{v.titel}</p>
                        <p className={`text-[11px] mt-1 ${isGekozen ? 'text-gray-300' : 'text-gray-500'}`}>{v.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6. INTELLIGENTE VOERTUIG MATCH LIJST */}
            {stap === 'voertuig_details' && (
              <div className="space-y-4">
                {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-base text-[#0B2735]">Beschikbare voertuigen &amp; AI Match-Score</h3>
                        <p className="text-[11px] text-gray-500">Berekend op basis van jullie gezelschap, reisstijl en route-eisen.</p>
                      </div>
                      <span className="text-[11px] bg-teal-50 text-[#0B7A7B] font-bold px-3 py-1 rounded-full border border-teal-200 shrink-0">
                        👥 Gezelschap: {totaalReizigers} pers.
                      </span>
                    </div>

                    {voertuigenLaden ? (
                      <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">Voertuigen ophalen en matches berekenen...</div>
                    ) : intelligenteVoertuigen.length === 0 ? (
                      <div className="p-5 bg-amber-50 rounded-2xl text-xs text-amber-900">Geen actieve huurvoertuigen gevonden in de database. Je kunt direct doorgaan.</div>
                    ) : (
                      <div className="space-y-3">
                        {intelligenteVoertuigen.map((v) => {
                          const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                          const isTeKlein = v.personen < totaalReizigers;
                          const matchPct = v.matchPct || 80;

                          const matchKleur = matchPct >= 90 
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                            : matchPct >= 75 
                            ? 'bg-amber-100 text-amber-800 border-amber-300' 
                            : 'bg-rose-100 text-rose-800 border-rose-300';

                          return (
                            <div 
                              key={v.id} 
                              className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                                isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10 shadow-sm' : 'border-gray-200 bg-[#F4F6F7]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={v.foto || '/homepage background.webp'}
                                  alt={v.title}
                                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200 shadow-2xs"
                                  onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="font-extrabold text-xs sm:text-sm text-[#0B2735] truncate">{v.title}</p>
                                    <span className={`text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${matchKleur}`}>
                                      {matchPct}% match
                                    </span>
                                  </div>

                                  <p className="text-[11px] text-gray-500 mt-0.5">
                                    €{v.prijs}/dag • {v.personen} slaapplekken • Lengte: {v.lengte}m {v.offgrid ? '• ☀️ Zonnepaneel' : ''}
                                  </p>

                                  {/* AI Match toelichting — prominent */}
                                  {v.aiReden && (
                                    <div className="mt-2 p-2 rounded-xl border border-[#0B7A7B]/20 bg-[#0B7A7B]/5">
                                      <p className={`text-[10px] font-semibold flex items-center gap-1 ${isTeKlein ? 'text-rose-600' : 'text-[#0B7A7B]'}`}>
                                        <Info className="w-3 h-3 shrink-0" /> {v.aiReden}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-col gap-1.5 shrink-0">
                                <button 
                                  type="button" 
                                  onClick={() => setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: v }))} 
                                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition shrink-0 cursor-pointer ${
                                    isGekozen ? 'bg-[#0B7A7B] text-white shadow' : 'bg-[#0B2735] text-white hover:bg-[#0B7A7B]'
                                  }`}
                                >
                                  {isGekozen ? 'Gekozen ✓' : 'Kies'}
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => router.push(`/voertuigen/${v.id}?terug=chatwizard`)}
                                  className="px-4 py-2 rounded-xl text-[10px] font-bold text-[#0B7A7B] hover:text-[#0B4455] bg-transparent border border-[#0B7A7B]/30 hover:bg-[#0B7A7B]/10 transition cursor-pointer shrink-0"
                                >
                                  Details &rarr;
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Totale Lengte (meter)</label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={profiel.lengteMeter || 6.0} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, lengteMeter: Number(e.target.value) }))} 
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Hoogte (meter)</label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={profiel.hoogteMeter || 2.8} 
                        onChange={(e) => setProfiel((p: any) => ({ ...p, hoogteMeter: Number(e.target.value) }))} 
                        className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" 
                      />
                    </div>
                  </div>
                )}

                <button 
                  onClick={handleBevestigVoertuigDetails} 
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md transition cursor-pointer"
                >
                  ReX, ik ben klaar &rarr;
                </button>
              </div>
            )}

            {/* 7. ROUTE VOORSTELLEN */}
            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                    <Route className="w-5 h-5 text-[#0B7A7B]" /> Welke route-stijl past bij jullie?
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Stap 6 van 6</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { naam: 'De Comfortabele / Directe Route', desc: 'Minimale stijgingen, brede hoofdwegen, ontspannen rijden met caravan of grote camper.' },
                    { naam: 'De Natuur & Scenic Route', desc: 'Binnendoorroutes langs adembenemende landschappen, fjorden, meren en natuurparken.' },
                    { naam: 'De Kindvriendelijke / Thematische Route', desc: 'Korte rijafstanden, veel afwisseling, zwemmeertjes en kindvriendelijke stopovers.' },
                    { naam: 'De Ontdekkers-Route', desc: 'Alternatieve routes langs minder bekende pareltjes, authentieke dorpen en lokale bezienswaardigheden.' }
                  ].map((opt) => (
                    <button 
                      key={opt.naam} 
                      type="button" 
                      onClick={() => handleKiesRouteOptie(opt.naam)}
                      className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                        profiel.gekozenRouteOptie === opt.naam 
                          ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md' 
                          : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'
                      }`}
                    >
                      <p className="font-extrabold text-xs">{opt.naam}</p>
                      <p className={`text-[11px] mt-1 ${profiel.gekozenRouteOptie === opt.naam ? 'text-gray-300' : 'text-gray-500'}`}>{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 8. KLAAR VOOR REALTIME GENERATIE */}
            {stap === 'genereren_klaar' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0B7A7B]" /> Klaar om jullie unieke camperplanning te genereren
                </h3>
                <div className="bg-[#EEF5F7] p-3.5 rounded-2xl border border-[#D5E6EB] text-xs text-[#0B2735] space-y-1">
                  <p>✓ <strong>Bestemming:</strong> {displayBestemming || profiel.bestemming}</p>
                  <p>✓ <strong>Route-stijl:</strong> {profiel.gekozenRouteOptie}</p>
                  <p>✓ <strong>Voertuig:</strong> {profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Camper'}</p>
                  <p className="text-[#0B7A7B] font-bold pt-1">ReX berekent realtime de etappes, wandelroutes, ACSI-campings en regionale highlights!</p>
                </div>

                <button
                  onClick={handleStartGeneratie}
                  disabled={isPlanningGenereren}
                  className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  {isPlanningGenereren ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                      <span>ReX berekent de complete route en highlights...</span>
                    </>
                  ) : (
                    <span>Genereer complete AI-reisplanning &rarr;</span>
                  )}
                </button>
              </div>
            )}

          </div>
        )}

      </div>

      {/* RECHTER KOLOM: LIVE DOSSIER KAART (5 COLS) */}
      <div className="lg:col-span-5 space-y-4 sticky top-20">
        
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-150 pb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Jouw Reisdossier</span>
            <span className="text-[10px] bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold px-2.5 py-1 rounded-full">Live Overzicht</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="bg-[#F8FAFB] p-3 rounded-2xl flex items-center justify-between border border-gray-200/60">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Route &amp; Landen</span>
                <span className="font-extrabold text-[#0B2735] text-xs">
                  {displayVertrek || 'Start'} &rarr; {displayBestemming || 'Bestemming'}
                </span>
              </div>
              <button onClick={() => setStap('bestemming_sfeer')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F8FAFB] p-3 rounded-2xl flex items-center justify-between border border-gray-200/60">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                <span className="font-extrabold text-[#0B2735] text-xs">
                  {profiel.gezelschap || 'Stel'} ({profiel.aantalPersonen || 2} volw. {profiel.aantalKinderen ? `+ ${profiel.aantalKinderen} kind.` : ''}) {profiel.huisdierenMee ? '🐾' : ''}
                  {profiel.gezelschap === 'Persoonlijk' && profiel.voorWie ? ` • Voor: ${profiel.voorWie}` : ''}
                </span>
              </div>
              <button onClick={() => setStap('gezelschap')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F8FAFB] p-3 rounded-2xl flex items-center justify-between border border-gray-200/60">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Reisperiode</span>
                <span className="font-extrabold text-[#0B2735] text-xs">
                  {profiel.totaalNachten > 0 ? `${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)` : 'Nog niet geselecteerd'}
                </span>
              </div>
              <button onClick={() => setStap('datums')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F8FAFB] p-3 rounded-2xl flex items-center justify-between border border-gray-200/60">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Reistempo &amp; Sfeer</span>
                <span className="font-extrabold text-[#0B2735] text-xs">
                  Heen: max {profiel.maxRijUrenHeenreis || 6}u • {profiel.budgetNiveau || 'Comfort'}
                </span>
              </div>
              <button onClick={() => setStap('tempo_budget')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F8FAFB] p-3 rounded-2xl flex items-center justify-between border border-gray-200/60">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Vervoermiddel</span>
                <span className="font-extrabold text-[#0B2735] text-xs">
                  {profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Nog te kiezen'}
                </span>
              </div>
              {profiel.gekozenHuurVoertuig?.aiReden ? (
                <div className="text-[10px] text-[#0B7A7B] font-semibold flex items-center gap-1 cursor-pointer hover:text-[#0B4455]" onClick={() => setSelectedVehicleDetail(profiel.gekozenHuurVoertuig)}>
                  <Info className="w-3 h-3 shrink-0" /> Waarom dit voertuig?
                </div>
              ) : (
                <button onClick={() => setStap('voertuig_keuze')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
              )}
            </div>

            {profiel.gekozenRouteOptie && (
              <div className="bg-[#0B7A7B]/10 border border-[#0B7A7B]/30 p-3 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[9px] font-extrabold text-[#0B7A7B] uppercase block">Gekozen Route-Stijl</span>
                  <span className="font-extrabold text-[#0B2735] text-xs">{profiel.gekozenRouteOptie}</span>
                </div>
                <button onClick={() => setStap('route_voorstellen')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
              </div>
            )}
            
            {/* REX LIVE ANALYSE — wat ReX momenteel berekent */}
            <div className="bg-gradient-to-r from-[#0B2735] to-[#0B4455] border border-white/10 p-4 rounded-2xl">
              <div className="flex items-start gap-2 mb-3">
                <div className="w-5 h-5 rounded-full bg-[#D6A23A] flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-2.5 h-2.5 text-white" />
                </div>
                <div>
                  <p className="text-[9px] font-extrabold text-[#D6A23A] uppercase tracking-wider mb-0.5">ReX's Live Analyse</p>
                  <p className="text-[10px] text-teal-100 font-medium leading-relaxed">
                    {liveInsight || 'ReX wacht op jullie eerste keuze...'}
                  </p>
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-start gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#0B7A7B] shrink-0 mt-1"></span>
                  <span className="text-[10px] text-gray-200 font-medium">
                    {profiel.specifiekeWensen?.trim() 
                      ? `Must-sees genoteerd: ${profiel.specifiekeWensen.slice(0, 60)}...` 
                      : 'Geen specifieke must-sees nog'}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#0B7A7B] shrink-0 mt-1"></span>
                  <span className="text-[10px] text-gray-200 font-medium">
                    Interesses: {profiel.specifiekeInteresses?.length ? profiel.specifiekeInteresses.slice(0, 3).join(', ') : 'nog niet gekozen'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );

  {/* VEHICLE DETAIL MODAL — waarom dit voertuig en volledige specificaties */}
  if (selectedVehicleDetail) {
    return (
      <>
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm" onClick={() => setSelectedVehicleDetail(null)} />
        <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-white/20 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#0B2735]">Voertuig Details</h2>
              <button 
                onClick={() => setSelectedVehicleDetail(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 hover:text-[#0B7A7B] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <img
                  src={selectedVehicleDetail.foto || '/homepage background.webp'}
                  alt={selectedVehicleDetail.title}
                  className="w-24 h-24 rounded-2xl object-cover shadow-lg border border-gray-200"
                  onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-extrabold text-lg text-[#0B2735]">{selectedVehicleDetail.title}</p>
                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {selectedVehicleDetail.matchPct || 80}% AI Match
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">
                    €{selectedVehicleDetail.prijs}/dag • {selectedVehicleDetail.personen} slaapplekken • Lengte: {selectedVehicleDetail.lengte}m • Hoogte: {selectedVehicleDetail.hoogte}m{selectedVehicleDetail.offgrid ? ' • ☀️ Zonnepaneel' : ''}
                  </p>
                </div>
              </div>

              {/* Match reasoning — prominent */}
              {selectedVehicleDetail.aiReden && (
                <div className="bg-[#0B7A7B]/5 border border-[#0B7A7B]/20 rounded-2xl p-4 mb-6">
                  <div className="flex items-start gap-2 mb-2">
                    <div className="w-5 h-5 rounded-full bg-[#0B7A7B] flex items-center justify-center shrink-0">
                      <Info className="w-3 h-3 text-white" />
                    </div>
                    <h3 className="font-extrabold text-sm text-[#0B2735]">Waarom ReX dit voertuig aanbeveelt</h3>
                  </div>
                  <p className="text-sm text-[#0B2735] leading-relaxed">{selectedVehicleDetail.aiReden}</p>
                </div>
              )}

              {/* Full specifications */}
              <h3 className="font-extrabold text-sm text-[#0B2735] mb-3">Specificaties</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#F8FAFB] p-3 rounded-xl border border-gray-200">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Prijs per dag</span>
                  <span className="font-extrabold text-[#0B2735]">€{selectedVehicleDetail.prijs}</span>
                </div>
                <div className="bg-[#F8FAFB] p-3 rounded-xl border border-gray-200">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Capaciteit</span>
                  <span className="font-extrabold text-[#0B2735]">{selectedVehicleDetail.personen} personen</span>
                </div>
                <div className="bg-[#F8FAFB] p-3 rounded-xl border border-gray-200">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Lengte</span>
                  <span className="font-extrabold text-[#0B2735]">{selectedVehicleDetail.lengte}m</span>
                </div>
                <div className="bg-[#F8FAFB] p-3 rounded-xl border border-gray-200">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Hoogte</span>
                  <span className="font-extrabold text-[#0B2735]">{selectedVehicleDetail.hoogte}m</span>
                </div>
                {selectedVehicleDetail.offgrid && (
                  <div className="bg-[#F8FAFB] p-3 rounded-xl border border-gray-200">
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">Off-grid</span>
                    <span className="font-extrabold text-[#0B7A7B]">☀️ Zonnepaneel</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 bg-[#F8FAFB] flex justify-end gap-3">
              <button 
                onClick={() => setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: selectedVehicleDetail }))}
                className="px-6 py-2.5 bg-[#0B2735] text-white font-extrabold rounded-xl text-xs hover:bg-[#0B4455] transition cursor-pointer"
              >
                {profiel.gekozenHuurVoertuig?.id === selectedVehicleDetail.id ? 'Gekozen ✓' : 'Kies dit voertuig'}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }
}
