'use client';

import React from 'react';
import { BookOpen, Plus } from 'lucide-react';

export default function MijnReisverhaalPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Reisverhaal & Blog</h1>
          <p className="text-xs text-gray-200">Deel jouw avonturen en mooiste camperfoto's met de RoadXplorer community.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-extrabold text-navy text-base">Jouw Reisverhalen</h3>
          <button type="button" onClick={() => alert('Nieuw verhaal toevoegen!')} className="bg-teal text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Nieuw verhaal
          </button>
        </div>
        <p className="text-xs text-gray-500">Je hebt nog geen reisverhalen gepubliceerd.</p>
      </div>
    </div>
  );
}