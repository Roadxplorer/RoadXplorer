'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Plus,
  Share2,
  X,
  Star,
  ExternalLink,
  Trash2,
  Check,
  Compass,
  Download as DownloadIcon,
  Database,
  Footprints,
  Tent,
  Car,
  ChevronDown,
  ChevronUp,
  MapPin,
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
    datum: '',
    titel: 'Vertrek en eerste etappe',
    startpunt: 'Utrecht',
    eindpunt: 'Onderweg',
    beschrijving: 'Start van de reis met een comfortabele rij-etappe.',
    ochtendActiviteit: 'Inpakken, vertrek en eerste stop onderweg.',
    middagActiviteit: 'Aankomst, inchecken en omgeving verkennen.',
    rijAfstandKm: 250,
    rijUren: 3.5,
    acsiCamping: null as any,
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
];

const REAL_HIGHLIGHTS_FALLBACK = [
  { id: 'hl-1', naam: 'Latefossen Tweelingwaterval', categorie: 'Natuur', lat: 59.9482, lng: 6.5843, beschrijving: 'Dubbele waterval direct langs de weg.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=400&q=80' },
  { id: 'hl-2', naam: 'Preikestolen Plateau', categorie: 'Uitzicht', lat: 58.9864, lng: 6.1887, beschrijving: 'Iconisch klifplateau boven het fjord.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80' },
  { id: 'hl-3', naam: 'Trollstigen Bergpas', categorie: 'Uitzicht', lat: 62.4572, lng: 7.6698, beschrijving: 'Bergpas met haarspeldbochten en uitzichtplatform.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=80' },
  { id: 'hl-4', naam: 'Geirangerfjord', categorie: 'Natuur', lat: 62.1015, lng: 7.0941, beschrijving: 'UNESCO-fjord met steile wanden en watervallen.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80' },
  { id: 'hl-5', naam: 'Bryggen Hanzekade', categorie: 'Cultuur', lat: 60.3971, lng: 5.3243, beschrijving: 'Historische houten pakhuizen in Bergen.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80' },
  { id: 'hl-6', naam: 'Flamsbana Spoorlijn', categorie: 'Cultuur', lat: 60.8608, lng: 7.1132, beschrijving: 'Spectaculaire spoorlijn door het fjordlandschap.', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=400&q=80' },
];

const REGIO_ACSI_CAMPINGS = [
  { naam: 'Camping Fjord Panorama', kenmerk: 'ACSI Geverifieerd - Aan het water' },
  { naam: 'Camping Naturpark & Hytter', kenmerk: 'ACSI Geverifieerd - Rustige bosligging' },
  { naam: 'Camping River Adventure', kenmerk: 'ACSI Geverifieerd - Activiteiten & verhuur' },
  { naam: 'Camping Alpiene Vallei', kenmerk: 'ACSI Geverifieerd - Bergzicht en sanitair' },
];

const emptyCamping = () => ({ naam: '', kenmerk: 'ACSI Geverifieerd', affiliateUrl: 'https://www.acsi.eu' });
const emptyHighlight = () => ({ naam: '', categorie: 'Highlight', beschrijving: '' });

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
  const bestemming = displayBestemming || profiel?.bestemming || 'Onbekende bestemming';
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Onbekend vertrekpunt';
  const startDatum = profiel?.startDatum || '';
  const eindDatum = profiel?.eindDatum || '';
  const voertuigNaam = getGekozenVoertuigLabel
    ? getGekozenVoertuigLabel()
    : profiel?.gekozenHuurVoertuig?.title || profiel?.autoMerkModel || 'Voertuig';

  const [dagLijst, setDagLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0 ? profiel.dagPlanningsLijst : DEFAULT_ETAPPES;
    return clone(src);
  });
  const [highlightsLijst, setHighlightsLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.interessanteBezienswaardighedenKaart) && profiel.interessanteBezienswaardighedenKaart.length > 0
      ? profiel.interessanteBezienswaardighedenKaart
      : REAL_HIGHLIGHTS_FALLBACK;
    return clone(src);
  });

  const [expandedDag, setExpandedDag] = useState<number | null>(0);
  const [showFullPlanning, setShowFullPlanning] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [highlightFilter, setHighlightFilter] = useState('Alle');
  const [customHighlight, setCustomHighlight] = useState(emptyHighlight());
  const [customHighlightDag, setCustomHighlightDag] = useState(0);
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeSaved, setRouteSaved] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [campingDag, setCampingDag] = useState<number | null>(null);
  const [customCamping, setCustomCamping] = useState(emptyCamping());

  useEffect(() => {
    if (!setProfiel) return;
    setProfiel((prev: any) => ({
      ...prev,
      dagPlanningsLijst: dagLijst,
      interessanteBezienswaardighedenKaart: highlightsLijst,
    }));
  }, [dagLijst, highlightsLijst, setProfiel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (customHighlightDag >= dagLijst.length) setCustomHighlightDag(Math.max(0, dagLijst.length - 1));
  }, [dagLijst.length, customHighlightDag]);

  const totaalKm = useMemo(() => dagLijst.reduce((a, d) => a + (Number(d.rijAfstandKm) || 0), 0), [dagLijst]);
  const totaalUren = useMemo(() => dagLijst.reduce((a, d) => a + (Number(d.rijUren) || 0), 0), [dagLijst]);
  const campingsCount = useMemo(() => dagLijst.filter((d) => d.acsiCamping || d.camping || d.overnachting).length, [dagLijst]);
  const highlightsCount = useMemo(
    () => dagLijst.reduce((a, d) => a + (Array.isArray(d.extraHighlights) ? d.extraHighlights.length : 0), 0),
    [dagLijst]
  );

  const updateDag = (index: number, patch: any) => {
    setDagLijst((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (onUpdateDag) onUpdateDag(next[index]);
      return next;
    });
    setRouteSaved(false);
  };

  const addDag = () => {
    setDagLijst((prev) => {
      const nr = prev.length + 1;
      const last = prev[prev.length - 1] || {};
      const nieuw = {
        dagNr: `Dag ${nr}`,
        datum: '',
        titel: `Nieuwe etappe ${nr}`,
        startpunt: last.eindpunt || '',
        eindpunt: '',
        beschrijving: '',
        ochtendActiviteit: '',
        middagActiviteit: '',
        rijAfstandKm: 0,
        rijUren: 0,
        acsiCamping: null,
        extraHighlights: [],
        wandeling: null,
      };
      if (voegDagToe) voegDagToe();
      setExpandedDag(prev.length);
      return [...prev, nieuw];
    });
    setRouteSaved(false);
  };

  const removeDag = (index: number) => {
    setDagLijst((prev) => {
      if (prev.length <= 1) return prev;
      const next = [...prev];
      next.splice(index, 1);
      next.forEach((d, i) => {
        d.dagNr = `Dag ${i + 1}`;
      });
      if (verwijderDag) verwijderDag(index);
      return next;
    });
    setExpandedDag((cur) => (cur === index ? null : cur !== null && cur > index ? cur - 1 : cur));
    setRouteSaved(false);
  };

  const setCamping = (index: number, camping: any | null) => {
    updateDag(index, { acsiCamping: camping });
    setCampingDag(null);
    setCustomCamping(emptyCamping());
    if (camping) setToast(`Camping toegevoegd aan ${dagLijst[index]?.dagNr || `dag ${index + 1}`}`);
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
      setRouteSaved(false);
      setToast(`Highlight toegevoegd aan dag ${dagIndex + 1}`);
    } else {
      setToast('Highlight staat al op deze dag');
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
    setRouteSaved(false);
  };

  const addCustomHighlight = () => {
    if (!customHighlight.naam.trim()) return;
    const item = { ...customHighlight, id: `custom-${Date.now()}` };
    setHighlightsLijst((prev) => [item, ...prev]);
    addHighlightToDag(customHighlightDag, item);
    setCustomHighlight(emptyHighlight());
  };

  const handleSaveRoute = async () => {
    setSavingRoute(true);
    setSaveMsg(null);
    setRouteSaved(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (onOpenAuth) onOpenAuth();
        setSaveMsg('Log in om je route op te slaan in Supabase.');
        return;
      }
      const planData = {
        ...profiel,
        bestemming,
        vertrekLocatie: vertrek,
        dagPlanningsLijst: dagLijst,
        interessanteBezienswaardighedenKaart: highlightsLijst,
        updated_at: new Date().toISOString(),
      };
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
        const msg = error.message || '';
        const missingTable = msg.includes("Could not find the table") || (msg.includes('relation') && msg.includes('does not exist')) || error.code === '42P01';
        if (missingTable) {
          try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
          setSaveMsg('Supabase-tabel "reisplannen" ontbreekt nog. Route is lokaal opgeslagen; voer de migratie uit (supabase/migrations/20261117_create_reisplannen.sql) om cloud-opslag te activeren.');
          setToast('Lokaal opgeslagen (Supabase-tabel ontbreekt)');
          return;
        }
        throw error;
      }
      try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
      setRouteSaved(true);
      setSaveMsg('Route opgeslagen in Supabase.');
      setToast('Route opgeslagen');
    } catch (e: any) {
      try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify({ ...profiel, bestemming, vertrekLocatie: vertrek, dagPlanningsLijst: dagLijst, interessanteBezienswaardighedenKaart: highlightsLijst })); } catch {}
      setSaveMsg(`Opslaan in Supabase mislukt: ${e?.message || 'onbekende fout'} (route lokaal bewaard)`);
    } finally {
      setSavingRoute(false);
    }
  };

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
      setToast('PDF geexporteerd');
    } catch (e: any) {
      setToast(`PDF export mislukt: ${e?.message || 'fout'}`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: `Mijn reis naar ${bestemming}`, text: 'Bekijk mijn camperreisplanning', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setToast('Link gekopieerd');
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

  return (
    <div className="w-full space-y-5" id="pdf-export-area">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-xl text-xs flex items-center gap-2">
          <Check className="w-4 h-4" /> {toast}
        </div>
      )}

      <div className="relative rounded-3xl overflow-hidden shadow-md bg-[#0F2A33] text-white p-6 sm:p-8 border border-white/10">
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E2931] via-[#0E2931]/90 to-[#0B7A7B]/40" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#D6A23A]">Interactief reisdashboard</span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Mijn Reis</h1>
            <p className="text-sm text-gray-100">
              {vertrek} naar {bestemming}
              {startDatum ? ` - ${startDatum}` : ''}
              {eindDatum ? ` t/m ${eindDatum}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden" data-html2canvas-ignore="true">
              <button onClick={handleExportPdf} disabled={exportingPdf} className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs py-2 px-4 rounded-xl shadow-md transition flex items-center gap-2 disabled:opacity-50 cursor-pointer">
                <DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'Exporteren...' : 'Exporteer als PDF'}
              </button>
              <button onClick={handleSaveRoute} disabled={savingRoute} className={`text-xs font-black py-2 px-4 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer ${routeSaved ? 'bg-emerald-600 text-white' : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'}`}>
                <Database className="w-4 h-4" /> {savingRoute ? 'Opslaan...' : routeSaved ? 'Opgeslagen in Supabase' : 'Bewaar route in Supabase'}
              </button>
              <button onClick={handleShare} className="bg-black/30 hover:bg-black/45 text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition flex items-center gap-2 cursor-pointer">
                <Share2 className="w-3.5 h-3.5" /> Delen
              </button>
            </div>
            {saveMsg && <p className="text-[11px] text-teal-100 pt-1 print:hidden" data-html2canvas-ignore="true">{saveMsg}</p>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs sm:min-w-[260px]">
            <Stat label="Dagen" value={dagLijst.length} />
            <Stat label="Afstand" value={`${totaalKm} km`} />
            <Stat label="Campings" value={campingsCount} />
            <Stat label="Highlights" value={highlightsCount} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <InfoCard icon={<Car className="w-8 h-8 text-[#0B7A7B]" />} label="Voertuig" title={voertuigNaam} sub={`+/- ${totaalUren.toFixed(1)} uur totaal`} />
        <InfoCard icon={<MapPin className="w-8 h-8 text-[#0B7A7B]" />} label="Route" title={`${vertrek} -> ${bestemming}`} sub={`${dagLijst.length} etappes`} />
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between gap-3 print:hidden" data-html2canvas-ignore="true">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Planning</p>
            <p className="font-extrabold text-sm text-[#0B2735]">Alles bewerkbaar</p>
            <p className="text-[11px] text-gray-500">Dagen, campings, highlights</p>
          </div>
          <button onClick={() => setShowFullPlanning(true)} className="bg-[#0B2735] hover:bg-[#0B7A7B] text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1 cursor-pointer">
            <Compass className="w-4 h-4" /> Overzicht
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 space-y-3 print:hidden" data-html2canvas-ignore="true">
          <InteractieveKaart
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijst}
            bezienswaardigheden={highlightsLijst}
            onAddHighlight={addHighlightToDag}
            variant="dashboard"
          />

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-extrabold text-sm text-[#0B2735] flex items-center gap-2"><Star className="w-4 h-4 text-[#D6A23A]" /> Bezienswaardigheden en highlights</h3>
                <p className="text-[11px] text-gray-500">Voeg highlights toe aan een dag of maak een eigen highlight aan.</p>
              </div>
              <button onClick={() => setShowHighlightPicker((v) => !v)} className="text-xs font-bold text-[#0B7A7B] hover:underline cursor-pointer">
                {showHighlightPicker ? 'Sluiten' : 'Beheer highlights'}
              </button>
            </div>

            {showHighlightPicker && (
              <div className="space-y-3">
                <div className="bg-[#F8FAFB] border border-gray-200 rounded-xl p-3 space-y-2">
                  <p className="text-[11px] font-extrabold text-[#0B2735]">Eigen highlight aanmaken en toevoegen</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input value={customHighlight.naam} onChange={(e) => setCustomHighlight((p) => ({ ...p, naam: e.target.value }))} placeholder="Naam highlight" className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs" />
                    <input value={customHighlight.categorie} onChange={(e) => setCustomHighlight((p) => ({ ...p, categorie: e.target.value }))} placeholder="Categorie" className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs" />
                  </div>
                  <input value={customHighlight.beschrijving} onChange={(e) => setCustomHighlight((p) => ({ ...p, beschrijving: e.target.value }))} placeholder="Korte beschrijving" className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs" />
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={customHighlightDag} onChange={(e) => setCustomHighlightDag(Number(e.target.value))} className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-bold">
                      {dagLijst.map((d, i) => <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>)}
                    </select>
                    <button onClick={addCustomHighlight} disabled={!customHighlight.naam.trim()} className="bg-[#0B7A7B] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Toevoegen
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['Alle', 'Natuur', 'Uitzicht', 'Cultuur', 'Wandeling', 'Highlight'].map((c) => (
                    <button key={c} onClick={() => setHighlightFilter(c)} className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${highlightFilter === c ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>{c}</button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto pr-1">
                  {gefilterdeHighlights.map((hl, idx) => (
                    <div key={hl.id || `${hl.naam}-${idx}`} className="border border-gray-200 rounded-xl p-3 flex gap-3">
                      {hl.foto && <img src={hl.foto} alt={hl.naam} className="w-16 h-16 rounded-lg object-cover shrink-0" onError={(e) => { (e.target as any).src = '/homepage background.webp'; }} />}
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] uppercase font-extrabold text-[#0B7A7B]">{hl.categorie || 'Highlight'}</p>
                        <p className="font-extrabold text-xs text-[#0B2735] truncate">{hl.naam}</p>
                        <p className="text-[11px] text-gray-500 line-clamp-2">{hl.beschrijving}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <select id={`hl-dag-${idx}`} defaultValue={0} className="bg-gray-50 border border-gray-200 rounded px-2 py-1 text-[11px] font-bold flex-1 min-w-0">
                            {dagLijst.map((d, i) => <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>)}
                          </select>
                          <button onClick={() => { const sel = document.getElementById(`hl-dag-${idx}`) as HTMLSelectElement; addHighlightToDag(sel ? Number(sel.value) : 0, hl); }} className="bg-[#0B2735] hover:bg-[#0B7A7B] text-white text-[11px] font-bold px-2.5 py-1 rounded cursor-pointer">+ Dag</button>
                          <button onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((hl.naam || '') + ' ' + bestemming)}`, '_blank')} className="p-1 text-gray-500 hover:text-[#0B7A7B] cursor-pointer" title="Maps"><ExternalLink className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="xl:col-span-5 space-y-3">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-extrabold text-sm text-[#0B2735]">Dagplanning bewerken</h3>
                <p className="text-[11px] text-gray-500">Pas etappes, campings en activiteiten aan per dag.</p>
              </div>
              <button onClick={addDag} className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1 cursor-pointer print:hidden" data-html2canvas-ignore="true">
                <Plus className="w-4 h-4" /> Dag toevoegen
              </button>
            </div>

            <div className="space-y-2 max-h-[980px] overflow-y-auto pr-1">
              {dagLijst.map((dag, index) => {
                const open = expandedDag === index;
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                return (
                  <div key={index} className="border border-gray-200 rounded-2xl overflow-hidden">
                    <div className={`p-3 flex items-center gap-2 ${open ? 'bg-[#EEF5F7]' : 'bg-white'}`}>
                      <button onClick={() => setExpandedDag(open ? null : index)} className="flex-1 text-left min-w-0 cursor-pointer">
                        <div className="flex items-center gap-2 text-[11px] text-gray-500 font-semibold">
                          <span className="font-extrabold text-[#0B2735]">{dag.dagNr || `Dag ${index + 1}`}</span>
                          {dag.datum ? <span>- {dag.datum}</span> : null}
                          {camping ? <span className="bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">camping</span> : null}
                          {extra.length ? <span className="bg-amber-100 text-amber-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">* {extra.length}</span> : null}
                        </div>
                        <p className="font-extrabold text-sm text-[#0B2735] truncate">{dag.titel || `Etappe ${index + 1}`}</p>
                        <p className="text-[11px] text-gray-500 truncate">{dag.startpunt || '-'} -&gt; {dag.eindpunt || '-'} - {Number(dag.rijAfstandKm) || 0} km</p>
                      </button>
                      <button onClick={() => setExpandedDag(open ? null : index)} className="p-1.5 text-gray-500 hover:text-[#0B2735] cursor-pointer print:hidden" data-html2canvas-ignore="true">{open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</button>
                      <button onClick={() => removeDag(index)} disabled={dagLijst.length <= 1} className="p-1.5 text-gray-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer print:hidden" data-html2canvas-ignore="true" title="Verwijder dag"><Trash2 className="w-4 h-4" /></button>
                    </div>

                    {open && (
                      <div className="p-3 sm:p-4 space-y-3 border-t border-gray-200 bg-white">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Field label="Dag / label" value={dag.dagNr || ''} onChange={(v) => updateDag(index, { dagNr: v })} />
                          <Field label="Datum" value={dag.datum || ''} onChange={(v) => updateDag(index, { datum: v })} placeholder="bijv. ma 18 aug" />
                        </div>
                        <Field label="Titel etappe" value={dag.titel || ''} onChange={(v) => updateDag(index, { titel: v })} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Field label="Startpunt" value={dag.startpunt || ''} onChange={(v) => updateDag(index, { startpunt: v })} />
                          <Field label="Eindpunt" value={dag.eindpunt || ''} onChange={(v) => updateDag(index, { eindpunt: v })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <NumField label="Afstand (km)" value={dag.rijAfstandKm} onChange={(v) => updateDag(index, { rijAfstandKm: v })} />
                          <NumField label="Rijtijd (uur)" value={dag.rijUren} onChange={(v) => updateDag(index, { rijUren: v })} step={0.5} />
                        </div>
                        <Area label="Beschrijving" value={dag.beschrijving || ''} onChange={(v) => updateDag(index, { beschrijving: v })} rows={2} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Area label="Ochtendactiviteit" value={dag.ochtendActiviteit || ''} onChange={(v) => updateDag(index, { ochtendActiviteit: v })} rows={2} />
                          <Area label="Middag/avondactiviteit" value={dag.middagActiviteit || ''} onChange={(v) => updateDag(index, { middagActiviteit: v })} rows={2} />
                        </div>

                        <div className="border border-emerald-200 bg-emerald-50/60 rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-extrabold text-emerald-900 uppercase flex items-center gap-1"><Tent className="w-3.5 h-3.5" /> Camping / overnachting</p>
                            {camping ? <button onClick={() => setCamping(index, null)} className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer print:hidden" data-html2canvas-ignore="true">Verwijder</button> : null}
                          </div>
                          {camping ? (
                            <div className="space-y-2">
                              <Field label="Naam camping" value={camping.naam || ''} onChange={(v) => updateDag(index, { acsiCamping: { ...(camping || {}), naam: v } })} />
                              <Field label="Kenmerk/opmerking" value={camping.kenmerk || ''} onChange={(v) => updateDag(index, { acsiCamping: { ...(camping || {}), kenmerk: v } })} />
                            </div>
                          ) : (
                            <div className="space-y-2 print:hidden" data-html2canvas-ignore="true">
                              <p className="text-[11px] text-gray-600">Geen camping geselecteerd.</p>
                              <div className="flex flex-wrap gap-1.5">
                                {REGIO_ACSI_CAMPINGS.map((c, i) => (
                                  <button key={i} onClick={() => setCamping(index, { ...c, affiliateUrl: 'https://www.acsi.eu' })} className="text-[11px] bg-white border border-emerald-200 hover:border-[#0B7A7B] text-[#0B2735] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer text-left">{c.naam}</button>
                                ))}
                                <button onClick={() => { setCampingDag(campingDag === index ? null : index); setCustomCamping(emptyCamping()); }} className="text-[11px] bg-[#0B2735] text-white font-bold px-2.5 py-1.5 rounded-lg cursor-pointer">{campingDag === index ? 'Annuleer' : 'Eigen camping'}</button>
                              </div>
                              {campingDag === index && (
                                <div className="bg-white border border-gray-200 rounded-lg p-2 space-y-2">
                                  <input value={customCamping.naam} onChange={(e) => setCustomCamping((p) => ({ ...p, naam: e.target.value }))} placeholder="Naam camping" className="w-full bg-[#F8FAFB] border border-gray-200 rounded px-2.5 py-1.5 text-xs" />
                                  <input value={customCamping.kenmerk} onChange={(e) => setCustomCamping((p) => ({ ...p, kenmerk: e.target.value }))} placeholder="Kenmerk/opmerking" className="w-full bg-[#F8FAFB] border border-gray-200 rounded px-2.5 py-1.5 text-xs" />
                                  <button onClick={() => customCamping.naam.trim() && setCamping(index, { ...customCamping })} disabled={!customCamping.naam.trim()} className="bg-[#0B7A7B] disabled:opacity-40 text-white text-xs font-bold px-3 py-1.5 rounded cursor-pointer">Camping opslaan</button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-extrabold text-amber-900 uppercase flex items-center gap-1"><Star className="w-3.5 h-3.5" /> Bezienswaardigheden op deze dag ({extra.length})</p>
                            <button onClick={() => setShowHighlightPicker(true)} className="text-[11px] font-bold text-[#0B7A7B] hover:underline cursor-pointer print:hidden" data-html2canvas-ignore="true">+ Toevoegen</button>
                          </div>
                          {extra.length === 0 ? <p className="text-[11px] text-gray-500 italic">Nog geen highlights.</p> : (
                            <div className="space-y-1.5">
                              {extra.map((h: any, hi: number) => (
                                <div key={hi} className="bg-white border border-amber-200 rounded-lg p-2 flex items-start gap-2">
                                  <div className="flex-1 min-w-0">
                                    <input value={h.naam || h.titel || ''} onChange={(e) => { const list = [...extra]; list[hi] = { ...list[hi], naam: e.target.value }; updateDag(index, { extraHighlights: list }); }} className="w-full text-xs font-extrabold text-[#0B2735] bg-transparent border-b border-transparent focus:border-gray-300 outline-none" />
                                    <input value={h.beschrijving || ''} onChange={(e) => { const list = [...extra]; list[hi] = { ...list[hi], beschrijving: e.target.value }; updateDag(index, { extraHighlights: list }); }} placeholder="Beschrijving" className="w-full text-[11px] text-gray-600 bg-transparent outline-none mt-0.5" />
                                  </div>
                                  <button onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((h.naam || h.titel || '') + ' ' + bestemming)}`, '_blank')} className="p-1 text-gray-400 hover:text-[#0B7A7B] cursor-pointer print:hidden" data-html2canvas-ignore="true" title="Maps"><ExternalLink className="w-3.5 h-3.5" /></button>
                                  <button onClick={() => removeHighlightFromDag(index, hi)} className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer print:hidden" data-html2canvas-ignore="true" title="Verwijder"><Trash2 className="w-3.5 h-3.5" /></button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="border border-gray-200 bg-gray-50 rounded-xl p-3 space-y-2">
                          <p className="text-[11px] font-extrabold text-gray-700 uppercase flex items-center gap-1"><Footprints className="w-3.5 h-3.5" /> Wandeling (optioneel)</p>
                          {dag.wandeling ? (
                            <div className="space-y-2">
                              <Field label="Naam wandeling" value={dag.wandeling.naam || ''} onChange={(v) => updateDag(index, { wandeling: { ...(dag.wandeling || {}), naam: v } })} />
                              <div className="grid grid-cols-2 gap-2">
                                <Field label="Duur" value={dag.wandeling.duur || ''} onChange={(v) => updateDag(index, { wandeling: { ...(dag.wandeling || {}), duur: v } })} placeholder="bijv. 2 uur" />
                                <NumField label="Afstand (km)" value={dag.wandeling.afstandKm} onChange={(v) => updateDag(index, { wandeling: { ...(dag.wandeling || {}), afstandKm: v } })} step={0.5} />
                              </div>
                              <button onClick={() => updateDag(index, { wandeling: null })} className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer print:hidden" data-html2canvas-ignore="true">Wandeling verwijderen</button>
                            </div>
                          ) : (
                            <button onClick={() => updateDag(index, { wandeling: { naam: '', duur: '', afstandKm: 0 } })} className="text-xs font-bold text-[#0B7A7B] hover:underline cursor-pointer print:hidden" data-html2canvas-ignore="true">+ Wandeling toevoegen</button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
        <h3 className="font-extrabold text-sm text-[#0B2735] flex items-center gap-2 mb-3"><Compass className="w-4 h-4 text-[#0B7A7B]" /> Volledige planning per dag (export/overzicht)</h3>
        <div className="space-y-3">
          {dagLijst.map((dag, i) => {
            const camping = dag.acsiCamping || dag.camping;
            const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
            return (
              <div key={i} className="border border-gray-200 rounded-xl overflow-hidden" style={{ breakInside: 'avoid' }}>
                <div className="bg-[#0F2A33] text-white p-3 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                    <p className="text-xs text-teal-200">{dag.startpunt || '-'} -&gt; {dag.eindpunt || '-'} {dag.datum ? `- ${dag.datum}` : ''}</p>
                  </div>
                  <span className="text-xs font-bold bg-white/10 px-2 py-1 rounded-full whitespace-nowrap">{Number(dag.rijAfstandKm) || 0} km - {Number(dag.rijUren) || 0} u</span>
                </div>
                <div className="p-3 space-y-2 text-xs text-[#0B2735]">
                  {dag.beschrijving ? <p className="bg-gray-50 border border-gray-100 rounded-lg p-2.5 leading-relaxed">{dag.beschrijving}</p> : null}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-lg p-2.5"><p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p><p>{dag.ochtendActiviteit || '-'}</p></div>
                    <div className="bg-[#FFF8E8] border border-amber-200 rounded-lg p-2.5"><p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag/avond</p><p>{dag.middagActiviteit || '-'}</p></div>
                  </div>
                  {dag.wandeling?.naam ? <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5"><p className="text-[10px] font-extrabold uppercase text-amber-900 mb-1 flex items-center gap-1"><Footprints className="w-3 h-3" /> Wandeling</p><p className="font-bold">{dag.wandeling.naam}</p><p className="text-gray-600">{dag.wandeling.duur || ''} {dag.wandeling.afstandKm ? `- ${dag.wandeling.afstandKm} km` : ''}</p></div> : null}
                  {camping?.naam ? <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5"><p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-1 flex items-center gap-1"><Tent className="w-3 h-3" /> Camping</p><p className="font-bold">{camping.naam}</p>{camping.kenmerk ? <p className="text-emerald-700">{camping.kenmerk}</p> : null}</div> : null}
                  {extra.length ? <div className="bg-white border border-gray-200 rounded-lg p-2.5"><p className="text-[10px] font-extrabold uppercase text-amber-900 mb-1 flex items-center gap-1"><Star className="w-3 h-3" /> Bezienswaardigheden</p><ul className="space-y-1">{extra.map((h: any, hi: number) => <li key={hi}><span className="font-bold">{h.naam || h.titel}</span>{h.beschrijving ? <span className="text-gray-600"> - {h.beschrijving}</span> : null}</li>)}</ul></div> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showFullPlanning && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-5xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-[#0B2735] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1"><Compass className="w-3.5 h-3.5" /> Volledige reisplanning</p>
                <h3 className="text-xl font-black">{bestemming}</h3>
                <p className="text-xs text-gray-300">{dagLijst.length} dagen - {totaalKm} km - {totaalUren.toFixed(1)} uur</p>
              </div>
              <button onClick={() => setShowFullPlanning(false)} className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {dagLijst.map((dag, i) => {
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                return (
                  <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden">
                    <div className="bg-[#0F2A33] text-white p-4 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                        <p className="text-xs text-teal-200">{dag.startpunt || '-'} -&gt; {dag.eindpunt || '-'} {dag.datum ? `- ${dag.datum}` : ''}</p>
                      </div>
                      <span className="text-xs font-bold bg-white/10 px-2 py-1 rounded-full whitespace-nowrap">{Number(dag.rijAfstandKm) || 0} km - {Number(dag.rijUren) || 0} u</span>
                    </div>
                    <div className="p-4 space-y-2 text-xs text-[#0B2735]">
                      {dag.beschrijving ? <p className="bg-gray-50 border border-gray-100 rounded-xl p-3 leading-relaxed">{dag.beschrijving}</p> : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-xl p-3"><p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p><p>{dag.ochtendActiviteit || '-'}</p></div>
                        <div className="bg-[#FFF8E8] border border-amber-200 rounded-xl p-3"><p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag/avond</p><p>{dag.middagActiviteit || '-'}</p></div>
                      </div>
                      {dag.wandeling?.naam ? <div className="bg-amber-50 border border-amber-200 rounded-xl p-3"><p className="text-[10px] font-extrabold uppercase text-amber-900 mb-1 flex items-center gap-1"><Footprints className="w-3 h-3" /> Wandeling</p><p className="font-bold">{dag.wandeling.naam}</p><p className="text-gray-600">{dag.wandeling.duur || ''} {dag.wandeling.afstandKm ? `- ${dag.wandeling.afstandKm} km` : ''}</p></div> : null}
                      {camping?.naam ? <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3"><p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-1 flex items-center gap-1"><Tent className="w-3 h-3" /> Camping</p><p className="font-bold">{camping.naam}</p>{camping.kenmerk ? <p className="text-emerald-700">{camping.kenmerk}</p> : null}</div> : null}
                      {extra.length ? <div className="bg-white border border-gray-200 rounded-xl p-3"><p className="text-[10px] font-extrabold uppercase text-amber-900 mb-1 flex items-center gap-1"><Star className="w-3 h-3" /> Bezienswaardigheden</p><ul className="space-y-1">{extra.map((h: any, hi: number) => <li key={hi}><span className="font-bold">{h.naam || h.titel}</span>{h.beschrijving ? <span className="text-gray-600"> - {h.beschrijving}</span> : null}</li>)}</ul></div> : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2 shrink-0">
              <button onClick={handleExportPdf} disabled={exportingPdf} className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-extrabold px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50"><DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'Bezig...' : 'Exporteer PDF'}</button>
              <button onClick={() => setShowFullPlanning(false)} className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer">Sluiten</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return <div className="bg-white/10 border border-white/15 rounded-xl p-3"><p className="text-gray-300 text-[10px] uppercase font-bold">{label}</p><p className="text-lg font-black">{value}</p></div>;
}

function InfoCard({ icon, label, title, sub }: { icon: any; label: string; title: string; sub: string }) {
  return <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-3">{icon}<div className="min-w-0"><p className="text-[10px] font-bold text-gray-400 uppercase">{label}</p><p className="font-extrabold text-sm text-[#0B2735] truncate">{title}</p><p className="text-[11px] text-gray-500">{sub}</p></div></div>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div><label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{label}</label><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full bg-[#F8FAFB] border border-gray-200 rounded-lg px-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]" /></div>;
}

function NumField({ label, value, onChange, step = 1 }: { label: string; value: any; onChange: (v: number) => void; step?: number }) {
  return <div><label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{label}</label><input type="number" step={step} value={Number(value) || 0} onChange={(e) => onChange(Number(e.target.value))} className="w-full bg-[#F8FAFB] border border-gray-200 rounded-lg px-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]" /></div>;
}

function Area({ label, value, onChange, rows = 2 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return <div><label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{label}</label><textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-[#F8FAFB] border border-gray-200 rounded-lg px-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B] resize-y" /></div>;
}
