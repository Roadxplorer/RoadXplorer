'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Users, Calendar, Compass, Gauge, Van, Sparkles, Loader2, Route, AlertCircle } from 'lucide-react';

interface ChatWizardProps {
  berichten: any[];
  setBerichten: React.Dispatch<React.SetStateAction<any[]>>;
  rexTypt: boolean;
  setRexTypt: (val: boolean) => void;
  stap: string;
  setStap: (stap: any) => void;
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  voertuigenLaden: boolean;
  intelligenteVoertuigen: any[];
  genereerVolledigeDagPlanning: () => Promise<void>;
  displayVertrek: string;
  displayBestemming: string;
}

export default function ChatWizard({
  berichten,
  setBerichten,
  rexTypt,
  setRexTypt,
  stap,
  setStap,
  profiel,
  setProfiel,
  voertuigenLaden,
  intelligenteVoertuigen,
  genereerVolledigeDagPlanning,
  displayVertrek,
  displayBestemming,
}: ChatWizardProps) {
  const chatEindeRef = useRef<HTMLDivElement>(null);
  const [gebezigdeTekst, setGebezigdeTekst] = useState('');
  const [isPlanningGenereren, setIsPlanningGenereren] = useState(false);

  const gebruikersNaam = profiel.username && profiel.username.trim() !== '' && profiel.username !== 'Reiziger' ? profiel.username : '';

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      const greeting = gebruikersNaam ? `Welkom ${gebruikersNaam}!` : 'Welkom!';
      startTypeAnimatie(`${greeting} Ik ben ReX, jouw AI-roadtrip-expert. Met wie ga je binnenkort op avontuur?`);
    }
  }, [stap]);

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, afzender, tekst, tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) },
    ]);
  };

  const startTypeAnimatie = (volledigeTekst: string, volgendeStap?: string) => {
    setRexTypt(true);
    setGebezigdeTekst('');
    let index = 0;

    const interval = setInterval(() => {
      index += 1;
      setGebezigdeTekst(volledigeTekst.slice(0, index));

      if (index >= volledigeTekst.length) {
        clearInterval(interval);
        setRexTypt(false);
        setGebezigdeTekst('');
        voegBerichtToe('rex', volledigeTekst);
        if (volgendeStap) setStap(volgendeStap);
      }
    }, 35);
  };

  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    voegBerichtToe('gebruiker', gebruikersTekst);
    startTypeAnimatie(rexAntwoord, volgendeStap);
  };

  const handleBevestigGezelschap = () => {
    const totaalPers = (profiel.aantalPersonen || 2) + (profiel.aantalKinderen || 0);
    reageerLokaal(
      `${profiel.gezelschap || 'Stel'}: ${profiel.aantalPersonen || 2} volw.${profiel.aantalKinderen ? `, ${profiel.aantalKinderen} kind.` : ''}${profiel.huisdierenMee ? ' 🐾' : ''}`,
      `Top! ${totaalPers} personen aan boord. Welke reisdatums willen jullie aanhouden?`,
      'datums'
    );
  };

  const handleBevestigDatums = () => {
    reageerLokaal(`Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`, `Prachtige periode. Waar gaat de reis naartoe?`, 'bestemming_sfeer');
  };

  const handleBevestigBestemming = () => {
    reageerLokaal(`Naar ${profiel.bestemming} vanuit ${profiel.vertrekLocatie}`, `Geweldige keuze! Wat is jullie reistempo en dagbudget?`, 'tempo_budget');
  };

  const handleBevestigTempoBudget = () => {
    const rijHeen = profiel.maxRijUrenHeenreis || 6;
    const rijLokaal = profiel.maxRijUrenOpBestemming || 2;
    reageerLokaal(`Heenreis max ${rijHeen}u/dag, op locatie max ${rijLokaal}u/dag`, `Helder. Kies jullie vervoermiddel voor onderweg.`, 'voertuig_keuze');
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    setProfiel((p: any) => ({ ...p, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    reageerLokaal(label, `Voertuig genoteerd. Configureer hieronder de specificaties en bekijk de geschikte modellen.`, 'voertuig_details');
  };

  const handleBevestigVoertuigDetails = () => {
    const slotTekst = gebruikersNaam ? ` Uitstekend, ${gebruikersNaam}!` : ' Uitstekend!';
    reageerLokaal(`Voertuig ingesteld.`, `${slotTekst} Ik heb op basis van jullie gezelschap en wensen 4 unieke route-stijlen voorbereid. Kies welke stijl jullie aanspreekt:`, 'route_voorstellen');
  };

  const handleKiesRouteOptie = (optieNaam: string) => {
    setProfiel((p: any) => ({ ...p, gekozenRouteOptie: optieNaam }));
    reageerLokaal(optieNaam, `Fantastische keuze! Ik ga nu de complete high-end dagplanning genereren volgens de ${optieNaam}. Klik hieronder om te starten!`, 'genereren_klaar');
  };

  const handleStartGeneratie = async () => {
    setIsPlanningGenereren(true);
    try {
      await genereerVolledigeDagPlanning();
    } finally {
      setIsPlanningGenereren(false);
    }
  };

  const totaalReizigers = (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6 print:hidden">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 max-h-[460px] overflow-y-auto">
          {berichten.map((msg: any) => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-sm ${msg.afzender === 'rex' ? 'bg-[#0B7A7B] text-white' : 'bg-[#D6A23A] text-[#0B2735]'}`}>
                {msg.afzender === 'rex' ? '🤖' : (gebruikersNaam ? gebruikersNaam.charAt(0).toUpperCase() : 'U')}
              </div>
              <div className={`max-w-[82%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${msg.afzender === 'rex' ? 'bg-[#F4F6F7] text-[#0B2735] rounded-tl-md' : 'bg-[#0B2735] text-white rounded-tr-md'}`}>
                <p>{msg.tekst}</p>
              </div>
            </div>
          ))}
          {rexTypt && gebezigdeTekst && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0">🤖</div>
              <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm">
                <p>{gebezigdeTekst}<span className="inline-block w-1.5 h-3.5 bg-[#0B7A7B] ml-1 animate-pulse"></span></p>
              </div>
            </div>
          )}
          <div ref={chatEindeRef} />
        </div>

        {!rexTypt && stap !== 'intro' && (
          <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5">
            
            {stap === 'gezelschap' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Gezelschap &amp; Samenstelling</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {['Solo', 'Stel', 'Gezin', 'Vriendengroep'].map((optie) => (
                    <button key={optie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie }))} className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{optie}</button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal volwassenen</label>
                    <input type="number" min={1} max={8} value={profiel.aantalPersonen || 2} onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" />
                  </div>
                  <div className="bg-[#F4F6F7] p-3.5 rounded-2xl border border-gray-200">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Aantal kinderen</label>
                    <input type="number" min={0} max={6} value={profiel.aantalKinderen || 0} onChange={(e) => setProfiel((p: any) => ({ ...p, aantalKinderen: Number(e.target.value) || 0 }))} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none" />
                  </div>
                </div>

                <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 cursor-pointer">
                  <input type="checkbox" checked={profiel.huisdierenMee} onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} className="w-4 h-4 accent-[#0B7A7B]" />
                  <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren gaan gezellig mee</span>
                </label>

                <button onClick={handleBevestigGezelschap} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Bevestig gezelschap &rarr;</button>
              </div>
            )}

            {stap === 'datums' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Datums</h3>
                <div className="grid grid-cols-2 gap-4">
                  <input type="date" value={profiel.startDatum} onChange={(e) => setProfiel((p: any) => ({ ...p, startDatum: e.target.value }))} className="bg-[#F4F6F7] border rounded-2xl px-4 py-3 text-xs font-bold" />
                  <input type="date" value={profiel.eindDatum} min={profiel.startDatum} onChange={(e) => setProfiel((p: any) => ({ ...p, eindDatum: e.target.value }))} className="bg-[#F4F6F7] border rounded-2xl px-4 py-3 text-xs font-bold" />
                </div>
                <button onClick={handleBevestigDatums} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Bevestig datums &rarr;</button>
              </div>
            )}

            {stap === 'bestemming_sfeer' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Compass className="w-5 h-5 text-[#0B7A7B]" /> 3. Bestemming &amp; Sfeer</h3>
                <input type="text" value={profiel.vertrekLocatie} onChange={(e) => setProfiel((p: any) => ({ ...p, vertrekLocatie: e.target.value }))} placeholder="Vertreklocatie" className="w-full bg-[#F4F6F7] border rounded-2xl px-4 py-2.5 text-xs font-bold" />
                <input type="text" value={profiel.bestemming} onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))} placeholder="Bestemming" className="w-full bg-[#F4F6F7] border rounded-2xl px-4 py-2.5 text-xs font-bold" />
                <button onClick={handleBevestigBestemming} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Verder &rarr;</button>
              </div>
            )}

            {stap === 'tempo_budget' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                  <Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Reistempo &amp; Rijafstanden
                </h3>
                
                <div className="space-y-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 block">🚗 Max rij-uren per dag <strong>naar de bestemming toe</strong> (heenreis)</label>
                    <input type="range" min={4} max={9} value={profiel.maxRijUrenHeenreis || 6} onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenHeenreis: Number(e.target.value) }))} className="w-full accent-[#0B7A7B]" />
                    <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenHeenreis || 6} uur per dag rijden tijdens de reis ernaartoe</p>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-gray-200">
                    <label className="text-xs font-bold text-gray-700 block">⛺ Max rij-uren per dag <strong>eenmaal op bestemming</strong></label>
                    <input type="range" min={1} max={5} value={profiel.maxRijUrenOpBestemming || 2} onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenOpBestemming: Number(e.target.value) }))} className="w-full accent-[#0B7A7B]" />
                    <p className="text-xs font-extrabold text-[#0B7A7B]">Max {profiel.maxRijUrenOpBestemming || 2} uur per dag op locatie</p>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="text-xs font-bold text-gray-600 block">Kies jullie dagbudget (campings &amp; uitgaven)</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { niveau: 'Budget', prijs: '€45 - €75 p.d.', desc: 'Eenvoudige campings' },
                      { niveau: 'Comfort', prijs: '€90 - €150 p.d.', desc: 'Goede campings' },
                      { niveau: 'Luxe', prijs: '€180+ p.d.', desc: 'Luxe plekken &amp; culinair' },
                    ].map((item) => (
                      <button 
                        key={item.niveau} 
                        type="button" 
                        onClick={() => setProfiel((p: any) => ({ ...p, budgetNiveau: item.niveau }))} 
                        className={`p-3 rounded-2xl border text-left transition ${profiel.budgetNiveau === item.niveau ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <p className="font-extrabold text-xs">{item.niveau}</p>
                        <p className={`text-[11px] font-bold mt-0.5 ${profiel.budgetNiveau === item.niveau ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>{item.prijs}</p>
                        <p className={`text-[10px] mt-1 ${profiel.budgetNiveau === item.niveau ? 'text-gray-300' : 'text-gray-500'}`}>{item.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <button onClick={handleBevestigTempoBudget} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Bevestig tempo &amp; budget &rarr;</button>
              </div>
            )}

            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B7A7B]">
                  <Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Kies jullie vervoermiddel
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'huur_camper', titel: 'Camper huren', sub: 'Luxe huurcampers met volledige uitrusting' },
                    { id: 'huur_caravan', titel: 'Caravan huren', sub: 'Comfortabele huurcaravans voor onderweg' },
                    { id: 'eigen_camper', titel: 'Eigen camper', sub: 'Reizen met je eigen vertrouwde camper' },
                    { id: 'eigen_caravan', titel: 'Eigen caravan', sub: 'Op pad met je eigen caravan achter de auto' },
                  ].map((v) => {
                    const isGekozen = profiel.voertuigType === v.id;
                    return (
                      <button 
                        key={v.id} 
                        type="button" 
                        onClick={() => handleKiesVoertuig(v.id, v.titel)} 
                        className={`p-4 rounded-2xl border text-left transition ${isGekozen ? 'bg-[#0B2735] text-white border-[#0B7A7B] shadow-md' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                      >
                        <span className={`text-[9px] font-extrabold uppercase tracking-wider ${isGekozen ? 'text-[#D6A23A]' : 'text-[#0B7A7B]'}`}>Selectie</span>
                        <p className="font-extrabold text-sm mt-0.5">{v.titel}</p>
                        <p className={`text-[11px] mt-1 ${isGekozen ? 'text-gray-300' : 'text-gray-500'}`}>{v.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {stap === 'voertuig_details' && (
              <div className="space-y-4">
                {(profiel.voertuigType === 'huur_camper' || profiel.voertuigType === 'huur_caravan') ? (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-base text-[#0B2735]">Beschikbare voertuigen</h3>
                      <span className="text-[11px] bg-teal-50 text-[#0B7A7B] font-bold px-3 py-1 rounded-full border border-teal-200">
                        👥 Gezelschap: {totaalReizigers} pers.
                      </span>
                    </div>

                    {voertuigenLaden ? (
                      <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">Voertuigen ophalen...</div>
                    ) : intelligenteVoertuigen.length === 0 ? (
                      <div className="p-5 bg-amber-50 rounded-2xl text-xs text-amber-900">Geen actieve voertuigen gevonden. Je kunt direct doorgaan.</div>
                    ) : (
                      <div className="space-y-3">
                        {intelligenteVoertuigen.map((v) => {
                          const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
                          const isTeKlein = v.personen < totaalReizigers;

                          return (
                            <div key={v.id} className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${isGekozen ? 'border-[#0B7A7B] bg-[#0B7A7B]/10 shadow-sm' : 'border-gray-200 bg-[#F4F6F7]'}`}>
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={v.foto || '/homepage background.webp'}
                                  alt={v.title}
                                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="font-extrabold text-xs sm:text-sm text-[#0B2735] truncate">{v.title}</p>
                                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                                      {v.matchPct}% match
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-gray-500 mt-0.5">€{v.prijs}/dag • {v.personen} pers. max • {v.lengte}m</p>
                                  
                                  {isTeKlein && (
                                    <p className="text-[10px] text-rose-600 font-extrabold flex items-center gap-1 mt-1">
                                      <AlertCircle className="w-3 h-3" /> Let op: geschikt voor max {v.personen} pers. (jullie zijn met {totaalReizigers})
                                    </p>
                                  )}
                                </div>
                              </div>
                              <button 
                                type="button" 
                                onClick={() => setProfiel((p: any) => ({ ...p, gekozenHuurVoertuig: v }))} 
                                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition shrink-0 ${isGekozen ? 'bg-[#0B7A7B] text-white shadow' : 'bg-[#0B2735] text-white hover:bg-[#0B7A7B]'}`}
                              >
                                {isGekozen ? 'Gekozen ✓' : 'Kies'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Totale Lengte (meter)</label>
                      <input type="number" step="0.1" value={profiel.lengteMeter} onChange={(e) => setProfiel((p: any) => ({ ...p, lengteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Hoogte (meter)</label>
                      <input type="number" step="0.1" value={profiel.hoogteMeter} onChange={(e) => setProfiel((p: any) => ({ ...p, hoogteMeter: Number(e.target.value) }))} className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 font-bold outline-none" />
                    </div>
                  </div>
                )}
                <button onClick={handleBevestigVoertuigDetails} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition">Kies route-opties &rarr;</button>
              </div>
            )}

            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                  <Route className="w-5 h-5 text-[#0B7A7B]" /> Kies jullie favoriete Route-Stijl
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { naam: 'Optie 1: De Comfortabele / Directe Route', desc: 'Minimale stijgingen, brede hoofdwegen, ontspannen rijden met caravan of grote camper.' },
                    { naam: 'Optie 2: De Natuur & Scenic Route', desc: 'Binnendoorroutes langs adembenemende landschappen en natuurgebieden.' },
                    { naam: 'Optie 3: De Kindvriendelijke / Thematische Route', desc: 'Korte rijafstanden, veel afwisseling en kindvriendelijke stopovers.' },
                    { naam: 'Optie 4: De Ontdekkers-Route', desc: 'Alternatieve routes langs minder bekende, unieke plekken.' }
                  ].map((opt) => (
                    <button 
                      key={opt.naam} 
                      type="button" 
                      onClick={() => handleKiesRouteOptie(opt.naam)}
                      className={`p-4 rounded-2xl border text-left transition ${profiel.gekozenRouteOptie === opt.naam ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735] hover:border-[#0B7A7B]'}`}
                    >
                      <p className="font-extrabold text-xs">{opt.naam}</p>
                      <p className={`text-[11px] mt-1 ${profiel.gekozenRouteOptie === opt.naam ? 'text-gray-300' : 'text-gray-500'}`}>{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stap === 'genereren_klaar' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0B7A7B]" /> Klaar om de planning te genereren
                </h3>
                <p className="text-xs text-gray-600">Gekozen stijl: <strong>{profiel.gekozenRouteOptie}</strong></p>
                <button
                  onClick={handleStartGeneratie}
                  disabled={isPlanningGenereren}
                  className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow flex items-center justify-center gap-2"
                >
                  {isPlanningGenereren ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Genereer complete AI-reisplanning &rarr;</span>}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-5 sticky top-24">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Jouw Reisdossier</span>
            <span className="text-[10px] bg-[#0B7A7B]/10 text-[#0B7A7B] font-extrabold px-2.5 py-1 rounded-full">Live Overzicht</span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="bg-[#F4F6F7] p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Route</span>
                <span className="font-extrabold text-[#0B2735]">{displayVertrek || 'Start'} &rarr; {displayBestemming || 'Bestemming'}</span>
              </div>
              <button onClick={() => setStap('bestemming_sfeer')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F4F6F7] p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Gezelschap</span>
                <span className="font-extrabold text-[#0B2735]">
                  {profiel.gezelschap || 'Stel'} ({profiel.aantalPersonen || 2} volw. {profiel.aantalKinderen ? `+ ${profiel.aantalKinderen} kind.` : ''}) {profiel.huisdierenMee ? '🐾' : ''}
                </span>
              </div>
              <button onClick={() => setStap('gezelschap')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F4F6F7] p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Periode</span>
                <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten > 0 ? `${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)` : 'Nog niet geselecteerd'}</span>
              </div>
              <button onClick={() => setStap('datums')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F4F6F7] p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Tempo &amp; Budget</span>
                <span className="font-extrabold text-[#0B2735]">Heen: max {profiel.maxRijUrenHeenreis || 6}u • Lokaal: max {profiel.maxRijUrenOpBestemming || 2}u • {profiel.budgetNiveau || 'Comfort'}</span>
              </div>
              <button onClick={() => setStap('tempo_budget')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            <div className="bg-[#F4F6F7] p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[9px] font-bold text-gray-400 uppercase block">Vervoermiddel</span>
                <span className="font-extrabold text-[#0B2735]">{profiel.gekozenHuurVoertuig?.title || profiel.voertuigType || 'Nog te kiezen'}</span>
              </div>
              <button onClick={() => setStap('voertuig_keuze')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
            </div>

            {profiel.gekozenRouteOptie && (
              <div className="bg-[#0B7A7B]/10 border border-[#0B7A7B]/30 p-3.5 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[9px] font-extrabold text-[#0B7A7B] uppercase block">Gekozen Route-Stijl</span>
                  <span className="font-extrabold text-[#0B2735] text-[11px]">{profiel.gekozenRouteOptie}</span>
                </div>
                <button onClick={() => setStap('route_voorstellen')} className="text-[11px] font-bold text-[#0B7A7B] hover:underline shrink-0">Wijzig</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}