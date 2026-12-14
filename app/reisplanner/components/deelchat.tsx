'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import type { DeelChatBericht } from '@/lib/realtime-reisplannen';

interface DeelChatProps {
  berichten: DeelChatBericht[];
  eigenNaam: string;
  onVerstuur: (tekst: string) => void | Promise<void>;
  relatieveTijd: (iso?: string | null) => string;
}

// Zwevende chatknop + uitklapbaar paneel voor de live samenwerking in
// gedeelde modus (lobby, ChatWizard en reisdashboard). Berichten lopen via
// de share-API + realtime-broadcast van de gedeelde reis.
export default function DeelChat({ berichten, eigenNaam, onVerstuur, relatieveTijd }: DeelChatProps) {
  const [open, setOpen] = useState(false);
  const [invoer, setInvoer] = useState('');
  // Id van het laatst gelezen bericht; bepaalt de ongelezen-teller.
  const [gelezenTot, setGelezenTot] = useState<string | null>(null);
  const [verstuurBezig, setVerstuurBezig] = useState(false);
  const verstuurBezigRef = useRef(false);
  const geinitRef = useRef(false);
  const lijstRef = useRef<HTMLDivElement>(null);

  // Laatste verdedigingslinie tegen dubbele bubbles: één bericht per server-id.
  const zichtbareBerichten = useMemo(() => {
    const gezien = new Set<string>();
    return berichten.filter((bericht) => {
      if (!bericht.id || gezien.has(bericht.id)) return false;
      gezien.add(bericht.id);
      return true;
    });
  }, [berichten]);

  // Geschiedenis bij het laden als gelezen markeren (geen valse badge).
  useEffect(() => {
    if (!geinitRef.current && zichtbareBerichten.length > 0) {
      geinitRef.current = true;
      if (!open) setGelezenTot(zichtbareBerichten[zichtbareBerichten.length - 1].id);
    }
  }, [zichtbareBerichten, open]);

  // Open paneel = alles gelezen; blijft meeschuiven bij nieuwe berichten.
  useEffect(() => {
    if (open && zichtbareBerichten.length > 0) {
      setGelezenTot(zichtbareBerichten[zichtbareBerichten.length - 1].id);
    }
  }, [open, zichtbareBerichten]);

  // Automatisch naar beneden scrollen bij nieuwe berichten / openen.
  useEffect(() => {
    if (!open) return;
    const container = lijstRef.current;
    if (container) {
      requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
      });
    }
  }, [open, zichtbareBerichten]);

  const ongelezen = useMemo(() => {
    if (open) return 0;
    const idx = zichtbareBerichten.findIndex((b) => b.id === gelezenTot);
    const nieuw = idx >= 0 ? zichtbareBerichten.slice(idx + 1) : zichtbareBerichten;
    return nieuw.filter((b) => !eigenNaam || b.by !== eigenNaam).length;
  }, [zichtbareBerichten, gelezenTot, open, eigenNaam]);

  const verstuur = async (e: React.FormEvent) => {
    e.preventDefault();
    const tekst = invoer.trim();
    if (!tekst || verstuurBezigRef.current) return;
    verstuurBezigRef.current = true;
    setVerstuurBezig(true);
    try {
      await onVerstuur(tekst);
      setInvoer('');
    } catch {
      // Invoer blijft staan, zodat het bericht eenvoudig opnieuw kan worden verstuurd.
    } finally {
      verstuurBezigRef.current = false;
      setVerstuurBezig(false);
    }
  };

  return (
    <>
      {/* Uitklapbaar chatpaneel */}
      {open && (
        <div className="fixed right-3 sm:right-4 bottom-20 sm:bottom-24 z-[70] w-[min(92vw,350px)] h-[min(65dvh,500px)] flex flex-col bg-white rounded-3xl shadow-2xl border border-[#0B7A7B]/25 overflow-hidden animate-in slide-in-from-bottom-2 fade-in duration-150" role="dialog" aria-label="Chat met reisgenoten">
          <div className="bg-gradient-to-r from-[#0B2735] to-[#0B4455] px-4 py-3 flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-extrabold text-sm leading-tight">Samen plannen</p>
              <p className="text-teal-200/80 text-[10px] leading-tight">Chat met je reisgenoten</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Chat sluiten"
              className="shrink-0 text-white/70 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={lijstRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 bg-[#F4F6F7]">
            {zichtbareBerichten.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">
                Nog geen berichten.
                <br />
                Zeg hallo tegen je reisgenoten 👋
              </p>
            ) : (
              zichtbareBerichten.map((bericht) => {
                const isEigen = Boolean(eigenNaam) && bericht.by === eigenNaam;
                return (
                  <div key={bericht.id} className={`flex ${isEigen ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] px-3 py-2 shadow-sm ${isEigen ? 'bg-[#0B7A7B] text-white rounded-2xl rounded-br-sm' : 'bg-white text-[#0B2735] rounded-2xl rounded-bl-sm border border-gray-100'}`}>
                      {!isEigen && (
                        <p className="text-[10px] font-bold text-[#0B7A7B] leading-tight">{bericht.by}</p>
                      )}
                      <p className="text-xs sm:text-[13px] leading-snug whitespace-pre-wrap break-words">{bericht.tekst}</p>
                      <p className={`text-[9px] mt-0.5 leading-tight ${isEigen ? 'text-white/60' : 'text-gray-400'}`}>
                        {relatieveTijd(bericht.at)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={(e) => { void verstuur(e); }} className="shrink-0 border-t border-gray-100 px-3 py-2.5 flex items-center gap-2 bg-white">
            <input
              type="text"
              value={invoer}
              onChange={(e) => setInvoer(e.target.value)}
              disabled={verstuurBezig}
              maxLength={500}
              placeholder="Schrijf een bericht…"
              aria-label="Chatbericht"
              className="flex-1 min-w-0 bg-[#F4F6F7] border border-gray-200 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
            />
            <button
              type="submit"
              disabled={!invoer.trim() || verstuurBezig}
              aria-label="Verstuur bericht"
              className="shrink-0 w-10 h-10 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Zwevende chatknop met ongelezen-teller */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Chat sluiten' : 'Chat met reisgenoten openen'}
        aria-expanded={open}
        className={`fixed right-3 sm:right-4 bottom-4 sm:bottom-5 z-[70] w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#D6A23A] hover:bg-[#C2902E] text-[#0B2735] shadow-2xl border border-white/40 flex items-center justify-center transition cursor-pointer ${!open && ongelezen > 0 ? 'animate-pulse' : ''}`}
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
        {!open && ongelezen > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[24px] h-6 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-black flex items-center justify-center shadow-lg border-2 border-white animate-bounce">
            {ongelezen > 9 ? '9+' : ongelezen}
          </span>
        )}
      </button>
    </>
  );
}
