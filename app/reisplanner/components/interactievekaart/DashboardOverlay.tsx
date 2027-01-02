'use client';

import { MapPin, Layers, Star, Tent, Sparkles, Fuel, ShoppingCart, Ship, Droplets, Bath, Caravan, BedDouble, Eye, EyeOff } from 'lucide-react';
import PremiumDashboardIcon from '../premium-dashboard-icon';
import { getCampingLinks } from '@/lib/campinglinks';
import { verblijfTypeLabel, type VerblijfType } from '@/lib/verblijf';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { type Reisvoorziening } from '../../reisvoorzieningen';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { LaadVoorzieningenOpties, LatLng, MapLaagKey, StopKind, WandelingItem } from './types';

interface DashboardOverlayProps {
  alleVoorzieningenZichtbaar: boolean;
  alternatieveStops: { pos: LatLng | null; key: string; kind: StopKind; dayIdx?: number | undefined; label: string; query: string; coords: LatLng | null; raw?: any; verblijfType?: VerblijfType | undefined; alternatief?: boolean | undefined; }[];
  bestemming: string;
  campingStops: { pos: LatLng | null; key: string; kind: StopKind; dayIdx?: number | undefined; label: string; query: string; coords: LatLng | null; raw?: any; verblijfType?: VerblijfType | undefined; alternatief?: boolean | undefined; }[];
  dayLabels: string[];
  ferryVoorzieningen: Reisvoorziening[];
  focusMarker: (markerKey: string, pos: LatLng | null) => void;
  focusStop: (markerKey: string, pos: LatLng | null, query: string) => Promise<void>;
  highlightsGesorteerd: { pos: LatLng | null; key: string; naam: string; beschrijving?: string | undefined; query: string; coords: LatLng | null; raw: any; dagIdx?: number | undefined; source?: "dag" | "algemeen" | undefined; island?: boolean | undefined; ferryNodig?: boolean | undefined; ferryInfo?: string | undefined; }[];
  highlightsResolved: { pos: LatLng | null; key: string; naam: string; beschrijving?: string | undefined; query: string; coords: LatLng | null; raw: any; dagIdx?: number | undefined; source?: "dag" | "algemeen" | undefined; island?: boolean | undefined; ferryNodig?: boolean | undefined; ferryInfo?: string | undefined; }[];
  kaartDag: number | "alle";
  kaartStijl: "kaart" | "satellite";
  laadReisvoorzieningen: (opties?: LaadVoorzieningenOpties) => Promise<void>;
  laagZichtbaar: Record<MapLaagKey, boolean>;
  onGeplandeCampings: Reisvoorziening[];
  planned: Record<string, number>;
  rexUitgeschakeld: boolean;
  savedVoorzieningenCompleet: boolean;
  setKaartDag: Dispatch<SetStateAction<number | "alle">>;
  setKaartStijl: Dispatch<SetStateAction<"kaart" | "satellite">>;
  setLaagZichtbaar: Dispatch<SetStateAction<Record<MapLaagKey, boolean>>>;
  setShowCamperplaats: Dispatch<SetStateAction<boolean>>;
  setShowDumpstation: Dispatch<SetStateAction<boolean>>;
  setShowFerry: Dispatch<SetStateAction<boolean>>;
  setShowLegenda: Dispatch<SetStateAction<boolean>>;
  setShowParkeerplaatsen: Dispatch<SetStateAction<boolean>>;
  setShowSupermarkt: Dispatch<SetStateAction<boolean>>;
  setShowTankstation: Dispatch<SetStateAction<boolean>>;
  setShowToilet: Dispatch<SetStateAction<boolean>>;
  showCamperplaats: boolean;
  showDumpstation: boolean;
  showFerry: boolean;
  showLegenda: boolean;
  showParkeerplaatsen: boolean;
  showSupermarkt: boolean;
  showTankstation: boolean;
  showToilet: boolean;
  toggleAlleVoorzieningen: () => void;
  toggleMarkerVerborgen: (key: string) => void;
  toonAllesOpKaart: () => void;
  verbergAllesOpKaart: () => void;
  verblijfStops: { pos: LatLng | null; key: string; kind: StopKind; dayIdx?: number | undefined; label: string; query: string; coords: LatLng | null; raw?: any; verblijfType?: VerblijfType | undefined; alternatief?: boolean | undefined; }[];
  verborgenMarkers: Record<string, boolean>;
  voorzieningen: Reisvoorziening[];
  voorzieningenBusy: boolean;
  wandelItems: WandelingItem[];
  navControls?: ReactNode;
}

export default function DashboardOverlay({ alleVoorzieningenZichtbaar, alternatieveStops, bestemming, campingStops, dayLabels, ferryVoorzieningen, focusMarker, focusStop, highlightsGesorteerd, highlightsResolved, kaartDag, kaartStijl, laadReisvoorzieningen, laagZichtbaar, onGeplandeCampings, planned, rexUitgeschakeld, savedVoorzieningenCompleet, setKaartDag, setKaartStijl, setLaagZichtbaar, setShowCamperplaats, setShowDumpstation, setShowFerry, setShowLegenda, setShowParkeerplaatsen, setShowSupermarkt, setShowTankstation, setShowToilet, showCamperplaats, showDumpstation, showFerry, showLegenda, showParkeerplaatsen, showSupermarkt, showTankstation, showToilet, toggleAlleVoorzieningen, toggleMarkerVerborgen, toonAllesOpKaart, verbergAllesOpKaart, verblijfStops, verborgenMarkers, voorzieningen, voorzieningenBusy, wandelItems, navControls }: DashboardOverlayProps) {
  return (
    <>
        {/* Top Left: gecombineerde balk (kaartstijl + legenda) */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-[400] w-[210px] sm:w-[248px] max-w-[62vw] sm:max-w-[70vw] pointer-events-auto">
            <div className="bg-white/75 backdrop-blur-md rounded-2xl shadow-lg border border-gray-200 text-[11px] font-bold text-[#0B2735] overflow-hidden">
            <div className="flex items-center justify-between gap-2 p-1.5">
              <div className="flex items-center bg-gray-100/80 rounded-lg p-0.5">
                {(['kaart', 'satellite'] as const).map((stijl) => (
                  <button
                    key={stijl}
                    type="button"
                    onClick={() => setKaartStijl(stijl)}
                    className={`px-2.5 py-1 rounded-md transition text-[11px] font-bold ${
                      kaartStijl === stijl ? 'bg-[#0B7A7B] text-white shadow-xs' : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    {stijl === 'kaart' ? 'Kaart' : 'Satelliet'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowLegenda((v) => !v)}
                aria-expanded={showLegenda}
                className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#0B2735] px-1.5 py-1 rounded-md hover:bg-gray-100 transition"
              >
                <PremiumDashboardIcon icon={Layers} tone="teal" size="2xs" /> Legenda
                <span className="text-gray-400">{showLegenda ? '▾' : '▸'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 border-t border-gray-100 px-1.5 py-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0B7A7B]" />
              <select
                value={kaartDag === 'alle' ? 'alle' : String(kaartDag)}
                onChange={(e) => setKaartDag(e.target.value === 'alle' ? 'alle' : Number(e.target.value))}
                className="min-w-0 flex-1 rounded-md border border-gray-200 bg-white/90 px-1.5 py-1 text-[10px] font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                aria-label="Filter kaart op dag"
                title="Filter kaart op dag"
              >
                <option value="alle">Alle dagen</option>
                {dayLabels.map((label, idx) => (
                  <option key={idx} value={idx}>{label}</option>
                ))}
              </select>
            </div>

            {showLegenda && (
              <div className="p-2.5 border-t border-gray-100 max-h-[34dvh] sm:max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-1 pb-2 mb-2 border-b border-gray-100">
                  {([
                    ['geplandeHighlights', 'Geplande highlights'],
                    ['nietGeplandeHighlights', 'Niet-gepland'],
                    ['campings', 'Campings'],
                    ['accommodaties', 'Accommodaties'],
                    ['wandelingen', 'Wandelingen'],
                  ] as Array<[MapLaagKey, string]>).map(([key, label]) => {
                    const zichtbaar = laagZichtbaar[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setLaagZichtbaar((prev) => ({ ...prev, [key]: !prev[key] }))}
                        aria-pressed={zichtbaar}
                        className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                          zichtbaar ? 'bg-[#EEF9F9] text-[#0B2735] border border-[#0B7A7B]/25' : 'bg-gray-100 text-gray-400 border border-transparent'
                        }`}
                      >
                        {zichtbaar ? <Eye className="w-3 h-3 shrink-0 text-[#0B7A7B]" /> : <EyeOff className="w-3 h-3 shrink-0" />}
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                  <button type="button" onClick={toonAllesOpKaart} className="rounded-md border border-gray-200 px-1.5 py-1 text-[9px] font-extrabold text-[#0B2735] hover:bg-gray-50 col-span-1">Alles tonen</button>
                  <button type="button" onClick={verbergAllesOpKaart} className="rounded-md border border-gray-200 px-1.5 py-1 text-[9px] font-extrabold text-gray-600 hover:bg-gray-50 col-span-1">Alles verbergen</button>
                </div>
                <div className="border-t border-gray-100 mt-1.5 pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setShowTankstation((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showTankstation ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showTankstation ? 'Tankstations verbergen' : 'Tankstations tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-gradient-to-br from-[#C9664B] to-[#9A4330] text-[#FFF3E8] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Fuel className="w-2.5 h-2.5" />
                      </span>
                      Tankstations
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'tankstation').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSupermarkt((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showSupermarkt ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showSupermarkt ? 'Supermarkten verbergen' : 'Supermarkten tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-gradient-to-br from-[#756D8C] to-[#4E4762] text-[#F5F0FF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <ShoppingCart className="w-2.5 h-2.5" />
                      </span>
                      Supermarkten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'supermarkt').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFerry((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showFerry ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showFerry ? 'Ferries verbergen' : 'Ferries tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Ship className="w-2.5 h-2.5" />
                      </span>
                      Ferries
                    </span>
                    <span className="text-gray-400 font-medium">{ferryVoorzieningen.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCamperplaats((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showCamperplaats ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showCamperplaats ? 'Gratis camperplaatsen verbergen' : 'Gratis camperplaatsen tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-gradient-to-br from-[#1D906C] to-[#135F48] text-[#F0FDF4] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Caravan className="w-2.5 h-2.5" />
                      </span>
                      Gratis overnachten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDumpstation((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showDumpstation ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showDumpstation ? 'Dumpstations verbergen' : 'Dumpstations tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showDumpstation ? 'bg-gradient-to-br from-[#5F8494] to-[#3F5B68] text-[#EFF8FB] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Droplets className="w-2.5 h-2.5" />
                      </span>
                      Dumpstations
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'dumpstation').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowToilet((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showToilet ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showToilet ? 'Openbare toiletten verbergen' : 'Openbare toiletten tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showToilet ? 'bg-gradient-to-br from-[#5B9BC4] to-[#326786] text-[#F0F8FF] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <Bath className="w-2.5 h-2.5" />
                      </span>
                      Openbare toiletten
                    </span>
                    <span className="text-gray-400 font-medium">{voorzieningen.filter((v) => v.type === 'toilet').length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowParkeerplaatsen((v) => !v)}
                    className={`w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md transition cursor-pointer ${showParkeerplaatsen ? 'text-[#0B2735] hover:bg-gray-50' : 'text-gray-400 hover:bg-gray-50'}`}
                    title={showParkeerplaatsen ? 'Parkeerplaatsen verbergen' : 'Parkeerplaatsen tonen'}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showParkeerplaatsen ? 'bg-gradient-to-br from-[#6B7A94] to-[#3F4C63] text-[#F4F7FB] ring-1 ring-white/30' : 'bg-gray-200 text-gray-400'}`}>
                        <span className="text-[8px] font-black leading-none">P</span>
                      </span>
                      Parkeerplaatsen
                    </span>
                    <span className="text-gray-400 font-medium">
                      {voorzieningen.filter((v) => v.type === 'parkeerplaats').length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleAlleVoorzieningen}
                    className="w-full rounded-lg border border-[#0B2735]/15 bg-white px-2 py-1.5 text-[10px] font-extrabold text-[#0B2735] hover:bg-gray-50 transition cursor-pointer"
                  >
                    {alleVoorzieningenZichtbaar ? 'Alle voorzieningen verbergen' : 'Alle voorzieningen tonen'}
                  </button>
                  <p className="px-1 pt-1 text-[8px] text-gray-400">
                    Voorzieningen: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center underline hover:text-gray-600">© OpenStreetMap contributors</a>
                  </p>

                  <button
                    type="button"
                    onClick={() => { void laadReisvoorzieningen(); }}
                    disabled={voorzieningenBusy || rexUitgeschakeld || savedVoorzieningenCompleet}
                    title={rexUitgeschakeld ? 'ReX is niet beschikbaar bij voorbeeldreizen' : savedVoorzieningenCompleet ? 'Opgeslagen reis: bewaarde voorzieningen worden getoond' : undefined}
                    className="mt-1 w-full bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] border border-teal-200 rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                  >
                    <PremiumDashboardIcon icon={Sparkles} tone="teal" size="2xs" />
                  {rexUitgeschakeld ? 'ReX niet beschikbaar bij voorbeeldreis' : savedVoorzieningenCompleet ? 'Opgeslagen voorzieningen' : voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
                  </button>
                </div>

                {/* Campings: gepland (groen) + suggesties (teal) — gespiegeld aan de kaart */}
                <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Campings</span>
                    <span className="text-[10px] text-gray-400 font-bold">
                      {campingStops.length + onGeplandeCampings.length}
                    </span>
                  </div>
                  <div className="max-h-[100px] sm:max-h-[220px] overflow-y-auto space-y-0.5 pr-0.5">
                    {campingStops.length === 0 && onGeplandeCampings.length === 0 && (
                      <p className="text-[10px] text-gray-400 px-1">
                        Geen campings in deze planning. Kies in de wizard een campingoptie of ververs de voorzieningen.
                      </p>
                    )}
                    {campingStops.map((c) => {
                      const verborgen = Boolean(verborgenMarkers[c.key]);
                      return (
                        <div key={c.key} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            onClick={() => focusStop(c.key, c.pos, c.query)}
                            className={`min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left transition cursor-pointer ${c.pos ? '' : 'opacity-90'}`}
                            title={c.pos ? 'Gepland — klik om te tonen' : 'Gepland — klik om de locatie te zoeken'}
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#14836B] to-[#0B5446] text-[#F7E7B8] ring-1 ring-[#E9C16F]/65 shadow-sm">
                              <Tent className="w-2.5 h-2.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">{c.label}</span>
                              <span className="block text-[9px] font-bold text-[#0B7A7B]">
                                {c.dayIdx !== undefined
                                  ? `Gepland · ${dayLabels[c.dayIdx] || `Dag ${c.dayIdx + 1}`}`
                                  : 'Gepland'}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(c.key)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Camping op kaart tonen' : 'Camping op kaart verbergen'}
                            aria-label={verborgen ? 'Camping op kaart tonen' : 'Camping op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                    {onGeplandeCampings.map((v) => {
                      const vPos: LatLng | null = typeof v.lat === 'number' && typeof v.lng === 'number' ? [v.lat, v.lng] : null;
                      const vQuery = `${v.naam} ${v.plaats || bestemming}`;
                      const markerKey = `rv-${v.id}`;
                      const verborgen = Boolean(verborgenMarkers[markerKey]);
                      return (
                        <div key={v.id} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            onClick={() => focusStop(markerKey, vPos, vQuery)}
                            className="min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left transition cursor-pointer"
                            title="Suggestie — klik om te tonen"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/30 shadow-sm">
                              <Tent className="w-2.5 h-2.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">{v.naam}</span>
                              <span className="block text-[9px] font-bold text-[#0B6F89]">
                                Suggestie
                                {typeof v.aanbevolenDag === 'number' && dayLabels[v.aanbevolenDag - 1]
                                  ? ` · ${dayLabels[v.aanbevolenDag - 1]}`
                                  : v.plaats
                                    ? ` · ${v.plaats}`
                                    : ''}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(markerKey)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Campingsuggestie op kaart tonen' : 'Campingsuggestie op kaart verbergen'}
                            aria-label={verborgen ? 'Campingsuggestie op kaart tonen' : 'Campingsuggestie op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hotels, B&B en vakantiehuizen uit de dagplanning */}
                {verblijfStops.length > 0 && (
                  <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Hotels &amp; accommodaties</span>
                      <span className="text-[10px] text-gray-400 font-bold">{verblijfStops.length}</span>
                    </div>
                    <div className="max-h-[100px] sm:max-h-[160px] overflow-y-auto space-y-0.5 pr-0.5">
                      {verblijfStops.map((h) => {
                        const verblijfType = h.verblijfType || 'hotel';
                        const plaats = String(h.raw?.plaats || h.raw?.regio || '').trim();
                        const links = getVerblijfLinks(h.label, plaats, verblijfType, h.raw?.affiliateUrl || h.raw?.website);
                        const verborgen = Boolean(verborgenMarkers[h.key]);
                        return (
                          <div key={h.key} className={`flex items-center gap-1 rounded-md px-1 py-1 hover:bg-gray-50 ${verborgen ? 'opacity-45' : ''}`}>
                            <button
                              type="button"
                              onClick={() => focusStop(h.key, h.pos, h.query)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                              title="Klik om te tonen"
                            >
                              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6D4C2E] to-[#3E2A19] text-[#FFF8E7] ring-1 ring-[#E9C16F]/70 shadow-sm">
                                <BedDouble className="w-2.5 h-2.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10px] font-bold text-[#0B2735]">{h.label}</span>
                                <span className="block text-[9px] font-bold text-[#8A602F]">
                                  {verblijfTypeLabel(verblijfType)}{h.dayIdx !== undefined ? ` · ${dayLabels[h.dayIdx] || `Dag ${h.dayIdx + 1}`}` : ''}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMarkerVerborgen(h.key)}
                              className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                              title={verborgen ? 'Accommodatie op kaart tonen' : 'Accommodatie op kaart verbergen'}
                              aria-label={verborgen ? 'Accommodatie op kaart tonen' : 'Accommodatie op kaart verbergen'}
                            >
                              {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <a
                              href={links.directUrl || links.zoekUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#FFF8E6] px-1.5 py-0.5 text-[9px] font-black text-[#7A5514] hover:bg-[#FFF1CC]"
                              title={`Bekijk & boek ${verblijfTypeLabel(verblijfType).toLowerCase()}`}
                            >
                              Boek ↗
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Alternatieve accommodaties: niet gepland, individueel te verbergen */}
                {alternatieveStops.length > 0 && (
                  <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Nog niet gepland · accommodaties</span>
                      <span className="text-[10px] text-gray-400 font-bold">{alternatieveStops.length}</span>
                    </div>
                    <div className="max-h-[110px] overflow-y-auto space-y-0.5 pr-0.5">
                      {alternatieveStops.map((s) => {
                        const isHotel = s.kind === 'verblijf';
                        const verblijfType = s.verblijfType || (isHotel ? 'hotel' : 'camping');
                        const plaats = String(s.raw?.plaats || s.raw?.regio || '').trim();
                        const links = isHotel
                          ? getVerblijfLinks(s.label, plaats, verblijfType, s.raw?.affiliateUrl || s.raw?.website)
                          : getCampingLinks(s.label, plaats, s.raw?.affiliateUrl || null);
                        const verborgen = Boolean(verborgenMarkers[s.key]);
                        return (
                          <div key={s.key} className={`flex items-center gap-0.5 rounded-md px-1 py-1 hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                            <button
                              type="button"
                              onClick={() => focusStop(s.key, s.pos, s.query)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                              title="Niet gepland — klik om te tonen"
                            >
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full shadow-sm ${isHotel ? 'bg-gradient-to-br from-[#6B5B4B] to-[#3E2A19] text-[#FFF8E7]' : 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF]'} ring-1 ring-white/30`}>
                                {isHotel ? <BedDouble className="w-2.5 h-2.5" /> : <Tent className="w-2.5 h-2.5" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10px] font-bold text-[#0B2735]">{s.label}</span>
                                <span className="block text-[9px] font-bold text-[#0B6F89]">
                                  Niet gepland{s.dayIdx !== undefined ? ` · ${dayLabels[s.dayIdx] || `Dag ${s.dayIdx + 1}`}` : ''} · {verblijfTypeLabel(verblijfType)}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMarkerVerborgen(s.key)}
                              className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                              title={verborgen ? 'Alternatief op kaart tonen' : 'Alternatief op kaart verbergen'}
                              aria-label={verborgen ? 'Alternatief op kaart tonen' : 'Alternatief op kaart verbergen'}
                            >
                              {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <a
                              href={links.directUrl || links.zoekUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#FFF8E6] px-1.5 py-0.5 text-[9px] font-black text-[#7A5514] hover:bg-[#FFF1CC]"
                              title={isHotel ? `Bekijk & boek ${verblijfTypeLabel(verblijfType).toLowerCase()}` : 'Zoek & boek camping'}
                            >
                              {links.directUrl ? 'Boek ↗' : 'Zoek ↗'}
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Highlights: gepland vs. niet gepland */}
                <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Wandelingen</span>
                    <span className="text-[10px] text-gray-400 font-bold">{wandelItems.length}</span>
                  </div>
                  <div className="max-h-[120px] overflow-y-auto space-y-0.5 pr-0.5">
                    {wandelItems.length === 0 && (
                      <p className="text-[10px] text-gray-400 px-1">Geen wandelingen in de planning.</p>
                    )}
                    {wandelItems.map((w) => {
                      const markerKey = `walk-${w.key}`;
                      const verborgen = Boolean(verborgenMarkers[markerKey]);
                      const details = [
                        typeof w.afstandKm === 'number' ? `${w.afstandKm} km` : '',
                        w.wandeltijd || '',
                      ].filter(Boolean).join(' · ');
                      return (
                        <div key={w.key} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            disabled={!w.coords}
                            onClick={() => focusMarker(markerKey, w.coords)}
                            className="min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left disabled:opacity-50 cursor-pointer"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D9A5F] to-[#1F6B3A] text-white ring-1 ring-white/40">
                              <span className="text-[9px] font-black">W</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">{w.naam}</span>
                              <span className="block truncate text-[9px] font-bold text-[#3B6B4B]">
                                {dayLabels[w.dagIdx] || `Dag ${w.dagIdx + 1}`}{details ? ` · ${details}` : ''}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(markerKey)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Wandeling op kaart tonen' : 'Wandeling op kaart verbergen'}
                            aria-label={verborgen ? 'Wandeling op kaart tonen' : 'Wandeling op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Highlights: gepland vs. niet gepland */}
                <div className="border-t border-gray-100 mt-1.5 pt-1.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2735]">Highlights</span>
                    <span className="text-[10px] text-gray-400 font-bold">{highlightsResolved.length}</span>
                  </div>
                  <div className="max-h-[180px] overflow-y-auto space-y-0.5 pr-0.5">
                    {highlightsResolved.length === 0 && (
                      <p className="text-[10px] text-gray-400 px-1">Geen highlights gevonden.</p>
                    )}
                    {highlightsGesorteerd.map((h) => {
                      const dayIdx = planned[h.key];
                      const isPlanned = dayIdx !== undefined;
                      const markerKey = `hl-${h.key}`;
                      const verborgen = Boolean(verborgenMarkers[markerKey]);
                      return (
                        <div key={h.key} className={`flex items-center gap-0.5 rounded-md hover:bg-gray-50 transition ${verborgen ? 'opacity-45' : ''}`}>
                          <button
                            type="button"
                            disabled={!h.pos}
                            onClick={() => focusMarker(markerKey, h.pos)}
                            className="min-w-0 flex-1 flex items-center gap-2 px-1 py-1 text-left disabled:opacity-50 cursor-pointer"
                          >
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full shadow-sm ${isPlanned ? 'bg-gradient-to-br from-[#F1CE7E] to-[#D6A23A] text-[#0B2735] ring-1 ring-white/50' : 'bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#E9C16F] ring-1 ring-[#E9C16F]/70'}`}>
                              <Star className="w-2.5 h-2.5 fill-current" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10px] font-bold text-[#0B2735]">
                                {h.naam}
                                {(h.island || h.ferryNodig) && <span title="Eilandhighlight – veerboot nodig"> ⚠</span>}
                              </span>
                              <span className={`block text-[9px] font-bold ${isPlanned ? 'text-[#9A6B18]' : 'text-[#0B4455]'}`}>
                                {isPlanned ? `Gepland in ${dayLabels[dayIdx] || `Dag ${dayIdx + 1}`}` : 'Nog niet gepland'}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMarkerVerborgen(markerKey)}
                            className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                            title={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                            aria-label={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                          >
                            {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
          {navControls && (
            <div className="mt-2 w-full">
              {navControls}
            </div>
          )}
        </div>
    </>
  );
}
