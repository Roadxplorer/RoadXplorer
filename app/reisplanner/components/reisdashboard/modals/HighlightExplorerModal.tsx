'use client';

import { MapPin, Check, ExternalLink, Footprints, Plus, Sparkles, Star, Trash2, X, Edit3, Bot, RefreshCw, Search, Loader2 } from 'lucide-react';
import { proxyBeeldUrl } from '@/lib/veilige-media';
import { HIGHLIGHT_CATEGORIE_FILTERS, normaliseerHighlightCategorie } from '../../../highlight-categorie';
import { type NavigatiePunt } from '@/lib/navigatie-apps';
import type { Dispatch, SetStateAction } from 'react';

interface HighlightExplorerModalProps {
  aanbevolenDagVoorHighlight: (hl: any) => { dagIdx: number; afstandKm: number; } | null;
  addHighlightToDag: (dagIndex: number, hl: any) => void;
  aiLoadingHighlights: boolean;
  aiRecalculatingRoute: boolean;
  bestemming: any;
  customHighlight: { naam: string; categorie: string; beschrijving: string; };
  customHighlightDag: number;
  dagLijst: any[];
  fetchAIHighlights: () => Promise<void>;
  gefilterdeHighlights: any[];
  handleAddCustomHighlight: () => void;
  handleDeleteHighlight: (index: number) => void;
  handleHerberekenRouteAI: () => Promise<void>;
  highlightFilter: string;
  highlightFotoOverrides: Record<string, string>;
  highlightSearchQuery: string;
  highlightStatusFilter: "alle" | "beschikbaar" | "in_route";
  highlightsLijst: any[];
  highlightsPlanningStatus: Record<string, number>;
  openHighlightEdit: (index: number) => void;
  openNavigatieVoorStop: (punt: NavigatiePunt) => void;
  setCustomHighlight: Dispatch<SetStateAction<{ naam: string; categorie: string; beschrijving: string; }>>;
  setCustomHighlightDag: Dispatch<SetStateAction<number>>;
  setHighlightFilter: Dispatch<SetStateAction<string>>;
  setHighlightSearchQuery: Dispatch<SetStateAction<string>>;
  setHighlightStatusFilter: Dispatch<SetStateAction<"alle" | "beschikbaar" | "in_route">>;
  setShowHighlightModal: Dispatch<SetStateAction<boolean>>;
  setToast: Dispatch<SetStateAction<string | null>>;
  showHighlightModal: boolean;
  toegestaneHighlightCategorieen: ("Natuur" | "Waterval" | "Uitzicht" | "Wandeling" | "Cultuur")[] | null;
  wandelingenInGids: { dagIdx: number; dagNr: any; dagTitel: any; naam: string; startpunt?: string | undefined; locatie?: string | undefined; beschrijving?: string | undefined; duur?: string | undefined; afstandKm?: number | undefined; intensiteit?: string | undefined; wandeltijd?: string | undefined; }[];
}

export default function HighlightExplorerModal({ aanbevolenDagVoorHighlight, addHighlightToDag, aiLoadingHighlights, aiRecalculatingRoute, bestemming, customHighlight, customHighlightDag, dagLijst, fetchAIHighlights, gefilterdeHighlights, handleAddCustomHighlight, handleDeleteHighlight, handleHerberekenRouteAI, highlightFilter, highlightFotoOverrides, highlightSearchQuery, highlightStatusFilter, highlightsLijst, highlightsPlanningStatus, openHighlightEdit, openNavigatieVoorStop, setCustomHighlight, setCustomHighlightDag, setHighlightFilter, setHighlightSearchQuery, setHighlightStatusFilter, setShowHighlightModal, setToast, showHighlightModal, toegestaneHighlightCategorieen, wandelingenInGids }: HighlightExplorerModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: ALLE BEZIENSWAARDIGHEDEN OP BESTEMMING (EXPLORER)       */}
      {/* ============================================================== */}
      {showHighlightModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-xl max-w-4xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">
                  Bestemmingsgids • {bestemming}
                </p>
                <h3 className="text-xl font-black">
                  Alle bezienswaardigheden ({highlightsLijst.length})
                </h3>
                <p className="text-xs text-gray-300">
                  Selecteer highlights om direct toe te voegen aan je etappes, ook als ze nog niet in de dagplanning zitten.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchAIHighlights}
                  disabled={aiLoadingHighlights}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  title="Laat ReX nog meer bezienswaardigheden zoeken"
                >
                  {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                  <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag ReX meer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleHerberekenRouteAI()}
                  disabled={aiRecalculatingRoute}
                  className="bg-[#0B7A7B] hover:bg-[#0B4455] text-white font-black text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  title="Laat ReX de route en dagplanning herberekenen"
                >
                  {aiRecalculatingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>{aiRecalculatingRoute ? 'ReX herberekent...' : 'Laat ReX herberekenen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHighlightModal(false)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Filter- en zoekbalk */}
            <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    value={highlightSearchQuery}
                    onChange={(e) => setHighlightSearchQuery(e.target.value)}
                    placeholder={`Zoek in alle ${highlightsLijst.length} bezienswaardigheden of regio's...`}
                    className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                  />
                  {highlightSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setHighlightSearchQuery('')}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-black"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status selector (Alles, Beschikbaar, Al in route) */}
                <div className="flex items-center bg-white border border-gray-200 p-1 rounded-xl text-xs font-bold text-gray-700">
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('alle')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'alle' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    Alle ({highlightsLijst.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('beschikbaar')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'beschikbaar' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ★ Nog niet in route
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('in_route')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'in_route' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ✓ Al in route
                  </button>
                </div>
              </div>

              {/* Categorie chips */}
              <div className="flex flex-wrap gap-1.5">
                {HIGHLIGHT_CATEGORIE_FILTERS
                  .filter((cat) => cat === 'Alle' || !toegestaneHighlightCategorieen || toegestaneHighlightCategorieen.includes(cat as any))
                  .map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHighlightFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      highlightFilter === cat
                        ? 'bg-[#0E2931] text-white border-[#0E2931]'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Lijst met bezienswaardigheden */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {gefilterdeHighlights.length === 0 ? (
                <div className="text-center py-12 text-gray-500 space-y-2">
                  <p className="font-bold text-sm">Geen bezienswaardigheden gevonden voor deze filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setHighlightFilter('Alle');
                      setHighlightStatusFilter('alle');
                      setHighlightSearchQuery('');
                    }}
                    className="text-xs font-bold text-[#0B7A7B] underline cursor-pointer"
                  >
                    Wis filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {gefilterdeHighlights.map((hl, idx) => {
                    const naamKey = (hl.naam || '').toLowerCase().trim();
                    const plannedDayIdx = highlightsPlanningStatus[naamKey];
                    const isPlanned = plannedDayIdx !== undefined;
                    const aanbevolen = !isPlanned ? aanbevolenDagVoorHighlight(hl) : null;
                    const realIndex = highlightsLijst.indexOf(hl);

                    return (
                      <div
                        key={hl.id || idx}
                        className={`border rounded-2xl p-3.5 flex gap-3.5 bg-white shadow-2xs transition-all ${
                          isPlanned ? 'border-emerald-300 bg-emerald-50/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {(() => {
                          const hlFoto = highlightFotoOverrides[naamKey]
                            || (typeof hl.foto === 'string' && /^https?:\/\//.test(hl.foto) && !/1506744038136|picsum|1523987355523/i.test(hl.foto) ? hl.foto : null);
                          return (
                            <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-black/5 bg-gradient-to-br from-[#0B2735] via-[#0B4455] to-[#0B7A7B]">
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-white/90">
                                <Star className="w-4 h-4 text-[#E9C16F]" />
                                <span className="text-[8px] font-black leading-tight line-clamp-2">{hl.naam}</span>
                              </div>
                              {hlFoto && (
                                <img
                                  src={proxyBeeldUrl(hlFoto)}
                                  alt={hl.naam}
                                  loading="lazy"
                                  decoding="async"
                                  className="relative z-10 w-full h-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              )}
                            </div>
                          );
                        })()}
                        <div className="min-w-0 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">
                                {normaliseerHighlightCategorie(hl.categorie, { naam: hl.naam, beschrijving: hl.beschrijving }) === 'Overig'
                                  ? (hl.categorie || 'Bezienswaardigheid')
                                  : normaliseerHighlightCategorie(hl.categorie, { naam: hl.naam, beschrijving: hl.beschrijving })}
                              </span>
                              {isPlanned ? (
                                <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                  <Check className="w-3 h-3" /> In {dagLijst[plannedDayIdx]?.dagNr || `Dag ${plannedDayIdx + 1}`}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                                  Nog niet gepland
                                </span>
                              )}
                            </div>
                            <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{hl.naam}</h4>
                            <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5 leading-snug">
                              {hl.beschrijving}
                            </p>
                            {hl.regio && (
                              <p className="text-[10px] text-gray-400 font-semibold mt-0.5 flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" /> {hl.regio}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col gap-1.5 pt-2 border-t border-gray-100 mt-2">
                            {!isPlanned && aanbevolen && dagLijst[aanbevolen.dagIdx] && (
                              <p className="flex items-center gap-1 text-[10px] font-extrabold text-[#0B7A7B]">
                                <Sparkles className="w-3 h-3" />
                                Aanbevolen op basis van de route: {dagLijst[aanbevolen.dagIdx]?.dagNr || `Dag ${aanbevolen.dagIdx + 1}`}
                                {aanbevolen.afstandKm >= 1 ? ` (${Math.round(aanbevolen.afstandKm)} km)` : ''}
                              </p>
                            )}
                            <select
                              id={`sel-hl-modal-${idx}`}
                              defaultValue={isPlanned ? plannedDayIdx : ''}
                              aria-label="Kies een dag"
                              className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#0B2735] outline-none"
                            >
                              {!isPlanned && dagLijst.length > 0 && <option value="">Nog niet gepland</option>}
                              {dagLijst.length === 0 && <option value="">Geen dagen</option>}
                              {dagLijst.map((d, i) => (
                                <option key={i} value={i}>
                                  {d.dagNr || `Dag ${i + 1}`}{d.eindpunt ? ` · ${d.eindpunt}` : ''}{!isPlanned && aanbevolen?.dagIdx === i ? ' (aanbevolen)' : ''}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const sel = document.getElementById(`sel-hl-modal-${idx}`) as HTMLSelectElement;
                                  const gekozenDag = sel && sel.value !== ''
                                    ? Number(sel.value)
                                    : aanbevolen?.dagIdx;
                                  if (gekozenDag === undefined || !dagLijst[gekozenDag]) {
                                    setToast('Kies eerst een dag');
                                    return;
                                  }
                                  addHighlightToDag(gekozenDag, hl);
                                }}
                                className="flex-1 bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shadow-xs"
                              >
                                {isPlanned ? 'Verplaats' : '+ Voeg toe'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openHighlightEdit(realIndex)}
                                className="p-1.5 text-gray-400 hover:text-[#0B7A7B] border border-gray-200 rounded-lg"
                                title="Bewerk bezienswaardigheid"
                                aria-label="Bewerk bezienswaardigheid"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteHighlight(realIndex)}
                                className="p-1.5 text-gray-400 hover:text-rose-600 border border-gray-200 rounded-lg"
                                title="Verwijder bezienswaardigheid"
                                aria-label="Verwijder bezienswaardigheid"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const lat = Number(hl.lat ?? hl.latitude);
                                  const lng = Number(hl.lng ?? hl.lon ?? hl.longitude);
                                  openNavigatieVoorStop({
                                    ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
                                    query: `${hl.naam} ${bestemming}`,
                                    label: hl.naam,
                                  });
                                }}
                                className="p-1.5 text-gray-400 hover:text-black border border-gray-200 rounded-lg"
                                title={`Navigeer naar ${hl.naam}`}
                                aria-label={`Navigeer naar ${hl.naam}`}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(() => {
                const zoek = highlightSearchQuery.trim().toLowerCase();
                const toonWandelsectie = wandelingenInGids.length > 0
                  && highlightStatusFilter !== 'beschikbaar'
                  && (highlightFilter === 'Alle' || /wandel/i.test(highlightFilter));
                const zichtbareWandelingen = wandelingenInGids.filter((wandeling) => (
                  !zoek
                  || `${wandeling.naam} ${wandeling.startpunt || ''} ${wandeling.locatie || ''} ${wandeling.beschrijving || ''} ${wandeling.dagNr || ''}`.toLowerCase().includes(zoek)
                ));
                if (!toonWandelsectie || zichtbareWandelingen.length === 0) return null;
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">
                        <Footprints className="h-3.5 w-3.5" /> Wandelingen in jullie dagplanning
                      </p>
                      <span className="text-[10px] font-bold text-gray-400">{zichtbareWandelingen.length}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {zichtbareWandelingen.map((wandeling, wandelIdx) => {
                        const routeInfo = [
                          wandeling.duur,
                          typeof wandeling.afstandKm === 'number' ? `${wandeling.afstandKm} km` : null,
                          wandeling.intensiteit,
                        ].filter(Boolean).join(' · ');
                        const wandelFotoRuw = (wandeling as any).foto;
                        const wandelFoto = typeof wandelFotoRuw === 'string' && /^https?:\/\//i.test(wandelFotoRuw)
                          ? wandelFotoRuw
                          : null;
                        return (
                          <div key={`wandel-${wandelIdx}-${wandeling.naam}`} className="flex gap-3.5 rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
                            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200/70 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-800">
                              <Footprints className="h-6 w-6" />
                              {wandelFoto ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={proxyBeeldUrl(wandelFoto)}
                                  alt={wandeling.naam}
                                  loading="lazy"
                                  decoding="async"
                                  className="absolute inset-0 h-full w-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A6B16]">Wandeling</span>
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-extrabold text-amber-900">{wandeling.dagNr}</span>
                              </div>
                              <h4 className="mt-0.5 truncate text-xs font-extrabold text-[#0B2735]">{wandeling.naam}</h4>
                              {(wandeling.startpunt || wandeling.locatie) && (
                                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-gray-500">
                                  <MapPin className="h-3 w-3 shrink-0" /> {wandeling.startpunt || wandeling.locatie}
                                </p>
                              )}
                              {wandeling.beschrijving && (
                                <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-gray-600">{wandeling.beschrijving}</p>
                              )}
                              {routeInfo && <p className="mt-1.5 text-[10px] font-bold text-[#0B7A7B]">{routeInfo}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Formulier om een eigen bezienswaardigheid aan te maken */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 space-y-2 mt-4">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een eigen stop of bezienswaardigheid toevoegen</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={customHighlight.naam}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, naam: e.target.value }))}
                    placeholder="Naam (bijv. Camping Fjordzicht / Waterval)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={customHighlight.categorie}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, categorie: e.target.value }))}
                    placeholder="Categorie (bijv. Uitzichtpunt / Wandeling)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  value={customHighlight.beschrijving}
                  onChange={(e) => setCustomHighlight((p) => ({ ...p, beschrijving: e.target.value }))}
                  placeholder="Korte omschrijving of tips voor onderweg"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={customHighlightDag}
                    onChange={(e) => setCustomHighlightDag(Number(e.target.value))}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    {dagLijst.map((d, i) => (
                      <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomHighlight}
                    disabled={!customHighlight.naam.trim()}
                    className="bg-[#0B7A7B] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Toevoegen aan planning
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => void handleHerberekenRouteAI()}
                disabled={aiRecalculatingRoute}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-extrabold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {aiRecalculatingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{aiRecalculatingRoute ? 'ReX herberekent...' : 'Laat ReX herberekenen'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
