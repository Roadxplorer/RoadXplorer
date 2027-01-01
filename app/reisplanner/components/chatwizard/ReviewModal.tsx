import { Check, Sparkles, AlertTriangle, Users, MapPin, Calendar, Van, Gauge, Fuel, Loader2 } from 'lucide-react';
import type { ReisProfiel } from './types';

interface ReviewModalProps {
  showReviewModal: boolean;
  isSharedMode?: boolean;
  setShowReviewModal: (value: boolean) => void;
  reviewGezelschap: string;
  bestemmingLabel: string;
  reviewPeriode: string;
  reviewVoertuig: string;
  reviewReistempo: string;
  reviewSfeerOvernachting: string;
  shareRole?: 'edit' | 'view';
  wijzigVanuitReview: (stap: any) => void;
  profiel: ReisProfiel;
  reviewBudgetIndicatie: string | null;
  reviewNachten: number;
  reviewBudgetBand: { min: number; max: number | null } | null;
  reviewBudgetKeuzes: string[];
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  reviewVoertuigWaarschuwingen: string[];
  generationInfo?: any | null;
  eigenNaam?: string;
  landenBlokkade: string | null;
  meerlandenLijst: string[];
  meerlandenWaarschuwingenLijst: { id?: string; titel?: string; tekst?: string }[];
  heeftWeinigNachten: boolean;
  meerlandenAkkoord: boolean;
  setMeerlandenAkkoord: (value: boolean) => void;
  isPlanningGenereren: boolean;
  wachtOpGeneratieBevestiging: boolean;
  handleStartGeneratie: () => void | Promise<void>;
}

export default function ReviewModal({
  showReviewModal,
  isSharedMode,
  setShowReviewModal,
  reviewGezelschap,
  bestemmingLabel,
  reviewPeriode,
  reviewVoertuig,
  reviewReistempo,
  reviewSfeerOvernachting,
  shareRole,
  wijzigVanuitReview,
  profiel,
  reviewBudgetIndicatie,
  reviewNachten,
  reviewBudgetBand,
  reviewBudgetKeuzes,
  reisStijl,
  reviewVoertuigWaarschuwingen,
  generationInfo,
  eigenNaam,
  landenBlokkade,
  meerlandenLijst,
  meerlandenWaarschuwingenLijst,
  heeftWeinigNachten,
  meerlandenAkkoord,
  setMeerlandenAkkoord,
  isPlanningGenereren,
  wachtOpGeneratieBevestiging,
  handleStartGeneratie,
}: ReviewModalProps) {
  if (!showReviewModal) return null;
  return (
            <div
              className="fixed inset-0 z-[10002] flex items-center justify-center bg-[#061923]/80 p-3 sm:p-6 backdrop-blur-md animate-fade-in"
              data-geen-pen
              role="dialog"
              aria-modal="true"
              aria-label="Controleer je reis vóór de AI-generatie"
            >
              <div className="relative w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-2xl sm:rounded-[28px] bg-gradient-to-br from-[#0B2735] via-[#0B3445] to-[#071F29] text-white shadow-2xl border border-white/15 animate-unfold">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#D6A23A] to-transparent" />
                <div className="p-6 sm:p-9 space-y-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#D6A23A]/20 border border-[#D6A23A]/40 flex items-center justify-center shrink-0">
                        <Sparkles className="w-6 h-6 text-[#E9C16F]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#E9C16F]">Laatste controle</p>
                        <h3 className="text-xl sm:text-2xl font-black leading-tight">Klaar voor jullie AI-reisplanning?</h3>
                        <p className="text-xs sm:text-sm text-teal-100/75 mt-1.5 leading-snug">
                          Controleer jullie keuzes. ReX (Gemini) start pas nadat {isSharedMode ? 'alle reisgenoten hebben bevestigd' : 'jij bevestigt'}.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowReviewModal(false)}
                      aria-label="Review sluiten"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition cursor-pointer text-xl leading-none"
                    >
                      &times;
                    </button>
                  </div>
    
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { icon: Users, label: 'Gezelschap', value: reviewGezelschap, target: 'gezelschap' },
                      { icon: MapPin, label: 'Bestemming', value: bestemmingLabel || "Nog niet gekozen", target: 'reisstijl' },
                      { icon: Calendar, label: 'Reisperiode', value: reviewPeriode, target: 'datums' },
                      { icon: Van, label: 'Vervoermiddel', value: reviewVoertuig, target: 'voertuig_keuze' },
                      ...(reisStijl === 'fly_drive'
                        ? []
                        : [{ icon: Gauge, label: 'Reistempo & rijtijden', value: reviewReistempo, target: 'reistempo' }]),
                      { icon: Sparkles, label: 'Sfeer & overnachtingen', value: reviewSfeerOvernachting, target: 'tempo_budget' },
                    ].map((item) => {
                      const Icon = item.icon;
                      const kanWijzigen = !isSharedMode || shareRole !== 'view';
                      return (
                        <div
                          key={item.label}
                          className={`rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3.5 flex items-start gap-3 ${
                            item.target === 'reistempo' || item.target === 'tempo_budget' ? 'sm:col-span-2' : ''
                          }`}
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#0B7A7B]/25 border border-teal-300/20 flex items-center justify-center shrink-0">
                            <Icon className="w-4.5 h-4.5 text-[#7EE3DD]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-black uppercase tracking-wider text-teal-200/60">{item.label}</p>
                            <p className="text-sm font-bold leading-snug mt-0.5 break-words">{item.value}</p>
                          </div>
                          {kanWijzigen && (
                            <button
                              type="button"
                              onClick={() => { void wijzigVanuitReview(item.target); }}
                              className="min-h-10 px-3 rounded-lg bg-white/10 border border-white/15 text-[11px] font-black text-[#E9C16F] hover:bg-white/20 active:scale-95 shrink-0 cursor-pointer touch-manipulation transition"
                            >
                              Wijzig
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {Array.isArray(profiel.specifiekeInteresses) && profiel.specifiekeInteresses.length > 0 && (
                      <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3.5 sm:col-span-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-teal-200/60">Interesses &amp; must-sees</p>
                        <p className="text-sm font-bold leading-snug mt-1">
                          {profiel.specifiekeInteresses.join(', ')}
                          {profiel.specifiekeWensen?.trim() ? ` · ${profiel.specifiekeWensen.trim()}` : ''}
                        </p>
                      </div>
                    )}
                  </div>
    
                  {/* Transparante indicatie: alleen rekenwerk op basis van jullie eigen invoer */}
                  <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-5 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-[#E9C16F] flex items-center gap-1.5">
                      <Fuel className="w-4 h-4" /> Indicatieve budgetindicatie
                    </p>
                    {reviewBudgetIndicatie ? (
                      <p className="text-base font-black">
                        {reviewBudgetIndicatie} <span className="text-xs font-semibold text-teal-100/70">voor {reviewNachten} nachten</span>
                      </p>
                    ) : (
                      <p className="text-sm font-semibold text-teal-100/70">
                        {profiel.campingOvernachtingen === false && profiel.hotelOvernachtingen === false
                          ? 'Geen campings of hotels meegenomen — er is daarom geen dagbudget-indicatie.'
                          : (reviewBudgetBand ? 'Vul het aantal nachten in voor een indicatie.' : 'Kies een camping- of accommodatiecomfort/dagbudget in de vorige stap voor een indicatie.')}
                      </p>
                    )}
                    {reviewBudgetKeuzes.length > 0 && (
                      <p className="text-xs font-semibold leading-relaxed text-teal-100/70">
                        Gekozen budget: {reviewBudgetKeuzes.join(' · ')}
                      </p>
                    )}
                    <p className="text-xs leading-relaxed text-teal-100/65">
                      Dit is een indicatieve bandbreedte op basis van jullie invoer en de dagbudgetten uit de wizard. Geen AI-schatting en exclusief brandstof, tol, veerboten{profiel.reisStijl === 'fly_drive' || reisStijl === 'fly_drive' ? ', vluchten en vervoer ter plekke' : ''}. De definitieve kostenraming volgt in het reisdashboard nadat de route gegenereerd is.
                    </p>
                  </div>
    
                  {reviewVoertuigWaarschuwingen.length > 0 && (
                    <div className="rounded-2xl bg-amber-400/10 border border-amber-300/30 p-5 space-y-2.5">
                      <p className="text-xs font-black uppercase tracking-[0.14em] text-amber-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" /> Voertuig-aandachtspunten
                      </p>
                      <ul className="space-y-2">
                        {reviewVoertuigWaarschuwingen.map((waarschuwing, i) => (
                          <li key={i} className="text-xs leading-snug text-amber-50/90 flex items-start gap-2">
                            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                            <span>{waarschuwing}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-[11px] text-amber-100/60">Deze aandachtspunten zijn afgeleid van de gegevens die jullie zelf invulden en worden meegenomen in de routeopdracht aan ReX.</p>
                    </div>
                  )}
    
                  {isSharedMode && (
                    <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-teal-200/70">Bevestiging reisgenoten</p>
                      <div className="space-y-1.5">
                        {(generationInfo?.requiredBy || [eigenNaam || 'Jij']).map((naam: string) => {
                          const bevestigd = Boolean(generationInfo?.confirmedBy?.includes(naam));
                          return (
                            <div key={naam} className="flex items-center justify-between text-xs">
                              <span className="font-bold text-white/85">{naam}</span>
                              <span className={`font-black text-[11px] flex items-center gap-1 ${bevestigd ? 'text-emerald-300' : 'text-amber-300'}`}>
                                {bevestigd ? <><Check className="w-3 h-3" /> bevestigd</> : 'wacht op bevestiging'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
    
                  {landenBlokkade && (
                    <div className="rounded-2xl border border-rose-300/40 bg-rose-500/10 p-4 space-y-1.5" role="alert">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-rose-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" /> Landen niet combineerbaar
                      </p>
                      <p className="text-[11px] font-semibold text-rose-50/90 leading-snug">{landenBlokkade}</p>
                    </div>
                  )}
    
                  {!landenBlokkade && meerlandenLijst.length >= 2 && (
                    <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-teal-200/70">Landen &amp; routevolgorde</p>
                      <p className="text-xs font-bold text-white">
                        {meerlandenLijst.map((l, i) => `${i + 1}. ${l}`).join(' → ')}
                        {Number(profiel.totaalNachten) > 0 ? ` · ${profiel.totaalNachten} nachten · ±${Math.max(1, Math.floor(Number(profiel.totaalNachten) / meerlandenLijst.length))} per land` : ''}
                      </p>
                      {meerlandenWaarschuwingenLijst.length > 0 && (
                        <ul className="space-y-1">
                          {meerlandenWaarschuwingenLijst.map((w) => (
                            <li key={w.id} className="text-[10px] text-amber-100/90 leading-snug"><strong>{w.titel}:</strong> {w.tekst}</li>
                          ))}
                        </ul>
                      )}
                      {heeftWeinigNachten && !meerlandenAkkoord && (
                        <label className="flex items-start gap-2.5 rounded-xl bg-white/10 border border-white/10 p-2.5 cursor-pointer">
                          <input type="checkbox" checked={meerlandenAkkoord} onChange={(e) => setMeerlandenAkkoord(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#E9C16F]" />
                          <span className="text-[11px] font-bold text-white leading-snug">Ik begrijp dat er weinig nachten per land zijn; ReX plant kortere stops en verdeelt de dagen zo goed mogelijk.</span>
                        </label>
                      )}
                    </div>
                  )}
    
                  <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowReviewModal(false)}
                      className="flex-1 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-black text-sm transition cursor-pointer"
                    >
                      Terug naar wizard
                    </button>
                    <button
                      type="button"
                      disabled={isPlanningGenereren || wachtOpGeneratieBevestiging || Boolean(landenBlokkade) || (heeftWeinigNachten && !meerlandenAkkoord)}
                      onClick={() => {
                        setShowReviewModal(false);
                        void handleStartGeneratie();
                      }}
                      className="flex-[1.4] py-4 rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] ring-1 ring-[#B8862B]/30 hover:brightness-105 text-[#0B2735] font-black text-sm shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95),inset_0_1px_0_rgba(255,255,255,0.45)] transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-default cursor-pointer"
                    >
                      {wachtOpGeneratieBevestiging ? (
                        <><Loader2 className="w-4 h-4 animate-spin" /> Wachten op bevestiging van je reisgenoot…</>
                      ) : (
                        <><Sparkles className="w-4 h-4" /> Bevestig &amp; start AI-reisplanning</>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
  );
}
