'use client';

import React from 'react';
import { Heart } from 'lucide-react';

export default function FavorietenPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Favorieten</h1>
          <p className="text-xs text-gray-200">Al je bewaarde voertuigen en droomcampers op één plek.</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Opgeslagen Voertuigen</h3>
        <p className="text-xs text-gray-500">Klik op het hartje bij een voertuig om het hier te bewaren.</p>
      </div>
    </div>
  );
}