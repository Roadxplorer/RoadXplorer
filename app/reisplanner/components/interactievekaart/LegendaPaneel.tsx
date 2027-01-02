'use client';

import { MapPin, Layers, Star, Tent, Flag, Fuel, ShoppingCart, Ship, Droplets, Bath, Caravan, BedDouble, Eye, EyeOff } from 'lucide-react';
import { verblijfTypeLabel, type VerblijfType } from '@/lib/verblijf';
import { getVerblijfLinks } from '@/lib/verblijflinks';
import { type Reisvoorziening } from '../../reisvoorzieningen';
import type { Dispatch, SetStateAction } from 'react';
import type { HighlightItem, LaadVoorzieningenOpties, LatLng, MapLaagKey, StopKind, WandelingItem } from './types';

interface LegendaPaneelProps {
  alleVoorzieningenZichtbaar: boolean;
  bestemming: string;
  campingStops: { pos: LatLng | null; key: string; kind: StopKind; dayIdx?: number | undefined; label: string; query: string; coords: LatLng | null; raw?: any; verblijfType?: VerblijfType | undefined; alternatief?: boolean | undefined; }[];
  dayLabels: string[];
  ferryVoorzieningen: Reisvoorziening[];
  focusMarker: (markerKey: string, pos: LatLng | null) => void;
  focusStop: (markerKey: string, pos: LatLng | null, query: string) => Promise<void>;
  highlights: HighlightItem[];
  highlightsGesorteerd: { pos: LatLng | null; key: string; naam: string; beschrijving?: string | undefined; query: string; coords: LatLng | null; raw: any; dagIdx?: number | undefined; source?: "dag" | "algemeen" | undefined; island?: boolean | undefined; ferryNodig?: boolean | undefined; ferryInfo?: string | undefined; }[];
  kaartDag: number | "alle";
  laadReisvoorzieningen: (opties?: LaadVoorzieningenOpties) => Promise<void>;
  laagZichtbaar: Record<MapLaagKey, boolean>;
  planned: Record<string, number>;
  rexUitgeschakeld: boolean;
  savedVoorzieningenCompleet: boolean;
  setKaartDag: Dispatch<SetStateAction<number | "alle">>;
  setLaagZichtbaar: Dispatch<SetStateAction<Record<MapLaagKey, boolean>>>;
  setShowCamperplaats: Dispatch<SetStateAction<boolean>>;
  setShowDumpstation: Dispatch<SetStateAction<boolean>>;
  setShowFerry: Dispatch<SetStateAction<boolean>>;
  setShowParkeerplaatsen: Dispatch<SetStateAction<boolean>>;
  setShowSupermarkt: Dispatch<SetStateAction<boolean>>;
  setShowTankstation: Dispatch<SetStateAction<boolean>>;
  setShowToilet: Dispatch<SetStateAction<boolean>>;
  showCamperplaats: boolean;
  showDumpstation: boolean;
  showFerry: boolean;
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
  vertrek: string;
  voorzieningen: Reisvoorziening[];
  voorzieningenBusy: boolean;
  wandelItems: WandelingItem[];
}

export default function LegendaPaneel({ alleVoorzieningenZichtbaar, bestemming, campingStops, dayLabels, ferryVoorzieningen, focusMarker, focusStop, highlights, highlightsGesorteerd, kaartDag, laadReisvoorzieningen, laagZichtbaar, planned, rexUitgeschakeld, savedVoorzieningenCompleet, setKaartDag, setLaagZichtbaar, setShowCamperplaats, setShowDumpstation, setShowFerry, setShowParkeerplaatsen, setShowSupermarkt, setShowTankstation, setShowToilet, showCamperplaats, showDumpstation, showFerry, showParkeerplaatsen, showSupermarkt, showTankstation, showToilet, toggleAlleVoorzieningen, toggleMarkerVerborgen, toonAllesOpKaart, verbergAllesOpKaart, verblijfStops, verborgenMarkers, vertrek, voorzieningen, voorzieningenBusy, wandelItems }: LegendaPaneelProps) {
  return (
    <>
        {/* Legenda — Premium */}
        <aside className="bg-gradient-to-b from-[#0E2931]/75 to-[#0B2735]/75 border border-white/15 rounded-2xl text-xs max-h-[460px] overflow-y-auto font-sans shadow-xl">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 sticky top-0 bg-[#0E2931]/75 backdrop-blur z-10">
            <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[#D6A23A]">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <p className="font-extrabold text-[11px] text-white">Legenda</p>
              <p className="text-[9px] text-gray-400">{vertrek || 'Start'} → {bestemming || 'Bestemming'}</p>
            </div>
          </div>

          <div className="p-3 space-y-3">
            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10 space-y-2">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em]">Kaartfilters</p>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D6A23A]" />
                <select
                  value={kaartDag === 'alle' ? 'alle' : String(kaartDag)}
                  onChange={(e) => setKaartDag(e.target.value === 'alle' ? 'alle' : Number(e.target.value))}
                  className="min-w-0 flex-1 rounded-md border border-white/20 bg-[#0B2735]/80 px-2 py-1 text-[10px] font-bold text-white outline-none"
                  aria-label="Filter kaart op dag"
                >
                  <option value="alle">Alle dagen</option>
                  {dayLabels.map((label, idx) => (
                    <option key={idx} value={idx}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1">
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
                      className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[9px] font-bold transition cursor-pointer ${
                        zichtbaar ? 'bg-white/10 text-white border border-white/15' : 'bg-white/5 text-gray-500 border border-transparent'
                      }`}
                    >
                      {zichtbaar ? <Eye className="w-3 h-3 shrink-0 text-[#D6A23A]" /> : <EyeOff className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={toonAllesOpKaart} className="flex-1 rounded-md border border-white/15 bg-white/10 px-1.5 py-1 text-[9px] font-extrabold text-white hover:bg-white/20">Alles tonen</button>
                <button type="button" onClick={verbergAllesOpKaart} className="flex-1 rounded-md border border-white/15 bg-white/5 px-1.5 py-1 text-[9px] font-extrabold text-gray-300 hover:bg-white/10">Alles verbergen</button>
              </div>
            </section>

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3">Route</p>
              <ul className="space-y-2">
                <li className="flex items-center gap-2 font-bold text-[11px]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#F3D58A] ring-2 ring-[#E9C16F]/70 shadow-sm">
                    <Flag className="w-2.5 h-2.5" />
                  </span>
                  {vertrek || 'Start'}
                </li>
                <li className="flex items-center gap-2 font-bold text-[11px]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#F3D58A] ring-2 ring-[#E9C16F]/70 shadow-sm">
                    <MapPin className="w-2.5 h-2.5" />
                  </span>
                  {bestemming || 'Bestemming'}
                </li>
              </ul>
            </section>

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                <Tent className="w-3.5 h-3.5 text-[#55D8CE]" /> Geselecteerde campings ({campingStops.length})
              </p>
              {campingStops.length === 0 && <p className="text-gray-400 text-[10px]">Geen campings in deze planning.</p>}
              <ul className="space-y-1.5">
                {campingStops.map((s) => (
                  <li key={s.key}>
                    <button
                      onClick={() => focusStop(s.key, s.pos, s.query)}
                      className="w-full text-left flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5 cursor-pointer"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#14836B] to-[#0B5446] text-[#F7E7B8] ring-1 ring-[#E9C16F]/65 shadow-sm">
                        <Tent className="w-3 h-3" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold truncate text-[10px]">{s.label}</span>
                        <span className="block text-[9px] text-gray-400">{s.dayIdx !== undefined ? dayLabels[s.dayIdx] : ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {verblijfStops.length > 0 && (
              <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
                <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                  <BedDouble className="w-3.5 h-3.5 text-[#E9C16F]" /> Hotels &amp; accommodaties ({verblijfStops.length})
                </p>
                <ul className="space-y-1.5">
                  {verblijfStops.map((s) => {
                    const verblijfType = s.verblijfType || 'hotel';
                    const plaats = String(s.raw?.plaats || s.raw?.regio || '').trim();
                    const links = getVerblijfLinks(s.label, plaats, verblijfType, s.raw?.affiliateUrl || s.raw?.website);
                    return (
                      <li key={s.key} className="flex items-start gap-2 hover:bg-white/10 rounded-lg px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => focusStop(s.key, s.pos, s.query)}
                          className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6D4C2E] to-[#3E2A19] text-[#FFF8E7] ring-1 ring-[#E9C16F]/70 shadow-sm">
                            <BedDouble className="w-3 h-3" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold truncate text-[10px]">{s.label}</span>
                            <span className="block text-[9px] text-gray-400">
                              {verblijfTypeLabel(verblijfType)}{s.dayIdx !== undefined ? ` · ${dayLabels[s.dayIdx]}` : ''}
                            </span>
                          </span>
                        </button>
                        <a
                          href={links.directUrl || links.zoekUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-6 items-center shrink-0 rounded-md border border-[#D6A63A]/40 bg-[#D6A23A]/15 px-2 py-1 text-[9px] font-black text-[#F4D28A] hover:bg-[#D6A23A]/25"
                        >
                          Boek ↗
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#A7F3D0] uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-[#3D9A5F] to-[#1F6B3A] text-[8px] text-white font-black">W</span>
                Wandelingen ({wandelItems.length})
              </p>
              {wandelItems.length === 0 && <p className="text-gray-400 text-[10px]">Geen wandelingen in de planning.</p>}
              <ul className="space-y-1">
                {wandelItems.map((w) => {
                  const markerKey = `walk-${w.key}`;
                  const verborgen = Boolean(verborgenMarkers[markerKey]);
                  const details = [typeof w.afstandKm === 'number' ? `${w.afstandKm} km` : '', w.wandeltijd || ''].filter(Boolean).join(' · ');
                  return (
                    <li key={w.key} className={`flex items-start gap-0.5 rounded-lg hover:bg-white/10 ${verborgen ? 'opacity-45' : ''}`}>
                      <button
                        onClick={() => focusMarker(markerKey, w.coords)}
                        disabled={!w.coords}
                        className="min-w-0 flex-1 text-left flex items-start gap-2 px-2 py-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D9A5F] to-[#1F6B3A] text-white ring-1 ring-white/30">
                          <span className="text-[9px] font-black">W</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold truncate text-[10px]">{w.naam}</span>
                          <span className="block text-[9px] text-gray-400">
                            {dayLabels[w.dagIdx] || `Dag ${w.dagIdx + 1}`}{details ? ` · ${details}` : ''}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMarkerVerborgen(markerKey)}
                        className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title={verborgen ? 'Wandeling op kaart tonen' : 'Wandeling op kaart verbergen'}
                        aria-label={verborgen ? 'Wandeling op kaart tonen' : 'Wandeling op kaart verbergen'}
                      >
                        {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="p-3 rounded-xl bg-white/[0.045] border border-white/10">
              <p className="font-black text-[10px] text-[#E9C16F] uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-[#E9C16F]" /> Highlights in de regio ({highlights.length})
              </p>
              {highlights.length === 0 && <p className="text-gray-400 text-[10px]">Geen highlights beschikbaar.</p>}
              <ul className="space-y-1.5">
                {highlightsGesorteerd.map((h) => {
                  const dayIdx = planned[h.key];
                  const isPlanned = dayIdx !== undefined;
                  const markerKey = `hl-${h.key}`;
                  const verborgen = Boolean(verborgenMarkers[markerKey]);
                  return (
                    <li key={h.key} className={`flex items-start gap-0.5 rounded-lg hover:bg-white/10 ${verborgen ? 'opacity-45' : ''}`}>
                      <button
                        onClick={() => focusMarker(markerKey, h.pos)}
                        disabled={!h.pos}
                        className="min-w-0 flex-1 text-left flex items-start gap-2 px-2 py-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ring-1 shadow-sm ${
                            isPlanned
                              ? 'bg-gradient-to-br from-[#F1CE7E] to-[#D6A23A] text-[#0B2735] ring-white/40'
                              : 'bg-gradient-to-br from-[#122F3C] to-[#0B2735] text-[#E9C16F] ring-[#E9C16F]/70'
                          }`}
                        >
                          <Star className="w-3 h-3 fill-current" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold truncate text-[10px]">
                            {h.naam}
                            {(h.island || h.ferryNodig) && <span title="Eilandhighlight – veerboot nodig"> ⚠</span>}
                          </span>
                          <span className="block text-[9px] text-gray-400">
                            {isPlanned
                              ? `In planning · ${dayLabels[dayIdx] ?? ''}`
                              : h.pos
                              ? 'Klik om te bekijken en toe te voegen'
                              : 'Locatie wordt gezocht…'}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMarkerVerborgen(markerKey)}
                        className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                        aria-label={verborgen ? 'Highlight op kaart tonen' : 'Highlight op kaart verbergen'}
                      >
                        {verborgen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="p-3 rounded-xl bg-white/5 border border-white/10">
              <p className="font-extrabold text-[10px] text-[#D6A23A] uppercase tracking-wider mb-2">Lagen</p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setShowTankstation((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showTankstation ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showTankstation ? 'bg-gradient-to-br from-[#C9664B] to-[#9A4330] text-[#FFF3E8] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Fuel className="w-2.5 h-2.5" />
                    </span>
                    Tankstations
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'tankstation').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSupermarkt((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showSupermarkt ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showSupermarkt ? 'bg-gradient-to-br from-[#756D8C] to-[#4E4762] text-[#F5F0FF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <ShoppingCart className="w-2.5 h-2.5" />
                    </span>
                    Supermarkten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'supermarkt').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFerry((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showFerry ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showFerry ? 'bg-gradient-to-br from-[#1790AC] to-[#0B6177] text-[#ECFEFF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Ship className="w-2.5 h-2.5" />
                    </span>
                    Ferries
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{ferryVoorzieningen.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCamperplaats((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showCamperplaats ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showCamperplaats ? 'bg-gradient-to-br from-[#1D906C] to-[#135F48] text-[#F0FDF4] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Caravan className="w-2.5 h-2.5" />
                    </span>
                    Gratis overnachten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'camperplaats').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDumpstation((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showDumpstation ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showDumpstation ? 'bg-gradient-to-br from-[#5F8494] to-[#3F5B68] text-[#EFF8FB] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Droplets className="w-2.5 h-2.5" />
                    </span>
                    Dumpstations
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'dumpstation').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowToilet((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showToilet ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showToilet ? 'bg-gradient-to-br from-[#5B9BC4] to-[#326786] text-[#F0F8FF] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <Bath className="w-2.5 h-2.5" />
                    </span>
                    Openbare toiletten
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">{voorzieningen.filter((v) => v.type === 'toilet').length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowParkeerplaatsen((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer ${showParkeerplaatsen ? 'text-white/90 hover:bg-white/10' : 'text-gray-500 hover:bg-white/5'}`}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ${showParkeerplaatsen ? 'bg-gradient-to-br from-[#6B7A94] to-[#3F4C63] text-[#F4F7FB] ring-1 ring-white/25' : 'bg-white/10 text-gray-400'}`}>
                      <span className="text-[8px] font-black leading-none">P</span>
                    </span>
                    Parkeerplaatsen
                  </span>
                  <span className="text-[10px] text-gray-400 font-bold">
                    {voorzieningen.filter((v) => v.type === 'parkeerplaats').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleAlleVoorzieningen}
                  className="w-full rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[10px] font-extrabold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  {alleVoorzieningenZichtbaar ? 'Alle voorzieningen verbergen' : 'Alle voorzieningen tonen'}
                </button>
                <p className="px-2 pt-1 text-[8px] text-gray-400">
                  Voorzieningen: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center underline hover:text-white/70">© OpenStreetMap contributors</a>
                </p>
                <button
                  type="button"
                  onClick={() => { void laadReisvoorzieningen(); }}
                disabled={voorzieningenBusy || rexUitgeschakeld || savedVoorzieningenCompleet}
                  title={rexUitgeschakeld ? 'ReX is niet beschikbaar bij voorbeeldreizen' : savedVoorzieningenCompleet ? 'Opgeslagen reis: bewaarde voorzieningen worden getoond' : undefined}
                  className="mt-1 w-full bg-white/10 hover:bg-white/20 text-white rounded-lg px-2 py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default border border-white/15"
                >
                  {rexUitgeschakeld ? 'ReX niet beschikbaar bij voorbeeldreis' : savedVoorzieningenCompleet ? 'Opgeslagen voorzieningen' : voorzieningenBusy ? 'ReX zoekt…' : voorzieningen.length === 0 ? 'Laat ReX voorzieningen zoeken' : 'Voorzieningen verversen'}
                </button>
              </div>
            </section>
          </div>
        </aside>
    </>
  );
}
