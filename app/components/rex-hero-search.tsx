'use client';

import React, { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Van, Car, MapPin, ArrowRight } from 'lucide-react';

const VOERTUIG_TABS = [
  { id: 'camper', label: 'Camper', icon: Van },
  { id: 'caravan', label: 'Caravan', icon: Car },
  { id: 'auto', label: 'Auto', icon: Car },
] as const;

const BESTEMMINGEN = [
  'Noorwegen',
  'Schotland',
  'Alpen',
  'Frankrijk',
  'Italië',
  'Spanje',
  'Portugal',
  'Kroatië',
  'Oostenrijk',
  'Zwitserland',
  'Zweden',
  'Ierland',
  'Duitsland',
  'Slovenië',
  'Denemarken',
  'Canada',
  'Nieuw-Zeeland',
];

const REISDUUR_OPTIES = [
  { value: 7, label: '7 dagen' },
  { value: 10, label: '10 dagen' },
  { value: 14, label: '14 dagen' },
  { value: 21, label: '21 dagen' },
];

export default function RexHeroSearch() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<(typeof VOERTUIG_TABS)[number]['id']>('camper');
  const [destination, setDestination] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [todayString, setTodayString] = useState('');
  const [days, setDays] = useState(14);
  const [travelers, setTravelers] = useState(2);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTodayString(new Date().toISOString().slice(0, 10));
  }, []);

  const suggesties = useMemo(() => {
    const q = destination.trim().toLowerCase();
    if (!q) return BESTEMMINGEN.slice(0, 6);
    return BESTEMMINGEN.filter((land) => land.toLowerCase().includes(q)).slice(0, 6);
  }, [destination]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('vehicle', activeTab);
    if (destination.trim()) params.set('destination', destination.trim());
    if (startDate) params.set('startDate', startDate);
    params.set('days', String(days));
    params.set('travelers', String(travelers));
    router.push(`/reisplanner?${params.toString()}`);
  };

  return (
    <div id="reisplanner-search" className="w-full max-w-[820px]">
      {/* Voertuigtabs */}
      <div className="flex items-center gap-2 mb-3">
        {VOERTUIG_TABS.map((tab) => {
          const Icon = tab.icon;
          const actief = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={actief}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] sm:text-xs font-bold backdrop-blur-md transition cursor-pointer ${
                actief
                  ? 'border-[#D6A23A]/80 bg-[#D6A23A]/15 text-[#F3D28A]'
                  : 'border-white/20 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Zoekbalk */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/15 bg-[#071B25]/60 p-2 backdrop-blur-xl shadow-[0_18px_50px_-18px_rgba(0,0,0,0.75)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.85fr)_minmax(0,1fr)_auto] gap-2 items-stretch">
          {/* Bestemming */}
          <div className="relative sm:col-span-2 lg:col-span-1 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
            <label htmlFor="hero-destination-input" className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Bestemming
            </label>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#E9C16F] shrink-0" />
              <input
                id="hero-destination-input"
                type="text"
                value={destination}
                onChange={(e) => { setDestination(e.target.value); setShowSuggestions(true); }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => { blurTimerRef.current = setTimeout(() => setShowSuggestions(false), 150); }}
                placeholder="Bijv. Noorwegen"
                autoComplete="off"
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-white placeholder:text-white/45 outline-none"
              />
            </div>
            {showSuggestions && suggesties.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl border border-white/15 bg-[#0B2735]/95 backdrop-blur-xl shadow-2xl p-1.5">
                {suggesties.map((land) => (
                  <button
                    key={land}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
                      setDestination(land);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-white/85 hover:bg-white/10 hover:text-white transition cursor-pointer"
                  >
                    {land}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Wanneer (date picker) */}
          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2">
            <label htmlFor="hero-date-input" className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Wanneer
            </label>
            <input
              id="hero-date-input"
              type="date"
              value={startDate}
              min={todayString || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Startdatum van de reis"
              className="w-full min-w-0 bg-transparent text-[11px] font-semibold text-white outline-none cursor-pointer [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer"
            />
          </div>

          {/* Reisduur */}
          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2">
            <label htmlFor="hero-days-select" className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Reisduur
            </label>
            <select
              id="hero-days-select"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-white outline-none cursor-pointer [&>option]:text-[#0B2735]"
            >
              {REISDUUR_OPTIES.map((optie) => (
                <option key={optie.value} value={optie.value}>{optie.label}</option>
              ))}
            </select>
          </div>

          {/* Reizigers */}
          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2">
            <label htmlFor="hero-travelers-select" className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Reizigers
            </label>
            <select
              id="hero-travelers-select"
              value={travelers}
              onChange={(e) => setTravelers(Number(e.target.value))}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-white outline-none cursor-pointer [&>option]:text-[#0B2735]"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n} {n === 1 ? 'reiziger' : 'reizigers'}</option>
              ))}
            </select>
          </div>

          {/* Submit */}
          <div className="sm:col-span-2 lg:col-span-1 min-w-[150px]">
            <button
              type="submit"
              className="w-full h-full min-h-[52px] rounded-xl bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] font-black text-xs sm:text-sm px-3 transition shadow-lg shadow-black/20 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Plan met ReX</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </form>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/55">
        <span>ReX vult je wensen in en stelt de route stap voor stap samen.</span>
      </div>
    </div>
  );
}
