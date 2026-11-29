'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { 
  Compass, 
  Map, 
  Tent, 
  Backpack, 
  Camera, 
  Calendar, 
  BarChart3, 
  Star, 
  LayoutDashboard, 
  X,
  Van,
  HelpCircle,
  Building2,
  Users2,
  ArrowLeft
} from 'lucide-react';

export default function LoginPage() {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'forgot' | 'update'>('login');
  const [role, setRole] = useState<'reiziger' | 'verhuurder' | 'beide'>('reiziger');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Controleer of de gebruiker binnenkomt via een wachtwoord-herstel link
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthView('update');
        setErrorMessage('');
        setSuccessMessage('');
        setShowLoginModal(true);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const openModal = (selectedRole: 'reiziger' | 'verhuurder' | 'beide') => {
    setRole(selectedRole);
    setErrorMessage('');
    setSuccessMessage('');
    setAuthView('login');
    setShowLoginModal(true);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setErrorMessage('Inloggen mislukt: ' + error.message);
    } else {
      setShowLoginModal(false);
      if (role === 'verhuurder') {
        window.location.href = '/verhuurder-dashboard';
      } else if (role === 'beide') {
        window.location.href = '/mijn-account?mode=gecombineerd';
      } else {
        window.location.href = '/';
      }
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    const { error } = await supabase.auth.resetPasswordForEmail(email);

    setLoading(false);

    if (error) {
      setErrorMessage('Verzenden mislukt: ' + error.message);
    } else {
      setSuccessMessage('E-mail verzonden! Controleer je inbox om je wachtwoord te resetten.');
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    setLoading(false);

    if (error) {
      setErrorMessage('Bijwerken mislukt: ' + error.message);
    } else {
      setSuccessMessage('Je wachtwoord is succesvol gewijzigd! Je wordt doorgestuurd...');
      setTimeout(() => {
        setShowLoginModal(false);
        window.location.href = '/';
      }, 2000);
    }
  };

  const getRoleTitle = () => {
    if (role === 'verhuurder') return 'Verhuurder';
    if (role === 'beide') return 'Verhuurder / Reiziger';
    return 'Reiziger';
  };

  return (
    <div className="min-h-screen relative bg-slate-900 text-white font-sans flex flex-col justify-between overflow-x-hidden">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        
        .font-handwriting {
          font-family: 'Caveat', cursive;
        }
        
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
        }
      `}</style>

      {/* Achtergrondafbeelding met dark overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat z-0" 
        style={{ backgroundImage: `url('/homepage background.webp')` }}
      />
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] z-0" />

      {/* Header */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-3">
          <img src="/logo.png" alt="RoadXplorer" className="h-10 w-auto object-contain" />
          <div className="flex flex-col">
            <span className="text-xl font-black text-white tracking-tight leading-none">
              Road<span className="text-gold">X</span>plorer
            </span>
            <span className="text-[9px] text-gray-300 font-medium tracking-wide mt-1">
              Travel smarter. Explore further.
            </span>
          </div>
        </Link>

        <div className="flex items-center space-x-4 text-xs font-semibold">
          <span className="bg-black/30 px-2.5 py-1 rounded-full border border-white/20 flex items-center gap-1">
            <span>NL</span> ▾
          </span>
          <button className="flex items-center space-x-1 text-gray-200 hover:text-white transition">
            <HelpCircle className="w-4 h-4" />
            <span>Hulp & contact</span>
          </button>
        </div>
      </header>

      {/* Handgeschreven teksten op de achtergrond */}
      <span className="font-handwriting text-white/80 text-3xl hidden xl:block absolute top-28 left-12 rotate-[-8deg] z-0">
        Meer avonturen <br />in het echte leven ♡
      </span>
      <span className="font-handwriting text-white/80 text-3xl hidden xl:block absolute top-24 right-16 rotate-[6deg] z-0 text-right">
        Niet de bestemming, <br />maar de reis maakt <br />het bijzonder. ♡
      </span>

      {/* Midden: 3 Kolommen */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 my-auto">
        
        {/* Los Home knopje linksboven op de pagina */}
        <div className="max-w-6xl mx-auto mb-6 flex justify-start">
          <Link 
            href="/" 
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/40 text-white text-xs font-semibold backdrop-blur-md transition shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Terug naar Home</span>
          </Link>
        </div>

        <div className="text-center space-y-2 mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-gray-300">
            ONTDEK • REIS • BELEEF • DEEL
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight">
            Welkom terug bij <br />Road<span className="text-gold">X</span>plorer
          </h1>
          <p className="text-gray-300 text-sm font-medium">Hoe wil je verder?</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          
          {/* 1. REIZIGER KAART */}
          <div className="bg-slate-900/85 backdrop-blur-md rounded-3xl p-6 border border-white/10 flex flex-col justify-between space-y-6 shadow-2xl hover:border-gold/50 transition">
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-full border-2 border-gold flex items-center justify-center text-gold bg-slate-900/90 shadow-lg">
                  <Van className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-white">Reiziger</h2>
                <p className="text-xs text-gray-300">Plan, ontdek en beleef jouw volgende avontuur.</p>
              </div>

              <ul className="space-y-2.5 text-xs text-gray-200 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2.5"><Compass className="w-4 h-4 text-gold" /> <span>ReX Reisplanner</span></li>
                <li className="flex items-center gap-2.5"> <span>Mijn Reis</span></li>
                <li className="flex items-center gap-2.5"><Tent className="w-4 h-4 text-gold" /> <span>Campings</span></li>
                <li className="flex items-center gap-2.5"><Backpack className="w-4 h-4 text-gold" /> <span>Uitrusting</span></li>
                <li className="flex items-center gap-2.5"><Camera className="w-4 h-4 text-gold" /> <span>Reisverhalen</span></li>
              </ul>
            </div>

            <button 
              onClick={() => openModal('reiziger')}
              className="w-full bg-gold hover:bg-yellow-500 text-slate-900 font-bold py-3 rounded-2xl transition shadow-lg text-xs flex items-center justify-center gap-2"
            >
              <span>Inloggen als Reiziger</span>
              <span>→</span>
            </button>
          </div>

          {/* 2. VERHUURDER KAART */}
          <div className="bg-slate-900/85 backdrop-blur-md rounded-3xl p-6 border border-white/10 flex flex-col justify-between space-y-6 shadow-2xl hover:border-gold/50 transition">
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-full border-2 border-gold flex items-center justify-center text-gold bg-slate-900/90 shadow-lg">
                  <Building2 className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-white">Verhuurder</h2>
                <p className="text-xs text-gray-300">Verhuur, beheer en groei met RoadXplorer.</p>
              </div>

              <ul className="space-y-2.5 text-xs text-gray-200 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2.5"><Calendar className="w-4 h-4 text-gold" /> <span>Boekingen</span></li>
                <li className="flex items-center gap-2.5"><Calendar className="w-4 h-4 text-gold" /> <span>Kalender</span></li>
                <li className="flex items-center gap-2.5"><BarChart3 className="w-4 h-4 text-gold" /> <span>Omzet</span></li>
                <li className="flex items-center gap-2.5"><Star className="w-4 h-4 text-gold" /> <span>Reviews</span></li>
                <li className="flex items-center gap-2.5"><LayoutDashboard className="w-4 h-4 text-gold" /> <span>Verhuurder Dashboard</span></li>
              </ul>
            </div>

            <button 
              onClick={() => openModal('verhuurder')}
              className="w-full bg-gold hover:bg-yellow-500 text-slate-900 font-bold py-3 rounded-2xl transition shadow-lg text-xs flex items-center justify-center gap-2"
            >
              <span>Inloggen als Verhuurder</span>
              <span>→</span>
            </button>
          </div>

          {/* 3. VERHUURDER / REIZIGER GECOMBINEERDE KAART */}
          <div className="bg-slate-900/85 backdrop-blur-md rounded-3xl p-6 border border-white/10 flex flex-col justify-between space-y-6 shadow-2xl hover:border-gold transition relative overflow-hidden">
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-full border-2 border-gold flex items-center justify-center text-gold bg-slate-900/90 shadow-lg">
                  <Users2 className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-white">Verhuurder / Reiziger</h2>
                <p className="text-xs text-gray-300">Beheer al je verhuur en plan je eigen reizen.</p>
              </div>

              <ul className="space-y-2 text-xs text-gray-200 pt-2 border-t border-white/10">
                <li className="flex items-center gap-2"><Compass className="w-3.5 h-3.5 text-gold" /> <span>ReX Reisplanner & Mijn Reis</span></li>
                <li className="flex items-center gap-2"><Calendar className="w-3.5 h-3.5 text-gold" /> <span>Boekingen & Kalender Beheer</span></li>
                <li className="flex items-center gap-2"><BarChart3 className="w-3.5 h-3.5 text-gold" /> <span>Omzet & Reviews</span></li>
                <li className="flex items-center gap-2"><LayoutDashboard className="w-3.5 h-3.5 text-gold" /> <span>Gecombineerd Dashboard</span></li>
              </ul>
            </div>

            <button 
              onClick={() => openModal('beide')}
              className="w-full bg-gold hover:bg-yellow-500 text-slate-900 font-bold py-3 rounded-2xl transition shadow-lg text-xs flex items-center justify-center gap-2"
            >
              <span>Inloggen als Verhuurder / Reiziger</span>
            </button>
          </div>

        </div>

        {/* Onderste balk */}
        <div className="mt-10 bg-slate-900/90 backdrop-blur-md rounded-2xl p-5 border border-white/10 text-center max-w-5xl mx-auto space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-300">Nog geen account?</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 text-xs">
              <span className="font-bold block text-white">Reiziger worden</span>
              <span className="text-[10px] text-gray-400">Start jouw reisavontuur →</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 text-xs">
              <span className="font-bold block text-white">Verhuurder worden</span>
              <span className="text-[10px] text-gray-400">Verhuur jouw voertuig →</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 text-xs">
              <span className="font-bold block text-white">Uitrusting aanbieden</span>
              <span className="text-[10px] text-gray-400">Deel jouw uitrusting →</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 text-xs">
              <span className="font-bold block text-white">Campingpartner worden</span>
              <span className="text-[10px] text-gray-400">Sluit je camping aan →</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 max-w-7xl w-full mx-auto px-6 py-4 flex justify-between items-center text-[11px] text-gray-400 border-t border-white/10">
        <div>
          <span className="font-bold text-white">RoadXplorer</span> • Travel smarter. Explore further.
        </div>
        <span className="font-handwriting text-white/90 text-xl hidden sm:block">
          Good Trips Happen Here ♡
        </span>
      </footer>

      {/* INLOG / WACHTWOORD POPUP */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 space-y-6 relative shadow-2xl text-slate-900">
            <button 
              onClick={() => setShowLoginModal(false)}
              className="absolute top-6 right-6 p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-1">
              <h3 className="text-2xl font-bold">
                {authView === 'update' 
                  ? 'Nieuw wachtwoord instellen' 
                  : authView === 'forgot' 
                  ? 'Wachtwoord vergeten' 
                  : `Inloggen als ${getRoleTitle()}`}
              </h3>
              <p className="text-xs text-gray-500">
                {authView === 'update'
                  ? 'Kies een sterk nieuw wachtwoord voor je account'
                  : authView === 'forgot' 
                  ? 'Vul je e-mailadres in om een herstel-link te ontvangen' 
                  : 'Vul je gegevens in om door te gaan naar jouw omgeving'}
              </p>
            </div>

            {errorMessage && (
              <div className="bg-red-50 text-red-600 text-xs p-3 rounded-xl border border-red-200 text-center font-semibold">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="bg-green-50 text-green-700 text-xs p-3 rounded-xl border border-green-200 text-center font-semibold">
                {successMessage}
              </div>
            )}

            {/* VIEW 1: NORMALE INLOG */}
            {authView === 'login' && (
<form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">E-mailadres</label>
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="naam@voorbeeld.nl" 
                    required
                    className="w-full p-3 rounded-xl border border-gray-200 text-sm placeholder:text-sm placeholder:text-gray-400 focus:outline-none focus:border-slate-900 text-slate-900" 
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">Wachtwoord</label>
                    <button 
                      type="button" 
                      onClick={() => { setAuthView('forgot'); setErrorMessage(''); setSuccessMessage(''); }}
                      className="text-xs text-teal-700 font-semibold hover:underline"
                    >
                      Wachtwoord vergeten?
                    </button>
                  </div>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" 
                    required
                    className="w-full p-3 rounded-xl border border-gray-200 text-sm placeholder:text-sm placeholder:text-gray-400 focus:outline-none focus:border-slate-900 text-slate-900" 
                  />
                </div>

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition shadow-md disabled:opacity-50 text-sm"
                >
                  {loading ? 'Bezig met inloggen...' : 'Inloggen \u2192'}
                </button>
              </form>
            )}

{/* VIEW 2: WACHTWOORD VERGETEN (EMAIL OPVRAGEN) */}
            {authView === 'forgot' && (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">E-mailadres</label>
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="naam@voorbeeld.nl" 
                    required
                    className="w-full p-3 rounded-xl border border-gray-200 text-sm placeholder:text-sm placeholder:text-gray-400 focus:outline-none focus:border-slate-900 text-slate-900" 
                  />
                </div>

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition shadow-md disabled:opacity-50 text-sm"
                >
                  {loading ? 'Bezig met verzenden...' : 'Stuur herstel-link \u2192'}
                </button>

                <div className="text-center pt-2">
                  <button 
                    type="button"
                    onClick={() => { setAuthView('login'); setErrorMessage(''); setSuccessMessage(''); }}
                    className="text-xs text-gray-500 hover:text-slate-900 font-semibold underline"
                  >
                    Terug naar inloggen
                  </button>
                </div>
              </form>
            )}

{/* VIEW 3: DAADWERKELIJK NIEUW WACHTWOORD INSTELLEN */}
            {authView === 'update' && (
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">Nieuw wachtwoord</label>
                  <input 
                    type="password" 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimaal 6 tekens" 
                    required
                    minLength={6}
                    className="w-full p-3 rounded-xl border border-gray-200 text-sm placeholder:text-sm placeholder:text-gray-400 focus:outline-none focus:border-slate-900 text-slate-900" 
                  />
                </div>

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition shadow-md disabled:opacity-50 text-sm"
                >
                  {loading ? 'Bezig met opslaan...' : 'Sla nieuw wachtwoord op \u2192'}
                </button>
              </form>
            )}

          </div>
        </div>
      )}
    </div>
  );
}