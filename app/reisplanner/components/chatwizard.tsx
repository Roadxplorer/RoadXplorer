'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Users, Calendar, Compass, Gauge, Van, Sparkles, ExternalLink, Loader2, Route } from 'lucide-react';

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

function kiesVariatie(opties: string[]): string {
  return opties[Math.floor(Math.random() * opties.length)];
}

function bepaalSeizoen(datumStr: string): string {
  if (!datumStr) return '';
  const maand = new Date(datumStr).getMonth() + 1;
  if (maand >= 3 && maand <= 5) return 'in het voorjaar';
  if (maand >= 6 && maand <= 8) return 'midden in de zomer';
  if (maand >= 9 && maand <= 11) return 'in het najaar';
  return 'in de winter';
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

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      const naam = profiel.username || 'Reiziger';
      const introOpties = [
        `Welkom ${naam}! Ik ben ReX, jouw AI-roadtrip-expert. Klaar om samen een prachtige route vol verborgen parels uit te stippelen? Met wie ga je op avontuur, ${naam}?`,
        `Hoi ${naam}! Wat fantastisch dat je een reis komt plannen. Ik zorg voor de mooiste routes en geverifieerde campings. Met wie stap jij binnenkort in de camper, ${naam}?`,
      ];
      startTypeAnimatie(kiesVariatie(introOpties));
    }
  }, [stap]);

  const voegBerichtToe = (afzender: 'rex' | 'gebruiker', tekst: string) => {
    setBerichten((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        afzender,
        tekst,
        tijdstip: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
      },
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
    const typeGezelschap = profiel.gezelschap || 'Stel';
    const naam = profiel.username || 'Reiziger';
    if (!profiel.gezelschap) setProfiel((p: any) => ({ ...p, gezelschap: typeGezelschap }));
    const tekst = `${typeGezelschap} (${profiel.aantalPersonen} personen)${profiel.huisdierenMee ? ', inclusief huisdieren 🐾' : ''}`;
    reageerLokaal(tekst, `Top ${naam}! Welke reisdatums wil je aanhouden?`, 'datums');
  };

  const handleBevestigDatums = () => {
    if (!profiel.startDatum || !profiel.eindDatum || profiel.totaalNachten <= 0) {
      alert('Selecteer zowel een geldige vertrekdatum als terugreisdatum.');
      return;
    }
    const nachten = profiel.totaalNachten;
    const naam = profiel.username || 'Reiziger';
    const tekst = `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${nachten} nachten)`;
    reageerLokaal(tekst, `Prachtige periode! Waar gaat de reis naartoe, ${naam}?`, 'bestemming_sfeer');
  };

  const handleBevestigBestemming = () => {
    const vertrek = profiel.vertrekLocatie.trim() || 'Utrecht';
    const dest = profiel.bestemming.trim() || 'Italië';
    const naam = profiel.username || 'Reiziger';
    setProfiel((p: any) => ({ ...p, vertrekLocatie: vertrek, bestemming: dest }));
    const tekst = `Vanuit ${vertrek} naar ${dest}.`;
    reageerLokaal(tekst, `Geweldige bestemming, ${naam}! Wat is jullie reistempo en budgetniveau?`, 'tempo_budget');
  };

  const handleBevestigTempoBudget = () => {
    const naam = profiel.username || 'Reiziger';
    const tekst = `Max ${profiel.maxRijUrenPerDag}u rijden/dag, budget: ${profiel.budgetNiveau}`;
    reageerLokaal(tekst, `Helder ${naam}! Kies jullie vervoermiddel.`, 'voertuig_keuze');
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    setProfiel((p: any) => ({ ...p, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    reageerLokaal(label, `Voertuig genoteerd! Configureer de specificaties.`, 'voertuig_details');
  };

  const handleBevestigVoertuigDetails = () => {
    const naam = profiel.username || 'Reiziger';
    reageerLokaal(`Voertuig ingesteld.`, `Uitstekend ${naam}! Ik heb op basis van jullie wensen 4 unieke route-opties voorbereid. Kies welke route-stijl jullie aanspreekt[cite: 3]:`, 'route_voorstellen');
  };

  const handleKiesRouteOptie = (optieNaam: string) => {
    setProfiel((p: any) => ({ ...p, gekozenRouteOptie: optieNaam }));
    reageerLokaal(optieNaam, `Fantastische keuze, ${profiel.username}! Ik ga nu de complete high-end dagplanning genereren volgens de ${optieNaam}. Klik hieronder om te starten!`, 'genereren_klaar');
  };

  const handleStartGeneratie = async () => {
    setIsPlanningGenereren(true);
    try {
      await genereerVolledigeDagPlanning();
    } finally {
      setIsPlanningGenereren(false);
    }
  };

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
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Gezelschap</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {['Solo', 'Stel', 'Gezin', 'Vriendengroep'].map((optie) => (
                    <button key={optie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie }))} className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{optie}</button>
                  ))}
                </div>
                <div className="flex items-center gap-4 pt-2">
                  <input type="number" min={1} max={8} value={profiel.aantalPersonen} onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} className="w-24 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none" />
                  <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 cursor-pointer flex-1">
                    <input type="checkbox" checked={profiel.huisdierenMee} onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} className="w-4 h-4 accent-[#0B7A7B]" />
                    <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren gaan mee</span>
                  </label>
                </div>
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
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Gauge className="w-5 h-5 text-[#0B7A7B]" /> 4. Reistempo &amp; Budget</h3>
                <input type="range" min={2} max={8} value={profiel.maxRijUrenPerDag} onChange={(e) => setProfiel((p: any) => ({ ...p, maxRijUrenPerDag: Number(e.target.value) }))} className="w-full accent-[#0B7A7B]" />
                <p className="text-xs font-bold text-[#0B7A7B]">Max {profiel.maxRijUrenPerDag} uur rijden/dag</p>
                <button onClick={handleBevestigTempoBudget} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Verder &rarr;</button>
              </div>
            )}

            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Vervoermiddel</h3>
                <div className="grid grid-cols-2 gap-3">
                  {['huur_camper', 'huur_caravan', 'eigen_camper', 'eigen_caravan'].map((v) => (
                    <button key={v} type="button" onClick={() => handleKiesVoertuig(v, v)} className="p-4 rounded-2xl border bg-[#F4F6F7] text-left font-extrabold text-xs">{v}</button>
                  ))}
                </div>
              </div>
            )}

            {stap === 'voertuig_details' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735]">Voertuigspecificaties</h3>
                <button onClick={handleBevestigVoertuigDetails} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow">Kies route-opties &rarr;</button>
              </div>
            )}

            {/* DE 4 ROUTE OPTIES UIT DE WIZARD */}
            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                  <Route className="w-5 h-5 text-[#0B7A7B]" /> Kies jullie favoriete Route-Stijl
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { naam: 'Optie 1: De Comfortabele / Directe Route', desc: 'Minimale stijgingen, brede hoofdwegen, ontspannen rijden met caravan of grote camper[cite: 3].' },
                    { naam: 'Optie 2: De Natuur & Scenic Route', desc: 'Binnendoorroutes langs adembenemende landschappen en natuurgebieden[cite: 3].' },
                    { naam: 'Optie 3: De Kindvriendelijke / Thematische Route', desc: 'Korte rijafstanden, veel afwisseling en kindvriendelijke stopovers[cite: 3].' },
                    { naam: 'Optie 4: De Ontdekkers-Route', desc: 'Alternatieve routes langs minder bekende, unieke plekken[cite: 3].' }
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
        <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-4">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Jouw Reisdossier</span>
          <h2 className="text-lg font-extrabold text-[#0B2735]">{displayVertrek} &rarr; {displayBestemming}</h2>
          {profiel.gekozenRouteOptie && (
            <div className="bg-[#0B7A7B]/10 p-3 rounded-2xl text-xs font-bold text-[#0B7A7B]">
              Stijl: {profiel.gekozenRouteOptie}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}