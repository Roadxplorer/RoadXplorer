'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Users, Calendar, Compass, Gauge, Van, Sparkles, ExternalLink, Loader2 } from 'lucide-react';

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

  useEffect(() => {
    chatEindeRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [berichten, gebezigdeTekst, stap]);

  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      const fetchIntro = async () => {
        setRexTypt(true);
        try {
          const res = await fetch('/api/rex', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              actie: 'chat_antwoord',
              profiel,
              gebruikersInput: 'Start het avontuur',
              huidigeStap: 'intro',
            }),
          });
          const data = await res.json();
          setRexTypt(false);
          const introTekst = (data.success && data.antwoord) 
            ? data.antwoord 
            : `Welkom ${profiel.username}! Ik ben ReX, jouw persoonlijke AI-reisplanner. Samen stippelen we een onvergetelijke roadtrip uit. Met wie ga je op pad?`;
          startTypeAnimatie(introTekst);
        } catch (e) {
          setRexTypt(false);
          startTypeAnimatie(`Hoi ${profiel.username}! Ik ben ReX, jouw persoonlijke roadtrip-expert. Met wie gaan jullie op avontuur?`);
        }
      };
      fetchIntro();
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
    }, 15);
  };

  const vraagRexOmReactie = async (gebruikersTekst: string, huidigeStap: string, volgendeStap?: string) => {
    voegBerichtToe('gebruiker', gebruikersTekst);
    setRexTypt(true);

    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'chat_antwoord',
          profiel,
          gebruikersInput: gebruikersTekst,
          huidigeStap,
        }),
      });
      const data = await res.json();
      setRexTypt(false);

      if (!data.success) {
        console.warn('API waarschuwing:', data.fout);
      }

      const antwoordTekst = (data.success && data.antwoord) 
        ? data.antwoord 
        : `Genoteerd, ${profiel.username}! (${gebruikersTekst}). Laten we de volgende stap invullen.`;
      
      startTypeAnimatie(antwoordTekst, volgendeStap);
    } catch (e) {
      setRexTypt(false);
      startTypeAnimatie(`Genoteerd, ${profiel.username}! We gaan door naar de volgende stap.`, volgendeStap);
    }
  };

  const handleBevestigGezelschap = () => {
    if (!profiel.gezelschap) setProfiel((p: any) => ({ ...p, gezelschap: 'Stel' }));
    const tekst = `${profiel.gezelschap || 'Stel'} (${profiel.aantalPersonen} personen)${profiel.huisdierenMee ? ', inclusief huisdieren 🐾' : ''}`;
    vraagRexOmReactie(tekst, 'gezelschap', 'datums');
  };

  const handleBevestigDatums = () => {
    if (!profiel.startDatum || !profiel.eindDatum || profiel.totaalNachten <= 0) {
      alert('Selecteer zowel een geldige vertrekdatum als terugreisdatum.');
      return;
    }
    const tekst = `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${profiel.totaalNachten} nachten)`;
    vraagRexOmReactie(tekst, 'datums', 'bestemming_sfeer');
  };

  const handleBevestigBestemming = () => {
    const vertrek = profiel.vertrekLocatie.trim() || 'Utrecht';
    const dest = profiel.bestemming.trim() || 'Italië';
    setProfiel((p: any) => ({ ...p, vertrekLocatie: vertrek, bestemming: dest }));
    const tekst = `Vanuit ${vertrek} naar ${dest}. Sfeer: ${profiel.sfeer.join(', ') || 'Natuur & Rust'}. Wensen: ${profiel.specifiekeWensen || 'Geen'}`;
    vraagRexOmReactie(tekst, 'bestemming_sfeer', 'tempo_budget');
  };

  const handleBevestigTempoBudget = () => {
    const tekst = `Max ${profiel.maxRijUrenPerDag} uur rijden per dag, budgetniveau: ${profiel.budgetNiveau}`;
    vraagRexOmReactie(tekst, 'tempo_budget', 'voertuig_keuze');
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    setProfiel((p: any) => ({ ...p, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    vraagRexOmReactie(label, 'voertuig_keuze', 'voertuig_details');
  };

  const handleBevestigVoertuigDetails = () => {
    const voertuigNaam = profiel.gekozenHuurVoertuig?.title || 'Eigen voertuig';
    vraagRexOmReactie(`Voertuig geselecteerd: ${voertuigNaam}`, 'voertuig_details', 'route_voorstellen');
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
                <span className={`block text-[9px] mt-1 ${msg.afzender === 'rex' ? 'text-gray-400' : 'text-gray-300 text-right'}`}>{msg.tijdstip}</span>
              </div>
            </div>
          ))}

          {rexTypt && gebezigdeTekst && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0 shadow-sm">🤖</div>
              <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm">
                <p>
                  {gebezigdeTekst}
                  <span className="inline-block w-1.5 h-3.5 bg-[#0B7A7B] ml-1 animate-pulse"></span>
                </p>
              </div>
            </div>
          )}

          {rexTypt && !gebezigdeTekst && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-sm shrink-0 shadow-sm">🤖</div>
              <div className="max-w-[82%] bg-[#F4F6F7] text-[#0B2735] rounded-3xl rounded-tl-md px-4 py-3 text-xs sm:text-sm leading-relaxed">
                <p className="animate-pulse">ReX typt een persoonlijk bericht...</p>
              </div>
            </div>
          )}
          <div ref={chatEindeRef} />
        </div>

        {!rexTypt && stap !== 'intro' && (
          <div className="bg-white rounded-3xl border-2 border-[#0B7A7B]/30 shadow-xl p-6 space-y-5">
            {stap === 'gezelschap' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Users className="w-5 h-5 text-[#0B7A7B]" /> 1. Met wie reist {profiel.username} mee?</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {['Solo', 'Stel', 'Gezin', 'Vriendengroep'].map((optie) => (
                    <button key={optie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, gezelschap: optie }))} className={`p-3 rounded-2xl border text-xs font-bold transition text-left ${profiel.gezelschap === optie ? 'bg-[#0B2735] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{optie}</button>
                  ))}
                </div>
                <div className="flex items-center gap-4 pt-2">
                  <input type="number" min={1} max={8} value={profiel.aantalPersonen} onChange={(e) => setProfiel((p: any) => ({ ...p, aantalPersonen: Number(e.target.value) || 1 }))} className="w-24 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-bold outline-none" />
                  <label className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 cursor-pointer flex-1">
                    <input type="checkbox" checked={profiel.huisdierenMee} onChange={(e) => setProfiel((p: any) => ({ ...p, huisdierenMee: e.target.checked }))} className="w-4 h-4 accent-[#0B7A7B]" />
                    <span className="text-xs font-bold text-[#0B2735]">🐾 Huisdieren gaan gezellig mee</span>
                  </label>
                </div>
                <button onClick={handleBevestigGezelschap} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow hover:bg-yellow-500 transition">Bevestig reisgezelschap &rarr;</button>
              </div>
            )}

            {stap === 'datums' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]">
                  <Calendar className="w-5 h-5 text-[#0B7A7B]" /> 2. Wanneer plannen we de reis?
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertrekdatum (Van)</label>
                    <input
                      type="date"
                      value={profiel.startDatum}
                      onChange={(e) => setProfiel((p: any) => ({ ...p, startDatum: e.target.value }))}
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] shadow-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Terugreisdatum (Tot)</label>
                    <input
                      type="date"
                      value={profiel.eindDatum}
                      min={profiel.startDatum}
                      onChange={(e) => setProfiel((p: any) => ({ ...p, eindDatum: e.target.value }))}
                      className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-3 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B] shadow-sm"
                    />
                  </div>
                </div>
                <div className="bg-[#0B7A7B]/10 p-3.5 rounded-2xl flex items-center justify-between text-xs border border-[#0B7A7B]/20">
                  <span className="font-bold text-[#0B7A7B]">Totale reisduur:</span>
                  <span className="font-extrabold text-[#0B2735]">{profiel.totaalNachten > 0 ? `${profiel.totaalNachten} nachten` : 'Nog selecteren'}</span>
                </div>
                <button 
                  onClick={handleBevestigDatums} 
                  disabled={!profiel.startDatum || !profiel.eindDatum || profiel.totaalNachten <= 0}
                  className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs sm:text-sm shadow hover:bg-yellow-500 transition disabled:opacity-50"
                >
                  Datums bevestigen &rarr;
                </button>
              </div>
            )}

            {stap === 'bestemming_sfeer' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Compass className="w-5 h-5 text-[#0B7A7B]" /> 3. Waar gaat de reis naartoe &amp; wat is jullie stijl?</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vertreklocatie</label>
                    <input type="text" value={profiel.vertrekLocatie} onChange={(e) => setProfiel((p: any) => ({ ...p, vertrekLocatie: e.target.value }))} placeholder="Bijv. Utrecht" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Eindbestemming / Regio</label>
                    <input type="text" value={profiel.bestemming} onChange={(e) => setProfiel((p: any) => ({ ...p, bestemming: e.target.value }))} placeholder="Bijv. Italië" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Persoonlijke wensen of must-sees</label>
                  <input type="text" value={profiel.specifiekeWensen} onChange={(e) => setProfiel((p: any) => ({ ...p, specifiekeWensen: e.target.value }))} placeholder="Bijv. Alle grote highlights, lokale wijnhuizen..." className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Gewenste reissferen</span>
                  <div className="flex flex-wrap gap-2">
                    {['Natuur', 'Rust', 'Actief', 'Strand', 'Stad', 'Cultuur', 'Culinair'].map((sfeerOptie) => {
                      const actief = profiel.sfeer.includes(sfeerOptie);
                      return (
                        <button key={sfeerOptie} type="button" onClick={() => setProfiel((p: any) => ({ ...p, sfeer: actief ? p.sfeer.filter((s: string) => s !== sfeerOptie) : [...p.sfeer, sfeerOptie] }))} className={`px-4 py-2 rounded-full text-xs font-bold border ${actief ? 'bg-[#0B7A7B] text-white border-[#0B7A7B]' : 'bg-[#F4F6F7] text-[#0B2735]'}`}>{actief ? `✓ ${sfeerOptie}` : sfeerOptie}</button>
                      );
                    })}
                  </div>
                </div>

                <button onClick={handleBevestigBestemming} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition">Verder naar tempo &amp; budget &rarr;</button>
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
                <button onClick={handleBevestigTempoBudget} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition">Naar voertuigselectie &rarr;</button>
              </div>
            )}

            {stap === 'voertuig_keuze' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-[#0B2735]"><Van className="w-5 h-5 text-[#0B7A7B]" /> 5. Kies jullie vervoermiddel</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button type="button" onClick={() => handleKiesVoertuig('huur_camper', 'Camper huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie A</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Camper huren</p>
                  </button>
                  <button type="button" onClick={() => handleKiesVoertuig('huur_caravan', 'Caravan huren')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie B</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Caravan huren</p>
                  </button>
                  <button type="button" onClick={() => handleKiesVoertuig('eigen_camper', 'Eigen camper')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
                    <span className="text-[10px] font-extrabold text-[#0B7A7B]">Optie C</span>
                    <p className="font-extrabold text-sm text-[#0B2735]">Met eigen camper</p>
                  </button>
                  <button type="button" onClick={() => handleKiesVoertuig('eigen_caravan', 'Eigen caravan')} className="p-4 rounded-2xl border border-gray-200 bg-[#F4F6F7] hover:border-[#0B7A7B] text-left">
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
                    <h3 className="font-extrabold text-base text-[#0B2735]">Beschikbare voertuigen voor {profiel.username}</h3>
                    {voertuigenLaden ? (
                      <div className="p-6 text-center text-xs text-gray-500 bg-[#F4F6F7] rounded-2xl">Voertuigen ophalen...</div>
                    ) : intelligenteVoertuigen.length === 0 ? (
                      <div className="p-5 bg-amber-50 rounded-2xl text-xs text-amber-900">Geen actieve voertuigen gevonden. Je kunt direct doorgaan.</div>
                    ) : (
                      <div className="space-y-3">
                        {intelligenteVoertuigen.map((v) => {
                          const isGekozen = profiel.gekozenHuurVoertuig?.id === v.id;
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
                                  <p className="text-[11px] text-gray-500 mt-0.5">€{v.prijs}/dag • {v.personen} pers. • {v.lengte}m</p>
                                  <a
                                    href={`/voertuigen/${v.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B7A7B] hover:underline mt-1"
                                  >
                                    Bekijk foto&apos;s &amp; specs <ExternalLink className="w-3 h-3" />
                                  </a>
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

                <button onClick={handleBevestigVoertuigDetails} className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition">Volgende stap &rarr;</button>
              </div>
            )}

            {stap === 'route_voorstellen' && (
              <div className="space-y-4">
                <h3 className="font-extrabold text-base text-[#0B2735] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0B7A7B]" /> Klaar om jouw complete reis te genereren
                </h3>
                <p className="text-xs text-gray-600">
                  ReX zoekt nu live alle top-highlights en geverifieerde ACSI-campings voor jouw {profiel.totaalNachten}-daagse roadtrip van {displayVertrek} naar <strong>{displayBestemming}</strong>.
                </p>
                <button
                  onClick={handleStartGeneratie}
                  disabled={isPlanningGenereren}
                  className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {isPlanningGenereren ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>ReX stelt jouw complete planning samen (even geduld)...</span>
                    </>
                  ) : (
                    <span>Start complete AI-generatie &rarr;</span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-5 sticky top-24">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 space-y-5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B7A7B]">Jouw Reisdossier</span>
          <h2 className="text-lg font-extrabold text-[#0B2735]">{displayVertrek} &rarr; {displayBestemming}</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#F4F6F7] p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">Reiziger &amp; Gezelschap</span>
              <span className="font-extrabold text-[#0B2735]">{profiel.username} • {profiel.gezelschap || 'Nog in te stellen'} ({profiel.aantalPersonen}p) {profiel.huisdierenMee ? '🐾' : ''}</span>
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