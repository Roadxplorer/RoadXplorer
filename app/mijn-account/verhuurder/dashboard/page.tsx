'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorVerhuurder, type Reservering } from '@/lib/reserveringen';
import {
  Car,
  CalendarRange,
  BarChart2,
  Wallet,
  ArrowRight,
  MapPin,
  Plus,
} from 'lucide-react';

type Voertuig = { id: number; title: string; status?: string | null };

function euro(n: number | null | undefined): string {
  return `€ ${Math.round(Number(n) || 0).toLocaleString('nl-NL')}`;
}

function statusBadge(status: string): string {
  if (status === 'geboekt') return 'bg-emerald-100 text-emerald-800';
  if (status === 'geaccepteerd') return 'bg-amber-100 text-amber-800';
  if (status === 'afgewezen') return 'bg-rose-100 text-rose-700';
  return 'bg-gray-100 text-gray-700';
}

export default function VerhuurderDashboardPage() {
  const [naam, setNaam] = useState('Verhuurder');
  const [voertuigen, setVoertuigen] = useState<Voertuig[]>([]);
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      setNaam((user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email || 'Verhuurder') as string);
      const [{ data: v }, res] = await Promise.all([
        supabase.from('voertuigen').select('id, title, status'),
        haalReserveringenVoorVerhuurder(user?.id ?? '', (user?.user_metadata?.naam || user?.email || '') as string),
      ]);
      setVoertuigen((v || []) as Voertuig[]);
      setReserveringen(res);
      setLoading(false);
    })();
  }, []);

  const geboekt = reserveringen.filter((r) => r.status === 'geboekt');
  const totaalVerhuurdagen = geboekt.reduce((s, r) => s + (r.reis_dagen || 0), 0);
  const bezettingsgraad = voertuigen.length > 0 ? Math.round((totaalVerhuurdagen / (voertuigen.length * 365)) * 100) : 0;
  const totaleOmzet = geboekt.reduce((s, r) => s + (r.huursom || 0), 0);
  const openAanvragen = reserveringen.filter((r) => r.status === 'aanvraag').length;

  const recent = [...reserveringen]
    .filter((r) => r.status !== 'verwijderd')
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative rounded-3xl overflow-hidden p-6 sm:p-8 text-white shadow-xl bg-gradient-to-br from-[#061923] via-[#0F3A4A] to-[#061923]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Verhuurdersdashboard</p>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight">Welkom terug, {naam.split(' ')[0]} 👋</h1>
            <p className="text-[11px] text-white/70">Beheer je vloot, inkomsten en boekingen op één plek.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/mijn-account/verhuurder/mijn-voertuigen" className="inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-xs font-black hover:bg-white/20 transition">
              <Plus className="w-4 h-4" /> Voertuig
            </Link>
            <Link href="/mijn-account/verhuurder/boekingen" className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-[#E9C16F] to-[#D6A637] px-4 py-2.5 text-xs font-black text-[#0B2735] shadow-md">
              <CalendarRange className="w-4 h-4" /> Boekingen{openAanvragen > 0 ? ` (${openAanvragen})` : ''}
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Car, label: 'Voertuigen', value: String(voertuigen.length), detail: 'actieve vloot', accent: 'text-[#55D8CE]' },
          { icon: CalendarRange, label: 'Verhuurdagen', value: String(totaalVerhuurdagen), detail: 'dit jaar', accent: 'text-[#55D8CE]' },
          { icon: BarChart2, label: 'Bezettingsgraad', value: `${bezettingsgraad}%`, detail: 'op basis van kalender', accent: 'text-[#55D8CE]' },
          { icon: Wallet, label: 'Totale omzet', value: euro(totaleOmzet), detail: 'dit jaar', accent: 'text-[#E9C16F]' },
        ].map((s) => (
          <div key={s.label} className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider truncate">{s.label}</p>
              <h3 className="text-xl font-black text-navy mt-0.5 truncate">{s.value}</h3>
              <span className="text-[10px] text-gray-400 font-semibold">{s.detail}</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gray-50 flex items-center justify-center shrink-0">
              <s.icon className={`w-5 h-5 ${s.accent}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Recente boekingen */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-navy text-base">Recente boekingen</h3>
          <Link href="/mijn-account/verhuurder/boekingen" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
            Alle bekijken <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading && <p className="text-sm text-gray-500">Laden…</p>}
        {!loading && recent.length === 0 && (
          <p className="text-sm text-gray-500">Nog geen boekingen.</p>
        )}

        <div className="space-y-2">
          {recent.map((r) => (
            <div key={r.id} className="p-3 rounded-2xl border border-gray-200 bg-gray-50/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#0B2735] text-white flex items-center justify-center shrink-0"><Car className="w-4 h-4" /></span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-[#0B2735] truncate">{r.voertuig_titel || 'Voertuig'}</p>
                  <p className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#0B7A7B]" /> {r.bestemming || 'Bestemming onbekend'}
                  </p>
                  <p className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                    <CalendarRange className="w-3 h-3 text-[#0B7A7B]" /> {r.ophaal_datum || '?'} t/m {r.retour_datum || '?'} · {r.reis_dagen || '?'} dagen
                  </p>
                </div>
              </div>
              <span className={`text-[9px] font-bold px-2.5 py-1 rounded-full shrink-0 ${statusBadge(r.status)}`}>{r.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}