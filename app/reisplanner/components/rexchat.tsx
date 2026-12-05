'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Send, Sparkles, Loader2 } from 'lucide-react';

interface RexChatProps {
  open: boolean;
  onClose: () => void;
  profiel?: any;
  onApply?: (dagAanpassingen: any[]) => void;
}

type Bericht = { rol: 'user' | 'rex'; tekst: string };

const SUGGESTIES = [
  'Voeg een extra nacht toe aan onze laatste stop',
  'Maak een rustigere dag met de kinderen',
  'Tip een mooie wandeling voor dag 3',
];

export default function RexChat({ open, onClose, profiel, onApply }: RexChatProps) {
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [invoer, setInvoer] = useState('');
  const [bezig, setBezig] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && berichten.length === 0) {
      setBerichten([
        {
          rol: 'rex',
          tekst: `Hoi ${profiel?.username || 'reiziger'}! Ik ben ReX. Vraag me om iets aan te passen aan je reis of om tips voor onderweg.`,
        },
      ]);
    }
  }, [open, berichten.length, profiel?.username]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [berichten, bezig, open]);

  if (!open) return null;

  const verstuur = async (tekst: string) => {
    const bericht = tekst.trim();
    if (!bericht || bezig) return;

    const nieuweLijst: Bericht[] = [...berichten, { rol: 'user', tekst: bericht }];
    setBerichten(nieuweLijst);
    setInvoer('');
    setBezig(true);

    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'chat',
          bericht,
          geschiedenis: nieuweLijst.slice(-8),
          profiel,
        }),
      });
      const data = await res.json();
      const antwoord = data?.antwoord || 'Sorry, ik kon je bericht niet verwerken. Probeer het opnieuw.';
      setBerichten((b) => [...b, { rol: 'rex', tekst: antwoord }]);

      if (Array.isArray(data?.dagAanpassingen) && data.dagAanpassingen.length > 0 && onApply) {
        onApply(data.dagAanpassingen);
      }
    } catch {
      setBerichten((b) => [...b, { rol: 'rex', tekst: 'Er ging iets mis bij het versturen. Probeer het opnieuw.' }]);
    } finally {
      setBezig(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-6 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full sm:max-w-md h-[88vh] sm:h-[620px] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B7A7B] to-[#0B2735] text-white p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-black text-sm leading-tight">ReX</p>
              <p className="text-[11px] text-white/70">Jouw AI Reisassistent</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
            aria-label="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Berichten */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFB]">
          {berichten.map((m, i) => (
            <div key={i} className={`flex ${m.rol === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                  m.rol === 'user'
                    ? 'bg-[#0B7A7B] text-white rounded-br-md'
                    : 'bg-white border border-gray-200 text-[#0B2735] rounded-bl-md shadow-2xs'
                }`}
              >
                {m.tekst}
              </div>
            </div>
          ))}
          {bezig && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs text-gray-500 shadow-2xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> ReX denkt na…
              </div>
            </div>
          )}
        </div>

        {/* Suggesties */}
        <div className="px-3 pt-2 pb-1 flex gap-2 overflow-x-auto bg-white shrink-0">
          {SUGGESTIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => verstuur(s)}
              disabled={bezig}
              className="shrink-0 text-[11px] font-bold text-[#0B7A7B] bg-teal-50 border border-teal-200 rounded-full px-3 py-1.5 hover:bg-teal-100 disabled:opacity-50 transition cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Invoer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verstuur(invoer);
          }}
          className="p-3 flex items-center gap-2 bg-white border-t border-gray-100 shrink-0"
        >
          <input
            value={invoer}
            onChange={(e) => setInvoer(e.target.value)}
            placeholder="Typ je bericht…"
            className="flex-1 bg-gray-100 border border-transparent focus:border-[#0B7A7B] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs outline-none transition"
          />
          <button
            type="submit"
            disabled={bezig || !invoer.trim()}
            className="w-10 h-10 rounded-xl bg-[#0B7A7B] hover:bg-teal-700 text-white flex items-center justify-center disabled:opacity-40 transition cursor-pointer"
            aria-label="Versturen"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
