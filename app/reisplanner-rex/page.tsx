'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { 
  Compass, 
  MapPin, 
  Calendar, 
  Car, 
  Search, 
  Heart, 
  ArrowRight,
  Sun,
  Navigation,
  Tent,
  Backpack,
  Camera,
  FileText,
  ChevronRight,
  Sparkles,
  X,
  Loader2,
  Plus,
  Star,
  Check,
  Share2,
  Download,
  ExternalLink
} from 'lucide-react';

const InteractiveMap = dynamic(() => import('../mijn-account/InteractiveMap'), { 
  ssr: false,
  loading: () => <div className="h-[480px] bg-sand flex items-center justify-center rounded-3xl text-xs font-semibold text-gray-400">Kaart laden...</div>
});

// Langzamer typ-effect component voor ReX (rustig tempo van 85ms)
function TypeWriterText({ text, speed = 85 }: { text: string; speed?: number }) {
  const [displayedText, setDisplayedText] = useState('');

  useEffect(() => {
    setDisplayedText('');
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText((prev) => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(timer);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [text, speed]);

  return <span>{displayedText}</span>;
}

interface DagItem {
  id: number;
  dag: string;
  datum: string;
  route: string;
  info: string;
  activiteit: string;
  coords: [number, number];
  highlights?: string[];
  ochtend: string;
  middag: string;
  avond: string;
  rexTip: string;
  overnachting: string;
}

export default function ReisplannerRexPage() {
  const [rexStep, setRexStep] = useState<'start' | 'interview' | 'thinking' | 'resultaat'>('start');
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [actieveRouteIndex, setActieveRouteIndex] = useState(0);
  const [selectedDagIndex, setSelectedDagIndex] = useState(0);
  const [showAccountModal, setShowAccountModal] = useState(false);

  // Persoonlijke gegevens & antwoorden
  const [gebruikerNaam, setGebruikerNaam] = useState('Familie');
  const [openBestemmingInput, setOpenBestemmingInput] = useState('');

  const [reisAntwoorden, setReisAntwoorden] = useState({
    bestemming: 'Noorwegen',
    gezelschap: 'Gezin',
    kinderen: '5-12 jaar',
    duur: '14 dagen',
    rijgedrag: 'Gemiddeld',
    belangrijk: ['Fjorden', 'Watervallen'],
    voertuig: 'Volkswagen Crafter'
  });

  const routesData = [
    {
      id: 1,
      titel: 'Fjorden & Rust',
      tag: '★ Meest gekozen',
      desc: 'Natuur, sfeervolle campings en ontspannen rijden.',
      highlightsCount: 8,
      km: '1.145 km',
      uren: '18 uur',
    },
    {
      id: 2,
      titel: 'Spectaculaire Fjorden',
      tag: 'Route 2',
      desc: 'Meer hoogtepunten, fjorden en iconische stops.',
      highlightsCount: 12,
      km: '1.320 km',
      uren: '21 uur',
    },
    {
      id: 3,
      titel: 'Gezinsvriendelijk',
      tag: 'Route 3',
      desc: 'Korte etappes, leuke stops en kindvriendelijke locaties.',
      highlightsCount: 10,
      km: '980 km',
      uren: '16 uur',
    }
  ];

  const dagplanning: DagItem[] = [
    { 
      id: 1,
      dag: 'Dag 1', 
      datum: 'Kristiansand → Evje', 
      route: 'Kristiansand → Evje', 
      info: '65 km • ± 1 uur rijden', 
      activiteit: 'Welkom op de bestemming',
      coords: [58.5833, 7.6167],
      highlights: ['Lokale Waterval', 'Natuurcamping'],
      ochtend: 'Na een ontspannen start kom je aan op jullie eerste bestemming. Je rijdt op je gemak de route op.',
      middag: 'Je rijdt door een prachtig landschap langs kabbelende riviertjes met mooie stops.',
      avond: 'Aankomst op de camping. Installeer het kamp en geniet van de rust.',
      rexTip: '💡 ReX Tip: Geniet van de eerste avond.',
      overnachting: 'Natuurcamping'
    },
    { 
      id: 2,
      dag: 'Dag 2', 
      datum: 'Verder op avontuur', 
      route: 'Verkenning & Vallei', 
      info: '90 km • ± 1.5 uur', 
      activiteit: 'Cultuur & Natuur',
      coords: [59.3500, 7.3333],
      highlights: ['Lokaal Museum'],
      ochtend: 'Vertrek richting het noorden door de groene vallei.',
      middag: 'Bezoek aan historische bezienswaardigheden en mooie uitzichtpunten.',
      avond: 'Overnachting aan een prachtig meer.',
      rexTip: '💡 ReX Tip: Maak foto\'s bij zonsondergang.',
      overnachting: 'Meer Camping'
    }
  ];

  const routePoints: [number, number][] = [
    [58.1599, 8.0182],
    ...dagplanning.map(d => d.coords)
  ];

  const huidigeDag = dagplanning[selectedDagIndex] || dagplanning[0];

  // --- STAP 1: START SCHERM ---
  if (rexStep === 'start') {
    return (
      <div className="min-h-screen bg-sand text-navy flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        <style jsx global>{`
          @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .font-handwriting { font-family: 'Caveat', cursive; }
          body { font-family: 'Plus Jakarta Sans', sans-serif; }
        `}</style>
        <div className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none" style={{ backgroundImage: `url('/homepage background.webp')` }} />

        <div className="max-w-xl w-full bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl p-8 border border-gray-100 text-center space-y-6 relative z-10">
          <div className="w-20 h-20 rounded-full bg-teal text-white flex items-center justify-center text-3xl mx-auto shadow-lg">
            🤖
          </div>
          <div className="space-y-3">
            <span className="bg-teal/10 text-teal text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">Reisplanner ReX</span>
            <h1 className="text-3xl font-extrabold text-navy font-heading">Hallo {gebruikerNaam}!</h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              Ik ben ReX, jouw persoonlijke reisasistent. Ik help je stap voor stap jouw ideale reis samen te stellen. Laten we beginnen!
            </p>
          </div>
          <div className="pt-2">
            <button 
              onClick={() => setRexStep('interview')}
              className="w-full bg-gold hover:bg-yellow-500 text-navy font-extrabold text-sm py-4 rounded-2xl shadow-lg transition transform hover:scale-[1.02] flex items-center justify-center space-x-2"
            >
              <span>Start gesprek met ReX</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- STAP 2: INTERVIEW ---
  if (rexStep === 'interview') {
    const nextQuestion = () => {
      if (currentQuestion < 6) {
        setCurrentQuestion(currentQuestion + 1);
      } else {
        setRexStep('thinking');
        setTimeout(() => {
          setRexStep('resultaat');
        }, 3000);
      }
    };

    return (
      <div className="min-h-screen bg-sand text-navy flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        <style jsx global>{`
          @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .font-handwriting { font-family: 'Caveat', cursive; }
          body { font-family: 'Plus Jakarta Sans', sans-serif; }
        `}</style>

        <div className="max-w-xl w-full bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl p-8 border border-gray-100 space-y-6 relative z-10">
          <div className="flex justify-between items-center border-b pb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-teal text-white flex items-center justify-center text-lg">🤖</div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">Stap 2 van 6</span>
                <h4 className="font-bold text-navy text-sm">ReX Interview (Vraag {currentQuestion}/6)</h4>
              </div>
            </div>
            <div className="w-24 bg-gray-100 h-2 rounded-full overflow-hidden">
              <div className="bg-teal h-full transition-all duration-300" style={{ width: `${(currentQuestion / 6) * 100}%` }} />
            </div>
          </div>

          {/* VRAAG 1: OPEN VRAAG MET PERSOONLIJKE REACTIE */}
          {currentQuestion === 1 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading">
                <TypeWriterText text="Waar wil je naartoe?" />
              </h3>
              <div className="space-y-3">
                <input 
                  type="text" 
                  value={openBestemmingInput}
                  onChange={(e) => setOpenBestemmingInput(e.target.value)}
                  placeholder="Bijv. Noorwegen, Alpen, Schotland..." 
                  className="w-full p-4 rounded-2xl border border-gray-200 focus:outline-none focus:border-teal text-xs text-navy font-medium shadow-sm"
                />
                <button 
                  onClick={() => {
                    if (openBestemmingInput.trim()) {
                      setReisAntwoorden({...reisAntwoorden, bestemming: openBestemmingInput.trim()});
                    }
                    nextQuestion();
                  }}
                  className="w-full bg-gold hover:bg-yellow-500 text-navy font-extrabold text-xs py-3.5 rounded-xl shadow transition flex items-center justify-center space-x-2"
                >
                  <span>Volgende stap →</span>
                </button>
              </div>
            </div>
          )}

          {/* VRAAG 2 */}
          {currentQuestion === 2 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading"><TypeWriterText text="Met hoeveel personen reis je?" /></h3>
              <div className="grid grid-cols-2 gap-3">
                {['👤 Alleen', '👫 Met z\'n tweeën', '👨‍👩‍👧 Gezin', '👥 Groep'].map((opt, idx) => (
                  <button key={idx} onClick={() => { setReisAntwoorden({...reisAntwoorden, gezelschap: opt}); nextQuestion(); }} className="p-4 rounded-2xl border border-gray-200 hover:border-teal hover:bg-teal/5 text-left font-bold text-xs text-navy transition shadow-sm flex items-center justify-between">
                    <span>{opt}</span><ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VRAAG 3 */}
          {currentQuestion === 3 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading"><TypeWriterText text="Hoeveel dagen wil je reizen?" /></h3>
              <div className="grid grid-cols-2 gap-3">
                {['Weekend', '1 week', '2 weken', '3 weken'].map((opt, idx) => (
                  <button key={idx} onClick={() => { setReisAntwoorden({...reisAntwoorden, duur: opt}); nextQuestion(); }} className="p-4 rounded-2xl border border-gray-200 hover:border-teal hover:bg-teal/5 text-left font-bold text-xs text-navy transition shadow-sm flex items-center justify-between">
                    <span>{opt}</span><ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VRAAG 4 */}
          {currentQuestion === 4 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading"><TypeWriterText text="Hoeveel wil je rijden?" /></h3>
              <div className="space-y-2">
                {['🚗 Veel rijden', '⚖️ Gemiddeld', '🧘 Rustig reizen'].map((val, idx) => (
                  <button key={idx} onClick={() => { setReisAntwoorden({...reisAntwoorden, rijgedrag: val}); nextQuestion(); }} className="w-full p-4 rounded-2xl border border-gray-200 hover:border-teal hover:bg-teal/5 text-left font-bold text-xs text-navy transition shadow-sm flex items-center justify-between">
                    <span>{val}</span><ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VRAAG 5 */}
          {currentQuestion === 5 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading"><TypeWriterText text="Heb je al een voertuig?" /></h3>
              <div className="grid grid-cols-2 gap-3">
                {['Eigen camper', 'Eigen caravan', 'Ik wil huren', 'Weet ik nog niet'].map((opt, idx) => (
                  <button key={idx} onClick={() => { setReisAntwoorden({...reisAntwoorden, voertuig: opt}); nextQuestion(); }} className="p-4 rounded-2xl border border-gray-200 hover:border-teal hover:bg-teal/5 text-left font-bold text-xs text-navy transition shadow-sm flex items-center justify-between">
                    <span>{opt}</span><ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VRAAG 6 */}
          {currentQuestion === 6 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-navy font-heading"><TypeWriterText text="Wat vind je belangrijk?" /></h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                {['Fjorden', 'Bergen', 'Watervallen', 'Cultuur', 'Wandelen', 'Kamperen'].map((item, idx) => (
                  <button key={idx} onClick={() => {
                    const exists = reisAntwoorden.belangrijk.includes(item);
                    const updated = exists ? reisAntwoorden.belangrijk.filter(i => i !== item) : [...reisAntwoorden.belangrijk, item];
                    setReisAntwoorden({...reisAntwoorden, belangrijk: updated});
                  }} className={`p-3 rounded-xl border text-left flex items-center justify-between transition ${reisAntwoorden.belangrijk.includes(item) ? 'bg-teal text-white border-teal' : 'bg-white border-gray-200 text-navy'}`}>
                    <span>{item}</span>{reisAntwoorden.belangrijk.includes(item) && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
              <button onClick={nextQuestion} className="w-full bg-gold hover:bg-yellow-500 text-navy font-extrabold text-xs py-3 rounded-xl shadow transition mt-2">
                Genereer routes →
              </button>
            </div>
          )}

        </div>
      </div>
    );
  }

  // --- STAP 3: RE-X DENKT NA ---
  if (rexStep === 'thinking') {
    return (
      <div className="min-h-screen bg-sand text-navy flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        <style jsx global>{`
          @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .font-handwriting { font-family: 'Caveat', cursive; }
          body { font-family: 'Plus Jakarta Sans', sans-serif; }
        `}</style>
        <div className="max-w-md w-full bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl p-8 border border-gray-100 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-teal text-white flex items-center justify-center text-3xl mx-auto shadow-lg animate-bounce">
            🤖
          </div>
          <div className="space-y-3">
            <h3 className="font-bold text-xl text-navy">ReX is aan het werk...</h3>
            <div className="space-y-1 text-xs text-gray-600 font-medium bg-sand/60 p-4 rounded-2xl">
              <p>✨ &quot;Ah, wat vet dat jullie naar {reisAntwoorden.bestemming} willen!&quot;</p>
              <p className="pt-1">🔍 &quot;Ik analyseer nu duizenden opties voor jullie reis van {reisAntwoorden.duur}.&quot;</p>
            </div>
          </div>
          <div className="flex justify-center pt-2">
            <Loader2 className="w-8 h-8 animate-spin text-teal" />
          </div>
        </div>
      </div>
    );
  }

  // --- STAP 4: RESULTAAT MET PERSOONLIJKE BANNER ---
  return (
    <div className="min-h-screen bg-sand text-navy flex font-sans relative">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
        .leaflet-container { z-index: 1 !important; }
        .leaflet-pane { z-index: 1 !important; }
        .leaflet-top, .leaflet-bottom { z-index: 2 !important; }
      `}</style>

      {/* Sidebar */}
      <aside className="w-48 bg-navy text-white hidden lg:flex flex-col justify-between shrink-0 border-r border-navy/25 z-30">
        <div>
          <div className="p-6 border-b border-white/10 flex flex-col items-center text-center space-y-2">
            <span className="font-extrabold text-sm tracking-tight">Road<span className="text-gold">X</span>plorer</span>
          </div>

          <nav className="p-3 space-y-2 text-xs font-medium">
            {[
              { label: 'Reisplanner ReX', icon: Compass, active: true },
              { label: 'Campings', icon: Tent },
              { label: 'Uitrusting', icon: Backpack },
              { label: 'Inspiratie', icon: Camera },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <a key={idx} href="#" className={`flex flex-col items-center justify-center p-3 rounded-2xl transition text-center space-y-1.5 ${item.active ? 'bg-teal/25 text-white font-bold border border-teal/40 shadow-sm' : 'text-gray-300 hover:bg-white/5 hover:text-white'}`}>
                  <Icon className={`w-5 h-5 ${item.active ? 'text-teal' : 'text-gray-400'}`} />
                  <span className="leading-tight">{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/10 text-center">
          <p className="font-handwriting text-gold text-lg tracking-wide rotate-[-3deg]">
            Good Trips <br />Happen Here ♡
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header */}
        <header className="bg-white/90 backdrop-blur-md border-b border-gray-100 sticky top-0 z-20 shadow-sm">
          <div className="w-full px-6 py-3 flex items-center justify-between">
            <div className="flex items-center space-x-6 text-sm font-medium">
              <span className="text-navy font-bold border-b-2 border-gold pb-1">Reisplanner ReX Resultaat</span>
            </div>

            <div className="flex items-center space-x-4 text-sm">
              <button 
                onClick={() => setShowAccountModal(true)}
                className="bg-gold hover:bg-yellow-500 text-navy font-extrabold text-xs px-4 py-2 rounded-xl shadow transition flex items-center space-x-1.5"
              >
                <Heart className="w-3.5 h-3.5 fill-navy" />
                <span>❤️ Route opslaan (Naar Mijn Reis)</span>
              </button>
            </div>
          </div>
        </header>

        <main className="p-6 md:p-8 space-y-6 w-full mx-auto relative z-10">
          
          {/* --- Persoonlijke ReX Banner --- */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b pb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-teal text-white flex items-center justify-center font-bold shadow">🤖</div>
                <div>
                  <h2 className="font-extrabold text-navy text-base">Ah, wat vet dat jullie naar {reisAntwoorden.bestemming} willen!</h2>
                  <p className="text-xs text-gray-500">ReX heeft 3 unieke routes voor jullie samengesteld. Vergelijk en kies je favoriet.</p>
                </div>
              </div>
              <button onClick={() => setRexStep('interview')} className="bg-sand text-navy font-bold text-xs px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-100 transition flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal" />
                <span>Pas voorkeuren aan</span>
              </button>
            </div>

            {/* 3 Route Selectie Kaarten */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {routesData.map((r, idx) => (
                <div 
                  key={r.id} 
                  onClick={() => setActieveRouteIndex(idx)}
                  className={`p-4 rounded-2xl border-2 transition cursor-pointer relative flex flex-col justify-between space-y-3 ${actieveRouteIndex === idx ? 'border-teal bg-teal/5 shadow-md' : 'border-gray-100 bg-sand/30 hover:border-gray-300'}`}
                >
                  {actieveRouteIndex === idx && (
                    <div className="absolute top-3 right-3 bg-teal text-white p-1 rounded-full"><Check className="w-3.5 h-3.5" /></div>
                  )}
                  <div>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${idx === 0 ? 'bg-teal/10 text-teal' : idx === 1 ? 'bg-blue-500/10 text-blue-600' : 'bg-amber-500/10 text-amber-600'}`}>
                      {r.tag}
                    </span>
                    <h3 className="font-bold text-sm text-navy mt-1">Route {r.id} – {r.titel}</h3>
                    <p className="text-[11px] text-gray-500 mt-0.5">{r.desc}</p>
                  </div>

                  <div className="flex justify-between text-[11px] text-gray-600 font-semibold border-t pt-2">
                    <span>⛰️ {r.highlightsCount} highlights</span>
                    <span>🚗 {r.km}</span>
                    <span>⏱️ {r.uren}</span>
                  </div>

                  <div className="text-center pt-1">
                    <span className={`text-xs font-bold ${actieveRouteIndex === idx ? 'text-teal underline' : 'text-gray-500'}`}>
                      {actieveRouteIndex === idx ? 'Actief geselecteerd' : 'Bekijk deze route'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* --- Midden: Actieve Route Dashboard --- */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            <div className="lg:col-span-3 bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                <div>
                  <h3 className="font-bold text-sm text-navy">Route {actieveRouteIndex + 1} - {routesData[actieveRouteIndex].titel}</h3>
                  <p className="text-[10px] text-teal font-semibold">Jouw persoonlijke reisplan</p>
                </div>
              </div>

              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {dagplanning.map((item, idx) => (
                  <div 
                    key={item.id} 
                    onClick={() => setSelectedDagIndex(idx)}
                    className={`p-3 rounded-xl transition text-xs cursor-pointer border ${selectedDagIndex === idx ? 'bg-teal/10 border-teal font-bold text-navy' : 'bg-sand/40 border-transparent hover:bg-sand text-gray-700'}`}
                  >
                    <div className="flex justify-between items-center">
                      <span>{item.dag}</span>
                      <span className="text-[10px] text-gray-500">{item.info.split('•')[0]}</span>
                    </div>
                    <div className="text-gray-500 font-normal text-[11px] mt-0.5 truncate">{item.route}</div>
                  </div>
                ))}
              </div>

              <button onClick={() => alert('Extra dag toegevoegd!')} className="w-full bg-sand hover:bg-gray-200 text-navy text-xs font-bold py-2.5 rounded-xl transition flex items-center justify-center space-x-1 border border-gray-200">
                <Plus className="w-3.5 h-3.5" />
                <span>Dag toevoegen</span>
              </button>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3 relative z-0">
              <InteractiveMap routePoints={routePoints} />
            </div>

            <div className="lg:col-span-4 bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                <h4 className="font-bold text-sm text-navy">Bezienswaardigheden</h4>
                <span className="text-[10px] text-teal font-bold cursor-pointer">Alles</span>
              </div>

              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 text-xs">
                {[
                  { titel: 'Låtefossen', type: 'Waterval', active: true },
                  { titel: 'Preikestolen', type: 'Uitzichtpunt', active: false },
                  { titel: 'Langfoss', type: 'Waterval', active: true },
                  { titel: 'Trolltunga', type: 'Wandelbestemming', active: false }
                ].map((bz, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-sand/30 hover:bg-sand transition">
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" defaultChecked={bz.active} className="rounded text-teal focus:ring-teal" />
                      <div>
                        <span className="font-bold text-navy block text-[11px]">{bz.titel}</span>
                        <span className="text-[10px] text-gray-500">{bz.type}</span>
                      </div>
                    </div>
                    <button onClick={() => alert(`"${bz.titel}" toegevoegd!`)} className="w-6 h-6 rounded-full bg-teal text-white flex items-center justify-center font-bold text-xs shadow-sm">
                      +
                    </button>
                  </div>
                ))}
              </div>

              <button onClick={() => alert('Route opnieuw berekend!')} className="w-full bg-navy hover:bg-navy/90 text-white font-bold text-xs py-2.5 rounded-xl shadow transition">
                Route opnieuw berekenen
              </button>
            </div>

          </div>

          {/* --- Onderkant: Gedetailleerde Dagkaart --- */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <span className="bg-teal text-white font-extrabold text-[10px] px-2.5 py-1 rounded-md uppercase">
                  {huidigeDag.dag} – {huidigeDag.activiteit}
                </span>
                <h3 className="font-extrabold text-xl text-navy mt-1.5">{huidigeDag.route} ({huidigeDag.info})</h3>
              </div>
              <div className="flex items-center space-x-2">
                <button 
                  disabled={selectedDagIndex === 0}
                  onClick={() => setSelectedDagIndex(selectedDagIndex - 1)}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  &larr; Vorige dag
                </button>
                <button 
                  disabled={selectedDagIndex === dagplanning.length - 1}
                  onClick={() => setSelectedDagIndex(selectedDagIndex + 1)}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  Volgende dag &rarr;
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4 text-xs">
                <div className="bg-sand/40 p-4 rounded-2xl border border-gray-100 space-y-1.5">
                  <span className="font-bold text-navy flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Ochtend – Start</span>
                  </span>
                  <p className="text-gray-600 leading-relaxed">{huidigeDag.ochtend}</p>
                </div>

                <div className="bg-sand/40 p-4 rounded-2xl border border-gray-100 space-y-1.5">
                  <span className="font-bold text-navy flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    <span>Middag – Onderweg genieten</span>
                  </span>
                  <p className="text-gray-600 leading-relaxed">{huidigeDag.middag}</p>
                </div>

                <div className="bg-sand/40 p-4 rounded-2xl border border-gray-100 space-y-1.5">
                  <span className="font-bold text-navy flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>Avond – Overnachting</span>
                  </span>
                  <p className="text-gray-600 leading-relaxed">{huidigeDag.avond}</p>
                </div>
              </div>

              <div className="bg-sand/30 rounded-2xl p-4 border border-gray-100 flex flex-col justify-between space-y-4">
                <div className="h-48 rounded-xl overflow-hidden shadow-inner">
                  <InteractiveMap routePoints={[routePoints[0], routePoints[selectedDagIndex + 1] || routePoints[0]]} />
                </div>
                <div className="flex justify-between items-center text-xs font-bold text-navy">
                  <span>🚗 {huidigeDag.info}</span>
                  <span>⛰️ {huidigeDag.highlights?.length || 2} highlights</span>
                </div>
              </div>
            </div>
          </div>

          {/* --- Onderste Vaste Actiebalk --- */}
          <div className="bg-white rounded-3xl p-4 shadow-lg border border-gray-100 flex flex-wrap justify-between items-center gap-3">
            <button 
              onClick={() => setShowAccountModal(true)}
              className="flex-1 bg-gold hover:bg-yellow-500 text-navy font-bold text-xs py-3 px-4 rounded-xl shadow transition flex items-center justify-center space-x-2"
            >
              <Heart className="w-4 h-4 fill-navy" />
              <span>Route opslaan</span>
            </button>

            <button onClick={() => alert('PDF wordt gedownload...')} className="flex-1 bg-gray-100 hover:bg-gray-200 text-navy font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center space-x-2">
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>

            <button onClick={() => alert('Link gekopieerd!')} className="flex-1 bg-gray-100 hover:bg-gray-200 text-navy font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center space-x-2">
              <Share2 className="w-4 h-4" />
              <span>Delen</span>
            </button>

            <button onClick={() => window.open('https://maps.google.com', '_blank')} className="flex-1 bg-navy text-white hover:bg-navy/90 font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center space-x-2">
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button onClick={() => alert('AI optimalisatie gestart!')} className="flex-1 bg-teal hover:bg-teal/90 text-white font-bold text-xs py-3 px-4 rounded-xl shadow transition flex items-center justify-center space-x-2">
              <Sparkles className="w-4 h-4" />
              <span>AI optimaliseren</span>
            </button>
          </div>

        </main>
      </div>

      {/* ACCOUNT MODAL */}
      {showAccountModal && (
        <div className="fixed inset-0 z-[100000] bg-navy/70 backdrop-blur-sm flex justify-center items-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5 relative">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center space-x-2">
                <Heart className="w-5 h-5 text-gold fill-gold" />
                <h3 className="font-bold text-lg text-navy">Bewaar jouw reis achter jouw account</h3>
              </div>
              <button onClick={() => setShowAccountModal(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <p className="text-xs text-gray-600">
              Maak een gratis account aan of log in om deze route permanent op te slaan onder <strong>&quot;Mijn Reis&quot;</strong>.
            </p>

            <div className="space-y-3 text-xs">
              <input type="email" placeholder="Jouw e-mailadres" className="w-full p-3 rounded-xl border border-gray-200 focus:outline-none focus:border-teal" />
              <input type="password" placeholder="Wachtwoord" className="w-full p-3 rounded-xl border border-gray-200 focus:outline-none focus:border-teal" />
              
              <button 
                onClick={() => {
                  alert('🎉 Account gekoppeld! Jouw reis is nu opgeslagen onder "Mijn Reis".');
                  setShowAccountModal(false);
                }}
                className="w-full bg-gold hover:bg-yellow-500 text-navy font-bold py-3 rounded-xl shadow transition"
              >
                Inloggen / Account aanmaken
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}