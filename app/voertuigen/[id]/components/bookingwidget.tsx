'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, Star, AlertTriangle, Check } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { format, parseISO, startOfDay } from 'date-fns';

function isDatumGeblokkeerd(datum: Date, geblokkeerdeDatums: string[]): boolean {
  const vandaag = startOfDay(new Date());
  if (datum < vandaag) return true;
  const iso = format(datum, 'yyyy-MM-dd');
  return geblokkeerdeDatums.includes(iso);
}

export default function BookingWidget({
  vehicle,
  ophaalDatum,
  setOphaalDatum,
  retourDatum,
  setRetourDatum,
  geblokkeerdeDatums,
}: {
  vehicle: any;
  ophaalDatum: string;
  setOphaalDatum: (d: string) => void;
  retourDatum: string;
  setRetourDatum: (d: string) => void;
  geblokkeerdeDatums: string[];
}) {
  // Beveiliging tegen prerender-crashes tijdens de Vercel build
  if (!vehicle) return null;

  const [showCalendar, setShowCalendar] = useState(false);
  const [datumFout, setDatumFout] = useState<string | null>(null);

  useEffect(() => {
    if (!ophaalDatum || !retourDatum) {
      setDatumFout(null);
      return;
    }

    const start = new Date(ophaalDatum);
    const end = new Date(retourDatum);

    if (end < start) {
      setDatumFout('De retourdatum kan niet voor de ophaaldatum liggen.');
      return;
    }

    let current = new Date(start);
    let heeftConflict = false;

    while (current <= end) {
      const dateString = current.toISOString().split('T')[0];
      if (geblokkeerdeDatums.includes(dateString)) {
        heeftConflict = true;
        break;
      }
      current.setDate(current.getDate() + 1);
    }

    if (heeftConflict) {
      setDatumFout('⚠️ Gekozen periode bevat datums die al door de verhuurder zijn geblokkeerd.');
    } else {
      setDatumFout(null);
    }
  }, [ophaalDatum, retourDatum, geblokkeerdeDatums]);

  const ophaalObj = new Date(ophaalDatum);
  const retourObj = new Date(retourDatum);
  const diffTime = retourObj.getTime() - ophaalObj.getTime();
  const calculatedDays = isNaN(diffTime)
    ? 1
    : Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  const totalRental = vehicle.pricePerDay * calculatedDays;
  const grandTotal = totalRental + vehicle.serviceCost;

  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-xl space-y-5">
      <div className="flex justify-between items-baseline border-b border-gray-100 pb-4">
        <div>
          <span className="text-2xl font-black text-[#0B2735]">€{vehicle.pricePerDay}</span>
          <span className="text-xs text-gray-500 font-medium"> per dag</span>
        </div>
        <div className="flex items-center space-x-1 text-xs font-bold text-[#0B2735]">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span>{vehicle.rating}</span>
          <span className="text-[10px] text-gray-400 font-normal">
            ({vehicle.reviewsCount})
          </span>
        </div>
      </div>

      <div className="space-y-3 text-xs relative">
        <div>
          <label className="block font-bold text-gray-700 mb-1">Ophaaldatum</label>
          <div
            onClick={() => setShowCalendar(!showCalendar)}
            className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-gray-200 bg-[#F4F6F7]/80 hover:border-[#0B7A7B] focus-within:border-[#0B7A7B] focus-within:bg-white transition-all cursor-pointer shadow-sm"
          >
            <span className="font-bold text-[#0B2735] text-xs tracking-wide">
              {ophaalDatum ? format(parseISO(ophaalDatum), 'dd-MM-yyyy') : 'Selecteer ophaaldatum'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0 ml-2">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">Retourdatum</label>
          <div
            onClick={() => setShowCalendar(!showCalendar)}
            className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-gray-200 bg-[#F4F6F7]/80 hover:border-[#0B7A7B] focus-within:border-[#0B7A7B] focus-within:bg-white transition-all cursor-pointer shadow-sm"
          >
            <span className="font-bold text-[#0B2735] text-xs tracking-wide">
              {retourDatum ? format(parseISO(retourDatum), 'dd-MM-yyyy') : 'Selecteer retourdatum'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0 ml-2">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
        </div>

        {showCalendar && (
          <div className="absolute z-50 left-0 right-0 mt-1 bg-white rounded-2xl border-2 border-gray-200 shadow-xl p-3">
            <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-100">
              <span className="font-bold text-[#0B2735] text-xs">Selecteer reisperiode</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCalendar(false);
                }}
                className="text-gray-400 hover:text-[#0B2735] text-xs font-bold px-2 py-1 rounded"
              >
                ✕ Sluiten
              </button>
            </div>
            <div className="flex justify-center">
              <DayPicker
                mode="range"
                numberOfMonths={1}
                selected={{
                  from: ophaalDatum ? parseISO(ophaalDatum) : undefined,
                  to: retourDatum ? parseISO(retourDatum) : undefined,
                }}
                onSelect={(range) => {
                  if (range?.from) {
                    setOphaalDatum(format(range.from, 'yyyy-MM-dd'));
                  } else {
                    setOphaalDatum('');
                  }
                  if (range?.to) {
                    setRetourDatum(format(range.to, 'yyyy-MM-dd'));
                    setShowCalendar(false);
                  } else {
                    setRetourDatum('');
                  }
                }}
                disabled={(date) => isDatumGeblokkeerd(date, geblokkeerdeDatums)}
                modifiers={{
                  blocked: (date) => isDatumGeblokkeerd(date, geblokkeerdeDatums),
                }}
                modifiersClassNames={{
                  blocked: 'line-through text-red-400 opacity-60 cursor-not-allowed',
                }}
                showOutsideDays={false}
                className="p-1"
              />
            </div>
          </div>
        )}

        {datumFout && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-2xl flex items-start space-x-2 text-[11px] leading-relaxed mt-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{datumFout}</span>
          </div>
        )}

        <div className="pt-2">
          <label className="block font-bold text-gray-700 mb-1">Reisduur</label>
          <div className="px-3.5 py-3 rounded-2xl border-2 border-gray-200 bg-[#F4F6F7] font-extrabold text-[#0B2735] text-xs">
            {calculatedDays} dagen
          </div>
        </div>
      </div>

      <div className="space-y-2 pt-3 border-t border-gray-100 text-xs text-gray-600">
        <div className="flex justify-between">
          <span>
            €{vehicle.pricePerDay} x {calculatedDays} dagen
          </span>
          <span className="font-semibold text-[#0B2735]">€{totalRental}</span>
        </div>
        <div className="flex justify-between">
          <span>Servicekosten</span>
          <span className="font-semibold text-[#0B2735]">€{vehicle.serviceCost}</span>
        </div>
      </div>

      <div className="flex justify-between items-baseline pt-3 border-t border-gray-200 text-sm font-extrabold text-[#0B2735]">
        <span>Totaal</span>
        <span className="text-xl">€{grandTotal}</span>
      </div>

      <button
        disabled={Boolean(datumFout)}
        onClick={() =>
          alert(
            `Reservering gestart voor ${vehicle.title} van ${ophaalDatum} t/m ${retourDatum}! Totaal: €{grandTotal}`
          )
        }
        className={`w-full font-extrabold py-3.5 rounded-2xl transition shadow-md text-sm text-center ${
          datumFout
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
            : 'bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735]'
        }`}
      >
        {datumFout ? 'Kies andere datums' : 'Reserveer nu'}
      </button>

      <button
        onClick={() => alert('Reis gepland met ReX')}
        className="w-full bg-[#F4F6F7] hover:bg-gray-100 border border-gray-200 text-[#0B2735] font-bold py-3 rounded-2xl transition text-xs flex items-center justify-center space-x-2"
      >
        <span>🤖</span>
        <span>Plan een reis met ReX</span>
      </button>

      <div className="space-y-2 pt-3 border-t border-gray-100 text-[11px] text-gray-600">
        <div className="flex items-center space-x-2">
          <Check className="w-3.5 h-3.5 text-[#0B7A7B]" />
          <span>Gratis omboeken (tot 48 uur van tevoren)</span>
        </div>
        <div className="flex items-center space-x-2">
          <Check className="w-3.5 h-3.5 text-[#0B7A7B]" />
          <span>Volledig verzekerd</span>
        </div>
        <div className="flex items-center space-x-2">
          <Check className="w-3.5 h-3.5 text-[#0B7A7B]" />
          <span>Persoonlijk contact met de verhuurder</span>
        </div>
        <div className="flex items-center space-x-2">
          <Check className="w-3.5 h-3.5 text-[#0B7A7B]" />
          <span>Geen verborgen kosten</span>
        </div>
      </div>
    </div>
  );
}