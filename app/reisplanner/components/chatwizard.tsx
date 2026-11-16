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

// Hulpfunctie om willekeurig een natuurlijke variatie te kiezen
function kiesVariatie(opties: string[]): string {
  return opties[Math.floor(Math.random() * opties.length)];
}

// Hulpfunctie om het seizoen te bepalen op basis van de gekozen startdatum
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

  // Dynamische, gevarieerde welkomstboodschap bij elke nieuwe sessie
  useEffect(() => {
    if (stap === 'gezelschap' && berichten.length === 0 && !rexTypt) {
      const introOpties = [
        `Welkom ${profiel.username}! Ik ben ReX, jouw AI-roadtrip-expert. Klaar om samen een route vol verborgen parels en highlights uit te stippelen? Met wie ga je op avontuur?`,
        `Hoi ${profiel.username}! Leuk dat je weer een reis komt plannen. Ik zorg voor de mooiste routes en geverifieerde campings—jij bepaalt het tempo. Met wie reis je deze keer?`,
        `Dag ${profiel.username}! Tijd om de vrijheid tegemoet te rijden. Vertel eens: hoe ziet jullie reisgezelschap eruit voor deze trip?`,
        `Welkom terug, ${profiel.username}! Of het nu een ontspannen getaway of een grote ontdekkingsreis wordt, ik zet alles voor je op een rij. Met wie ga je op pad?`,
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
      index += 2;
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

  const reageerLokaal = (gebruikersTekst: string, rexAntwoord: string, volgendeStap?: string) => {
    voegBerichtToe('gebruiker', gebruikersTekst);
    startTypeAnimatie(rexAntwoord, volgendeStap);
  };

  const handleBevestigGezelschap = () => {
    const typeGezelschap = profiel.gezelschap || 'Stel';
    if (!profiel.gezelschap) setProfiel((p: any) => ({ ...p, gezelschap: typeGezelschap }));

    const tekst = `${typeGezelschap} (${profiel.aantalPersonen} personen)${profiel.huisdierenMee ? ', inclusief huisdieren 🐾' : ''}`;

    let reactie = '';
    if (profiel.huisdierenMee) {
      reactie = kiesVariatie([
        `Wat gezellig, ${profiel.username}! Een roadtrip als ${typeGezelschap.toLowerCase()} mét trouwe viervoeter 🐾. Ik let straks extra op huisdiervriendelijke campings en wandelroutes. Wanneer willen jullie vertrekken?`,
        `Super dat de huisdieren ook meegaan 🐾! Reizen met een camper of caravan is daar ideaal voor. Welke datums heb je in gedachten voor jullie ${typeGezelschap.toLowerCase()}?`,
        `Genoteerd: ${profiel.aantalPersonen} personen en pootjes aan boord 🐾! Ik neem dat direct mee in mijn selectie. Wanneer staat het vertrek gepland?`,
      ]);
    } else if (typeGezelschap === 'Solo') {
      reactie = kiesVariatie([
        `Heerlijk solo op pad, ${profiel.username}! Alle vrijheid om te stoppen waar en wanneer jij wilt. Welke reisperiode heb je op het oog?`,
        `Een solo-roadtrip is het ultieme avontuur, ${profiel.username}. Wanneer vertrek je en hoe lang mag de reis duren?`,
      ]);
    } else if (typeGezelschap === 'Gezin') {
      reactie = kiesVariatie([
        `Op gezinsavontuur met ${profiel.aantalPersonen} personen! Ik zorg voor een fijne balans tussen rijtijd en leuke stops voor iedereen. Welke datums gaan jullie weg?`,
        `Wat een mooi vooruitzicht voor het gezin, ${profiel.username}! Wanneer beginnen jullie aan deze reis?`,
      ]);
    } else {
      reactie = kiesVariatie([
        `Top, ${profiel.username}! Met ${profiel.aantalPersonen} personen (${typeGezelschap.toLowerCase()}) op pad. Welke reisdatums heb je in gedachten?`,
        `Klinkt als een geweldige samenstelling, ${profiel.username}! Wanneer willen jullie de trossen losgooien?`,
        `Staat genoteerd! Een trip voor ${profiel.aantalPersonen} personen. Welke periode mag ik in de agenda zetten?`,
      ]);
    }

    reageerLokaal(tekst, reactie, 'datums');
  };

  const handleBevestigDatums = () => {
    if (!profiel.startDatum || !profiel.eindDatum || profiel.totaalNachten <= 0) {
      alert('Selecteer zowel een geldige vertrekdatum als terugreisdatum.');
      return;
    }
    const nachten = profiel.totaalNachten;
    const seizoen = bepaalSeizoen(profiel.startDatum);
    const tekst = `Van ${profiel.startDatum} t/m ${profiel.eindDatum} (${nachten} nachten)`;

    const duurOpmerking =
      nachten <= 5
        ? 'Een heerlijk compacte trip om er even helemaal uit te zijn!'
        : nachten <= 12
        ? 'Een ideale reisduur om echt tot rust te komen en veel te zien.'
        : 'Wat een luxe om zoveel dagen de tijd te hebben voor een diepe verkenning!';

    const reactie = kiesVariatie([
      `${nachten} nachten ${seizoen}—${duurOpmerking} Waar gaat de reis naartoe en welke sfeer zoeken jullie?`,
      `Dat belooft een prachtige tijd te worden ${seizoen}! ${duurOpmerking} Welke bestemming en reissferen staan bovenaan jullie lijstje?`,
      `Genoteerd: ${nachten} nachten onderweg ${seizoen}. Vertel, waar zetten we koers naartoe en wat mag er niet ontbreken?`,
    ]);

    reageerLokaal(tekst, reactie, 'bestemming_sfeer');
  };

  const handleBevestigBestemming = () => {
    const vertrek = profiel.vertrekLocatie.trim() || 'Utrecht';
    const dest = profiel.bestemming.trim() || 'Italië';
    setProfiel((p: any) => ({ ...p, vertrekLocatie: vertrek, bestemming: dest }));

    const gekozenSferen = profiel.sfeer.length > 0 ? profiel.sfeer.join(', ') : 'Natuur & Cultuur';
    const tekst = `Vanuit ${vertrek} naar ${dest}. Sfeer: ${gekozenSferen}.${profiel.specifiekeWensen ? ` Wensen: ${profiel.specifiekeWensen}` : ''}`;

    const reactie = kiesVariatie([
      `${dest} vanuit ${vertrek} is een schot in de roos voor liefhebbers van ${gekozenSferen.toLowerCase()}! Ik ga de mooiste highlights van ${dest} in de route verwerken. Hoeveel uur per dag willen jullie maximaal rijden?`,
      `Wat een heerlijke bestemming, ${profiel.username}! Vanuit ${vertrek} richting ${dest} met focus op ${gekozenSferen.toLowerCase()}. Hoe ziet jullie ideale reistempo en budget eruit?`,
      `Ik krijg direct zin om de kaart van ${dest} erbij te pakken! Ik combineer alle bekende highlights met jullie voorkeur voor ${gekozenSferen.toLowerCase()}. Wat is het maximale aantal rij-uren per dag?`,
    ]);

    reageerLokaal(tekst, reactie, 'tempo_budget');
  };

  const handleBevestigTempoBudget = () => {
    const tekst = `Max ${profiel.maxRijUrenPerDag} uur rijden per dag, niveau: ${profiel.budgetNiveau}`;
    const uren = profiel.maxRijUrenPerDag;

    const tempoReactie =
      uren <= 3
        ? 'Lekker rustig aan dus, met volop tijd om onderweg te genieten.'
        : uren <= 5
        ? 'Een mooi gebalanceerd reistempo waarmee we flinke afstanden kunnen overbruggen.'
        : 'Lekker kilometers maken zodat jullie snel op de mooiste plekken zijn!';

    const reactie = kiesVariatie([
      `${tempoReactie} Ik stem de campings af op het niveau '${profiel.budgetNiveau}'. Waarmee gaan jullie deze roadtrip maken?`,
      `Helder: maximaal ${uren} uur sturen per dag en comfortniveau '${profiel.budgetNiveau}'. Kies hieronder jullie gewenste vervoermiddel.`,
      `Genoteerd, ${profiel.username}! ${tempoReactie} Hebben jullie een eigen voertuig of zoeken jullie een huurcamper of -caravan?`,
    ]);

    reageerLokaal(tekst, reactie, 'voertuig_keuze');
  };

  const handleKiesVoertuig = (optie: string, label: string) => {
    setProfiel((p: any) => ({ ...p, voertuigType: optie, gekozenHuurVoertuig: undefined }));
    const isHuur = optie.startsWith('huur_');

    const reactie = isHuur
      ? kiesVariatie([
          `Goede keuze! Ik heb direct de best passende huurvoertuigen uit onze vloot voor jullie klaargezet. Bekijk de foto's en kies jullie favoriet.`,
          `Top! Ik heb onze actuele verhuurvloot gefilterd op jullie wensen. Klik gerust op 'Bekijk foto's & specs' om ze van binnen te bewonderen.`,
        ])
      : kiesVariatie([
          `Heerlijk op pad met je eigen vertrouwde voertuig! Vul nog even de afmetingen in zodat ik geschikte wegen en campings selecteer.`,
          `Niets fijner dan je eigen huis op wielen! Geef nog even de lengte en hoogte door, dan houd ik daar rekening mee in de route.`,
        ]);

    reageerLokaal(label, reactie, 'voertuig_details');
  };

  const handleBevestigVoertuigDetails = () => {
    const voertuigNaam = profiel.gekozenHuurVoertuig?.title || `Eigen voertuig (${profiel.lengteMeter}m)`;
    const tekst = `Voertuig: ${voertuigNaam}`;

    const reactie = kiesVariatie([
      `Alles staat klaar, ${profiel.username}! Ik heb al jullie voorkeuren verzameld. Klik op de knop hieronder, dan duik ik in de route om een complete dagplanning vol highlights in ${displayBestemming} voor je te bouwen.`,
      `Compleet plaatje! Van ${displayVertrek} naar ${displayBestemming} met ${voertuigNaam}. Start hieronder de AI-generatie voor jouw persoonlijke reisadvies en dag-tot-dag planning.`,
    ]);

    reageerLokaal(tekst, reactie, 'route_voorstellen');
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
                  <Sparkles className="w-5 h-5 text-[#0B7A7B]" /> Klaar voor jouw complete AI-reisplanning
                </h3>
                <p className="text-xs text-gray-600">
                  ReX combineert nu al je keuzes in één keer tot een persoonlijk reisadvies en een complete dag-tot-dag planning van {displayVertrek} naar <strong>{displayBestemming}</strong> ({profiel.totaalNachten} dagen).
                </p>
                <button
                  onClick={handleStartGeneratie}
                  disabled={isPlanningGenereren}
                  className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3.5 rounded-2xl text-xs shadow hover:bg-yellow-500 transition flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {isPlanningGenereren ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>ReX schrijft jouw persoonlijke advies &amp; dagplanning...</span>
                    </>
                  ) : (
                    <span>Genereer complete AI-reisplanning &rarr;</span>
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