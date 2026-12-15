'use client';

import React from 'react';

export default function PopularRoutes() {
  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="font-bold text-base text-[#0B2735]">Populaire routes met deze camper</h3>
          <p className="text-xs text-gray-500">Laat je inspireren door routes die perfect passen bij dit voertuig.</p>
        </div>
        <span className="text-xs font-bold text-[#0B7A7B] hover:underline cursor-pointer">Bekijk alle routes &rarr;</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-[#F4F6F7] flex flex-col">
          <div className="h-32 bg-cover bg-center" style={{ backgroundImage: "url('/homepage background.webp')" }} />
          <div className="p-4 flex flex-col justify-between flex-grow space-y-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#0B7A7B]">Noorwegen</span>
              <h4 className="font-extrabold text-sm text-[#0B2735]">Fjorden & Rust</h4>
              <div className="flex items-center space-x-3 text-[11px] text-gray-500 mt-1">
                <span>📅 14 dagen</span>
                <span>🛣️ 1.245 km</span>
              </div>
              <span className="text-[11px] text-gray-600 block mt-1">✨ 22 Highlights</span>
            </div>
            <button onClick={() => alert('Route Noorwegen geopend')} className="w-full bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-bold text-xs py-2 rounded-xl transition shadow-sm text-center">
              Bekijk route
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-[#F4F6F7] flex flex-col">
          <div className="h-32 bg-cover bg-center" style={{ backgroundImage: "url('/homepage background.webp')" }} />
          <div className="p-4 flex flex-col justify-between flex-grow space-y-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#0B7A7B]">Zweden</span>
              <h4 className="font-extrabold text-sm text-[#0B2735]">Meren & Natuur</h4>
              <div className="flex items-center space-x-3 text-[11px] text-gray-500 mt-1">
                <span>📅 10 dagen</span>
                <span>🛣️ 980 km</span>
              </div>
              <span className="text-[11px] text-gray-600 block mt-1">✨ 18 Highlights</span>
            </div>
            <button onClick={() => alert('Route Zweden geopend')} className="w-full bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-bold text-xs py-2 rounded-xl transition shadow-sm text-center">
              Bekijk route
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-[#F4F6F7] flex flex-col">
          <div className="h-32 bg-cover bg-center" style={{ backgroundImage: "url('/homepage background.webp')" }} />
          <div className="p-4 flex flex-col justify-between flex-grow space-y-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#0B7A7B]">Kroatië</span>
              <h4 className="font-extrabold text-sm text-[#0B2735]">Zon, Zee & Historie</h4>
              <div className="flex items-center space-x-3 text-[11px] text-gray-500 mt-1">
                <span>📅 14 dagen</span>
                <span>🛣️ 1.850 km</span>
              </div>
              <span className="text-[11px] text-gray-600 block mt-1">✨ 20 Highlights</span>
            </div>
            <button onClick={() => alert('Route Kroatië geopend')} className="w-full bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-bold text-xs py-2 rounded-xl transition shadow-sm text-center">
              Bekijk route
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}