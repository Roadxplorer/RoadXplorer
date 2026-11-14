'use client';

import React from 'react';
import { HelpCircle, MessageSquare } from 'lucide-react';

export default function HelpSupportPage() {
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Help & Support</h1>
          <p className="text-xs text-gray-200">Heb je vragen over je reis of huurauto? We staan voor je klaar.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <HelpCircle className="w-8 h-8 text-teal" />
          <h3 className="font-extrabold text-navy text-base">Veelgestelde Vragen</h3>
          <p className="text-xs text-gray-500">Bekijk antwoorden over verzekeringen, borg en pechhulp onderweg.</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <MessageSquare className="w-8 h-8 text-teal" />
          <h3 className="font-extrabold text-navy text-base">Contact met Support</h3>
          <p className="text-xs text-gray-500">Start direct een chat met onze klantenservice of de verhuurder.</p>
        </div>
      </div>
    </div>
  );
}