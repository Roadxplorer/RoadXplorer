'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Send, Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

interface RexChatProps {
  profiel?: any;
  onApply?: (wijziging: { dagAanpassingen?: any[]; dagVolgorde?: string[] }) => void;
  variant?: 'inline' | 'floating';
  open?: boolean;
  onClose?: () => void;
  suggesties?: string[];
}

type Bericht = { rol: 'user' | 'rex'; tekst: string };

// Rendert **vet** als <strong> en behoudt regelafbrekingen.
function renderRexTekst(tekst: string) {
  const delen = tekst.split(/\*\*(.+?)\*\*/g);
  return delen.map((deel, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-extrabold text-[#0B2735]">
        {deel}
      </strong>
    ) : (
      <React.Fragment key={i}>{deel}</React.Fragment>
    )
  );
}

const SUGGESTIES = [
  'Verfijn mijn route',
  'Maak de reis rustiger',
  'Tips voor onderweg',
  'Mooiste stops per dag',
];

function begroeting(profiel: any): string {
  const voorWie = profiel?.voorWie && typeof profiel.voorWie === 'string' ? profiel.voorWie.trim() : '';
  const username = profiel?.username && typeof profiel.username === 'string' ? profiel.username.trim() : '';
  let naam = voorWie || username;
  if (!naam && profiel?.gezelschap && typeof profiel.gezelschap === 'string') {
    const delen = profiel.gezelschap.split('en');
    if (delen.length > 1 && delen[0].trim()) naam = delen[0].trim();
  }
  const afgeslotenNaam = naam || 'Reiziger';
  return `Hoi ${afgeslotenNaam}!\n\nJullie reis ziet er geweldig uit! Wil je nog iets aanpassen of heb je tips nodig voor leuke stops met de kinderen?`;
}

export default function RexChat({ profiel, onApply, variant = 'inline', open = true, onClose, suggesties }: RexChatProps) {
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [invoer, setInvoer] = useState('');
  const [bezig, setBezig] = useState(false);
  const [uitgeklapt, setUitgeklapt] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (berichten.length === 0) {
      setBerichten([{ rol: 'rex', tekst: begroeting(profiel) }]);
    }
  }, [berichten.length, profiel]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [berichten, bezig, uitgeklapt]);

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

      const heeftAanpassingen =
        (Array.isArray(data?.dagAanpassingen) && data.dagAanpassingen.length > 0) ||
        (Array.isArray(data?.dagVolgorde) && data.dagVolgorde.length > 0);
      if (heeftAanpassingen && onApply) {
        onApply({ dagAanpassingen: data?.dagAanpassingen, dagVolgorde: data?.dagVolgorde });
      }
    } catch {
      setBerichten((b) => [...b, { rol: 'rex', tekst: 'Er ging iets mis bij het versturen. Probeer het opnieuw.' }]);
    } finally {
      setBezig(false);
    }
  };

  const berichtenBlok = (
    <div ref={scrollRef} role="log" aria-live="polite" className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8FAFB] min-h-0">
      <span className="sr-only">Gesprek met ReX</span>
      {berichten.map((m, i) => (
        <div key={i} className={`flex ${m.rol === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[88%] px-3 py-2 rounded-2xl text-[9px] leading-relaxed whitespace-pre-wrap ${
              m.rol === 'user'
                ? 'bg-[#0B7A7B] text-white rounded-br-md'
                : 'bg-white border border-gray-200 text-[#0B2735] rounded-bl-md shadow-2xs'
            }`}
          >
            {m.rol === 'rex' ? renderRexTekst(m.tekst) : m.tekst}
          </div>
        </div>
      ))}
      {bezig && (
        <div className="flex justify-start">
          <div className="bg-white border border-gray-200 rounded-2xl px-3 py-2 flex items-center gap-2 text-[10px] text-gray-500 shadow-2xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> ReX denkt na…
          </div>
        </div>
      )}
    </div>
  );

  const suggestiesBlok = (
    <div className="px-3 pt-2 pb-1 flex flex-wrap gap-1.5 bg-white shrink-0">
      {(suggesties && suggesties.length ? suggesties : SUGGESTIES).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => verstuur(s)}
          disabled={bezig}
          className="inline-flex items-center gap-1.5 text-[9px] font-bold text-[#0B7A7B] bg-gradient-to-br from-teal-50 to-white border border-teal-200 rounded-full px-2.5 py-1 hover:border-[#0B7A7B] hover:shadow-sm disabled:opacity-50 transition cursor-pointer"
        >
          <Sparkles className="w-3 h-3 opacity-70" />
          {s}
        </button>
      ))}
    </div>
  );

  const invoerBlok = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        verstuur(invoer);
      }}
      className="p-2 flex items-center gap-2 bg-white border-t border-gray-100 shrink-0"
    >
      <input
        value={invoer}
        onChange={(e) => setInvoer(e.target.value)}
        placeholder="Typ je bericht…"
        style={{ fontSize: '11px' }}
        className="flex-1 min-w-0 bg-gray-100 border border-transparent focus:border-[#0B7A7B] focus:bg-white rounded-lg px-2.5 py-1.5 outline-none transition"
      />
      <button
        type="submit"
        disabled={bezig || !invoer.trim()}
        className="w-8 h-8 rounded-lg bg-[#0B7A7B] hover:bg-teal-700 text-white flex items-center justify-center disabled:opacity-40 transition cursor-pointer shrink-0"
        aria-label="Versturen"
      >
        <Send className="w-3.5 h-3.5" />
      </button>
    </form>
  );

  // Inline variant: past direct in het ReX-kaartje op het dashboard.
  if (variant === 'inline') {
    return (
      <div className="rounded-2xl border border-gray-200 overflow-hidden flex flex-col">
        {bezig && (
          <div className="h-0.5 w-full bg-teal-100 overflow-hidden" aria-hidden="true">
            <div className="h-full w-1/3 bg-[#0B7A7B] animate-[progress_1.2s_ease-in-out_infinite]" />
          </div>
        )}
        <div className="max-h-[50vh] min-h-[300px] flex flex-col">{berichtenBlok}</div>
        {suggestiesBlok}
        {invoerBlok}
      </div>
    );
  }

  // Floating variant: niet-blokkerend, uitklapbaar paneel rechtsonder.
  if (!open) return null;
  return (
    <div className="fixed z-[70] bottom-4 right-4 left-4 sm:left-auto w-auto sm:w-[400px] flex flex-col items-end pointer-events-none">
      <div
        className={`w-full bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col pointer-events-auto transition-all duration-300 ${
          uitgeklapt ? 'h-[min(560px,80vh)]' : 'h-auto'
        }`}
      >
        <div className="bg-gradient-to-r from-[#0B7A7B] to-[#0B2735] text-white p-3.5 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setUitgeklapt((v) => !v)}
            className="flex items-center gap-3 text-left cursor-pointer"
            title={uitgeklapt ? 'Inklappen' : 'Uitklappen'}
          >
            <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-black text-sm leading-tight">ReX</p>
              <p className="text-[10px] text-white/70">Jouw AI Reisassistent</p>
            </div>
            <span className="ml-1 text-white/70">
              {uitgeklapt ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-white/20 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {uitgeklapt && (
          <>
            {berichtenBlok}
            {suggestiesBlok}
            {invoerBlok}
          </>
        )}
      </div>
    </div>
  );
}
