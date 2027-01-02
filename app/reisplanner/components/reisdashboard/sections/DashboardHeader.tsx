'use client';

import { MapPin, Car, Tent, Compass, Check, Clock, Download as DownloadIcon, Database, Share2, Sparkles, Trash2, X, RefreshCw, RotateCcw, Loader2, Lightbulb, KeyRound, Copy, Mail } from 'lucide-react';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

interface DashboardHeaderProps {
  aandachtspunten: { tekst: string; label: string; run: () => void; }[];
  aiLoadingHighlights: boolean;
  aiRecalculatingRoute: boolean;
  bestemming: any;
  bestemmingsSymbolen: any;
  campingsCount: number;
  campingsGeselecteerdCheck: boolean;
  dagenTotVertrek: number | null;
  eindDatum: string;
  exportingPdf: boolean;
  generationInfo: any;
  geschiedenis: { plan: any[]; label: string; tijd: string; }[];
  handleExportPdf: () => Promise<void>;
  handleHerberekenRouteAI: () => Promise<void>;
  handleSaveRoute: () => Promise<boolean>;
  handleShare: () => Promise<void>;
  heeftOudHuurVoertuig: boolean;
  hotelsCount: number;
  kopieerReiscode: (soort: "code" | "link") => Promise<void>;
  onBackToDossier: (() => void) | undefined;
  onDeleteTrip: (() => void) | undefined;
  ongedaanMaken: () => void;
  openTripEditModal: () => void;
  openVoertuigNaamModal: () => void;
  recenteToegevoegdeHighlights: any[];
  reisNaarFoto: string;
  reisCode: string | null;
  reiscodeGekopieerd: string | null;
  reiscodeGroep: string;
  routeGeplandCheck: boolean;
  routeSaved: boolean;
  samenBanner: ReactNode;
  savingRoute: boolean;
  setRecenteToegevoegdeHighlights: Dispatch<SetStateAction<any[]>>;
  setReiscodeMelding: Dispatch<SetStateAction<string | null>>;
  setReiscodeResultaten: Dispatch<SetStateAction<{ email: string; ok: boolean; fout?: string | undefined; }[]>>;
  setShowCampingsModal: Dispatch<SetStateAction<boolean>>;
  setShowChecklistModal: Dispatch<SetStateAction<boolean>>;
  setShowReiscodeModal: Dispatch<SetStateAction<boolean>>;
  setShowRouteModal: Dispatch<SetStateAction<boolean>>;
  shareRole: "edit" | "view" | undefined;
  startDatum: string;
  toast: string | null;
  totaalDagen: any;
  verwijderVoertuigUitReis: () => void;
  voertuigFoto: string;
  voertuigGeregeldCheck: boolean;
  voertuigNaam: any;
  vraagPlanningGeneratie: () => void;
}

export default function DashboardHeader({ aandachtspunten, aiLoadingHighlights, aiRecalculatingRoute, bestemming, bestemmingsSymbolen, campingsCount, campingsGeselecteerdCheck, dagenTotVertrek, eindDatum, exportingPdf, generationInfo, geschiedenis, handleExportPdf, handleHerberekenRouteAI, handleSaveRoute, handleShare, heeftOudHuurVoertuig, hotelsCount, kopieerReiscode, onBackToDossier, onDeleteTrip, ongedaanMaken, openTripEditModal, openVoertuigNaamModal, recenteToegevoegdeHighlights, reisNaarFoto, reisCode, reiscodeGekopieerd, reiscodeGroep, routeGeplandCheck, routeSaved, samenBanner, savingRoute, setRecenteToegevoegdeHighlights, setReiscodeMelding, setReiscodeResultaten, setShowCampingsModal, setShowChecklistModal, setShowReiscodeModal, setShowRouteModal, shareRole, startDatum, toast, totaalDagen, verwijderVoertuigUitReis, voertuigFoto, voertuigGeregeldCheck, voertuigNaam, vraagPlanningGeneratie }: DashboardHeaderProps) {
  return (
    <>
      {/* TOAST MELDING */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0E2931] text-white font-bold px-4 py-2.5 rounded-2xl shadow-2xl text-xs flex items-center gap-2 border border-teal-500/30 animate-bounce">
          <PremiumDashboardIcon icon={Check} tone="emerald" size="xs" /> {toast}
        </div>
      )}

      {/* NOTIFICATIEBALK WANNEER ER RECENT BEZIENSWAARDIGHEDEN ZIJN TOEGEVOEGD */}
      {recenteToegevoegdeHighlights.length > 0 && (
        <div className="bg-gradient-to-r from-teal-900 via-[#0B7A7B] to-emerald-800 text-white p-3.5 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-3 border border-teal-400/30 animate-fadeIn">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <PremiumDashboardIcon icon={Sparkles} tone="glass" size="xs" />
            </span>
            <div>
              <p className="font-extrabold text-sm leading-tight">
                {recenteToegevoegdeHighlights.length === 1
                  ? `Nieuwe bezienswaardigheid "${recenteToegevoegdeHighlights[0].naam}" toegevoegd!`
                  : `${recenteToegevoegdeHighlights.length} nieuwe bezienswaardigheden toegevoegd!`}
              </p>
              <p className="text-[11px] text-teal-100">
                Wil je dat ReX de camperroute, reistijden en etappes direct logisch herstructureert?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleHerberekenRouteAI}
              disabled={aiRecalculatingRoute}
              className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {aiRecalculatingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PremiumDashboardIcon icon={RefreshCw} tone="ink" size="xs" />}
              <span>{aiRecalculatingRoute ? 'ReX optimaliseert...' : 'Herbereken route'}</span>
            </button>
            <button
              type="button"
              onClick={vraagPlanningGeneratie}
              disabled={aiLoadingHighlights || aiRecalculatingRoute || generationInfo?.status === 'generating' || shareRole === 'view'}
              className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PremiumDashboardIcon icon={Compass} tone="glass" size="xs" />
              <span>{generationInfo?.status === 'generating' && generationInfo.claimedBy ? `${generationInfo.claimedBy} genereert…` : 'Volledige planning herberekenen'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRouteModal(true)}
              className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs px-3 py-2 rounded-xl border border-white/20 transition cursor-pointer"
            >
              Handmatig bewerken
            </button>
            <button
              type="button"
              onClick={() => setRecenteToegevoegdeHighlights([])}
              className="text-white/60 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Reisbrief — 5 kaarten + reiscode in één premium container */}
      <div className="relative z-10 bg-gradient-to-br from-[#092B38] via-[#0B3345] to-[#092B38] rounded-none border-x-0 border-t-0 border-b border-white/10 shadow-sm p-1 text-white">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-1 sm:grid sm:grid-cols-2 md:grid-cols-4 sm:overflow-visible [&>*]:min-w-[250px] [&>*]:snap-start sm:[&>*]:min-w-0 sm:max-w-[1120px] sm:flex-1">
        <button
          type="button"
          onClick={openTripEditModal}
          aria-label="Reisperiode aanpassen"
          title="Reisperiode aanpassen"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12] min-h-[38px] cursor-pointer"
        >
          <span className="relative ml-1.5 sm:ml-2 flex h-10 w-10 shrink-0 items-center justify-center">
            <img
              src={proxyBeeldUrl(reisNaarFoto) || '/logo.png'}
              alt=""
              className="h-10 w-10 rounded-lg object-cover shadow-sm ring-1 ring-white/15"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
            />
            {bestemmingsSymbolen.length > 1 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D6A23A] px-1 text-[8px] font-black text-[#0B2735] ring-2 ring-[#0B3345]">
                {bestemmingsSymbolen.length}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1 px-2 py-1.5">
            <div className="flex items-center gap-1.5 text-white/70">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Reis naar</span>
            </div>
            <span className="mt-0.5 block truncate text-xs font-black leading-tight text-white sm:text-sm">{bestemming}</span>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-white/55">
              {startDatum} – {eindDatum}{totaalDagen ? ` · ${totaalDagen} dagen` : ''}
            </p>
          </div>
        </button>

        <div
          role="button"
          tabIndex={0}
          onClick={openVoertuigNaamModal}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVoertuigNaamModal(); } }}
          aria-label="Voertuig een naam geven"
          title="Voertuig een naam geven"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-white min-h-[38px] cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <img
            src={proxyBeeldUrl(voertuigFoto) || '/logo.png'}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg object-cover shadow-sm ring-1 ring-black/5 ml-1.5 sm:ml-2"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
          />
          <div className="min-w-0 flex-1 px-2.5 py-2">
            <div className="flex items-center gap-1.5 text-white/70">
              <Car className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Voertuig</span>
            </div>
            <span className="mt-1 block truncate text-sm font-black leading-tight sm:text-base">{voertuigNaam}</span>
            
          </div>
          {heeftOudHuurVoertuig && (
            <div className="flex flex-col items-center gap-1 py-2 pr-2">
              <div className="relative group/btn">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); verwijderVoertuigUitReis(); }}
                  title="Voertuig uit de reis halen"
                  aria-label="Voertuig uit de reis halen"
                  className="h-7 w-7 shrink-0 rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] hover:from-[#123f4f] hover:to-[#0B5566] text-[#E9C16F] border border-white/10 shadow-md shadow-[#0B2735]/25 flex items-center justify-center transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <span className="pointer-events-none absolute right-full top-1/2 z-20 mr-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#0B2735] px-2 py-1 text-[10px] font-bold text-white opacity-0 shadow-lg transition group-hover/btn:opacity-100">
                  Voertuig uit de reis halen
                </span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCampingsModal(true)}
          aria-label="Campings bekijken"
          title="Campings bekijken"
          className="group flex items-center min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left text-white min-h-[38px] cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <img
            src={proxyBeeldUrl('https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=200&q=80')}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg object-cover shadow-sm ring-1 ring-black/5 ml-1.5 sm:ml-2"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
          />
          <div className="min-w-0 flex-1 px-2.5 py-2">
            <div className="flex items-center gap-1.5 text-white/70">
              <Tent className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Campings &amp; accommodaties</span>
            </div>
            <span className="mt-0.5 block truncate text-xs font-black leading-tight sm:text-sm">
              {campingsCount} campings{hotelsCount > 0 ? ` · ${hotelsCount} hotels` : ''}
            </span>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-white/55">Geselecteerd</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowChecklistModal(true)}
          aria-label="Checklist bekijken"
          title="Checklist bekijken"
          className="group min-w-0 rounded-xl border border-white/10 bg-white/[0.06] text-left text-white min-h-[38px] px-2.5 py-1.5 cursor-pointer transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
        >
          <div className="flex items-center gap-1.5 text-white/70">
            <Check className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
            <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">Reis gereed</span>
          </div>
          <ul className="mt-1 space-y-0.5 text-[10px] font-semibold leading-tight">
            <li className="flex items-center gap-1 min-w-0">
              {voertuigGeregeldCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Voertuig geregeld</span>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {routeGeplandCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Route gepland</span>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {campingsGeselecteerdCheck ? <Check className="h-3 w-3 shrink-0 text-emerald-600" /> : <X className="h-3 w-3 shrink-0 text-gray-300" />}
              <span className="truncate">Campings geselecteerd</span>
            </li>
          </ul>
        </button>

        </div>

        {/* Reisacties + voortgang naast de kaart Reis gereed, rechts uitgelijnd */}
        <div className="reis-acties flex flex-col items-end justify-center gap-1.5 self-center shrink-0 md:ml-auto" style={{ minWidth: 0 }}>
          {dagenTotVertrek !== null && dagenTotVertrek >= 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E9C16F] to-[#D6A637] px-2.5 py-0.5 text-[10px] font-black text-[#0B2735] shadow-sm">
              <Clock className="h-3 w-3" />
              {dagenTotVertrek === 0 ? 'Vertrek vandaag!' : `Nog ${dagenTotVertrek} ${dagenTotVertrek === 1 ? 'dag' : 'dagen'} tot vertrek`}
            </span>
          )}
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Reis delen"
              title="Reis delen"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.14] text-white font-bold text-[10px] px-2.5 transition cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="inline">Delen</span>
            </button>
            <button
              type="button"
              onClick={handleSaveRoute}
              disabled={savingRoute}
              aria-label="Reis opslaan"
              title="Reis opslaan"
              className={"inline-flex h-8 items-center gap-1.5 rounded-xl border text-[10px] font-bold px-2.5 transition cursor-pointer disabled:opacity-50 " + (routeSaved ? "bg-emerald-500 border-emerald-400 text-white" : "bg-white/[0.07] border-white/15 text-white hover:bg-white/[0.14]")}
            >
              {savingRoute ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.0 w-3.5" />}
              <span className="inline">{routeSaved ? 'Opgeslagen' : 'Opslaan'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              aria-label="Exporteer PDF"
              title="Exporteer PDF"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#D6A23A] hover:bg-[#e0ad45] text-[#0B2735] font-black text-[10px] px-2.5 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DownloadIcon className="h-3.5 w-3.5" />}
              <span className="inline">PDF</span>
            </button>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1">
            {onBackToDossier && (
              <button
                type="button"
                onClick={onBackToDossier}
                aria-label="Terug naar Mijn reis"
                title="Terug naar Mijn reis"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 transition cursor-pointer"
              >
                <span aria-hidden="true" className="text-[10px]">←</span>
              </button>
            )}
            {geschiedenis.length > 0 && (
              <button
                type="button"
                onClick={ongedaanMaken}
                aria-label="Laatste ReX-wijziging ongedaan maken"
                title={"Ongedaan maken — laatste: " + (geschiedenis[geschiedenis.length - 1]?.label || "")}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
            )}
            {onDeleteTrip && (
              <button
                type="button"
                onClick={onDeleteTrip}
                aria-label="Reis verwijderen"
                title="Deze reis verwijderen"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-rose-300/20 bg-white/[0.05] text-rose-200 hover:bg-rose-500/15 transition cursor-pointer"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>
        </div>

        {/* Jullie reiscode — geïntegreerd in dezelfde container als de 5 kaarten */}
        {reisCode && (
          <div className="mt-0.5 flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 md:flex-row md:items-center md:justify-between print:hidden">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D6A23A]/15 border border-[#D6A23A]/35 text-[#E9C16F]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Jullie reiscode</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-base font-black tracking-[0.18em] text-white sm:text-lg">{reiscodeGroep}</span>
                  <span className="text-[10px] font-semibold text-teal-100/70">Bewaar deze code — hiermee open je de reis op elk apparaat.</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void kopieerReiscode('code')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-[11px] font-bold cursor-pointer min-h-9"
              >
                {reiscodeGekopieerd === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {reiscodeGekopieerd === 'code' ? 'Gekopieerd' : 'Kopieer code'}
              </button>
              <button
                type="button"
                onClick={() => { setReiscodeMelding(null); setReiscodeResultaten([]); setShowReiscodeModal(true); }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D6A23A] hover:bg-[#e0ad45] text-[#0B2735] px-3 py-2 text-[11px] font-black cursor-pointer min-h-9"
              >
                <Mail className="w-3.5 h-3.5" /> Bevestigingen naar reizigers
              </button>
            </div>
          </div>
        )}

        {samenBanner && (
          <div className="mt-1.5 print:hidden">{samenBanner}</div>
        )}

        </div>

      {/* Slimme aandachtspunten */}
      {aandachtspunten.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 print:hidden">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1">
            <Lightbulb className="w-3.5 h-3.5" /> Aandacht
          </span>
          {aandachtspunten.map((a, i) => (
            <button
              key={i}
              type="button"
              onClick={a.run}
              className="text-[11px] font-bold text-amber-900 bg-white border border-amber-200 rounded-full px-2.5 py-1 hover:border-amber-400 transition cursor-pointer"
            >
              {a.tekst} <span className="text-[#0B7A7B]">· {a.label}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
