'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorVerhuurder, type Reservering } from '@/lib/reserveringen';
import { fallbackImage } from '@/app/reisplanner/components/destination-images';
import {
  Car,
  CalendarRange,
  Wallet,
  ArrowRight,
  MapPin,
  Plus,
  Star,
  Users,
} from 'lucide-react';

type Voertuig = { id: number; title: string; status?: string | null; foto_urls?: string[] | null; rating?: string | null; personen?: number | null };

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
  const [vandaag, setVandaag] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      setVandaag(new Date());
      setNaam((user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email || 'Verhuurder') as string);
      const [{ data: v }, res] = await Promise.all([
        supabase.from('voertuigen').select('id, title, status, rating, personen, foto_urls'),
        haalReserveringenVoorVerhuurder(user?.id ?? '', (user?.user_metadata?.naam || user?.email || '') as string),
      ]);
      setVoertuigen((v || []) as Voertuig[]);
      setReserveringen(res);
      setLoading(false);
    })();
  }, []);

  const geboekt = reserveringen.filter((r) => r.status === 'geboekt');
  const aankomendeBoekingen = vandaag
    ? reserveringen.filter(
        (r) => (r.status === 'geaccepteerd' || r.status === 'geboekt') && r.retour_datum && new Date(r.retour_datum) >= vandaag
      )
    : [];
  const totaalVerhuurdagen = geboekt.reduce((s, r) => s + (r.reis_dagen || 0), 0);
  const verwachteOmzet = reserveringen
    .filter((r) => r.status === 'aanvraag' || r.status === 'geaccepteerd' || r.status === 'geboekt')
    .reduce((s, r) => s + (r.huursom || 0), 0);
  const ratings = voertuigen
    .map((v: any) => {
      const m = String(v.rating || '').match(/\d+([.,]\d+)?/);
      return m ? Number(m[0].replace(',', '.')) : NaN;
    })
    .filter((n) => Number.isFinite(n));
  const gemiddeldeBeoordeling = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const totaalReizigers = geboekt.reduce((s, r) => {
    const v: any = voertuigen.find((x: any) => x.id === r.voertuig_id);
    return s + (Number(v?.personen) || 0);
  }, 0);
  const openAanvragen = reserveringen.filter((r) => r.status === 'aanvraag').length;

  // Omzet per maand (voor de staafgrafiek), op basis van het boekmoment.
  const omzetPerMaand = reserveringen.reduce((acc, r) => {
    if ((r.status === 'geboekt' || r.status === 'geaccepteerd') && r.ophaal_datum) {
      const d = new Date(r.ophaal_datum);
      if (!Number.isNaN(d.getTime())) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        acc[key] = (acc[key] || 0) + (r.huursom || 0);
      }
    }
    return acc;
  }, {} as Record<string, number>);
  const maanden6 = vandaag
    ? Array.from({ length: 6 }, (_, i) => {
        const d = new Date(vandaag);
        d.setDate(1);
        d.setMonth(d.getMonth() - (5 - i));
        return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('nl-NL', { month: 'short' }) };
      })
    : [];
  const maxOmzet = Math.max(1, ...maanden6.map((m) => omzetPerMaand[m.key] || 0));

  const recent = [...reserveringen]
    .filter((r) => r.status !== 'verwijderd')
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden p-6 sm:p-8 text-white shadow-xl bg-gradient-to-br from-[#061923] via-[#0F3A4A] to-[#061923]">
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
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5">
        {[
          { icon: CalendarRange, label: 'Aankomende boekingen', value: String(aankomendeBoekingen.length), detail: 'geaccepteerd / geboekt', accent: 'text-[#55D8CE]' },
          { icon: CalendarRange, label: 'Totaal verhuurdagen', value: String(totaalVerhuurdagen), detail: 'dit jaar', accent: 'text-[#55D8CE]' },
          { icon: Wallet, label: 'Verwachte omzet', value: euro(verwachteOmzet), detail: 'incl. open aanvragen', accent: 'text-[#E9C16F]' },
          { icon: Star, label: 'Gemiddelde beoordeling', value: gemiddeldeBeoordeling ? gemiddeldeBeoordeling.toFixed(1) : '–', detail: 'jouw vloot', accent: 'text-[#E9C16F]' },
          { icon: Users, label: 'Totaal reizigers', value: String(totaalReizigers), detail: 'in geboekte reizen', accent: 'text-[#55D8CE]' },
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

      {/* 3 kaarten: voertuigen / omzet / aankomende boekingen */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Mijn voertuigen */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-navy text-base">Mijn voertuigen</h3>
            <Link href="/mijn-account/verhuurder/mijn-voertuigen" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {voertuigen.slice(0, 8).map((v) => (
              <div key={v.id} className="flex items-center gap-3 p-2 rounded-2xl border border-gray-200 bg-gray-50/60">
                <img
                  src={v.foto_urls?.[0] || fallbackImage(v.title, 120, 120)}
                  alt={v.title}
                  className="w-11 h-11 rounded-xl object-cover shrink-0 border border-gray-100"
                />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#0B2735] truncate">{v.title}</p>
                  <p className="text-[10px] text-gray-400">{v.status || 'Actief'}</p>
                </div>
              </div>
            ))}
            {voertuigen.length === 0 && <p className="text-xs text-gray-400">Geen voertuigen.</p>}
          </div>
        </div>

        {/* Omzet overzicht */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <h3 className="font-extrabold text-navy text-base">Omzet overzicht</h3>
          <div className="flex items-end justify-between gap-2 h-40">
            {maanden6.map((m) => {
              const omzet = omzetPerMaand[m.key] || 0;
              const h = Math.round((omzet / maxOmzet) * 100);
              return (
                <div key={m.key} className="flex-1 h-full flex flex-col justify-end items-center gap-1">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-[#0B7A7B] to-[#55D8CE]"
                    style={{ height: `${Math.max(4, h)}%` }}
                    title={euro(omzet)}
                  />
                  <span className="text-[9px] font-bold text-gray-400 uppercase">{m.label}</span>
                </div>
              );
            })}
            {maanden6.length === 0 && <p className="text-xs text-gray-400">Laden…</p>}
          </div>
        </div>

        {/* Aankomende boekingen */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-navy text-base">Aankomende boekingen</h3>
            <Link href="/mijn-account/verhuurder/boekingen" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {aankomendeBoekingen.slice(0, 8).map((r) => (
              <div key={r.id} className="p-2.5 rounded-2xl border border-gray-200 bg-gray-50/60">
                <p className="text-xs font-black text-[#0B2735] truncate">{r.voertuig_titel || 'Voertuig'}</p>
                <p className="text-[10px] text-gray-500 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#0B7A7B]" /> {r.bestemming || '?'}
                </p>
                <p className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                  <CalendarRange className="w-3 h-3 text-[#0B7A7B]" /> {r.ophaal_datum || '?'} t/m {r.retour_datum || '?'}
                </p>
              </div>
            ))}
            {aankomendeBoekingen.length === 0 && <p className="text-xs text-gray-400">Geen aankomende boekingen.</p>}
          </div>
        </div>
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