'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

interface AuthModalProps {
  showIntroPopup: boolean;
  ingelogdeUser: any;
  authModus: 'login' | 'register';
  setAuthModus: (modus: 'login' | 'register') => void;
  email: string;
  setEmail: (email: string) => void;
  wachtwoord: string;
  setWachtwoord: (pw: string) => void;
  voornaam: string;
  setVoornaam: (v: string) => void;
  authFout: string;
  authBezig: boolean;
  handleAuth: (e: React.FormEvent) => void;
  profiel: any;
  startGesprek: () => void;
}

export default function AuthModal({
  showIntroPopup,
  ingelogdeUser,
  authModus,
  setAuthModus,
  email,
  setEmail,
  wachtwoord,
  setWachtwoord,
  voornaam,
  setVoornaam,
  authFout,
  authBezig,
  handleAuth,
  profiel,
  startGesprek,
}: AuthModalProps) {
  if (!showIntroPopup) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[#0B2735]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl border border-gray-100 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] text-white flex items-center justify-center text-4xl mx-auto shadow-lg ring-4 ring-[#D6A23A]/40">
          🤖
        </div>

        {!ingelogdeUser ? (
          <div className="space-y-4 text-left">
            <div className="text-center space-y-1">
              <span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                RoadXplorer ReX AI Reisplanner
              </span>
              <h2 className="text-xl font-extrabold text-[#0B2735]">Start met ReX</h2>
              <p className="text-xs text-gray-500">
                Inloggen is optioneel. Je kunt direct een reis plannen zonder account. Een account is alleen nodig om je reis op te slaan.
              </p>
            </div>

            <button
              type="button"
              onClick={startGesprek}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Doorgaan zonder inloggen</span>
            </button>

            <div className="flex bg-[#F4F6F7] p-1 rounded-2xl text-xs font-bold mt-4">
              <button type="button" onClick={() => setAuthModus('login')} className={`flex-1 py-2 rounded-xl transition ${authModus === 'login' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'}`}>Inloggen</button>
              <button type="button" onClick={() => setAuthModus('register')} className={`flex-1 py-2 rounded-xl transition ${authModus === 'register' ? 'bg-white text-[#0B2735] shadow-sm' : 'text-gray-500'}`}>Registreren</button>
            </div>

            <form onSubmit={handleAuth} className="space-y-3">
              {authModus === 'register' && (
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Voornaam</label>
                  <input type="text" required value={voornaam} onChange={(e) => setVoornaam(e.target.value)} placeholder="Bijv. Sander" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">E-mailadres</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@voorbeeld.nl" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Wachtwoord</label>
                <input type="password" required minLength={6} value={wachtwoord} onChange={(e) => setWachtwoord(e.target.value)} placeholder="Minimaal 6 tekens" className="w-full bg-[#F4F6F7] border border-gray-200 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none" />
              </div>
              {authFout && <p className="text-[11px] text-red-600 bg-red-50 p-2.5 rounded-xl font-semibold">{authFout}</p>}
              <button type="submit" disabled={authBezig} className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition">
                {authBezig ? 'Even geduld...' : authModus === 'login' ? 'Inloggen & doorgaan' : 'Account aanmaken & doorgaan'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
<span className="inline-block bg-[#0B7A7B]/10 text-[#0B7A7B] text-xs font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full">
                Ingelogd als {profiel.username}
              </span>
              <div className="space-y-1">
                <h2 className="text-2xl md:text-3xl font-extrabold text-[#0B2735]">
                  Beste {profiel.username}, ik ben ReX!
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Ik ben de AI-reisplanner van <strong className="text-[#0B2735]">RoadXplorer</strong>. Samen stellen we jouw unieke roadtrip samen — of je nu voor jezelf reist of een persoonlijk cadeau voor een dierbare in petto hebt.
                </p>
              </div>
            <button
              onClick={startGesprek}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-sm shadow-md transition flex items-center justify-center space-x-2"
            >
              <span>Start gesprek met ReX</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}