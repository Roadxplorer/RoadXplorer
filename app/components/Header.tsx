'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Heart, X, Menu, MapPin, Home, Ticket, ArrowRight } from 'lucide-react';
import Button from './Button';
import { translations } from '@/lib/translations';

export const openRex = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('open-rex'));
  }
};

function HeaderContent() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleOpenReisplanner = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/reisplanner?start=1';
    } else {
      router.push('/reisplanner?start=1');
    }
  };

  const handleHeaderSearch = () => {
    window.dispatchEvent(new Event('open-command-palette'));
  };

  useEffect(() => {
    const handler = () => handleOpenReisplanner();
    window.addEventListener('open-rex', handler);
    return () => window.removeEventListener('open-rex', handler);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navClass = (href: string) =>
    pathname === href
      ? 'text-white font-bold border-b-2 border-gold pb-1'
      : 'text-white/70 hover:text-white transition pb-1';

  const isReisplanner = pathname === '/reisplanner';

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#04151E] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_12px_40px_-18px_rgba(0,0,0,0.85)]">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(90deg, rgba(4,21,30,0.93) 0%, rgba(4,21,30,0.42) 40%, rgba(4,21,30,0) 52%)' }}
          />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        </div>
        <div className="relative w-full max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-3 flex items-center justify-between gap-2 lg:gap-4">

          <Link href="/" className="flex items-center space-x-2 xl:space-x-3 shrink-0 touch-target tap-highlight-none">
            <img
              src="/logo.png"
              alt="RoadXplorer"
              className="h-11 sm:h-12 md:h-14 xl:h-16 w-auto object-contain rounded-xl"
            />
            <div className="flex flex-col hidden sm:block">
              <span className="text-base sm:text-lg md:text-xl font-extrabold text-white tracking-tight leading-none">
                Road<span className="text-[#0B7A7B]">X</span>plorer
              </span>
              <span className="text-[10px] md:text-[14px] text-white/60 font-medium tracking-wide mt-1 hidden sm:block">
                Travel smarter. Explore further.
              </span>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center justify-center flex-1 min-w-0 gap-4 2xl:gap-6 text-xs 2xl:text-sm font-medium whitespace-nowrap">
            <Link href="/" className={navClass('/')} title="Home">Home</Link>
            <button
              type="button"
              onClick={handleOpenReisplanner}
              className="text-white/70 hover:text-white transition pb-1 text-left flex items-center gap-1 cursor-pointer font-medium touch-target tap-highlight-none"
            >
              <span>Reisplanner</span>
              <span className="hidden 2xl:inline">(ReX)</span>
              <span className="text-[10px] bg-[#D6A23A]/25 text-[#F4D28A] font-extrabold px-1.5 py-0.2 rounded-full">AI</span>
            </button>
            <Link href="/#inspiratie" className={navClass('/#inspiratie')} title="Populaire routes">Populaire routes</Link>
            <Link href="/over-ons" className={navClass('/over-ons')} title="Over ons">{translations.nav.overOns}</Link>
          </nav>

          <div className="hidden xl:flex items-center gap-1.5 2xl:gap-2 text-sm whitespace-nowrap shrink-0">
            <div className="flex items-center gap-1.5 2xl:gap-2 text-white/85 text-base 2xl:pr-2 2xl:border-r 2xl:border-white/15">
              <button
                title="Zoeken"
                onClick={handleHeaderSearch}
                className="hover:text-gold transition touch-target p-1.5 tap-highlight-none cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>
              <button
                title="Favorieten"
                onClick={() => alert('Je hebt nog geen favorieten opgeslagen.')}
                className="hover:text-gold transition touch-target p-1.5 tap-highlight-none"
              >
                <Heart className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <Link
                href="/#reis-openen"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/20 text-white text-xs font-semibold hover:border-white/50 hover:bg-white/15 transition bg-white/10 shadow-sm touch-target tap-highlight-none"
              >
                <Ticket className="w-4 h-4" />
                <span>Reis openen</span>
              </Link>
              <Button variant="primary" onClick={handleOpenReisplanner}>
                Plan met ReX
              </Button>
            </div>

            <span className="hidden 2xl:flex text-xs font-bold bg-white/10 border border-white/10 px-2.5 py-1.5 rounded text-white/80 items-center">
              <span>NL</span>
            </span>
          </div>

          <div className="flex items-center space-x-2 xl:hidden">
            <button
              type="button"
              onClick={handleOpenReisplanner}
              className="px-4 py-2 rounded-full bg-gold text-navy text-xs font-bold shadow-sm cursor-pointer touch-target tap-highlight-none"
            >
              ReX
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-white hover:bg-white/10 transition focus:outline-none touch-target tap-highlight-none"
              aria-label="Menu openen"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>

        {mobileMenuOpen && (
          <div className="relative xl:hidden bg-[#04151E]/95 backdrop-blur-2xl border-t border-white/10 px-6 py-6 space-y-5 shadow-2xl animate-in slide-in-from-top duration-200">
            <nav className="flex flex-col space-y-3 font-semibold text-sm text-white">
              <Link href="/" className="py-3 border-b border-white/10 flex items-center justify-between touch-target tap-highlight-none">
                <span>Home</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#inspiratie" className="py-3 border-b border-white/10 flex items-center justify-between touch-target tap-highlight-none">
                <span>Populaire routes</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/over-ons" className="py-3 border-b border-white/10 flex items-center justify-between touch-target tap-highlight-none">
                <span>{translations.nav.overOns}</span>
                <span>&rarr;</span>
              </Link>
            </nav>

            <div className="pt-2 flex flex-col space-y-3">
              <Link
                href="/#reis-openen"
                className="flex items-center justify-center space-x-2 py-3.5 rounded-xl border border-white/20 text-white text-xs font-bold bg-white/10 shadow-sm touch-target tap-highlight-none"
              >
                <Ticket className="w-4 h-4" />
                <span>Reis openen met code</span>
              </Link>
              <button
                type="button"
                onClick={() => { setMobileMenuOpen(false); handleOpenReisplanner(); }}
                className="flex items-center justify-center space-x-2 py-3.5 rounded-xl bg-white text-navy text-xs font-bold shadow-sm touch-target tap-highlight-none"
              >
                <span>Plan met ReX</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 safe-area-inset pb-safe shadow-xl">
        <div className="grid grid-cols-3 gap-0">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors ${
              pathname === '/' ? 'text-gold' : 'text-gray-400'
            }`}
            aria-label="Home"
          >
            <Home className={`w-5 h-5 ${pathname === '/' ? 'fill-current' : ''}`} />
            <span className="text-[10px] font-semibold mt-0.5">Home</span>
          </Link>

          <button
            onClick={handleOpenReisplanner}
            className={`flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors ${
              isReisplanner ? 'text-gold' : 'text-gray-400'
            }`}
            aria-label="Reisplanner"
          >
            <MapPin className={`w-5 h-5 ${isReisplanner ? 'fill-current' : ''}`} />
            <span className="text-[10px] font-semibold mt-0.5">Reisplanner</span>
            <span className="text-[8px] bg-gold/20 text-navy font-extrabold px-1 py-0.2 rounded-full -mt-1">AI</span>
          </button>

          <Link
            href="/#reis-openen"
            className="flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors text-gray-400"
            aria-label="Reis openen"
          >
            <Ticket className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Reis openen</span>
          </Link>
        </div>
      </nav>
    </>
  );
}

export default function Header() {
  return (
    <Suspense fallback={<div className="h-16 bg-[#04151E]/80 border-b border-white/10" />}>
      <HeaderContent />
    </Suspense>
  );
}
