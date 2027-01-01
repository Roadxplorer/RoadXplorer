import dynamic from 'next/dynamic';
import { AlertTriangle, Users, Home, PawPrint, Calendar, Globe, Van, Gauge, Route, Star } from 'lucide-react';
import LiveReisOverzicht from '../live-reis-overzicht';
import type { JourneyData } from '../rex-live-journey';
import { maakRouteVoertuigContext } from '@/lib/route-voertuig';
import { WORLD_DESTINATIONS } from './constants';
import { PREMIUM_PANE_CLASS } from './style-utils';
import type { AndereAccommodatieType, CampingStrategie, ReisProfiel } from './types';

const ReXLiveJourney = dynamic(() => import('../rex-live-journey'), { ssr: false });

interface DossierKolomProps {
  toonGeneratieScherm: boolean;
  stabieleJourneyData: JourneyData | null;
  handleJourneyEdit: (section: any) => void;
  generationError?: string | null;
  handleStartGeneratie: () => void | Promise<void>;
  isPlanningGenereren: boolean;
  generatieVoortgang?: string;
  profiel: ReisProfiel;
  displayVertrek: string;
  displayBestemming: string;
  countryImages: Record<string, string>;
  compleetheid: number;
  setReturnToStap: (stap: any) => void;
  setStap: (stap: any) => void;
  campingStrategie: CampingStrategie | undefined;
  andereAccommodaties: AndereAccommodatieType[];
  campingSpecifiekeDagen: number[];
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  overnachtingKort: string;
  /** Laatste controle (stap genereren_klaar): grotere kaart voor overzicht. */
  laatsteControle?: boolean;
}

export default function DossierKolom({
  toonGeneratieScherm,
  stabieleJourneyData,
  handleJourneyEdit,
  generationError,
  handleStartGeneratie,
  isPlanningGenereren,
  generatieVoortgang,
  profiel,
  displayVertrek,
  displayBestemming,
  countryImages,
  compleetheid,
  setReturnToStap,
  setStap,
  campingStrategie,
  andereAccommodaties,
  campingSpecifiekeDagen,
  reisStijl,
  overnachtingKort,
  laatsteControle = false,
}: DossierKolomProps) {
  return (
          <div className={toonGeneratieScherm ? 'relative col-span-full h-full min-h-0 w-full' : 'hidden lg:block lg:col-span-7 space-y-4 lg:sticky lg:top-20'}>
            
            {/* ReX Live Journey - cinematic 3D roadtrip visualisatie */}
            <div className={
              toonGeneratieScherm
                ? 'h-full min-h-0'
                : laatsteControle
                  ? 'h-[860px] sm:h-[920px] lg:h-[920px]'
                  : 'h-[800px] sm:h-[840px] lg:h-[800px]'
            }>
              <ReXLiveJourney
                key={toonGeneratieScherm ? 'generating' : 'preview'}
                data={stabieleJourneyData}
                onEdit={handleJourneyEdit}
                isGenerating={toonGeneratieScherm}
                voertuig={maakRouteVoertuigContext(profiel)}
                voortgangsTekst={toonGeneratieScherm ? generatieVoortgang : undefined}
              />
            </div>
            {generationError && (
              <div className="absolute inset-0 z-[700] flex items-center justify-center bg-[#04151E]/78 backdrop-blur-md p-4">
                <div className="w-full max-w-md rounded-3xl border border-amber-300/30 bg-[#0B2735] p-6 text-center text-white shadow-2xl">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-200">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-black">ReX kon de planning niet afronden</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/75">{generationError}</p>
                  <p className="mt-1.5 text-[11px] text-teal-100/60">Tijdens een storing proberen we het automatisch opnieuw. Je blijft op dit scherm.</p>
                  <button
                    type="button"
                    onClick={() => { void handleStartGeneratie(); }}
                    disabled={isPlanningGenereren}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] font-black text-sm px-6 py-3 disabled:opacity-60 cursor-pointer"
                  >
                    {isPlanningGenereren ? 'ReX probeert het opnieuw�' : 'Opnieuw proberen'}
                  </button>
                </div>
              </div>
            )}
            {false && (
            <div>
              <LiveReisOverzicht
                profiel={profiel}
                displayVertrek={displayVertrek}
                displayBestemming={displayBestemming}
                backgroundImage={countryImages[WORLD_DESTINATIONS.find((d) => d.naam === displayBestemming)?.code || ''] || ''}
                landCode={WORLD_DESTINATIONS.find((d) => d.naam === displayBestemming)?.code || ''}
              />
            </div>
            )}
            {false && (
            <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B] flex items-center gap-1.5">
                    <Home className="w-3 h-3" /> Jouw Reisprofiel
                  </span>
                </div>
                <span className="text-[10px] bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold px-2.5 py-1 rounded-full">Live Overzicht</span>
              </div>
              
              {/* Voortgangsbalk */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-[9px] font-bold text-gray-400 mb-1">
                  <span>Voltooid</span>
                  <span>{compleetheid}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div className="bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A] h-1.5 rounded-full" style={{ width: `${compleetheid}%` }} />
                </div>
              </div>
    
              {/* Dossier kaarten - in logische volgorde */}
              <div className="space-y-2.5">
                {/* 1. Gezelschap */}
                <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                      <Users className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                      <span key={`${profiel.gezelschap}-${profiel.aantalPersonen}-${profiel.aantalKinderen}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                        {profiel.gezelschap || 'Stel'} ({profiel.aantalPersonen || 2} volwassenen{profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kinderen` : ''}) {profiel.huisdierenMee ? <PawPrint className="w-3 h-3 inline" /> : ''}
                        {profiel.gezelschap === 'Persoonlijk' && profiel.voorWie ? ` | Voor: ${profiel.voorWie}` : ''}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('gezelschap'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                </div>
    
                {/* 3. Datums */}
                <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                      <Calendar className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-gray-400 uppercase block">Reisperiode</span>
                      <span key={profiel.startDatum || 'leeg'} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                        {profiel.datumsFlexibel
                          ? `Flexibele data${profiel.totaalNachten > 0 ? ` · circa ${profiel.totaalNachten} nachten` : ' · reisduur nog kiezen'}`
                          : profiel.totaalNachten > 0
                            ? `${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`
                            : 'Nog niet geselecteerd'}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('datums'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                </div>
    
                {/* 2. Bestemming & Landen */}
                <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                      <Globe className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-gray-400 uppercase block">Bestemming &amp; Landen</span>
                      <span key={`${displayVertrek}-${displayBestemming}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                        {displayVertrek || 'Aankomst'} &rarr; {displayBestemming || 'Bestemming'}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('reisstijl'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                </div>
    
                {/* 4. Vervoermiddel */}
                <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                      <Van className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold text-gray-400 uppercase block">Vervoermiddel</span>
                      <span key={profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'leeg'} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                        {reisStijl === 'fly_drive'
                          ? ({
                              huur_camper: 'Camper ter plekke',
                              huur_caravan: 'Caravan ter plekke',
                              huur_auto: 'Auto ter plekke',
                              eigen_camper: 'Eigen camper',
                              eigen_caravan: 'Eigen caravan',
                              eigen_auto: 'Eigen auto',
                            } as Record<string, string>)[profiel.voertuigType || ''] || profiel.voertuigType || 'Nog te kiezen'
                          : profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Nog te kiezen'}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('voertuig_keuze'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                </div>
    
    {/* 5. Reistempo & Budget */}
                <div className={`p-3.5 flex items-center justify-between group ${PREMIUM_PANE_CLASS}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 flex items-center justify-center">
                      <Gauge className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-gray-400 uppercase block">{reisStijl === 'fly_drive' ? 'Reisritme & overnachtingen' : 'Reistempo & overnachtingen'}</span>
                      <div className="space-y-0.5">
                        {!profiel.reistempo && !profiel.reisritme && !profiel.budgetNiveau && !profiel.maxRijUrenHeenreis && !profiel.maxRijUrenOpBestemming && !profiel.hotelOvernachtingen && !profiel.hotelComfortNiveau ? (
                          <div className="font-extrabold text-[#0B2735] text-xs font-sans">Nog te kiezen</div>
                        ) : (
                          <>
                            {profiel.reistempo && (
                              <div className="text-[10px] font-bold text-[#0B4455] font-sans">
                                {({ snel_op_bestemming: 'Snel op bestemming', leuke_tussenstops: 'Leuke tussenstops', reis_is_de_vakantie: 'De reis is de vakantie' } as Record<string, string>)[String(profiel.reistempo)] || String(profiel.reistempo)}
                                {profiel.reistempo === 'reis_is_de_vakantie' ? ` (${({ beide: 'heen + terug', heen: 'alleen heen', terug: 'alleen terug' } as Record<string, string>)[String(profiel.reistempoToepassing || 'beide')] || 'heen + terug'})` : ''}
                              </div>
                            )}
                            <div key={`${profiel.maxRijUrenHeenreis}-${profiel.maxRijUrenOpBestemming}-${campingStrategie}-${profiel.budgetNiveau}-${profiel.hotelComfortNiveau}-${andereAccommodaties.join(',')}-${campingSpecifiekeDagen.join(',')}`} className="font-extrabold text-[#0B2735] text-xs font-sans animate-dossier-in">
                              {reisStijl === 'fly_drive' ? `Vliegtuig | Lokaal: max ${profiel.maxRijUrenOpBestemming}u/dag | ${overnachtingKort}` : `Doorreis: max ${profiel.maxRijUrenHeenreis}u | Lokaal: max ${profiel.maxRijUrenOpBestemming}u | ${overnachtingKort}`}
                            </div>
                            {profiel.reisritme && (
                              <div key={profiel.reisritme} className="text-[10px] font-medium text-gray-500 font-sans animate-dossier-in">{profiel.reisritme}</div>
                            )}
                            {(profiel.sfeer && profiel.sfeer.length > 0) && (
                              <div className="text-[10px] font-medium text-gray-500 font-sans">{profiel.sfeer.join(', ')}</div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('reistempo'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline group-hover:text-[#0B4455] transition">Reistempo wijzigen</button>
                    <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('tempo_budget'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline group-hover:text-[#0B4455] transition">Sfeer &amp; overnachtingen wijzigen</button>
                  </div>
                </div>
                {/* 6. Route-stijl */}
                {profiel.gekozenRouteOptie && (
                  <div className="bg-[#0B7A7B]/10 border border-[#0B7A7B]/30 p-3.5 rounded-2xl flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-xl bg-[#0B7A7B] flex items-center justify-center">
                        <Route className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <span className="text-[9px] font-extrabold text-[#0B7A7B] uppercase block">Route-stijl</span>
                        <span className="font-extrabold text-[#0B2735] text-xs font-sans">{profiel.gekozenRouteOptie}</span>
                      </div>
                    </div>
                    <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('genereren_klaar'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                  </div>
                )}
    
                {/* 7. Specifieke wensen */}
                {(profiel.specifiekeWensen && profiel.specifiekeWensen.trim()) && (
                  <div className="p-3.5 rounded-2xl flex items-center justify-between border border-[#D6A637]/25 bg-gradient-to-br from-white via-white to-[#FFF9EC] shadow-[0_14px_36px_-26px_rgba(11,39,53,0.45)] group">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-xl bg-amber-100 flex items-center justify-center">
                        <Star className="w-3.5 h-3.5 text-amber-600" />
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-gray-400 uppercase block">Specifieke wensen</span>
                        <span className="font-extrabold text-[#0B2735] text-xs truncate max-w-[200px]">{profiel.specifiekeWensen}</span>
                      </div>
                    </div>
                    <button onClick={() => { setReturnToStap('overzicht_afronding'); setStap('tempo_budget'); }} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0 group-hover:text-[#0B4455] transition">Wijzig</button>
                  </div>
                )}
              </div>
            </div>
            )}
          </div>
  );
}
