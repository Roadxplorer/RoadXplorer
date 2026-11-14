'use client';

import React from 'react';

export default function SimilarVehicles() {
  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
      <h3 className="font-bold text-base text-[#0B2735]">Vergelijkbare voertuigen</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Mercedes Sprinter 4x4', price: '€145', rating: '4.9 (86)' },
          { title: 'Fiat Ducato', price: '€95', rating: '4.6 (73)' },
          { title: 'Citroen Jumper', price: '€60', rating: '4.8 (96)' },
          { title: 'Ford Transit Custom', price: '€110', rating: '4.8 (91)' },
        ].map((item, idx) => (
          <div key={idx} className="border border-gray-200 rounded-2xl overflow-hidden bg-[#F4F6F7] p-3 space-y-2">
            <div className="h-28 bg-cover bg-center rounded-xl relative" style={{ backgroundImage: "url('/homepage background.webp')" }}>
              <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/80 flex items-center justify-center text-xs text-red-500">♥</span>
            </div>
            <h4 className="font-bold text-xs text-[#0B2735]">{item.title}</h4>
            <div className="flex justify-between items-center text-xs">
              <span className="font-extrabold text-[#0B2735]">{item.price}<span className="text-[10px] font-normal text-gray-500">/dag</span></span>
              <span className="flex items-center space-x-1 text-amber-500 font-bold"><span>★</span><span className="text-[#0B2735]">{item.rating}</span></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}