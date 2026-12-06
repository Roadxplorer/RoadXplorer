'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorVerhuurder, haalBerichten, stuurBericht, type Reservering, type ReserveringBericht } from '@/lib/reserveringen';
import BeheerVoertuigModal from '../mijn-voertuigen/components/BeheerVoertuigModal';
import { fallbackImage } from '@/app/reisplanner/components/destination-images';
import {
  Calendar,
  CalendarRange,
  Wallet,
  ArrowRight,
  Plus,
  Star,
  Users,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Truck,
  Sparkles,
  X,
} from 'lucide-react';

type Voertuig = {
  id: number;
  title: string;
  status?: string | null;
  foto_urls?: string[] | null;
  rating?: string | null;
  personen?: number | null;
  transmissie?: string | null;
  verhuurder_id?: string | null;
};

type Review = { id: string; reiziger_naam: string | null; rating: number | null; tekst: string | null; created_at: string | null };

function euro(n: number | null | undefined): string {
  return `€ ${Math.round(Number(n) || 0).toLocaleString('nl-NL')}`;
}

function getBegroeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  if (h < 22) return 'Goedeavond';
  return 'Goedenacht';
}

export default function VerhuurderDashboardPage() {
  const [naam, setNaam] = useState('Verhuurder');
  const [begroeting, setBegroeting] = useState('Goedemorgen');
  const [voertuigen, setVoertuigen] = useState<Voertuig[]>([]);
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [berichten, setBerichten] = useState<ReserveringBericht[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [vandaag, setVandaag] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [tipIndex, setTipIndex] = useState(0);
  const [omzetPeriode, setOmzetPeriode] = useState<'dag' | 'week' | 'maand' | 'jaar'>('maand');
  const [openReserveringId, setOpenReserveringId] = useState<string | null>(null);
  const [thread, setThread] = useState<ReserveringBericht[]>([]);
  const [berichtText, setBerichtText] = useState('');
  const [verzendBusy, setVerzendBusy] = useState(false);
  const [huidigeId, setHuidigeId] = useState('');
  const [selectedVoertuigForBeheer, setSelectedVoertuigForBeheer] = useState<any>(null);
  const [beheerInitialTab, setBeheerInitialTab] = useState<'algemeen' | 'fotos' | 'kalender' | 'voorzieningen'>('algemeen');

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      const user = session?.user;
      const userId = user?.id ?? '';
      setHuidigeId(userId);
      setVandaag(new Date());
      setBegroeting(getBegroeting());
      setNaam((user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Verhuurder') as string);

      const [{ data: v }, res] = await Promise.all([
        supabase
          .from('voertuigen')
          .select('*'),
        haalReserveringenVoorVerhuurder(userId, (user?.user_metadata?.naam || user?.email || '') as string),
      ]);

      if (active) {
        setVoertuigen((v || []) as Voertuig[]);
        setReserveringen(res);
        const bookingIds = res.map((r) => r.id).filter(Boolean);
        if (bookingIds.length > 0) {
          const { data: msg } = await supabase
            .from('reservering_berichten')
            .select('*')
            .in('reservering_id', bookingIds)
            .order('created_at', { ascending: false });
          setBerichten((msg || []) as ReserveringBericht[]);
        } else {
          setBerichten([]);
        }
        const { data: rev, error: revErr } = await supabase
          .from('verhuurder_reviews')
          .select('*')
          .eq('verhuurder_id', userId)
          .order('created_at', { ascending: false });
        if (!revErr && rev) setReviews(rev as Review[]);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (openReserveringId) haalBerichten(openReserveringId).then(setThread);
    else setThread([]);
  }, [openReserveringId, verzendBusy]);

  const verzend = async (id: string) => {
    if (!berichtText.trim() || verzendBusy) return;
    setVerzendBusy(true);
    await stuurBericht(id, 'verhuurder', berichtText.trim(), huidigeId);
    setBerichtText('');
    setThread(await haalBerichten(id));
    setVerzendBusy(false);
  };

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
    .map((v) => {
      const m = String(v.rating || '').match(/\d+([.,]\d+)?/);
      return m ? Number(m[0].replace(',', '.')) : NaN;
    })
    .filter((n) => Number.isFinite(n));
  const gemiddeldeBeoordeling = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const totaalReizigers = geboekt.reduce((s, r) => {
    const v: any = voertuigen.find((x) => x.id === r.voertuig_id);
    return s + (Number(v?.personen) || 0);
  }, 0);

  const maandLabels = ['Jan', 'Feb', 'Mrt', 'Apr', 'Mei', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const startOfWeek = (d: Date) => {
    const x = new Date(d);
    const day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  const bucketKey = (d: Date): string => {
    if (omzetPeriode === 'dag') return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    if (omzetPeriode === 'week') { const s = startOfWeek(d); return `${s.getFullYear()}-${pad2(s.getMonth() + 1)}-${pad2(s.getDate())}`; }
    if (omzetPeriode === 'maand') return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
    return `${d.getFullYear()}`;
  };
  const omzetBuckets = (() => {
    if (!vandaag) return [] as { key: string; label: string; omzet: number }[];
    const now = vandaag;
    const count = omzetPeriode === 'dag' ? 14 : omzetPeriode === 'week' ? 12 : omzetPeriode === 'maand' ? 12 : 5;
    const buckets: { key: string; label: string; omzet: number }[] = [];
    for (let i = count - 1; i >= 0; i--) {
      let d = new Date(now);
      let label = '';
      if (omzetPeriode === 'dag') { d.setDate(d.getDate() - i); label = d.toLocaleDateString('nl-NL', { weekday: 'short' }); }
      else if (omzetPeriode === 'week') { d.setDate(d.getDate() - i * 7); const s = startOfWeek(d); d = s; label = s.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); }
      else if (omzetPeriode === 'maand') { d.setDate(1); d.setMonth(d.getMonth() - i); label = maandLabels[d.getMonth()]; }
      else { d.setFullYear(d.getFullYear() - i); label = `${d.getFullYear()}`; }
      buckets.push({ key: bucketKey(d), label, omzet: 0 });
    }
    reserveringen.forEach((r) => {
      const isBoeking = r.status === 'aanvraag' || r.status === 'geaccepteerd' || r.status === 'geboekt';
      if (!isBoeking || !r.ophaal_datum) return;
      const d = new Date(r.ophaal_datum);
      if (Number.isNaN(d.getTime())) return;
      const b = buckets.find((x) => x.key === bucketKey(d));
      if (b) b.omzet += r.huursom || 0;
    });
    return buckets;
  })();
  const maxOmzet = Math.max(1, ...omzetBuckets.map((b) => b.omzet));
  const totaleOmzet = omzetBuckets.reduce((a, b) => a + b.omzet, 0);
  const bezettingsgraad = totaalVerhuurdagen > 0 ? Math.min(99, Math.round((totaalVerhuurdagen / 365) * 100)) : 0;

  const dagVerschil = (datum: string | null): string => {
    if (!datum) return '?';
    const d1 = new Date();
    d1.setHours(0, 0, 0, 0);
    const d2 = new Date(datum);
    d2.setHours(0, 0, 0, 0);
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 0) return 'Vandaag';
    if (diff === 1) return 'Morgen';
    if (diff <= 7) return `Over ${diff} dagen`;
    if (diff <= 14) return 'Over 1-2 weken';
    if (diff <= 21) return 'Over 3 weken';
    if (diff <= 31) return 'Over 1 maand';
    if (diff <= 61) return 'Over 2 maanden';
    return `Over ${Math.ceil(diff / 30)} maanden`;
  };

  const ongelezenBerichten = berichten.filter((b) => {
    const d = new Date(b.created_at);
    const diff = Math.round((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
    return diff <= 2;
  }).length;

  const recentBerichten = berichten.slice(0, 4);
  const heeftBerichten = recentBerichten.length > 0;
  const berichtenLijst = recentBerichten.map((m, i) => {
    const d = new Date(m.created_at);
    const diff = Math.round((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
    const tijd = diff <= 0 ? 'Vandaag' : diff === 1 ? 'Gisteren' : `${diff} dagen geleden`;
    const afzenderLabel = m.afzender === 'reiziger' ? 'Reiziger' : m.afzender === 'verhuurder' ? 'Verhuurder' : 'Systeem';
    const isNieuw = diff <= 2 && m.afzender === 'reiziger';
    return (
      <div key={i} onClick={() => setOpenReserveringId(m.reservering_id)} className={`p-2.5 rounded-xl border cursor-pointer transition group ${isNieuw ? 'border-rose-200 bg-rose-50/60 hover:bg-rose-50' : 'border-gray-100 bg-gray-50/50 hover:bg-gray-100'}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className={isNieuw ? 'w-2 h-2 rounded-full bg-rose-500 shrink-0' : 'w-2 h-2 rounded-full bg-gray-300 shrink-0'} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-black text-[#0B2735] truncate">{afzenderLabel}</p>
                {isNieuw && (
                  <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white">Nieuw</span>
                )}
              </div>
              <p className="text-[10px] text-gray-500 truncate">{m.tekst}</p>
            </div>
          </div>
          <span className="text-[10px] font-bold text-gray-400 shrink-0">{tijd}</span>
        </div>
      </div>
    );
  });

  const tips = [
    { titel: 'Houd je kalender actueel', tekst: 'Een up-to-date beschikbaarheid verhoogt je boekingen met gemiddeld 30%.', link: '/mijn-account/verhuurder/beschikbaarheid', linkLabel: 'Naar beschikbaarheid' },
    { titel: "Goede foto's van je voertuig", tekst: "Duidelijke, goed belichte foto's van je voertuig maken het verschil en verhogen het aantal boekingen aanzienlijk.", link: '/mijn-account/verhuurder/mijn-voertuigen', linkLabel: 'Naar mijn voertuigen' },
    { titel: 'Reageer snel op berichten', tekst: 'Een snelle, persoonlijke reactie geeft reizigers vertrouwen en verhoogt de kans op een boeking.', link: '/mijn-account/verhuurder/berichten', linkLabel: 'Naar berichten' },
  ];
  const tip = tips[tipIndex];

  const statItems = [
    {
      icon: Calendar,
      label: 'Aankomende boekingen',
      value: String(aankomendeBoekingen.length),
      detail: 'Geaccepteerd / geboekt',
      accent: 'text-[#55D8CE]',
      bg: 'bg-[#55D8CE]/10',
    },
    {
      icon: Truck,
      label: 'Totaal verhuurdagen',
      value: String(totaalVerhuurdagen),
      detail: 'Geboekte reizen',
      accent: 'text-[#55D8CE]',
      bg: 'bg-[#55D8CE]/10',
    },
    {
      icon: Wallet,
      label: 'Verwachte omzet',
      value: euro(verwachteOmzet),
      detail: 'Openstaande + geboekt',
      accent: 'text-[#E9C16F]',
      bg: 'bg-[#E9C16F]/10',
    },
    {
      icon: Star,
      label: 'Gemiddelde beoordeling',
      value: gemiddeldeBeoordeling ? gemiddeldeBeoordeling.toFixed(1) : '–',
      detail: 'Jouw vloot',
      accent: 'text-[#E9C16F]',
      bg: 'bg-[#E9C16F]/10',
    },
    {
      icon: Users,
      label: 'Totaal reizigers',
      value: String(totaalReizigers),
      detail: 'In geboekte reizen',
      accent: 'text-[#55D8CE]',
      bg: 'bg-[#55D8CE]/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-none bg-navy p-0 shadow-2xl aspect-[16/2] md:aspect-[8/1] border border-[#E9C16F]/20 ring-1 ring-[#E9C16F]/10">
        <div className="absolute inset-0 bg-gradient-to-r from-[#061923]/85 via-[#0F3A4A]/70 to-[#061923]/90" />
        <img
          src="/homepage background.webp"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/20" />
        <div className="absolute -top-10 right-10 w-40 h-40 bg-[#E9C16F]/25 rounded-full blur-[50px] pointer-events-none" />
        <div className="relative z-10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#E9C16F] to-[#D6A637] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#0B2735] shadow-sm">
                <Sparkles className="w-3 h-3" /> Premium
              </span>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-[#E9C16F]">
                {begroeting}
              </p>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight text-white mt-1">
              {begroeting}, {naam.split(' ')[0]}!
            </h1>
            <p className="text-[13px] text-white/80 mt-2">
              Fijn dat je er weer bent. Samen maken we de mooiste reizen mogelijk.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Link
              href="/mijn-account/verhuurder/mijn-voertuigen"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E9C16F] to-[#D6A637] px-3.5 py-2.5 text-[12px] font-black text-[#0B2735] shadow-md hover:brightness-105 transition-all"
            >
              <Plus className="w-4 h-4" /> Voertuig toevoegen
            </Link>
            <Link
              href="/mijn-account/verhuurder/beschikbaarheid"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-[12px] font-black text-white hover:bg-white/20 transition-all backdrop-blur-sm"
            >
              <Calendar className="w-4 h-4" /> Kalender bijwerken
            </Link>
            <Link
              href="/mijn-account/verhuurder/berichten"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-[12px] font-black text-white hover:bg-white/20 transition-all backdrop-blur-sm"
            >
              <MessageSquare className="w-4 h-4" /> Naar berichten
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {statItems.map((s) => (
          <div
            key={s.label}
            className="relative overflow-hidden bg-sand p-4 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm hover:-translate-y-0.5 transition-all group"
          >
            <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <s.icon className={`w-5 h-5 ${s.accent}`} />
            </div>
            <div className="relative z-10 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[10px] uppercase font-black tracking-wider text-gray-400 truncate">{s.label}</p>
                <h3 className="text-2xl font-black text-[#0B2735] mt-0.5 truncate leading-tight">{s.value}</h3>
                <span className="text-[10px] font-bold text-gray-400">{s.detail}</span>
              </div>
              <div className={`w-10 h-10 rounded-2xl ${s.bg} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                <s.icon className={`w-5 h-5 ${s.accent}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 3 kaarten: voertuigen / omzet / aankomende boekingen */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Mijn voertuigen */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0B7A7B]" />
              <h3 className="font-extrabold text-navy text-base">Mijn voertuigen</h3>
            </div>
            <Link href="/mijn-account/verhuurder/mijn-voertuigen" className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9C16F] px-3 py-1.5 text-[10px] font-black text-[#0B2735] hover:bg-[#D6A637] transition">
              <Plus className="w-3 h-3" /> Voertuig toevoegen
            </Link>
          </div>
          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            {voertuigen.slice(0, 8).map((v) => (
              <div key={v.id} className="flex items-center gap-3 p-2.5 rounded-2xl border border-gray-100 bg-gray-50/50 hover:bg-gray-100 transition">
                <img
                  src={v.foto_urls?.[0] || fallbackImage(v.title, 120, 120)}
                  alt={v.title}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 border border-gray-100"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[#0B2735] truncate">{v.title}</p>
                  <p className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                    {v.personen} personen {v.transmissie ? '| ' + v.transmissie : ''}
                  </p>
                  <div className="flex items-center justify-between mt-1.5">
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span className="text-[10px] font-bold text-gray-600">{String(v.rating || '–')}</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">Actief</span>
                  </div>
                </div>
                <button type="button" onClick={() => { setBeheerInitialTab('algemeen'); setSelectedVoertuigForBeheer(v); }} className="text-[10px] font-bold text-[#0B7A7B] hover:underline whitespace-nowrap shrink-0 flex items-center cursor-pointer">
                  Beheren <ArrowRight className="w-3 h-3 ml-0.5" />
                </button>
              </div>
            ))}
            {voertuigen.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-4">Je hebt nog geen voertuigen toegevoegd.</p>
            )}
          </div>
        </div>

        {/* Omzet overzicht */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#E9C16F]" />
              <h3 className="font-extrabold text-navy text-base">Omzet overzicht</h3>
            </div>
            <select
              value={omzetPeriode}
              onChange={(e) => setOmzetPeriode(e.target.value as 'dag' | 'week' | 'maand' | 'jaar')}
              className="text-[10px] text-gray-500 bg-transparent border-none focus:ring-0 cursor-pointer font-medium"
            >
              <option value="dag">Per dag</option>
              <option value="week">Per week</option>
              <option value="maand">Per maand</option>
              <option value="jaar">Per jaar</option>
            </select>
          </div>
          <div className="relative flex items-end justify-between gap-1 h-48">
            <div className="absolute left-0 top-0 bottom-0 w-[1px] bg-gray-100" />
            {omzetBuckets.map((m, i) => {
              const omzet = m.omzet;
              const h = Math.round((omzet / maxOmzet) * 100);
              const isMax = omzet === Math.max(...omzetBuckets.map((mm) => mm.omzet));
              return (
                <div key={m.key} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-500 bg-gradient-to-t from-[#0B7A7B] to-[#55D8CE] ${isMax ? 'shadow-[0_0_20px_rgba(11,122,123,0.5)]' : ''}`}
                    style={{ height: `${Math.max(3, h)}%` }}
                    title={`${m.label} ${euro(omzet)}`}
                  />
                  <span className={`text-[9px] font-bold uppercase ${isMax ? 'text-[#0B2735]' : 'text-gray-400'}`}>{m.label}</span>
                </div>
              );
            })}
            {omzetBuckets.length === 0 && <p className="text-xs text-gray-400">Laden…</p>}
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">Totaal omzet</p>
              <p className="text-sm font-black text-[#0B2735]">{euro(totaleOmzet)}</p>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">Verhuurdagen</p>
              <p className="text-sm font-black text-[#0B2735]">{totaalVerhuurdagen}</p>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">Bezettingsgraad</p>
              <p className="text-sm font-black text-[#0B2735]">{bezettingsgraad}%</p>
            </div>
          </div>
        </div>

        {/* Aankomende boekingen */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-[#0B7A7B]" />
              <h3 className="font-extrabold text-navy text-base">Aankomende boekingen</h3>
            </div>
            <Link href="/mijn-account/verhuurder/boekingen" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            {aankomendeBoekingen.slice(0, 8).map((r) => (
              <div key={r.id} className="p-2.5 rounded-2xl border border-gray-100 bg-gray-50/50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col">
                    <p className="text-[10px] text-gray-500 truncate flex items-center gap-1">
                      <CalendarRange className="w-3 h-3 text-[#0B7A7B]" /> {r.ophaal_datum || '?'} – {r.retour_datum || '?'}
                    </p>
                    <p className="text-sm font-black text-[#0B2735] truncate">{r.voertuig_titel || 'Voertuig'}</p>
                  </div>
                  <span className="inline-block mt-0.5 text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                    {dagVerschil(r.ophaal_datum)}
                  </span>
                </div>
                <div className="text-right min-w-[60px]">
                  <p className="text-sm font-black text-[#0B2735]">{euro(r.huursom)}</p>
                  <p className="text-[10px] text-gray-400">{r.reis_dagen || '?'} dagen</p>
                </div>
              </div>
            ))}
            {aankomendeBoekingen.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Geen aankomende boekingen.</p>}
          </div>
        </div>
      </div>

      {/* Onderste rij: reviews / berichten / tips */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recente reviews */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              <h3 className="font-extrabold text-navy text-base">Recente reviews</h3>
            </div>
            <Link href="/mijn-account/verhuurder/reviews" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {reviews.length > 0 ? reviews.slice(0, 3).map((rev, i) => {
              const sterren = Math.max(0, Math.min(5, Math.round(Number(rev.rating) || 0)));
              const datum = rev.created_at ? new Date(rev.created_at).toLocaleDateString('nl-NL') : '';
              return (
                <div key={rev.id || i} className="p-3 rounded-2xl border border-gray-100 bg-gray-50/50">
                  <div className="flex items-start gap-2">
                    <div className="flex items-center gap-1 mt-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star key={star} className={`w-3 h-3 ${star <= sterren ? 'fill-amber-500 text-amber-500' : 'text-gray-200'}`} />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black text-[#0B2735] truncate">{rev.reiziger_naam || 'Reiziger'}</p>
                      <p className="text-[10px] text-gray-400">{datum}</p>
                      {rev.tekst && <p className="text-[12px] text-gray-600 mt-1.5 leading-relaxed">{rev.tekst}</p>}
                    </div>
                  </div>
                </div>
              );
            }) : (
              <p className="text-xs text-gray-400 text-center py-4">Geen reviews.</p>
            )}
          </div>
        </div>

        {/* Berichten */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow space-y-3 overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#0B7A7B]" />
              <div>
                <h3 className="font-extrabold text-navy text-base">Berichten</h3>
                {ongelezenBerichten > 0 && (
                  <span className="inline-flex items-center rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white ml-1">
                    {ongelezenBerichten} nieuw
                  </span>
                )}
              </div>
            </div>
            <Link href="/mijn-account/verhuurder/berichten" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {loading && (
              <div className="h-8 animate-pulse rounded-full bg-gray-100" />
            )}
            {!loading && heeftBerichten && berichtenLijst}
            {!loading && !heeftBerichten && (
              <p className="text-xs text-gray-400 text-center py-4">Geen berichten.</p>
            )}
          </div>
        </div>

        {/* Tips */}
        <div className="bg-sand p-5 rounded-xl border border-gray-200/30 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-sm transition-shadow relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 pointer-events-none">
            <div className="w-16 h-16 bg-[#E9C16F]/20 rounded-full blur-[30px]" />
          </div>
          <div className="flex items-center justify-between mb-3 relative z-10">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0B7A7B]" />
              <h3 className="font-extrabold text-navy text-base">Tips voor een succesvolle verhuur</h3>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
              <span>{tipIndex + 1}</span>
              <span>/</span>
              <span>{tips.length}</span>
            </div>
          </div>
          <div className="flex items-center justify-between relative z-10">
            <button type="button" onClick={() => setTipIndex((i) => (i + tips.length - 1) % tips.length)} aria-label="Vorige tip" className="p-1.5 rounded-lg bg-gray-50 text-gray-500 hover:text-[#0B2735] transition cursor-pointer">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex-1 min-h-32 mx-2 rounded-xl bg-gradient-to-br from-amber-200 to-orange-300 relative overflow-hidden">
              <img src="/homepage background.webp" alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" aria-hidden="true" />
              <div className="absolute inset-0 flex flex-col justify-between p-4 text-white">
                <div>
                  <p className="text-sm font-bold text-white truncate">{tip.titel}</p>
                  <p className="text-[12px] text-white/90 mt-1 leading-relaxed">{tip.tekst}</p>
                </div>
                <Link href={tip.link} className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-black text-[#0B2735] hover:bg-gray-100 transition">
                  {tip.linkLabel} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <button type="button" onClick={() => setTipIndex((i) => (i + 1) % tips.length)} aria-label="Volgende tip" className="p-1.5 rounded-lg bg-gray-50 text-gray-500 hover:text-[#0B2735] transition cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="absolute bottom-2 right-2 flex gap-1">
            {tips.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setTipIndex(i)}
                aria-label={`Ga naar tip ${i + 1}`}
                className={`w-2 h-2 rounded-full transition ${i === tipIndex ? 'bg-[#0B2735]' : 'bg-gray-300'}`}
              />
            ))}
          </div>
        </div>
      </div>

      {openReserveringId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpenReserveringId(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#0B7A7B]" />
                <h3 className="font-extrabold text-navy text-base">Gesprek</h3>
              </div>
              <button type="button" onClick={() => setOpenReserveringId(null)} aria-label="Sluiten" className="p-1.5 rounded-lg bg-gray-50 text-gray-500 hover:text-[#0B2735] transition cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 max-h-80 overflow-y-auto bg-gray-50">
              {thread.length === 0 && <p className="text-[11px] text-gray-400">Nog geen berichten.</p>}
              {thread.map((m) => (
                <div key={m.id} className={`text-xs rounded-xl px-3 py-2 ${m.afzender === 'verhuurder' ? 'bg-[#0B7A7B]/10 text-[#0B2735] ml-6' : m.afzender === 'systeem' ? 'bg-amber-50 text-amber-800 mr-6' : 'bg-white border border-gray-200 mr-6'}`}>
                  <p className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-0.5">{m.afzender}</p>
                  {m.tekst}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 p-4 border-t border-gray-100">
              <input value={berichtText} onChange={(e) => setBerichtText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') verzend(openReserveringId); }} placeholder="Typ een bericht…" className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs outline-none focus:border-[#0B7A7B]" />
              <button type="button" onClick={() => verzend(openReserveringId)} disabled={verzendBusy || !berichtText.trim()} className="p-2.5 rounded-xl bg-[#0B2735] text-white disabled:opacity-50 cursor-pointer">Verzend</button>
            </div>
          </div>
        </div>
      )}

      <BeheerVoertuigModal
        isOpen={Boolean(selectedVoertuigForBeheer)}
        onClose={() => setSelectedVoertuigForBeheer(null)}
        voertuig={selectedVoertuigForBeheer}
        currentUser={{ id: huidigeId }}
        initialTab={beheerInitialTab}
        onVoertuigUpdated={(updated: any) => {
          setSelectedVoertuigForBeheer(null);
          if (updated?.id) {
            setVoertuigen((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
          }
        }}
      />
    </div>
  );
}
