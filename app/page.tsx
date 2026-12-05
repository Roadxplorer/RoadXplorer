'use client';

import React from 'react';
import Link from 'next/link'; // <-- Belangrijk: Link importeren voor routering
import { openRex } from '@/app/components/Header';
import { HomeSearch } from '@/app/components/home-search';
import { 
  Compass, 
  Van, 
  Tent, 
  Backpack, 
  ShieldCheck, 
  Leaf, 
  Users2, 
  Star, 
  ArrowRight,
  Mountain,
  Trees,
  MapPin
} from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-sand text-navy font-sans overflow-x-hidden">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        
        .font-handwriting {
          font-family: 'Caveat', cursive;
        }
        
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
        }
      `}</style>

      {/* 1. Hero Section */}
      <section className="relative text-navy overflow-hidden py-12 md:py-20 px-4 sm:px-6 md:px-8 bg-white">
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat" 
          style={{ backgroundImage: `url('/homepage background.webp')` }}
        />
        
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/70 lg:via-white/50 to-transparent" />

        <div className="absolute top-8 right-[37%] hidden xl:block z-10 pointer-events-none rotate-[-6deg]">
          <span className="font-handwriting text-white text-3xl leading-tight block drop-shadow-xl">
            Van idee <br />tot complete <br /><span className="relative text-[#D6A23A]">roadtrip <span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
          </span>
        </div>

        <div className="absolute top-8 right-12 hidden xl:block z-10 pointer-events-none rotate-[8deg]">
          <span className="font-handwriting text-white text-3xl leading-tight block drop-shadow-xl">
            More <br />Adventures <br />Less <br /><span className="relative text-[#D6A23A]">Stress <span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
          </span>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <span className="text-[10px] sm:text-xs tracking-widest text-gray-700 font-bold uppercase block">
              CAMPERS. CARAVANS. ROUTES. CAMPINGS. UITRUSTING.
            </span>

            <h1 className="text-3xl sm:text-4xl md:text-6xl font-extrabold leading-tight text-navy">
              Droom. Plan. Ga. <br />
              <span className="text-navy">Met de kracht van ReX.</span>
            </h1>
            <p className="text-gray-700 text-sm sm:text-base md:text-lg max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium">
              Huur campers en caravans, krijg een persoonlijke reisroute, boek campings en regel je uitrusting. Alles op één plek. Voor een zorgeloze reis.
            </p>
            
            {/* HIER GEWIJZIGD: Knoppen verwijzen nu direct naar /reisplanner */}
            <div className="flex flex-col sm:flex-row gap-4 pt-2 justify-center lg:justify-start">
              <Link 
                href="/reisplanner"
                className="bg-gold text-navy font-bold px-6 py-3.5 rounded-full hover:bg-yellow-500 transition shadow-lg flex items-center justify-center space-x-2 text-sm sm:text-base w-full sm:w-auto"
              >
                <span>Plan jouw reis met ReX</span>
                <span>&rarr;</span>
              </Link>
              <button 
                onClick={() => alert('Bekijk de video of handleiding over hoe RoadXplorer ReX werkt!')}
                className="border border-navy/30 bg-white/85 backdrop-blur-sm text-navy font-semibold px-6 py-3.5 rounded-full hover:bg-white transition flex items-center justify-center space-x-2 text-sm sm:text-base w-full sm:w-auto"
              >
                <span>▶ Bekijk hoe het werkt</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative space-y-4">
            {/* Premium route visualization: cards connected to route points */}
            <div className="relative z-10 max-w-sm mx-auto lg:mx-auto lg:ml-0">
              <svg className="w-full h-[340px] lg:h-[380px] block" viewBox="0 0 320 360" fill="none">
                <defs>
                  <marker id="pin" markerWidth="16" markerHeight="16" refX="8" refY="8" markerUnits="strokeWidth">
                    <path d="M8 0 a 6 6 0 0 0 -6 6 c 0 4 6 12 6 12 s 6 -8 6 -12 a 6 6 0 0 0 -6 -6" fill="#0B2735" stroke="#D6A23A" stroke-width="2" />
                    <circle cx="8" cy="10" r="2.5" fill="#D6A23A" />
                  </marker>
                </defs>
                <path
                  d="M40 320 C 120 280 180 200 260 140 C 300 110 320 60 300 20"
                  stroke="#D6A23A" stroke-width="3" marker-start="url(#pin)" marker-mid="url(#pin)" marker-end="url(#pin)" opacity="0.9" />
                <path
                  d="M40 320 C 120 280 180 200 260 140 C 300 110 320 60 300 20"
                  stroke="currentColor" stroke-width="1" stroke-dasharray="6,4" opacity="0.35" />
              </svg>

              {/* Route point cards */}
              <div className="relative -mt-[38px] sm:-mt-[80px] lg:-mt-[120px] space-y-6 lg:space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                  <div className="w-full lg:w-64 bg-white/90 backdrop-blur-sm rounded-2xl p-4 border border-gray-100 shadow-lg flex items-start gap-3 relative pl-[52px]">
                    <div className="absolute -left-4 top-3 w-10 h-10 rounded-full bg-[#D6A23A] flex items-center justify-center shadow-md z-10">
                      <MapPin className="w-5 h-5 text-[#0B2735]" />
                    </div>
                    <div className="h-12 w-12 rounded-xl object-cover bg-gradient-to-br from-teal-200 to-blue-400 flex-shrink-0" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-extrabold text-[#0B2735] leading-tight">Adembenemend uitzicht</h3>
                      <div className="flex items-center gap-1">
                        <span className="text-yellow-500 text-xs font-bold">★★★★★</span>
                      </div>
                    </div>
                  </div>
                  <div className="hidden lg:block h-32 w-px bg-[#D6A23A]/20 self-center -top-16 bottom-0 mx-[-6px]" />
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end gap-4">
                  <div className="w-full lg:w-64 bg-white/90 backdrop-blur-sm rounded-2xl p-4 border border-gray-100 shadow-lg flex items-start gap-3 relative pl-[52px]">
                    <div className="absolute -left-4 top-3 w-10 h-10 rounded-full bg-[#D6A23A] flex items-center justify-center shadow-md z-10">
                      <MapPin className="w-5 h-5 text-[#0B2735]" />
                    </div>
                    <div className="h-12 w-12 rounded-xl object-cover bg-gradient-to-br from-amber-200 to-orange-400 flex-shrink-0" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-extrabold text-[#0B2735] leading-tight">Perfecte camping</h3>
                      <div className="flex items-center gap-1">
                        <span className="text-yellow-500 text-xs font-bold">★★★★★</span>
                      </div>
                    </div>
                  </div>
                  <div className="hidden lg:block h-32 w-px bg-[#D6A23A]/20 self-center -top-8 bottom-0 mx-[-6px]" />
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end gap-4">
                  <div className="w-full lg:w-64 bg-white/90 backdrop-blur-sm rounded-2xl p-4 border border-gray-100 shadow-lg flex items-start gap-3 relative pl-[52px]">
                    <div className="absolute -left-4 top-3 w-10 h-10 rounded-full bg-[#D6A23A] flex items-center justify-center shadow-md z-10">
                      <MapPin className="w-5 h-5 text-[#0B2735]" />
                    </div>
                    <div className="h-12 w-12 rounded-xl object-cover bg-gradient-to-br from-emerald-200 to-green-400 flex-shrink-0" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-extrabold text-[#0B2735] leading-tight">Verborgen parel</h3>
                      <div className="flex items-center gap-1">
                        <span className="text-yellow-500 text-xs font-bold">★★★★★</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ReX Kaart */}
            <div className="bg-white/95 backdrop-blur-md text-navy p-4 md:p-5 rounded-3xl border border-gray-100 shadow-2xl space-y-3 relative z-10 max-w-sm mx-auto lg:mx-auto lg:ml-0 mt-6">
              <div className="flex items-center space-x-3">
                <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-md overflow-hidden shrink-0">
                  <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" />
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

              <Link 
                href="/reisplanner"
                className="w-full bg-navy hover:bg-navy/90 text-white text-xs font-bold py-2.5 rounded-xl transition shadow-md block text-center"
              >
                Maak mijn reisplan &rarr;
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 2. Interactieve Zoekbalk & Resultaten (HomeSearch component) */}
      <section className="w-full -mt-6 sm:-mt-10 px-4 sm:px-6 relative z-30 pb-12">
        <HomeSearch />
      </section>

      {/* 3. USP-balk */}
      <section className="w-full py-12 px-4 sm:px-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 sm:gap-8 text-center items-start">
          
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

      {/* 4. Hoe het werkt & Populaire reizen (Tablet-geoptimaliseerd grid) */}
      <section id="inspiratie" className="bg-white py-16 px-4 sm:px-6 border-t border-gray-100">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-navy">Hoe het werkt</h2>
              <p className="text-gray-500 text-xs mt-1">Van droom tot roadtrip in 4 eenvoudige stappen.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 pt-2">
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

            {/* Hier is de tablet-optimale grid toegepast: sm:grid-cols-2 md:grid-cols-3 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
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
          
          <div className="lg:col-span-8 py-12 sm:py-14 px-6 sm:px-8 md:px-12 grid grid-cols-1 md:grid-cols-5 gap-8 items-center">
            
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

          <div className="lg:col-span-4 relative h-64 sm:h-72 lg:h-full min-h-[300px] overflow-hidden w-full">
            <div 
              className="absolute inset-0 bg-cover bg-center bg-no-repeat w-full h-full lg:[clip-path:polygon(20%_0%,100%_0%,100%_100%,0%_100%)]" 
              style={{ backgroundImage: `url('/homepage background.webp')` }}
            >
              <div className="absolute inset-0 bg-navy/20" />
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <span className="font-handwriting text-white text-3xl sm:text-4xl md:text-5xl tracking-wide drop-shadow-lg text-center rotate-[-6deg]">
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