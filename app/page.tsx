'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import RexHeroSearch from '@/app/components/rex-hero-search';
import ReisCodeOpen from '@/app/components/reis-code-open';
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
  Sparkles,
  CalendarCheck,
  Heart,
  Clock,
  MapPin,
  Check,
  Play,
  Route,
} from 'lucide-react';

type PopulaireReis = {
  land: string;
  aantal: number;
  dagen: number;
  stops: number;
  tags: string[];
};

const REIS_GRADIENTS = [
  'from-[#0B2735] via-[#0B7A7B] to-[#0B2735]',
  'from-[#0B7A7B] via-[#D6A23A] to-[#0B2735]',
  'from-[#D6A23A] via-[#0B7A7B] to-[#0B2735]',
];

const HOMEPAGE_BG = '/homepage%20background%20v2%20.jpeg';

const FEATURES = [
  { icon: Route, titel: 'Voertuigspecifieke routes', sub: 'Geen te smalle wegen' },
  { icon: CalendarCheck, titel: 'Dag-tot-dag planning', sub: 'Rijd in jouw eigen tempo' },
  { icon: Tent, titel: 'Geselecteerde campings', sub: 'Getest voor jouw setup' },
  { icon: Compass, titel: 'Verborgen parels', sub: 'Buiten de gebaande paden' },
  { icon: ShieldCheck, titel: 'Altijd actueel', sub: 'Live tolwegen, ferry & regels' },
];

function RoutePin({
  positionClass,
  titel,
  sub,
  icon: Icon,
  bgPos,
}: {
  positionClass: string;
  titel: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  bgPos: string;
}) {
  return (
    <div className={`absolute ${positionClass} z-20 flex flex-col items-center pointer-events-none`}>
      <div className="relative flex flex-col items-center drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 border-2 border-white flex items-center justify-center shadow-xl">
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#0B7A7B]" />
        </div>
        <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[9px] border-l-transparent border-r-transparent border-t-white/95 -mt-px" />
      </div>
      <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/20 bg-[#071B25]/80 backdrop-blur-xl px-2 py-1.5 shadow-2xl">
        <span
          className="w-10 h-10 rounded-lg overflow-hidden border border-white/20 shrink-0 bg-cover"
          style={{ backgroundImage: `url('${HOMEPAGE_BG}')`, backgroundPosition: bgPos }}
        />
        <div className="min-w-0 pr-1">
          <p className="text-[10px] font-black text-white leading-tight whitespace-nowrap">{titel}</p>
          <p className="text-[9px] font-medium text-white/65 leading-tight mt-0.5 whitespace-nowrap">{sub}</p>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [populaireReizen, setPopulaireReizen] = useState<PopulaireReis[]>([]);
  const [populaireLaadt, setPopulaireLaadt] = useState(true);
  const [bewaardeLanden, setBewaardeLanden] = useState<Set<string>>(new Set());

  useEffect(() => {
    let actief = true;
    (async () => {
      try {
        const res = await fetch('/api/populaire-reizen?limit=6', { cache: 'no-store' });
        const data = await res.json();
        if (actief && data?.success && Array.isArray(data.reizen)) {
          setPopulaireReizen(data.reizen);
        }
      } catch {
        if (actief) setPopulaireReizen([]);
      } finally {
        if (actief) setPopulaireLaadt(false);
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
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans overflow-x-hidden">
      {/* ============================================================ */}
      {/* HERO — full-bleed Noorwegen-achtergrond met ReX-zoekbalk     */}
      {/* ============================================================ */}
      <section className="relative overflow-hidden bg-[#04151E] text-white">
        <div className="absolute inset-0">
          <Image
            src={HOMEPAGE_BG}
            alt="Camper op een bergweg langs een fjord in Noorwegen"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#04151E]/95 via-[#051A24]/72 to-[#04151E]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#04151E]/85 via-transparent to-[#04151E]/35" />
        </div>

        {/* Gouden topografische contourlijnen links */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-[2] w-[72%] lg:w-[60%]"
          aria-hidden="true"
          style={{
            maskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 42%, rgba(0,0,0,0.25) 72%, transparent 96%)',
            WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 42%, rgba(0,0,0,0.25) 72%, transparent 96%)',
          }}
        >
          <svg className="h-full w-full" viewBox="0 0 900 720" preserveAspectRatio="xMinYMid slice" fill="none">
            <g stroke="#D6A23A" strokeWidth="1.15" strokeLinecap="round" vectorEffect="non-scaling-stroke">
              <path d="M-80 38 C 70 15, 190 32, 275 72 C 350 108, 410 155, 505 150 C 610 145, 690 88, 800 96 C 870 101, 930 118, 990 110" opacity="0.34" />
              <path d="M-90 86 C 55 58, 175 70, 260 110 C 340 148, 395 198, 495 195 C 605 192, 685 135, 795 142 C 870 147, 935 160, 1000 150" opacity="0.30" />
              <path d="M-80 136 C 60 108, 180 118, 255 158 C 335 200, 390 246, 492 242 C 600 238, 680 184, 790 188 C 870 191, 935 205, 1000 195" opacity="0.27" />
              <path d="M-100 188 C 40 160, 160 172, 245 210 C 330 250, 385 300, 490 294 C 605 288, 680 236, 790 238 C 875 240, 940 252, 1010 240" opacity="0.25" />
              <path d="M-90 242 C 35 214, 145 228, 230 268 C 315 310, 375 356, 480 348 C 600 339, 690 288, 795 288 C 880 288, 950 302, 1020 288" opacity="0.22" />
              <path d="M-100 300 C 25 273, 136 288, 220 326 C 308 366, 370 415, 478 406 C 595 396, 690 345, 800 344 C 885 343, 955 357, 1025 342" opacity="0.20" />
              <path d="M-70 362 C 50 335, 150 348, 232 386 C 318 426, 380 478, 485 468 C 600 457, 700 405, 810 404 C 890 403, 960 417, 1030 402" opacity="0.17" />
              <path d="M-80 428 C 40 402, 140 414, 222 452 C 308 492, 368 542, 472 532 C 590 520, 695 470, 808 468 C 888 467, 958 480, 1030 464" opacity="0.15" />
              <path d="M-40 498 C 70 472, 160 486, 242 522 C 328 560, 390 610, 490 600 C 600 589, 700 540, 812 538 C 890 537, 960 550, 1030 534" opacity="0.12" />
              <path d="M20 578 C 120 556, 205 568, 280 602 C 362 639, 425 682, 520 674 C 625 665, 720 620, 825 618 C 895 617, 960 628, 1030 614" opacity="0.10" />
            </g>
            <g stroke="#8FE3DB" strokeWidth="0.9" strokeLinecap="round" opacity="0.10">
              <path d="M-60 62 C 90 36, 205 50, 290 90 C 365 125, 420 170, 512 165 C 620 160, 700 105, 810 112" />
              <path d="M-55 212 C 75 186, 185 198, 265 238 C 345 278, 400 326, 500 320 C 612 312, 692 260, 800 260" />
              <path d="M-60 392 C 65 364, 165 377, 248 414 C 332 453, 392 505, 496 495 C 608 484, 704 434, 814 432" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 mx-auto max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-16 pt-8 sm:pt-12 lg:pt-16 pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center min-h-[540px] lg:min-h-[640px]">
            {/* LEFT — tekst, voertuigtabs, ReX search, CTA's */}
            <div className="lg:col-span-7 xl:col-span-7 space-y-5 sm:space-y-6 max-w-[860px]">
              <div className="space-y-4">
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.16em] text-white/80 backdrop-blur-sm">
                  De intelligente reisplanner voor camper, caravan &amp; auto
                </span>

                <h1
                  className="text-[clamp(2.25rem,3.6vw,3.9rem)] font-bold leading-[1.05] tracking-tight text-white drop-shadow-lg"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  Droom. Plan. Ga.
                  <br />
                  Met de <span className="text-[#D9AC55]">kracht van ReX.</span>
                </h1>

                <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed font-medium">
                  Vul je voertuig en wensen in. ReX creëert binnen 2 minuten jouw ultieme roadtrip op maat — inclusief
                  gecontroleerde routes, verborgen campings en unieke ontdekkingen.
                </p>
              </div>

              <RexHeroSearch />

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  href="/reisplanner"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] font-black text-sm px-6 py-3.5 shadow-lg shadow-black/25 transition"
                >
                  Plan jouw reis met ReX
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#inspiratie"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 hover:bg-white/15 text-white font-bold text-sm px-6 py-3.5 backdrop-blur-md transition"
                >
                  <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                    <Play className="w-3 h-3 fill-current" />
                  </span>
                  Bekijk de video
                </a>
              </div>

              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-white/80">
                {['Voertuigvriendelijke routes', 'Premium campings', '100% Gepersonaliseerd'].map((tekst) => (
                  <li key={tekst} className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#E9C16F]" />
                    {tekst}
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <ReisCodeOpen variant="dark" />
              </div>
            </div>

            {/* RIGHT — routekaart met echte markers, foto-kaartjes en route-lijn */}
            <div className="hidden lg:block lg:col-span-5 relative h-[600px]" aria-hidden="true">
              {/* Mini-kaart label */}
              <div className="absolute left-0 top-1 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#071B25]/65 backdrop-blur-md px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-white/80">
                <Route className="w-3.5 h-3.5 text-[#E9C16F]" /> Routekaart · Noorwegen
              </div>

              {/* Gestippelde route */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 760 600" preserveAspectRatio="none" fill="none">
                <path
                  d="M95 430 C 190 390, 235 330, 345 315 S 520 245, 610 160"
                  stroke="#E9C16F"
                  strokeWidth="2.2"
                  strokeDasharray="7 10"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <circle cx="95" cy="430" r="6" fill="#E9C16F" />
                <circle cx="610" cy="160" r="6" fill="#E9C16F" />
              </svg>

              {/* Route status card */}
              <div className="absolute top-0 right-0 z-10 w-[270px] rounded-2xl border border-white/20 bg-[#34484B]/70 backdrop-blur-xl shadow-2xl p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-white/85">
                  <span className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5 text-[#E9C16F]" />
                  </span>
                  RoadXplorer ReX — Jouw reisassistent
                </div>
                <p className="mt-3 text-lg font-black text-white flex items-center gap-2">
                  Route gereed! <span className="text-base">🧭</span>
                </p>
                <p className="text-xs font-semibold text-white/75 mt-0.5">1.420 km · 14 dagen · 18 stops</p>
                <ul className="mt-3 space-y-1.5 text-[11px] font-medium text-white/85">
                  {['Route berekend voor Camper & Caravan', 'Geschikte campings geselecteerd', '12 verborgen parels toegevoegd'].map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <Check className="w-3 h-3 text-[#8FE3DB] shrink-0" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Locatie-pins met foto-kaartjes */}
              <RoutePin
                positionClass="left-[2%] top-[58%]"
                titel="Fjord Camping"
                sub="Camping aan het water"
                icon={Tent}
                bgPos="35% 70%"
              />
              <RoutePin
                positionClass="left-[34%] top-[44%]"
                titel="Verborgen Meer"
                sub="Verborgen parel"
                icon={Mountain}
                bgPos="55% 45%"
              />
              <RoutePin
                positionClass="left-[60%] top-[33%]"
                titel="Trollstigen Uitzicht"
                sub="Uitzichtpunt · 85 km"
                icon={MapPin}
                bgPos="70% 25%"
              />

              {/* Dagkaart */}
              <div className="absolute right-0 bottom-[92px] z-10 w-[255px] rounded-2xl border border-white/20 bg-[#34484B]/70 backdrop-blur-xl shadow-2xl p-3.5">
                <p className="text-[11px] font-black text-white">Dag 4: Geiranger naar Trollstigen</p>
                <p className="mt-1.5 text-[10px] font-medium text-white/80 flex items-center gap-1.5">
                  <Route className="w-3 h-3 text-[#8FE3DB]" /> 85 km · 1u 45m rijden
                </p>
                <p className="text-[10px] font-medium text-white/80 flex items-center gap-1.5 mt-1">
                  <MapPin className="w-3 h-3 text-[#E9C16F]" /> Stop: Gudbrandsjuvet
                </p>
              </div>

              {/* Review-kaart met foto */}
              <div className="absolute left-0 bottom-0 z-10 w-[270px] rounded-2xl border border-white/20 bg-[#34484B]/70 backdrop-blur-xl shadow-2xl p-3 flex items-center gap-3">
                <span
                  className="w-14 h-14 rounded-xl border border-white/20 shrink-0 bg-cover shadow-inner"
                  style={{ backgroundImage: `url('${HOMEPAGE_BG}')`, backgroundPosition: '62% 42%' }}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-white">Noorwegen Klassieker</p>
                  <div className="flex items-center gap-0.5 mt-0.5 text-[#E9C16F]">
                    {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="w-2.5 h-2.5 fill-current" />)}
                  </div>
                  <p className="text-[9px] font-medium text-white/65 mt-0.5">4.9/5 · 1.2k reizen</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Donkere featurebalk */}
        <div className="relative z-10 border-t border-white/10 bg-[#04151E]/78 backdrop-blur-md">
          <div className="mx-auto max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-16 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 xl:gap-8">
              {FEATURES.map(({ icon: Icon, titel, sub }) => (
                <div key={titel} className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-[#E9C16F] shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-white leading-tight">{titel}</p>
                    <p className="text-[10px] font-medium text-white/60 leading-tight mt-0.5">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* HOE HET WERKT & POPULAIRE REIZEN                              */}
      {/* ============================================================ */}
      {/* ============================================================ */}
      {/* POPULAIRE REIZEN — dynamisch uit opgeslagen reizen            */}
      {/* ============================================================ */}
      <section id="inspiratie" className="bg-white py-16 px-4 sm:px-8 lg:px-12 xl:px-16 border-t border-gray-100 scroll-mt-24">
        <div className="w-full max-w-[1680px] mx-auto space-y-7">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
            <div>
              <span className="inline-block text-[10px] font-black uppercase tracking-widest text-gold bg-gold/10 px-3 py-1 rounded-full mb-3">Meest opgeslagen</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy">Populaire reizen</h2>
              <p className="text-gray-500 text-xs sm:text-sm mt-1">Live samengesteld uit de reizen die onze reizigers het vaakst opslaan.</p>
            </div>
            <Link href="/reisplanner" className="inline-flex items-center gap-1 text-xs font-bold text-teal hover:underline whitespace-nowrap">
              Alle reizen bekijken <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {populaireLaadt ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden animate-pulse">
                  <div className="h-32 bg-gray-200" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-1/2 rounded bg-gray-200" />
                    <div className="h-3 w-2/3 rounded bg-gray-100" />
                    <div className="h-3 w-1/3 rounded bg-gray-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : populaireReizen.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {populaireReizen.map((trip, idx) => (
                <Link
                  key={trip.land}
                  href={`/reisplanner?destination=${encodeURIComponent(trip.land)}&vehicle=camper`}
                  className="group bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/40"
                >
                  <div className={`relative h-32 bg-gradient-to-br ${REIS_GRADIENTS[idx % REIS_GRADIENTS.length]} flex items-center justify-center overflow-hidden`}>
                    <Mountain className="w-10 h-10 text-white/60 transition-transform duration-500 group-hover:scale-110" />
                    <span className="absolute top-2.5 left-2.5 text-[9px] font-bold bg-white/90 text-navy px-2 py-0.5 rounded-full backdrop-blur-sm shadow-sm">
                      {trip.aantal > 0 ? `${trip.aantal}× opgeslagen` : 'Opgeslagen reis'}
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
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {trip.dagen > 0 ? `${trip.dagen} dagen` : 'Flexibele duur'}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {trip.stops > 0 ? `${trip.stops} stops` : 'Route op maat'}</span>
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
          ) : (
            <div className="rounded-3xl border border-dashed border-gray-300 bg-[#F8FAFB] px-6 py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-white border border-gray-200 shadow-sm mx-auto flex items-center justify-center text-[#0B7A7B]">
                <Compass className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-black text-navy">Nog geen opgeslagen reizen</h3>
              <p className="mt-1 text-xs text-gray-500 max-w-md mx-auto">
                Zodra reizigers hun reis opslaan, verschijnen de meest gekozen bestemmingen hier automatisch.
              </p>
              <Link
                href="/reisplanner"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6A23A] hover:bg-[#e3b453] text-[#0B2735] font-black text-xs px-5 py-3 transition"
              >
                Plan de eerste reis <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>


      {/* ============================================================ */}
      {/* FOOTER                                                        */}
      {/* ============================================================ */}
      <footer id="over-ons" className="bg-navy text-white relative overflow-hidden scroll-mt-24">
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
              <span className="text-[11px] text-gray-300 leading-tight block">Campers &amp; caravans in Nederland</span>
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
              style={{ backgroundImage: `url('${HOMEPAGE_BG}')` }}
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
