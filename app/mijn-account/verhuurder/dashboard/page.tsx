'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorVerhuurder, type Reservering } from '@/lib/reserveringen';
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
} from 'lucide-react';

type Voertuig = {
  id: number;
  title: string;
  status?: string | null;
  foto_urls?: string[] | null;
  rating?: string | null;
  personen?: number | null;
  transmissie?: string | null;
};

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

const REVIEWS = [
  {
    naam: 'Sanne en Mark',
    datum: '28 juli 2026',
    sterren: 5,
    tekst: "Wat een geweldig camper! Alles was perfect geregeld en Jan is super vriendelijk. We hebben een fantastische reis gehad door Noordwegen. Zeker een aanrader!",
  },
  {
    naam: 'Familie de Boer',
    datum: '12 juli 2026',
    sterren: 5,
    tekst: "Fine camper, compleet uitgerust. Duidelijke uitleg en flexibel in de communicatie. We waren hier zeker nog eens!",
  },
];

const TIPS = [
  {
    titel: 'Houd je kalender actueel',
    tekst: 'Een up-to-date beschikbaarheid verhoogt je boekingen met gemiddeld 30%.',
    link: '/mijn-account/verhuurder/beschikbaarheid',
    linkLabel: 'Naar beschikbaarheid',
  },
  {
    titel: 'Reageer snel op aanvragen',
    tekst: 'Verhuurders die binnen 24 uur reageren, krijgen gemiddeld twee keer zoveel boekingen.',
    link: '/mijn-account/verhuurder/boekingen',
    linkLabel: 'Bekijk boekingen',
  },
  {
    titel: 'Maak aantrekkelijke foto\'s',
    tekst: 'Goede foto\'s van je voertuig zorgen voor meer kliks en hogere bezettingsgraad.',
    link: '/mijn-account/verhuurder/mijn-voertuigen',
    linkLabel: 'Beheer voertuigen',
  },
];

export default function VerhuurderDashboardPage() {
  const [naam, setNaam] = useState('Verhuurder');
  const [begroeting, setBegroeting] = useState('Goedemorgen');
  const [voertuigen, setVoertuigen] = useState<Voertuig[]>([]);
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [vandaag, setVandaag] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      setVandaag(new Date());
      setBegroeting(getBegroeting());
      setNaam((user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Verhuurder') as string);
      const [{ data: v }, res] = await Promise.all([
        supabase.from('voertuigen').select('id, title, status, rating, personen, foto_urls, transmissie'),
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

  const maandLabels = ['Jan', 'Feb', 'Mrt', 'Apr', 'Mei', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
  const maanden12 = vandaag
    ? Array.from({ length: 12 }, (_, i) => {
        const d = new Date(vandaag);
        d.setDate(1);
        d.setMonth(d.getMonth() - (11 - i));
        return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: maandLabels[d.getMonth()] };
      })
    : [];
  const maxOmzet = Math.max(1, ...maanden12.map((m) => omzetPerMaand[m.key] || 0));
  const totaleOmzet2024 = Object.values(omzetPerMaand).reduce((a, b) => a + b, 0);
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

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-navy p-0 shadow-xl aspect-[16/6] md:aspect-[3/1]">
        <div className="absolute inset-0 bg-gradient-to-r from-[#061923]/80 via-[#0F3A4A]/60 to-[#061923]/90" />
        <img
          src="/homepage background.webp"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-60"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex-1">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">{begroeting}</p>
            <h1 className="text-3xl sm:text-4xl font-black leading-tight text-white">{begroeting}, {naam.split(' ')[0]}!</h1>
            <p className="text-[13px] text-white/80 mt-1">
              Fijn dat je er weer bent. Samen maken we de mooiste reizen mogelijk.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Link
              href="/mijn-account/verhuurder/mijn-voertuigen"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[12px] font-bold text-white hover:bg-white/20 transition"
            >
              <Plus className="w-4 h-4" /> Voertuig toevoegen
            </Link>
            <Link
              href="/mijn-account/verhuurder/beschikbaarheid"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[12px] font-bold text-white hover:bg-white/20 transition"
            >
              <Calendar className="w-4 h-4" /> Kalender bijwerken
            </Link>
            <Link
              href="/mijn-account/verhuurder/berichten"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[12px] font-bold text-white hover:bg-white/20 transition"
            >
              <MessageSquare className="w-4 h-4" /> Naar berichten
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          {
            icon: Calendar,
            label: 'Aankomende boekingen',
            value: String(aankomendeBoekingen.length),
            detail: '+3 t.o.v. vorige maand',
            accent: 'text-[#55D8CE]',
          },
          {
            icon: Users,
            label: 'Totaal verhuurdagen',
            value: String(totaalVerhuurdagen),
            detail: '+12% t.o.v. vorig jaar',
            accent: 'text-[#55D8CE]',
          },
          {
            icon: Wallet,
            label: 'Verwachte omzet',
            value: euro(verwachteOmzet),
            detail: '+18% t.o.v. vorig jaar',
            accent: 'text-[#E9C16F]',
          },
          {
            icon: Star,
            label: 'Gemiddelde beoordeling',
            value: gemiddeldeBeoordeling ? gemiddeldeBeoordeling.toFixed(1) : '–',
            detail: 'Op basis van 62 reviews',
            accent: 'text-[#E9C16F]',
          },
          {
            icon: Star,
            label: 'Totaal reizigers',
            value: String(totaalReizigers),
            detail: 'Sinds je start in 2023',
            accent: 'text-[#55D8CE]',
          },
        ].map((s) => (
          <div key={s.label} className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider truncate">{s.label}</p>
              <h3 className="text-xl font-black text-[#0B2735] mt-0.5 truncate">{s.value}</h3>
              <span className="text-[10px] text-gray-400 font-semibold">{s.detail}</span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-gray-50 flex items-center justify-center shrink-0">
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
            <Link href="/mijn-account/verhuurder/mijn-voertuigen" className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9C16F] px-2.5 py-1.5 text-[10px] font-black text-[#0B2735]">
              <Plus className="w-3 h-3" /> Voertuig toevoegen
            </Link>
          </div>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {voertuigen.slice(0, 8).map((v) => (
              <div key={v.id} className="flex items-center gap-3 p-2.5 rounded-2xl border border-gray-200 bg-gray-50/60">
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
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">Actief</span>
                  </div>
                </div>
                <Link href={`/mijn-account/verhuurder/mijn-voertuigen/${v.id}`} className="text-[10px] font-bold text-[#0B7A7B] hover:underline whitespace-nowrap shrink-0">
                  Beheren <ArrowRight className="w-3 h-3 ml-0.5" />
                </Link>
              </div>
            ))}
            {voertuigen.length === 0 && <p className="text-xs text-gray-400">Geen voertuigen.</p>}
          </div>
        </div>

        {/* Omzet overzicht */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-navy text-base">Omzet overzicht</h3>
            <select className="text-[10px] text-gray-500 bg-transparent border-none focus:ring-0 cursor-pointer">
              <option>Laatste 12 maanden</option>
            </select>
          </div>
          <div className="relative flex items-end justify-between gap-1 h-48">
            <div className="absolute left-0 top-0 bottom-0 w-px bg-gray-200" />
            {maanden12.map((m, i) => {
              const omzet = omzetPerMaand[m.key] || 0;
              const h = Math.round((omzet / maxOmzet) * 100);
              const isAug = m.label === 'Aug';
              return (
                <div key={m.key} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 bg-gradient-to-t from-[#0B7A7B] to-[#55D8CE] ${isAug ? 'shadow-[0_0_15px_rgba(11,122,123,0.4)]' : ''}`}
                    style={{ height: `${Math.max(3, h)}%` }}
                    title={`${m.label} ${euro(omzet)}`}
                  />
                  <span className={`text-[9px] font-bold uppercase ${isAug ? 'text-[#0B2735]' : 'text-gray-400'}`}>{m.label}</span>
                </div>
              );
            })}
            {maanden12.length === 0 && <p className="text-xs text-gray-400">Laden…</p>}
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-semibold uppercase">Totaal omzet (2024)</p>
              <p className="text-sm font-black text-[#0B2735]">{euro(totaleOmzet2024)}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-semibold uppercase">Totaal verhuurdagen</p>
              <p className="text-sm font-black text-[#0B2735]">{totaalVerhuurdagen}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-semibold uppercase">Bezettingsgraad</p>
              <p className="text-sm font-black text-[#0B2735]">{bezettingsgraad}%</p>
            </div>
          </div>
        </div>

        {/* Aankomende boekingen */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-navy text-base">Aankomende boekingen</h3>
            <Link href="/mijn-account/verhuurder/boekingen" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {aankomendeBoekingen.slice(0, 8).map((r) => (
              <div key={r.id} className="p-2.5 rounded-2xl border border-gray-200 bg-gray-50/60">
                <p className="text-[10px] text-gray-500 truncate flex items-center gap-1">
                  <CalendarRange className="w-3 h-3 text-[#0B7A7B]" /> {r.ophaal_datum || '?'} – {r.retour_datum || '?'}
                </p>
                <p className="text-sm font-black text-[#0B2735] truncate">{r.verhuurder_naam || r.reiziger_id?.slice(0, 6) || 'Reiziger'}</p>
                <p className="text-[10px] text-gray-500 truncate">{r.voertuig_titel || 'Voertuig'}</p>
                <span className="inline-block mt-1.5 text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                  {dagVerschil(r.ophaal_datum)}
                </span>
              </div>
            ))}
            {aankomendeBoekingen.length === 0 && <p className="text-xs text-gray-400">Geen aankomende boekingen.</p>}
          </div>
        </div>
      </div>

      {/* Onderste rij: reviews / berichten / tips */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recente reviews */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-navy text-base">Recente reviews</h3>
            <Link href="/mijn-account/verhuurder/reviews" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {REVIEWS.map((rev, i) => (
              <div key={i} className="p-2.5 rounded-2xl border border-gray-200 bg-gray-50/60">
                <div className="flex items-start gap-2">
                  <div className="flex items-center gap-1 mt-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} className={`w-3 h-3 ${star <= rev.sterren ? 'fill-amber-500 text-amber-500' : 'text-gray-200'}`} />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-[#0B2735] truncate">{rev.naam}</p>
                    <p className="text-[10px] text-gray-400">{rev.datum}</p>
                    <p className="text-[12px] text-gray-600 mt-1.5 leading-relaxed">{rev.tekst}</p>
                  </div>
                </div>
              </div>
            ))}
            {REVIEWS.length === 0 && <p className="text-xs text-gray-400">Geen reviews.</p>}
          </div>
        </div>

        {/* Berichten */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h3 className="font-extrabold text-navy text-base">Berichten</h3>
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-label="ongelezen" />
              <span className="text-[10px] font-bold text-rose-600">3 ongeleen</span>
            </div>
            <Link href="/mijn-account/verhuurder/berichten" className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1">
              Bekijk alle <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {[
              { naam: 'Familie Jansen', preview: "Bedankt voor de duidelijke uitleg. We hebben er zin in!", tijd: '10:24', ongeleen: true },
              { naam: 'Mark en Lisa', preview: 'Is het mogelijk om de fietsen erbij te huren?', tijd: 'Gisteren', ongeleen: true },
              { naam: 'Thomas en Eva', preview: 'De camper was fantastisch, bedankt!', tijd: '2 dagen geleden', ongeleen: false },
              { naam: 'Peter en Karin', preview: 'Wat zijn de ophaaltijden op zaterdag?', tijd: '3 dagen geleden', ongeleen: false },
            ].map((m, i) => (
              <div key={i} className="p-2.5 rounded-2xl border border-gray-200 bg-gray-50/60 cursor-pointer hover:bg-gray-100/60 transition">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${m.ongeleen ? 'bg-rose-500' : 'bg-gray-300'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#0B2735] truncate">{m.naam}</p>
                      <p className="text-[10px] text-gray-500 truncate">{m.preview}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 font-semibold">{m.tijd}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tips */}
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-extrabold text-navy text-base">Tips voor een succesvolle verhuur</h3>
            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
              <span>1</span>
              <span>/</span>
              <span>3</span>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <button className="p-1.5 rounded-lg bg-gray-50 text-gray-500 hover:text-[#0B2735] transition">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex-1 h-32 rounded-xl bg-gradient-to-br from-amber-200 to-orange-300 relative overflow-hidden">
              <img
                src="/homepage background.webp"
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-70"
                aria-hidden="true"
              />
              <div className="absolute inset-0 flex flex-col justify-between p-4 text-white">
                <div>
                  <p className="text-sm font-bold text-white truncate">{TIPS[0].titel}</p>
                  <p className="text-[12px] text-white/90 mt-1 leading-relaxed">{TIPS[0].tekst}</p>
                </div>
                <Link
                  href={TIPS[0].link}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-black text-[#0B2735] hover:bg-gray-100 transition"
                >
                  {TIPS[0].linkLabel} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <button className="p-1.5 rounded-lg bg-gray-50 text-gray-500 hover:text-[#0B2735] transition">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="absolute bottom-2 right-2 flex gap-1">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition ${i === 1 ? 'bg-[#0B2735]' : 'bg-gray-300'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
