'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  MapPin,
  Calendar,
  Car,
  Tent,
  Backpack,
  Compass,
  Check,
  CheckCircle2,
  Clock,
  Download as DownloadIcon,
  Database,
  ExternalLink,
  Footprints,
  Heart,
  Plus,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
  ChevronRight,
  Sun,
  Camera,
  Layers,
  FileText,
  Sliders,
  AlertCircle,
  Info,
  Edit3,
  Bot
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
  onUpdateDag?: (bijgewerkteDag: any) => void;
  onOpenAuth?: () => void;
}

const DEFAULT_ETAPPES = [
  {
    dagNr: 'Dag 1',
    datum: 'do 14 aug',
    titel: 'Utrecht → Hirtshals',
    startpunt: 'Utrecht',
    eindpunt: 'Hirtshals',
    rijAfstandKm: 780,
    rijUren: 9,
    foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Comfortabele startrit noordwaarts over de Duitse en Deense snelwegen richting de haven.',
    ochtendActiviteit: 'Vroeg vertrek met ontspannen tussenstop.',
    middagActiviteit: 'Aankomst bij Hirtshals en inchecken.',
    acsiCamping: { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 2',
    datum: 'vr 15 aug',
    titel: 'Hirtshals → Kristiansand',
    startpunt: 'Hirtshals',
    eindpunt: 'Kristiansand',
    rijAfstandKm: 200,
    rijUren: 3,
    foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Spectaculaire ferry-overtocht over het Skagerrak naar Noorwegen!',
    ochtendActiviteit: 'Ferrytocht met uitzicht over het water.',
    middagActiviteit: 'Aankomst in Kristiansand en eerste fjordencamping.',
    acsiCamping: { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Aan het water ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 3',
    datum: 'za 16 aug',
    titel: 'Kristiansand → Evje',
    startpunt: 'Kristiansand',
    eindpunt: 'Evje',
    rijAfstandKm: 120,
    rijUren: 2,
    foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Schitterende rit langs de Otra-rivier het Setesdal in vol watervallen en bossen.',
    ochtendActiviteit: 'Rijden langs weg 9 met fotostops bij Kilefjord.',
    middagActiviteit: 'Kanoën op de Otra rivier.',
    acsiCamping: { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓' },
    extraHighlights: [
      { naam: 'Låtefossen Tweelingwaterval', categorie: 'Waterval', beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast weg 13.' }
    ],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 4',
    datum: 'zo 17 aug',
    titel: 'Evje → Lysebotn',
    startpunt: 'Evje',
    eindpunt: 'Lysebotn',
    rijAfstandKm: 210,
    rijUren: 4,
    foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Over de ruige hoogvlaktes naar het adembenemende Lysefjord met 27 haarspeldbochten.',
    ochtendActiviteit: 'Hooggebergterit door toendralandschap.',
    middagActiviteit: 'Afdaling via spectaculaire haarspeldbochten naar Lysebotn.',
    acsiCamping: { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 5',
    datum: 'ma 18 aug',
    titel: 'Lysebotn → Preikestolen',
    startpunt: 'Lysebotn',
    eindpunt: 'Preikestolen',
    rijAfstandKm: 80,
    rijUren: 2,
    foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Hike naar de wereldberoemde klif van Preikestolen, 604 meter loodrecht boven het fjord.',
    ochtendActiviteit: 'Vroege wandeling naar het Preikestolen plateau.',
    middagActiviteit: 'Afdalen en ontspannen bij het basecamp.',
    acsiCamping: { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • Nabij trailhead ✓' },
    extraHighlights: [] as any[],
    wandeling: { naam: 'Preikestolen Trail', duur: '4 uur', afstandKm: 8 },
  },
  {
    dagNr: 'Dag 6',
    datum: 'di 19 aug',
    titel: 'Preikestolen → Stavanger',
    startpunt: 'Preikestolen',
    eindpunt: 'Stavanger',
    rijAfstandKm: 40,
    rijUren: 1,
    foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Onderzeese Ryfylketunnel naar de gezellige havenstad Stavanger met karakteristieke witte vissershuisjes.',
    ochtendActiviteit: 'Wandeling door historisch Gamle Stavanger.',
    middagActiviteit: 'Koffiedrinken in de kleurrijke Fargegaten.',
    acsiCamping: { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij centrum ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 7',
    datum: 'wo 20 aug',
    titel: 'Stavanger → Bergen',
    startpunt: 'Stavanger',
    eindpunt: 'Bergen',
    rijAfstandKm: 160,
    rijUren: 3,
    foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Kustroute langs fjorden en twee veerboten naar de iconische Hanzestad Bergen.',
    ochtendActiviteit: 'Veerboottochten en kustrit over de E39.',
    middagActiviteit: 'Bezoek aan Bryggen en kabelbaan Fløibanen.',
    acsiCamping: { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
];

const REAL_HIGHLIGHTS_FALLBACK = [
  { id: 'hl-1', naam: 'Låtefossen Tweelingwaterval', categorie: 'Natuur & Waterval', lat: 59.9482, lng: 6.5843, beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast weg 13.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 3 },
  { id: 'spot-2', naam: 'Preikestolen Klif', categorie: 'Panoramas & Uitzicht', lat: 58.9864, lng: 6.1887, beschrijving: 'Beroemd klifplateau met uitzicht over het Lysefjord.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 5 },
  { id: 'spot-3', naam: 'Trollstigen Bergpas', categorie: 'Panoramas & Uitzicht', lat: 62.4572, lng: 7.6698, beschrijving: 'Adembenemende bergpas met 11 haarspeldbochten.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 6 },
  { id: 'spot-4', naam: 'Geirangerfjord', categorie: 'Natuur & Waterval', lat: 62.1015, lng: 7.0941, beschrijving: 'UNESCO Werelderfgoed fjord met steile rotswanden.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 7 },
  { id: 'spot-5', naam: 'Bryggen Hanzekade', categorie: 'Cultuur & Historie', lat: 60.3971, lng: 5.3243, beschrijving: 'Historische houten pakhuizen in Bergen uit de Hanze-tijd.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 7 },
  { id: 'spot-6', naam: 'Flåmsbana Spoorlijn', categorie: 'Cultuur & Panorama', lat: 60.8608, lng: 7.1132, beschrijving: 'Spectaculaire treintocht door het fjordlandschap.', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 4 },
];

const REGIO_ACSI_CAMPINGS = [
  { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee ✓', plaats: 'Hirtshals' },
  { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Aan het water ✓', plaats: 'Kristiansand' },
  { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓', plaats: 'Evje' },
  { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓', plaats: 'Lysebotn' },
  { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • Nabij trailhead ✓', plaats: 'Jørpeland' },
  { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij centrum ✓', plaats: 'Stavanger' },
  { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen ✓', plaats: 'Bergen' },
  { naam: 'Camping Fjord Panorama', kenmerk: 'ACSI Geverifieerd • Berg- en waterzicht ✓', plaats: 'Hardanger' }
];

const DEFAULT_CHECKLIST = [
  { id: '1', label: 'Voertuig geregeld', completed: true },
  { id: '2', label: 'Route gepland', completed: true },
  { id: '3', label: 'Campings geselecteerd', completed: true },
  { id: '4', label: 'Uitrusting geregeld', completed: true },
  { id: '5', label: 'Paspoorten & dierenpaspoort', completed: false },
  { id: '6', label: 'Tolbadge Noorwegen (AutoPass)', completed: false },
];

const DEFAULT_NOTITIES = `Niet vergeten:
• Paspoorten
• Deryan tentjes voor Noé & Senn
• Hond Balou - dierenpaspoort
• Campingcard ACSI
• GoPro + opladers`;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export default function ReisDashboard({
  profiel = {},
  setProfiel,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  onUpdateDag,
  onOpenAuth,
}: ReisDashboardProps) {
  const bestemming = displayBestemming || profiel?.bestemming || 'Noorwegen';
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Utrecht';
  const startDatum = profiel?.startDatum || '14 aug';
  const eindDatum = profiel?.eindDatum || '5 sep 2026';
  const totaalDagen = profiel?.totaalNachten || 22;
  const voertuigNaam = getGekozenVoertuigLabel
    ? getGekozenVoertuigLabel()
    : profiel?.gekozenHuurVoertuig?.title || profiel?.autoMerkModel || 'Volkswagen Crafter';

  const uitrustingNaam = profiel?.uitrustingPakket || 'Pakket B - Gezin';

  // State
  const [dagLijst, setDagLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0
      ? profiel.dagPlanningsLijst
      : DEFAULT_ETAPPES;
    return clone(src);
  });

  const [highlightsLijst, setHighlightsLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.interessanteBezienswaardighedenKaart) && profiel.interessanteBezienswaardighedenKaart.length > 0
      ? profiel.interessanteBezienswaardighedenKaart
      : REAL_HIGHLIGHTS_FALLBACK;
    return clone(src);
  });

  const [checklist, setChecklist] = useState<any[]>(() => {
    return Array.isArray(profiel?.checklist) && profiel.checklist.length > 0
      ? profiel.checklist
      : DEFAULT_CHECKLIST;
  });

  const [notitiesTekst, setNotitiesTekst] = useState<string>(() => {
    return profiel?.notities || DEFAULT_NOTITIES;
  });

  const [activeDayIdx, setActiveDayIdx] = useState<number>(2); // Standaard Dag 3 geselecteerd zoals in design

  // Modals
  const [showFullPlanning, setShowFullPlanning] = useState(false);
  const [showDayEditModal, setShowDayEditModal] = useState<number | null>(null);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showCampingsModal, setShowCampingsModal] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [showRexAanbevelingenModal, setShowRexAanbevelingenModal] = useState(false);
  const [showVoertuigModal, setShowVoertuigModal] = useState(false);
  const [showUitrustingModal, setShowUitrustingModal] = useState(false);
  const [showBoekingenModal, setShowBoekingenModal] = useState(false);
  const [showVerhaalModal, setShowVerhaalModal] = useState(false);

  // Filter & custom highlight
  const [highlightFilter, setHighlightFilter] = useState('Alle');
  const [customHighlight, setCustomHighlight] = useState({ naam: '', categorie: 'Highlight', beschrijving: '' });
  const [customHighlightDag, setCustomHighlightDag] = useState(0);

  // Feedback states
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeSaved, setRouteSaved] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync met parent profiel
  useEffect(() => {
    if (!setProfiel) return;
    setProfiel((prev: any) => ({
      ...prev,
      dagPlanningsLijst: dagLijst,
      interessanteBezienswaardighedenKaart: highlightsLijst,
      checklist,
      notities: notitiesTekst,
    }));
  }, [dagLijst, highlightsLijst, checklist, notitiesTekst, setProfiel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  // Berekeningen
  const campingsCount = useMemo(() => {
    return dagLijst.filter((d) => d.acsiCamping || d.camping || d.overnachting).length || 8;
  }, [dagLijst]);

  const checklistCompleted = useMemo(() => checklist.filter((c) => c.completed).length, [checklist]);
  const progressPercent = useMemo(() => {
    if (checklist.length === 0) return 78;
    return Math.round((checklistCompleted / checklist.length) * 100);
  }, [checklist, checklistCompleted]);

  const openActionPoints = useMemo(() => checklist.filter((c) => !c.completed).length, [checklist]);

  // Dag planning updates
  const updateDag = (index: number, patch: any) => {
    setDagLijst((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (onUpdateDag) onUpdateDag(next[index]);
      return next;
    });
    setRouteSaved(false);
  };

  const handleAddDag = () => {
    setDagLijst((prev) => {
      const nr = prev.length + 1;
      const last = prev[prev.length - 1] || {};
      const nieuw = {
        dagNr: `Dag ${nr}`,
        datum: '',
        titel: `Nieuwe etappe ${nr}`,
        startpunt: last.eindpunt || '',
        eindpunt: '',
        rijAfstandKm: 150,
        rijUren: 2.5,
        foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
        beschrijving: 'Nieuwe etappe toegevoegd aan de planning.',
        ochtendActiviteit: '',
        middagActiviteit: '',
        acsiCamping: null,
        extraHighlights: [],
        wandeling: null,
      };
      if (voegDagToe) voegDagToe();
      return [...prev, nieuw];
    });
    setActiveDayIdx(dagLijst.length);
    setToast('Nieuwe dag toegevoegd');
  };

  const handleRemoveDag = (index: number) => {
    if (dagLijst.length <= 1) return;
    setDagLijst((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      next.forEach((d, i) => {
        d.dagNr = `Dag ${i + 1}`;
      });
      if (verwijderDag) verwijderDag(index);
      return next;
    });
    if (activeDayIdx >= dagLijst.length - 1) {
      setActiveDayIdx(Math.max(0, dagLijst.length - 2));
    }
    setShowDayEditModal(null);
    setToast('Dag verwijderd');
  };

  const addHighlightToDag = (dagIndex: number, hl: any) => {
    if (dagIndex < 0 || dagIndex >= dagLijst.length) return;
    let added = false;
    setDagLijst((prev) => {
      const next = [...prev];
      const dag = { ...next[dagIndex] };
      const list = Array.isArray(dag.extraHighlights) ? [...dag.extraHighlights] : [];
      const naam = hl.naam || hl.titel || 'Highlight';
      if (list.some((x: any) => (x.naam || x.titel) === naam)) return prev;
      list.push({
        naam,
        categorie: hl.categorie || 'Highlight',
        beschrijving: hl.beschrijving || '',
        foto: hl.foto,
        lat: hl.lat,
        lng: hl.lng,
      });
      dag.extraHighlights = list;
      next[dagIndex] = dag;
      added = true;
      return next;
    });
    if (added) {
      setToast(`${hl.naam || 'Highlight'} toegevoegd aan Dag ${dagIndex + 1}`);
    } else {
      setToast('Highlight staat al in deze dag');
    }
  };

  const removeHighlightFromDag = (dagIndex: number, hlIndex: number) => {
    setDagLijst((prev) => {
      const next = [...prev];
      const dag = { ...next[dagIndex] };
      const list = Array.isArray(dag.extraHighlights) ? [...dag.extraHighlights] : [];
      list.splice(hlIndex, 1);
      dag.extraHighlights = list;
      next[dagIndex] = dag;
      return next;
    });
    setToast('Highlight verwijderd');
  };

  const handleAddCustomHighlight = () => {
    if (!customHighlight.naam.trim()) return;
    const item = { ...customHighlight, id: `custom-${Date.now()}` };
    setHighlightsLijst((prev) => [item, ...prev]);
    addHighlightToDag(customHighlightDag, item);
    setCustomHighlight({ naam: '', categorie: 'Highlight', beschrijving: '' });
    setShowHighlightModal(false);
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  };

  // Opslaan in Supabase & LocalStorage
  const handleSaveRoute = async () => {
    setSavingRoute(true);
    setSaveMsg(null);
    setRouteSaved(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const planData = {
        ...profiel,
        bestemming,
        vertrekLocatie: vertrek,
        dagPlanningsLijst: dagLijst,
        interessanteBezienswaardighedenKaart: highlightsLijst,
        checklist,
        notities: notitiesTekst,
        updated_at: new Date().toISOString(),
      };

      if (!user) {
        if (onOpenAuth) onOpenAuth();
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setToast('Route lokaal bewaard. Log in voor cloud-opslag.');
        return;
      }

      const { error } = await supabase.from('reisplannen').upsert(
        {
          user_id: user.id,
          bestemming: bestemming || 'Mijn reis',
          plan_data: planData,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setToast('Route lokaal opgeslagen (Supabase melding)');
      } else {
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setRouteSaved(true);
        setToast('Route opgeslagen in Supabase ✓');
      }
    } catch (e: any) {
      setToast('Route lokaal bewaard');
    } finally {
      setSavingRoute(false);
    }
  };

  // PDF Exporteren
  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const el = document.getElementById('pdf-export-area');
      if (!el) return;
      await html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: `Reisplan-${bestemming.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reis'}.pdf`,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, scrollY: 0, backgroundColor: '#F4F6F7' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(el)
        .save();
      setToast('PDF succesvol gedownload');
    } catch (e: any) {
      setToast(`PDF export mislukt: ${e?.message || 'fout'}`);
    } finally {
      setExportingPdf(false);
    }
  };

  // Delen
  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: `Mijn reis naar ${bestemming}`, text: 'Bekijk mijn camperreisplanning', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setToast('Link gekopieerd naar klembord!');
      } else {
        window.print();
      }
    } catch {}
  };

  const gefilterdeHighlights = useMemo(() => {
    return highlightsLijst.filter(
      (h) => highlightFilter === 'Alle' || (h.categorie || '').toLowerCase().includes(highlightFilter.toLowerCase())
    );
  }, [highlightsLijst, highlightFilter]);

  const activeDay = dagLijst[activeDayIdx] || dagLijst[0];

  return (
    <div className="w-full space-y-4" id="pdf-export-area">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap');
        .font-script { font-family: 'Caveat', cursive; }
      `}</style>

      {/* TOAST MELDING */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0E2931] text-white font-bold px-4 py-2.5 rounded-2xl shadow-2xl text-xs flex items-center gap-2 border border-teal-500/30 animate-bounce">
          <Check className="w-4 h-4 text-teal-400" /> {toast}
        </div>
      )}

      {/* 1. HERO HEADER BANNER CONFORM DESIGN */}
      <div className="relative rounded-3xl overflow-hidden shadow-sm min-h-[220px] sm:min-h-[250px] flex flex-col justify-between p-6 sm:p-8 text-white select-none border border-black/10">
        {/* Prachtige Noorse fjorden & camper achtergrond */}
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: `url('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80')`,
            backgroundPosition: 'center 42%'
          }}
        />
        {/* Subtiele gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/35 to-black/30" />

        {/* Bovenste rij: Titel & Quotes */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-script text-2xl text-teal-200 block drop-shadow-sm leading-none">Mijn.</span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight drop-shadow-md">Mijn Reis</h1>
            <p className="text-sm sm:text-base font-bold text-white/95 drop-shadow-sm pt-0.5">
              Alles op één plek. Van droom tot avontuur.
            </p>
            <p className="text-xs text-white/80 max-w-xl drop-shadow-sm">
              Hier vind je al je plannen, boekingen en inspiratie voor een onvergetelijke reis.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5">
            <div className="text-right hidden sm:block">
              <p className="font-script text-xl text-white/95 leading-tight drop-shadow-md">
                Nieuwe wegen<br />Grotere verhalen ♡
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={handleShare}
                className="bg-black/40 hover:bg-black/60 text-white font-bold text-xs px-3.5 py-2 rounded-xl backdrop-blur-md border border-white/20 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Reis delen &rarr;</span>
              </button>
              <button
                type="button"
                onClick={handleSaveRoute}
                disabled={savingRoute}
                className={`text-xs font-bold px-3 py-2 rounded-xl backdrop-blur-md border border-white/20 transition flex items-center gap-1.5 shadow-sm cursor-pointer ${
                  routeSaved ? 'bg-emerald-600/80 text-white' : 'bg-black/40 hover:bg-black/60 text-white'
                }`}
                title="Opslaan in Supabase"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{savingRoute ? 'Opslaan...' : routeSaved ? 'Opgeslagen' : 'Opslaan'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                title="Exporteer als PDF"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{exportingPdf ? '...' : 'PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SUMMARY STRIP (5 CARDS CONFORM HET DESIGN) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Card 1: Reis naar */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=240&q=80"
            alt="Noorwegen"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Reis naar</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{bestemming}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">{startDatum} - {eindDatum}</p>
            <p className="text-[11px] text-gray-400 font-medium">{totaalDagen} dagen</p>
          </div>
        </div>

        {/* Card 2: Voertuig */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=240&q=80"
            alt="Crafter"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Voertuig</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{voertuigNaam}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Van {startDatum} - {eindDatum.split(' ')[0]}</p>
            <button
              type="button"
              onClick={() => setShowVoertuigModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk voertuig &rarr;
            </button>
          </div>
        </div>

        {/* Card 3: Campings */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=240&q=80"
            alt="Campings"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Campings</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{campingsCount} campings</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Geselecteerd</p>
            <button
              type="button"
              onClick={() => setShowCampingsModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk campings &rarr;
            </button>
          </div>
        </div>

        {/* Card 4: Uitrusting */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=240&q=80"
            alt="Uitrusting"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Uitrusting</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{uitrustingNaam}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Gereserveerd</p>
            <button
              type="button"
              onClick={() => setShowUitrustingModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk uitrusting &rarr;
            </button>
          </div>
        </div>

        {/* Card 5: Reis gereed (Progress circle & checklist) */}
        <div className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          {/* Cirkel diagram 78% */}
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-gray-150"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-teal-600 transition-all duration-700 ease-out"
                strokeDasharray={`${progressPercent}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute text-xs font-black text-[#0B2735]">{progressPercent}%</span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#0B2735] leading-tight">Reis gereed</p>
            <div className="space-y-0.5 text-[10px] text-gray-600 mt-1">
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Voertuig geregeld
              </p>
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Route gepland
              </p>
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Campings geselecteerd
              </p>
              {openActionPoints > 0 ? (
                <p className="flex items-center gap-1 text-gray-400 font-medium truncate">
                  <span className="w-2.5 h-2.5 rounded-full border border-gray-400 shrink-0 inline-block" />
                  Nog {openActionPoints} actiepunten
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setShowChecklistModal(true)}
              className="text-[10px] font-bold text-gray-700 hover:text-[#0B7A7B] border border-gray-200 rounded-lg px-2 py-0.5 mt-1 transition cursor-pointer flex items-center gap-0.5"
            >
              Bekijk checklist &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* 3. MAIN MIDDLE CONTENT: 3 COLUMNS CONFORM DESIGN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        
        {/* LINKER KOLOM: DAGPLANNING TIMELINE */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
              <h3 className="font-extrabold text-sm text-[#0B2735]">Dagplanning</h3>
              <button
                type="button"
                onClick={handleAddDag}
                className="text-xs font-bold text-[#0B7A7B] hover:text-teal-800 flex items-center gap-1 cursor-pointer print:hidden"
                data-html2canvas-ignore="true"
              >
                <Plus className="w-3.5 h-3.5" /> Dag
              </button>
            </div>

            {/* Timeline lijst */}
            <div className="relative pl-6 space-y-3 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-[2px] before:bg-gray-200">
              {dagLijst.slice(0, 7).map((dag, idx) => {
                const isSelected = activeDayIdx === idx;
                return (
                  <div key={idx} className="relative group">
                    {/* Node op de timeline */}
                    <div 
                      className={`absolute -left-6 top-3.5 w-3.5 h-3.5 rounded-full border-2 transition-all ${
                        isSelected 
                          ? 'bg-[#0B7A7B] border-white ring-2 ring-[#0B7A7B]' 
                          : 'bg-white border-gray-300 group-hover:border-gray-500'
                      }`}
                    />

                    {/* Kaartje */}
                    <div
                      onClick={() => setActiveDayIdx(idx)}
                      className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-[#EBF5F6] border-[#A2D0D8] shadow-xs'
                          : 'bg-white hover:bg-gray-50/80 border-gray-150'
                      }`}
                    >
                      <img
                        src={dag.foto || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80'}
                        alt={dag.titel}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-black/5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[11px] font-extrabold text-[#0B2735]">
                            {dag.dagNr || `Dag ${idx + 1}`}
                          </p>
                          <span className="text-[10px] text-gray-400 font-medium">{dag.datum}</span>
                        </div>
                        <p className="font-extrabold text-xs text-[#0B2735] truncate leading-snug">
                          {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                        </p>
                        <p className="text-[10px] text-gray-500 font-medium truncate">
                          {dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0} uur
                        </p>
                      </div>
                      
                      {/* Snelle bewerk knop */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDayEditModal(idx);
                        }}
                        className="p-1 text-gray-400 hover:text-[#0B7A7B] transition cursor-pointer print:hidden"
                        title="Bewerk dag"
                        data-html2canvas-ignore="true"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Knop Volledige dagplanning */}
            <div className="pt-3 border-t border-gray-150 mt-4 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowFullPlanning(true)}
                className="w-full bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Volledige dagplanning</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* MIDDELSTE KOLOM: INTERACTIEVE KAART */}
        <div className="lg:col-span-6 space-y-3">
          <InteractieveKaart
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijst}
            bezienswaardigheden={highlightsLijst}
            onAddHighlight={addHighlightToDag}
            variant="dashboard"
          />
        </div>

        {/* RECHTER KOLOM: REX + WEER + NOTITIES */}
        <div className="lg:col-span-3 space-y-3">
          
          {/* Card 1: ReX (AI Travel Assistant) */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-3">
            {/* Header met Robot avatar */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E6F3F5] border border-teal-200/80 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80"
                  alt="ReX"
                  className="w-full h-full object-cover mix-blend-multiply opacity-80"
                  onError={(e) => { (e.target as any).style.display = 'none'; }}
                />
                <Bot className="w-6 h-6 text-[#0B7A7B] absolute" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-[#0B2735]">ReX</h4>
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 font-medium">Jouw AI Reisassistent</p>
              </div>
            </div>

            {/* Speech bubble */}
            <div className="bg-[#F8FAFB] border border-gray-200/80 rounded-2xl p-3 text-xs text-[#0B2735] leading-relaxed relative">
              <p className="font-bold text-[#0B2735]">Hoi {profiel.username || 'Familie'}! ✌️</p>
              <p className="mt-0.5 text-gray-700">Jullie reis ziet er geweldig uit!</p>
              <p className="mt-1 text-gray-500 text-[11px]">
                Wil je nog iets aanpassen of heb je tips nodig voor leuke stops met de kinderen?
              </p>
            </div>

            {/* 4 Actieknoppen in 2x2 grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-extrabold print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowRouteModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>🔀 Pas route aan</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHighlightModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>💡 Voeg highlight toe</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCampingsModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>⛺ Zoek campings</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>✨ Aanbevelingen</span>
              </button>
            </div>
          </div>

          {/* Card 2: Weer op je bestemming */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Weer op je bestemming</p>
                <h4 className="font-extrabold text-xs text-[#0B2735] truncate mt-0.5">
                  {activeDay.eindpunt || 'Kristiansand'}
                </h4>
                
                <div className="flex items-center gap-3 mt-2">
                  <Sun className="w-8 h-8 text-amber-500 shrink-0" />
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-[#0B2735]">22°C</span>
                      <span className="text-[11px] font-bold text-gray-500">Zonnig</span>
                    </div>
                    <p className="text-[10px] font-semibold text-gray-400">↑ 24°  ↓ 14°</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWeatherModal(true)}
                  className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-2 cursor-pointer print:hidden"
                  data-html2canvas-ignore="true"
                >
                  Bekijk weersverwachting &rarr;
                </button>
              </div>

              <img
                src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80"
                alt="Weer omgeving"
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-150"
              />
            </div>
          </div>

          {/* Card 3: Notities */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-sm text-[#0B2735]">Notities</h4>
                <p className="text-[10px] text-gray-400 font-medium">Persoonlijke notities voor je reis.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className="text-[10px] font-bold text-gray-700 hover:text-[#0B7A7B] border border-gray-200 hover:border-gray-300 rounded-lg px-2 py-1 transition cursor-pointer print:hidden"
                data-html2canvas-ignore="true"
              >
                Notitie bewerken +
              </button>
            </div>

            <div 
              onClick={() => setShowNotesModal(true)}
              className="bg-[#F8FAFB] border border-gray-150 rounded-2xl p-3 text-[11px] text-gray-700 whitespace-pre-line leading-relaxed font-medium cursor-pointer hover:bg-gray-50 transition"
              title="Klik om notities te bewerken"
            >
              {notitiesTekst}
            </div>
          </div>

        </div>
      </div>

      {/* 4. ONDERSTE SECTIE: SNELLE STATUS + CARDS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
        {/* Linkerkolom status / checklist */}
        <div className="md:col-span-2 bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs space-y-2 text-[11px]">
          <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Reis checklist</p>
          <div className="space-y-1.5 font-semibold text-gray-700">
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Paspoorten
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Route geüpload
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Campings
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Uitrusting
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Samen reizen
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Camping info
            </p>
          </div>
        </div>

        {/* 5 Kaartjes + 1 Banner kaartje in grid */}
        <div className="md:col-span-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          
          {/* Card: Mijn voertuig */}
          <div 
            onClick={() => setShowVoertuigModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=400&q=80"
              alt="Mijn voertuig"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn voertuig</p>
              <p className="text-[10px] text-gray-500 truncate">{voertuigNaam}</p>
              <p className="text-[9px] text-gray-400">{startDatum} - {eindDatum.split(' ')[0]}</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          {/* Card: Mijn campings */}
          <div 
            onClick={() => setShowCampingsModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=400&q=80"
              alt="Mijn campings"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn campings ({campingsCount})</p>
              <p className="text-[10px] text-gray-500 truncate">Bekijk en beheer</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          {/* Card: Mijn uitrusting */}
          <div 
            onClick={() => setShowUitrustingModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=400&q=80"
              alt="Mijn uitrusting"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn uitrusting</p>
              <p className="text-[10px] text-gray-500 truncate">{uitrustingNaam}</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          {/* Card: Mijn boekingen */}
          <div 
            onClick={() => setShowBoekingenModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?auto=format&fit=crop&w=400&q=80"
              alt="Mijn boekingen"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn boekingen</p>
              <p className="text-[10px] text-gray-500 truncate">Alles op een rij</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          {/* Card: Mijn reisverhaal */}
          <div 
            onClick={() => setShowVerhaalModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80"
              alt="Mijn reisverhaal"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn reisverhaal</p>
              <p className="text-[10px] text-gray-500 truncate">Documenteer je reis</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          {/* Card: Inspiratie banner "Elke kilometer een herinnering ♡" */}
          <div 
            className="relative rounded-2xl overflow-hidden shadow-xs border border-black/10 flex flex-col justify-between p-3 text-white select-none group"
            style={{ 
              backgroundImage: `url('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
            <div className="relative z-10 space-y-0.5">
              <p className="font-script text-base text-white/95 leading-tight drop-shadow-sm">
                Elke kilometer<br />een herinnering ♡
              </p>
            </div>
            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={() => setShowVerhaalModal(true)}
                className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-[10px] py-1.5 px-2 rounded-lg shadow-sm transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Start reisverhaal</span>
                <span>&rarr;</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: VOLLEDIGE DAGPLANNING OVERZICHT (MET PDF & PRINT)     */}
      {/* ============================================================== */}
      {showFullPlanning && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-5xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" /> Volledige reisplanning
                </p>
                <h3 className="text-xl font-black">{bestemming}</h3>
                <p className="text-xs text-gray-300">{dagLijst.length} dagen • {startDatum} - {eindDatum}</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowFullPlanning(false)} 
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {dagLijst.map((dag, i) => {
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                return (
                  <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="bg-[#0F2A33] text-white p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                        <p className="text-xs text-teal-200">{dag.startpunt || '-'} &rarr; {dag.eindpunt || '-'} {dag.datum ? `• ${dag.datum}` : ''}</p>
                      </div>
                      <span className="text-xs font-bold bg-white/10 px-2.5 py-1 rounded-full whitespace-nowrap">
                        {dag.rijAfstandKm || 0} km • {dag.rijUren || 0} uur
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5 text-xs text-[#0B2735]">
                      {dag.beschrijving ? <p className="bg-gray-50 border border-gray-150 rounded-xl p-3 leading-relaxed">{dag.beschrijving}</p> : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p>
                          <p>{dag.ochtendActiviteit || '-'}</p>
                        </div>
                        <div className="bg-[#FFF8E8] border border-amber-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag / Avond</p>
                          <p>{dag.middagActiviteit || '-'}</p>
                        </div>
                      </div>
                      {camping?.naam ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-0.5 flex items-center gap-1">
                            <Tent className="w-3.5 h-3.5 text-emerald-700" /> Overnachting & Camping
                          </p>
                          <p className="font-bold text-emerald-950">{camping.naam}</p>
                          {camping.kenmerk && <p className="text-emerald-700 text-[11px]">{camping.kenmerk}</p>}
                        </div>
                      ) : null}
                      {extra.length > 0 && (
                        <div className="bg-white border border-gray-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1 flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-amber-500" /> Highlights op deze dag
                          </p>
                          <ul className="space-y-1">
                            {extra.map((h: any, hi: number) => (
                              <li key={hi} className="flex items-center gap-1.5">
                                <span className="font-bold">{h.naam || h.titel}</span>
                                {h.beschrijving && <span className="text-gray-500">• {h.beschrijving}</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'PDF Genereren...' : 'Exporteer als PDF'}
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: BEWERK SPECIFIEKE DAG                                 */}
      {/* ============================================================== */}
      {showDayEditModal !== null && dagLijst[showDayEditModal] && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Etappe bewerken</p>
                <h3 className="text-lg font-black">{dagLijst[showDayEditModal]?.dagNr} - {dagLijst[showDayEditModal]?.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDayEditModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Label</label>
                  <input
                    value={dagLijst[showDayEditModal]?.dagNr || ''}
                    onChange={(e) => updateDag(showDayEditModal, { dagNr: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Datum</label>
                  <input
                    value={dagLijst[showDayEditModal]?.datum || ''}
                    onChange={(e) => updateDag(showDayEditModal, { datum: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                    placeholder="bijv. za 16 aug"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Titel van de etappe</label>
                <input
                  value={dagLijst[showDayEditModal]?.titel || ''}
                  onChange={(e) => updateDag(showDayEditModal, { titel: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Startpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.startpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { startpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Eindpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.eindpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { eindpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Afstand (km)</label>
                  <input
                    type="number"
                    value={dagLijst[showDayEditModal]?.rijAfstandKm || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijAfstandKm: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Rijtijd (uur)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={dagLijst[showDayEditModal]?.rijUren || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijUren: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={2}
                  value={dagLijst[showDayEditModal]?.beschrijving || ''}
                  onChange={(e) => updateDag(showDayEditModal, { beschrijving: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Ochtendactiviteit</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.ochtendActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { ochtendActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Middag / avond</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.middagActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { middagActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              {/* Camping sectie */}
              <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-extrabold uppercase text-emerald-900 flex items-center gap-1">
                  <Tent className="w-3.5 h-3.5" /> Camping voor deze dag
                </p>
                <input
                  placeholder="Naam camping"
                  value={dagLijst[showDayEditModal]?.acsiCamping?.naam || ''}
                  onChange={(e) =>
                    updateDag(showDayEditModal, {
                      acsiCamping: {
                        ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                        naam: e.target.value,
                      },
                    })
                  }
                  className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <button
                type="button"
                onClick={() => handleRemoveDag(showDayEditModal)}
                disabled={dagLijst.length <= 1}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Verwijder dag
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDayEditModal(null);
                  setToast('Dagplanning bijgewerkt');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: HIGHLIGHTS KIEZER & EIGEN HIGHLIGHT MAKEN             */}
      {/* ============================================================== */}
      {showHighlightModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Bezienswaardigheden</p>
                <h3 className="text-lg font-black">Highlights toevoegen aan je route</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Eigen highlight toevoegen */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-[#0B2735]">Eigen highlight / stop toevoegen</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={customHighlight.naam}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, naam: e.target.value }))}
                    placeholder="Naam highlight (bijv. Trolltunga)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={customHighlight.categorie}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, categorie: e.target.value }))}
                    placeholder="Categorie (bijv. Uitzichtpunt)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  value={customHighlight.beschrijving}
                  onChange={(e) => setCustomHighlight((p) => ({ ...p, beschrijving: e.target.value }))}
                  placeholder="Korte omschrijving of tips"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={customHighlightDag}
                    onChange={(e) => setCustomHighlightDag(Number(e.target.value))}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    {dagLijst.map((d, i) => (
                      <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomHighlight}
                    disabled={!customHighlight.naam.trim()}
                    className="bg-[#0B7A7B] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Toevoegen
                  </button>
                </div>
              </div>

              {/* Filter knoppen */}
              <div className="flex flex-wrap gap-1.5">
                {['Alle', 'Natuur', 'Uitzicht', 'Cultuur', 'Waterval'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHighlightFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      highlightFilter === cat
                        ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Lijst met highlights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {gefilterdeHighlights.map((hl, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-2xl p-3 flex gap-3 bg-white shadow-2xs">
                    <img
                      src={hl.foto || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80'}
                      alt={hl.naam}
                      className="w-20 h-20 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[10px] font-extrabold text-[#0B7A7B] uppercase">{hl.categorie}</p>
                        <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{hl.naam}</h4>
                        <p className="text-[11px] text-gray-500 line-clamp-2">{hl.beschrijving}</p>
                      </div>
                      <div className="flex items-center gap-1.5 pt-2">
                        <select
                          id={`sel-hl-${idx}`}
                          defaultValue={activeDayIdx}
                          className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold flex-1"
                        >
                          {dagLijst.map((d, i) => (
                            <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const sel = document.getElementById(`sel-hl-${idx}`) as HTMLSelectElement;
                            addHighlightToDag(sel ? Number(sel.value) : activeDayIdx, hl);
                          }}
                          className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-extrabold px-3 py-1 rounded-lg cursor-pointer"
                        >
                          + Voeg toe
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: CAMPINGS OVERZICHT & SELECTIE                        */}
      {/* ============================================================== */}
      {showCampingsModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ACSI & Partner campings</p>
                <h3 className="text-lg font-black">Campings op je route ({campingsCount})</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCampingsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              <p className="text-xs text-gray-500">
                Geselecteerde ACSI-gevalideerde campings en camperplaatsen langs jouw Noorse route.
              </p>

              <div className="space-y-2">
                {REGIO_ACSI_CAMPINGS.map((c, i) => (
                  <div key={i} className="border border-gray-200 rounded-2xl p-3 flex items-center justify-between gap-3 bg-white hover:border-[#0B7A7B] transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                        <Tent className="w-5 h-5 text-emerald-800" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{c.naam}</h4>
                        <p className="text-[11px] text-gray-500">{c.kenmerk}</p>
                        <p className="text-[10px] text-emerald-700 font-bold">{c.plaats}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateDag(activeDayIdx, { acsiCamping: c });
                        setToast(`Camping gekoppeld aan ${dagLijst[activeDayIdx]?.dagNr}`);
                      }}
                      className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer shrink-0"
                    >
                      Kies voor {dagLijst[activeDayIdx]?.dagNr || 'vandaag'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: CHECKLIST & ACTIEPUNTEN                               */}
      {/* ============================================================== */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisvoorbereiding</p>
                <h3 className="text-lg font-black">Checklist ({progressPercent}% gereed)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={`p-3 rounded-2xl border flex items-center gap-3 cursor-pointer transition ${
                    item.completed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    item.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-400 bg-white'
                  }`}>
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <span className={`text-xs font-bold ${item.completed ? 'text-emerald-950 line-through opacity-80' : 'text-[#0B2735]'}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 6: WEERSVERWACHTING                                      */}
      {/* ============================================================== */}
      {showWeatherModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Weersvoorspelling</p>
                <h3 className="text-lg font-black">{activeDay.eindpunt || 'Kristiansand'} (Noorwegen)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWeatherModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="bg-[#EBF5F6] border border-teal-200 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-teal-900">Vandaag</p>
                  <p className="text-3xl font-black text-[#0B2735]">22°C</p>
                  <p className="text-xs text-teal-800 font-semibold">Zonnig met lichte bries</p>
                </div>
                <Sun className="w-12 h-12 text-amber-500 animate-spin-slow" />
              </div>

              <div className="space-y-1.5 pt-2">
                {[
                  { dag: 'Morgen', status: 'Half bewolkt', temp: '20°C', icoon: '⛅' },
                  { dag: 'Overmorgen', status: 'Zonnig', temp: '23°C', icoon: '☀️' },
                  { dag: 'Maandag', status: 'Lichte bui', temp: '18°C', icoon: '🌦️' },
                  { dag: 'Dinsdag', status: 'Helder', temp: '21°C', icoon: '☀️' },
                ].map((w, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl border border-gray-150 text-xs font-bold">
                    <span>{w.dag}</span>
                    <span className="text-gray-500 font-medium">{w.icoon} {w.status}</span>
                    <span className="text-[#0B2735]">{w.temp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 7: NOTITIES BEWERKEN                                     */}
      {/* ============================================================== */}
      {showNotesModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Persoonlijke notities</p>
                <h3 className="text-lg font-black">Reisnotities bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                rows={8}
                value={notitiesTekst}
                onChange={(e) => setNotitiesTekst(e.target.value)}
                placeholder="Typ hier je reisnotities..."
                className="w-full bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 text-xs font-medium text-[#0B2735] outline-none leading-relaxed resize-y focus:border-[#0B7A7B]"
              />
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowNotesModal(false);
                  setToast('Notities opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 8: REX AANBEVELINGEN VOOR VANDAAG                        */}
      {/* ============================================================== */}
      {showRexAanbevelingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ReX Aanbevelingen</p>
                <h3 className="text-lg font-black">Tips voor {activeDay.dagNr}: {activeDay.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-gray-700">
              <div className="bg-[#E6F3F5] border border-teal-200 p-3.5 rounded-2xl space-y-1">
                <p className="font-extrabold text-[#0B7A7B] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> ReX Familie Tip
                </p>
                <p>
                  Maak onderweg een tussenstop bij het Setesdal Mineral Park! Ideaal voor kinderen om mineralen te zoeken en lekker te spelen aan het water.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735]">🧺 Lunchplek langs het water</p>
                <p className="text-gray-500">
                  Bij kilometer 65 vind je een rustige picknickplaats direct aan het Kilefjord met houten bankjes en uitzicht op de beboste heuvels.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735]">⛽ Goedkoop tanken voor vertrek</p>
                <p className="text-gray-500">
                  Trek in Evje je dieseltank vol bij de Uno-X pomp, langs de bergpassen liggen de brandstofprijzen vaak aanzienlijk hoger.
                </p>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="bg-[#0B7A7B] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Begrepen!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 9: ROUTE AANPASSEN                                       */}
      {/* ============================================================== */}
      {showRouteModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Route opties</p>
                <h3 className="text-lg font-black">Route naar {bestemming} aanpassen</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRouteModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-gray-500">
                Wil je een extra etappe toevoegen, je reisduur verlengen of ReX vragen de route te herberekenen?
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleAddDag();
                    setShowRouteModal(false);
                  }}
                  className="w-full text-left p-3 rounded-2xl border border-gray-200 hover:border-[#0B7A7B] transition flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="font-extrabold text-[#0B2735]">+ Nieuwe reisdag toevoegen</p>
                    <p className="text-gray-400 text-[11px]">Voegt direct een extra etappe toe aan het reisplan</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowFullPlanning(true);
                    setShowRouteModal(false);
                  }}
                  className="w-full text-left p-3 rounded-2xl border border-gray-200 hover:border-[#0B7A7B] transition flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="font-extrabold text-[#0B2735]">Etappes herschikken & bewerken</p>
                    <p className="text-gray-400 text-[11px]">Bekijk het overzicht van alle dagen</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 10: VOERTUIG DETAILS                                     */}
      {/* ============================================================== */}
      {showVoertuigModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Voertuig details</p>
                <h3 className="text-lg font-black">{voertuigNaam}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <img
                src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=600&q=80"
                alt={voertuigNaam}
                className="w-full h-44 rounded-2xl object-cover"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Periode</p>
                  <p className="font-black text-[#0B2735]">{startDatum} - {eindDatum}</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Slaapplaatsen</p>
                  <p className="font-black text-[#0B2735]">4 personen (2 volw + 2 kids)</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Brandstof</p>
                  <p className="font-black text-[#0B2735]">Diesel (Euro 6)</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Verzekering</p>
                  <p className="font-black text-emerald-800">All-risk + Pechhulp ✓</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 11: UITRUSTING DETAILS                                   */}
      {/* ============================================================== */}
      {showUitrustingModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Uitrusting</p>
                <h3 className="text-lg font-black">{uitrustingNaam}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUitrustingModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <img
                src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=600&q=80"
                alt={uitrustingNaam}
                className="w-full h-40 rounded-2xl object-cover"
              />
              <p className="font-bold text-[#0B2735]">Inbegrepen in dit pakket:</p>
              <ul className="space-y-1.5 text-gray-600">
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> 4x Luxe kampeerstoelen + verstelbare tafel</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Complete kookset & servies voor 4 personen</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> CEE walstroomkabel 25m + verloopstekker</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Oprijblokken voor waterpas parkeren</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Buitenmat & sfeervolle LED-stormlamp</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 12: BOEKINGEN OVERZICHT                                  */}
      {/* ============================================================== */}
      {showBoekingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Boekingen</p>
                <h3 className="text-lg font-black">Mijn Boekingen</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBoekingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5 text-xs">
              <div className="border border-gray-200 rounded-2xl p-3 flex justify-between items-center">
                <div>
                  <p className="font-extrabold text-[#0B2735]">Camperverhuur {voertuigNaam}</p>
                  <p className="text-gray-400 text-[10px]">Bevestigd • Ref: RX-2026-8812</p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Actief</span>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3 flex justify-between items-center">
                <div>
                  <p className="font-extrabold text-[#0B2735]">Fjord Line Ferry Hirtshals &rarr; Kristiansand</p>
                  <p className="text-gray-400 text-[10px]">vr 15 aug • Overtocht 13:30</p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Gereserveerd</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 13: REISVERHAAL & FOTO'S                                 */}
      {/* ============================================================== */}
      {showVerhaalModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisdagboek</p>
                <h3 className="text-lg font-black">Mijn Reisverhaal</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVerhaalModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-gray-600">
                Hier kun je straks tijdens en na de reis foto’s, dagverslagen en herinneringen uploaden.
              </p>
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-6 text-center space-y-2">
                <Camera className="w-8 h-8 text-gray-400 mx-auto" />
                <p className="font-bold text-[#0B2735]">Sleep je eerste vakantiefoto&apos;s hierheen</p>
                <p className="text-[11px] text-gray-400">of klik om bestanden te selecteren</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
