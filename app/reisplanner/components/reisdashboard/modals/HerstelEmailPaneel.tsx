'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, Mail } from 'lucide-react';

interface HerstelEmailPaneelProps {
  reisCode: string;
  onBevestigd?: () => void;
}

export default function HerstelEmailPaneel({ reisCode, onBevestigd }: HerstelEmailPaneelProps) {
  const [email, setEmail] = useState('');
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);

  const bevestig = async () => {
    const schoon = email.trim().toLowerCase();
    if (!schoon || !schoon.includes('@')) {
      setFout('Vul een geldig e-mailadres in.');
      return;
    }
    setBezig(true);
    setFout(null);
    setMelding(null);
    try {
      const res = await fetch('/api/reisplannen/reiscode/herstel/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: reisCode, email: schoon }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFout(data?.fout || 'Verzenden mislukt. Probeer het later opnieuw.');
        return;
      }
      setMelding(data?.melding || 'Check je inbox om je e-mailadres te bevestigen.');
      onBevestigd?.();
    } catch {
      setFout('Er ging iets mis. Probeer het later opnieuw.');
    } finally {
      setBezig(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#D6A23A]/40 bg-[#FAF6EC]/60 p-4 space-y-2.5">
      <p className="text-xs font-black text-[#0B2735] flex items-center gap-1.5">
        <Mail className="w-3.5 h-3.5 text-[#0B7A7B]" /> Toegang bewaren voor herstel (optioneel)
      </p>
      <p className="text-[10px] leading-relaxed text-gray-600">
        Koppel een e-mailadres om je reiscode later te kunnen herstellen. We bewaren alleen een beveiligde hash van je e-mailadres. Herstel kan pas nadat je het adres via een link in je inbox hebt bevestigd.
      </p>
      {melding ? (
        <p className="flex items-start gap-1.5 text-[11px] font-bold text-[#0B4455]">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          {melding}
        </p>
      ) : (
        <>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="naam@voorbeeld.nl"
            autoComplete="email"
            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
          />
          <button
            type="button"
            disabled={bezig}
            onClick={() => void bevestig()}
            className="w-full rounded-xl bg-[#0B7A7B] hover:bg-[#0B4455] text-white text-xs font-black py-2.5 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
          >
            {bezig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            {bezig ? 'Bezig…' : 'E-mailadres bevestigen'}
          </button>
        </>
      )}
      {fout && <p className="text-[11px] font-semibold text-rose-600">{fout}</p>}
      <p className="text-[10px] text-gray-500">
        Zonder bevestigd e-mailadres kunnen we een verloren reiscode niet herstellen.{' '}
        <Link href="/privacyverklaring" className="underline hover:text-[#0B7A7B]">Privacyverklaring</Link>
      </p>
    </div>
  );
}
