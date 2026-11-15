'use client';

import React, { useRef, useEffect } from 'react';
import Link from 'next/link';
import { Users, Calendar, Compass, Gauge, Van, Eye } from 'lucide-react';

interface ChatWizardProps {
  berichten: any[];
  rexTypt: boolean;
  gebezigdeTekst: string;
  stap: string;
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  bevestigGezelschap: () => void;
  bevestigDatums: () => void;
  bevestigBestemmingEnSfeer: () => void;
  bevestigTempoAndBudget: () => void;
  kiesVoertuigOptie: (optie: any, label: string) => void;
  voertuigenLaden: boolean;
  intelligenteVoertuigen: any[];
  bevestigVoertuigDetails: () => void;
  genereerVolledigeDagPlanning: () => void;
  displayVertrek: string;
  displayBestemming: string;
}

export default function ChatWizard({
  berichten,
  rexTypt,
  gebezigdeTekst,
  stap,
  profiel,
  setProfiel,
  bevestigGezelschap,
  bevestigDatums,
  bevestigBestemmingEnSfeer,
  bevestigTempoAndBudget,
  kiesVoertuigOptie,
  voertuigenLaden,
  intelligenteVoertuigen,
  bevestigVoertuigDetails,
  genereerVolledigeDagPlanning,
  displayVertrek,
  displayBestemming,
}: ChatWizardProps) {
  const chatEindeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6 print:hidden">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 max-h-[460px] overflow-y-auto">
          {berichten.map((msg: any) => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-sm ${msg.afzender === 'rex' ? 'bg-[#0B7A7B] text-white' : 'bg-[#D6A23A] text-[#0B2735]'}`}>
                {msg.afzender === 'rex' ? '🤖' : profiel.username.charAt(0).toUpperCase()}
              </div>
              <div className={`max-w-[82%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${msg.afzender === 'rex' ? 'bg-[#F4F6F7] text-[#0B2735] rounded-tl-md' : 'bg-[#0B2735] text-white rounded-tr-md'}`}>
                <p>{msg.tekst}</p>
                <span className={`block text-[9px] mt-1 ${msg.afzender === 'rex' ? 'text-gray-400' : 'text-gray-300 text-right'}`}>{msg.tijdstip}</span>
              </div>
            </div>
          ))}

          {rexTypt && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0 shadow-sm">🤖</div>
              <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed">
                <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-4 bg-[#0B7A7B] ml-1 animate-pulse" /></p>
              </div>
            </div>
          )}
          <div ref={chatEindeRef} />
        </div>

        {!rexTypt && stap !== 'intro' && (
          <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5">
            {stap === 'gezelschap' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Wie gaan er mee op reis?</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {['Solo', 'Stel', 'Gezin', 'Vriendengroep'].map((optie) => (
                    <button key={optie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie }))} className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{optie}</button>
                  ))}
                </div>
                <div className="flex items-center gap-4 pt-2">
                  <input type="number" min={1} max={8} value={profiel.aantalPersonen} onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} className="w-24 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none" />
                  <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 cursor-pointer flex-1">
                    <input type="checkbox" checked={profiel.huisdierenMee} onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} className="w-4 h-4 accent-[#0B7A7B]" />
                    <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren mee op reis</span>
                  </label>
                </div>
                <button onClick={bevestigGezelschap} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow">Bevestig gezelschap &rarr;</button>
              </div>
            )}

            {stap === 'datums' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                  <Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Kies jullie reisdatums
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertrekdatum (Van)</label>
                    <input
                      type="date"
                      value={profiel.startDatum}
                      onChange={(e) => {
                        const newStart = e.target.value;
                        setProfiel((p: any) => {
                          let newEnd = p.eindDatum;
                          if (!newEnd || newEnd < newStart) {
                            const d = new Date(newStart);
                            d.setDate(d.getDate() + 7);
                            newEnd = d.toISOString().split('T')[0];
                          }
                          return { ...p, startDatum: newStart, eindDatum: newEnd };
                        });
                      }}
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Terugreisdatum (Tot)</label>
                    <input
                      type="date"
                      value={profiel.eindDatum}
                      min={profiel.startDatum}
                      onChange={(e) => setProfiel((p: any) => ({ ...p, eindDatum: e.target.value }))}
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:border-[#0B7A7B]"
                    />
                  </div>
                </div>
                <div className="bg-[#0B7A7B]/10 p-3 rounded-2xl flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0B7A7B]">Totale reisduur:</span>
                  <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten || 0} nachten</span>
                </div>
                <button onClick={bevestigDatums} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow hover:bg-yellow-500 transition">
                  Datums opslaan &rarr;
                </button>
              </div>
            )}

            {stap === 'bestemming_sfeer' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Compass className="w-5 h-5 text-[#0B7A7B]" /> 3. Vertreklocatie, Bestemming &amp; Must-Sees</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertreklocatie (Stad/Regio)</label>
                    <input type="text" value={profiel.vertrekLocatie} onChange={(e) => setProfiel((p: any) => ({ ...p, vertrekLocatie: e.target.value }))} placeholder="Bijv. Amsterdam of Utrecht" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Eindbestemming / Regio</label>
                    <input type="text" value={profiel.bestemming} onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))} placeholder="Bijv. Italië of Noorwegen" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Specifieke wensen of must-see bezienswaardigheden</label>
                  <input type="text" value={profiel.specifiekeWensen} onChange={(e) => setProfiel((p: any) => ({ ...p, specifiekeWensen: e.target.value }))} placeholder="Bijv. Colosseum, fjorden..." className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Gewenste sferen</span>
                  <div className="flex flex-wrap gap-2">
                    {['Natuur', 'Rust', 'Actief', 'Strand', 'Stad', 'Cultuur'].map((sfeerOptie) => {
                      const actief = profiel.sfeer.includes(sfeerOptie);
                      return (
                        <button key={sfeerOptie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, sfeer: actief ? p.sfeer.filter((s: string) => s !== sfeerOptie) : [...p.sfeer, sfeerOptie] }))} className={`px-4 py-2 rounded-full text-xs font-bold border ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{actief ? `✓ ${sfeerOptie}` : sfeerOptie}</button>
                      );
                    })}
                  </div>
                </div>

                <button onClick={bevestigBestemmingEnSfeer} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Verder naar tempo &amp; budget &rarr;</button>
              </div>
            )}

            {stap === 'tempo_budget' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Reistempo &amp; Budget</h3>
                <input type="range" min={2} max={8} value={profiel.maxRijUrenPerDag} onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenPerDag: Number(e.target.value) }))} className="w-full accent-[#0B7A7B]" />
                <p className="text-xs font-bold text-[#0B7A7B]">Max {profiel.maxRijUrenPerDag} uur rijden per dag</p>
                <div className="grid grid-cols-3 gap-3">
                  {(['Budget', 'Comfort', 'Luxe'] as const).map((niv) => (
                    <button key={niv} type="button" onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: niv }))} className={`py-3 rounded-2xl border text-xs font-extrabold ${profiel.budgetNiveau === niv ? 'bg-[#0B2735] text-white' : 'bg-[#F4F6F7]'}`}>{niv}</button>
                  ))}
                </div>
                <button onClick={bevestigTempoAndBudget} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Naar voertuigselectie &rarr;</button>
              </div>
            )}

            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Kies jouw vervoermiddel</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button type="button" onClick={() => kiesVoertuigOptie('huur_camper', 'Camper huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie A</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Camper huren</p>
                  </button>
                  <button type="button" onClick={() => kiesVoertuigOptie('huur_caravan', 'Caravan huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie B</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Caravan huren</p>
                  </button>
                  <button type="button" onClick={() => kiesVoertuigOptie('eigen_camper', 'Eigen camper')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie C</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Met eigen camper</p>
                  </button>
                  <button type="button" onClick={() => kiesVoertuigOptie('eigen_caravan', 'Eigen caravan')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie D</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Met eigen caravan</p>
                  </button>
                </div>
              </div>
            )}

            {stap === 'voertuig_details' && (
              <div className="space-y-4">
                {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') ? (
                  <>
                    <h3 className="font-extrabold text-base text-[#0B2735]">
                      Beschikbare {profiel.voertuigType === 'huur_caravan' ? 'caravans' : 'campers'} in onze listing
                    </h3>
                    <p className="text-xs text-gray-500">Gematched op basis van jouw sfeer ({profiel.sfeer.join(', ')}) en gezelschap ({profiel.aantalPersonen}p).</p>

                    {voertuigenLaden ? (
                      <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">
                        Actuele voertuigen ophalen uit database...
                      </div>
                    ) : intelligenteVoertuigen.length === 0 ? (
                      <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                        <p className="font-extrabold">Er staan op dit moment nog geen actieve {profiel.voertuigType === 'huur_caravan' ? 'caravans' : 'campers'} in de listing.</p>
                        <p>Je kunt doorgaan met het genereren van je reisplanning.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {intelligenteVoertuigen.map((v) => {
                          const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                          return (
                            <div key={v.id} className={`p-4 rounded-2xl border transition ${isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10' : 'border-gray-200 bg-[#F4F6F7]'}`}>
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="bg-emerald-800 text-white text-[10px] font-black px-2 py-0.5 rounded-full">{v.matchPct}% Match</span>
                                    <p className="font-extrabold text-xs text-[#0B2735]">{v.title}</p>
                                  </div>
                                  <p className="text-[11px] text-gray-600 mt-1">{v.aiReden}</p>
                                  <p className="text-[10px] text-gray-400 mt-0.5">€{v.prijs}/dag • {v.personen} pers. • {v.lengte}m</p>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                  <Link
                                    href={`/voertuigen/${v.id}`}
                                    target="_blank"
                                    className="bg-white px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 hover:bg-gray-50 text-[#0B2735]"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> Bekijk
                                  </Link>
                                  <button type="button" onClick={() => setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: v }))} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${isGekozen ? 'bg-[#0B7A7B] text-white' : 'bg-[#0B2735] text-white'}`}>
                                    {isGekozen ? 'Gekozen ✓' : 'Kies'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="font-extrabold text-base text-[#0B2735]">
                      Specificaties van jullie eigen {profiel.voertuigType === 'eigen_caravan' ? 'caravan & trekauto' : 'camper'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {profiel.voertuigType === 'eigen_caravan' && (
                        <>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Merk &amp; Model Trekauto</label>
                            <input type="text" value={profiel.autoMerkModel} onChange={(e) => setProfiel((p: any) => ({ ...p, autoMerkModel: e.target.value }))} placeholder="Bijv. Volvo XC60" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Max. Trekgewicht (kg)</label>
                            <input type="number" value={profiel.maxTrekgewichtKg} onChange={(e) => setProfiel((p: any) => ({ ...p, maxTrekgewichtKg: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                          </div>
                        </>
                      )}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Totale Lengte (meter)</label>
                        <input type="number" step="0.1" value={profiel.lengteMeter} onChange={(e) => setProfiel((p: any) => ({ ...p, lengteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Hoogte (meter)</label>
                        <input type="number" step="0.1" value={profiel.hoogteMeter} onChange={(e) => setProfiel((p: any) => ({ ...p, hoogteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                      </div>
                    </div>
                  </>
                )}

                <button onClick={bevestigVoertuigDetails} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Genereer AI reisplanning &rarr;</button>
              </div>
            )}

            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735]">Genereer AI-gedreven Dagplanning</h3>
                <p className="text-xs text-gray-600">ReX genereert nu on-the-fly een volledig uniek reisschema van {displayVertrek} naar **{displayBestemming}**.</p>
                <button onClick={genereerVolledigeDagPlanning} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Start AI generatie voor {profiel.totaalNachten || 7} dagen &rarr;</button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-5 sticky top-24">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Live Reisdossier</span>
          <h2 className="text-lg font-extrabold text-[#0B2735]">{displayVertrek} &rarr; {displayBestemming}</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#F4F6F7] p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">Gezelschap</span>
              <span className="font-extrabold text-[#0B2735]">{profiel.gezelschap ? `${profiel.gezelschap} (${profiel.aantalPersonen}p)` : 'Nog in te stellen'} {profiel.huisdierenMee ? '🐾' : ''}</span>
            </div>
            <div className="bg-[#F4F6F7] p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">Periode</span>
              <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten > 0 ? `${profiel.totaalNachten} nachten` : 'Nog in te stellen'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}