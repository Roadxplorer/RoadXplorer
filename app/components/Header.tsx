'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Search, Heart, User, X, Lock, Mail, LogOut, Menu } from 'lucide-react';

type AuthMode = 'signin' | 'signup';

/**
 * Open de ReX-reisplanner vanaf ELKE pagina (bijv. een knop in de hero):
 *
 *   import { openRex } from '@/components/Header';
 *   <button onClick={openRex}>Plan jouw reis met ReX</button>
 */
export const openRex = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('open-rex'));
  }
};

function HeaderContent() {
  const pathname = usePathname();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // ReX modal
  const [showAiModal, setShowAiModal] = useState(false);

  // Auth modal (inloggen + registreren)
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  // Auth status bijhouden
  useEffect(() => {
    async function checkUser() {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
    }
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Sluit menu bij route wijziging
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Luisteren naar "open-rex" van andere componenten/pagina's
  useEffect(() => {
    const handler = () => setShowAiModal(true);
    window.addEventListener('open-rex', handler);
    return () => window.removeEventListener('open-rex', handler);
  }, []);

  // Escape sluit modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAuthModal(false);
        setShowAiModal(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openAuthModal = (mode: AuthMode) => {
    setAuthMode(mode);
    setAuthError(null);
    setAuthSuccess(null);
    setShowAuthModal(true);
    setMobileMenuOpen(false);
  };

  const closeAuthModal = () => {
    setShowAuthModal(false);
    setAuthError(null);
    setAuthSuccess(null);
    setPassword('');
  };

  const switchAuthMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setAuthError(null);
    setAuthSuccess(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (authMode === 'signup' && password.length < 6) {
      setAuthError('Je wachtwoord moet minimaal 6 tekens bevatten.');
      return;
    }

    setAuthLoading(true);

    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name, stripe_onboarded: false },
        },
      });

      setAuthLoading(false);

      if (error) {
        setAuthError('Registreren mislukt: ' + error.message);
        return;
      }

      if (data.session) {
        setIsLoggedIn(true);
        closeAuthModal();
      } else {
        setAuthSuccess('✨ Account aangemaakt! Check je e-mail en bevestig je adres om in te loggen.');
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      setAuthLoading(false);

      if (error) {
        setAuthError('Inloggen mislukt: ' + error.message);
        return;
      }

      if (data.session) {
        setIsLoggedIn(true);
        closeAuthModal();
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
  };

  // Stijl voor menu-links (actief = vet + gouden streep)
  const navClass = (href: string) =>
    pathname === href
      ? 'text-navy font-bold border-b-2 border-gold pb-1'
      : 'text-gray-600 hover:text-navy transition pb-1';

  return (
    <>
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">

          {/* Logo & Titel */}
          <Link href="/" className="flex items-center space-x-3 shrink-0 mr-4">
            <img
              src="/logo.png"
              alt="RoadXplorer"
              className="h-10 sm:h-12 md:h-16 w-auto object-contain"
            />
            <div className="flex flex-col">
              <span className="text-base sm:text-lg md:text-xl font-extrabold text-navy tracking-tight leading-none">
                Road<span className="text-gold">X</span>plorer
              </span>
              <span className="text-[9px] md:text-[10px] text-gray-500 font-medium tracking-wide mt-1 hidden sm:block">
                Travel smarter. Explore further.
              </span>
            </div>
          </Link>

          {/* Desktop Navigatiemenu (Alleen zichtbaar op PC / grote schermen >= 1024px) */}
          <nav className="hidden lg:flex items-center space-x-3 xl:space-x-5 text-xs xl:text-sm font-medium whitespace-nowrap shrink-0">
            <Link href="/" className={navClass('/')}>Home</Link>
            <Link href="/voertuigen" className={navClass('/voertuigen')}>Voertuigen</Link>
            <button onClick={() => setShowAiModal(true)} className="text-gray-600 hover:text-navy transition pb-1 text-left">
              Reisplanner (ReX)
            </button>
            <Link href="/#campings" className="text-gray-600 hover:text-navy transition pb-1">Campings</Link>
            <Link href="/#uitrusting" className="text-gray-600 hover:text-navy transition pb-1">Uitrusting</Link>
            <Link href="/#inspiratie" className="text-gray-600 hover:text-navy transition pb-1">Inspiratie</Link>
            <Link href="/#over-ons" className="text-gray-600 hover:text-navy transition pb-1">Over ons</Link>
          </nav>

          {/* Actieknoppen rechts (Alleen zichtbaar op PC >= 1024px) */}
          <div className="hidden lg:flex items-center space-x-2 text-sm whitespace-nowrap shrink-0">
            <div className="flex items-center space-x-2 text-navy text-base pr-2 border-r border-gray-200">
              <button title="Zoeken" className="hover:text-gold transition"><Search className="w-4 h-4" /></button>
              <button
                title="Favorieten"
                onClick={() => alert('Je hebt nog geen favorieten opgeslagen.')}
                className="hover:text-gold transition"
              >
                <Heart className="w-4 h-4" />
              </button>
            </div>

            {isLoggedIn ? (
              <div className="flex items-center space-x-2">
                <Link
                  href="/mijn-account"
                  className="flex items-center space-x-1 px-3.5 py-2 rounded-full border border-gray-300 text-navy text-xs font-semibold hover:border-navy transition bg-gray-50 shadow-sm"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Mijn account</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-1 px-3 py-2 rounded-full border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 text-xs font-medium transition"
                  title="Uitloggen"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Uitloggen</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => openAuthModal('signin')}
                  className="flex items-center space-x-1 px-3.5 py-2 rounded-full border border-gray-300 text-navy text-xs font-semibold hover:border-navy transition"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Inloggen</span>
                </button>
                <button
                  onClick={() => openAuthModal('signup')}
                  className="flex items-center px-3.5 py-2 rounded-full bg-navy text-white text-xs font-semibold hover:bg-navy/90 transition shadow-sm"
                >
                  <span>Registreren</span>
                </button>
              </div>
            )}

            <button
              onClick={() => setShowAiModal(true)}
              className="flex items-center space-x-1 px-3.5 py-2 rounded-full bg-gold text-navy text-xs font-semibold hover:bg-yellow-500 transition shadow-sm"
            >
              <span>Start jouw reis</span>
              <span>&rarr;</span>
            </button>

            <span className="text-xs font-bold bg-gray-100 px-2 py-1.5 rounded text-navy flex items-center space-x-1">
              <span>🇳🇱</span>
              <span>NL</span>
            </span>
          </div>

          {/* Hamburger knop voor Mobiel & Tablet (Zichtbaar op schermen kleiner dan 1024px) */}
          <div className="flex items-center space-x-2 lg:hidden">
            <button
              onClick={() => setShowAiModal(true)}
              className="px-3 py-1.5 rounded-full bg-gold text-navy text-xs font-bold shadow-sm"
            >
              ReX
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-navy hover:bg-gray-100 transition focus:outline-none"
              aria-label="Menu openen"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>

        {/* Mobiel & Tablet Uitschuifmenu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-gray-100 px-6 py-6 space-y-5 shadow-xl animate-in slide-in-from-top duration-200">
            <nav className="flex flex-col space-y-3 font-semibold text-sm text-navy">
              <Link href="/" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Home</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/voertuigen" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Voertuigen</span>
                <span>&rarr;</span>
              </Link>
              <button 
                onClick={() => { setShowAiModal(true); setMobileMenuOpen(false); }} 
                className="py-2 border-b border-gray-50 text-left flex items-center justify-between text-teal font-bold"
              >
                <span>Reisplanner (ReX AI)</span>
                <span>🤖</span>
              </button>
              <Link href="/#campings" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Campings</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#uitrusting" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Uitrusting</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#inspiratie" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Inspiratie</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#over-ons" className="py-2 border-b border-gray-50 flex items-center justify-between">
                <span>Over ons</span>
                <span>&rarr;</span>
              </Link>
            </nav>

            <div className="pt-2 flex flex-col space-y-3">
              {isLoggedIn ? (
                <>
                  <Link
                    href="/mijn-account"
                    className="flex items-center justify-center space-x-2 py-3 rounded-xl border border-gray-300 text-navy text-xs font-bold bg-gray-50 shadow-sm"
                  >
                    <User className="w-4 h-4" />
                    <span>Mijn account</span>
                  </Link>
                  <button
                    onClick={() => { handleLogout(); setMobileMenuOpen(false); }}
                    className="flex items-center justify-center space-x-2 py-3 rounded-xl border border-red-200 text-red-600 bg-red-50 text-xs font-bold transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Uitloggen</span>
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => openAuthModal('signin')}
                    className="flex items-center justify-center space-x-1 py-3 rounded-xl border border-gray-300 text-navy text-xs font-bold bg-white shadow-sm"
                  >
                    <User className="w-4 h-4" />
                    <span>Inloggen</span>
                  </button>
                  <button
                    onClick={() => openAuthModal('signup')}
                    className="flex items-center justify-center space-x-1 py-3 rounded-xl bg-navy text-white text-xs font-bold shadow-sm"
                  >
                    <span>Registreren</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* AUTH MODAL: INLOGGEN + REGISTREREN */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeAuthModal}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative space-y-5 text-navy animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={closeAuthModal} className="absolute top-5 right-5 text-gray-400 hover:text-navy">
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2">
              <h3 className="text-2xl font-extrabold">
                {authMode === 'signin' ? 'Inloggen bij RoadXplorer' : 'Account aanmaken'}
              </h3>
              <p className="text-xs text-gray-500">
                {authMode === 'signin'
                  ? 'Voer je inloggegevens in om direct naar je account te gaan'
                  : 'Maak een gratis account aan om te starten'}
              </p>
            </div>

            <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => switchAuthMode('signin')}
                className={`flex-1 py-2.5 rounded-xl transition ${authMode === 'signin' ? 'bg-white text-navy shadow-sm' : 'text-gray-500 hover:text-navy'}`}
              >
                Inloggen
              </button>
              <button
                type="button"
                onClick={() => switchAuthMode('signup')}
                className={`flex-1 py-2.5 rounded-xl transition ${authMode === 'signup' ? 'bg-white text-navy shadow-sm' : 'text-gray-500 hover:text-navy'}`}
              >
                Registreren
              </button>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-100 text-red-700 text-xs font-medium rounded-xl p-3">
                {authError}
              </div>
            )}
            {authSuccess && (
              <div className="bg-green-50 border border-green-100 text-green-700 text-xs font-medium rounded-xl p-3">
                {authSuccess}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4 text-left">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Volledige naam</label>
                  <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                    <User className="w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Bijv. Jan de Vries"
                      className="bg-transparent text-xs w-full outline-none text-navy"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">E-mailadres</label>
                <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jouw@email.nl"
                    className="bg-transparent text-xs w-full outline-none text-navy"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Wachtwoord</label>
                <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                  <Lock className="w-4 h-4 text-gray-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="bg-transparent text-xs w-full outline-none text-navy"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-gold hover:bg-yellow-500 text-navy font-bold py-3 rounded-xl transition shadow text-xs mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {authLoading
                  ? 'Bezig...'
                  : authMode === 'signin'
                  ? <>Inloggen &rarr;</>
                  : <>Account aanmaken &rarr;</>}
              </button>
            </form>

            <p className="text-center text-xs text-gray-500">
              {authMode === 'signin' ? (
                <>
                  Nog geen account?{' '}
                  <button type="button" onClick={() => switchAuthMode('signup')} className="font-bold text-navy hover:underline">
                    Registreer hier
                  </button>
                </>
              ) : (
                <>
                  Heb je al een account?{' '}
                  <button type="button" onClick={() => switchAuthMode('signin')} className="font-bold text-navy hover:underline">
                    Log hier in
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* REX AI MODAL */}
      {showAiModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAiModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 space-y-6 relative shadow-2xl text-navy animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowAiModal(false)}
              className="absolute top-6 right-6 p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-teal flex items-center justify-center text-white text-xl font-bold shadow-md">
                🤖
              </div>
              <div>
                <h3 className="text-xl font-bold">RoadXplorer ReX AI</h3>
                <p className="text-xs text-gray-500">Jouw persoonlijke reisassistent</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">Waar wil je naartoe op avontuur?</label>
                <input type="text" placeholder="Bijv. Scandinavië, Alpen, Zuid-Frankrijk..." className="w-full p-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-navy" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">Hoeveel dagen duurt je reis?</label>
                <input type="text" placeholder="Bijv. 14 dagen" className="w-full p-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-navy" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">Wat zijn je favoriete activiteiten?</label>
                <input type="text" placeholder="Bijv. Natuur, rustige campings, wandelen" className="w-full p-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-navy" />
              </div>
            </div>

            <button
              onClick={() => {
                alert('ReX is je persoonlijke reisplan aan het genereren! Een moment geduld...');
                setShowAiModal(false);
              }}
              className="w-full bg-gold hover:bg-yellow-500 text-navy font-bold py-3.5 rounded-xl transition shadow-md"
            >
              Genereer mijn ReX Roadtrip &rarr;
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default function Header() {
  return (
    <Suspense fallback={<div className="h-16 bg-white border-b border-gray-100" />}>
      <HeaderContent />
    </Suspense>
  );
}