import { Sparkles, Loader2, Route, Building2, Map, Users, AlertTriangle } from 'lucide-react';

interface GenereerStapProps {
  landenBlokkade: string | null;
  isSharedMode?: boolean;
  shareRole?: 'edit' | 'view';
  setShowReviewModal: (value: boolean) => void;
  isPlanningGenereren: boolean;
  wachtOpGeneratieBevestiging: boolean;
  generationInfo?: any | null;
}

export default function GenereerStap({
  landenBlokkade,
  isSharedMode,
  shareRole,
  setShowReviewModal,
  isPlanningGenereren,
  wachtOpGeneratieBevestiging,
  generationInfo,
}: GenereerStapProps) {
  return (
                  <div className="space-y-5">
                    {landenBlokkade && (
                      <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                        <p className="text-sm font-extrabold text-rose-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                        </p>
                        <p className="text-xs font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                      </div>
                    )}
    
                    <div className="relative overflow-hidden rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-[#F4FBFA] via-white to-[#FFF9EC] p-5 sm:p-6">
                      <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#D6A23A]/15 blur-2xl" aria-hidden="true" />
                      <div className="relative flex items-start gap-3.5">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-[#0B7A7B]/20 bg-white shadow-sm">
                          <img src="/chat-avatar.jpg" alt="ReX" className="h-full w-full object-contain" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#0B7A7B]">ReX · klaar voor vertrek</p>
                          <p className="mt-1 text-base font-black leading-snug text-[#0B2735]">
                            Ik zet jullie wensen om in één vloeiend reisplan.
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
                            Eerst de route en etappes, daarna de overnachtingen en highlights. Jullie kunnen alles achteraf nog aanpassen.
                          </p>
                        </div>
                      </div>
    
                      <div className="relative mt-5 grid grid-cols-2 gap-2.5">
                        {[
                          { label: 'Route & etappes', icon: Route },
                          { label: 'Overnachtingen', icon: Building2 },
                          { label: 'Highlights', icon: Sparkles },
                          { label: 'Kaart & overzicht', icon: Map },
                        ].map(({ label, icon: Icon }) => (
                          <div key={label} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[#0B7A7B]/10 bg-white/80 px-3 py-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B2735] text-[#E9C16F]">
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="truncate text-[11px] font-extrabold text-[#0B2735]">{label}</span>
                          </div>
                        ))}
                      </div>
    
                      {!(isSharedMode && shareRole === 'view') && (
                        <div className="relative mt-4">
                          <button
                            onClick={() => setShowReviewModal(true)}
                            disabled={isPlanningGenereren || wachtOpGeneratieBevestiging || Boolean(landenBlokkade)}
                            aria-busy={isPlanningGenereren || wachtOpGeneratieBevestiging}
                            className="w-full bg-gradient-to-r from-[#D6A23A] via-[#E9C16F] to-[#D6A23A] hover:brightness-105 text-[#0B2735] font-black py-4 rounded-2xl text-sm shadow-[0_12px_28px_-12px_rgba(214,162,58,0.9)] flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-70 disabled:cursor-default"
                          >
                            {wachtOpGeneratieBevestiging ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                                <span>Wachten op bevestiging van je reisgenoot…</span>
                              </>
                            ) : isPlanningGenereren ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-[#0B2735]" />
                                <span>ReX bouwt jullie reisplanning op...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4" />
                                <span>Genereer mijn reisplanning</span>
                                <span className="text-base leading-none">→</span>
                              </>
                            )}
                          </button>
                          <p className="mt-2.5 text-center text-[11px] font-semibold text-gray-500">
                            ReX bouwt de route stap voor stap op in het live reisverslag.
                          </p>
                        </div>
                      )}
                      {isSharedMode && shareRole === 'view' && (
                        <p className="relative mt-4 text-center text-xs font-bold text-gray-500">
                          Genereren kan alleen door een medeplanner met bewerkingsrecht.
                        </p>
                      )}
                    </div>
    
                    {isSharedMode && generationInfo && (
                      <div className="rounded-2xl border border-[#0B7A7B]/15 bg-[#F4FBFA] px-4 py-3.5 space-y-2">
                        <p className="text-xs font-extrabold text-[#0B2735] flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-[#0B7A7B]" /> Samen bevestigen om te genereren
                        </p>
                        {(generationInfo.requiredBy || []).map((naam: string) => {
                          const heeftBevestigd = (generationInfo.confirmedBy || []).includes(naam);
                          return (
                            <div key={naam} className="flex items-center justify-between text-xs">
                              <span className={heeftBevestigd ? 'text-[#0B2735] font-bold' : 'text-gray-500'}>{naam}</span>
                              <span className={heeftBevestigd ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                                {heeftBevestigd ? '✓ bevestigd' : 'wacht op bevestiging'}
                              </span>
                            </div>
                          );
                        })}
                        {generationInfo.status === 'generating' && generationInfo.claimedBy && (
                          <p className="text-xs font-bold text-[#0B7A7B] flex items-center gap-1.5 pt-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {generationInfo.claimedBy} genereert de route…
                          </p>
                        )}
                        {generationInfo.alKlaar && (
                          <p className="text-xs font-bold text-emerald-700 pt-1">Route is al gegenereerd voor deze versie.</p>
                        )}
                      </div>
                    )}
                  </div>
  );
}
