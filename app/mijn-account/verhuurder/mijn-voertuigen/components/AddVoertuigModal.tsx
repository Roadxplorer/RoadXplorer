'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, ChevronLeft, ChevronRight, Wrench, Dog, Utensils, Droplet, ShieldCheck, Snowflake, Sun, Flame, Refrigerator, Navigation, Camera, Gauge, Check, MapPin, Lock, FileText, Award, Cigarette, Globe, Mountain, Music, Calendar } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { haalVerhuurderInstellingen } from '@/lib/verhuurder';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'JOUW_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'JOUW_SUPABASE_ANON_KEY'
);

const VOORZIENINGEN_GROEPEN = [
  { key: 'keuken', label: 'Volledige keuken', icon: Utensils },
  { key: 'douche', label: 'Eigen douche', icon: Droplet },
  { key: 'toilet', label: 'Toilet aan boord', icon: ShieldCheck },
  { key: 'airco', label: 'Airconditioning', icon: Snowflake },
  { key: 'zonnepaneel', label: 'Zonnepanelen', icon: Sun },
  { key: 'verwarming', label: 'Standverwarming', icon: Flame },
  { key: 'koelkast', label: 'Koelkast met vriesvak', icon: Refrigerator },
  { key: 'navigatie', label: 'GPS / Navigatie', icon: Navigation },
  { key: 'achteruitrijcamera', label: 'Achteruitrijcamera', icon: Camera },
  { key: 'cruisecontrol', label: 'Cruise Control', icon: Gauge },
];

const HUISREGELS_GROEPEN = [
  { key: 'huisdieren_toegestaan', label: 'Huisdieren toegestaan', icon: Dog },
  { key: 'roken_toegestaan', label: 'Roken toegestaan', icon: Cigarette },
  { key: 'buitenland_toegestaan', label: 'Buitenland toegestaan', icon: Globe },
  { key: 'wintersport_toegestaan', label: 'Wintersport toegestaan', icon: Snowflake },
  { key: 'festivals_toegestaan', label: 'Festivals toegestaan', icon: Music },
  { key: 'bergen_toegestaan', label: 'Bergen toegestaan', icon: Mountain },
];

const INITIAL_FORM_DATA = {
  title: '',
  type: 'Camper',
  model: 'Buscamper',
  prijs: '',
  kenteken: '',
  bouwjaar: '',
  gewicht: '',
  lengte: '',
  breedte: '',
  hoogte: '',
  kilometerstand: '',
  personen: '',
  slaapplaatsen: '',
  transmissie: 'Automaat',
  brandstof: 'Diesel',
  omschrijving: '',
  apk_datum: '',
  onderhoud_datum: '',
  banden_datum: '',
  olie_datum: '',
  geblokkeerde_datums: [] as string[],
  keuken: false,
  douche: false,
  toilet: false,
  airco: false,
  zonnepaneel: false,
  verwarming: false,
  koelkast: false,
  navigatie: false,
  achteruitrijcamera: false,
  cruisecontrol: false,
  // Locatie & Verhuurder
  ophaal_locatie: '',
  verhuurder_naam: '',
  verhuurder_adres: '',
  verhuurder_postcode: '',
  verhuurder_plaats: '',
  rijbewijs_type: 'B',
  // Huurvoorwaarden & Huisregels
  huurvoorwaarden: '',
  minimaal_aantal_dagen: '',
  inbegrepen_kilometers: 'Onbeperkt' as number | 'Onbeperkt',
  huisdieren_toegestaan: false,
  roken_toegestaan: false,
  buitenland_toegestaan: false,
  wintersport_toegestaan: false,
  festivals_toegestaan: false,
  bergen_toegestaan: false
};

export default function AddVoertuigModal({ isOpen, onClose, currentUser, onVoertuigAdded }: any) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [rangeStart, setRangeStart] = useState<{ date: string; mode: 'block' | 'free' } | null>(null);

  // Huisregels uit "Mijn Verhuur" vooraf invullen bij een nieuw voertuig.
  const prefillRef = useRef(false);
  useEffect(() => {
    if (!isOpen || prefillRef.current) return;
    const uid = currentUser?.id;
    if (!uid) return;
    prefillRef.current = true;
    haalVerhuurderInstellingen(uid).then((inst) => {
      if (!inst) return;
      setFormData((prev) => ({
        ...prev,
        ...inst,
        inbegrepen_kilometers:
          inst.inbegrepen_kilometers === 'Onbeperkt' ? 'Onbeperkt' : Number(inst.inbegrepen_kilometers) || 0,
      }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentUser]);

  // Modal en akkoordvinkjes voor publicatie
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [agreeBelasting, setAgreeBelasting] = useState(false);
  const [agreeEigenaar, setAgreeEigenaar] = useState(false);
  const [agreeApk, setAgreeApk] = useState(false);
  const [agreeVoorwaarden, setAgreeVoorwaarden] = useState(false);

  const resetForm = () => {
    setFormData(INITIAL_FORM_DATA);
    setSelectedFiles([]);
    setPreviewUrls([]);
    setRangeStart(null);
    setStep(1);
    setSelectedYear(2026);
    setShowPublishModal(false);
    setAgreeBelasting(false);
    setAgreeEigenaar(false);
    setAgreeApk(false);
    setAgreeVoorwaarden(false);
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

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

      return {
        naam: `${naam} ${jaar}`,
        startDag,
        aantal: aantalDagen,
        prefix
      };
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
        if (rangeStart.mode === 'block') {
          newBlocked.add(dStr);
        } else {
          newBlocked.delete(dStr);
        }
        curr.setDate(curr.getDate() + 1);
      }

      setFormData({ ...formData, geblokkeerde_datums: Array.from(newBlocked) });
      setRangeStart(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...filesArray]);
      const newPreviews = filesArray.map((file) => URL.createObjectURL(file));
      setPreviewUrls((prev) => [...prev, ...newPreviews]);
    }
  };

  const removePhoto = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    setPreviewUrls(prev => prev.filter((_, i) => i !== index));
  };

  const handlePreSubmit = () => {
    if (!currentUser) {
      alert('Je moet ingelogd zijn om een voertuig toe te voegen.');
      return;
    }
    if (!formData.title || !formData.kenteken || !formData.prijs || !formData.ophaal_locatie) {
      alert('Vul in stap 1 alle verplichte velden (*) in (inclusief ophaal locatie).');
      setStep(1);
      return;
    }
    setShowPublishModal(true);
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const uploadedImageUrls: string[] = [];
      for (const file of selectedFiles) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser.id}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('voertuigen').upload(fileName, file);
        if (uploadError) {
          throw new Error('Storage upload mislukt: ' + uploadError.message);
        } else {
          const { data: publicUrlData } = supabase.storage.from('voertuigen').getPublicUrl(fileName);
          if (publicUrlData?.publicUrl) uploadedImageUrls.push(publicUrlData.publicUrl);
        }
      }

      const isCamper = formData.type === 'Camper';

      const payload = {
        user_id: currentUser.id,
        title: formData.title,
        type: formData.type,
        model: formData.model,
        prijs: `€ ${formData.prijs} p/nacht`,
        kenteken: formData.kenteken.toUpperCase(),
        bouwjaar: formData.bouwjaar ? Number(formData.bouwjaar) : null,
        gewicht: formData.gewicht ? Number(formData.gewicht) : null,
        lengte: formData.lengte ? Number(formData.lengte) : null,
        breedte: formData.breedte ? Number(formData.breedte) : null,
        hoogte: formData.hoogte ? Number(formData.hoogte) : null,
        kilometerstand: formData.kilometerstand,
        personen: formData.personen !== '' ? Number(formData.personen) : null,
        slaapplaatsen: formData.slaapplaatsen !== '' ? Number(formData.slaapplaatsen) : null,
        transmissie: isCamper ? formData.transmissie : null,
        brandstof: isCamper ? formData.brandstof : null,
        omschrijving: formData.omschrijving,
        apk_datum: isCamper ? (formData.apk_datum || null) : null,
        onderhoud_datum: formData.onderhoud_datum || null,
        banden_datum: formData.banden_datum || null,
        olie_datum: isCamper ? (formData.olie_datum || null) : null,
        geblokkeerde_datums: formData.geblokkeerde_datums,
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
        foto_urls: uploadedImageUrls,
        status: 'Actief',
        rating: '5.0 (Nieuw)',
        // Locatie & Verhuurder
        ophaal_locatie: formData.ophaal_locatie,
        verhuurder_id: currentUser?.id ?? null,
        verhuurder_naam: formData.verhuurder_naam,
        verhuurder_adres: formData.verhuurder_adres,
        verhuurder_postcode: formData.verhuurder_postcode,
        verhuurder_plaats: formData.verhuurder_plaats,
        rijbewijs_type: formData.rijbewijs_type,
        // Huurvoorwaarden & Huisregels
        huurvoorwaarden: formData.huurvoorwaarden,
        minimaal_aantal_dagen: formData.minimaal_aantal_dagen !== '' ? Number(formData.minimaal_aantal_dagen) : null,
        inbegrepen_kilometers: formData.inbegrepen_kilometers,
        huisdieren_toegestaan: formData.huisdieren_toegestaan,
        roken_toegestaan: formData.roken_toegestaan,
        buitenland_toegestaan: formData.buitenland_toegestaan,
        wintersport_toegestaan: formData.wintersport_toegestaan,
        festivals_toegestaan: formData.festivals_toegestaan,
        bergen_toegestaan: formData.bergen_toegestaan
      };

      const { data, error } = await supabase.from('voertuigen').insert([payload]).select();
      if (error) throw error;
      if (data) {
        onVoertuigAdded(data[0]);
        alert('✨ Voertuig succesvol toegevoegd en gepubliceerd op RoadXplorer!');
        handleClose();
      }
    } catch (err: any) {
      alert('Fout bij opslaan: ' + (err.message || 'Onbekende fout'));
    } finally {
      setLoading(false);
    }
  };

  const isCamper = formData.type === 'Camper';

  return (
    <div className="fixed inset-0 z-[100000] bg-slate-950/80 backdrop-blur-md flex justify-center items-center p-4">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-gray-100 relative">
        
        {/* Header met Stappenindicator */}
        <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center shrink-0 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-extrabold tracking-widest text-[#0d9488] bg-[#0d9488]/10 px-2.5 py-0.5 rounded-full">
                Verhuurder Portaal
              </span>
              <span className="text-xs text-gray-400 font-semibold">• Stap {step} van 5</span>
            </div>
            <h3 className="font-black text-xl tracking-tight">Nieuw Voertuig Registreren</h3>
          </div>
          <button type="button" onClick={handleClose} className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 transition text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress bar onder header */}
        <div className="w-full bg-gray-100 h-1.5 shrink-0">
          <div 
            className="bg-[#0d9488] h-full transition-all duration-300 ease-out" 
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        <form onSubmit={(e) => e.preventDefault()} className="p-8 overflow-y-auto space-y-6 text-xs flex-1 bg-slate-50/50">
          
          {step === 1 && (
            <div className="space-y-6 bg-white p-6 md:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
              <div className="border-b border-gray-100 pb-3">
                <h4 className="font-black text-slate-900 text-sm">Algemene Kenmerken & Locatie</h4>
                <p className="text-gray-400 text-[11px]">Vul de basisinformatie, ophaallocatie en vereisten van het voertuig in.</p>
              </div>

              {/* Type (Camper/Caravan) + Naam + Model */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Voertuig Type *</label>
                  <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                    <option value="Camper">Camper</option>
                    <option value="Caravan">Caravan</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Naam / Merk & Type *</label>
                  <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder={isCamper ? "Bijv. Volkswagen Crafter" : "Bijv. Hobby Excellent"} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" required />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Model / Opbouw *</label>
                  <select value={formData.model} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                    {isCamper ? (
                      <>
                        <option value="Buscamper">Buscamper</option>
                        <option value="Alkoof">Alkoof</option>
                        <option value="Integraal">Integraal</option>
                        <option value="Half-integraal">Half-integraal</option>
                      </>
                    ) : (
                      <>
                        <option value="Standard Caravan">Standard Caravan</option>
                        <option value="Hefdakcaravan">Hefdakcaravan</option>
                        <option value="Luxe Caravan">Luxe Caravan</option>
                        <option value="Gezinscaravan">Gezinscaravan</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Kenteken *</label>
                  <input type="text" value={formData.kenteken} onChange={(e) => setFormData({ ...formData, kenteken: e.target.value })} placeholder="Bijv. G-123-XX" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none uppercase focus:border-[#0d9488] focus:bg-white transition" required />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0d9488]" /> Ophaal locatie (Stad / Plaats) *
                  </label>
                  <input type="text" value={formData.ophaal_locatie} onChange={(e) => setFormData({ ...formData, ophaal_locatie: e.target.value })} placeholder="Bijv. Utrecht of Amsterdam-Noord" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" required />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#0d9488]" /> Vereist Rijbewijs Type
                  </label>
                  <select value={formData.rijbewijs_type} onChange={(e) => setFormData({ ...formData, rijbewijs_type: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                    <option value="B">Rijbewijs B (Standard)</option>
                    <option value="B+">Rijbewijs B+ (met aanhanger)</option>
                    {isCamper && <option value="C1">Rijbewijs C1 (Camper &gt; 3.500 kg)</option>}
                  </select>
                </div>
              </div>

              {/* Privé Verhuurder Gegevens */}
              <div className="p-5 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3 shadow-inner">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <span className="font-bold flex items-center gap-2 text-xs text-teal-400">
                    <Lock className="w-4 h-4 text-teal-400" /> Privé Verhuurder & Adresgegevens (Niet openbaar zichtbaar)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-300 block mb-1">Volledige Naam Verhuurder</label>
                    <input type="text" value={formData.verhuurder_naam} onChange={(e) => setFormData({ ...formData, verhuurder_naam: e.target.value })} placeholder="Voor- en achternaam" className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:border-teal-400" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-300 block mb-1">Straat + Huisnummer</label>
                    <input type="text" value={formData.verhuurder_adres} onChange={(e) => setFormData({ ...formData, verhuurder_adres: e.target.value })} placeholder="Bijv. Dorpsstraat 42" className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:border-teal-400" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-300 block mb-1">Postcode</label>
                    <input type="text" value={formData.verhuurder_postcode} onChange={(e) => setFormData({ ...formData, verhuurder_postcode: e.target.value })} placeholder="1234 AB" className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:border-teal-400" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-300 block mb-1">Plaats / Woonplaats</label>
                    <input type="text" value={formData.verhuurder_plaats} onChange={(e) => setFormData({ ...formData, verhuurder_plaats: e.target.value })} placeholder="Bijv. Zwolle" className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:border-teal-400" />
                  </div>
                </div>
              </div>

              {/* Dynamische grid afhankelijk van Camper of Caravan */}
              <div className={`grid grid-cols-2 ${isCamper ? 'md:grid-cols-4' : 'md:grid-cols-2'} gap-4`}>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Prijs per nacht (€) *</label>
                  <input type="number" value={formData.prijs} onChange={(e) => setFormData({ ...formData, prijs: e.target.value })} placeholder="Bijv. 130" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" required />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Bouwjaar *</label>
                  <input type="number" value={formData.bouwjaar} onChange={(e) => setFormData({ ...formData, bouwjaar: e.target.value })} placeholder="Bijv. 2023" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" required />
                </div>
                {isCamper && (
                  <>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1.5">Transmissie</label>
                      <select value={formData.transmissie} onChange={(e) => setFormData({ ...formData, transmissie: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                        <option value="Automaat">Automaat</option>
                        <option value="Handgeschakeld">Handgeschakeld</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1.5">Brandstof</label>
                      <select value={formData.brandstof} onChange={(e) => setFormData({ ...formData, brandstof: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                        <option value="Diesel">Diesel</option>
                        <option value="Benzine">Benzine</option>
                        <option value="Elektrisch">Elektrisch</option>
                        <option value="Hybride">Hybride</option>
                      </select>
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {isCamper ? (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">Zitplaatsen met gordel</label>
                    <select value={formData.personen} onChange={(e) => setFormData({ ...formData, personen: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                      <option value="">Maak keuze...</option>
                      {[1, 2, 3, 4, 5, 6].map((num) => (
                        <option key={num} value={num}>{num} {num === 1 ? 'zitplaats' : 'zitplaatsen'}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">Zitplaatsen / Dinette</label>
                    <select value={formData.personen} onChange={(e) => setFormData({ ...formData, personen: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                      <option value="">Maak keuze...</option>
                      {[2, 3, 4, 5, 6, 7].map((num) => (
                        <option key={num} value={num}>{num} personen</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Slaapplaatsen (Beds)</label>
                  <select value={formData.slaapplaatsen} onChange={(e) => setFormData({ ...formData, slaapplaatsen: e.target.value })} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition">
                    <option value="">Maak keuze...</option>
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <option key={num} value={num}>{num} {num === 1 ? 'slaapplaats' : 'slaapplaatsen'}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Gewicht (kg)</label>
                  <input type="number" value={formData.gewicht} onChange={(e) => setFormData({ ...formData, gewicht: e.target.value })} placeholder={isCamper ? "Bijv. 2950" : "Bijv. 1300"} className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Lengte (m)</label>
                  <input type="number" step="0.01" value={formData.lengte} onChange={(e) => setFormData({ ...formData, lengte: e.target.value })} placeholder="Bijv. 6.40" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Breedte (m)</label>
                  <input type="number" step="0.01" value={formData.breedte} onChange={(e) => setFormData({ ...formData, breedte: e.target.value })} placeholder="Bijv. 2.05" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Hoogte (m)</label>
                  <input type="number" step="0.01" value={formData.hoogte} onChange={(e) => setFormData({ ...formData, hoogte: e.target.value })} placeholder="Bijv. 2.65" className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none focus:border-[#0d9488] focus:bg-white transition" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Uitgebreide omschrijving over het voertuig</label>
                <textarea 
                  value={formData.omschrijving} 
                  onChange={(e) => setFormData({ ...formData, omschrijving: e.target.value })} 
                  rows={3} 
                  placeholder="Beschrijf hier alle handige details, indeling, of bijzonderheden..." 
                  className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none resize-none focus:border-[#0d9488] focus:bg-white transition"
                />
              </div>

              {/* Onderhoud & Service */}
              <div className="p-5 bg-amber-50/60 rounded-2xl border border-amber-200/60 space-y-3">
                <label className="font-bold text-slate-800 block flex items-center gap-1.5 text-xs">
                  <Wrench className="w-4 h-4 text-amber-600" /> {isCamper ? 'Onderhoud & Service (Privé herinneringen)' : 'BOVAG Onderhoud & Banden (Privé herinneringen)'}
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {isCamper && (
                    <div>
                      <label className="text-[11px] font-bold text-gray-600 block mb-1">APK Datum</label>
                      <input type="date" value={formData.apk_datum} onChange={(e) => setFormData({ ...formData, apk_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                    </div>
                  )}
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">{isCamper ? 'Grote Onderhoudsbeurt' : 'BOVAG Onderhoudsbeurt'}</label>
                    <input type="date" value={formData.onderhoud_datum} onChange={(e) => setFormData({ ...formData, onderhoud_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">Bandenwissel / Controle</label>
                    <input type="date" value={formData.banden_datum} onChange={(e) => setFormData({ ...formData, banden_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                  </div>
                  {isCamper && (
                    <div>
                      <label className="text-[11px] font-bold text-gray-600 block mb-1">Olie Verversen</label>
                      <input type="date" value={formData.olie_datum} onChange={(e) => setFormData({ ...formData, olie_datum: e.target.value })} className="w-full p-3 rounded-xl border border-amber-200 bg-white text-xs outline-none" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 bg-white p-6 md:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
              <div className="border-b border-gray-100 pb-3">
                <h4 className="font-black text-slate-900 text-sm">Foto's Uploaden</h4>
                <p className="text-gray-400 text-[11px]">Voeg duidelijke foto's toe van het interieur en exterieur om huurders aan te trekken.</p>
              </div>

              <div className="border-2 border-dashed border-[#0d9488]/30 rounded-3xl p-10 text-center bg-[#0d9488]/5 relative hover:bg-[#0d9488]/10 transition cursor-pointer">
                <input type="file" multiple accept="image/*" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                <Upload className="w-10 h-10 text-[#0d9488] mx-auto mb-2" />
                <span className="font-extrabold text-slate-900 text-sm block">Klik of sleep foto's hierheen</span>
                <span className="text-gray-400 text-[11px] mt-1 block">PNG, JPG of WEBP (meerdere bestanden tegelijk mogelijk)</span>
              </div>

              {previewUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                  {previewUrls.map((url, i) => (
                    <div key={i} className="relative h-24 rounded-2xl overflow-hidden border border-gray-200 shadow-sm group">
                      <img src={url} alt="preview" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => removePhoto(i)} className="absolute top-2 right-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1.5 shadow-md transition cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 bg-white p-6 md:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                <div>
                  <h4 className="font-black text-slate-900 text-sm">Beschikbaarheidskalender</h4>
                  <p className="text-gray-400 text-[11px]">Klik op dagen om ze te blokkeren of weer vrij te geven.</p>
                </div>
                <div className="flex items-center space-x-3 bg-gray-50 px-4 py-2 rounded-2xl border border-gray-200">
                  <button type="button" onClick={() => setSelectedYear(prev => prev - 1)} className="p-1.5 rounded-xl bg-white text-slate-900 hover:bg-[#0d9488] hover:text-white transition cursor-pointer shadow-sm">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-black text-slate-900 text-sm w-16 text-center">{selectedYear}</span>
                  <button type="button" onClick={() => setSelectedYear(prev => prev + 1)} className="p-1.5 rounded-xl bg-white text-slate-900 hover:bg-[#0d9488] hover:text-white transition cursor-pointer shadow-sm">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-6 max-h-[380px] overflow-y-auto pr-2">
                {maandenLijst.map((m) => (
                  <div key={m.prefix} className="bg-gray-50/55 p-5 rounded-3xl border border-gray-200/80 shadow-sm space-y-3">
                    <div className="flex justify-between items-center border-b border-gray-200/60 pb-2">
                      <h5 className="font-black text-slate-900 text-xs uppercase tracking-wider">{m.naam}</h5>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-gray-400 pb-1">
                      <span>Ma</span><span>Di</span><span>Wo</span><span>Do</span><span>Vr</span><span>Za</span><span>Zo</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: m.startDag }).map((_, idx) => (
                        <div key={`empty-${idx}`} />
                      ))}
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
                              isStart 
                                ? 'bg-amber-400 text-slate-900 ring-2 ring-slate-900 scale-105' 
                                : isGeblokkeerd 
                                  ? 'bg-rose-500 text-white shadow-rose-200' 
                                  : 'bg-white text-slate-900 hover:bg-[#0d9488] hover:text-white border border-gray-200'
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

          {step === 4 && (
            <div className="space-y-6 bg-white p-6 md:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
              <div className="border-b border-gray-100 pb-3">
                <h4 className="font-black text-slate-900 text-sm">Voorzieningen & Comfort</h4>
                <p className="text-gray-400 text-[11px]">Selecteer welke voorzieningen aanwezig zijn in dit voertuig.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {VOORZIENINGEN_GROEPEN.map((item) => {
                  const IconComp = item.icon;
                  const isChecked = Boolean(formData[item.key as keyof typeof formData]);

                  return (
                    <div
                      key={item.key}
                      onClick={() => setFormData({ ...formData, [item.key]: !isChecked })}
                      className={`flex items-center justify-between p-4 rounded-2xl border transition cursor-pointer shadow-sm ${
                        isChecked 
                          ? 'border-[#0d9488] bg-[#0d9488]/5 text-slate-900 ring-1 ring-[#0d9488]/30' 
                          : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${isChecked ? 'bg-[#0d9488] text-white shadow-sm' : 'bg-gray-100 text-gray-500'}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span className="font-extrabold text-xs">{item.label}</span>
                      </div>
                      
                      <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition ${isChecked ? 'bg-[#0d9488] border-[#0d9488] text-white' : 'border-gray-300 bg-white'}`}>
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6 bg-white p-6 md:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
              <div className="border-b border-gray-100 pb-3">
                <h4 className="font-black text-slate-900 text-sm">Huurvoorwaarden & Huisregels</h4>
                <p className="text-gray-400 text-[11px]">Stel de huurvoorwaarden, het minimale aantal huurdagen en alle huisregels in.</p>
              </div>

              {/* Minimaal aantal dagen */}
              <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0d9488]/10 text-[#0d9488] flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block text-xs">Minimaal aantal huurdagen</label>
                    <span className="text-[11px] text-gray-500">Het minimale aantal nachten per boeking.</span>
                  </div>
                </div>
                <input
                  type="number"
                  min="1"
                  value={formData.minimaal_aantal_dagen}
                  onChange={(e) => setFormData({ ...formData, minimaal_aantal_dagen: e.target.value })}
                  placeholder="Bijv. 3"
                  className="w-24 p-3 rounded-xl border border-gray-200 bg-white text-xs font-bold text-center outline-none focus:border-[#0d9488]"
                />
              </div>

              {/* Inbegrepen kilometers per week (Slider 0 tot Onbeperkt, start vanaf 100 tot 3000) */}
              <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0d9488]/10 text-[#0d9488] flex items-center justify-center">
                      <Gauge className="w-4 h-4" />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block text-xs">Inbegrepen kilometers per week</label>
                      <span className="text-[11px] text-gray-500">Kies van 0 tot onbeperkt (start vanaf 100 t/m 3000 km).</span>
                    </div>
                  </div>
                  <div className="px-3 py-1.5 bg-white rounded-xl border border-gray-200 text-xs font-black text-[#0d9488]">
                    {formData.inbegrepen_kilometers === 'Onbeperkt' ? 'Onbeperkt' : `${formData.inbegrepen_kilometers} km`}
                  </div>
                </div>

                <input
                  type="range"
                  min="0"
                  max="31"
                  step="1"
                  value={
                    formData.inbegrepen_kilometers === 'Onbeperkt' 
                      ? 31 
                      : String(formData.inbegrepen_kilometers) === '' 
                        ? 0 
                        : Number(formData.inbegrepen_kilometers) === 0 
                          ? 0 
                          : Math.max(1, Math.min(30, Number(formData.inbegrepen_kilometers) / 100))
                  }
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    let selectedVal: number | 'Onbeperkt' = 0;
                    if (val === 0) selectedVal = 0;
                    else if (val === 31) selectedVal = 'Onbeperkt';
                    else selectedVal = val * 100;
                    setFormData({ ...formData, inbegrepen_kilometers: selectedVal });
                  }}
                  className="w-full accent-[#0d9488] cursor-pointer"
                />

                <div className="flex justify-between text-[10px] font-bold text-gray-400 px-1">
                  <span>0 km</span>
                  <span>100 km</span>
                  <span>1500 km</span>
                  <span>3000 km</span>
                  <span>Onbeperkt</span>
                </div>
              </div>

              {/* Huurvoorwaarden tekstveld */}
              <div className="space-y-2">
                <label className="font-bold text-slate-800 block flex items-center gap-1.5 text-xs">
                  <FileText className="w-4 h-4 text-[#0d9488]" /> Huurvoorwaarden & Regels (Omschrijving)
                </label>
                <textarea
                  value={formData.huurvoorwaarden}
                  onChange={(e) => setFormData({ ...formData, huurvoorwaarden: e.target.value })}
                  rows={4}
                  placeholder="Bijv. Borgsom € 500 bij ophalen, schoon achterlaten of extra kilometers in overleg..."
                  className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none resize-none focus:border-[#0d9488] focus:bg-white transition"
                />
              </div>

              {/* Huisregels & Filters */}
              <div className="space-y-3 pt-2">
                <h5 className="font-bold text-slate-800 text-xs">Huisregels & Toegestane Opties</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {HUISREGELS_GROEPEN.map((item) => {
                    const IconComp = item.icon;
                    const isChecked = Boolean(formData[item.key as keyof typeof formData]);

                    return (
                      <div
                        key={item.key}
                        onClick={() => setFormData({ ...formData, [item.key]: !isChecked })}
                        className={`flex items-center justify-between p-4 rounded-2xl border transition cursor-pointer shadow-sm ${
                          isChecked 
                            ? 'border-[#0d9488] bg-[#0d9488]/5 text-slate-900 ring-1 ring-[#0d9488]/30' 
                            : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${isChecked ? 'bg-[#0d9488] text-white shadow-sm' : 'bg-gray-100 text-gray-500'}`}>
                            <IconComp className="w-4 h-4" />
                          </div>
                          <span className="font-extrabold text-xs">{item.label}</span>
                        </div>
                        
                        <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition ${isChecked ? 'bg-[#0d9488] border-[#0d9488] text-white' : 'border-gray-300 bg-white'}`}>
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigatieknoppen */}
          <div className="flex justify-between items-center pt-4 border-t border-gray-200">
            {step > 1 ? (
              <button type="button" onClick={() => setStep(prev => (prev - 1) as any)} className="px-6 py-3 font-extrabold text-slate-600 hover:text-slate-900 bg-white border border-gray-200 rounded-2xl shadow-sm transition cursor-pointer">
                Vorige stap
              </button>
            ) : <div />}

            {step < 5 ? (
              <button type="button" onClick={() => setStep(prev => (prev + 1) as any)} className="bg-slate-900 hover:bg-slate-800 text-white px-8 py-3 rounded-2xl font-black shadow-md transition cursor-pointer">
                Volgende stap &rarr;
              </button>
            ) : (
              <button type="button" onClick={handlePreSubmit} disabled={loading} className="bg-[#0d9488] hover:bg-[#0b7e74] text-white px-9 py-3.5 rounded-2xl font-black shadow-lg shadow-[#0d9488]/20 transition cursor-pointer flex items-center gap-2">
                {loading ? 'Bezig met publiceren...' : '✨ Publiceren op RoadXplorer'}
              </button>
            )}
          </div>
        </form>

        {/* Publicatie Akkoord Popup */}
        {showPublishModal && (
          <div className="fixed inset-0 z-[200000] bg-slate-950/80 backdrop-blur-md flex justify-center items-center p-4">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden p-6 md:p-8 space-y-6 text-xs">
              <div className="flex justify-between items-center border-b border-gray-100 pb-4">
                <h4 className="font-black text-slate-900 text-sm">Verplichte Verklaringen & Voorwaarden</h4>
                <button type="button" onClick={() => setShowPublishModal(false)} className="p-2 rounded-2xl bg-gray-100 hover:bg-gray-200 transition text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-gray-500 text-[11px]">Voordat je dit voertuig kunt publiceren op RoadXplorer, dien je akkoord te gaan met onderstaande verklaringen:</p>

                <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeBelasting}
                    onChange={(e) => setAgreeBelasting(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0d9488] focus:ring-[#0d9488]"
                  />
                  <span className="text-slate-700 font-medium leading-relaxed">
                    Ik begrijp en ga ermee akkoord dat ik inkomsten uit verhuur van dit voertuig moet opgeven aan de Belastingdienst.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeEigenaar}
                    onChange={(e) => setAgreeEigenaar(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0d9488] focus:ring-[#0d9488]"
                  />
                  <span className="text-slate-700 font-medium leading-relaxed">
                    Ik verklaar hierbij dat ik de wettelijke eigenaar ben van dit voertuig.
                  </span>
                </label>

                {isCamper && (
                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreeApk}
                      onChange={(e) => setAgreeApk(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0d9488] focus:ring-[#0d9488]"
                    />
                    <span className="text-slate-700 font-medium leading-relaxed">
                      Ik verklaar hierbij dat het voertuig voorzien is van een geldige APK-keuring.
                    </span>
                  </label>
                )}

                <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeVoorwaarden}
                    onChange={(e) => setAgreeVoorwaarden(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#0d9488] focus:ring-[#0d9488]"
                  />
                  <span className="text-slate-700 font-medium leading-relaxed">
                    Ik ga akkoord met de <a href="/algemene-voorwaarden" target="_blank" className="text-[#0d9488] underline font-bold">algemene voorwaarden</a> van RoadXplorer.
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-5 py-3 font-extrabold text-slate-600 hover:text-slate-900 bg-gray-100 rounded-2xl transition cursor-pointer"
                >
                  Annuleren
                </button>
                <button
                  type="button"
                  disabled={!agreeBelasting || !agreeEigenaar || (isCamper && !agreeApk) || !agreeVoorwaarden || loading}
                  onClick={async () => {
                    setShowPublishModal(false);
                    await handleSubmit();
                  }}
                  className={`px-6 py-3 rounded-2xl font-black shadow-lg transition flex items-center gap-2 ${
                    agreeBelasting && agreeEigenaar && (!isCamper || agreeApk) && agreeVoorwaarden && !loading
                      ? 'bg-[#0d9488] hover:bg-[#0b7e74] text-white shadow-[#0d9488]/20 cursor-pointer'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {loading ? 'Bezig met publiceren...' : '✨ Definitief Publiceren'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}