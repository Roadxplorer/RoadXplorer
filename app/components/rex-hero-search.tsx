'use client';

import React, { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { format, isValid } from 'date-fns';
import { nl } from 'date-fns/locale';
import { Van, Car, MapPin, ArrowRight, CalendarDays, ChevronDown, X, Check } from 'lucide-react';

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

const KALENDER_CLASSNAMES = {
  root: 'rdp',
  month: 'space-y-2',
  months: 'relative flex flex-row gap-4 justify-center',
  month_caption: 'flex items-center justify-center py-1 px-14',
  caption_label: 'font-bold text-sm text-[#0B2735]',
  nav: 'absolute top-0 left-0 right-0 flex items-center justify-between px-1 pointer-events-none',
  button_previous: 'pointer-events-auto p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
  button_next: 'pointer-events-auto p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
  weeks: 'flex flex-col gap-1.5 min-h-[15rem]',
  week: 'flex gap-[2px]',
  weekdays: 'flex gap-[2px]',
  weekday: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] text-center text-[10px] font-bold text-gray-500 uppercase',
  day: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] h-[1.75rem] sm:h-[2rem] md:h-[2.2rem] flex items-center justify-center text-xs font-medium text-[#0B2735] rounded-lg hover:bg-[#0B7A7B]/10 transition',
  day_button: 'w-full h-full flex items-center justify-center',
  selected: 'bg-[#0B7A7B] text-white hover:bg-[#0B4455]',
  range_start: 'bg-[#0B7A7B] text-white rounded-l-lg',
  range_end: 'bg-[#0B7A7B] text-white rounded-r-lg',
  range_middle: 'bg-[#0B7A7B]/20 text-[#0B7A7B] rounded-none',
  today: 'ring-2 ring-[#D6A23A]',
  outside: 'text-gray-300',
  disabled: 'text-gray-300 cursor-not-allowed opacity-50 line-through',
};

export default function RexHeroSearch() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<(typeof VOERTUIG_TABS)[number]['id']>('camper');
  const [destination, setDestination] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [travelers, setTravelers] = useState(2);
  const [showTravelers, setShowTravelers] = useState(false);
  const [vandaag, setVandaag] = useState<Date | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const travelersRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVandaag(new Date());
    const onPointerDown = (e: PointerEvent) => {
      if (travelersRef.current && !travelersRef.current.contains(e.target as Node)) setShowTravelers(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const suggesties = useMemo(() => {
    const q = destination.trim().toLowerCase();
    if (!q) return BESTEMMINGEN.slice(0, 6);
    return BESTEMMINGEN.filter((land) => land.toLowerCase().includes(q)).slice(0, 6);
  }, [destination]);

  const datumLabel = useMemo(() => {
    const { from, to } = dateRange;
    if (!from) return 'Kies je datums';
    if (!to) return `${format(from, 'd MMM', { locale: nl })} – kies einddatum`;
    const zelfdeJaar = from.getFullYear() === to.getFullYear();
    const start = format(from, zelfdeJaar ? 'd MMM' : 'd MMM yyyy', { locale: nl });
    const eind = format(to, 'd MMM yyyy', { locale: nl });
    return `${start} – ${eind}`;
  }, [dateRange]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('vehicle', activeTab);
    if (destination.trim()) params.set('destination', destination.trim());
    const from = dateRange.from;
    const to = dateRange.to || dateRange.from;
    if (from && isValid(from)) params.set('startDate', format(from, 'yyyy-MM-dd'));
    if (to && isValid(to)) params.set('endDate', format(to, 'yyyy-MM-dd'));
    params.set('travelers', String(travelers));
    router.push(`/reisplanner?${params.toString()}`);
  };

  return (
    <div id="reisplanner-search" className="rex-search w-full max-w-[820px]">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1.3fr)_minmax(0,0.85fr)_auto] gap-2 items-stretch">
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
                placeholder="Noorwegen, Schotland..."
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

          {/* Wanneer — datumrange-picker zoals in de chatwizard */}
          <div className="relative rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
            <label className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Wanneer
            </label>
            <button
              type="button"
              onClick={() => setShowDatePicker((v) => !v)}
              aria-haspopup="dialog"
              aria-expanded={showDatePicker}
              className="flex w-full items-center gap-2 text-left cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-[#E9C16F] shrink-0" />
              <span className={`min-w-0 flex-1 truncate text-xs font-semibold ${dateRange.from ? 'text-white' : 'text-white/45'}`}>
                {datumLabel}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-white/40 shrink-0 transition-transform ${showDatePicker ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Reizigers � premium custom dropdown */}
          <div ref={travelersRef} className="relative rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2">
            <span className="block text-[9px] font-black uppercase tracking-[0.14em] text-white/50 mb-0.5">
              Reizigers
            </span>
            <button
              type="button"
              onClick={() => setShowTravelers((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={showTravelers}
              className="flex w-full min-w-0 items-center justify-between gap-1 text-left cursor-pointer touch-manipulation"
            >
              <span className="truncate text-xs font-semibold text-white">
                {travelers} {travelers === 1 ? 'reiziger' : 'reizigers'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-white/40 transition-transform ${showTravelers ? 'rotate-180' : ''}`} />
            </button>
            {showTravelers && (
              <div
                role="listbox"
                aria-label="Aantal reizigers"
                className="absolute left-0 top-full z-50 mt-2 min-w-[150px] rounded-2xl border border-white/15 bg-[#0B2735]/95 p-1.5 shadow-2xl backdrop-blur-xl"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="option"
                    aria-selected={travelers === n}
                    onClick={() => { setTravelers(n); setShowTravelers(false); }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                      travelers === n
                        ? 'bg-[#D6A23A]/20 text-[#F3D28A]'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{n} {n === 1 ? 'reiziger' : 'reizigers'}</span>
                    {travelers === n && <Check className="w-3.5 h-3.5 text-[#E9C16F] shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="sm:col-span-2 lg:col-span-1 min-w-[150px]">
            <button
              id="hero-rex-submit"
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

      {showDatePicker && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[#04151E]/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kies je reisdatums"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowDatePicker(false); }}
        >
          <div className="w-full max-w-[350px] rounded-3xl bg-white p-4 sm:p-5 shadow-2xl border border-gray-200 animate-unfold">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">Wanneer</p>
                <h3 className="text-base font-black text-[#0B2735]">Kies jullie reisdatums</h3>
                <p className="text-[10px] font-semibold text-gray-500 mt-0.5">Klik een vertrekdatum en daarna een retourdatum.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDatePicker(false)}
                aria-label="Datumkiezer sluiten"
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl border border-gray-200 p-2 sm:p-3">
              <DayPicker
                mode="range"
                numberOfMonths={1}
                locale={nl}
                weekStartsOn={1}
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={(range) => {
                  const from = range?.from;
                  const to = range?.to;
                  const zelfdeDag = from && to && format(from, 'yyyy-MM-dd') === format(to, 'yyyy-MM-dd');
                  if (from && to && !zelfdeDag) {
                    setDateRange({ from, to });
                    return;
                  }
                  setDateRange({ from, to: undefined });
                }}
                disabled={vandaag ? { before: vandaag } : undefined}
                showOutsideDays={false}
                formatters={{
                  formatWeekdayName: (date) => ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'][date.getDay()],
                }}
                classNames={KALENDER_CLASSNAMES}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
              <span className="text-[11px] font-bold text-[#0B2735]">{datumLabel}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setDateRange({}); }}
                  className="text-[11px] font-bold text-gray-500 hover:text-[#0B2735] px-2 py-1.5 cursor-pointer"
                >
                  Wis
                </button>
                <button
                  type="button"
                  disabled={!dateRange.from}
                  onClick={() => setShowDatePicker(false)}
                  className="rounded-xl bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] text-[11px] font-black px-4 py-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  Toepassen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
