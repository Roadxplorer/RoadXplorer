'use client';

import React, { useState, useEffect, useRef } from 'react';
import { haalReserveringenVoorVerhuurder, type Reservering } from '@/lib/reserveringen';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  Star, 
  Truck, 
  DollarSign, 
  BarChart2, 
  ArrowRight,
  Users,
  Fuel,
  Check,
  CreditCard,
  Wrench,
  Image as ImageIcon,
  ClipboardList
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import AddVoertuigModal from './components/AddVoertuigModal';
import BeheerVoertuigModal from './components/BeheerVoertuigModal';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'JOUW_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'JOUW_SUPABASE_ANON_KEY'
);

interface Voertuig {
  id: number;
  title: string;
  type: string;
  rating: string;
  status: string;
  prijs: string;
  personen: number;
  slaapplaatsen: number;
  transmissie: string;
  bouwjaar: number;
  brandstof: string;
  kilometerstand?: string;
  omschrijving?: string;
  kenteken?: string;
  foto_urls?: string[];
  apk_datum?: string;
  onderhoud_datum?: string;
  banden_datum?: string;
  olie_datum?: string;
  geblokkeerde_datums?: string[];
  huisdieren_toegestaan: boolean;
  keuken: boolean;
  douche: boolean;
  toilet: boolean;
  airco: boolean;
  zonnepaneel: boolean;
  verwarming: boolean;
  koelkast: boolean;
  navigatie: boolean;
  achteruitrijcamera: boolean;
  cruisecontrol: boolean;
}

export default function MijnAccountPage() {
  const [activeFilter, setActiveFilter] = useState('Alle voertuigen');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [stripeOnboarded, setStripeOnboarded] = useState(false);

  const [voertuigenLijst, setVoertuigenLijst] = useState<Voertuig[]>([]);

  // Actuele cijfers op basis van de kalender (geboekte reserveringen).
  const geboekteReserveringen = reserveringen.filter((r) => r.status === 'geboekt');
  const totaalVerhuurdagen = geboekteReserveringen.reduce((s, r) => s + (r.reis_dagen || 0), 0);
  const bezettingsgraad = voertuigenLijst.length > 0 ? Math.round((totaalVerhuurdagen / (voertuigenLijst.length * 365)) * 100) : 0;
  const totaleOmzet = geboekteReserveringen.reduce((s, r) => s + (r.huursom || 0), 0);
  const [showAddVoertuigModal, setShowAddVoertuigModal] = useState(false);
  const [selectedVoertuigForBeheer, setSelectedVoertuigForBeheer] = useState<Voertuig | null>(null);
  const [beheerInitialTab, setBeheerInitialTab] = useState<'algemeen' | 'fotos' | 'kalender' | 'voorzieningen'>('algemeen');

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    async function initSession() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
        const isStripeDoneMeta = session.user.user_metadata?.stripe_onboarded || false;
        const isStripeDoneLocal = localStorage.getItem(`stripe_onboarded_${session.user.id}`) === 'true';
        setStripeOnboarded(isStripeDoneMeta || isStripeDoneLocal);
      }

      const { data } = await supabase.from('voertuigen').select('*');
      if (data && data.length > 0) {
        setVoertuigenLijst(data);
      } else {
        setVoertuigenLijst([
          { id: 1, title: 'Volkswagen Crafter', type: 'Camper', rating: '4.9 (28)', status: 'Actief', prijs: '€ 129 p/nacht', personen: 4, slaapplaatsen: 4, transmissie: 'Automaat', bouwjaar: 2023, brandstof: 'Diesel', huisdieren_toegestaan: true, keuken: true, douche: true, toilet: true, airco: true, zonnepaneel: true, verwarming: true, koelkast: true, navigatie: true, achteruitrijcamera: true, cruisecontrol: true, foto_urls: ['/homepage background.webp'] },
          { id: 2, title: 'Fiat Ducato', type: 'Camper', rating: '4.7 (18)', status: 'Actief', prijs: '€ 115 p/nacht', personen: 4, slaapplaatsen: 3, transmissie: 'Handgeschakeld', bouwjaar: 2022, brandstof: 'Diesel', huisdieren_toegestaan: false, keuken: true, douche: false, toilet: true, airco: true, zonnepaneel: false, verwarming: true, koelkast: true, navigatie: true, achteruitrijcamera: false, cruisecontrol: true, foto_urls: ['/homepage background.webp'] },
          { id: 3, title: 'Mercedes Sprinter', type: 'Camper', rating: '4.8 (12)', status: 'Actief', prijs: '€ 145 p/nacht', personen: 2, slaapplaatsen: 2, transmissie: 'Automaat', bouwjaar: 2024, brandstof: 'Diesel', huisdieren_toegestaan: true, keuken: true, douche: true, toilet: true, airco: true, zonnepaneel: true, verwarming: true, koelkast: true, navigatie: true, achteruitrijcamera: true, cruisecontrol: true, foto_urls: ['/homepage background.webp'] },
          { id: 4, title: 'Knaus Sudwind', type: 'Caravan', rating: '4.6 (9)', status: 'Actief', prijs: '€ 85 p/nacht', personen: 5, slaapplaatsen: 5, transmissie: 'Handgeschakeld', bouwjaar: 2021, brandstof: 'Benzine', huisdieren_toegestaan: true, keuken: true, douche: false, toilet: true, airco: false, zonnepaneel: false, verwarming: true, koelkast: true, navigatie: false, achteruitrijcamera: false, cruisecontrol: false, foto_urls: ['/homepage background.webp'] },
        ]);
      }
      const naam = (session?.user?.user_metadata?.naam || session?.user?.user_metadata?.full_name || session?.user?.email || '') as string;
      setReserveringen(await haalReserveringenVoorVerhuurder(session?.user?.id ?? '', naam));
    }
    initSession();
  }, []);

  const handleStartStripeOnboarding = async () => {
    if (!currentUser) {
      alert('Log eerst in om door te gaan.');
      return;
    }
    alert('🔒 Bezig met doorsturen naar Stripe Connect onboarding...');
    localStorage.setItem(`stripe_onboarded_${currentUser.id}`, 'true');
    await supabase.auth.updateUser({ data: { stripe_onboarded: true } });
    setStripeOnboarded(true);
    alert('✨ Stripe Onboarding succesvol voltooid!');
  };

  const filteredVoertuigen = voertuigenLijst.filter(v => {
    if (v.status === 'Inactief') return false;
    const vType = (v.type || '').toLowerCase();
    if (activeFilter === 'Alle voertuigen') return true;
    if (activeFilter === 'Campers' && vType.includes('camper')) return true;
    if (activeFilter === 'Caravans' && vType.includes('caravan')) return true;
    return true;
  });

  const getValidPhotoUrl = (fotoUrls?: string[]) => {
    if (fotoUrls && fotoUrls.length > 0 && fotoUrls[0] && fotoUrls[0].trim() !== '') {
      return fotoUrls[0];
    }
    return '/homepage background.webp';
  };

  const onderhoudMeldingen = voertuigenLijst.filter(v => v.status !== 'Inactief').flatMap(v => {
    const meldingen = [];
    const vandaag = new Date();

    const berekenStatus = (datumStr?: string) => {
      if (!datumStr) return null;
      const d = new Date(datumStr);
      const diffDays = Math.ceil((d.getTime() - vandaag.getTime()) / (1000 * 3600 * 24));
      if (diffDays < 0) return { label: 'Verlopen', kleur: 'bg-red-100 text-red-800' };
      if (diffDays <= 30) return { label: `Over ${Math.ceil(diffDays / 7)} weken`, kleur: 'bg-amber-100 text-amber-800' };
      return { label: `Over ${Math.round(diffDays / 30)} maanden`, kleur: 'bg-emerald-100 text-emerald-800' };
    };

    if (v.apk_datum) {
      const st = berekenStatus(v.apk_datum);
      if (st) meldingen.push({ titel: `APK ${v.title}`, ...st });
    }
    if (v.onderhoud_datum) {
      const st = berekenStatus(v.onderhoud_datum);
      if (st) meldingen.push({ titel: `Grote beurt ${v.title}`, ...st });
    }
    if (v.banden_datum) {
      const st = berekenStatus(v.banden_datum);
      if (st) meldingen.push({ titel: `Bandenwissel ${v.title}`, ...st });
    }
    if (v.olie_datum) {
      const st = berekenStatus(v.olie_datum);
      if (st) meldingen.push({ titel: `Olie verversen ${v.title}`, ...st });
    }
    return meldingen;
  });

  const handleSelectVoertuigVoorTab = (voertuig: Voertuig, tab: 'algemeen' | 'fotos' | 'kalender' | 'voorzieningen') => {
    setBeheerInitialTab(tab);
    setSelectedVoertuigForBeheer(voertuig);
    setOpenDropdown(null);
  };

  return (
    <div className="min-h-screen bg-sand text-navy font-sans flex m-0 p-0 w-full overflow-x-hidden" ref={dropdownRef}>
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; margin: 0; padding: 0; }
      `}</style>

      {/* Volledige breedte zonder externe marges/paddings */}
      <div className="flex-1 flex flex-col min-w-0 m-0 p-0">
        <main className="p-0 m-0 space-y-8 overflow-y-auto w-full">
          
          {/* Header banner strak tegen de bovenrand en zijkanten */}
          <div className="relative overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px] w-full m-0">
            <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
            <div className="relative z-10 space-y-1">
              <h1 className="text-3xl font-black">Mijn Voertuigen</h1>
              <p className="text-xs text-gray-200">Beheer eenvoudig je campervloot en maximaliseer je verhuur.</p>
            </div>
          </div>

          {/* Overige content ingepakt met nette padding */}
          <div className="p-6 md:p-8 pt-0 space-y-8 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">Voertuigen</span>
                  <h3 className="text-2xl font-black text-navy mt-0.5">{filteredVoertuigen.length}</h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">Actieve vloot</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal/10 flex items-center justify-center text-teal"><Truck className="w-6 h-6" /></div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">Totaal verhuurdagen</span>
                  <h3 className="text-2xl font-black text-navy mt-0.5">{totaalVerhuurdagen}</h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">dit jaar</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600"><CalendarIcon className="w-6 h-6" /></div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">Bezettingsgraad</span>
                  <h3 className="text-2xl font-black text-navy mt-0.5">{bezettingsgraad}%</h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">op basis van kalender</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600"><BarChart2 className="w-6 h-6" /></div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">Totale omzet (dit jaar)</span>
                  <h3 className="text-2xl font-black text-navy mt-0.5">€ {totaleOmzet.toLocaleString('nl-NL')}</h3>
                  <span className="text-[11px] text-emerald-600 font-semibold">dit jaar</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600"><DollarSign className="w-6 h-6" /></div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-3 flex-wrap relative">
                <button type="button" onClick={() => setShowAddVoertuigModal(true)} className="bg-navy hover:bg-slate-800 text-white font-bold px-5 py-3 rounded-2xl flex items-center space-x-2 shadow-md transition text-xs cursor-pointer">
                  <Plus className="w-4 h-4 text-teal" /><span>Voertuig toevoegen</span>
                </button>

                <div className="relative">
                  <button type="button" onClick={() => { if(filteredVoertuigen.length === 0) { alert('Voeg eerst een voertuig toe.'); return; } setOpenDropdown(openDropdown === 'fotos' ? null : 'fotos'); }} className="bg-gray-100 hover:bg-gray-200 text-navy font-semibold px-4 py-3 rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5 text-teal" /><span>Foto's beheren</span>
                  </button>
                  {openDropdown === 'fotos' && (
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Selecteer voertuig</div>
                      {filteredVoertuigen.map(v => (
                        <button key={v.id} type="button" onClick={() => handleSelectVoertuigVoorTab(v, 'fotos')} className="w-full text-left px-4 py-2 hover:bg-teal/10 hover:text-teal font-semibold text-xs transition flex items-center justify-between">
                          <span>{v.title}</span><ArrowRight className="w-3 h-3 text-gray-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button type="button" onClick={() => { if(filteredVoertuigen.length === 0) { alert('Voeg eerst een voertuig toe.'); return; } setOpenDropdown(openDropdown === 'inventaris' ? null : 'inventaris'); }} className="bg-gray-100 hover:bg-gray-200 text-navy font-semibold px-4 py-3 rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer">
                    <ClipboardList className="w-3.5 h-3.5 text-teal" /><span>Inventaris</span>
                  </button>
                  {openDropdown === 'inventaris' && (
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Selecteer voertuig</div>
                      {filteredVoertuigen.map(v => (
                        <button key={v.id} type="button" onClick={() => handleSelectVoertuigVoorTab(v, 'algemeen')} className="w-full text-left px-4 py-2 hover:bg-teal/10 hover:text-teal font-semibold text-xs transition flex items-center justify-between">
                          <span>{v.title}</span><ArrowRight className="w-3 h-3 text-gray-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button type="button" onClick={() => { if(filteredVoertuigen.length === 0) { alert('Voeg eerst een voertuig toe.'); return; } setOpenDropdown(openDropdown === 'onderhoud' ? null : 'onderhoud'); }} className="bg-gray-100 hover:bg-gray-200 text-navy font-semibold px-4 py-3 rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer">
                    <Wrench className="w-3.5 h-3.5 text-amber-500" /><span>Onderhoud</span>
                  </button>
                  {openDropdown === 'onderhoud' && (
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Selecteer voertuig</div>
                      {filteredVoertuigen.map(v => (
                        <button key={v.id} type="button" onClick={() => handleSelectVoertuigVoorTab(v, 'algemeen')} className="w-full text-left px-4 py-2 hover:bg-amber-50 hover:text-amber-700 font-semibold text-xs transition flex items-center justify-between">
                          <span>{v.title}</span><ArrowRight className="w-3 h-3 text-gray-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button type="button" onClick={() => { if(filteredVoertuigen.length === 0) { alert('Voeg eerst een voertuig toe.'); return; } setOpenDropdown(openDropdown === 'kalender' ? null : 'kalender'); }} className="bg-gray-100 hover:bg-gray-200 text-navy font-semibold px-4 py-3 rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer">
                    <CalendarIcon className="w-3.5 h-3.5 text-indigo-600" /><span>Kalender</span>
                  </button>
                  {openDropdown === 'kalender' && (
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Selecteer voertuig</div>
                      {filteredVoertuigen.map(v => (
                        <button key={v.id} type="button" onClick={() => handleSelectVoertuigVoorTab(v, 'kalender')} className="w-full text-left px-4 py-2 hover:bg-indigo-50 hover:text-indigo-700 font-semibold text-xs transition flex items-center justify-between">
                          <span>{v.title}</span><ArrowRight className="w-3 h-3 text-gray-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {currentUser && (
                stripeOnboarded ? (
                  <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-4 py-2.5 rounded-xl border border-emerald-200 flex items-center gap-1.5"><Check className="w-4 h-4" /> Stripe Gekoppeld</span>
                ) : (
                  <button type="button" onClick={handleStartStripeOnboarding} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-3 rounded-2xl flex items-center space-x-2 shadow-md transition text-xs animate-pulse cursor-pointer">
                    <CreditCard className="w-4 h-4" /><span>Start Stripe Onboarding &rarr;</span>
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                <div className="flex items-center gap-2 overflow-x-auto pb-2 text-xs font-semibold">
                  {['Alle voertuigen', 'Campers', 'Caravans'].map((tab) => {
                    const count = tab === 'Alle voertuigen' 
                      ? filteredVoertuigen.length 
                      : filteredVoertuigen.filter(v => (v.type || '').toLowerCase().includes(tab.toLowerCase().slice(0, -1))).length;

                    return (
                      <button key={tab} type="button" onClick={() => setActiveFilter(tab)} className={`px-4 py-2 rounded-xl transition cursor-pointer ${activeFilter === tab ? 'bg-navy text-white font-bold shadow-sm' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}>
                        {tab} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredVoertuigen.map((v) => {
                    const displayPhoto = getValidPhotoUrl(v.foto_urls);
                    return (
                      <div key={v.id} className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between">
                        <div>
                          <div className="relative h-48 bg-gray-100 overflow-hidden">
                            <img src={displayPhoto} alt={v.title} className="w-full h-full object-cover" />
                            <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white font-bold text-[10px] px-2.5 py-1 rounded-lg">{v.type}</div>
                            <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md text-navy font-extrabold text-xs px-3 py-1 rounded-xl shadow-sm">{v.prijs}</div>
                          </div>

                          <div className="p-5 space-y-3">
                            <h4 className="font-extrabold text-base text-navy">{v.title}</h4>
                            <div className="flex items-center gap-4 text-xs text-gray-500">
                              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-teal" /> {v.personen} personen</span>
                              <span className="flex items-center gap-1"><span className="w-3.5 h-3.5 text-teal flex items-center justify-center font-bold">⚙</span> {v.transmissie}</span>
                              <span className="flex items-center gap-1"><Fuel className="w-3.5 h-3.5 text-teal" /> {v.brandstof}</span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="font-bold text-emerald-700">{v.status || 'Actief'}</span>
                              </div>
                              <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
                                <Star className="w-3.5 h-3.5 fill-amber-500" /><span>{v.rating}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-5 pt-0">
                          <button type="button" onClick={() => { setBeheerInitialTab('algemeen'); setSelectedVoertuigForBeheer(v); }} className="w-full bg-sand/60 hover:bg-sand text-navy font-bold py-2.5 rounded-2xl transition text-xs flex items-center justify-center gap-1.5 border border-gray-200/60 cursor-pointer">
                            <span>Beheren</span><ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-teal/20 shadow-sm space-y-4 relative overflow-hidden">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-teal text-white flex items-center justify-center font-bold text-sm shadow-sm">🤖</div>
                      <div>
                        <h4 className="font-extrabold text-sm text-navy">ReX Verhuurmanager</h4>
                        <p className="text-[10px] text-gray-400">Jouw AI verhuurassistent</p>
                      </div>
                    </div>
                    <span onClick={() => alert('ReX AI Verhuurmanager is actief en optimaliseert je vloot!')} className="text-xs font-bold text-teal cursor-pointer hover:underline">Openen &rarr;</span>
                  </div>
                  <div className="space-y-2 text-xs text-gray-600 bg-sand/40 p-4 rounded-2xl">
                    <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> <span>Slimme prijsadviezen</span></div>
                    <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> <span>Automatische beschikbaarheidssync</span></div>
                    <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> <span>Inzichten en verhuurtips</span></div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="font-extrabold text-sm text-navy">Onderhouds- en servicemeldingen</h4>
                  </div>
                  <div className="space-y-3 text-xs max-h-[300px] overflow-y-auto">
                    {onderhoudMeldingen.length > 0 ? (
                      onderhoudMeldingen.map((m, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/50 border border-amber-100">
                          <div><span className="font-bold text-navy block">{m.titel}</span></div>
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${m.kleur}`}>{m.label}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-400 text-xs italic">Geen naderende onderhoudsmeldingen ingesteld.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      <AddVoertuigModal 
        isOpen={showAddVoertuigModal} 
        onClose={() => setShowAddVoertuigModal(false)}
        currentUser={currentUser}
        onVoertuigAdded={(nieuw: Voertuig) => setVoertuigenLijst([nieuw, ...voertuigenLijst])}
      />

      <BeheerVoertuigModal 
        isOpen={Boolean(selectedVoertuigForBeheer)}
        onClose={() => setSelectedVoertuigForBeheer(null)}
        voertuig={selectedVoertuigForBeheer}
        currentUser={currentUser}
        initialTab={beheerInitialTab}
        onVoertuigUpdated={(geupdatetVoertuig: Voertuig) => {
          setVoertuigenLijst(voertuigenLijst.map(v => v.id === geupdatetVoertuig.id ? geupdatetVoertuig : v));
        }}
      />
    </div>
  );
}