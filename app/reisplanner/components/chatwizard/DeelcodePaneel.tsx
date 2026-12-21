import { Share2 } from 'lucide-react';

interface DeelcodePaneelProps {
  onDeelReis?: () => void;
  deelcodeWaarde?: string;
  onDeelcodeChange?: (waarde: string) => void;
  onDeelcodeOpen?: () => void;
  toonDeelcodeInvoer?: boolean;
}

export default function DeelcodePaneel({ onDeelReis, deelcodeWaarde, onDeelcodeChange, onDeelcodeOpen, toonDeelcodeInvoer }: DeelcodePaneelProps) {
  if (!onDeelReis && !toonDeelcodeInvoer) return null;
  return (
              <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-white/60 shadow-[0_8px_40px_-12px_rgba(11,122,123,0.25)] px-4 sm:px-5 py-3 space-y-3">
                {onDeelReis && (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0B2735]">Samen plannen?</p>
                      <p className="text-[11px] text-gray-500 truncate">Deel je reis met een deelcode — gratis, zonder account.</p>
                    </div>
                    <button
                      type="button"
                      onClick={onDeelReis}
                      className="shrink-0 flex items-center gap-1.5 bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-black px-3.5 py-2.5 rounded-xl transition cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Deelcode
                    </button>
                  </div>
                )}
                {toonDeelcodeInvoer && (
                  <div className="border-t border-gray-100 pt-3">
                    <p className="text-xs font-bold text-[#0B2735] mb-2">Heb je al een deelcode? Voer die dan hier in.</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        value={deelcodeWaarde ?? ''}
                        onChange={(e) => onDeelcodeChange?.(e.target.value.replace(/\D/g, ''))}
                        onKeyDown={(e) => { if (e.key === 'Enter') onDeelcodeOpen?.(); }}
                        placeholder="12345678"
                        className="flex-1 min-w-0 rounded-xl border border-[#0B2735]/10 bg-white px-3 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition-colors focus:border-[#0B7A7B]/50 font-mono tracking-widest text-center"
                      />
                      <button
                        type="button"
                        disabled={(deelcodeWaarde ?? '').length !== 8}
                        onClick={onDeelcodeOpen}
                        className="px-4 py-2.5 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                )}
              </div>
  );
}
