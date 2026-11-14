'use client';

import React from 'react';
import { SlidersHorizontal, Van, Car, ChevronUp, ChevronDown } from 'lucide-react';

interface VoertuigFiltersProps {
  sortering: string;
  setSortering: (val: any) => void;
  selectedType: 'camper' | 'caravan';
  setSelectedType: (type: 'camper' | 'caravan') => void;
  setCategorie: (cat: string) => void;
  maxPrice: number;
  setMaxPrice: (val: number) => void;
  categorie: string;
  categorieen: string[];
  transmissie: string;
  setTransmissie: (val: string) => void;
  brandstof: string;
  setBrandstof: (val: string) => void;
  petAllowed: boolean;
  setPetAllowed: (val: boolean) => void;
  abroadAllowed: boolean;
  setAbroadAllowed: (val: boolean) => void;
  unlimitedKm: boolean;
  setUnlimitedKm: (val: boolean) => void;
  activeFeatures: string[];
  toggleFeature: (key: string) => void;
  resetFilters: () => void;
  mobileFiltersOpen: boolean;
  filtersRijden: { key: string; label: string; icon: any }[];
  filtersBoord: { key: string; label: string; icon: any }[];
  filtersExtra: { key: string; label: string; icon: any }[];
}

export function VoertuigFilters({
  sortering,
  setSortering,
  selectedType,
  setSelectedType,
  setCategorie,
  maxPrice,
  setMaxPrice,
  categorie,
  categorieen,
  transmissie,
  setTransmissie,
  brandstof,
  setBrandstof,
  petAllowed,
  setPetAllowed,
  abroadAllowed,
  setAbroadAllowed,
  unlimitedKm,
  setUnlimitedKm,
  activeFeatures,
  toggleFeature,
  resetFilters,
  mobileFiltersOpen,
  filtersRijden,
  filtersBoord,
  filtersExtra,
}: VoertuigFiltersProps) {
  const [openRijden, setOpenRijden] = React.useState(true);
  const [openBoord, setOpenBoord] = React.useState(true);
  const [openExtra, setOpenExtra] = React.useState(false);

  const selectClass =
    'w-full p-3 rounded-2xl border border-gray-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-emerald-700 shadow-sm';

  return (
    <aside className={`bg-white rounded-3xl border border-gray-200 shadow-xl p-6 space-y-6 text-xs lg:block ${mobileFiltersOpen ? 'block mb-8' : 'hidden'}`}>
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <span className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-emerald-700" /> Alle filters
        </span>
        <button onClick={resetFilters} className="text-emerald-700 hover:underline text-xs font-bold">Alles wissen</button>
      </div>

      <div className="space-y-2">
        <label className="font-bold text-slate-700 text-xs">Sorteer op</label>
        <select value={sortering} onChange={(e) => setSortering(e.target.value)} className={selectClass}>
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

      {/* Uitklapbaar: Tijdens het rijden */}
      <div className="border-t border-gray-100 pt-4 space-y-3">
        <button
          type="button"
          onClick={() => setOpenRijden(!openRijden)}
          className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
        >
          <span>Tijdens het rijden</span>
          {openRijden ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {openRijden && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {filtersRijden.map(({ key, label, icon: Icon }) => (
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

      {/* Uitklapbaar: Aan boord */}
      <div className="border-t border-gray-100 pt-4 space-y-3">
        <button
          type="button"
          onClick={() => setOpenBoord(!openBoord)}
          className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
        >
          <span>Aan boord</span>
          {openBoord ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {openBoord && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {filtersBoord.map(({ key, label, icon: Icon }) => (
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

      {/* Uitklapbaar: Comfort & Extra's */}
      <div className="border-t border-gray-100 pt-4 space-y-3">
        <button
          type="button"
          onClick={() => setOpenExtra(!openExtra)}
          className="w-full flex items-center justify-between font-bold text-slate-800 text-xs py-1"
        >
          <span>Comfort &amp; Extra's</span>
          {openExtra ? <ChevronUp className="w-4 h-4 text-emerald-700" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {openExtra && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {filtersExtra.map(({ key, label, icon: Icon }) => (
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
  );
}