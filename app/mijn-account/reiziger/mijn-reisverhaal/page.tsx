'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getUserPlan } from '@/lib/plan';
import { fetchHeroImage } from '@/app/reisplanner/components/destination-images';
import {
  BookOpen, Plus, Camera, MapPin, Calendar, Star, Heart, Share2,
  Download, Sparkles, ChevronRight, PenLine, Image as ImageIcon,
  Smile, Frown, Meh, Sun, Cloud, CloudRain, Loader2, Trash2, Lock,
} from 'lucide-react';

type Mood = 'geweldig' | 'goed' | 'neutraal' | 'moeilijk';
type DagVerhaal = {
  id: string;
  dagNr: number;
  titel: string;
  tekst: string;
  foto: string;
  locatie: string;
  mood: Mood;
  datum: string;
  km: number;
};

const MOODS: { key: Mood; label: string; icon: React.ReactNode; kleur: string }[] = [
  { key: 'geweldig', label: 'Geweldig', icon: <Smile className="w-4 h-4" />, kleur: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { key: 'goed', label: 'Goed', icon: <Sun className="w-4 h-4" />, kleur: 'bg-amber-100 text-amber-700 border-amber-200' },
  { key: 'neutraal', label: 'Oké', icon: <Meh className="w-4 h-4" />, kleur: 'bg-gray-100 text-gray-600 border-gray-200' },
  { key: 'moeilijk', label: 'Zwaar', icon: <Frown className="w-4 h-4" />, kleur: 'bg-rose-100 text-rose-700 border-rose-200' },
];

const DEMO_VERHALEN: DagVerhaal[] = [
  { id: '1', dagNr: 1, titel: 'Vertrek & eerste nacht', tekst: 'Eindelijk onderweg! De camper voelt als thuis. Eerste stop bij een prachtig meer, kinderen spelen aan het water.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80', locatie: 'Utrecht → Hamburg', mood: 'geweldig', datum: '14 aug 2026', km: 420 },
  { id: '2', dagNr: 2, titel: 'Door Denemarken', tekst: 'Regenachtige ochtend, maar de zon brak door bij de grens. Lunch bij een vissershaven, verse vis gegeten.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80', locatie: 'Hamburg → Kopenhagen', mood: 'goed', datum: '15 aug 2026', km: 310 },
  { id: '3', dagNr: 3, titel: 'Fjorden van Noorwegen', tekst: 'Adembenemend. De kinderen keken hun ogen uit. Een waterval langs de weg, we stopten voor foto\'s.', foto: 'https://images.unsplash.com/photo-1520769945995-3e2b3e7e7e7e?auto=format&fit=crop&w=800&q=80', locatie: 'Kopenhagen → Oslo', mood: 'geweldig', datum: '16 aug 2026', km: 280 },
];

export default function MijnReisverhaalPage() {
  const [verhalen, setVerhalen] = useState<DagVerhaal[]>(DEMO_VERHALEN);
  const [isPremium, setIsPremium] = useState(false);
  const [laden, setLaden] = useState(true);
  const [nieuwOpen, setNieuwOpen] = useState(false);
  const [actiefVerhaal, setActiefVerhaal] = useState<DagVerhaal | null>(null);
  const [heroFoto, setHeroFoto] = useState<string>('/homepage background.webp');

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsPremium(getUserPlan(session?.user ?? null) === 'xplorer-pro');
      setLaden(false);
    })();
  }, []);

  const totaalKm = verhalen.reduce((s, v) => s + v.km, 0);
  const geweldigCount = verhalen.filter((v) => v.mood === 'geweldig').length;

  if (laden) {
    return (
      <div className="w-full h-96 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Reisverhaal laden...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-6 py-8 space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl shadow-xl min-h-[200px] flex flex-col justify-end p-8 text-white">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${heroFoto}')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061923]/90 via-[#061923]/60 to-transparent" />
        <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#D6A23A]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#D6A23A]">Mijn Reisverhaal</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Jouw reis, jouw verhaal</h1>
          <p className="text-sm text-white/80 max-w-xl">Documenteer elke etappe met foto's, notities en herinneringen. Deel je avontuur met vrienden en familie.</p>
        </div>
        {isPremium && (
          <div className="absolute top-4 right-4 bg-[#D6A23A] text-[#0B2735] font-black text-xs px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Premium
          </div>
        )}
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Etappes', waarde: verhalen.length, icon: <MapPin className="w-4 h-4" /> },
          { label: 'Totaal km', waarde: totaalKm, icon: <ChevronRight className="w-4 h-4" /> },
          { label: 'Geweldige dagen', waarde: geweldigCount, icon: <Star className="w-4 h-4" /> },
          { label: 'Foto\'s', waarde: verhalen.length, icon: <Camera className="w-4 h-4" /> },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">{s.icon}</div>
            <div>
              <p className="text-lg font-black text-[#0B2735]">{s.waarde}</p>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Acties */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setNieuwOpen(true)}
          className="bg-gradient-to-r from-[#D6A23A] to-[#0B7A7B] hover:from-[#c2902e] hover:to-[#054849] text-[#0B2735] font-black py-3 px-6 rounded-2xl shadow-lg shadow-[#D6A23A]/30 transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Nieuw verhaal toevoegen
        </button>
        <button className="bg-white hover:bg-gray-50 text-[#0B2735] font-bold py-3 px-6 rounded-2xl border border-gray-200 shadow-sm transition flex items-center gap-2 cursor-pointer">
          <Download className="w-4 h-4" /> Exporteer als PDF
        </button>
        <button className="bg-white hover:bg-gray-50 text-[#0B2735] font-bold py-3 px-6 rounded-2xl border border-gray-200 shadow-sm transition flex items-center gap-2 cursor-pointer">
          <Share2 className="w-4 h-4" /> Deel verhaal
        </button>
        {!isPremium && (
          <div className="ml-auto flex items-center gap-2 bg-gradient-to-br from-[#10B981]/10 to-[#0B7A7B]/10 border border-[#D6A23A]/30 rounded-xl p-3">
            <Lock className="w-4 h-4 text-[#D6A23A]" />
            <div>
              <p className="text-xs font-bold text-[#0B2735]">Premium voor onbeperkt</p>
              <p className="text-[10px] text-gray-500">Onbeperkt foto's, AI-verhaal & PDF-export</p>
            </div>
            <Link href="/mijn-account/reiziger/mijn-reis" className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black py-1.5 px-3 rounded-xl text-xs transition cursor-pointer">
              Upgrade
            </Link>
          </div>
        )}
      </div>

      {/* Timeline van verhalen */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#0B2735] tracking-tight">Jouw reisjournaal</h2>
          <span className="text-xs font-bold text-gray-400">{verhalen.length} etappes vastgelegd</span>
        </div>

        <div className="relative pl-8 space-y-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-[#D6A23A] before:via-[#0B7A7B] before:to-[#D6A23A]">
          {verhalen.map((v) => {
            const mood = MOODS.find((m) => m.key === v.mood)!;
            return (
              <div key={v.id} className="relative group">
                <div className="absolute -left-8 top-3 w-6 h-6 rounded-full bg-white border-2 border-[#D6A23A] shadow-sm flex items-center justify-center text-[10px] font-black text-[#0B2735]">
                  {v.dagNr}
                </div>
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition cursor-pointer" onClick={() => setActiefVerhaal(v)}>
                  <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-0">
                    <div className="relative h-40 md:h-auto">
                      <img src={v.foto} alt={v.titel} className="w-full h-full object-cover" />
                      <div className="absolute top-2 left-2">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full border ${mood.kleur}`}>
                          {mood.icon} {mood.label}
                        </span>
                      </div>
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold text-[#0B7A7B] uppercase tracking-wider">Dag {v.dagNr} · {v.datum}</p>
                          <h3 className="text-base font-extrabold text-[#0B2735] mt-0.5">{v.titel}</h3>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400 shrink-0">
                          <MapPin className="w-3 h-3" /> {v.locatie}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">{v.tekst}</p>
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1"><ChevronRight className="w-3 h-3" /> {v.km} km</span>
                        <span className="text-[10px] font-bold text-[#D6A23A] flex items-center gap-1"><Star className="w-3 h-3 fill-current" /> Geweldig</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Nieuw verhaal modal */}
      {nieuwOpen && (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 shadow-2xl border border-gray-200 max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#0B2735] text-lg flex items-center gap-2"><PenLine className="w-5 h-5 text-[#0B7A7B]" /> Nieuw verhaal</h3>
              <button onClick={() => setNieuwOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>
            <div className="space-y-3">
              <input placeholder="Titel van je verhaal" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]" />
              <textarea placeholder="Vertel je verhaal..." rows={4} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-[#0B2735] outline-none focus:border-[#0B7A7B] resize-none" />
              <div className="flex items-center gap-2">
                <button className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-500 flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-100 transition">
                  <ImageIcon className="w-4 h-4" /> Foto toevoegen
                </button>
                <div className="flex gap-1">
                  {MOODS.map((m) => (
                    <button key={m.key} className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition ${m.kleur}`} title={m.label}>
                      {m.icon}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setNieuwOpen(false)} className="flex-1 bg-gray-100 hover:bg-gray-200 text-[#0B2735] font-bold py-3 rounded-2xl transition cursor-pointer">Annuleren</button>
              <button onClick={() => setNieuwOpen(false)} className="flex-1 bg-[#0B7A7B] hover:bg-teal-700 text-white font-black py-3 rounded-2xl transition cursor-pointer">Opslaan</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {actiefVerhaal && (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setActiefVerhaal(null)}>
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 max-w-2xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-64">
              <img src={actiefVerhaal.foto} alt={actiefVerhaal.titel} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <button onClick={() => setActiefVerhaal(null)} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer hover:bg-white/30 transition">✕</button>
              <div className="absolute bottom-4 left-4">
                <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider">Dag {actiefVerhaal.dagNr} · {actiefVerhaal.datum}</p>
                <h3 className="text-xl font-extrabold text-white">{actiefVerhaal.titel}</h3>
              </div>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <MapPin className="w-3.5 h-3.5" /> {actiefVerhaal.locatie}
                <span className="mx-1">·</span>
                {actiefVerhaal.km} km gereden
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">{actiefVerhaal.tekst}</p>
              <div className="flex items-center gap-2 pt-2">
                {MOODS.find((m) => m.key === actiefVerhaal.mood) && (
                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full border ${MOODS.find((m) => m.key === actiefVerhaal.mood)!.kleur}`}>
                    {MOODS.find((m) => m.key === actiefVerhaal.mood)!.icon} {MOODS.find((m) => m.key === actiefVerhaal.mood)!.label}
                  </span>
                )}
                <button className="ml-auto text-[#0B7A7B] font-bold text-xs flex items-center gap-1 cursor-pointer hover:underline">
                  <Heart className="w-3.5 h-3.5" /> Favoriet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
