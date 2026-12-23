'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Send, Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

interface RexChatProps {
  profiel?: any;
  onApply?: (wijziging: { dagAanpassingen?: any[]; dagVolgorde?: string[] }) => void;
  variant?: 'inline' | 'floating';
  open?: boolean;
  onClose?: () => void;
  suggesties?: string[];
  /** Toon ReX wel, maar maak de chat niet interactief (bijv. bij voorbeeldreizen). */
  uitgeschakeld?: boolean;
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

export default function RexChat({ profiel, onApply, variant = 'inline', open = true, onClose, suggesties, uitgeschakeld = false }: RexChatProps) {
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [invoer, setInvoer] = useState('');
  const [bezig, setBezig] = useState(false);
  const [uitgeklapt, setUitgeklapt] = useState(true);
  const [dagKeuzes, setDagKeuzes] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  const dagen = useMemo(() => {
    const lijst = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    return lijst.map((dag: any, index: number) => {
      const ruw = String(dag?.dagNr || `Dag ${index + 1}`).trim();
      const label = /^dag\s*\d+/i.test(ruw) ? ruw.replace(/^dag\s*/i, 'Dag ') : `Dag ${index + 1}`;
      return { index, label };
    });
  }, [profiel?.dagPlanningsLijst]);

  const isDagActie = (suggestie: string) => {
    const s = suggestie.toLowerCase();
    return /rustiger/.test(s) || (/camping/.test(s) && /zoek/.test(s));
  };

  const standaardDagVoor = (suggestie: string) => {
    const match = suggestie.match(/dag\s*\d+/i);
    if (match) {
      const label = match[0].replace(/^dag\s*/i, 'Dag ');
      if (dagen.some((dag: { label: string }) => dag.label.toLowerCase() === label.toLowerCase())) return label;
      const nummer = Number(label.replace(/\D/g, ''));
      const gevonden = dagen.find((dag: { label: string }) => dag.label.replace(/\D/g, '') === String(nummer));
      if (gevonden) return gevonden.label;
    }
    return dagen[0]?.label || '';
  };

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

    if (uitgeschakeld) {
      // Zelfde 'ReX typt'-gevoel, maar dit antwoord komt uit vaste code.
      window.setTimeout(() => {
        setBerichten((b) => [...b, {
          rol: 'rex',
          tekst: '**ReX is niet beschikbaar bij voorbeeldreizen**\n\nDeze reis is een voorbeeld om inspiratie op te doen. Met een eigen reis kan ik je route en etappes optimaliseren, campings en highlights toevoegen, een dag rustiger maken of een camping voor je zoeken.\n\nStart een eigen reis via de knop Reisplanner en dan sta ik direct voor je klaar!',
        }]);
        setBezig(false);
      }, 1100);
      return;
    }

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
          <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-md shadow-2xs px-3 py-2 text-[9px] font-bold text-[#0B7A7B] flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" /> ReX denkt mee…
          </div>
        </div>
      )}
    </div>
  );

  const suggestiesBlok = (
    <div className="px-3 pt-2.5 pb-2 flex flex-wrap gap-1.5 bg-gradient-to-b from-white to-[#F7FBFB] shrink-0 border-t border-gray-100/80">
      {(suggesties && suggesties.length ? suggesties : SUGGESTIES).map((s) => {
        if (dagen.length > 0 && isDagActie(s)) {
          const isCamping = /camping/i.test(s);
          const gekozenDag = dagKeuzes[s] || standaardDagVoor(s);
          return (
            <div
              key={s}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A23A]/35 bg-gradient-to-br from-white via-[#FFFDF8] to-[#F3FAFA] pl-1.5 pr-1.5 py-1 text-[10px] font-extrabold text-[#0B2735] shadow-[0_4px_12px_-6px_rgba(11,39,53,0.35)]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-sm ring-1 ring-inset ring-white/10">
                <Sparkles className="w-2.5 h-2.5" />
              </span>
              <span className="whitespace-nowrap font-sans text-sm font-extrabold leading-none text-[#0B2735]">
                {isCamping ? 'Camping zoeken voor' : 'Rustiger maken:'}
              </span>
              <select
                value={gekozenDag}
                onChange={(e) => setDagKeuzes((prev) => ({ ...prev, [s]: e.target.value }))}
                disabled={bezig}
                aria-label={isCamping ? 'Kies een dag om een camping te zoeken' : 'Kies een dag om rustiger te maken'}
                className="rounded-full border border-[#D6A23A]/30 bg-white px-1.5 py-0.5 font-sans text-[9px] font-bold leading-none text-[#0B2735] outline-none transition focus:border-[#0B7A7B] focus:ring-2 focus:ring-[#0B7A7B]/25 cursor-pointer disabled:opacity-50"
                style={{ fontSize: '9px', fontFamily: 'inherit' }}
              >
                {dagen.map((dag: { label: string }) => (
                  <option key={dag.label} value={dag.label}>{dag.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => verstuur(isCamping ? `Zoek een camping voor ${gekozenDag}` : `Maak ${gekozenDag} rustiger`)}
                disabled={bezig || !gekozenDag}
                className="rounded-full bg-[#0B2735] hover:bg-[#0B4455] text-white px-2.5 py-1 font-sans text-[10px] font-bold leading-none disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
              >
                {isCamping ? 'Zoek' : 'Maak'}
              </button>
            </div>
          );
        }
        return (
          <button
            key={s}
            type="button"
            onClick={() => verstuur(s)}
            disabled={bezig}
            className="group inline-flex items-center gap-1.5 rounded-full border border-[#D6A23A]/35 bg-gradient-to-br from-white via-[#FFFDF8] to-[#F3FAFA] pl-1.5 pr-3 py-1.5 text-[10px] font-extrabold text-[#0B2735] shadow-[0_4px_12px_-6px_rgba(11,39,53,0.35)] hover:border-[#D6A23A]/70 hover:shadow-[0_8px_18px_-8px_rgba(11,39,53,0.45)] hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A7B] disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-sm ring-1 ring-inset ring-white/10">
              <Sparkles className="w-2.5 h-2.5" />
            </span>
            {s}
          </button>
        );
      })}
    </div>
  );

  const invoerBlok = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        verstuur(invoer);
      }}
      className="p-2.5 flex items-center gap-2 bg-gradient-to-t from-[#F7FBFB] to-white border-t border-gray-100 shrink-0"
    >
      <input
        value={invoer}
        onChange={(e) => setInvoer(e.target.value)}
        placeholder="Typ je bericht…"
        style={{ fontSize: '11px' }}
        className="flex-1 min-w-0 rounded-xl bg-white border border-gray-200/90 px-3 py-2 outline-none shadow-[inset_0_1px_2px_rgba(11,39,53,0.06)] focus:border-[#0B7A7B] focus:ring-2 focus:ring-[#0B7A7B]/15 transition"
      />
      <button
        type="submit"
        disabled={bezig || !invoer.trim()}
        className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#E9C16F] to-[#D6A23A] hover:brightness-105 text-[#0B2735] shadow-[0_6px_14px_-6px_rgba(214,162,58,0.8)] flex items-center justify-center disabled:opacity-40 active:scale-95 transition cursor-pointer shrink-0"
        aria-label="Versturen"
      >
        <Send className="w-3.5 h-3.5" />
      </button>
    </form>
  );

  // Inline variant: past direct in het ReX-kaartje op het dashboard.
  if (variant === 'inline') {
    return (
      <div className="rounded-2xl border border-[#0B7A7B]/15 bg-white shadow-[0_16px_40px_-28px_rgba(11,39,53,0.5)] overflow-hidden flex flex-col">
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
