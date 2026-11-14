'use client';

import React, { useState } from 'react';
import { openRex } from '@/app/components/Header';
import { 
  Compass, 
  Van, 
  Tent, 
  Backpack, 
  ShieldCheck, 
  MapPin, 
  Calendar, 
  Users, 
  ChevronDown, 
  Car, 
  Leaf, 
  Users2, 
  Star, 
  ArrowRight,
  Mountain,
  Trees
} from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'campers' | 'caravans' | 'campings' | 'uitrusting'>('campers');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    alert(`Zoeken naar ${activeTab} in "${destination || 'Elke bestemming'}" voor periode "${date || 'flexibel'}"...`);
  };

  return (
    <div className="min-h-screen bg-sand text-navy font-sans">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        
        .font-handwriting {
          font-family: 'Caveat', cursive;
        }
        
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
        }
      `}</style>

      {/* De header staat nu in components/Header.tsx en wordt via app/layout.tsx getoond */}

      {/* 1. Hero Section */}
      <section className="relative text-navy overflow-hidden py-16 px-6 lg:py-24 bg-white">
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat" 
          style={{ backgroundImage: `url('/homepage background.webp')` }}
        />
        
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/50 to-transparent" />

        <div className="absolute top-8 right-[37%] hidden xl:block z-10 pointer-events-none rotate-[-6deg]">
          <span className="font-handwriting text-navy/90 text-3xl leading-tight block drop-shadow-sm">
            Van idee <br />tot complete <br /><span className="relative">roadtrip <span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
          </span>
        </div>

        <div className="absolute top-8 right-12 hidden xl:block z-10 pointer-events-none rotate-[8deg]">
          <span className="font-handwriting text-navy/90 text-3xl leading-tight block drop-shadow-sm">
            More <br />Adventures <br />Less <br /><span className="relative">Stress <span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
          </span>
        </div>

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs tracking-widest text-gray-700 font-bold uppercase block">
              CAMPERS. CARAVANS. ROUTES. CAMPINGS. UITRUSTING.
            </span>

            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight text-navy">
              Droom. Plan. Ga. <br />
              <span className="text-navy">Met de kracht van ReX.</span>
            </h1>
            <p className="text-gray-700 text-base md:text-lg max-w-xl leading-relaxed font-medium">
              Huur campers en caravans, krijg een persoonlijke reisroute, boek campings en regel je uitrusting. Alles op één plek. Voor een zorgeloze reis.
            </p>
            
            <div className="flex flex-wrap gap-4 pt-2">
              <button 
                onClick={openRex}
                className="bg-gold text-navy font-bold px-6 py-3.5 rounded-full hover:bg-yellow-500 transition shadow-lg flex items-center space-x-2"
              >
                <span>Plan jouw reis met ReX</span>
                <span>&rarr;</span>
              </button>
              <button 
                onClick={() => alert('Bekijk de video of handleiding over hoe RoadXplorer ReX werkt!')}
                className="border border-navy/30 bg-white/85 backdrop-blur-sm text-navy font-semibold px-6 py-3.5 rounded-full hover:bg-white transition flex items-center space-x-2"
              >
                <span>▶ Bekijk hoe het werkt</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative space-y-4">
            <div className="hidden lg:flex flex-col items-end space-y-2 absolute -top-12 right-0 z-20">
              <div className="bg-white/95 backdrop-blur-sm text-navy px-3 py-1.5 rounded-xl shadow-lg border border-gray-100 flex items-center space-x-2 text-xs font-semibold">
                <Mountain className="w-4 h-4 text-navy" />
                <span>Adembenemend uitzicht</span>
                <span className="text-yellow-500">★★★★★</span>
              </div>
              <div className="bg-white/95 backdrop-blur-sm text-navy px-3 py-1.5 rounded-xl shadow-lg border border-gray-100 flex items-center space-x-2 text-xs font-semibold">
                <Van className="w-4 h-4 text-navy" />
                <span>Perfecte camping</span>
                <span className="text-yellow-500">★★★★★</span>
              </div>
              <div className="bg-white/95 backdrop-blur-sm text-navy px-3 py-1.5 rounded-xl shadow-lg border border-gray-100 flex items-center space-x-2 text-xs font-semibold">
                <Trees className="w-4 h-4 text-navy" />
                <span>Verborgen parel</span>
                <span className="text-yellow-500">★★★★★</span>
              </div>
            </div>

            {/* ReX Kaart */}
            <div className="bg-white/95 backdrop-blur-md text-navy p-4 md:p-5 rounded-3xl border border-gray-100 shadow-2xl space-y-3 relative z-10 max-w-sm lg:-ml-6">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-teal flex items-center justify-center font-bold text-white text-base shadow-md">
                  🤖
                </div>
                <div>
                  <h4 className="font-bold text-sm md:text-base text-navy">RoadXplorer ReX</h4>
                  <p className="text-[11px] text-gray-500">Jouw persoonlijke reisassistent</p>
                </div>
              </div>

              <ul className="text-xs space-y-2 text-gray-700 py-1">
                <li className="flex items-center space-x-2">
                  <span className="text-teal font-bold">✓</span> <span className="font-medium">Route op maat</span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="text-teal font-bold">✓</span> <span className="font-medium">Geschikte campings</span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="text-teal font-bold">✓</span> <span className="font-medium">Bezienswaardigheden & praktische tips</span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="text-teal font-bold">✓</span> <span className="font-medium">Altijd actuele informatie</span>
                </li>
              </ul>

              <button 
                onClick={openRex}
                className="w-full bg-navy hover:bg-navy/90 text-white text-xs font-bold py-2.5 rounded-xl transition shadow-md"
              >
                Maak mijn reisplan &rarr;
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* 2. Interactieve Zoekbalk */}
      <section className="max-w-5xl mx-auto -mt-10 px-6 relative z-30">
        <div className="flex space-x-1 pl-2">
          <button 
            onClick={() => setActiveTab('campers')}
            className={`font-semibold text-xs md:text-sm px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition ${activeTab === 'campers' ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'}`}
          >
            <Van className="w-4 h-4" />
            <span>Campers</span>
          </button>
          <button 
            onClick={() => setActiveTab('caravans')}
            className={`font-semibold text-xs md:text-sm px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition ${activeTab === 'caravans' ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'}`}
          >
            <Car className="w-4 h-4" />
            <span>Caravans</span>
          </button>
          <button 
            onClick={() => setActiveTab('campings')}
            className={`font-semibold text-xs md:text-sm px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition ${activeTab === 'campings' ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'}`}
          >
            <Tent className="w-4 h-4" />
            <span>Campings</span>
          </button>
          <button 
            onClick={() => setActiveTab('uitrusting')}
            className={`font-semibold text-xs md:text-sm px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition ${activeTab === 'uitrusting' ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'}`}
          >
            <Backpack className="w-4 h-4" />
            <span>Uitrusting</span>
          </button>
        </div>

        <div className="bg-white rounded-b-2xl rounded-tr-2xl shadow-xl p-3 border border-gray-100">
          <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            
            <div className="md:col-span-4 flex items-center space-x-3 px-4 py-2 border-r border-gray-200">
              <MapPin className="w-4 h-4 text-navy shrink-0" />
              <input 
                type="text" 
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Waar wil je naartoe?" 
                className="bg-transparent text-sm w-full outline-none font-medium text-navy placeholder-gray-400" 
              />
            </div>

            <div className="md:col-span-3 flex items-center space-x-3 px-4 py-2 border-r border-gray-200">
              <Calendar className="w-4 h-4 text-navy shrink-0" />
              <input 
                type="text" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="Wanneer?" 
                className="bg-transparent text-sm w-full outline-none font-medium text-navy placeholder-gray-400" 
              />
            </div>

            <div className="md:col-span-3 flex items-center justify-between px-4 py-2 cursor-pointer hover:bg-gray-50 rounded-lg" onClick={() => alert('Reizigersselectie openen...')}>
              <div className="flex items-center space-x-3">
                <Users className="w-4 h-4 text-navy shrink-0" />
                <span className="text-sm font-medium text-navy">2 reizigers</span>
              </div>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </div>

            <div className="md:col-span-2">
              <button type="submit" className="w-full bg-gold hover:bg-yellow-500 text-navy font-bold py-3 px-4 rounded-xl shadow-sm transition text-center flex items-center justify-center space-x-2 text-sm">
                <span>Zoeken</span>
                <span>&rarr;</span>
              </button>
            </div>

          </form>
        </div>
      </section>

      {/* 3. USP-balk */}
      <section className="max-w-6xl mx-auto py-14 px-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 text-center items-start">
          
          <div className="flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
              <Compass className="w-6 h-6 stroke-[2]" />
            </div>
            <p className="text-xs font-bold text-navy max-w-[130px] leading-snug">Slimme reisplanning</p>
          </div>

          <div className="flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
              <Van className="w-6 h-6 stroke-[2]" />
            </div>
            <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Unieke campers & caravans van particulieren</p>
          </div>

          <div className="flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
              <Tent className="w-6 h-6 stroke-[2]" />
            </div>
            <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Geverifieerde campings & accommodaties</p>
          </div>

          <div className="flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
              <Backpack className="w-6 h-6 stroke-[2]" />
            </div>
            <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Kampeeruitrusting huren of kopen</p>
          </div>

          <div className="flex flex-col items-center space-y-3 col-span-2 md:col-span-1">
            <div className="w-14 h-14 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
              <ShieldCheck className="w-6 h-6 stroke-[2]" />
            </div>
            <p className="text-xs font-bold text-navy max-w-[130px] leading-snug">Veilig en vertrouwd</p>
          </div>

        </div>
      </section>

      {/* 4. Hoe het werkt & Populaire reizen */}
      <section id="inspiratie" className="bg-white py-16 px-6 border-t border-gray-100">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-navy">Hoe het werkt</h2>
              <p className="text-gray-500 text-xs mt-1">Van droom tot roadtrip in 4 eenvoudige stappen.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              {[
                { num: '01', title: 'Vertel ons je wensen', desc: 'Bestemming, reisduur, reizigers en voorkeuren.' },
                { num: '02', title: 'Ontvang een ReX-reisplan', desc: 'Persoonlijke route, campings en highlights.' },
                { num: '03', title: 'Kies en boek', desc: 'Voertuig, campings en uitrusting in één keer.' },
                { num: '04', title: 'Ga op reis', desc: 'Zorgeloos genieten van jouw avontuur.' }
              ].map((step, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-sand/50 space-y-2">
                  <span className="w-8 h-8 rounded-full bg-teal text-white font-bold flex items-center justify-center text-xs">
                    {step.num}
                  </span>
                  <h3 className="font-bold text-sm text-navy">{step.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="flex justify-between items-end">
              <div>
                <h2 className="text-2xl font-bold text-navy">Populaire reizen</h2>
                <p className="text-gray-500 text-xs mt-1">Laat je inspireren door kant-en-klare reisvoorstellen.</p>
              </div>
              <a href="#alle-reizen" onClick={(e) => { e.preventDefault(); alert('Alle reizen overzicht wordt geladen...'); }} className="text-xs font-bold text-teal hover:underline">Alle reizen bekijken &rarr;</a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { title: 'Noorwegen Klassieker', days: '14 dagen', stops: '8 stops', tags: ['Natuur', 'Bergen'] },
                { title: 'Zuid-Frankrijk Ontdekken', days: '10 dagen', stops: '6 stops', tags: ['Zon', 'Culinair'] },
                { title: 'Italië van Noord naar Zuid', days: '21 dagen', stops: '12 stops', tags: ['Steden', 'Kust'] },
              ].map((trip, idx) => (
                <div 
                  key={idx} 
                  onClick={() => alert(`Details openen voor reis: ${trip.title}`)}
                  className="bg-sand rounded-2xl p-4 border border-gray-100 flex flex-col justify-between hover:shadow-md transition cursor-pointer"
                >
                  <div>
                    <div className="h-24 bg-teal/10 rounded-xl mb-3 flex items-center justify-center text-2xl">
                      🗺️
                    </div>
                    <h3 className="font-bold text-sm text-navy mb-1">{trip.title}</h3>
                    <p className="text-[11px] text-gray-500">⏱️ {trip.days} | 📍 {trip.stops}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {trip.tags.map((t, i) => (
                      <span key={i} className="text-[9px] bg-white text-navy font-semibold px-2 py-0.5 rounded border border-gray-200">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* 5. Footer */}
      <footer id="over-ons" className="bg-navy text-white relative overflow-hidden">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center">
          
          <div className="lg:col-span-8 py-14 px-8 md:px-12 grid grid-cols-1 md:grid-cols-5 gap-8 items-center">
            
            <div className="md:col-span-2 space-y-4">
              <div className="w-10 h-10 rounded-full border border-gold/40 flex items-center justify-center text-gold">
                <Leaf className="w-5 h-5" />
              </div>
              <h3 className="text-xl md:text-2xl font-bold leading-snug">
                Slimmere reizen <br />voor een mooiere wereld
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                We maken camperreizen toegankelijker, duurzamer en persoonlijker. Dankzij ReX, lokale partners en een community van reizigers.
              </p>
              <button 
                onClick={() => alert('Het verhaal van RoadXplorer wordt geopend...')}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full border border-white/30 text-xs font-semibold hover:bg-white/10 transition"
              >
                <span>Lees ons verhaal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="md:col-span-1 text-center md:border-l md:border-white/10 px-2 space-y-2">
              <div className="flex justify-center text-gold mb-1">
                <Users2 className="w-7 h-7" />
              </div>
              <span className="block text-xl md:text-2xl font-bold text-gold">600.000+</span>
              <span className="text-[11px] text-gray-300 leading-tight block">Campers & caravans in Nederland</span>
            </div>

            <div className="md:col-span-1 text-center border-l border-white/10 px-2 space-y-2">
              <div className="flex justify-center text-gold mb-1">
                <Leaf className="w-7 h-7" />
              </div>
              <span className="block text-xl md:text-2xl font-bold text-gold">Minder CO₂</span>
              <span className="text-[11px] text-gray-300 leading-tight block">door slim gebruik</span>
            </div>

            <div className="md:col-span-1 text-center border-l border-white/10 px-2 space-y-2">
              <div className="flex justify-center text-gold mb-1">
                <Star className="w-7 h-7 fill-gold text-gold" />
              </div>
              <span className="block text-xl md:text-2xl font-bold text-gold">4,8/5</span>
              <span className="text-[11px] text-gray-300 leading-tight block">Klantbeoordeling</span>
            </div>

          </div>

          <div className="lg:col-span-4 relative h-72 lg:h-full min-h-[300px] overflow-hidden w-full">
            <div 
              className="absolute inset-0 bg-cover bg-center bg-no-repeat w-full h-full lg:[clip-path:polygon(20%_0%,100%_0%,100%_100%,0%_100%)]" 
              style={{ backgroundImage: `url('/homepage background.webp')` }}
            >
              <div className="absolute inset-0 bg-navy/20" />
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <span className="font-handwriting text-white text-4xl md:text-5xl tracking-wide drop-shadow-lg text-center rotate-[-6deg]">
                  Good People Great Places
                </span>
              </div>
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
}