'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type HerstelType = 'herstel' | 'verifieer';

export default function HerstelClient() {
  const [type, setType] = useState<HerstelType | null>(null);
  const [token, setToken] = useState('');
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [gelukt, setGelukt] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ruweType = params.get('type');
    const ruweToken = String(params.get('token') || '').trim();
    if (ruweType === 'herstel' || ruweType === 'verifieer') {
      setType(ruweType);
    } else {
      setFout('Ongeldige herstel- of verificatielink.');
    }
    setToken(ruweToken);
    if (!ruweToken) setFout('Deze link mist een token.');
    // Token direct uit de URL halen zodat hij niet in de browsergeschiedenis blijft staan.
    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  const bevestig = async () => {
    if (!type || !token || bezig) return;
    setBezig(true);
    setFout(null);
    setMelding(null);
    try {
      const endpoint = type === 'herstel'
        ? '/api/reisplannen/reiscode/herstel/voltooien'
        : '/api/reisplannen/reiscode/herstel/email/bevestig';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFout(data?.fout || 'Deze link is ongeldig of verlopen.');
        return;
      }
      if (type === 'herstel') {
        if (!data?.reiscode) {
          setFout('Reiscode kon niet worden opgehaald.');
          return;
        }
        setGelukt(true);
        window.location.replace(`/reisplanner?c=${encodeURIComponent(String(data.reiscode))}`);
        return;
      }
      setGelukt(true);
      setMelding(data?.melding || 'Je e-mailadres is bevestigd. Je reis wordt geopend…');
      if (data?.reiscode) {
        const doel = data?.mode === 'shared'
          ? `/reisplanner?t=${encodeURIComponent(String(data.reiscode))}`
          : `/reisplanner?c=${encodeURIComponent(String(data.reiscode))}`;
        window.location.replace(doel);
      }
    } catch {
      setFout('Er ging iets mis. Probeer het later opnieuw.');
    } finally {
      setBezig(false);
    }
  };

  const titel = type === 'verifieer' ? 'E-mailadres bevestigen' : 'Reiscode herstellen';
  const uitleg = type === 'verifieer'
    ? 'Bevestig dat dit e-mailadres bij jou hoort. Daarna kun je je reiscode via dit adres herstellen.'
    : 'Gebruik deze eenmalige link om je reiscode op te halen en je reis te openen.';

  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-widest text-[#0B7A7B]">RoadXplorer</p>
      <h1 className="mt-2 text-2xl font-extrabold text-[#0B2735]">{titel}</h1>
      {!gelukt && !fout && (
        <p className="mt-3 text-sm leading-relaxed text-gray-600">{uitleg}</p>
      )}
      {!gelukt && !fout && (
        <button
          type="button"
          onClick={() => void bevestig()}
          disabled={bezig || !token}
          className="mt-6 w-full rounded-xl bg-[#0B7A7B] hover:bg-[#0B4455] px-4 py-3 text-sm font-black text-white transition disabled:opacity-50 cursor-pointer"
        >
          {bezig ? 'Bezig…' : titel}
        </button>
      )}
      {fout && (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm font-bold text-rose-700">{fout}</p>
          <p className="mt-2 text-xs text-rose-700/80">
            Vraag een nieuwe link aan via <Link href="/reisplanner" className="underline font-bold">Reiscode kwijt?</Link> op de reisplanner.
          </p>
        </div>
      )}
      {gelukt && melding && (
        <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-bold text-emerald-800">{melding}</p>
          <Link href="/reisplanner" className="mt-3 inline-block text-xs font-bold text-emerald-800 underline">
            Naar de reisplanner
          </Link>
        </div>
      )}
      {!fout && !gelukt && (
        <p className="mt-5 text-[11px] leading-relaxed text-gray-500">
          De link is kort geldig en kan maar één keer worden gebruikt. Bewaar je reiscode daarna goed.
        </p>
      )}
    </div>
  );
}
