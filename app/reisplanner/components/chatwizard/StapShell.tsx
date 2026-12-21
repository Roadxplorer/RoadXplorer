import type { ReactNode } from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { STAP_CONTEXT, STAPPEN_LIJST } from './constants';

interface StapShellProps {
  stap: string;
  vorigeStap: string | null;
  onVorige: () => void;
  isSharedMode?: boolean;
  stapBevestigingen?: any;
  isPenHolder?: boolean;
  shareRole?: 'edit' | 'view';
  penHolderNaam?: string | null;
  stapInert: boolean;
  children: ReactNode;
}

export default function StapShell({
  stap,
  vorigeStap,
  onVorige,
  isSharedMode,
  stapBevestigingen,
  isPenHolder,
  shareRole,
  penHolderNaam,
  stapInert,
  children,
}: StapShellProps) {
  return (
              <div className="bg-gradient-to-br from-white via-white to-[#F7FCFB] rounded-3xl border border-[#0B7A7B]/15 shadow-[0_20px_52px_-28px_rgba(11,39,53,0.42)] overflow-hidden min-h-[200px]">
                
                {/* AI CONTEXT HEADER — wat ReX op basis van deze stap berekent */}
                {STAP_CONTEXT[stap] && (
                  <div className="bg-gradient-to-r from-[#0B2735] via-[#0B3445] to-[#0B4455] px-5 py-3 flex items-center gap-3 border-b border-[#D6A63A]/25">
                    <div className="w-6 h-6 rounded-full bg-[#D6A23A]/20 flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-white font-extrabold text-xs leading-none">{STAP_CONTEXT[stap]?.vraag}</p>
                    </div>
                    <span className="text-[10px] text-white/40 font-bold shrink-0">
                      {(STAPPEN_LIJST.find(s => s.id === stap)?.nr || 1)} / {STAPPEN_LIJST.length}
                    </span>
                  </div>
                )}
                
                <div key={stap} className="p-4 sm:p-6 space-y-4 sm:space-y-5 animate-unfold">
                
                {/* Terug naar de vorige vraag (bij iedere stap met een voorganger) */}
                {vorigeStap && (
                  <div className="mb-1">
                    <button 
                      type="button"
                      onClick={onVorige}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B7A7B]/20 bg-[#F6FBFB] px-2.5 py-1.5 text-[11px] font-bold text-[#0B7A7B] hover:bg-[#EEF9F9] hover:border-[#0B7A7B]/40 transition cursor-pointer min-h-9"
                    >
                      <span aria-hidden="true">←</span>
                      Vorige vraag
                    </button>
                  </div>
                )}
    
                {/* Gedeelde modus: bevestigingschip per stap */}
                {isSharedMode && stapBevestigingen?.[stap]?.by && (
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#EEF9F9] border border-teal-200 px-2.5 py-1 text-[10px] font-bold text-[#0B7A7B]">
                    <CheckCircle2 className="w-3 h-3" />
                    Laatst bevestigd door {stapBevestigingen[stap].by}
                  </div>
                )}
                
                {/* Pen-model: als viewer uitleggen waarom de bediening niet reageert */}
                {isSharedMode && isPenHolder === false && shareRole !== 'view' && stap !== 'genereren_klaar' && (
                  <div className="rounded-xl bg-[#EEF9F9] border border-teal-200 px-3 py-2.5 text-[11px] font-bold text-[#0B4455] leading-snug">
                    Je kijkt mee — {penHolderNaam || 'een reisgenoot'} stuurt nu. Klik op een keuze om over te nemen; chatten kan altijd.
                  </div>
                )}
    
                {/* Stapbediening: inert als een reisgenoot stuurt (viewer-modus) */}
                <div data-stappen-zone inert={stapInert} className={stapInert ? 'opacity-60 transition-opacity' : undefined}>
      {children}
    </div>
  </div>
  </div>
  );
}
