'use client';

import { Car, Tent, Heart, PawPrint, Star, ChevronRight, FileText, AlertCircle, Info, Bot, Loader2, Route, Shield, Fuel, CalendarDays, CreditCard, Smartphone, Languages, Plug, Snowflake } from 'lucide-react';
import PremiumDashboardIcon from '../../premium-dashboard-icon';
import { type Reisvoorziening } from '../../../reisvoorzieningen';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import type { InteractieveKaartProps } from '../../interactievekaart';
import type { LandTips } from '@/lib/landtips';

interface KaartKolomProps {
  InteractieveKaart: ComponentType<InteractieveKaartProps>;
  actieveHuisdierTips: LandTips;
  actieveLandTips: LandTips;
  actieveTipLandNaam: string;
  actieveTipsWeergave: "praktisch" | "huisdieren";
  addHighlightToDag: (dagIndex: number, hl: any) => void;
  aiLoadingHighlights: boolean;
  bestemming: any;
  dagLijstVoorKaart: any[];
  donkereKaarten: boolean;
  fetchAIHighlights: () => Promise<void>;
  handleExportGpx: () => Promise<void>;
  heeftHuisdierenTips: boolean;
  heeftPraktischeTips: boolean;
  highlightsLijst: any[];
  highlightsVoorKaart: any[];
  isOpgeslagenReis: boolean;
  isSharedMode: boolean;
  isVoorbeeldReis?: boolean;
  kKaart: "bg-white/5 border-white/10 backdrop-blur-sm" | "bg-white border-gray-200/90";
  kSub: "text-white/80" | "text-gray-500";
  kTitel: "text-white" | "text-[#0B2735]";
  kaartRoute: any;
  kilometers: any;
  onSaveReiscode: ((planData: any) => Promise<{ ok: boolean; token?: string | undefined; error?: string | undefined; } | null>) | undefined;
  onUpdateReisvoorzieningen: ((reisvoorzieningen: Reisvoorziening[]) => Promise<void>) | undefined;
  profiel: any;
  reisCode: string | null;
  rexUitgeschakeld: boolean;
  seizoenWaarschuwingen: { landCode: string; landNaam: string; blokken: { label: string; waarschuwing: string; }[]; }[];
  setActieveTipLand: Dispatch<SetStateAction<string>>;
  setActieveTipsTab: Dispatch<SetStateAction<"praktisch" | "huisdieren">>;
  setKaartRoute: Dispatch<any>;
  setProfiel: Dispatch<any> | undefined;
  setShowHighlightModal: Dispatch<SetStateAction<boolean>>;
  setToonAlleTips: Dispatch<SetStateAction<boolean>>;
  tipLanden: string[];
  toonAlleTips: boolean;
  totaalDagen: any;
  totaalRijUrenLabel: string;
  vertrek: any;
}

export default function KaartKolom({ InteractieveKaart, actieveHuisdierTips, actieveLandTips, actieveTipLandNaam, actieveTipsWeergave, addHighlightToDag, aiLoadingHighlights, bestemming, dagLijstVoorKaart, donkereKaarten, fetchAIHighlights, handleExportGpx, heeftHuisdierenTips, heeftPraktischeTips, highlightsLijst, highlightsVoorKaart, isOpgeslagenReis, isSharedMode, isVoorbeeldReis = false, kKaart, kSub, kTitel, kaartRoute, kilometers, onSaveReiscode, onUpdateReisvoorzieningen, profiel, reisCode, rexUitgeschakeld, seizoenWaarschuwingen, setActieveTipLand, setActieveTipsTab, setKaartRoute, setProfiel, setShowHighlightModal, setToonAlleTips, tipLanden, toonAlleTips, totaalDagen, totaalRijUrenLabel, vertrek }: KaartKolomProps) {
  return (
    <>
        {/* MIDDELSTE KOLOM: INTERACTIEVE KAART */}
        <div className="min-w-0 space-y-3 order-2 xl:order-2">
          <InteractieveKaart
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijstVoorKaart}
            bezienswaardigheden={highlightsVoorKaart}
            reisvoorzieningen={profiel?.reisvoorzieningen || []}
            onReisvoorzieningenChange={async (reisvoorzieningen) => {
              if (onUpdateReisvoorzieningen) await onUpdateReisvoorzieningen(reisvoorzieningen);
              const updated_at = new Date().toISOString();
              setProfiel?.((prev: any) => ({ ...prev, reisvoorzieningen, updated_at }));
              if (!isVoorbeeldReis && onSaveReiscode && !isSharedMode && reisCode) {
                try {
                  // Alleen voorzieningen bijwerken; de server merget dit in de
                  // bestaande reis zodat dagplanning/wijzigingen niet worden
                  // overschreven door een mogelijk verouderde profielsnapshot.
                  await onSaveReiscode({
                    reisvoorzieningen,
                    bestemming: profiel?.bestemming || bestemming,
                    updated_at,
                  });
                } catch {
                  /* de kaart blijft de geladen voorzieningen tonen */
                }
              }
            }}
            onAddHighlight={addHighlightToDag}
            onExportGpx={handleExportGpx}
            variant="dashboard"
            landen={profiel?.multiCountryLijst || []}
            voertuig={maakRouteVoertuigContext(profiel || {})}
            rexUitgeschakeld={Boolean(rexUitgeschakeld)}
            isOpgeslagenReis={Boolean(isOpgeslagenReis)}
            reisProfiel={{
              voertuigType: profiel?.voertuigType,
              reisStijl: profiel?.reisStijl,
              gekozenHuurVoertuig: profiel?.gekozenHuurVoertuig,
              campingStrategie: profiel?.campingStrategie,
              campingOvernachtingen: profiel?.campingOvernachtingen,
              multiCountryLijst: profiel?.multiCountryLijst,
              bestemming: profiel?.bestemming || bestemming,
              vertrekLat: profiel?.vertrekLat,
              vertrekLng: profiel?.vertrekLng,
            }}
            opgeslagenRoute={kaartRoute || (profiel as any)?.kaartRoute || null}
            onRouteCalculated={(route) => {
              setKaartRoute(route);
              setProfiel?.((prev: any) => ({ ...prev, kaartRoute: route }));
              if (!isVoorbeeldReis && isOpgeslagenReis && onSaveReiscode && !isSharedMode && reisCode) {
                void onSaveReiscode({
                  kaartRoute: route,
                  bestemming: profiel?.bestemming || bestemming,
                  updated_at: new Date().toISOString(),
                }).catch(() => {});
              }
            }}
          />

          {/* Verwachte route onder de kaart: totaal kilometers en rijtijd */}
          <div className={`rounded-xl border ${donkereKaarten ? 'border-white/10 bg-white/[0.06]' : 'border-[#0B2735]/10 bg-gradient-to-r from-[#F4FAF9] via-white to-[#FBF7EE]'} px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 shadow-xs`}>
            <span className={`flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.14em] ${donkereKaarten ? 'text-[#E9C16F]' : 'text-[#0B7A7B]'}`}>
              <Route className="h-3.5 w-3.5" /> Verwachte route
            </span>
            <span className={`flex items-baseline gap-1 text-xs font-black sm:text-sm ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
              {Math.round(kilometers)} <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/60' : 'text-gray-500'}`}>km</span>
            </span>
            <span className={`h-3 w-px ${donkereKaarten ? 'bg-white/15' : 'bg-[#0B2735]/10'}`} aria-hidden="true" />
            <span className={`flex items-baseline gap-1 text-xs font-black sm:text-sm ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
              {totaalRijUrenLabel} <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/60' : 'text-gray-500'}`}>rijden</span>
            </span>
            {totaalDagen ? (
              <>
                <span className={`h-3 w-px hidden sm:block ${donkereKaarten ? 'bg-white/15' : 'bg-[#0B2735]/10'}`} aria-hidden="true" />
                <span className={`text-[10px] font-bold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>
                  {totaalDagen} dagen · gem. {totaalDagen > 0 ? Math.round(kilometers / totaalDagen) : 0} km/dag
                </span>
              </>
            ) : null}
          </div>

          {/* ONDER DE KAART: SNELLE BALK VOOR BEZIENSWAARDIGHEDEN OP BESTEMMING */}
          <div className={`rounded-xl border ${donkereKaarten ? 'bg-[#092B38] border-white/10' : kKaart} shadow-xs p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`}>
            <div className="flex items-center gap-2.5">
              <PremiumDashboardIcon icon={Star} tone="gold" size="sm" />
              <div>
                <p className={`text-xs font-extrabold ${kTitel}`}>
                  {highlightsLijst.length} bezienswaardigheden in {bestemming}
                </p>
                <p className={`text-[11px] ${kSub}`}>
                  Bekijk ook niet-geplande highlights en voeg ze toe met één klik.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={fetchAIHighlights}
                disabled={aiLoadingHighlights}
                className="bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] font-extrabold text-xs px-3 py-1.5 rounded-xl border border-teal-200 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PremiumDashboardIcon icon={Bot} tone="teal" size="xs" />}
                <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag ReX meer'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(true)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              >
                <span>Bekijk alle ({highlightsLijst.length})</span>
                <PremiumDashboardIcon icon={ChevronRight} tone="glass" size="xs" />
              </button>
            </div>
          </div>
{/* SEIZOENSWAARSCHUWING BIJ GEKOZEN DATUMS */}
          {seizoenWaarschuwingen.length > 0 && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm print:hidden ${donkereKaarten ? 'bg-[#092B38] border-[#D6A23A]/35 text-white' : 'bg-[#FFF9EC] border-[#D6A23A]/40'}`}>
              <div className={`flex items-center gap-2.5 border-b px-3.5 py-3 ${donkereKaarten ? 'border-white/10' : 'border-[#D6A23A]/25'}`}>
                <PremiumDashboardIcon icon={AlertCircle} tone="gold" size="sm" />
                <div>
                  <p className={`text-xs font-black ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>Seizoenswaarschuwing</p>
                  <p className={`text-[10px] font-semibold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>Geldt voor jullie gekozen reisdata</p>
                </div>
              </div>
              <div className="space-y-2 p-3.5">
                {seizoenWaarschuwingen.map((land) => land.blokken.map((blok, index) => (
                  <div
                    key={`${land.landCode}-${index}`}
                    className={`rounded-xl border px-3 py-2 ${donkereKaarten ? 'border-white/10 bg-white/[0.04]' : 'border-[#D6A23A]/25 bg-white/70'}`}
                  >
                    <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-[#F6D58B]' : 'text-[#7A5514]'}`}>
                      {land.landNaam}{blok.label ? ` · ${blok.label}` : ''}
                    </p>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${donkereKaarten ? 'text-white/75' : 'text-[#5E4A22]'}`}>
                      {blok.waarschuwing}
                    </p>
                  </div>
                )))}
              </div>
            </div>
          )}
{/* PRAKTISCHE TIPS PER GESELECTEERD LAND */}
          {(heeftPraktischeTips || heeftHuisdierenTips) && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm print:hidden ${donkereKaarten ? 'bg-[#092B38] border-white/10 text-white' : 'bg-white border-[#0B7A7B]/15'}`}>
              <div className={`border-b px-3.5 py-3 ${donkereKaarten ? 'border-white/10' : 'border-gray-100'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <PremiumDashboardIcon icon={actieveTipsWeergave === 'huisdieren' ? PawPrint : Info} tone="gold" size="sm" />
                    <div>
                      <p className={`text-xs font-black ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>
                        {actieveTipsWeergave === 'huisdieren' ? 'Huisdieren op reis' : 'Praktische tips'}
                      </p>
                      <p className={`text-[10px] font-semibold ${donkereKaarten ? 'text-white/55' : 'text-gray-500'}`}>
                        {actieveTipsWeergave === 'huisdieren'
                          ? `Inentingen, paspoort en regels voor jullie huisdier(en) in ${actieveTipLandNaam || bestemming || 'de bestemming'}`
                          : 'Per geselecteerd land · concrete reisinformatie'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {heeftPraktischeTips && heeftHuisdierenTips && (
                      <div className={`inline-flex rounded-full border p-0.5 ${donkereKaarten ? 'border-white/15 bg-white/[0.06]' : 'border-gray-200 bg-[#F4F6F7]'}`}>
                        <button
                          type="button"
                          onClick={() => setActieveTipsTab('praktisch')}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                            actieveTipsWeergave === 'praktisch'
                              ? 'bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                              : donkereKaarten
                                ? 'text-white/70 hover:text-white'
                                : 'text-gray-500 hover:text-[#0B2735]'
                          }`}
                        >
                          Praktische tips
                        </button>
                        <button
                          type="button"
                          onClick={() => setActieveTipsTab('huisdieren')}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                            actieveTipsWeergave === 'huisdieren'
                              ? 'bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                              : donkereKaarten
                                ? 'text-white/70 hover:text-white'
                                : 'text-gray-500 hover:text-[#0B2735]'
                          }`}
                        >
                          Huisdieren op reis
                        </button>
                      </div>
                    )}
                    {tipLanden.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tipLanden.map((land) => {
                          const actief = land === actieveTipLandNaam;
                          return (
                            <button
                              key={land}
                              type="button"
                              onClick={() => { setActieveTipLand(land); setToonAlleTips(false); }}
                              className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer ${
                                actief
                                  ? 'border-transparent bg-gradient-to-r from-[#E9C16F] to-[#D6A23A] text-[#0B2735] shadow-sm'
                                  : donkereKaarten
                                    ? 'border-white/15 bg-white/[0.06] text-white/75 hover:bg-white/[0.12]'
                                    : 'border-gray-200 bg-white text-gray-600 hover:border-[#0B7A7B] hover:text-[#0B2735]'
                              }`}
                            >
                              {land}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {actieveTipsWeergave === 'huisdieren' ? (
                <>
                  <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                    {actieveHuisdierTips.tips.map((tip) => (
                      <div
                        key={tip.titel}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${donkereKaarten ? 'bg-white/[0.05] border-white/10' : 'bg-[#F8FAFB] border-gray-200/70'}`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] ring-1 ring-white/10 shadow-sm">
                          <PawPrint className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>{tip.titel}</p>
                          <p className={`mt-0.5 text-[10px] leading-relaxed ${donkereKaarten ? 'text-white/65' : 'text-gray-600'}`}>{tip.tekst}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={`px-3.5 pb-2.5 text-[9px] font-semibold ${donkereKaarten ? 'text-white/40' : 'text-gray-400'}`}>
                    Bijgewerkt: {actieveHuisdierTips.bijgewerkt} · Controleer voor vertrek altijd de actuele eisen van je bestemming en vervoerder
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                    {actieveLandTips.tips.slice(0, toonAlleTips ? 99 : 4).map((tip) => {
                      const Icoon = tip.categorie === 'tol' ? Route
                        : tip.categorie === 'milieu' ? Shield
                          : tip.categorie === 'overnachten' ? Tent
                            : tip.categorie === 'brandstof' ? Fuel
                              : tip.categorie === 'seizoen' ? CalendarDays
                                : tip.categorie === 'huisdier' ? Heart
                                  : tip.categorie === 'uitrusting' ? Car
                                    : tip.categorie === 'winteruitrusting' ? Snowflake
                                      : tip.categorie === 'rijbewijs' ? Car
                                        : tip.categorie === 'geld' ? CreditCard
                                          : tip.categorie === 'verkeersregels' ? Shield
                                            : tip.categorie === 'documenten' ? FileText
                                              : tip.categorie === 'gezondheid' ? Heart
                                                : tip.categorie === 'stroom' ? Plug
                                                  : tip.categorie === 'internet' ? Smartphone
                                                    : tip.categorie === 'taal' ? Languages
                                                      : AlertCircle;
                      return (
                        <div
                          key={tip.titel}
                          className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${donkereKaarten ? 'bg-white/[0.05] border-white/10' : 'bg-[#F8FAFB] border-gray-200/70'}`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B2735] to-[#0B4455] text-[#E9C16F] ring-1 ring-white/10 shadow-sm">
                            <Icoon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className={`text-[11px] font-extrabold ${donkereKaarten ? 'text-white' : 'text-[#0B2735]'}`}>{tip.titel}</p>
                            <p className={`mt-0.5 text-[10px] leading-relaxed ${donkereKaarten ? 'text-white/65' : 'text-gray-600'}`}>{tip.tekst}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {actieveLandTips.tips.length > 4 && (
                    <div className="px-3 pb-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => setToonAlleTips((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-extrabold transition cursor-pointer ${donkereKaarten ? 'border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/[0.12]' : 'border-[#0B7A7B]/20 bg-white text-[#0B4455] hover:bg-[#EEF9F9]'}`}
                      >
                        {toonAlleTips ? 'Minder tips tonen' : `Toon alle tips (${actieveLandTips.tips.length})`}
                      </button>
                    </div>
                  )}
                  <div className={`px-3.5 pb-2.5 text-[9px] font-semibold ${donkereKaarten ? 'text-white/40' : 'text-gray-400'}`}>
                    Bijgewerkt: {actieveLandTips.bijgewerkt} · Bronnen: Rijksoverheid, ANWB, GGD-reisadvies en lokale overheden
                  </div>
                </>
              )}
            </div>
          )}

                  </div>
    </>
  );
}
