'use client';

import React from 'react';
import { Bed, Users, Utensils, Droplet, Bath, Sun, Zap, Flame, Coffee, Compass, Car, Wind } from 'lucide-react';

export default function VehicleSpecs() {
  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
      <h3 className="font-bold text-base text-[#0B2735]">Alle specificaties</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Bed className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">4 slaapplaatsen</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Users className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">4 zitplaatsen</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Utensils className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Keuken</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Droplet className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Douche</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Bath className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Toilet</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Sun className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Airco</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Zap className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Zonnepaneel</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Flame className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Verwarming</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Coffee className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Koelkast</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Compass className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Navigatie</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Car className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Achteruitrijcamera</span>
        </div>
        <div className="p-3 rounded-2xl bg-[#F4F6F7] border border-gray-200 flex flex-col items-center space-y-1.5">
          <Wind className="w-5 h-5 text-[#0B7A7B]" />
          <span className="font-bold text-[#0B2735]">Cruisecontrol</span>
        </div>
      </div>
      <div className="text-center pt-2">
        <button onClick={() => alert('Alle specificaties getoond')} className="text-xs font-bold text-[#0B7A7B] hover:underline">
          Toon alle specificaties ▼
        </button>
      </div>
    </div>
  );
}