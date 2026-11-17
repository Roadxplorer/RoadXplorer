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
  Layers,
  Star,
  Navigation,
  Clock,
  Car,
  Filter,
  CheckCheck
} from 'lucide-react';
import InteractieveKaart from './interactievekaart';
import DagDetailModal from './dagdetailmodal';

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
  onUpdateDag?: (bijgewerkteDag: any) => void; // Toegevoegd om TypeScript-fout op te lossen
  onOpenAuth?: () => void;
}

// Reële fallback etappes
const DEFAULT_ETAPPES = [
  { 
    dagNr: 'Dag 1', 
    datum: 'do 14 aug', 
    titel: 'Utrecht → Hirtshals', 
    rijAfstandKm: 780, 
    rijUren: 9, 
    startpunt: 'Utrecht', 
    eindpunt: 'Hirtshals', 
    beschrijving: 'De roadtrip begint! Jullie verlaten Nederland en rijden comfortabel via de Duitse snelwegen noordwaarts naar de Deense kust.',
    ochtendActiviteit: 'Vroeg vertrek rond 07:30 uur met een ontspannen koffiestop nabij Hamburg.',
    middagActiviteit: 'Aankomst bij Hirtshals en ontspannen wandeling langs de duinen voor de overtocht.',
    wandeling: { naam: 'Duinwandeling Hirtshals Fyr', duur: '1.5 uur', afstandKm: 4.2, intensiteit: 'Eenvoudig • Duinpaden' },
    acsiCamping: { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee gelegen ✓' },
    foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 2', 
    datum: 'vr 15 aug', 
    titel: 'Hirtshals → Kristiansand', 
    rijAfstandKm: 200, 
    rijUren: 3, 
    startpunt: 'Hirtshals', 
    eindpunt: 'Kristiansand', 
    beschrijving: 'Spectaculaire overtocht per ferry over het Skagerrak naar Noorwegen! Welkom in Scandinavië.',
    ochtendActiviteit: 'Ferrytocht met uitzicht over open zee.',
    middagActiviteit: 'Aankomst in Kristiansand, inkopen doen en settelen op de eerste Noorse fjordencamping.',
    wandeling: { naam: 'Odderøya schiereiland trail', duur: '2 uur', afstandKm: 5.5, intensiteit: 'Gemiddeld • Kustpad' },
    acsiCamping: { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Direct aan het water ✓' },
    foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 3', 
    datum: 'za 16 aug', 
    titel: 'Kristiansand → Evje', 
    rijAfstandKm: 120, 
    rijUren: 2, 
    startpunt: 'Kristiansand', 
    eindpunt: 'Evje', 
    beschrijving: 'Prachtige rit noordwaarts langs de Otra-rivier het Setesdal in. Dichte dennenbossen en wilde stroomversnellingen.',
    ochtendActiviteit: 'Rijden langs weg 9 met fotostops bij de Kilefjord.',
    middagActiviteit: 'Raften of kanoën op de Otra rivier, gevolgd door een rustige avond bij de camper.',
    wandeling: { naam: 'Mineralparken wandelroute', duur: '1.5 uur', afstandKm: 4.0, intensiteit: 'Eenvoudig • Vlak' },
    acsiCamping: { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓' },
    foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 4', 
    datum: 'zo 17 aug', 
    titel: 'Evje → Lysebotn', 
    rijAfstandKm: 210, 
    rijUren: 4, 
    startpunt: 'Evje', 
    eindpunt: 'Lysebotn', 
    beschrijving: 'Over de hoogvlaktes van de Suleskarvegen naar het adembenemende Lysefjord met zijn 27 haarspeldbochten.',
    ochtendActiviteit: 'Hooggebergterit door toendra-achtig landschap met sneeuwresten en bergmeren.',
    middagActiviteit: 'Afdaling via de spectaculaire Lysebotn haarspeldbochten en aankomst op de camping aan het fjord.',
    wandeling: { naam: 'Lysefjord Fjordwandeling', duur: '2 uur', afstandKm: 6.0, intensiteit: 'Gemiddeld • Rotsachtig' },
    acsiCamping: { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓' },
    foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 5', 
    datum: 'ma 18 aug', 
    titel: 'Lysebotn → Preikestolen', 
    rijAfstandKm: 80, 
    rijUren: 2, 
    startpunt: 'Lysebotn', 
    eindpunt: 'Preikestolen', 
    beschrijving: 'Vroeg uit de veren voor het wereldberoemde klifplateau van de Preikestolen (Preekstoel), 604 meter loodrecht boven het fjord.',
    ochtendActiviteit: 'Vroege start van de beroemde hike naar Preikestolen voor de mooiste rust en zonsopkomst.',
    middagActiviteit: 'Genieten van het uitzicht en ontspannen afdalen naar het Preikestolen basecamp.',
    wandeling: { naam: 'Preikestolen Klif Trail', duur: '4.5 uur', afstandKm: 8.0, intensiteit: 'Uitdagend • Bergkeien' },
    acsiCamping: { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • 4km van trailhead ✓' },
    foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 6', 
    datum: 'di 19 aug', 
    titel: 'Preikestolen → Stavanger', 
    rijAfstandKm: 40, 
    rijUren: 1, 
    startpunt: 'Preikestolen', 
    eindpunt: 'Stavanger', 
    beschrijving: 'Korte etappe via de Ryfast-ondertunneling naar de gezellige havenstad Stavanger met witte houten vissershuisjes.',
    ochtendActiviteit: 'Wandeling door Gamle Stavanger en bezoek aan het Noors Oliemuseum.',
    middagActiviteit: 'Koffiedrinken in de kleurrijke straat Øvre Holmegate en verse vis proeven aan de kade.',
    wandeling: { naam: 'Gamle Stavanger Monumentenroute', duur: '1.5 uur', afstandKm: 3.5, intensiteit: 'Eenvoudig • Stadswandeling' },
    acsiCamping: { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij stadscentrum ✓' },
    foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80' 
  },
  { 
    dagNr: 'Dag 7', 
    datum: 'wo 20 aug', 
    titel: 'Stavanger → Bergen', 
    rijAfstandKm: 160, 
    rijUren: 3, 
    startpunt: 'Stavanger', 
    eindpunt: 'Bergen', 
    beschrijving: 'Kustroute langs fjorden en twee korte veerboten naar de poort van de Noorse fjorden: Hanzestad Bergen.',
    ochtendActiviteit: 'Veerboottochten en panoramische kustrit over de E39.',
    middagActiviteit: 'Bezoek aan de historische houten kade Bryggen (UNESCO) en kabelbaan Fløibanen naar de top.',
    wandeling: { naam: 'Fløyen Panoramatrail', duur: '2 uur', afstandKm: 5.0, intensiteit: 'Gemiddeld • Bosrijk' },
    acsiCamping: { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen bij fjord ✓' },
    foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80' 
  },
];

// Reële bezienswaardigheden fallback
const REAL_HIGHLIGHTS_FALLBACK = [
  { id: 'hl-1', naam: 'Låtefossen Tweelingwaterval', categorie: 'Natuur & Waterval', lat: 59.9482, lng: 6.5843, beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast de schilderachtige rijksweg 13.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 3 },
  { id: 'hl-2', naam: 'Preikestolen Plateau', categorie: 'Panoramas & Uitzicht', lat: 58.9864, lng: 6.1887, beschrijving: 'Het iconische 604 meter hoge klifplateau met een adembenemend uitzicht over het Lysefjord.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 5 },
  { id: 'hl-3', naam: 'Trollstigen Bergpas', categorie: 'Panoramas & Uitzicht', lat: 62.4572, lng: 7.6698, beschrijving: 'Beroemde bergpas met 11 spectaculaire haarspeldbochten en een indrukwekkend uitkijkplatform.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 6 },
  { id: 'hl-4', naam: 'Geirangerfjord Uitzichtpunt', categorie: 'Natuur & Waterval', lat: 62.1015, lng: 7.0941, beschrijving: 'UNESCO Werelderfgoed fjord met steile rotswanden, kliffen en de Zeven Zusters waterval.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 7 },
  { id: 'hl-5', naam: 'Flåmsbana Spoorlijn & Fjord', categorie: 'Cultuur & Historie', lat: 60.8608, lng: 7.1132, beschrijving: 'Een van de steilste en mooiste spoorlijnen ter wereld die van de bergen afdaalt naar de Aurlandsfjord.', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 4 },
  { id: 'hl-6', naam: 'Bryggen Hanzekade Bergen', categorie: 'Cultuur & Historie', lat: 60.3971, lng: 5.3243, beschrijving: 'Karakteristieke historische houten pakhuizen aan de haven van Bergen die dateren uit de middeleeuwen.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 7 },
  { id: 'hl-7', naam: 'Vøringsfossen Waterval', categorie: 'Natuur & Waterval', lat: 60.4267, lng: 7.2514, beschrijving: 'Geweldige waterval met een spectaculaire loopbrug direct boven de kloof van Måbødalen.', foto: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 4 },
  { id: 'hl-8', naam: 'Kjeragbolten Rotsblok', categorie: 'Wandelingen', lat: 59.0347, lng: 6.5931, beschrijving: 'Het beroemde reuzenrotsblok dat ingeklemd ligt in een rotsspleet op 1000 meter boven het fjord.', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 4 }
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
  onUpdateDag,
}: ReisDashboardProps) {
  const [actieveDagIndex, setActieveDagIndex] = useState(2); // Standaard Dag 3 geselecteerd
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showRexTipModal, setShowRexTipModal] = useState<string | null>(null);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [highlightToast, setHighlightToast] = useState<string | null>(null);
  const [highlightFilter, setHighlightFilter] = useState('Alle');
  const [geselecteerdeDagVoorModal, setGeselecteerdeDagVoorModal] = useState<any | null>(null);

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

  // Highlights lijst
  const highlightsLijst = (profiel?.interessanteBezienswaardighedenKaart && profiel.interessanteBezienswaardighedenKaart.length > 0)
    ? profiel.interessanteBezienswaardighedenKaart
    : REAL_HIGHLIGHTS_FALLBACK;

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

  // Highlight toevoegen aan een specifieke dag
  const voegHighlightToeAanDag = (hl: any, dagIndex: number) => {
    if (dagIndex < 0 || dagIndex >= dagLijst.length) return;
    const targetDag = dagLijst[dagIndex];
    if (!targetDag) return;

    const bestaandeExtra = Array.isArray(targetDag.extraHighlights) ? targetDag.extraHighlights : [];
    const isAlToegevoegd = bestaandeExtra.some((item: any) => (item.naam || item) === hl.naam);

    if (isAlToegevoegd) {
      alert(`"${hl.naam}" staat al in de planning van ${targetDag.dagNr || `Dag ${dagIndex + 1}`}!`);
      return;
    }

    const bijgewerkteExtra = [...bestaandeExtra, hl];
    targetDag.extraHighlights = bijgewerkteExtra;

    if (setProfiel) {
      setProfiel((prev: any) => {
        const nieuweLijst = [...(prev.dagPlanningsLijst || dagLijst)];
        nieuweLijst[dagIndex] = { ...targetDag, extraHighlights: bijgewerkteExtra };
        return { ...prev, dagPlanningsLijst: nieuweLijst };
      });
    }

    setHighlightToast(`✨ "${hl.naam}" succesvol toegevoegd aan ${targetDag.dagNr || `Dag ${dagIndex + 1}`}!`);
    setTimeout(() => setHighlightToast(null), 4000);
  };

  const gefilterdeHighlights = highlightsLijst.filter((hl: any) => {
    if (highlightFilter === 'Alle') return true;
    return (hl.categorie || '').toLowerCase().includes(highlightFilter.toLowerCase());
  });

  return (
    <div className="w-full space-y-5 animate-fadeIn relative">
      
      {/* TOAST BIJ TOEVOEGEN HIGHLIGHT */}
      {highlightToast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-emerald-700 text-white font-extrabold px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs border border-emerald-400/30 animate-bounce">
          <CheckCheck className="w-4 h-4 text-emerald-200" />
          <span>{highlightToast}</span>
        </div>
      )}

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
            <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">Geselecteerd ✓</p>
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
            <p className="text-[11px] text-emerald-600 font-semibold">Gereserveerd ✓</p>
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
            <div>
              <h3 className="font-extrabold text-sm text-[#0B2735]">Dagplanning</h3>
              <p className="text-[10px] text-gray-400">Klik op een dag voor het complete dagdossier</p>
            </div>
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
              const extraCount = Array.isArray(dag.extraHighlights) ? dag.extraHighlights.length : 0;

              return (
                <div 
                  key={index}
                  onClick={() => {
                    setActieveDagIndex(index);
                    setGeselecteerdeDagVoorModal(dag);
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
                      {extraCount > 0 && (
                        <span className="ml-auto text-[9px] bg-amber-100 text-amber-800 font-extrabold px-1.5 py-0.2 rounded-full">
                          ⭐ {extraCount}
                        </span>
                      )}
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
            Volledige dagplanning bekijken &rarr;
          </button>
        </div>

        {/* KOLOM 2: INTERACTIEVE KAART (lg:col-span-6) */}
        <div className="lg:col-span-6 space-y-2">
          <InteractieveKaart 
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijst}
            bezienswaardigheden={highlightsLijst}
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

              <button 
                onClick={() => setShowHighlightModal(true)} 
                className="text-[10px] bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold px-2.5 py-1 rounded-full border border-amber-200 transition cursor-pointer flex items-center gap-1"
              >
                <Star className="w-3 h-3 text-amber-600 fill-amber-400" />
                <span>{highlightsLijst.length} Sights</span>
              </button>
            </div>

            {/* Speech bubble */}
            <div className="bg-[#EEF5F7] p-2.5 rounded-2xl text-[11px] text-[#0B2735] leading-relaxed border border-[#D5E6EB]">
              <p>
                Hoi {username}! 👋 Ik heb {highlightsLijst.length} echte top-bezienswaardigheden geselecteerd voor {bestemming}. Klik op <strong>⭐ Highlights selecteren</strong> om ze direct aan je etappes toe te voegen!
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
                onClick={() => setShowHighlightModal(true)} 
                className="bg-amber-50 hover:bg-amber-100 text-amber-900 text-[10px] font-extrabold py-2 px-2 rounded-xl transition border border-amber-200 text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>⭐ Sights selecteren</span>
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
                onClick={() => alert(`Het actuele weerbericht voor ${bestemming}: Uitstekend roadtrip-weer met milde temperaturen en zonnige perioden!`)}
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

      {/* DAG DETAIL MODAL (HIGH END) */}
      {geselecteerdeDagVoorModal && (
        <DagDetailModal
          dag={geselecteerdeDagVoorModal}
          isOpen={!!geselecteerdeDagVoorModal}
          onClose={() => setGeselecteerdeDagVoorModal(null)}
          onUpdateDag={onUpdateDag}
        />
      )}

      {/* ECHTE HIGHLIGHTS SELECTOR MODAL */}
      {showHighlightModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto animate-fadeIn">
          <div className="relative bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-gray-150 overflow-hidden flex flex-col my-auto">
            
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-[#0B2735] text-white flex items-center justify-between shrink-0">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#D6A23A] flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-[#D6A23A]" /> AI Highlight Selector
                </span>
                <h3 className="text-xl sm:text-2xl font-black">Echte bezienswaardigheden voor {bestemming}</h3>
                <p className="text-xs text-gray-300">
                  Selecteer een highlight en voeg hem direct toe aan een specifieke dag van je dagplanning!
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Categorie filters */}
            <div className="p-4 bg-gray-50 border-b border-gray-150 flex flex-wrap gap-2 text-xs shrink-0">
              {['Alle', 'Natuur', 'Uitzicht', 'Cultuur', 'Wandeling'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setHighlightFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                    highlightFilter === cat 
                      ? 'bg-[#0B7A7B] text-white shadow-xs' 
                      : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                  }`}
                >
                  {cat === 'Alle' ? '🌟 Alle bezienswaardigheden' : cat}
                </button>
              ))}
            </div>

            {/* Grid met Highlights */}
            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              {gefilterdeHighlights.map((hl: any, idx: number) => {
                return (
                  <div key={hl.id || idx} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs space-y-3 flex flex-col justify-between hover:border-[#0B7A7B] transition">
                    <div className="flex gap-3">
                      <img 
                        src={hl.foto || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=300&q=80'}
                        alt={hl.naam}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 shadow-2xs"
                        onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider bg-teal-50 text-[#0B7A7B] px-2 py-0.5 rounded-full inline-block">
                          {hl.categorie || 'Highlight'}
                        </span>
                        <h4 className="font-black text-sm text-[#0B2735] leading-snug">{hl.naam}</h4>
                        <p className="text-[11px] text-gray-500 line-clamp-2 leading-relaxed">{hl.beschrijving}</p>
                      </div>
                    </div>

                    {/* Actiebalk onderin kaartje */}
                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <select 
                          id={`select-dag-${idx}`}
                          defaultValue={hl.aanbevolenDag ? Math.min(hl.aanbevolenDag - 1, dagLijst.length - 1) : 0}
                          className="bg-gray-50 border border-gray-200 text-gray-700 text-[11px] font-bold rounded-lg px-2 py-1.5 outline-none flex-1 truncate"
                        >
                          {dagLijst.map((d: any, dIdx: number) => (
                            <option key={dIdx} value={dIdx}>
                              {d.dagNr || `Dag ${dIdx + 1}`}: {d.titel || `Etappe ${dIdx + 1}`}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            const sel = document.getElementById(`select-dag-${idx}`) as HTMLSelectElement;
                            const targetIdx = sel ? parseInt(sel.value, 10) : 0;
                            voegHighlightToeAanDag(hl, targetIdx);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-extrabold shadow-xs transition shrink-0 cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Voeg toe</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hl.naam + ' ' + bestemming)}`, '_blank')}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-[#0B7A7B] transition cursor-pointer shrink-0"
                        title="Bekijk op Google Maps"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-150 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="px-6 py-2.5 rounded-xl bg-[#0B2735] hover:bg-black text-white text-xs font-bold transition cursor-pointer"
              >
                Sluiten
              </button>
            </div>

          </div>
        </div>
      )}

      {/* CHECKLIST MODAL */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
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
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-150 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-gray-150 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm font-bold">🤖</span>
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
              {showRexTipModal === 'campings' && (
                <p>
                  ⛺ <strong>Camping tip:</strong> De ACSI-campings langs deze route zijn gecertificeerd voor campers en caravans. In het hoogseizoen is reserveren bij populaire fjorden en meren aan te raden!
                </p>
              )}
              {showRexTipModal === 'dagtips' && (
                <p>
                  💡 <strong>Aanbeveling voor vandaag:</strong> Neem een picknick mee naar panoramische bergpassen en tank voor vertrek in grotere steden waar brandstofprijzen gunstiger zijn.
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