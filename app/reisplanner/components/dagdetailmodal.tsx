'use client';

import React from 'react';
import { X, ExternalLink } from 'lucide-react';

interface DagDetailModalProps {
  actieveDagDetail: any | null;
  setActieveDagDetail: (dag: any | null) => void;
}

export default function DagDetailModal({ actieveDagDetail, setActieveDagDetail }: DagDetailModalProps) {
  if (!actieveDagDetail) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[#0B2735]/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 relative border border-white/20">
        <button
          onClick={() => setActieveDagDetail(null)}
          className="absolute top-4 right-4 bg-gray-100 p-2.5 rounded-full hover:bg-gray-200 transition"
        >
          <X className="w-5 h-5 text-[#0B2735]" />
        </button>

        <span className="bg-[#0B7A7B] text-white text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
          {actieveDagDetail.dagNr} • ReX AI Assistent
        </span>

        <h3 className="text-xl font-extrabold text-[#0B2735]">{actieveDagDetail.titel}</h3>
        <p className="text-xs text-gray-600 leading-relaxed">{actieveDagDetail.beschrijving}</p>

        <div className="space-y-2 bg-[#F4F6F7] p-4 rounded-2xl text-xs border border-gray-100">
          <p>
            <strong>🌅 Ochtend:</strong> {actieveDagDetail.ochtendActiviteit}
          </p>
          <p>
            <strong>☀️ Middag:</strong> {actieveDagDetail.middagActiviteit}
          </p>
          <p>
            <strong>🚗 Reisduur:</strong> ~{actieveDagDetail.rijUren} uur ({actieveDagDetail.rijAfstandKm} km)
          </p>
        </div>

        <div className="border-t pt-3 flex items-center justify-between text-xs gap-3">
          <div>
            <p className="font-extrabold text-[#0B2735]">⛺ {actieveDagDetail.acsiCamping.naam}</p>
            <p className="text-gray-500 text-[11px]">
              {actieveDagDetail.acsiCamping.kenmerk} •{' '}
              {actieveDagDetail.acsiCamping.prijs !== null && actieveDagDetail.acsiCamping.prijs !== undefined
                ? `€${actieveDagDetail.acsiCamping.prijs}/nacht`
                : 'Actuele prijs op ACSI'}
            </p>
          </div>
          <a
            href={actieveDagDetail.acsiCamping.affiliateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#D6A23A] text-[#0B2735] font-extrabold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1 hover:bg-yellow-500 shadow transition shrink-0"
          >
            Bekijk op ACSI <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <button
          onClick={() => setActieveDagDetail(null)}
          className="w-full bg-[#0B7A7B] text-white font-bold py-3 rounded-2xl text-xs hover:bg-[#096364] transition shadow"
        >
          Sluiten
        </button>
      </div>
    </div>
  );
}