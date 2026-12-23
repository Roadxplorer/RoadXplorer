'use client';

import React, { useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import Button from './Button';

type Props = {
  variant?: 'dark' | 'light';
  defaultOpen?: boolean;
};

export default function ReisCodeOpen({ variant = 'dark', defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [code, setCode] = useState('');
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [showHerstel, setShowHerstel] = useState(false);
  const [herstelEmail, setHerstelEmail] = useState('');
  const [herstelBezig, setHerstelBezig] = useState(false);
  const [herstelMelding, setHerstelMelding] = useState<string | null>(null);

  const dark = variant === 'dark';

  const openReis = async () => {
    if (code.length !== 8) return;
    setFout(null);
    setBezig(true);
    try {
      const res = await fetch(`/api/reisplannen/reiscode/${code}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        window.location.href = `/reisplanner?${data.mode === 'shared' ? 't' : 'c'}=${code}`;
        return;
      }
      if (res.status === 404 || res.status === 410) {
        setFout(data?.fout || 'Reiscode niet gevonden.');
        return;
      }
    } catch {
      // fallback hieronder
    } finally {
      setBezig(false);
    }
    // Fallback voor bestaande gedeelde links
    window.location.href = `/reisplanner?t=${code}`;
  };

  const stuurHerstel = async () => {
    const mail = herstelEmail.trim().toLowerCase();
    if (!mail || !mail.includes('@')) {
      setHerstelMelding('Vul een geldig e-mailadres in.');
      return;
    }
    setHerstelBezig(true);
    setHerstelMelding(null);
    try {
      const res = await fetch('/api/reisplannen/reiscode/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ herstelEmail: mail }),
      });
      const data = await res.json().catch(() => null);
      setHerstelMelding(data?.melding || data?.fout || 'Als dit e-mailadres bekend is, ontvang je een e-mail met de reiscode(s).');
    } catch {
      setHerstelMelding('Versturen mislukt. Probeer het later opnieuw.');
    } finally {
      setHerstelBezig(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <Button
        variant="tertiary"
        onClick={() => { setOpen((v) => !v); setFout(null); }}
        aria-expanded={open}
        withArrow={false}
        className={`${dark ? 'text-white/75 hover:text-white' : ''}`}
      >
        Heb je al een reiscode of deelcode? Open je reis
        <ArrowRight className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
      </Button>

      {open && (
        <div
          className={`mt-2 rounded-2xl border p-3 space-y-2.5 backdrop-blur-xl ${
            dark ? 'border-white/15 bg-[#071B25]/65' : 'border-gray-200 bg-white shadow-lg'
          }`}
        >
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 8)); setFout(null); }}
              onPaste={(e) => {
                e.preventDefault();
                const geplakt = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 8);
                setCode(geplakt);
                setFout(null);
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') void openReis(); }}
              placeholder="12345678"
              aria-label="Reiscode"
              className={`reis-code-input flex-1 min-w-0 rounded-xl px-3 py-2.5 text-center font-mono text-sm font-bold tracking-[0.18em] outline-none transition ${
                dark
                  ? 'bg-white/5 border border-white/15 text-white placeholder:text-white/35 focus:border-[#D6A23A] focus:ring-2 focus:ring-[#D6A23A]/25'
                  : 'bg-[#F4F6F7] border border-gray-200 text-[#0B2735] placeholder:text-gray-400 focus:border-[#0B7A7B] focus:ring-2 focus:ring-[#0B7A7B]/20'
              }`}
            />
            <button
              type="button"
              disabled={code.length !== 8 || bezig}
              onClick={() => void openReis()}
              className="px-4 py-2.5 rounded-xl bg-[#D6A23A] hover:bg-[#e0ad45] text-[#0B2735] text-xs font-black disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {bezig ? 'Bezig…' : 'Open'}
            </button>
          </div>
          {fout && <p className="text-[11px] font-bold text-rose-400">{fout}</p>}
          <button
            type="button"
            onClick={() => { setShowHerstel((v) => !v); setHerstelMelding(null); }}
            className={`text-[10px] font-bold underline underline-offset-2 cursor-pointer ${
              dark ? 'text-white/60 hover:text-white' : 'text-[#0B7A7B] hover:text-[#0B4455]'
            }`}
          >
            Reiscode kwijt? Stuur hem opnieuw naar mijn e-mail
          </button>
          {showHerstel && (
            <div className={`rounded-xl border p-2.5 space-y-2 ${dark ? 'border-white/10 bg-white/5' : 'border-gray-200 bg-[#F8FAFB]'}`}>
              <p className={`text-[10px] leading-snug ${dark ? 'text-white/60' : 'text-gray-600'}`}>
                Vul het e-mailadres in waarmee je de bevestiging hebt ontvangen.
              </p>
              <div className="flex gap-2">
                <div className={`flex flex-1 min-w-0 items-center gap-1.5 rounded-xl px-2.5 py-2 border ${dark ? 'border-white/15 bg-white/5' : 'border-gray-200 bg-white'}`}>
                  <Mail className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-white/50' : 'text-gray-400'}`} />
                  <input
                    type="email"
                    value={herstelEmail}
                    onChange={(e) => setHerstelEmail(e.target.value)}
                    placeholder="naam@voorbeeld.nl"
                    aria-label="E-mailadres voor reiscode-herstel"
                    className={`w-full min-w-0 bg-transparent text-xs font-semibold outline-none ${dark ? 'text-white placeholder:text-white/35' : 'text-[#0B2735] placeholder:text-gray-400'}`}
                  />
                </div>
                <button
                  type="button"
                  disabled={herstelBezig}
                  onClick={() => void stuurHerstel()}
                  className="px-3 py-2 rounded-xl bg-[#0B7A7B] hover:bg-[#0B4455] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                >
                  {herstelBezig ? 'Bezig…' : 'Stuur'}
                </button>
              </div>
              {herstelMelding && (
                <p className={`text-[10px] font-semibold ${dark ? 'text-[#BFEFEA]' : 'text-[#0B4455]'}`}>{herstelMelding}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
