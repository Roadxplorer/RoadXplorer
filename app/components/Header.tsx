'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getUserPlan, PLAN_INFO, type UserPlan } from '@/lib/plan';
import { Search, Heart, User, X, Lock, Mail, LogOut, Menu, MapPin, MessageSquare, Settings, Home, Crown, Ticket } from 'lucide-react';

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
  const router = useRouter();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [plan, setPlan] = useState<UserPlan>('xplorer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      if (session) {
        // Versste metadata ophalen (bv. net door de Stripe-webhook gezet).
        const { data: { user } } = await supabase.auth.getUser();
        setPlan(getUserPlan(user ?? session.user));
      } else {
        setPlan('xplorer');
      }
    }
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
      setPlan(getUserPlan(session?.user ?? null));
    });

    return () => subscription.unsubscribe();
  }, []);

  // Sluit menu bij route wijziging
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleOpenReisplanner = () => {
    router.push('/reisplanner');
  };

  const handleHeaderSearch = () => {
    if (pathname === '/') {
      const el = document.getElementById('reisplanner-search');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = el.querySelector('input');
        window.setTimeout(() => (input as HTMLInputElement | null)?.focus(), 280);
        return;
      }
    }
    window.dispatchEvent(new Event('open-command-palette'));
  };

  // Luisteren naar "open-rex" van andere componenten/pagina's
  useEffect(() => {
    const handler = () => handleOpenReisplanner();
    window.addEventListener('open-rex', handler);
    return () => window.removeEventListener('open-rex', handler);
  }, [isLoggedIn]);

  // Escape sluit modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAuthModal(false);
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
        setPlan(getUserPlan(data.session.user));
        closeAuthModal();
        router.push('/reisplanner');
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
        setPlan(getUserPlan(data.session.user));
        closeAuthModal();
        router.push('/reisplanner');
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setPlan('xplorer');
  };

  // Stijl voor menu-links (actief = vet + gouden streep)
  const navClass = (href: string) =>
    pathname === href
      ? 'text-navy font-bold border-b-2 border-gold pb-1'
      : 'text-gray-600 hover:text-navy transition pb-1';

  // Tier-pill in de Mijn-accountknop (alleen zichtbaar als ingelogd)
  const planPill = (
    <span
      title={PLAN_INFO[plan].tooltip}
      className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full ${PLAN_INFO[plan].pillClass}`}
    >
      {plan === 'xplorer-pro' && <Crown className="w-3 h-3" aria-hidden />}
      {plan === 'xplorer-journey' && <Ticket className="w-3 h-3" aria-hidden />}
      {PLAN_INFO[plan].label}
    </span>
  );

  // Voertuigen- en Uitrusting-links in de header: alleen zichtbaar bij NEXT_PUBLIC_SHOW_VOERTUIGEN=true
  // (dezelfde schakelaar voor beide links; lokaal in .env.local, op Vercel + redeploy). Standaard verborgen.
  const SHOW_VOERTUIGEN_UITRUSTING = process.env.NEXT_PUBLIC_SHOW_VOERTUIGEN === 'true';

  const isReisplanner = pathname === '/reisplanner';
  const isVoertuigen = pathname === '/voertuigen' || pathname.startsWith('/voertuigen/');
  const isAccount = pathname === '/mijn-account' || pathname.startsWith('/mijn-account/');

  return (
    <>
      <header className="bg-gradient-to-b from-white via-white to-[#F8FAFB] backdrop-blur-md border-b border-gray-100 sticky top-0 z-50 shadow-sm">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-3 flex items-center justify-between gap-2 lg:gap-4">

          {/* Logo & Titel */}
          <Link href="/" className="flex items-center space-x-2 xl:space-x-3 shrink-0 touch-target tap-highlight-none">
            <img
              src="/logo.png"
              alt="RoadXplorer"
              className="h-9 sm:h-10 md:h-12 xl:h-14 w-auto object-contain"
            />
            <div className="flex flex-col hidden sm:block">
              <span className="text-base sm:text-lg md:text-xl font-extrabold text-navy tracking-tight leading-none">
                Road<span className="text-gold">X</span>plorer
              </span>
              <span className="text-[9px] md:text-[10px] text-gray-500 font-medium tracking-wide mt-1 hidden sm:block">
                Travel smarter. Explore further.
              </span>
            </div>
          </Link>

          {/* Desktop Navigatiemenu (Alleen zichtbaar op PC / grote schermen >= 1280px) */}
          <nav className="hidden xl:flex items-center justify-center flex-1 min-w-0 gap-4 2xl:gap-6 text-xs 2xl:text-sm font-medium whitespace-nowrap">
            <Link href="/" className={navClass('/')} title="Home">Home</Link>
            {SHOW_VOERTUIGEN_UITRUSTING && <Link href="/voertuigen" className={navClass('/voertuigen')} title="Voertuigen">Voertuigen</Link>}
            <button
              type="button"
              onClick={handleOpenReisplanner}
              className="text-gray-600 hover:text-navy transition pb-1 text-left flex items-center gap-1 cursor-pointer font-medium touch-target tap-highlight-none"
            >
              <span>Reisplanner</span>
              <span className="hidden 2xl:inline">(ReX)</span>
              <span className="text-[10px] bg-[#D6A23A]/20 text-[#0B2735] font-extrabold px-1.5 py-0.2 rounded-full">AI</span>
            </button>
            <Link href="/#inspiratie" className={navClass('/#inspiratie')} title="Populaire routes">Populaire routes</Link>
            <Link href="/#hoe-het-werkt" className={navClass('/#hoe-het-werkt')} title="Hoe het werkt">Hoe het werkt</Link>
            <Link href="/#over-ons" className={navClass('/#over-ons')} title="Over ons">Over ons</Link>
          </nav>

          {/* Actieknoppen rechts (Alleen zichtbaar op PC >= 1280px) */}
          <div className="hidden xl:flex items-center gap-1.5 2xl:gap-2 text-sm whitespace-nowrap shrink-0">
            <div className="flex items-center gap-1.5 2xl:gap-2 text-navy text-base 2xl:pr-2 2xl:border-r 2xl:border-gray-200">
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

            {isLoggedIn ? (
              <div className="flex items-center space-x-2">
                <Link
                  href="/mijn-account"
                  aria-label={`Mijn account (${PLAN_INFO[plan].label})`}
                  className="flex items-center space-x-1 px-4 py-2.5 rounded-full border border-gray-300 text-navy text-xs font-semibold hover:border-navy transition bg-gray-50 shadow-sm touch-target tap-highlight-none"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">Mijn account</span>
                  {planPill}
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-1 px-3.5 py-2.5 rounded-full border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 text-xs font-medium transition touch-target tap-highlight-none"
                  title="Uitloggen"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Uitloggen</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => openAuthModal('signin')}
                  className="flex items-center space-x-1 px-4 py-2.5 rounded-full border border-gray-300 text-navy text-xs font-semibold hover:border-navy transition touch-target tap-highlight-none"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">Inloggen</span>
                </button>
                <button
                  onClick={() => openAuthModal('signup')}
                  className="flex items-center px-4 py-2.5 rounded-full bg-navy text-white text-xs font-semibold hover:bg-navy/90 transition shadow-sm touch-target tap-highlight-none"
                >
                  <span>Registreren</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenReisplanner}
              className="flex items-center space-x-1 px-4 py-2.5 rounded-full bg-gold text-navy text-xs font-semibold hover:bg-yellow-500 transition shadow-sm cursor-pointer touch-target tap-highlight-none"
            >
              <span>Start jouw reis</span>
              <span>&rarr;</span>
            </button>

            <span className="hidden 2xl:flex text-xs font-bold bg-gray-100 px-2.5 py-1.5 rounded text-navy items-center">
              <span>NL</span>
            </span>
          </div>

          {/* Hamburger knop voor Mobiel & Tablet (Zichtbaar op schermen kleiner dan 1280px) */}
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
              className="p-2.5 rounded-xl text-navy hover:bg-gray-100 transition focus:outline-none touch-target tap-highlight-none"
              aria-label="Menu openen"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>

        {/* Mobiel & Tablet Uitschuifmenu */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-t border-gray-100 px-6 py-6 space-y-5 shadow-xl animate-in slide-in-from-top duration-200">
            <nav className="flex flex-col space-y-3 font-semibold text-sm text-navy">
              <Link href="/" className="py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none">
                <span>Home</span>
                <span>&rarr;</span>
              </Link>
              {SHOW_VOERTUIGEN_UITRUSTING && (
                <Link href="/voertuigen" className="py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none">
                  <span>Voertuigen</span>
                  <span>&rarr;</span>
                </Link>
              )}
              <button 
                onClick={() => { handleOpenReisplanner(); setMobileMenuOpen(false); }} 
                className="py-3 border-b border-gray-50 text-left flex items-center justify-between text-teal font-bold touch-target tap-highlight-none"
              >
                <span>Reisplanner (ReX AI)</span>
                <span>🤖</span>
              </button>
              <Link href="/#inspiratie" className="py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none">
                <span>Populaire routes</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#hoe-het-werkt" className="py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none">
                <span>Hoe het werkt</span>
                <span>&rarr;</span>
              </Link>
              <Link href="/#over-ons" className="py-3 border-b border-gray-50 flex items-center justify-between touch-target tap-highlight-none">
                <span>Over ons</span>
                <span>&rarr;</span>
              </Link>
            </nav>

            <div className="pt-2 flex flex-col space-y-3">
              {isLoggedIn ? (
                <>
                  <Link
                    href="/mijn-account"
                    aria-label={`Mijn account (${PLAN_INFO[plan].label})`}
                    className="flex items-center justify-center space-x-2 py-3.5 rounded-xl border border-gray-300 text-navy text-xs font-bold bg-gray-50 shadow-sm touch-target tap-highlight-none"
                  >
                    <User className="w-4 h-4" />
                    <span>Mijn account</span>
                    {planPill}
                  </Link>
                  <button
                    onClick={() => { handleLogout(); setMobileMenuOpen(false); }}
                    className="flex items-center justify-center space-x-2 py-3.5 rounded-xl border border-red-200 text-red-600 bg-red-50 text-xs font-bold transition touch-target tap-highlight-none"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Uitloggen</span>
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => openAuthModal('signin')}
                    className="flex items-center justify-center space-x-1 py-3.5 rounded-xl border border-gray-300 text-navy text-xs font-bold bg-white shadow-sm touch-target tap-highlight-none"
                  >
                    <User className="w-4 h-4" />
                    <span>Inloggen</span>
                  </button>
                  <button
                    onClick={() => openAuthModal('signup')}
                    className="flex items-center justify-center space-x-1 py-3.5 rounded-xl bg-navy text-white text-xs font-bold shadow-sm touch-target tap-highlight-none"
                  >
                    <span>Registreren</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Bottom Navigation Bar - Mobile App Style */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 safe-area-inset pb-safe shadow-xl">
        <div className={`grid ${SHOW_VOERTUIGEN_UITRUSTING ? 'grid-cols-4' : 'grid-cols-3'} gap-0`}>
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
          
          {SHOW_VOERTUIGEN_UITRUSTING && (
            <Link
              href="/voertuigen"
              className={`flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors ${
                isVoertuigen ? 'text-gold' : 'text-gray-400'
              }`}
              aria-label="Voertuigen"
            >
              <Search className="w-5 h-5" />
              <span className="text-[10px] font-semibold mt-0.5">Voertuigen</span>
            </Link>
          )}
          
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
          
          {isLoggedIn ? (
            <Link 
              href="/mijn-account" 
              className={`relative flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors ${
                isAccount ? 'text-gold' : 'text-gray-400'
              }`}
              aria-label={`Account (${PLAN_INFO[plan].label})`}
            >
              {PLAN_INFO[plan].dotClass && (
                <span
                  aria-hidden
                  title={PLAN_INFO[plan].tooltip}
                  className={`absolute top-1.5 right-3 w-2 h-2 rounded-full ring-2 ring-white ${PLAN_INFO[plan].dotClass}`}
                />
              )}
              <User className={`w-5 h-5 ${isAccount ? 'fill-current' : ''}`} />
              <span className="text-[10px] font-semibold mt-0.5">Account</span>
            </Link>
          ) : (
            <button 
              onClick={() => openAuthModal('signin')}
              className="flex flex-col items-center justify-center py-2.5 px-2 touch-target tap-highlight-none transition-colors text-gray-400"
              aria-label="Inloggen"
            >
              <User className="w-5 h-5" />
              <span className="text-[10px] font-semibold mt-0.5">Inloggen</span>
            </button>
          )}
        </div>
      </nav>

      {/* AUTH MODAL: INLOGGEN + REGISTREREN */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 safe-area-inset"
          onClick={closeAuthModal}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative space-y-5 text-navy animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={closeAuthModal} className="absolute top-5 right-5 text-gray-400 hover:text-navy touch-target p-1 tap-highlight-none">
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
                className={`flex-1 py-3 rounded-xl transition touch-target tap-highlight-none ${authMode === 'signin' ? 'bg-white text-navy shadow-sm' : 'text-gray-500 hover:text-navy'}`}
              >
                Inloggen
              </button>
              <button
                type="button"
                onClick={() => switchAuthMode('signup')}
                className={`flex-1 py-3 rounded-xl transition touch-target tap-highlight-none ${authMode === 'signup' ? 'bg-white text-navy shadow-sm' : 'text-gray-500 hover:text-navy'}`}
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
                className="w-full bg-gold hover:bg-yellow-500 text-navy font-bold py-3.5 rounded-xl transition shadow text-xs mt-2 disabled:opacity-60 disabled:cursor-not-allowed touch-target tap-highlight-none"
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