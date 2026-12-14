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
  // Tijdstip van het allereerste renderen. Berichten met een tijdstip van
  // vóór dit moment zijn 'geschiedenis' (worden als gelezen gemarkeerd);
  // berichten ná dit moment kwamen live binnen en blijven ongelezen tot
  // het paneel wordt geopend. Zonder deze grens markeerde het
  // initialisatie-effect ook vers binnengekomen berichten als gelezen,
  // waardoor de popup/badge nooit afging voor het eerste bericht.
  const mountTijdRef = useRef<number>(Date.now());
  const lijstRef = useRef<HTMLDivElement>(null);
  // Id van het laatst ongelezen bericht waarvoor de popup is weggeklikt;
  // een nieuwer bericht toont de popup opnieuw (de badge blijft altijd staan).
  const [popupVerbergenId, setPopupVerbergenId] = useState<string | null>(null);

  // Laatste verdedigingslinie tegen dubbele bubbles: één bericht per server-id.
  const zichtbareBerichten = useMemo(() => {
    const gezien = new Set<string>();
    return berichten.filter((bericht) => {
      if (!bericht.id || gezien.has(bericht.id)) return false;
      gezien.add(bericht.id);
      return true;
    });
  }, [berichten]);

  // Geschiedenis (berichten van vóór het laden van deze pagina) als gelezen
  // markeren bij het laden — geen valse badge. Berichten die pas ná het laden
  // binnenkomen blijven ongelezen, ook als het de allereerste batch is.
  useEffect(() => {
    if (!geinitRef.current && zichtbareBerichten.length > 0) {
      geinitRef.current = true;
      if (!open) {
        const grens = mountTijdRef.current;
        const voorMount = zichtbareBerichten.filter((b) => {
          const t = b.at ? new Date(b.at).getTime() : NaN;
          return Number.isFinite(t) && t <= grens;
        });
        if (voorMount.length > 0) {
          setGelezenTot(voorMount[voorMount.length - 1].id);
        }
      }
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

  // Ongelezen berichten van reisgenoten (paneel dicht). De popup hieronder
  // toont structureel het laatste ongelezen bericht + de teller zolang er
  // iets ongelezen is — hij verdwijnt niet vanzelf.
  const ongelezenLijst = useMemo(() => {
    if (open) return [] as DeelChatBericht[];
    const idx = zichtbareBerichten.findIndex((b) => b.id === gelezenTot);
    const nieuw = idx >= 0 ? zichtbareBerichten.slice(idx + 1) : zichtbareBerichten;
    return nieuw.filter((b) => !eigenNaam || b.by !== eigenNaam);
  }, [zichtbareBerichten, gelezenTot, open, eigenNaam]);

  const ongelezen = ongelezenLijst.length;
  const laatsteOngelezen = ongelezenLijst[ongelezenLijst.length - 1] ?? null;
  const toonPopup = !open && laatsteOngelezen !== null && laatsteOngelezen.id !== popupVerbergenId;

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

      {/* Popup bij ongelezen berichten van reisgenoten (paneel dicht).
          Blijft staan zolang er iets ongelezen is; wegklikken verbergt alleen
          de popup (tot er een nieuwer bericht komt), de badge blijft staan. */}
      {toonPopup && laatsteOngelezen && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setPopupVerbergenId(null); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { setPopupVerbergenId(null); setOpen(true); } }}
          className="fixed right-3 sm:right-4 bottom-24 sm:bottom-28 z-[70] w-[min(85vw,320px)] text-left bg-white rounded-2xl shadow-2xl border border-[#0B7A7B]/25 px-3.5 py-3 flex items-start gap-2.5 animate-in slide-in-from-bottom-2 fade-in duration-200 cursor-pointer"
          aria-label={`${ongelezen} ongelezen bericht${ongelezen === 1 ? '' : 'en'}, laatste van ${laatsteOngelezen.by}, klik om te openen`}
        >
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xs font-black">
              {laatsteOngelezen.by?.charAt(0) || '?'}
            </div>
            {ongelezen > 1 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center border border-white">
                {ongelezen > 9 ? '9+' : ongelezen}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold text-[#0B7A7B] leading-tight">
              {ongelezen === 1 ? `Nieuw bericht van ${laatsteOngelezen.by}` : `${ongelezen} nieuwe berichten · laatste van ${laatsteOngelezen.by}`}
            </p>
            <p className="text-xs text-[#0B2735] leading-snug line-clamp-2">{laatsteOngelezen.tekst}</p>
          </div>
          <span
            role="button"
            aria-label="Melding sluiten"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); setPopupVerbergenId(laatsteOngelezen.id); }}
            onKeyDown={(e) => { e.stopPropagation(); setPopupVerbergenId(laatsteOngelezen.id); }}
            className="shrink-0 text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        </div>
      )}

      {/* Zwevende chatknop met ongelezen-teller */}
      <button
        type="button"
        onClick={() => { setPopupVerbergenId(null); setOpen((v) => !v); }}
        aria-label={open ? 'Chat sluiten' : ongelezen > 0 ? `Chat openen, ${ongelezen} ongelezen bericht${ongelezen === 1 ? '' : 'en'}` : 'Chat met reisgenoten openen'}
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
