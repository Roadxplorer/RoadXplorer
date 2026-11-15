'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { Plus, Minus, Navigation, Eye, ExternalLink, FileText, MapPin, Sparkles } from 'lucide-react';

const KaartVeilig = dynamic(() => import('@/app/voertuigen/[id]/components/kaartveilig'), {
  ssr: false,
  loading: () => (
    <div className="h-full min-h-[220px] bg-[#F4F6F7] flex items-center justify-center text-xs font-semibold text-gray-400">
      Satellietkaart laden...
    </div>
  ),
});

interface ReisDashboardProps {
  profiel: any;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  setStap: (stap: any) => void;
  displayVertrek: string;
  displayBestemming: string;
  getGekozenVoertuigLabel: () => string;
  voegDagToe: () => void;
  verwijderDag: (idx: number) => void;
  setActieveDagDetail: (dag: any) => void;
  genereerVolledigeDagPlanning: () => void;
}

export default function ReisDashboard({
  profiel,
  setProfiel,
  setStap,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  setActieveDagDetail,
  genereerVolledigeDagPlanning,
}: ReisDashboardProps) {
  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Route</span>
            <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{displayVertrek} &rarr; {displayBestemming}</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">{profiel.startDatum || 'Nog te kiezen'} t/m {profiel.eindDatum || 'Nog te kiezen'} ({profiel.totaalNachten} dagen)</p>
          </div>
          <button onClick={() => setStap('bestemming_sfeer')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bewerk route</span> &rarr;</button>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Voertuig</span>
            <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{getGekozenVoertuigLabel()}</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Volledig afgestemd op reis</p>
          </div>
          <button onClick={() => setStap('voertuig_keuze')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Wijzig voertuig</span> &rarr;</button>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Campings</span>
            <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">{profiel.dagPlanningsLijst.length} ACSI Campings</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Direct boekbaar met affiliate</p>
          </div>
          <button onClick={() => alert('Campings overzicht')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bekijk ACSI campings</span> &rarr;</button>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-2 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Uitrusting</span>
            <h3 className="font-extrabold text-sm text-[#0B2735] mt-1">Compleet Pakket</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Inclusief inventaris</p>
          </div>
          <button onClick={() => alert('Uitrusting geopend')} className="text-xs font-bold text-[#0B7A7B] hover:underline flex items-center gap-1"><span>Bekijk uitrusting</span> &rarr;</button>
        </div>

        <div className="bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white rounded-3xl p-5 shadow-md flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-teal-200 uppercase tracking-wider">Reis gereed</span>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-10 h-10 rounded-full bg-[#D6A23A] text-[#0B2735] font-black flex items-center justify-center text-xs shadow">
                {profiel.dagPlanningsLijst.length > 0 ? '100%' : '0%'}
              </div>
              <div className="text-[11px] space-y-0.5">
                <p>✓ AI route van {displayVertrek}</p>
                <p>✓ {profiel.dagPlanningsLijst.length} dagen gepland</p>
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              const fileName = `RoadXplorer-AI Reis ${displayVertrek} naar ${displayBestemming}.pdf`;
              alert(`PDF wordt gegenereerd onder de naam: "${fileName}" met klikbare navigatielinks!`);
              window.print();
            }}
            className="bg-[#D6A23A] text-[#0B2735] p-2.5 rounded-2xl transition text-xs font-extrabold shadow hover:bg-yellow-500"
          >
            Exporteer PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-4 max-h-[750px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-base text-[#0B2735]">AI Dagplanning ({profiel.dagPlanningsLijst.length} dagen)</h3>
              <p className="text-xs text-gray-500">Van {displayVertrek} tot {displayBestemming}.</p>
            </div>
            <button onClick={voegDagToe} className="bg-[#0B7A7B] text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1 hover:bg-[#096364]">
              <Plus className="w-3.5 h-3.5" /> Dag toevoegen
            </button>
          </div>

          {profiel.dagPlanningsLijst.length === 0 ? (
            <div className="p-8 text-center bg-[#F4F6F7] rounded-2xl space-y-4 border border-dashed border-gray-300">
              <div className="w-12 h-12 bg-[#0B7A7B]/10 text-[#0B7A7B] rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="font-extrabold text-sm text-[#0B2735]">Nog geen dagplanning gegenereerd</p>
                <p className="text-xs text-gray-500">Laat ReX direct een complete reis op maat genereren op basis van je gekozen route.</p>
              </div>
              <button
                onClick={genereerVolledigeDagPlanning}
                className="w-full bg-[#D6A23A] text-[#0B2735] font-extrabold py-3 rounded-2xl text-xs shadow hover:bg-yellow-500 transition"
              >
                Genereer AI-dagplanning nu &rarr;
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {profiel.dagPlanningsLijst.map((dag: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#F4F6F7] border border-gray-100 space-y-2 relative">
                  <div className="flex items-center justify-between">
                    <span className="bg-[#0B2735] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">{dag.dagNr}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActieveDagDetail(dag)}
                        className="bg-[#0B7A7B]/10 text-[#0B7A7B] hover:bg-[#0B7A7B] hover:text-white px-2.5 py-1 rounded-xl text-[11px] font-bold transition flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> Details
                      </button>
                      <button onClick={() => verwijderDag(idx)} className="text-red-600 hover:text-red-800 text-xs font-bold flex items-center gap-1">
                        <Minus className="w-3 h-3" /> Verwijder
                      </button>
                    </div>
                  </div>
                  <h4 className="font-extrabold text-sm text-[#0B2735]">{dag.titel}</h4>
                  <p className="text-xs text-gray-600 truncate">🌅 Ochtend: {dag.ochtendActiviteit}</p>
                  <p className="text-xs text-gray-600 truncate">☀️ Middag: {dag.middagActiviteit}</p>
                  <div className="pt-2 border-t flex items-center justify-between text-xs gap-2">
                    <span className="text-[#0B7A7B] font-bold truncate">
                      ⛺ {dag.acsiCamping.naam}{' '}
                      {dag.acsiCamping.prijs !== null && dag.acsiCamping.prijs !== undefined
                        ? `(€${dag.acsiCamping.prijs}/n)`
                        : ''}
                    </span>
                    <a
                      href={dag.acsiCamping.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#D6A23A] text-[#0B2735] font-extrabold px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1 hover:bg-yellow-500 shrink-0"
                    >
                      Bekijk prijs <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white rounded-3xl p-4 border border-gray-200 shadow-sm relative h-[750px] flex flex-col justify-between overflow-hidden">
          <div className="p-3 border-b border-gray-100 flex justify-between items-center text-xs">
            <span className="font-bold text-[#0B2735] flex items-center space-x-1">
              <MapPin className="w-4 h-4 text-[#0B7A7B]" />
              <span>Route: {displayVertrek} &rarr; {displayBestemming}</span>
            </span>
            <span className="text-emerald-700 font-extrabold">● GPS Live</span>
          </div>

          <div className="h-[520px] relative rounded-2xl overflow-hidden my-2 z-10">
            <KaartVeilig
              lat={profiel.gekozenHuurVoertuig?.lat || 41.9028}
              lng={profiel.gekozenHuurVoertuig?.lng || 12.4964}
              locationName={displayBestemming}
            />
          </div>

          <div className="space-y-3 bg-[#F4F6F7] p-3 rounded-2xl">
            <p className="font-extrabold text-xs text-[#0B2735]">Start navigatie per etappe:</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => alert(`Start navigatie vanuit ${displayVertrek} naar ochtendlocatie in Google Maps`)} className="bg-[#0B2735] text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 hover:bg-slate-800">
                <Navigation className="w-3.5 h-3.5" /> Ochtend route
              </button>
              <button onClick={() => alert(`Start navigatie voor middagetappe richting ${displayBestemming} in Google Maps`)} className="bg-[#0B7A7B] text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1 hover:bg-[#096364]">
                <Navigation className="w-3.5 h-3.5" /> Middag route
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0B7A7B]" />
              <h4 className="font-extrabold text-sm text-[#0B2735]">Reisnotities</h4>
            </div>
            <textarea
              value={profiel.notities}
              onChange={(e) => setProfiel((p: any) => ({ ...p, notities: e.target.value }))}
              placeholder="Schrijf hier al je persoonlijke notities..."
              className="w-full h-36 bg-[#F4F6F7] border border-gray-200 rounded-2xl p-3 text-xs outline-none focus:border-[#0B7A7B]"
            />
            <button
              onClick={() => alert('Notities veilig opgeslagen!')}
              className="w-full bg-[#0B7A7B] text-white text-xs font-bold py-2.5 rounded-xl hover:bg-[#096364] transition"
            >
              Notities opslaan
            </button>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b pb-3">
              <div className="w-10 h-10 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xl shadow">🤖</div>
              <div>
                <h4 className="font-extrabold text-sm text-[#0B2735]">ReX • AI Assistent</h4>
                <p className="text-[10px] text-gray-500">Cloud synchronisatie actief</p>
              </div>
            </div>
            <p className="text-xs text-gray-600">Jouw unieke AI roadtrip van {displayVertrek} naar {displayBestemming} staat klaar.</p>
            <button onClick={() => alert('Reis handmatig opgeslagen in cloud!')} className="w-full bg-[#0B2735] text-white text-xs font-bold py-3 rounded-xl hover:bg-slate-800 transition">
              Reis handmatig opslaan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}