'use client';

import React, { useState, useMemo, useRef, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { openRex } from '../components/Header';
import {
  Van,
  Car,
  Tent,
  Heart,
  Star,
  MapPin,
  Calendar,
  Users,
  Bed,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Navigation,
  Video,
  Gauge,
  Wind,
  Droplet,
  Bath,
  Zap,
  Utensils,
  Sun,
  Tv,
  Bike,
  X,
  Check,
  ArrowRight,
  SlidersHorizontal,
  Filter,
} from 'lucide-react';

const InteractiveMap = dynamic(() => import('../mijn-account/InteractiveMap'), {
  ssr: false,
  loading: () => (
    <div className="h-full min-h-[480px] bg-sand flex items-center justify-center text-xs font-semibold text-gray-400">
      Kaart laden...
    </div>
  ),
});

function KaartVeilig(props: { routePoints: [number, number][]; onStartRoute: () => void }) {
  const [klaar, setKlaar] = useState(false);

  useEffect(() => {
    setKlaar(true);
    return () => setKlaar(false);
  }, []);

  if (!klaar) {
    return (
      <div className="h-full min-h-[480px] bg-sand flex items-center justify-center text-xs font-semibold text-gray-400">
        Kaart laden...
      </div>
    );
  }

  return <InteractiveMap {...props} />;
}

type VoertuigType = 'camper' | 'caravan';

interface Voertuig {
  id: number;
  title: string;
  type: VoertuigType;
  categorie: string;
  badge: string;
  badgeColor: string;
  rating: string;
  reviews: number;
  personen: number;
  slaapplaatsen: number;
  extra: [string, string];
  locatie: string;
  afstandKm: number;
  prijs: number;
  transmissie: 'Automaat' | 'Handgeschakeld';
  brandstof: 'Benzine' | 'Diesel' | 'Elektrisch';
  huisdieren: boolean;
  buitenland: boolean;
  onbeperktKm: boolean;
  features: string[];
  foto?: string;
}

const BESTEMMINGEN = ['Noorwegen', 'Zweden', 'Frankrijk', 'Italië', 'Kroatië'];

const FILTERS_RIJDEN = [
  { key: 'navigatie', label: 'Navigatie', icon: Navigation },
  { key: 'achteruitrijcamera', label: 'Camera', icon: Video },
  { key: 'cruisecontrol', label: 'Cruise', icon: Gauge },
  { key: 'airco', label: 'Airco', icon: Wind },
];

const FILTERS_BOORD = [
  { key: 'airco', label: 'Airco', icon: Wind },
  { key: 'toilet', label: 'Toilet', icon: Droplet },
  { key: 'douche', label: 'Douche', icon: Bath },
  { key: 'zonnepaneel', label: 'Zonne', icon: Zap },
];

const FILTERS_EXTRA = [
  { key: 'keuken', label: 'Keuken', icon: Utensils },
  { key: 'luifel', label: 'Luifel', icon: Sun },
  { key: 'tv', label: 'Televisie', icon: Tv },
  { key: 'fietsenrek', label: 'Fietsenrek', icon: Bike },
];

const ROUTE_POINTS: [number, number][] = [
  [58.1467, 7.9956],
  [58.9700, 5.7331],
  [60.3913, 5.3221],
  [61.1, 6.9],
  [62.4722, 6.1549],
  [62.4547, 7.6694],
];

function VoertuigenContent() {
  const searchParams = useSearchParams();

  const [voertuigen, setVoertuigen] = useState<Voertuig[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Zoeken & Hero state
  const [startLocatie, setStartLocatie] = useState(searchParams.get('locatie') || searchParams.get('destination') || '');
  const [locatieGeldig, setLocatieGeldig] = useState<boolean | null>(true);
  const [sugesties, setSugesties] = useState<string[]>([]);
  const [bezigMetValideren, setBezigMetValideren] = useState(false);

  const [maxAfstand, setMaxAfstand] = useState<number>(100);
  const [datum, setDatum] = useState(searchParams.get('datum') || searchParams.get('period') || '');
  const [reizigers, setReizigers] = useState<number | ''>(searchParams.get('reizigers') ? Number(searchParams.get('reizigers')) : '');
  const [bestemming, setBestemming] = useState('');

  // Filters state
  const [sortering, setSortering] = useState<'populair' | 'prijs-laag' | 'prijs-hoog' | 'rating'>('populair');
  const [selectedType, setSelectedType] = useState<VoertuigType>('camper');
  const [maxPrice, setMaxPrice] = useState(500);
  const [categorie, setCategorie] = useState('alle');
  const [transmissie, setTransmissie] = useState('alle');
  const [brandstof, setBrandstof] = useState('alle');
  const [petAllowed, setPetAllowed] = useState(false);
  const [abroadAllowed, setAbroadAllowed] = useState(false);
  const [unlimitedKm, setUnlimitedKm] = useState(false);
  const [activeFeatures, setActiveFeatures] = useState<string[]>([]);

  // Uitklapbare filter secties state
  const [openSectionRijden, setOpenSectionRijden] = useState(true);
  const [openSectionBoord, setOpenSectionBoord] = useState(true);
  const [openSectionExtra, setOpenSectionExtra] = useState(false);

  const [favorites, setFavorites] = useState<number[]>([]);
  const [showRexPopup, setShowRexPopup] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const kaartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!startLocatie || startLocatie.length < 2) {
      setSugesties([]);
      setLocatieGeldig(true);
      return;
    }

    const timer = setTimeout(async () => {
      setBezigMetValideren(true);
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(startLocatie)}&addressdetails=1&limit=5`);
        const data = await response.json();
        
        if (data && data.length > 0) {
          setLocatieGeldig(true);
          setSugesties(data.map((item: any) => item.display_name));
        } else {
          setLocatieGeldig(false);
          setSugesties([]);
        }
      } catch (err) {
        console.error('Fout bij valideren locatie:', err);
        setLocatieGeldig(true);
      } finally {
        setBezigMetValideren(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [startLocatie]);

  useEffect(() => {
    async function fetchVoertuigen() {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('voertuigen')
          .select('*')
          .eq('status', 'Actief');

        if (error) {
          console.error('Fout bij ophalen voertuigen:', error.message);
          setErrorMsg(error.message);
        } else if (data) {
          const gemapteVoertuigen = data.map((item: any) => {
            const featuresList: string[] = [];
            if (item.navigatie) featuresList.push('navigatie');
            if (item.achteruitrijcamera) featuresList.push('achteruitrijcamera');
            if (item.cruisecontrol) featuresList.push('cruisecontrol');
            if (item.airco) featuresList.push('airco');
            if (item.toilet) featuresList.push('toilet');
            if (item.douche) featuresList.push('douche');
            if (item.zonnepaneel) featuresList.push('zonnepaneel');
            if (item.keuken) featuresList.push('keuken');
            if (item.luifel) featuresList.push('luifel');
            if (item.tv) featuresList.push('tv');
            if (item.fietsenrek) featuresList.push('fietsenrek');

            let parsedPrijs = 95;
            if (item.prijs) {
              const matches = String(item.prijs).match(/\d+/);
              if (matches) parsedPrijs = Number(matches[0]);
            }

            return {
              id: item.id,
              title: item.title || 'Naamloos voertuig',
              type: (item.type?.toLowerCase().includes('caravan') ? 'caravan' : 'camper') as VoertuigType,
              categorie: item.model || 'Buscamper',
              badge: item.status || 'Actief',
              badgeColor: 'bg-emerald-700',
              rating: item.rating || '4.8',
              reviews: 42,
              personen: Number(item.personen) || 4,
              slaapplaatsen: Number(item.slaapplaatsen) || 4,
              extra: [
                item.douche ? 'Douche' : item.toilet ? 'Toilet' : 'Keuken',
                item.huisdieren_toegestaan ? 'Hond toegestaan' : 'Airco'
              ] as [string, string],
              locatie: item.locatie || 'Venlo (8 km)',
              afstandKm: 8,
              prijs: parsedPrijs,
              transmissie: item.transmissie || 'Handgeschakeld',
              brandstof: item.brandstof || 'Diesel',
              huisdieren: !!item.huisdieren_toegestaan,
              buitenland: true,
              onbeperktKm: false,
              features: featuresList,
              foto: item.foto_urls && item.foto_urls.length > 0 ? item.foto_urls[0] : undefined,
            };
          });

          setVoertuigen(gemapteVoertuigen);
        }
      } catch (err: any) {
        console.error('Onverwachte fout:', err);
        setErrorMsg(err.message || 'Onbekende fout');
      } finally {
        setLoading(false);
      }
    }

    fetchVoertuigen();
  }, []);

  const toggleFeature = (key: string) =>
    setActiveFeatures((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const toggleFavorite = (id: number) =>
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));

  const resetFilters = () => {
    setSortering('populair');
    setSelectedType('camper');
    setMaxPrice(500);
    setCategorie('alle');
    setTransmissie('alle');
    setBrandstof('alle');
    setPetAllowed(false);
    setAbroadAllowed(false);
    setUnlimitedKm(false);
    setActiveFeatures([]);
    setStartLocatie('');
    setDatum('');
    setReizigers('');
    setMaxAfstand(100);
  };

  const categorieen = useMemo(
    () => Array.from(new Set(voertuigen.filter((v) => v.type === selectedType).map((v) => v.categorie))),
    [voertuigen, selectedType]
  );

  const gefilterd = useMemo(() => {
    const lijst = voertuigen.filter((v) => {
      if (v.type !== selectedType) return false;
      if (v.prijs > maxPrice) return false;
      if (reizigers !== '' && v.personen < Number(reizigers)) return false;
      if (categorie !== 'alle' && v.categorie !== categorie) return false;
      if (transmissie !== 'alle' && v.transmissie !== transmissie) return false;
      if (brandstof !== 'alle' && v.brandstof !== brandstof) return false;
      if (petAllowed && !v.huisdieren) return false;
      if (abroadAllowed && !v.buitenland) return false;
      if (unlimitedKm && !v.onbeperktKm) return false;
      if (startLocatie.trim() !== '' && v.afstandKm > maxAfstand) return false;
      if (activeFeatures.length && !activeFeatures.every((f) => v.features?.includes(f))) return false;
      return true;
    });

    switch (sortering) {
      case 'prijs-laag': return [...lijst].sort((a, b) => a.prijs - b.prijs);
      case 'prijs-hoog': return [...lijst].sort((a, b) => b.prijs - a.prijs);
      case 'rating': return [...lijst].sort((a, b) => Number(b.rating) - Number(a.rating));
      default: return [...lijst].sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
    }
  }, [voertuigen, selectedType, maxPrice, reizigers, categorie, transmissie, brandstof, petAllowed, abroadAllowed, unlimitedKm, startLocatie, maxAfstand, activeFeatures, sortering]);

  const selectClass =
    'w-full p-3 rounded-2xl border border-gray-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-emerald-700 shadow-sm';

  return (
    <div className="min-h-screen bg-[#f4f6f5] text-slate-900 font-sans">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        .font-serif-hero { font-family: 'Playfair Display', serif; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
        .leaflet-container { z-index: 1 !important; }
      `}</style>

      {/* HERO & ZOEKBALK */}
      <section className="relative overflow-hidden text-white px-4 sm:px-8 py-12 md:py-20">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/35 to-transparent" />

        <div className="absolute top-12 right-12 hidden xl:block rotate-[-6deg] z-10 pointer-events-none">
          <span className="font-handwriting text-white text-3xl leading-tight drop-shadow block">
            “Mooie routes <br />Beginnen met <br />grote dromen”
          </span>
        </div>

        <div className="max-w-7xl mx-auto relative z-10 space-y-6">
          <div className="space-y-3 max-w-2xl text-center md:text-left">
            <h1 className="font-serif-hero text-3xl sm:text-5xl md:text-6xl font-bold leading-[1.1] drop-shadow-md">
              Jouw volgende avontuur <br />begint hier
            </h1>
            <p className="text-xs sm:text-sm md:text-base font-medium text-gray-100 leading-relaxed drop-shadow">
              Huur actieve campers en caravans, laat ReX je route plannen en ontdek Europa.
            </p>
          </div>

          {/* Zoekbalk */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="bg-white rounded-3xl shadow-2xl p-4 max-w-6xl text-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-center relative border border-gray-100"
          >
            <div className="lg:col-span-3 flex items-center space-x-3 px-3 py-2 lg:border-r border-gray-200 relative">
              <MapPin className={`w-4 h-4 shrink-0 ${locatieGeldig === false ? 'text-red-500' : 'text-emerald-700'}`} />
              <div className="w-full relative">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide flex justify-between">
                  <span>Startlocatie</span>
                  {bezigMetValideren && <span className="text-[8px] text-amber-600">controleren...</span>}
                </label>
                <input
                  type="text"
                  value={startLocatie}
                  onChange={(e) => setStartLocatie(e.target.value)}
                  placeholder="Bijv. Venlo of Amsterdam"
                  className={`bg-transparent text-xs sm:text-sm w-full outline-none font-semibold text-slate-800 placeholder-gray-400 ${
                    locatieGeldig === false ? 'text-red-600' : ''
                  }`}
                />
                {sugesties.length > 0 && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-3xl shadow-2xl mt-2 z-50 max-h-48 overflow-y-auto text-xs py-2">
                    {sugesties.map((s, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          setStartLocatie(s.split(',')[0]);
                          setSugesties([]);
                          setLocatieGeldig(true);
                        }}
                        className="px-4 py-2.5 hover:bg-emerald-50 cursor-pointer truncate text-slate-700 font-semibold"
                      >
                        📍 {s}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-3 flex items-center space-x-3 px-3 py-2 lg:border-r border-gray-200">
              <SlidersHorizontal className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="w-full">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                  Max straal: <span className="text-emerald-700">{maxAfstand} km</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={300}
                  step={10}
                  value={maxAfstand}
                  onChange={(e) => setMaxAfstand(Number(e.target.value))}
                  className="w-full accent-emerald-700 cursor-pointer mt-1.5"
                />
              </div>
            </div>

            <div className="lg:col-span-2 flex items-center space-x-3 px-3 py-2 lg:border-r border-gray-200">
              <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="w-full">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide">Wanneer</label>
                <input
                  type="text"
                  value={datum}
                  onChange={(e) => setDatum(e.target.value)}
                  placeholder="Kies data..."
                  className="bg-transparent text-xs sm:text-sm w-full outline-none font-semibold text-slate-800 placeholder-gray-400"
                />
              </div>
            </div>

            <div className="lg:col-span-2 flex items-center space-x-3 px-3 py-2">
              <Users className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="w-full">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide">Reizigers</label>
                <select
                  value={reizigers}
                  onChange={(e) => setReizigers(e.target.value ? Number(e.target.value) : '')}
                  className="bg-transparent text-xs sm:text-sm w-full outline-none font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="">Aantal...</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'reiziger' : 'reizigers'}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-2 sm:col-span-2">
              <button
                type="submit"
                className="w-full bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold py-3.5 px-4 rounded-2xl shadow transition text-xs sm:text-sm flex items-center justify-center space-x-2"
              >
                <span>Zoeken</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-gray-100 mr-1">Populaire bestemmingen:</span>
            {BESTEMMINGEN.map((b) => (
              <button
                key={b}
                onClick={() => setBestemming(b)}
                className={`px-4 py-1.5 rounded-full border font-semibold transition ${
                  bestemming === b
                    ? 'bg-white text-slate-900 border-white shadow'
                    : 'bg-white/15 backdrop-blur-sm text-white border-white/40 hover:bg-white/25'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* HOOFDINHOUD */}
      <section className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-10 relative z-20 pb-20">
        
        {/* Mobiele filter knop */}
        <div className="lg:hidden mb-6 flex items-center justify-between bg-white rounded-3xl p-4 shadow-sm border border-gray-200">
          <span className="font-bold text-xs text-slate-800 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-700" /> Filters & Sortering
          </span>
          <button
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="bg-emerald-800 text-white font-bold px-4 py-2.5 rounded-2xl text-xs flex items-center gap-1.5 shadow"
          >
            <Filter className="w-4 h-4" />
            <span>{mobileFiltersOpen ? 'Sluit filters' : 'Open filters'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_440px] gap-8 items-start">

          {/* ZIJBALK FILTERS (Volledig uitklapbaar & strak op PC) */}
          <aside className={`bg-white rounded-3xl border border-gray-200 shadow-xl p-6 space-y-6 text-xs lg:block ${mobileFiltersOpen ? 'block mb-8' : 'hidden'}`}>
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-700" /> Alle filters
              </span>
              <button onClick={resetFilters} className="text-emerald-700 hover:underline text-xs font-bold">Alles wissen</button>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs">Sorteer op</label>
              <select value={sortering} onChange={(e) => setSortering(e.target.value as any)} className={selectClass}>
                <option value="populair">Populariteit</option>
                <option value="prijs-laag">Prijs: laag naar hoog</option>
                <option value="prijs-hoog">Prijs: hoog naar laag</option>
                <option value="rating">Beoordeling</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs">Voertuigtype</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setSelectedType('camper'); setCategorie('alle'); }}
                  className={`py-3 rounded-2xl border flex items-center justify-center gap-2 font-bold transition ${selectedType === 'camper' ? 'bg-emerald-50 border-emerald-700 text-emerald-800 shadow-sm' : 'bg-white border-gray-200 text-slate-700'}`}
                >
                  <Van className="w-4 h-4" /><span>Camper</span>
                </button>
                <button
                  onClick={() => { setSelectedType('caravan'); setCategorie('alle'); }}
                  className={`py-3 rounded-2xl border flex items-center justify-center gap-2 font-bold transition ${selectedType === 'caravan' ? 'bg-emerald-50 border-emerald-700 text-emerald-800 shadow-sm' : 'bg-white border-gray-200 text-slate-700'}`}
                >
                  <Car className="w-4 h-4" /><span>Caravan</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between font-bold text-slate-700 text-xs">
                <span>Maximale dagprijs</span>
                <span className="text-emerald-700 font-extrabold text-sm">€{maxPrice}</span>
              </div>
              <input
                type="range" min={25} max={500} value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-gray-500 font-semibold"><span>€25</span><span>€500</span></div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs">Model / Categorie</label>
              <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className={selectClass}>
                <option value="alle">Alle modellen</option>
                {categorieen.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs">Transmissie</label>
              <select value={transmissie} onChange={(e) => setTransmissie(e.target.value)} className={selectClass}>
                <option value="alle">Alle transmissies</option>
                <option value="Automaat">Automaat</option>
                <option value="Handgeschakeld">Handgeschakeld</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs">Brandstof</label>
              <select value={brandstof} onChange={(e) => setBrandstof(e.target.value)} className={selectClass}>
                <option value="alle">Alle brandstoffen</option>
                <option value="Benzine">Benzine</option>
                <option value="Diesel">Diesel</option>
                <option value="Elektrisch">Elektrisch</option>
              </select>
            </div>

            <div className="space-y-3 border-t border-gray-100 pt-4">
              <label className="font-bold text-slate-700 text-xs block">Huisregels & Opties</label>
              {[
                { label: 'Huisdieren toegestaan', value: petAllowed, set: setPetAllowed },
                { label: 'Buitenland toegestaan', value: abroadAllowed, set: setAbroadAllowed },
                { label: 'Onbeperkte kilometers', value: unlimitedKm, set: setUnlimitedKm },
              ].map((r) => (
                <label key={r.label} className="flex items-center space-x-3 cursor-pointer text-slate-800 font-semibold text-xs">
                  <input
                    type="checkbox" checked={r.value}
                    onChange={(e) => r.set(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 accent-emerald-700"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>

            {/* UITKLAPBARE SECTIE: Tijdens het rijden */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setOpenSectionRijden(!openSectionRijden)}
                className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
              >
                <span>Tijdens het rijden</span>
                {openSectionRijden ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {openSectionRijden && (
                <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-200">
                  {FILTERS_RIJDEN.map(({ key, label, icon: Icon }) => (
                    <button
                      key={'rijden-' + key} onClick={() => toggleFeature(key)} title={label}
                      className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-bold transition ${activeFeatures.includes(key) ? 'bg-emerald-50 border-emerald-700 text-emerald-800 shadow-sm' : 'bg-white border-gray-200 text-slate-600 hover:border-gray-300'}`}
                    >
                      <Icon className="w-4 h-4 text-emerald-700 shrink-0" /><span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* UITKLAPBARE SECTIE: Aan boord */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setOpenSectionBoord(!openSectionBoord)}
                className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
              >
                <span>Aan boord</span>
                {openSectionBoord ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {openSectionBoord && (
                <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-200">
                  {FILTERS_BOORD.map(({ key, label, icon: Icon }) => (
                    <button
                      key={'boord-' + key} onClick={() => toggleFeature(key)} title={label}
                      className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-bold transition ${activeFeatures.includes(key) ? 'bg-emerald-50 border-emerald-700 text-emerald-800 shadow-sm' : 'bg-white border-gray-200 text-slate-600 hover:border-gray-300'}`}
                    >
                      <Icon className="w-4 h-4 text-emerald-700 shrink-0" /><span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* UITKLAPBARE SECTIE: Comfort & Extra's */}
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setOpenSectionExtra(!openSectionExtra)}
                className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
              >
                <span>Comfort &amp; Extra's</span>
                {openSectionExtra ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {openSectionExtra && (
                <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-200">
                  {FILTERS_EXTRA.map(({ key, label, icon: Icon }) => (
                    <button
                      key={'extra-' + key} onClick={() => toggleFeature(key)} title={label}
                      className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-bold transition ${activeFeatures.includes(key) ? 'bg-emerald-50 border-emerald-700 text-emerald-800 shadow-sm' : 'bg-white border-gray-200 text-slate-600 hover:border-gray-300'}`}
                    >
                      <Icon className="w-4 h-4 text-emerald-700 shrink-0" /><span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>

          {/* MIDDEN: Resultaten */}
          <div className="space-y-6 min-w-0">
            <div className="bg-gradient-to-r from-sky-50 to-white rounded-3xl border border-sky-100 shadow-sm p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-teal flex items-center justify-center text-2xl shrink-0 shadow">🤖</div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="bg-white border border-gray-200 text-[10px] font-extrabold px-3 py-1 rounded-lg text-emerald-800 shadow-sm">ReX AI Assist</span>
                  <span className="font-semibold text-slate-800">Alleen actieve voertuigen worden getoond. Plan je route direct met ReX!</span>
                </div>
              </div>
              <button onClick={openRex} className="p-3 rounded-full hover:bg-white transition shrink-0 shadow-sm border border-gray-100" title="Open ReX">
                <ChevronRight className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base md:text-lg text-slate-900">
                {loading ? 'Actieve voertuigen laden...' : `${gefilterd.length} actieve ${selectedType === 'camper' ? 'campers' : 'caravans'} beschikbaar`}
              </h2>
              <div className="flex items-center gap-3 text-xs">
                <div className="flex bg-white border border-gray-200 rounded-2xl overflow-hidden font-bold shadow-sm">
                  <button className="px-4 py-2.5 bg-emerald-800 text-white">Lijst</button>
                  <button
                    onClick={() => kaartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    className="px-4 py-2.5 text-slate-700 hover:bg-gray-50"
                  >
                    Kaart
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-20 text-center text-sm text-gray-500 shadow-sm">
                <div className="animate-spin w-9 h-9 border-4 border-emerald-700 border-t-transparent rounded-full mx-auto mb-3"></div>
                Actieve voertuigen ophalen uit database...
              </div>
            ) : errorMsg ? (
              <div className="bg-red-50 rounded-3xl border border-red-200 p-10 text-center text-sm text-red-700 shadow-sm">
                <p className="font-bold">Fout bij het laden:</p>
                <p className="text-xs mt-1">{errorMsg}</p>
              </div>
            ) : gefilterd.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-16 text-center text-sm text-gray-500 shadow-sm">
                Geen actieve voertuigen gevonden binnen de geselecteerde filters.
                <button onClick={resetFilters} className="block mx-auto mt-4 text-emerald-700 font-bold hover:underline text-xs">
                  Filters wissen &amp; opnieuw proberen
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-6">
                {gefilterd.map((v) => (
                  <article key={v.id} className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-2xl transition flex flex-col group">
                    <div className="relative h-48 bg-gradient-to-br from-slate-100 to-slate-200 overflow-hidden">
                      {v.foto ? (
                        <img src={v.foto} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          {v.type === 'camper' ? <Van className="w-16 h-16" /> : <Car className="w-16 h-16" />}
                        </div>
                      )}
                      <span className="absolute top-3.5 left-3.5 text-[11px] font-extrabold text-white px-3.5 py-1 rounded-full shadow-md bg-emerald-700">
                        {v.badge}
                      </span>
                      <button
                        onClick={() => toggleFavorite(v.id)}
                        className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/95 flex items-center justify-center shadow-md hover:scale-105 transition"
                        title="Favoriet"
                      >
                        <Heart className={`w-4 h-4 ${favorites.includes(v.id) ? 'fill-red-500 text-red-500' : 'text-slate-700'}`} />
                      </button>
                    </div>

                    <div className="p-5 flex-1 space-y-3">
                      <div>
                        <h3 className="font-bold text-base text-slate-900 leading-snug">{v.title}</h3>
                        <div className="flex items-center gap-1.5 text-xs mt-1">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                          <span className="font-bold text-slate-900">{v.rating}</span>
                          <span className="text-gray-500">({v.reviews} reviews)</span>
                        </div>
                      </div>

                      <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-slate-600 font-medium">
                        <li className="flex items-center gap-2"><Users className="w-4 h-4 text-emerald-700 shrink-0" />{v.personen} personen</li>
                        <li className="flex items-center gap-2"><Bed className="w-4 h-4 text-emerald-700 shrink-0" />{v.slaapplaatsen} slaapplaatsen</li>
                        {v.extra && v.extra[0] && <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-700 shrink-0" />{v.extra[0]}</li>}
                        {v.extra && v.extra[1] && <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-700 shrink-0" />{v.extra[1]}</li>}
                      </ul>

                      <p className="flex items-center gap-2 text-xs text-slate-600 pt-2 border-t border-gray-100">
                        <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />{v.locatie}
                      </p>
                    </div>

                    <div className="px-5 pb-5 pt-3.5 flex items-center justify-between border-t border-gray-100 bg-gray-50/60">
                      <div>
                        <span className="text-2xl font-black text-slate-900">€{v.prijs}</span>
                        <span className="text-xs text-gray-500">/dag</span>
                      </div>
                      <Link
                        href={`/voertuigen/${v.id}`}
                        className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs px-5 py-3 rounded-2xl transition shadow-sm"
                      >
                        Bekijk &amp; selecteer
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* RECHTS: Vaste Kaart */}
          <div
            ref={kaartRef}
            className="relative rounded-3xl overflow-hidden border border-gray-200 shadow-2xl bg-white h-[550px] lg:h-[800px] lg:col-span-2 xl:col-span-1 xl:sticky xl:top-24"
          >
            <div className="absolute inset-0 [&_.leaflet-container]:!h-full">
              <KaartVeilig routePoints={ROUTE_POINTS} onStartRoute={() => alert('Navigatie gestart!')} />
            </div>

            {showRexPopup && (
              <div className="absolute top-4 right-4 w-72 bg-white/95 backdrop-blur rounded-3xl shadow-2xl border border-gray-100 p-5 space-y-3 z-[500] text-xs">
                <button onClick={() => setShowRexPopup(false)} className="absolute top-3 right-3 text-gray-400 hover:text-slate-800">
                  <X className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-teal flex items-center justify-center text-2xl shadow">🤖</div>
                  <div>
                    <p className="font-extrabold text-slate-900 text-sm">Hoi, ik ben ReX!</p>
                    <p className="text-[11px] text-gray-500 leading-tight">Alleen actieve voertuigen worden getoond op de kaart.</p>
                  </div>
                </div>
                <button
                  onClick={openRex}
                  className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-3 rounded-2xl transition text-xs flex items-center justify-center gap-2 shadow-md"
                >
                  <span>Vraag ReX om hulp</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="h-16" />
      </section>
    </div>
  );
}

export default function VoertuigenPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#f4f6f5] flex items-center justify-center text-sm font-semibold text-slate-600">
        Voertuigen pagina laden...
      </div>
    }>
      <VoertuigenContent />
    </Suspense>
  );
}