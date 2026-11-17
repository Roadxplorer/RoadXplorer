'use client';

import React, { useState } from 'react';
import { 
  Sparkles, 
  MapPin, 
  Calendar, 
  Van, 
  Tent, 
  Backpack, 
  Check, 
  Plus, 
  ArrowRight, 
  Sun, 
  FileText, 
  Settings, 
  Heart,
  Share2,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  X,
  CreditCard,
  FileCheck,
  Camera,
  Layers
} from 'lucide-react';
import InteractieveKaart from './interactievekaart';

interface ReisDashboardProps {
  profiel?: any;
  setProfiel?: React.Dispatch<React.SetStateAction<any>>;
  setStap?: (stap: any) => void;
  displayVertrek?: string;
  displayBestemming?: string;
  getGekozenVoertuigLabel?: () => string;
  voegDagToe?: () => void;
  verwijderDag?: (idx: number) => void;
  setActieveDagDetail?: (dag: any) => void;
  genereerVolledigeDagPlanning?: () => Promise<void>;
}

// Fallback demo etappes conform de screenshot van Noorwegen
const DEFAULT_ETAPPES = [
  { dagNr: 'Dag 1', datum: 'do 14 aug', titel: 'Utrecht → Hirtshals', rijAfstandKm: 780, rijUren: 9, startpunt: 'Utrecht', eindpunt: 'Hirtshals', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 2', datum: 'vr 15 aug', titel: 'Hirtshals → Kristiansand', rijAfstandKm: 200, rijUren: 3, startpunt: 'Hirtshals', eindpunt: 'Kristiansand', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 3', datum: 'za 16 aug', titel: 'Kristiansand → Evje', rijAfstandKm: 120, rijUren: 2, startpunt: 'Kristiansand', eindpunt: 'Evje', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 4', datum: 'zo 17 aug', titel: 'Evje → Lysebotn', rijAfstandKm: 210, rijUren: 4, startpunt: 'Evje', eindpunt: 'Lysebotn', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 5', datum: 'ma 18 aug', titel: 'Lysebotn → Preikestolen', rijAfstandKm: 80, rijUren: 2, startpunt: 'Lysebotn', eindpunt: 'Preikestolen', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 6', datum: 'di 19 aug', titel: 'Preikestolen → Stavanger', rijAfstandKm: 40, rijUren: 1, startpunt: 'Preikestolen', eindpunt: 'Stavanger', foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=200&q=80' },
  { dagNr: 'Dag 7', datum: 'wo 20 aug', titel: 'Stavanger → Bergen', rijAfstandKm: 160, rijUren: 3, startpunt: 'Stavanger', eindpunt: 'Bergen', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=200&q=80' },
];

export default function ReisDashboard({
  profiel = {},
  setProfiel,
  setStap,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  setActieveDagDetail,
  genereerVolledigeDagPlanning,
}: ReisDashboardProps) {
  const [actieveDagIndex, setActieveDagIndex] = useState(2); // Standaard Dag 3 geselecteerd zoals in de afbeelding
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showRexTipModal, setShowRexTipModal] = useState<string | null>(null);

  // Veilige afgeleide waarden
  const bestemming = displayBestemming || profiel?.bestemming || 'Noorwegen';
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Utrecht';
  const startDatum = profiel?.startDatum || '14 aug';
  const eindDatum = profiel?.eindDatum || '5 sep 2026';
  const totaalDagen = profiel?.totaalNachten ? profiel.totaalNachten : 22;
  const username = profiel?.username || 'Familie';
  
  const voertuigNaam = getGekozenVoertuigLabel 
    ? getGekozenVoertuigLabel() 
    : profiel?.gekozenHuurVoertuig?.title || profiel?.autoMerkModel || 'Volkswagen Crafter';

  // Dagplanning lijst
  const dagLijst = (profiel?.dagPlanningsLijst && profiel.dagPlanningsLijst.length > 0)
    ? profiel.dagPlanningsLijst
    : DEFAULT_ETAPPES;

  const campingsCount = dagLijst.filter((d: any) => d.acsiCamping || d.camping || d.overnachting).length || 8;

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: `Mijn Reis naar ${bestemming}`,
        text: `Bekijk mijn camper roadtrip naar ${bestemming}!`,
        url: window.location.href,
      }).catch(() => {});
    } else if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const voegNotitieToe = () => {
    const n = prompt('Voeg een persoonlijke notitie toe voor jouw reis:');
    if (n && setProfiel) {
      setProfiel((prev: any) => ({
        ...prev,
        notities: (prev?.notities ? prev.notities + '\n' : '') + `• ${n}`,
      }));
    }
  };

  return (
    <div className="w-full space-y-5 animate-fadeIn">
      
      {/* 1. HERO BANNER MET FOTO EN TITEL */}
      <div className="relative rounded-3xl overflow-hidden shadow-md bg-[#0F2A33] text-white p-6 sm:p-8 min-h-[190px] flex flex-col justify-between border border-white/10">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-60" 
          style={{ backgroundImage: `url('/homepage background.webp')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E2931]/95 via-[#0E2931]/75 to-transparent" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <span className="font-handwriting text-lg text-amber-300 block -mb-1 drop-shadow-sm">Mijn.</span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white drop-shadow">Mijn Reis</h1>
            <p className="text-xs sm:text-sm font-semibold text-gray-100 mt-0.5">Alles op één plek. Van droom tot avontuur.</p>
            <p className="text-[11px] sm:text-xs text-gray-300 max-w-xl">
              Hier vind je al je plannen, boekingen en inspiratie voor een onvergetelijke reis.
            </p>
          </div>

          <div className="flex flex-col md:items-end justify-between gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <p className="font-handwriting text-xl sm:text-2xl text-white/95 leading-tight drop-shadow">
                Nieuwe wegen<br />Grotere verhalen ♡
              </p>
            </div>
            
            <button 
              onClick={handleShare}
              className="bg-black/35 hover:bg-black/55 text-white font-bold px-4 py-2 rounded-xl text-xs backdrop-blur-md border border-white/20 transition flex items-center gap-2 self-start md:self-end shadow-md cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Reis delen</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. TOP 5 SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        
        {/* Card 1: Reis naar ... */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img 
            src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80" 
            alt={bestemming}
            className="w-13 h-13 rounded-xl object-cover shrink-0 shadow-xs"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Reis naar</p>
            <h3 className="font-extrabold text-xs sm:text-sm text-[#0B2735] truncate">{bestemming}</h3>
            <p className="text-[11px] text-gray-500 truncate">{startDatum} - {eindDatum}</p>
            <p className="text-[10px] text-gray-400 font-medium">{totaalDagen} dagen</p>
          </div>
        </div>

        {/* Card 2: Voertuig */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img 
            src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=200&q=80" 
            alt="Voertuig"
            className="w-13 h-13 rounded-xl object-cover shrink-0 shadow-xs"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Voertuig</p>
            <h3 className="font-extrabold text-xs sm:text-sm text-[#0B2735] truncate">{voertuigNaam}</h3>
            <p className="text-[11px] text-gray-500 truncate">Van {startDatum} - {eindDatum}</p>
            <button 
              onClick={() => setStap?.('voertuig_keuze')} 
              className="text-[10px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 pt-0.5 cursor-pointer"
            >
              Bekijk voertuig &rarr;
            </button>
          </div>
        </div>

        {/* Card 3: Campings */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img 
            src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=200&q=80" 
            alt="Campings"
            className="w-13 h-13 rounded-xl object-cover shrink-0 shadow-xs"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Campings</p>
            <h3 className="font-extrabold text-xs sm:text-sm text-[#0B2735]">{campingsCount} campings</h3>
            <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">Geselecteerd</p>
            <button 
              onClick={() => setStap?.('overzicht_afronding')} 
              className="text-[10px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 pt-0.5 cursor-pointer"
            >
              Bekijk campings &rarr;
            </button>
          </div>
        </div>

        {/* Card 4: Uitrusting */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img 
            src="https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=200&q=80" 
            alt="Uitrusting"
            className="w-13 h-13 rounded-xl object-cover shrink-0 shadow-xs"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Uitrusting</p>
            <h3 className="font-extrabold text-xs sm:text-sm text-[#0B2735] truncate">Pakket B - Gezin</h3>
            <p className="text-[11px] text-emerald-600 font-semibold">Gereserveerd</p>
            <button 
              onClick={() => setStap?.('overzicht_afronding')} 
              className="text-[10px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 pt-0.5 cursor-pointer"
            >
              Bekijk uitrusting &rarr;
            </button>
          </div>
        </div>

        {/* Card 5: Reis gereed (Progress & Checklist) */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 transform -rotate-90">
              <circle cx="24" cy="24" r="19" stroke="#E5E7EB" strokeWidth="3.5" fill="transparent" />
              <circle
                cx="24"
                cy="24"
                r="19"
                stroke="#0B7A7B"
                strokeWidth="3.5"
                strokeDasharray={2 * Math.PI * 19}
                strokeDashoffset={2 * Math.PI * 19 * (1 - 0.78)}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <span className="absolute font-black text-[11px] text-[#0B2735]">78%</span>
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-extrabold text-xs text-[#0B2735] mb-1">Reis gereed</h4>
            <div className="text-[9px] space-y-0.5 text-gray-600 leading-tight">
              <p className="text-emerald-700 flex items-center gap-1 font-semibold">✓ Voertuig geregeld</p>
              <p className="text-emerald-700 flex items-center gap-1 font-semibold">✓ Route gepland</p>
              <p className="text-emerald-700 flex items-center gap-1 font-semibold">✓ Campings geselecteerd</p>
              <p className="text-emerald-700 flex items-center gap-1 font-semibold">✓ Uitrusting geregeld</p>
              <p className="text-gray-400 flex items-center gap-1">○ Nog 2 open actiepunten</p>
            </div>
            <button 
              onClick={() => setShowChecklistModal(true)} 
              className="text-[9px] font-bold text-[#0B7A7B] hover:underline pt-0.5 block cursor-pointer"
            >
              Bekijk checklist &rarr;
            </button>
          </div>
        </div>

      </div>

      {/* 3. DRIEKOLOMS MIDDEN SECTIE: DAGPLANNING | KAART | REX & WIDGETS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        
        {/* KOLOM 1: DAGPLANNING (lg:col-span-3) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-gray-150 pb-2.5">
            <h3 className="font-extrabold text-sm text-[#0B2735]">Dagplanning</h3>
            <button 
              onClick={voegDagToe}
              className="w-6 h-6 rounded-full bg-[#0B7A7B]/10 hover:bg-[#0B7A7B]/20 text-[#0B7A7B] flex items-center justify-center font-bold text-xs transition cursor-pointer"
              title="Dag toevoegen"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Verticale Timeline met etappes */}
          <div className="space-y-1 relative pr-0.5 max-h-[460px] overflow-y-auto">
            {dagLijst.map((dag: any, index: number) => {
              const isSelected = actieveDagIndex === index;
              const dagLabel = dag.dagNr || `Dag ${index + 1}`;
              const datumStr = dag.datum || (index === 0 ? 'do 14 aug' : index === 1 ? 'vr 15 aug' : index === 2 ? 'za 16 aug' : `${index + 14} aug`);
              const imgUrl = dag.foto || dag.afbeelding || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=150&q=80';
              const routeTitel = dag.titel || (dag.startpunt && dag.eindpunt ? `${dag.startpunt} → ${dag.eindpunt}` : `Etappe ${index + 1}`);
              const km = dag.rijAfstandKm || 150;
              const uren = dag.rijUren || 2;

              return (
                <div 
                  key={index}
                  onClick={() => {
                    setActieveDagIndex(index);
                    setActieveDagDetail?.(dag);
                  }}
                  className={`flex items-start gap-2.5 p-2 rounded-2xl cursor-pointer transition text-left relative ${
                    isSelected 
                      ? 'bg-[#EEF5F7] border border-[#CDE1E7] shadow-xs' 
                      : 'hover:bg-gray-50 border border-transparent'
                  }`}
                >
                  {/* Timeline indicator bolletje */}
                  <div className="flex flex-col items-center shrink-0 mt-1">
                    <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 ${
                      isSelected 
                        ? 'border-[#0B7A7B] bg-white ring-2 ring-[#0B7A7B]/20' 
                        : 'border-gray-300 bg-white'
                    }`}>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A7B]"></span>}
                    </span>
                    {index < dagLijst.length - 1 && (
                      <span className="w-0.5 h-8 bg-gray-200 mt-1"></span>
                    )}
                  </div>

                  {/* Dag thumbnail */}
                  <img 
                    src={imgUrl} 
                    alt={dagLabel}
                    className="w-10 h-10 rounded-xl object-cover shrink-0 shadow-2xs mt-0.5"
                    onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                  />

                  {/* Tekst info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-gray-500 font-semibold">
                      <span className="text-[#0B2735] font-extrabold">{dagLabel}</span>
                      <span>•</span>
                      <span>{datumStr}</span>
                    </div>
                    <p className="font-extrabold text-[11px] text-[#0B2735] truncate mt-0.5 leading-tight">
                      {routeTitel}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {km} km • ± {uren} uur
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <button 
            onClick={() => setStap?.('overzicht_afronding')}
            className="w-full bg-[#0B2735] hover:bg-[#0B7A7B] text-white font-extrabold py-2.5 rounded-xl text-xs shadow-sm transition text-center block cursor-pointer"
          >
            Volledige dagplanning &rarr;
          </button>
        </div>

        {/* KOLOM 2: INTERACTIEVE KAART (lg:col-span-6) */}
        <div className="lg:col-span-6">
          <InteractieveKaart 
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijst}
            bezienswaardigheden={profiel?.interessanteBezienswaardighedenKaart || []}
            variant="dashboard"
          />
        </div>

        {/* KOLOM 3: REX ASSISTENT & AUXILIARY WIDGETS (lg:col-span-3) */}
        <div className="lg:col-span-3 space-y-3.5">
          
          {/* ReX Widget */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-150 pb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0B7A7B] to-teal-400 text-white flex items-center justify-center text-sm shadow-xs font-black">
                  🤖
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-[#0B2735]">ReX</h4>
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[9px] text-gray-400 font-semibold">Online</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Speech bubble */}
            <div className="bg-[#EEF5F7] p-2.5 rounded-2xl text-[11px] text-[#0B2735] leading-relaxed border border-[#D5E6EB]">
              <p>
                Hoi {username}! 👋 Jullie reis ziet er geweldig uit! Wil je nog iets aanpassen of heb je tips nodig voor leuke stops met de kinderen?
              </p>
            </div>

            {/* 4 Quick Actions (2x2 Grid) */}
            <div className="grid grid-cols-2 gap-1.5">
              <button 
                onClick={() => setStap?.('tempo_budget')} 
                className="bg-gray-50 hover:bg-gray-100 text-[#0B2735] text-[10px] font-bold py-2 px-2 rounded-xl transition border border-gray-200 text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>⚙️ Pas route aan</span>
              </button>
              <button 
                onClick={() => setShowRexTipModal('highlight')} 
                className="bg-gray-50 hover:bg-gray-100 text-[#0B2735] text-[10px] font-bold py-2 px-2 rounded-xl transition border border-gray-200 text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>⭐ Voeg highlight toe</span>
              </button>
              <button 
                onClick={() => setShowRexTipModal('campings')} 
                className="bg-gray-50 hover:bg-gray-100 text-[#0B2735] text-[10px] font-bold py-2 px-2 rounded-xl transition border border-gray-200 text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>⛺ Zoek campings</span>
              </button>
              <button 
                onClick={() => setShowRexTipModal('dagtips')} 
                className="bg-gray-50 hover:bg-gray-100 text-[#0B2735] text-[10px] font-bold py-2 px-2 rounded-xl transition border border-gray-200 text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>💡 Aanbevelingen</span>
              </button>
            </div>
          </div>

          {/* Weer op je bestemming widget */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Weer op je bestemming</p>
              <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{bestemming}</h4>
              <p className="text-[11px] text-amber-600 font-bold mt-0.5">☀️ Zonnig</p>
              <button 
                onClick={() => alert(`Het weerbericht voor ${bestemming}: De komende 7 dagen stabiel lenteweer met zon en temperaturen tussen 18°C en 23°C.`)}
                className="text-[10px] font-bold text-[#0B7A7B] hover:underline block mt-0.5 cursor-pointer"
              >
                Bekijk weersverwachting &rarr;
              </button>
            </div>
            
            <div className="text-right shrink-0 flex items-center gap-2">
              <div>
                <p className="text-xl font-black text-[#0B2735] leading-none">22°C</p>
                <p className="text-[9px] text-gray-400 font-medium mt-0.5">↑ 24° ↓ 14°</p>
              </div>
              <img 
                src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=120&q=80" 
                alt="Weer"
                className="w-11 h-11 rounded-xl object-cover shadow-2xs"
                onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
              />
            </div>
          </div>

          {/* Notities widget */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-3.5 space-y-2">
            <div className="flex items-center justify-between border-b border-gray-150 pb-1.5">
              <div>
                <span className="text-xs font-extrabold text-[#0B2735] block">Notities</span>
                <span className="text-[9px] text-gray-400">Persoonlijke notities voor je reis.</span>
              </div>
              <button 
                onClick={voegNotitieToe} 
                className="text-[10px] font-bold text-[#0B7A7B] hover:bg-teal-50 px-2 py-0.5 rounded-full border border-[#0B7A7B]/30 transition cursor-pointer"
              >
                Notitie toevoegen +
              </button>
            </div>
            <div className="text-[11px] text-gray-600 space-y-0.5">
              <p className="font-bold text-gray-800 text-[10px]">Niet vergeten:</p>
              <p className="text-gray-600">• Paspoorten</p>
              <p className="text-gray-600">• Deryan tentjes voor Noé &amp; Senn</p>
              <p className="text-gray-600">• Hond Balou - dierenpaspoort</p>
              <p className="text-gray-600">• Campingcard ACSI</p>
              <p className="text-gray-600">• GoPro + opladers</p>
              {profiel?.notities && (
                <div className="pt-1 border-t border-gray-100 text-[#0B7A7B] font-semibold whitespace-pre-line text-[10px]">
                  {profiel.notities}
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* 4. ONDERSTE RIJ: 7 KAARTEN / ACTIEMODULES CONFORM DE AFBEELDING */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mt-4">
        
        {/* Module 1: Snelle Acties / Checklist status */}
        <div className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <h5 className="font-extrabold text-[11px] text-[#0B2735] mb-1.5">Snelle Acties</h5>
            <div className="space-y-1 text-[10px] text-gray-600">
              <p className="flex items-center gap-1.5 text-emerald-700 font-semibold"><span>✓</span> Reisvoorbereiding</p>
              <p className="flex items-center gap-1.5 text-emerald-700 font-semibold"><span>✓</span> Route gepland</p>
              <p className="flex items-center gap-1.5 text-[#0B7A7B]"><span>⛺</span> Campings geselecteerd</p>
              <p className="flex items-center gap-1.5 text-blue-600"><span>🎒</span> Uitrusting gekozen</p>
              <p className="flex items-center gap-1.5 text-gray-600"><span>💳</span> Betaling gereed</p>
              <p className="flex items-center gap-1.5 text-gray-500"><span>📄</span> Camping bevestiging</p>
              <p className="flex items-center gap-1.5 text-gray-500"><span>📑</span> Boekingen</p>
            </div>
          </div>
        </div>

        {/* Module 2: Mijn voertuig */}
        <div 
          onClick={() => setStap?.('voertuig_keuze')}
          className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs hover:border-[#0B7A7B] transition cursor-pointer flex flex-col justify-between group"
        >
          <img 
            src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=300&q=80" 
            alt="Mijn voertuig"
            className="w-full h-20 rounded-xl object-cover shadow-2xs mb-2"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div>
            <h5 className="font-extrabold text-xs text-[#0B2735] group-hover:text-[#0B7A7B] transition">Mijn voertuig</h5>
            <p className="text-[10px] text-gray-600 truncate">{voertuigNaam}</p>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
              <span>{startDatum} - {eindDatum}</span>
              <span className="text-[#0B7A7B] font-bold group-hover:translate-x-0.5 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Module 3: Mijn campings */}
        <div 
          onClick={() => setStap?.('overzicht_afronding')}
          className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs hover:border-[#0B7A7B] transition cursor-pointer flex flex-col justify-between group"
        >
          <img 
            src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=300&q=80" 
            alt="Mijn campings"
            className="w-full h-20 rounded-xl object-cover shadow-2xs mb-2"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div>
            <h5 className="font-extrabold text-xs text-[#0B2735] group-hover:text-[#0B7A7B] transition">Mijn campings ({campingsCount})</h5>
            <p className="text-[10px] text-gray-600">Bekijk en beheer</p>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
              <span>ACSI Geverifieerd</span>
              <span className="text-[#0B7A7B] font-bold group-hover:translate-x-0.5 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Module 4: Mijn uitrusting */}
        <div 
          onClick={() => setStap?.('overzicht_afronding')}
          className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs hover:border-[#0B7A7B] transition cursor-pointer flex flex-col justify-between group"
        >
          <img 
            src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=300&q=80" 
            alt="Mijn uitrusting"
            className="w-full h-20 rounded-xl object-cover shadow-2xs mb-2"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div>
            <h5 className="font-extrabold text-xs text-[#0B2735] group-hover:text-[#0B7A7B] transition">Mijn uitrusting</h5>
            <p className="text-[10px] text-gray-600">Pakket B - Gezin</p>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
              <span>Compleet</span>
              <span className="text-[#0B7A7B] font-bold group-hover:translate-x-0.5 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Module 5: Mijn boekingen */}
        <div 
          onClick={() => alert('Hier openen jouw actieve camper- en campingboekingen!')}
          className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs hover:border-[#0B7A7B] transition cursor-pointer flex flex-col justify-between group"
        >
          <img 
            src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=300&q=80" 
            alt="Mijn boekingen"
            className="w-full h-20 rounded-xl object-cover shadow-2xs mb-2"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div>
            <h5 className="font-extrabold text-xs text-[#0B2735] group-hover:text-[#0B7A7B] transition">Mijn boekingen</h5>
            <p className="text-[10px] text-gray-600">Alles op een rij</p>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
              <span>Status: Bevestigd</span>
              <span className="text-[#0B7A7B] font-bold group-hover:translate-x-0.5 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Module 6: Mijn reisverhaal */}
        <div 
          onClick={() => alert('Jouw persoonlijke reisdagboek en foto-album!')}
          className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs hover:border-[#0B7A7B] transition cursor-pointer flex flex-col justify-between group"
        >
          <img 
            src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=300&q=80" 
            alt="Mijn reisverhaal"
            className="w-full h-20 rounded-xl object-cover shadow-2xs mb-2"
            onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
          />
          <div>
            <h5 className="font-extrabold text-xs text-[#0B2735] group-hover:text-[#0B7A7B] transition">Mijn reisverhaal</h5>
            <p className="text-[10px] text-gray-600">Documenteer je avontuur</p>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
              <span>0 verhalen</span>
              <span className="text-[#0B7A7B] font-bold group-hover:translate-x-0.5 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Module 7: Promo / CTA Banner */}
        <div className="relative rounded-2xl overflow-hidden shadow-xs border border-white/10 p-3 flex flex-col justify-between text-white min-h-[140px]">
          <div 
            className="absolute inset-0 bg-cover bg-center" 
            style={{ backgroundImage: `url('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=80')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
          
          <div className="relative z-10 pt-1">
            <p className="font-handwriting text-base sm:text-lg text-white leading-tight drop-shadow">
              Elke kilometer<br />een herinnering ♡
            </p>
          </div>

          <div className="relative z-10 mt-3">
            <button 
              onClick={() => alert('Start je reisverhaal: upload foto’s en schrijf belevenissen per dag!')}
              className="w-full bg-[#D6A23A] hover:bg-yellow-500 text-[#0B2735] font-black text-[10px] py-1.5 px-2 rounded-lg shadow-md transition text-center cursor-pointer"
            >
              Start je reisverhaal &rarr;
            </button>
          </div>
        </div>

      </div>

      {/* CHECKLIST MODAL */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-150 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-gray-150 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">✓</span>
                <div>
                  <h3 className="font-extrabold text-base text-[#0B2735]">Reis Checklist</h3>
                  <p className="text-xs text-gray-400">78% van je reis is compleet</p>
                </div>
              </div>
              <button 
                onClick={() => setShowChecklistModal(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2"><Check className="w-4 h-4" /> Voertuig geselecteerd</span>
                <span className="text-[10px] uppercase font-extrabold">Klaar</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2"><Check className="w-4 h-4" /> Route en dagplanning gepland</span>
                <span className="text-[10px] uppercase font-extrabold">Klaar</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2"><Check className="w-4 h-4" /> ACSI Campings geselecteerd</span>
                <span className="text-[10px] uppercase font-extrabold">Klaar</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2"><Check className="w-4 h-4" /> Uitrusting gereserveerd</span>
                <span className="text-[10px] uppercase font-extrabold">Klaar</span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2">○ Borg &amp; betaling autoriseren</span>
                <span className="text-[10px] uppercase font-extrabold bg-amber-200 px-2 py-0.5 rounded-full">Open</span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2">○ Paklijst controleren &amp; printen</span>
                <span className="text-[10px] uppercase font-extrabold bg-amber-200 px-2 py-0.5 rounded-full">Open</span>
              </div>
            </div>

            <button 
              onClick={() => setShowChecklistModal(false)}
              className="w-full bg-[#0B2735] hover:bg-[#0B7A7B] text-white font-extrabold py-3 rounded-xl text-xs transition cursor-pointer"
            >
              Sluiten
            </button>
          </div>
        </div>
      )}

      {/* REX TIP MODAL */}
      {showRexTipModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-150 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-gray-150 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm">🤖</span>
                <div>
                  <h3 className="font-extrabold text-base text-[#0B2735]">ReX Reis-Assistent</h3>
                  <p className="text-xs text-gray-400">Jouw AI roadtrip specialist</p>
                </div>
              </div>
              <button 
                onClick={() => setShowRexTipModal(null)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-[#0B2735] space-y-2">
              {showRexTipModal === 'highlight' && (
                <p>
                  ⭐ <strong>Top tip voor {bestemming}:</strong> Bezoek zeker de Låtefossen tweelingwaterval langs weg 13 en plan de Preikestolen hike vroeg in de ochtend voor de mooiste rust en zonsopkomst!
                </p>
              )}
              {showRexTipModal === 'campings' && (
                <p>
                  ⛺ <strong>Camping tip:</strong> De ACSI-campings langs deze fjord-route zijn prachtig gelegen aan het water. In het hoogseizoen is reserveren bij Lysebotn en Flåm aan te raden!
                </p>
              )}
              {showRexTipModal === 'dagtips' && (
                <p>
                  💡 <strong>Aanbeveling voor vandaag:</strong> Neem een picknick mee naar de top van de waterval en tank voor vertrek in Kristiansand, waar de brandstofprijzen gunstiger zijn.
                </p>
              )}
            </div>

            <button 
              onClick={() => setShowRexTipModal(null)}
              className="w-full bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold py-3 rounded-xl text-xs transition cursor-pointer"
            >
              Begrepen, dankjewel ReX!
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
