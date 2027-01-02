'use client';

import { Compass, Download as DownloadIcon, Database, Plus, Share2, Sparkles, Search, Navigation, Route, WifiOff, Wallet } from 'lucide-react';
import RexChat from '../../rexchat';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import type { WeatherWidgetProps } from '../../weatherwidget';
import type { Reisbudget, ReisbudgetDeelnemerSaldo, ReisbudgetOverdracht } from '@/lib/reisbudget';

interface RexWeerNotitiesKolomProps {
  DailyWeatherForecastCard: ComponentType<{ location: string; date: string | null; label: string; donker?: boolean | undefined; }>;
  WeatherWidget: ComponentType<WeatherWidgetProps>;
  activeDay: any;
  activeDayIndex: number;
  activeForecastDate: any;
  bestemming: any;
  commandQuery: string;
  dagLijst: any[];
  destinationImageQuery: any;
  donkereKaarten: boolean;
  drukteVoorDatum: (iso?: string | null | undefined) => { label: string; uitleg: string; kleur: string; };
  handleAddDag: () => void;
  handleDownloadOfflineBundel: () => Promise<void>;
  handleExportGpx: () => Promise<void>;
  handleExportPdf: () => Promise<void>;
  handleSaveRoute: () => Promise<boolean>;
  handleShare: () => Promise<void>;
  kKaart: "bg-white/5 border-white/10 backdrop-blur-sm" | "bg-white border-gray-200/90";
  notitiesTekst: string;
  openRexPopup: (titel: string) => void;
  pasRexWijzigingenToe: (wijziging: { dagAanpassingen?: any[] | undefined; dagVolgorde?: string[] | undefined; }) => void;
  profiel: any;
  reisbudget: Reisbudget;
  reisbudgetSamenvatting: { reisbudget: Reisbudget; totaalUitgegeven: number; resterend: number | null; perCategorie: Record<string, number>; saldi: ReisbudgetDeelnemerSaldo[]; overdrachten: ReisbudgetOverdracht[]; };
  rexSuggesties: string[] | undefined;
  rexUitgeschakeld: boolean;
  setCommandQuery: Dispatch<SetStateAction<string>>;
  setKostBetaaldDoor: Dispatch<SetStateAction<string>>;
  setNavModalModus: Dispatch<SetStateAction<"keuze" | "instellingen">>;
  setNavModalOpen: Dispatch<SetStateAction<boolean>>;
  setReisverhaalStartIdx: Dispatch<SetStateAction<number>>;
  setShowBudgetSplitser: Dispatch<SetStateAction<boolean>>;
  setShowCommandPalette: Dispatch<SetStateAction<boolean>>;
  setShowNotesModal: Dispatch<SetStateAction<boolean>>;
  setShowRexAanbevelingenModal: Dispatch<SetStateAction<boolean>>;
  setShowRouteModal: Dispatch<SetStateAction<boolean>>;
  setShowVerhaalModal: Dispatch<SetStateAction<boolean>>;
  showCommandPalette: boolean;
}

export default function RexWeerNotitiesKolom({ DailyWeatherForecastCard, WeatherWidget, activeDay, activeDayIndex, activeForecastDate, bestemming, commandQuery, dagLijst, destinationImageQuery, donkereKaarten, drukteVoorDatum, handleAddDag, handleDownloadOfflineBundel, handleExportGpx, handleExportPdf, handleSaveRoute, handleShare, kKaart, notitiesTekst, openRexPopup, pasRexWijzigingenToe, profiel, reisbudget, reisbudgetSamenvatting, rexSuggesties, rexUitgeschakeld, setCommandQuery, setKostBetaaldDoor, setNavModalModus, setNavModalOpen, setReisverhaalStartIdx, setShowBudgetSplitser, setShowCommandPalette, setShowNotesModal, setShowRexAanbevelingenModal, setShowRouteModal, setShowVerhaalModal, showCommandPalette }: RexWeerNotitiesKolomProps) {
  return (
    <>
        {/* RECHTER KOLOM: REX + WEER + NOTITIES */}
        <div className="min-w-0 space-y-3 order-3 xl:order-3">
          
          {/* Card 1: ReX (AI Travel Assistant) */}
          <div className={`rounded-xl border ${kKaart} shadow-xs p-4 space-y-3`}>
            <div className="flex items-center gap-3">
              <img src="/chat-avatar.jpg" alt="ReX" className="w-10 h-10 rounded-2xl object-cover border border-[#0B7A7B]/30 shadow-sm" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-[#0B2735]">ReX</h4>
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
                  </span>
                </div>
                <p className="text-[11px] font-medium text-gray-600">Jouw AI Reisassistent</p>
              </div>
            </div>

            {/* Inline ReX chat — standaard zichtbaar, dashboard blijft bruikbaar */}
            <RexChat
              variant="inline"
              profiel={{ ...profiel, dagPlanningsLijst: dagLijst }}
              onApply={pasRexWijzigingenToe}
              suggesties={rexSuggesties}
              uitgeschakeld={rexUitgeschakeld}
            />

            {/* Command palette (⌘K) */}
            {showCommandPalette && (
              <div
                className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm p-4 flex items-start justify-center print:hidden"
                onClick={(e) => { if (e.target === e.currentTarget) setShowCommandPalette(false); }}
              >
                <div className="mt-24 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                    <Search className="w-4 h-4 text-gray-400" />
                    <input
                      autoFocus
                      value={commandQuery}
                      onChange={(e) => setCommandQuery(e.target.value)}
                      placeholder="Zoek een actie…"
                      className="flex-1 text-sm outline-none text-[#0B2735]"
                    />
                    <kbd className="bg-gray-100 rounded px-1.5 py-0.5 text-[10px] font-black text-gray-500">ESC</kbd>
                  </div>
                  <div className="max-h-[50vh] overflow-y-auto p-2">
                    {[
                      { label: 'Dag toevoegen', hint: 'Planning', icon: Plus, run: () => handleAddDag() },
                      { label: 'Route bewerken', hint: 'Route', icon: Route, run: () => setShowRouteModal(true) },
                      { label: 'Opslaan', hint: 'Beheer', icon: Database, run: () => handleSaveRoute() },
                      { label: 'Exporteer PDF', hint: 'Delen', icon: DownloadIcon, run: () => handleExportPdf() },
                      { label: 'Exporteer GPX-route', hint: 'Delen', icon: Navigation, run: () => handleExportGpx() },
                      { label: 'Navigatie-instellingen', hint: 'Navigatie', icon: Compass, run: () => { setNavModalModus('instellingen'); setNavModalOpen(true); } },
                      { label: 'Offline reisbundel', hint: 'Offline', icon: WifiOff, run: () => handleDownloadOfflineBundel() },
                      { label: 'Reis delen', hint: 'Delen', icon: Share2, run: () => handleShare() },
                    ]
                      .filter((a) => a.label.toLowerCase().includes(commandQuery.toLowerCase()))
                      .map((a) => {
                        const Icon = a.icon;
                        return (
                          <button
                            key={a.label}
                            type="button"
                            onClick={() => { a.run(); setShowCommandPalette(false); setCommandQuery(''); }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F0F7F8] text-left transition cursor-pointer"
                          >
                            <span className="w-8 h-8 rounded-lg bg-teal-50 text-[#0B7A7B] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="flex-1 text-sm font-bold text-[#0B2735]">{a.label}</span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{a.hint}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* 4 Actieknoppen in 2x2 grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-bold leading-tight print:hidden touch-target" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => { if (rexUitgeschakeld) openRexPopup('ReX-aanbevelingen voor deze dag'); else setShowRexAanbevelingenModal(true); }}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <PremiumDashboardIcon icon={Sparkles} tone="gold" size="xs" />
                <span>Aanbevelingen</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadOfflineBundel}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <WifiOff className="w-4 h-4 text-[#0B7A7B]" />
                <span>Offline bundel</span>
              </button>

              <button
                type="button"
                onClick={handleExportGpx}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <Navigation className="w-4 h-4 text-[#0B7A7B]" />
                <span>GPX-route</span>
              </button>

              <button
                type="button"
                onClick={() => { setNavModalModus('instellingen'); setNavModalOpen(true); }}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer min-h-[44px]"
              >
                <Compass className="w-4 h-4 text-[#0B7A7B]" />
                <span>Navigatie-app</span>
              </button>

            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <DailyWeatherForecastCard
              location={activeDay?.eindpunt || bestemming}
              date={activeForecastDate}
              label={activeDay?.dagNr || `Dag ${activeDayIndex + 1}`}
              donker={donkereKaarten}
            />
            {(() => {
              const drukte = drukteVoorDatum(activeForecastDate);
              return (
                <div className={`rounded-xl border ${kKaart} shadow-xs p-4 flex flex-col justify-between gap-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-[#0B2735]">Drukte-indicatie</h4>
                      <p className="text-[10px] font-medium text-gray-600">{activeDay?.eindpunt || bestemming}</p>
                    </div>
                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${drukte.kleur}`}>{drukte.label}</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFB] border border-gray-200 p-3">
                    <p className="text-[11px] font-bold text-[#0B2735]">{drukte.uitleg}</p>
                    <p className="text-[10px] text-gray-500 mt-1 leading-snug">Indicatie op basis van reismaand en weekend (geen live bezettingsdata). Reserveer in drukke periodes vroeg.</p>
                  </div>
                </div>
              );
            })()}
            <WeatherWidget
              landen={[(activeDay?.eindpunt || destinationImageQuery || bestemming.split(',')[0] || 'Nog te kiezen').trim()]}
              useGpsFallback={false}
            />
          </div>

          {/* Budget & kosten splitser — premium uitstraling, voor iedereen beschikbaar */}
          <div className="relative overflow-hidden rounded-2xl border border-[#D6A23A]/35 bg-gradient-to-br from-[#0B2735] via-[#0B3345] to-[#0C3E4D] p-4 text-white shadow-[0_18px_40px_-24px_rgba(11,39,53,0.6)] space-y-3">
            <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#D6A23A]/25 blur-2xl" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#E9C16F] shadow-sm">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Reisbudget</p>
                  <p className="text-sm font-black leading-tight">Budget &amp; kosten splitser</p>
                </div>
              </div>
              {reisbudget.kosten.length > 0 && (
                <span className="shrink-0 rounded-full border border-emerald-300/25 bg-emerald-400/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-emerald-100">
                  Actief
                </span>
              )}
            </div>
            <p className="relative text-[10px] leading-relaxed text-white/70">
              Houd jullie reisbudget bij en verdeel kosten eerlijk: wie betaalde wat en wie betaalt wie terug.
            </p>
            {reisbudget.kosten.length > 0 && (
              <div className="relative grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.07] px-2.5 py-2">
                  <p className="text-[8px] font-black uppercase tracking-wider text-white/45">Uitgegeven</p>
                  <p className="mt-0.5 text-xs font-black">€ {reisbudgetSamenvatting.totaalUitgegeven.toFixed(2).replace('.', ',')}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.07] px-2.5 py-2">
                  <p className="text-[8px] font-black uppercase tracking-wider text-white/45">
                    {reisbudget.totaalBudget ? 'Resterend' : 'Deelnemers'}
                  </p>
                  <p className={`mt-0.5 text-xs font-black ${reisbudgetSamenvatting.resterend !== null && reisbudgetSamenvatting.resterend < 0 ? 'text-rose-300' : ''}`}>
                    {reisbudget.totaalBudget
                      ? `€ ${Math.abs(reisbudgetSamenvatting.resterend ?? 0).toFixed(2).replace('.', ',')}`
                      : `${reisbudget.deelnemers.length}`}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setKostBetaaldDoor(reisbudget.deelnemers[0] || '');
                setShowBudgetSplitser(true);
              }}
              className="relative inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6A23A] to-[#E9C16F] hover:brightness-105 text-[#0B2735] px-3 py-2.5 text-[11px] font-black shadow-[0_10px_22px_-12px_rgba(233,193,111,0.9)] transition cursor-pointer"
            >
              Open budget &amp; splitser
              <span aria-hidden="true">→</span>
            </button>
          </div>

          {/* Start reisverhaal — hoger op de pagina, in de rechterkolom */}
          <div
            className="relative rounded-2xl overflow-hidden shadow-sm border border-black/10 flex flex-col justify-between p-3 text-white select-none group min-h-[104px]"
            style={{
              backgroundImage: `url('${proxyBeeldUrl('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80')}')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
            <div className="relative z-10 space-y-0.5">
              <p className="font-script text-base text-white/95 leading-tight drop-shadow-sm">
                Elke kilometer<br />een herinnering ♡
              </p>
              <p className="text-[10px] font-semibold text-white/75">Leg jullie mooiste momenten vast.</p>
            </div>
            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={() => {
                  setReisverhaalStartIdx(activeDayIndex);
                  setShowVerhaalModal(true);
                }}
                className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-[11px] py-2 px-2 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Start reisverhaal</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] shadow-sm ring-1 ring-white/10">
                  <Sparkles className="h-3 w-3" />
                </span>
              </button>
            </div>
          </div>

          {/* Card 3: Notities */}
          <div className={`rounded-xl border ${kKaart} shadow-xs p-4 space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-sm text-[#0B2735]">Notities</h4>
                <p className="text-[10px] font-medium text-gray-600">Persoonlijke notities voor je reis.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className={`text-[10px] font-bold rounded-lg px-2 py-1 transition cursor-pointer print:hidden ${donkereKaarten ? 'text-white/80 hover:text-white border border-white/20 hover:border-white/40' : 'text-gray-700 hover:text-[#0B7A7B] border border-gray-200 hover:border-gray-300'}`}
                data-html2canvas-ignore="true"
              >
                Notitie bewerken +
              </button>
            </div>

            <div 
              onClick={() => setShowNotesModal(true)}
              className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3 text-[11px] text-[#0B2735] font-black whitespace-pre-line leading-relaxed cursor-pointer hover:bg-gray-100 transition"
              title="Klik om notities te bewerken"
            >
              {notitiesTekst}
            </div>
          </div>

        </div>
    </>
  );
}
