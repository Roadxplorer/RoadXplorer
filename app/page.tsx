'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  MessageSquare,
  Sparkles,
  CalendarCheck,
  Heart,
  Clock,
  MapPin
} from 'lucide-react';

type PopulaireReis = {
  land: string;
  aantal: number;
  dagen: number;
  stops: number;
  tags: string[];
};

// Fallback zodat de sectie er altijd premium uitziet, ook zonder opgeslagen data.
const FALLBACK_REIZEN: PopulaireReis[] = [
  { land: 'Noorwegen', aantal: 0, dagen: 14, stops: 8, tags: ['Natuur', 'Bergen'] },
  { land: 'Zuid-Frankrijk', aantal: 0, dagen: 10, stops: 6, tags: ['Zon', 'Culinair'] },
  { land: 'Italië', aantal: 0, dagen: 21, stops: 12, tags: ['Steden', 'Kust'] },
];

const STAP_ICONEN = [MessageSquare, Sparkles, CalendarCheck, Compass];

const REIS_GRADIENTS = [
  'from-[#0B2735] via-[#0B7A7B] to-[#0B2735]',
  'from-[#0B7A7B] via-[#D6A23A] to-[#0B2735]',
  'from-[#D6A23A] via-[#0B7A7B] to-[#0B2735]',
];

// Sfeerbeeldjes bij de ReX-kaart (decoratief).
const INSPIRATIE = [
  { titel: 'Adembenemend uitzicht', pos: 'center 20%' },
  { titel: 'Perfecte camping', pos: 'center 55%' },
  { titel: 'Verborgen parel', pos: 'center 85%' },
];

const REX_PUNTEN = [
  'Route op maat',
  'Geschikte campings',
  'Bezienswaardigheden & praktische tips',
  'Altijd actuele informatie',
];

export default function Home() {
  const [populaireReizen, setPopulaireReizen] = useState<PopulaireReis[]>(FALLBACK_REIZEN);
  const [bewaardeLanden, setBewaardeLanden] = useState<Set<string>>(new Set());

  useEffect(() => {
    let actief = true;
    (async () => {
      try {
        const res = await fetch('/api/populaire-reizen');
        const data = await res.json();
        if (actief && data?.success && Array.isArray(data.reizen) && data.reizen.length > 0) {
          setPopulaireReizen(data.reizen);
        }
      } catch {
        // Stil falen: we houden de fallback-trips.
      }
    })();
    return () => {
      actief = false;
    };
  }, []);

  const toggleBewaard = (land: string) => {
    setBewaardeLanden((prev) => {
      const next = new Set(prev);
      if (next.has(land)) next.delete(land);
      else next.add(land);
      return next;
    });
  };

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

      {/* Background wrapper: één doorlopende afbeelding achter hero + zoekbalk + USP */}
      <div className="relative">
        <div className="absolute inset-0 bg-cover bg-[center_70%] bg-no-repeat" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/70 lg:via-white/50 to-transparent" />
        {/* Misty bottom fade zodat de afbeelding netjes overloopt in de pagina */}
        <div className="absolute left-0 bottom-0 w-full h-40 bg-gradient-to-t from-sand via-sand/70 to-transparent pointer-events-none" />

        {/* 1. Hero Section — links tekst/zoeken/USP, rechts de ReX-kaart */}
        <section className="relative text-navy overflow-hidden -mt-2 pt-4 md:pt-8 pb-10 md:pb-14 px-4 sm:px-6 md:px-8">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-start relative z-10">

            {/* LEFT — tekst, CTA's, zoekbalk & USP */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2 text-center lg:text-left">
                <span className="text-[10px] sm:text-xs tracking-widest text-gray-700 font-bold uppercase block">
                  CAMPERS. CARAVANS. ROUTES. CAMPINGS. UITRUSTING.
                </span>

                <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold leading-[1.05] text-navy">
                  Droom. Plan. Ga. <br />
                  <span className="text-navy">Met de kracht van ReX.</span>
                </h1>

                <p className="text-gray-700 text-sm md:text-base max-w-xl mx-auto lg:mx-0 leading-snug font-medium">
                  Huur campers en caravans, krijg een persoonlijke reisroute, boek campings en regel je uitrusting. Alles op één plek. Voor een zorgeloze reis.
                </p>

                <div className="flex flex-col sm:flex-row gap-2 pt-1 justify-center lg:justify-start">
                  <Link
                    href="/reisplanner"
                    className="bg-gold text-navy font-bold px-5 py-3 rounded-full hover:bg-yellow-500 transition shadow-lg flex items-center justify-center space-x-2 text-sm w-full sm:w-auto"
                  >
                    <span>Plan jouw reis met ReX</span>
                    <span>&rarr;</span>
                  </Link>
                  <button
                    onClick={() => alert('Bekijk de video of handleiding over hoe RoadXplorer ReX werkt!')}
                    className="border border-navy/30 bg-white/85 backdrop-blur-sm text-navy font-semibold px-5 py-3 rounded-full hover:bg-white transition flex items-center justify-center space-x-2 text-sm w-full sm:w-auto"
                  >
                    <span>▶ Bekijk hoe het werkt</span>
                  </button>
                </div>
              </div>

              {/* Zoekbalk */}
              <div className="pt-1">
                <HomeSearch />
              </div>

              {/* USP-balk — 5 iconen met labels */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 text-center items-start pt-1">
                <div className="flex flex-col items-center space-y-1.5">
                  <div className="w-10 h-10 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
                    <Compass className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-bold text-navy max-w-[130px] leading-snug">Slimme reisplanning</p>
                </div>

                <div className="flex flex-col items-center space-y-1.5">
                  <div className="w-10 h-10 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
                    <Van className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Unieke campers & caravans van particulieren</p>
                </div>

                <div className="flex flex-col items-center space-y-1.5">
                  <div className="w-10 h-10 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
                    <Tent className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Geverifieerde campings & accommodaties</p>
                </div>

                <div className="flex flex-col items-center space-y-1.5">
                  <div className="w-10 h-10 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
                    <Backpack className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-bold text-navy max-w-[140px] leading-snug">Kampeeruitrusting huren of kopen</p>
                </div>

                <div className="flex flex-col items-center space-y-1.5 col-span-2 md:col-span-1">
                  <div className="w-10 h-10 rounded-full border-2 border-navy flex items-center justify-center text-navy shadow-sm bg-white">
                    <ShieldCheck className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-bold text-navy max-w-[130px] leading-snug">Veilig en vertrouwd</p>
                </div>
              </div>
            </div>

            {/* RIGHT — ReX-kaart & inspiratie */}
            <div className="lg:col-span-5 relative space-y-4 lg:pt-2">
              {/* Handschrift decor */}
              <div className="hidden 2xl:block absolute -left-40 top-2 z-20 pointer-events-none rotate-[-6deg]">
                <span className="font-handwriting text-white text-2xl leading-tight block drop-shadow-xl">
                  Van idee <br />tot complete <br />
                  <span className="relative text-[#D6A23A]">roadtrip<span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
                </span>
              </div>
              <div className="hidden 2xl:block absolute top-1 right-0 z-20 pointer-events-none rotate-[8deg]">
                <span className="font-handwriting text-white text-2xl leading-tight block drop-shadow-xl text-right">
                  More <br />Adventures <br />Less <br />
                  <span className="relative text-[#D6A23A]">Stress<span className="absolute -bottom-1 left-0 w-full h-[2px] bg-gold rounded"></span></span>
                </span>
              </div>

              {/* ReX-kaart */}
              <div className="relative z-10 w-full max-w-sm mx-auto lg:mx-0">
                <div className="relative overflow-hidden bg-white/95 backdrop-blur-xl text-navy rounded-3xl border border-white/70 ring-1 ring-navy/5 shadow-[0_24px_60px_-20px_rgba(11,39,53,0.45)] p-5 md:p-6 space-y-4">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal via-gold to-teal" />
                  <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full bg-gold/10 blur-2xl pointer-events-none" />

                  <div className="relative flex items-center space-x-3">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal/15 to-gold/15 p-1.5 flex items-center justify-center shadow-md ring-1 ring-navy/5 shrink-0">
                      <div className="w-full h-full rounded-xl bg-white flex items-center justify-center overflow-hidden">
                        <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" />
                      </div>
                    </div>
                    <div>
                      <h4 className="font-extrabold text-base text-navy tracking-tight">RoadXplorer ReX</h4>
                      <p className="text-[11px] text-gray-500 font-medium">Jouw persoonlijke reisassistent</p>
                    </div>
                  </div>

                  <ul className="relative text-xs space-y-2.5 text-gray-700">
                    {REX_PUNTEN.map((punt) => (
                      <li key={punt} className="flex items-center space-x-2.5">
                        <span className="w-4 h-4 rounded-full bg-teal/15 text-teal flex items-center justify-center text-[10px] font-bold shrink-0">✓</span>
                        <span className="font-medium">{punt}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/reisplanner"
                    className="relative w-full bg-navy hover:bg-navy/90 text-white text-xs font-bold py-3 rounded-2xl transition shadow-lg shadow-navy/20 flex items-center justify-center gap-2"
                  >
                    Maak mijn reisplan
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Inspiratie mini-cards */}
              <div className="hidden sm:block w-full max-w-sm mx-auto lg:mx-0 space-y-2.5">
                {INSPIRATIE.map((plek) => (
                  <div key={plek.titel} className="flex items-center gap-3 bg-white/90 backdrop-blur-md rounded-2xl border border-white/70 shadow-lg p-2 pr-3">
                    <div className="relative w-14 h-12 rounded-xl overflow-hidden shrink-0">
                      <div className="absolute inset-0 bg-cover" style={{ backgroundImage: `url('/homepage background.webp')`, backgroundPosition: plek.pos }} />
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-teal text-white flex items-center justify-center shadow ring-2 ring-white">
                        <MapPin className="w-2.5 h-2.5" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-navy leading-tight">{plek.titel}</p>
                      <div className="flex text-gold">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <Star key={i} className="w-3 h-3 fill-gold" />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </section>
      </div>

      {/* 4. Hoe het werkt & Populaire reizen */}
      <section id="inspiratie" className="bg-white py-16 px-4 sm:px-6 border-t border-gray-100">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Hoe het werkt */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="inline-block text-[10px] font-black uppercase tracking-widest text-teal bg-teal/10 px-3 py-1 rounded-full mb-3">In 4 stappen</span>
              <h2 className="text-2xl font-bold text-navy">Hoe het werkt</h2>
              <p className="text-gray-500 text-xs mt-1">Van droom tot roadtrip in 4 eenvoudige stappen.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-2">
              {[
                { num: '01', title: 'Vertel ons je wensen', desc: 'Bestemming, reisduur, reizigers en voorkeuren.' },
                { num: '02', title: 'Ontvang een ReX-reisplan', desc: 'Persoonlijke route, campings en highlights.' },
                { num: '03', title: 'Kies en boek', desc: 'Voertuig, campings en uitrusting in één keer.' },
                { num: '04', title: 'Ga op reis', desc: 'Zorgeloos genieten van jouw avontuur.' }
              ].map((step, idx) => {
                const Icon = STAP_ICONEN[idx] || Compass;
                return (
                  <div key={step.num} className="relative h-full">
                    <div className="h-full bg-white rounded-2xl border border-gray-100 shadow-sm p-5 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 hover:border-gold/40">
                      <div className="flex items-center gap-2.5 mb-4">
                        <span className="w-9 h-9 rounded-xl bg-navy text-white text-xs font-black flex items-center justify-center shadow-sm">{step.num}</span>
                        <span className="w-9 h-9 rounded-xl bg-gold/15 text-gold flex items-center justify-center">
                          <Icon className="w-4 h-4 stroke-[2]" />
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-navy mb-1.5">{step.title}</h3>
                      <p className="text-xs text-gray-500 leading-relaxed">{step.desc}</p>
                    </div>
                    {idx < 3 && (
                      <span className="hidden xl:flex absolute top-1/2 -right-2.5 -translate-y-1/2 w-5 h-5 items-center justify-center rounded-full bg-white border border-gray-100 shadow-sm text-gray-300 z-10">
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Populaire reizen */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex justify-between items-end gap-4">
              <div>
                <span className="inline-block text-[10px] font-black uppercase tracking-widest text-gold bg-gold/10 px-3 py-1 rounded-full mb-3">Meest opgeslagen</span>
                <h2 className="text-2xl font-bold text-navy">Populaire reizen</h2>
                <p className="text-gray-500 text-xs mt-1">De bestemmingen die onze reizigers het vaakst opslaan.</p>
              </div>
              <Link href="/reisplanner" className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-teal hover:underline whitespace-nowrap">
                Alle reizen bekijken <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {populaireReizen.map((trip, idx) => (
                <Link
                  key={trip.land}
                  href="/reisplanner"
                  className="group bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/40"
                >
                  <div className={`relative h-32 bg-gradient-to-br ${REIS_GRADIENTS[idx % REIS_GRADIENTS.length]} flex items-center justify-center overflow-hidden`}>
                    <Mountain className="w-10 h-10 text-white/60 transition-transform duration-500 group-hover:scale-110" />
                    <span className="absolute top-2.5 left-2.5 text-[9px] font-bold bg-white/90 text-navy px-2 py-0.5 rounded-full backdrop-blur-sm shadow-sm">
                      {trip.aantal > 0 ? `${trip.aantal}× opgeslagen` : 'Populair'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleBewaard(trip.land); }}
                      aria-label="Bewaar deze reis"
                      className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full backdrop-blur-sm flex items-center justify-center shadow-sm transition ${bewaardeLanden.has(trip.land) ? 'bg-gold text-navy' : 'bg-white/90 text-navy hover:bg-white'}`}
                    >
                      <Heart className={`w-4 h-4 ${bewaardeLanden.has(trip.land) ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <div className="flex flex-col flex-1 p-4">
                    <h3 className="font-bold text-sm text-navy mb-1">{trip.land}</h3>
                    <p className="text-[11px] text-gray-500 mb-3 flex items-center gap-3">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {trip.dagen} dagen</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {trip.stops} stops</span>
                    </p>
                    <div className="flex flex-wrap gap-1 mt-auto">
                      {(trip.tags.length > 0 ? trip.tags : ['Camperreis']).map((tag, i) => (
                        <span key={i} className="text-[9px] font-semibold bg-sand text-navy px-2 py-0.5 rounded-full border border-gray-200">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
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

            <div className="md:col-span-1 text-center md:border-l md:border-white/10 px-2 space-y-1.5">
              <div className="flex justify-center text-gold mb-1">
                <Users2 className="w-7 h-7" />
              </div>
              <span className="block text-xl md:text-2xl font-bold text-gold">600.000+</span>
              <span className="text-[11px] text-gray-300 leading-tight block">Campers & caravans in Nederland</span>
            </div>

            <div className="md:col-span-1 text-center border-l border-white/10 px-2 space-y-1.5">
              <div className="flex justify-center text-gold mb-1">
                <Leaf className="w-7 h-7" />
              </div>
              <span className="block text-xl md:text-2xl font-bold text-gold">Minder CO₂</span>
              <span className="text-[11px] text-gray-300 leading-tight block">door slim gebruik</span>
            </div>

            <div className="md:col-span-1 text-center border-l border-white/10 px-2 space-y-1.5">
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
