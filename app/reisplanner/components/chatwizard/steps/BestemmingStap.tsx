import type React from 'react';
import { MapPin, Globe, Sparkles, Map, Waves, Sun, Search, Check, Lock, AlertTriangle } from 'lucide-react';
import { kanLandToevoegen } from '@/lib/landgrenzen';
import { WORLD_DESTINATIONS } from '../constants';
import { IMAGE_MAP, fallbackImage } from '../../destination-images';
import { PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS, bevestigKnopClass, selectieIcoonClass, selectieKaartClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface BestemmingStapProps {
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  clearCountrySelection: (profiel: any) => any;
  autoDetectedCountry: { code: string; naam: string } | null | undefined;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  setShowAllCountries: (value: boolean) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  meerlandenLijst: string[];
  verplaatsMeerland: (index: number, richting: -1 | 1) => void;
  verwijderMeerland: (naam: string) => void;
  toggleLand: (naam: string) => void;
  filteredDestinations: any[];
  populaireLandenGeladen: boolean;
  countryImages: Record<string, string>;
  specifiekeRegioWaarde: string;
  seizoenKaarten: React.ReactNode;
  landenBlokkade: string | null;
  meerlandenWaarschuwingenLijst: { id?: string; titel?: string; tekst?: string }[];
  handleBevestigBestemming: () => void;
  bestemmingBezig: boolean;
}

export default function BestemmingStap({
  reisStijl,
  profiel,
  setProfiel,
  clearCountrySelection,
  autoDetectedCountry,
  activeTab,
  setActiveTab,
  setShowAllCountries,
  searchQuery,
  setSearchQuery,
  meerlandenLijst,
  verplaatsMeerland,
  verwijderMeerland,
  toggleLand,
  filteredDestinations,
  populaireLandenGeladen,
  countryImages,
  specifiekeRegioWaarde,
  seizoenKaarten,
  landenBlokkade,
  meerlandenWaarschuwingenLijst,
  handleBevestigBestemming,
  bestemmingBezig,
}: BestemmingStapProps) {
  return (
                  <div className="space-y-6">
                    <div className="flex items-center gap-2 border-t border-gray-100 pt-4">
                      <Globe className="w-4 h-4 text-[#0B7A7B]" />
                      <h4 className="font-extrabold text-sm text-[#0B2735]">Bestemming kiezen</h4>
                    </div>
    
                    {/* Vertrek vanaf input */}
                    <div className="relative group">
                      {reisStijl === 'fly_drive' && (
                        <label htmlFor="rondreis-startpunt" className="mb-1.5 block text-xs font-bold text-[#0B2735]">
                          Startpunt rondreis
                        </label>
                      )}
                      <MapPin className={`absolute left-3.5 ${reisStijl === 'fly_drive' ? 'top-[2.25rem]' : 'top-3.5'} w-4 h-4 text-[#0B7A7B]`} />
                      <input
                        id="rondreis-startpunt"
                        type="text"
                        value={profiel.vertrekLocatie}
                        onChange={(e) => setProfiel((p: any) => ({
                          ...(reisStijl === 'fly_drive' ? clearCountrySelection(p) : p),
                          vertrekLocatie: e.target.value,
                          aankomstLocatie: reisStijl === 'fly_drive' && p.locatiesZelfde ? e.target.value : p.aankomstLocatie,
                        }))}
                        placeholder={reisStijl === 'fly_drive' ? 'Bijv. Vancouver' : 'Waar vertrek je vandaan?'}
                        className="w-full pl-10 pr-4 py-3 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-sm font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-sm placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                        style={{ fontSize: '14px' }}
                        required
                      />
                    </div>
    
                    {/* Popup wanneer vertreklocatie leeg is */}
                    {/* Fly & drive route endpoint */}
                    {reisStijl === 'fly_drive' && (
                      <div className="relative group">
                        <label htmlFor="rondreis-eindpunt" className="mb-1.5 block text-xs font-bold text-[#0B2735]">
                          Eindpunt rondreis
                        </label>
                        <MapPin className="absolute left-3.5 top-[2.25rem] w-4 h-4 text-[#0B7A7B]" />
                        <input
                          id="rondreis-eindpunt"
                          type="text"
                          value={profiel.aankomstLocatie}
                          onChange={(e) => setProfiel((p: any) => ({
                            ...clearCountrySelection(p),
                            aankomstLocatie: e.target.value,
                          }))}
                          placeholder="Bijv. Calgary"
                          className={`w-full pl-10 pr-4 py-3 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-sm font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-sm placeholder:text-gray-400 focus:border-[#0B7A7B]/50 ${profiel.locatiesZelfde ? 'bg-[#F0FDF4] border-[#10B981]/30' : ''}`}
                          style={{ fontSize: '14px' }}
                          required
                          disabled={profiel.locatiesZelfde}
                        />
                      </div>
                    )}
    
                    {/* Sync checkbox */}
                    {reisStijl === 'fly_drive' && (
                      <label className={`flex items-center space-x-2 px-4 py-3 cursor-pointer ${PREMIUM_PANE_CLASS}`}>
                        <input
                          type="checkbox"
                          checked={profiel.locatiesZelfde}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setProfiel((p: any) => ({
                              ...clearCountrySelection(p),
                              locatiesZelfde: checked,
                              aankomstLocatie: checked ? p.vertrekLocatie : p.aankomstLocatie,
                            }));
                          }}
                          className="w-4 h-4 accent-[#0B7A7B]"
                        />
                        <span className="text-sm font-bold text-[#0B2735]">Rondreis begint en eindigt op hetzelfde punt</span>
                      </label>
                    )}
    
                    {/* Filter & Search */}
                    <div className="space-y-3">
                      {autoDetectedCountry ? (
                        <div className={`flex items-center gap-2 p-3 text-sm text-[#0B2735] ${PREMIUM_PANE_CLASS}`}>
                          <MapPin className="h-4 w-4 shrink-0 text-[#0B7A7B]" />
                          <span>
                            Land automatisch herkend op basis van start- en eindpunt: <strong>{autoDetectedCountry.naam}</strong>.
                            Pas een rondreislocatie aan om dit te wijzigen.
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full min-w-[0]">
                            {[
                              { id: 'populair', label: 'Populaire Keuzes', Icon: Sparkles },
                              { id: 'europa', label: 'Europa', Icon: Globe },
                              { id: 'noord_amerika', label: 'Noord-Amerika', Icon: Map },
                              { id: 'zuid_amerika', label: 'Zuid-Amerika', Icon: Map },
                              { id: 'oceanie', label: 'Oceanië', Icon: Waves },
                              { id: 'afrika', label: 'Afrika', Icon: Sun },
                            ].map((tab) => {
                              const actief = activeTab === tab.id;
                              const Icon = tab.Icon;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => { setActiveTab(tab.id); setShowAllCountries(false); }}
                                  aria-pressed={actief}
                                  className={`flex items-center gap-2 px-2.5 py-2 ${selectieKaartClass(actief)}`}
                                >
                                  <span className={selectieIcoonClass(actief, 'h-7 w-7')}>
                                    <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                                  </span>
                                  <span className="min-w-0 flex-1 text-[11px] font-extrabold leading-tight">{tab.label}</span>
                                  {actief && <Check className="h-3.5 w-3.5 shrink-0 text-[#F4D28A]" strokeWidth={3} />}
                                </button>
                              );
                            })}
                          </div>
                          <div className="relative w-full">
                            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Zoek land of regio..."
                              className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-[10px] placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                              style={{ fontSize: '14px' }}
                            />
                          </div>
                        </div>
                      )}
    
                      {/* Geselecteerde landen in routevolgorde */}
                      {meerlandenLijst.length > 1 && (
                        <div className={`p-3.5 space-y-2 ${PREMIUM_PANE_CLASS}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-[#0B7A7B]">Gekozen landen · routevolgorde</p>
                            <span className="text-[10px] font-bold text-gray-500">
                              {meerlandenLijst.length} {meerlandenLijst.length === 1 ? 'land' : 'landen'}
                              {Number(profiel.totaalNachten) > 0 ? ` · ${profiel.totaalNachten} nachten · ±${Math.max(1, Math.floor(Number(profiel.totaalNachten) / meerlandenLijst.length))} per land` : ''}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {meerlandenLijst.map((landNaam, idx) => (
                              <span key={landNaam} className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A637]/40 bg-white/95 px-2 py-1.5 text-[11px] font-extrabold text-[#0B2735] shadow-[0_6px_16px_-8px_rgba(11,39,53,0.35)]">
                                <span className="rex-medaille rex-medaille--sm relative shrink-0" aria-hidden="true">
                                  <span className="rex-medaille-inner">{idx + 1}</span>
                                </span>
                                {landNaam}
                                <button type="button" onClick={() => verplaatsMeerland(idx, -1)} disabled={idx === 0} aria-label="Land naar voren" className="text-gray-400 hover:text-[#0B2735] disabled:opacity-25 cursor-pointer px-0.5">↑</button>
                                <button type="button" onClick={() => verplaatsMeerland(idx, 1)} disabled={idx === meerlandenLijst.length - 1} aria-label="Land naar achteren" className="text-gray-400 hover:text-[#0B2735] disabled:opacity-25 cursor-pointer px-0.5">↓</button>
                                <button type="button" onClick={() => verwijderMeerland(landNaam)} aria-label={`${landNaam} verwijderen`} className="text-gray-400 hover:text-rose-600 cursor-pointer px-0.5">×</button>
                              </span>
                            ))}
                          </div>
                          {meerlandenLijst.length >= 2 && (
                            <p className="text-[10px] text-[#0B4455] leading-snug">
                              De volgorde hierboven is de routevolgorde die ReX aanhoudt. Gebruik ↑↓ om te wisselen.
                            </p>
                          )}
                        </div>
                      )}
    
                      {activeTab === 'populair' && !searchQuery.trim() && filteredDestinations.length === 0 && (
                        <div className="rounded-2xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-white to-[#F4FAF9] p-4 text-center shadow-[0_10px_24px_-20px_rgba(11,39,53,0.4)]">
                          <p className="text-xs font-extrabold text-[#0B2735]">
                            {populaireLandenGeladen ? 'Nog geen populaire keuzes beschikbaar.' : 'Populaire keuzes laden…'}
                          </p>
                          {populaireLandenGeladen && (
                            <p className="mt-1 text-[10px] font-semibold leading-relaxed text-gray-500">
                              Er zijn de afgelopen 30 dagen nog geen reizen opgeslagen. Kies een regio of bekijk alle landen.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Destination Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {filteredDestinations.map((land) => {
                          const isAutomatischGekozen = autoDetectedCountry?.code === land.code;
                          const isGekozen = isAutomatischGekozen || (profiel.multiCountryLijst || []).includes(land.naam);
                          const volgordeNummer = meerlandenLijst.indexOf(land.naam) + 1;
                          const toevoegCheck = isGekozen ? { toegestaan: true } : kanLandToevoegen(meerlandenLijst, land.naam);
                          const isNietCombineerbaar = !isGekozen && !toevoegCheck.toegestaan;
                          return (
                            <button
                              key={land.code}
                              type="button"
                              aria-pressed={isGekozen}
                              disabled={isAutomatischGekozen || isNietCombineerbaar}
                              title={isNietCombineerbaar ? (toevoegCheck.melding || 'Niet combineerbaar met de gekozen landen') : undefined}
                              onClick={() => toggleLand(land.naam)}
                              className={`relative group rounded-2xl overflow-hidden border transition-all duration-200 ${
                                isNietCombineerbaar
                                  ? 'border-gray-100 opacity-45 saturate-50 cursor-not-allowed'
                                  : isGekozen
                                    ? 'border-[#D6A637] shadow-[0_0_0_2px_rgba(214,166,55,0.45),0_18px_34px_-20px_rgba(6,25,35,0.55)]'
                                    : 'border-gray-100 hover:border-[#0B7A7B]/50 hover:shadow-md'
                              }`}
                            >
                              <img
                                src={countryImages[land.code] || IMAGE_MAP[land.code] || fallbackImage(land.naam)}
                                alt={land.naam}
                                className="w-full h-44 object-cover"
                                loading="lazy"
                                onError={(e) => {
                                  const img = e.target as HTMLImageElement;
                                  const vervanger = IMAGE_MAP[land.code] || fallbackImage(land.naam);
                                  if (!img.dataset.fallbackGebruikt && img.src !== vervanger) {
                                    img.dataset.fallbackGebruikt = '1';
                                    img.src = vervanger;
                                  }
                                }}
                              />
                              <div className="absolute inset-0 bg-black/45 group-hover:bg-black/35 transition-all duration-200"></div>
                              <div className="absolute bottom-0 left-0 right-0 p-3">
    <div className="flex items-center gap-2">
                                   <span className="text-sm font-bold text-white truncate">{land.naam}</span>
                                 </div>
                              </div>
                              {isGekozen && meerlandenLijst.length > 1 && (
                                <span
                                  className="rex-medaille absolute top-2.5 right-2.5"
                                  aria-label={volgordeNummer > 0 ? `${volgordeNummer}e land in de route` : 'Gekozen'}
                                >
                                  <span className="rex-medaille-inner">
                                    {volgordeNummer > 0 ? volgordeNummer : <Check className="w-4 h-4" />}
                                  </span>
                                </span>
                              )}
                              {isNietCombineerbaar && (
                                <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#061923]/80 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-white/85 backdrop-blur-sm">
                                  <Lock className="h-3 w-3 text-[#E9C16F]" /> Ander gebied
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
    
                      {/* Footer button */}
                      <button
                        onClick={() => { setShowAllCountries(true); setActiveTab('populair'); setSearchQuery(''); }}
                        className="w-full py-3 rounded-2xl border border-[#0B7A7B]/20 bg-gradient-to-br from-white via-white to-[#F4FAF9] text-[#0B2735] font-extrabold text-xs shadow-[0_10px_24px_-20px_rgba(11,39,53,0.4)] hover:border-[#0B7A7B]/50 hover:bg-white transition cursor-pointer"
                      >
                        Toon alle {WORLD_DESTINATIONS.length} landen
                      </button>
                    </div>
    
                    {/* Vrij invoerveld */}
                    <div>
                      <label className={PREMIUM_LABEL_CLASS}>Specifieke regio, stad of bestemming (optioneel)</label>
                      <input
                        type="text"
                        value={specifiekeRegioWaarde}
                        onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))}
                        placeholder={reisStijl === 'fly_drive' ? 'Bijv. Vancouver, Calgary, Kaapstad...' : 'Bijv. Loire-vallei, Dolomieten, Geirangerfjord...'}
                        className="w-full px-4 py-2.5 rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] font-bold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors placeholder:text-[10px] placeholder:text-gray-400 focus:border-[#0B7A7B]/50"
                        style={{ fontSize: '14px' }}
                      />
                      {reisStijl === 'fly_drive' && (
                        <p className="text-[10px] text-[#0B7A7B] font-bold mt-1">
                          Je vliegt naar de bestemming en regelt daar je vervoer (camper, auto of caravan — eigen of gehuurd). Geen lange heenreis met het voertuig.
                        </p>
                      )}
                    </div>
    
                    {seizoenKaarten}
                    {profiel.startDatum && profiel.eindDatum && !profiel.datumsFlexibel && (
                      <div className="rounded-2xl border border-[#0B7A7B]/20 bg-[#F2FAF9] px-4 py-3 text-[11px] font-semibold leading-relaxed text-[#0B4455]">
                        ReX stemt de gekozen regio&apos;s, gebieden en highlights af op het klimaat en de seizoenen tijdens jullie reisperiode
                        ({new Date(`${profiel.startDatum}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })} t/m {new Date(`${profiel.eindDatum}T00:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}).
                        Regio&apos;s die in deze maand ongeschikt of gesloten zijn, worden vermeden of vervangen door een passend alternatief.
                      </div>
                    )}
    
                    {landenBlokkade && (
                      <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                        <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                        </p>
                        <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                      </div>
                    )}
    
                    {!landenBlokkade && meerlandenLijst.length >= 2 && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
                        <p className="text-xs font-extrabold text-[#0B2735]">Meerdere landen: controleer de route</p>
                        <p className="text-[11px] text-amber-900/90 leading-snug">
                          Jullie bezoeken: {meerlandenLijst.map((l, i) => `${i + 1}. ${l}`).join(' → ')}. ReX plant logische grensovergangen en verdeelt de dagen over deze landen.
                        </p>
                        {meerlandenWaarschuwingenLijst.length > 0 && (
                          <ul className="space-y-1.5">
                            {meerlandenWaarschuwingenLijst.map((w) => (
                              <li key={w.id} className="text-[11px] text-amber-950 flex items-start gap-2">
                                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                                <span><strong>{w.titel}:</strong> {w.tekst}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
    
                    <button
                      onClick={handleBevestigBestemming}
                      disabled={!reisStijl || bestemmingBezig || Boolean(landenBlokkade)}
                      className={bevestigKnopClass()}
                    >
                      {bestemmingBezig ? 'Bezig met zoeken…' : <>Bevestig bestemming &rarr;</>}
                    </button>
                  </div>
  );
}
