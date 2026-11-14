"use client";

import React, { useState, type FormEvent, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Van, 
  Car, 
  Tent, 
  Backpack, 
  MapPin, 
  Calendar, 
  Users, 
  ChevronDown,
  SlidersHorizontal 
} from 'lucide-react';

const POPULAIRE_LOCATIES = [
  "Amsterdam",
  "Rotterdam",
  "Utrecht",
  "Den Haag",
  "Eindhoven",
  "Groningen",
  "Arnhem",
  "Zwolle",
  "Maastricht",
  "Venlo",
  "Breda",
  "Nijmegen",
  "Tilburg",
  "Heel Nederland",
];

function formatDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${value}T00:00:00`));
}

export function HomeSearch() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'campers' | 'caravans' | 'campings' | 'uitrusting'>('campers');
  const [destination, setDestination] = useState('');
  const [maxAfstand, setMaxAfstand] = useState<number>(100);
  
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [travelers, setTravelers] = useState('2 reizigers');
  
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showTravelerDropdown, setShowTravelerDropdown] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const travelerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
      if (dateRef.current && !dateRef.current.contains(event.target as Node)) {
        setShowDateDropdown(false);
      }
      if (travelerRef.current && !travelerRef.current.contains(event.target as Node)) {
        setShowTravelerDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const gefilterdeLocaties = useMemo(() => {
    const query = destination.toLowerCase().trim();
    if (!query) return POPULAIRE_LOCATIES;
    return POPULAIRE_LOCATIES.filter((locatie) =>
      locatie.toLowerCase().includes(query)
    );
  }, [destination]);

  const periodText =
    fromDate && toDate
      ? `${formatDate(fromDate)} – ${formatDate(toDate)}`
      : fromDate
      ? `Vanaf ${formatDate(fromDate)}`
      : "Wanneer?";

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    setShowDateDropdown(false);
    setShowTravelerDropdown(false);

    if (activeTab === 'campers' || activeTab === 'caravans') {
      const typeParam = activeTab === 'campers' ? 'camper' : 'caravan';
      const params = new URLSearchParams();
      params.set('type', typeParam);

      if (destination) {
        params.set('locatie', destination);
      }
      params.set('straal', String(maxAfstand));

      if (fromDate) {
        params.set('fromDate', fromDate);
      }
      if (toDate) {
        params.set('toDate', toDate);
      }
      if (fromDate && toDate) {
        params.set('datum', `${formatDate(fromDate)} t/m ${formatDate(toDate)}`);
      } else if (fromDate) {
        params.set('datum', `Vanaf ${formatDate(fromDate)}`);
      }

      const travelerNum = travelers.replace(/\D/g, '');
      if (travelerNum) {
        params.set('reizigers', travelerNum);
      }

      router.push(`/voertuigen?${params.toString()}`);
    } else {
      alert(`Zoeken naar ${activeTab} in "${destination || 'Elke bestemming'}"...`);
    }
  };

  return (
    <div>
      {/* Categorie Tabs bovenaan */}
      <div className="flex space-x-1 pl-2 overflow-x-auto pb-1">
        {[
          { id: 'campers', label: 'Campers', icon: Van },
          { id: 'caravans', label: 'Caravans', icon: Car },
          { id: 'campings', label: 'Campings', icon: Tent },
          { id: 'uitrusting', label: 'Uitrusting', icon: Backpack },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button 
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`font-semibold text-xs md:text-sm px-4 sm:px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-navy text-white' 
                  : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Zoekbalk container */}
      <div className="bg-white rounded-b-3xl rounded-tr-3xl shadow-xl p-3 border border-gray-100">
        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          
          {/* 1. Startlocatie */}
          <div className="md:col-span-3 relative px-4 py-2 md:border-r border-gray-200" ref={wrapperRef}>
            <label className="block text-[10px] uppercase font-bold text-gray-400 mb-0.5">Startlocatie</label>
            <div className="flex items-center space-x-3">
              <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
              <input 
                type="text" 
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Bijv. Venlo of Amsterdam" 
                className="bg-transparent text-sm w-full outline-none font-medium text-navy placeholder-gray-400" 
              />
            </div>

            {showSuggestions && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-3xl shadow-2xl border border-gray-100 z-50 max-h-60 overflow-y-auto py-3 px-2">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  Populaire locaties & steden
                </div>
                {gefilterdeLocaties.length > 0 ? (
                  gefilterdeLocaties.map((locatie) => (
                    <button
                      key={locatie}
                      type="button"
                      onClick={() => {
                        setDestination(locatie === "Heel Nederland" ? "" : locatie);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3 py-2.5 text-xs font-semibold text-navy hover:bg-teal/10 rounded-2xl flex items-center space-x-2 transition"
                    >
                      <MapPin className="w-3.5 h-3.5 text-teal" />
                      <span>{locatie}</span>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-3 text-xs text-gray-500 italic">
                    Geen locaties gevonden. Druk op zoeken om zelf te typen.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Max Straal */}
          <div className="md:col-span-3 px-4 py-2 md:border-r border-gray-200">
            <div className="flex items-center space-x-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="w-full">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                  Max straal: <span className="text-emerald-700 font-extrabold">{maxAfstand} km</span>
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
          </div>

          {/* 3. Wanneer */}
          <div 
            className="md:col-span-2 relative px-4 py-2 md:border-r border-gray-200 cursor-pointer hover:bg-gray-50 rounded-lg" 
            ref={dateRef}
            onClick={() => setShowDateDropdown(!showDateDropdown)}
          >
            <label className="block text-[10px] uppercase font-bold text-gray-400 mb-0.5">Wanneer</label>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className={`text-sm font-medium ${!fromDate ? 'text-gray-400' : 'text-navy'}`}>
                  {periodText}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </div>

            {showDateDropdown && (
              <div 
                className="absolute top-full left-0 mt-3 w-80 bg-white rounded-3xl shadow-2xl border border-gray-100 z-50 p-5 space-y-4 text-navy animate-in fade-in zoom-in duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-navy">
                    Kies reisperiode
                  </span>
                  <Calendar className="w-4 h-4 text-teal" />
                </div>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">Ophaaldatum</label>
                    <div className="flex items-center space-x-2 bg-white border border-gray-200 rounded-full px-4 py-3 shadow-sm focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/20 transition">
                      <Calendar className="w-4 h-4 text-teal shrink-0" />
                      <input 
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        className="w-full bg-transparent text-xs font-semibold text-navy outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">Inleverdatum</label>
                    <div className="flex items-center space-x-2 bg-white border border-gray-200 rounded-full px-4 py-3 shadow-sm focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/20 transition">
                      <Calendar className="w-4 h-4 text-teal shrink-0" />
                      <input 
                        type="date"
                        value={toDate}
                        min={fromDate || undefined}
                        onChange={(e) => setToDate(e.target.value)}
                        className="w-full bg-transparent text-xs font-semibold text-navy outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate('');
                      setToDate('');
                    }}
                    className="flex-1 py-2.5 rounded-full border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition"
                  >
                    Wis
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDateDropdown(false)}
                    className="flex-1 py-2.5 rounded-full bg-gold hover:bg-yellow-500 text-navy text-xs font-bold transition shadow-sm"
                  >
                    Bevestig
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Reizigers */}
          <div 
            className="md:col-span-2 relative px-4 py-2 cursor-pointer hover:bg-gray-50 rounded-lg" 
            ref={travelerRef}
            onClick={() => setShowTravelerDropdown(!showTravelerDropdown)}
          >
            <label className="block text-[10px] uppercase font-bold text-gray-400 mb-0.5">Reizigers</label>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="text-sm font-medium text-navy">{travelers}</span>
              </div>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </div>

            {showTravelerDropdown && (
              <div 
                className="absolute top-full left-0 right-0 mt-3 bg-white rounded-3xl shadow-2xl border border-gray-100 z-50 p-3 space-y-1"
                onClick={(e) => e.stopPropagation()}
              >
                {['1 reiziger', '2 reizigers', '3 reizigers', '4 reizigers', '5+ reizigers'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setTravelers(opt);
                      setShowTravelerDropdown(false);
                    }}
                    className="w-full text-left px-3 py-2.5 text-xs font-semibold text-navy hover:bg-teal/10 rounded-2xl transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 5. Zoeken Knop */}
          <div className="md:col-span-2">
            <button 
              type="submit" 
              className="w-full bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold py-3.5 px-4 rounded-2xl shadow transition text-sm flex items-center justify-center space-x-2"
            >
              <span>Zoeken</span>
              <span>&rarr;</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}