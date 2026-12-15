'use client';

import React, { useState, useEffect } from 'react';
import { X, Upload, ChevronLeft, ChevronRight, Wrench, Trash2 } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'JOUW_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'JOUW_SUPABASE_ANON_KEY'
);

const VOORZIENINGEN_GROEPEN = [
  { key: 'huisdieren_toegestaan', label: 'Huisdieren toegestaan' },
  { key: 'keuken', label: 'Volledige keuken' },
  { key: 'douche', label: 'Eigen douche' },
  { key: 'toilet', label: 'Toilet aan boord' },
  { key: 'airco', label: 'Airconditioning' },
  { key: 'zonnepaneel', label: 'Zonnepanelen' },
  { key: 'verwarming', label: 'Standverwarming' },
  { key: 'koelkast', label: 'Koelkast met vriesvak' },
  { key: 'navigatie', label: 'GPS / Navigatie' },
  { key: 'achteruitrijcamera', label: 'Achteruitrijcamera' },
  { key: 'cruisecontrol', label: 'Cruise Control' },
];

export default function BeheerVoertuigModal({ isOpen, onClose, voertuig, currentUser, initialTab, onVoertuigUpdated }: any) {
  const [activeTab, setActiveTab] = useState<'algemeen' | 'fotos' | 'kalender' | 'voorzieningen'>('algemeen');
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  const [formData, setFormData] = useState({
    title: '', type: 'Camper', prijs: '130', kenteken: '', bouwjaar: 2023, kilometerstand: '15000',
    personen: 4, slaapplaatsen: 4, transmissie: 'Automaat', brandstof: 'Diesel', omschrijving: '',
    apk_datum: '', onderhoud_datum: '', banden_datum: '', olie_datum: '',
    geblokkeerde_datums: [] as string[],
    huisdieren_toegestaan: true, keuken: true, douche: false, toilet: false, airco: true,
    zonnepaneel: true, verwarming: true, koelkast: true, navigatie: true, achteruitrijcamera: true, cruisecontrol: true,
  });

  const [fotoUrls, setFotoUrls] = useState<string[]>([]);
  const [nieuweBestanden, setNieuweBestanden] = useState<File[]>([]);
  const [rangeStart, setRangeStart] = useState<{ date: string; mode: 'block' | 'free' } | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (voertuig) {
      const formatDateForInput = (dateStr?: string) => {
        if (!dateStr) return '';
        if (dateStr.includes('-') && dateStr.split('-')[0].length === 4) return dateStr;
        const parts = dateStr.split('-');
        if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
        return dateStr;
      };

      setFormData({
        title: voertuig.title || '',
        type: voertuig.type || 'Camper',
        prijs: voertuig.prijs ? String(voertuig.prijs).replace(/[^0-9]/g, '') : '130',
        kenteken: voertuig.kenteken || '',
        bouwjaar: voertuig.bouwjaar || 2023,
        kilometerstand: voertuig.kilometerstand || '15000',
        personen: voertuig.personen || 4,
        slaapplaatsen: voertuig.slaapplaatsen || 4,
        transmissie: voertuig.transmissie || 'Automaat',
        brandstof: voertuig.brandstof || 'Diesel',
        omschrijving: voertuig.omschrijving || '',
        apk_datum: formatDateForInput(voertuig.apk_datum),
        onderhoud_datum: formatDateForInput(voertuig.onderhoud_datum),
        banden_datum: formatDateForInput(voertuig.banden_datum),
        olie_datum: formatDateForInput(voertuig.olie_datum),
        geblokkeerde_datums: voertuig.geblokkeerde_datums || [],
        huisdieren_toegestaan: voertuig.huisdieren_toegestaan ?? true,
        keuken: voertuig.keuken ?? true,
        douche: voertuig.douche ?? false,
        toilet: voertuig.toilet ?? false,
        airco: voertuig.airco ?? true,
        zonnepaneel: voertuig.zonnepaneel ?? true,
        verwarming: voertuig.verwarming ?? true,
        koelkast: voertuig.koelkast ?? true,
        navigatie: voertuig.navigatie ?? true,
        achteruitrijcamera: voertuig.achteruitrijcamera ?? true,
        cruisecontrol: voertuig.cruisecontrol ?? true,
      });
      setFotoUrls(voertuig.foto_urls && voertuig.foto_urls.length > 0 ? voertuig.foto_urls : ['/homepage background.webp']);
      setNieuweBestanden([]);
      setRangeStart(null);
      setShowDeleteConfirm(false);
    }
  }, [voertuig]);

  if (!isOpen || !voertuig) return null;

  const executeZetInactief = async () => {
    try {
      const { error } = await supabase
        .from('voertuigen')
        .update({ status: 'Inactief' })
        .eq('id', voertuig.id);

      if (error) throw error;

      onVoertuigUpdated({ ...voertuig, status: 'Inactief' });
      alert('🔒 Advertentie succesvol op inactief gezet en verwijderd uit het overzicht.');
      onClose();
    } catch (err: any) {
      alert('⚠️ Fout bij op inactief zetten: ' + (err.message || 'Onbekende fout'));
    }
  };

  const getMaandenVoorJaar = (jaar: number) => {
    const maandNamen = [
      'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
      'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'
    ];
    return maandNamen.map((naam, index) => {
      const eersteDag = new Date(jaar, index, 1);
      let startDag = eersteDag.getDay() - 1;
      if (startDag === -1) startDag = 6;

      const aantalDagen = new Date(jaar, index + 1, 0).getDate();
      const maandNummer = index + 1;
      const prefix = `${jaar}-${maandNummer < 10 ? '0' + maandNummer : maandNummer}`;

      return { naam: `${naam} ${jaar}`, startDag, aantal: aantalDagen, prefix };
    });
  };

  const maandenLijst = getMaandenVoorJaar(selectedYear);

  const handleDagClick = (dagDatum: string) => {
    const isGeblokkeerd = formData.geblokkeerde_datums.includes(dagDatum);
    const targetMode = isGeblokkeerd ? 'free' : 'block';

    if (!rangeStart) {
      setRangeStart({ date: dagDatum, mode: targetMode });
    } else {
      const start = new Date(rangeStart.date);
      const end = new Date(dagDatum);
      const minDate = start < end ? start : end;
      const maxDate = start < end ? end : start;

      const newBlocked = new Set(formData.geblokkeerde_datums);
      let curr = new Date(minDate);
      
      while (curr <= maxDate) {
        const dStr = curr.toISOString().split('T')[0];
        if (rangeStart.mode === 'block') newBlocked.add(dStr);
        else newBlocked.delete(dStr);
        curr.setDate(curr.getDate() + 1);
      }
      
      setFormData({ ...formData, geblokkeerde_datums: Array.from(newBlocked) });
      setRangeStart(null);
    }
  };

  const handleNieuweFotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setNieuweBestanden(prev => [...prev, ...filesArray]);
      const previews = filesArray.map(f => URL.createObjectURL(f));
      setFotoUrls(prev => [...prev, ...previews]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      let finalFotoUrls = [...fotoUrls.filter(url => url.startsWith('http') || url.startsWith('/'))];
      
      for (const file of nieuweBestanden) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser?.id || 'user'}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage.from('voertuigen').upload(fileName, file);
        if (uploadError) {
          throw new Error('Supabase Storage upload fout: ' + uploadError.message);
        } else {
          const { data: publicUrlData } = supabase.storage.from('voertuigen').getPublicUrl(fileName);
          if (publicUrlData?.publicUrl) finalFotoUrls.push(publicUrlData.publicUrl);
        }
      }

      if (finalFotoUrls.length === 0) finalFotoUrls = ['/homepage background.webp'];

      const payload = {
        title: formData.title,
        type: formData.type,
        prijs: `€ ${formData.prijs} p/nacht`,
        kenteken: formData.kenteken.toUpperCase(),
        bouwjaar: Number(formData.bouwjaar),
        kilometerstand: formData.kilometerstand,
        personen: Number(formData.personen),
        slaapplaatsen: Number(formData.slaapplaatsen),
        transmissie: formData.transmissie,
        brandstof: formData.brandstof,
        omschrijving: formData.omschrijving,
        apk_datum: formData.apk_datum || null,
        onderhoud_datum: formData.onderhoud_datum || null,
        banden_datum: formData.banden_datum || null,
        olie_datum: formData.olie_datum || null,
        geblokkeerde_datums: formData.geblokkeerde_datums,
        foto_urls: finalFotoUrls,
        huisdieren_toegestaan: formData.huisdieren_toegestaan,
        keuken: formData.keuken,
        douche: formData.douche,
        toilet: formData.toilet,
        airco: formData.airco,
        zonnepaneel: formData.zonnepaneel,
        verwarming: formData.verwarming,
        koelkast: formData.koelkast,
        navigatie: formData.navigatie,
        achteruitrijcamera: formData.achteruitrijcamera,
        cruisecontrol: formData.cruisecontrol,
      };

      const { data, error } = await supabase
        .from('voertuigen')
        .update(payload)
        .eq('id', voertuig.id)
        .select();

      if (error) throw new Error('Supabase Database update fout: ' + error.message);

      if (data && data[0]) onVoertuigUpdated(data[0]);
      else onVoertuigUpdated({ ...voertuig, ...payload, id: voertuig.id });
      
      alert('✨ Wijzigingen succesvol opgeslagen!');
      onClose();
    } catch (err: any) {
      alert('⚠️ Opslaan mislukt: ' + (err.message || 'Onbekende fout'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100000] bg-navy/75 backdrop-blur-md flex justify-center items-center p-4">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative">
        
        {showDeleteConfirm && (
          <div className="absolute inset-0 z-[200000] bg-navy/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5 text-center border border-gray-100">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
                <Trash2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-black text-navy text-lg">Advertentie verwijderen?</h4>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Weet je zeker dat je <span className="font-bold text-navy">"{voertuig.title}"</span> wilt verwijderen? De advertentie wordt direct uit het overzicht gehaald.
                </p>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button type="button" onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-gray-100 hover:bg-gray-200 text-navy font-bold py-3 rounded-2xl transition text-xs cursor-pointer">
                  Annuleren
                </button>
                <button type="button" onClick={executeZetInactief} className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-2xl transition text-xs shadow-md cursor-pointer">
                  Ja, verwijderen
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="px-8 py-6 bg-navy text-white flex justify-between items-center shrink-0">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-teal">Verhuurder Portaal • Beheer</span>
            <h3 className="font-extrabold text-xl mt-0.5">{voertuig.title} beheren</h3>
          </div>
          <div className="flex items-center space-x-3">
            <button type="button" onClick={() => setShowDeleteConfirm(true)} className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white transition cursor-pointer flex items-center gap-1.5 text-xs font-bold px-3" title="Advertentie verwijderen">
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Advertentie verwijderen</span>
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex border-b border-gray-200 bg-sand/50 px-8 pt-3 shrink-0 text-xs font-bold gap-6">
          <button type="button" onClick={() => setActiveTab('algemeen')} className={`pb-3 border-b-2 transition cursor-pointer ${activeTab === 'algemeen' ? 'border-teal text-navy' : 'border-transparent text-gray-400 hover:text-navy'}`}>Algemeen & Onderhoud</button>
          <button type="button" onClick={() => setActiveTab('fotos')} className={`pb-3 border-b-2 transition cursor-pointer ${activeTab === 'fotos' ? 'border-teal text-navy' : 'border-transparent text-gray-400 hover:text-navy'}`}>Foto's Beheren</button>
          <button type="button" onClick={() => setActiveTab('kalender')} className={`pb-3 border-b-2 transition cursor-pointer ${activeTab === 'kalender' ? 'border-teal text-navy' : 'border-transparent text-gray-400 hover:text-navy'}`}>Beschikbaarheid & Kalender</button>
          <button type="button" onClick={() => setActiveTab('voorzieningen')} className={`pb-3 border-b-2 transition cursor-pointer ${activeTab === 'voorzieningen' ? 'border-teal text-navy' : 'border-transparent text-gray-400 hover:text-navy'}`}>Voorzieningen</button>
        </div>

        <form onSubmit={handleSave} className="p-8 overflow-y-auto space-y-6 text-xs flex-1">
          {activeTab === 'algemeen' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-navy block mb-1.5">Naam / Model *</label>
                  <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 text-sm outline-none bg-white" required />
                </div>
                <div>
                  <label className="font-bold text-navy block mb-1.5">Kenteken *</label>
                  <input type="text" value={formData.kenteken} onChange={(e) => setFormData({ ...formData, kenteken: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 text-sm outline-none uppercase bg-white" required />
                </div>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1.5">Uitgebreide omschrijving over de camper</label>
                <textarea value={formData.omschrijving} onChange={(e) => setFormData({ ...formData, omschrijving: e.target.value })} rows={4} className="w-full p-3.5 rounded-2xl border border-gray-200 text-sm outline-none resize-none bg-white" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-navy block mb-1.5">Prijs per nacht (€) *</label>
                  <input type="number" value={formData.prijs} onChange={(e) => setFormData({ ...formData, prijs: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 text-sm outline-none bg-white" required />
                </div>
                <div>
                  <label className="font-bold text-navy block mb-1.5">Bouwjaar *</label>
                  <input type="number" value={formData.bouwjaar} onChange={(e) => setFormData({ ...formData, bouwjaar: Number(e.target.value) })} className="w-full p-3.5 rounded-2xl border border-gray-200 text-sm outline-none bg-white" required />
                </div>
              </div>

              <div className="p-5 bg-amber-50/60 rounded-2xl border border-amber-200/60 space-y-3">
                <label className="font-bold text-navy block flex items-center gap-1.5 text-sm">
                  <Wrench className="w-4 h-4 text-amber-600" /> Onderhoud & Service (Privé herinneringen)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">APK Datum</label>
                    <input type="date" value={formData.apk_datum} onChange={(e) => setFormData({ ...formData, apk_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">Grote Onderhoudsbeurt</label>
                    <input type="date" value={formData.onderhoud_datum} onChange={(e) => setFormData({ ...formData, onderhoud_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">Bandenwissel / Controle</label>
                    <input type="date" value={formData.banden_datum} onChange={(e) => setFormData({ ...formData, banden_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">Olie Verversen</label>
                    <input type="date" value={formData.olie_datum} onChange={(e) => setFormData({ ...formData, olie_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'fotos' && (
            <div className="space-y-4">
              <label className="font-bold text-navy block text-sm">Voertuigfoto's beheren & Toevoegen</label>
              <div className="border-2 border-dashed border-gray-300 rounded-3xl p-6 text-center bg-sand/30 relative hover:border-teal transition cursor-pointer">
                <input type="file" multiple accept="image/*" onChange={handleNieuweFotoUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                <Upload className="w-8 h-8 text-teal mx-auto mb-2" />
                <span className="font-bold text-navy text-xs">Klik of sleep extra foto's hierheen om toe te voegen</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4">
                {fotoUrls.map((url, idx) => (
                  <div key={idx} className="relative h-32 rounded-2xl overflow-hidden border border-gray-200 shadow-sm bg-gray-100 group">
                    <img src={url} alt={`voertuig-${idx}`} className="w-full h-full object-cover" />
                    <button type="button" onClick={() => setFotoUrls(fotoUrls.filter((_, i) => i !== idx))} className="absolute top-2 right-2 bg-red-600 text-white rounded-full p-1.5 cursor-pointer shadow-md hover:bg-red-700 transition">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'kalender' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                <div>
                  <h4 className="font-extrabold text-navy text-sm">Beheer Beschikbaarheid</h4>
                </div>
                <div className="flex items-center space-x-3 bg-sand/60 px-4 py-2 rounded-2xl border border-gray-200">
                  <button type="button" onClick={() => setSelectedYear(prev => prev - 1)} className="p-1 rounded-xl bg-white text-navy hover:bg-teal hover:text-white transition cursor-pointer shadow-sm"><ChevronLeft className="w-4 h-4" /></button>
                  <span className="font-black text-navy text-sm w-16 text-center">{selectedYear}</span>
                  <button type="button" onClick={() => setSelectedYear(prev => prev + 1)} className="p-1 rounded-xl bg-white text-navy hover:bg-teal hover:text-white transition cursor-pointer shadow-sm"><ChevronRight className="w-4 h-4" /></button>
                </div>
              </div>

              <div className="space-y-6 max-h-[340px] overflow-y-auto pr-2">
                {maandenLijst.map((m) => (
                  <div key={m.prefix} className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
                    <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                      <h5 className="font-extrabold text-navy text-xs uppercase tracking-wider">{m.naam}</h5>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-gray-400 pb-1">
                      <span>Ma</span><span>Di</span><span>Wo</span><span>Do</span><span>Vr</span><span>Za</span><span>Zo</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: m.startDag }).map((_, idx) => <div key={`empty-${idx}`} />)}
                      {Array.from({ length: m.aantal }, (_, index) => {
                        const dagNum = index + 1;
                        const dagStr = `${m.prefix}-${dagNum < 10 ? '0' + dagNum : dagNum}`;
                        const isGeblokkeerd = formData.geblokkeerde_datums.includes(dagStr);
                        const isStart = rangeStart?.date === dagStr;

                        return (
                          <button
                            key={dagStr}
                            type="button"
                            onClick={() => handleDagClick(dagStr)}
                            className={`h-9 rounded-xl flex items-center justify-center font-bold text-xs transition cursor-pointer shadow-sm ${
                              isStart ? 'bg-amber-400 text-navy ring-2 ring-navy scale-105' : isGeblokkeerd ? 'bg-rose-500 text-white' : 'bg-teal/10 text-navy hover:bg-teal hover:text-white border border-teal/20'
                            }`}
                          >
                            {dagNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'voorzieningen' && (
            <div className="space-y-4">
              <span className="font-bold text-sm text-navy block">Voorzieningen & Comfort aanpassen</span>
              <div className="grid grid-cols-2 gap-3">
                {VOORZIENINGEN_GROEPEN.map((item) => (
                  <label key={item.key} className="flex items-center space-x-2 p-3 rounded-xl border border-gray-200 cursor-pointer bg-white">
                    <input type="checkbox" checked={Boolean(formData[item.key as keyof typeof formData])} onChange={(e) => setFormData({ ...formData, [item.key]: e.target.checked })} />
                    <span className="font-semibold text-navy">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-6 border-t gap-3">
            <button type="button" onClick={onClose} className="px-5 py-3 font-bold text-gray-600 bg-gray-100 rounded-2xl cursor-pointer hover:bg-gray-200 transition">Annuleren</button>
            <button type="submit" disabled={loading} className="bg-teal text-white px-8 py-3 rounded-2xl font-bold cursor-pointer shadow-md hover:opacity-90 transition">{loading ? 'Bezig met opslaan...' : 'Wijzigingen opslaan'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}