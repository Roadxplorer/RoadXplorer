'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorVerhuurder, type Reservering } from '@/lib/reserveringen';
import { Calendar, ChevronLeft, ChevronRight, Car } from 'lucide-react';

type Voertuig = { id: number; title: string; geblokkeerde_datums?: string[] | null; verhuurder_id?: string | null; verhuurder_naam?: string | null; status?: string | null };

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

function bouwMaanden(year: number) {
  return MAANDEN.map((naam, i) => {
    const maand = i + 1;
    const startDag = (new Date(year, i, 1).getDay() + 6) % 7; // maandag = 0
    const aantal = new Date(year, maand, 0).getDate();
    const prefix = `${year}-${String(maand).padStart(2, '0')}`;
    return { naam, prefix, startDag, aantal };
  });
}

export default function BeschikbaarheidPage() {
  const [year, setYear] = useState<number>(2026);
  const [voertuigen, setVoertuigen] = useState<Voertuig[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setYear(new Date().getFullYear());
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      const naam = (user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email || '') as string;
      const [{ data: v }, res] = await Promise.all([
        supabase.from('voertuigen').select('id, title, geblokkeerde_datums, verhuurder_id, verhuurder_naam, status'),
        haalReserveringenVoorVerhuurder(user?.id ?? '', naam),
      ]);
      const alle = (v || []) as Voertuig[];
      const actieve = alle.filter((x) => (x.status || 'Actief') !== 'Inactief');
      const gefilterd = actieve.filter(
        (x) =>
          (user?.id && x.verhuurder_id === user.id) ||
          (naam && (x.verhuurder_naam || '').toLowerCase().includes(naam.toLowerCase()))
      );
      // Toon de gekoppelde voertuigen; zijn er geen (oude voertuigen zonder verhuurder_id),
      // val dan terug op alle actieve voertuigen (zelfde als "Mijn Voertuigen").
      const voertuigenLijst = gefilterd.length > 0 ? gefilterd : actieve;
      setVoertuigen(voertuigenLijst);
      setSelectedId(voertuigenLijst[0]?.id ?? null);
      setReserveringen(res);
      setLoading(false);
    })();
  }, []);

  const maanden = useMemo(() => bouwMaanden(year), [year]);
  const voertuig = voertuigen.find((x) => x.id === selectedId) || null;
  const geblokkeerd = new Set(voertuig?.geblokkeerde_datums || []);

  const isGeboekt = (dagStr: string): boolean =>
    reserveringen.some(
      (r) =>
        r.status !== 'afgewezen' &&
        r.status !== 'aanvraag' &&
        r.status !== 'verwijderd' &&
        (selectedId == null || r.voertuig_id === selectedId || r.voertuig_id == null) &&
        Boolean(r.ophaal_datum && r.retour_datum && r.ophaal_datum <= dagStr && dagStr <= r.retour_datum)
    );

  return (
    <div className="space-y-6 pl-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-navy">Beschikbaarheid Beheren</h1>
          <p className="text-xs text-gray-500">Overzicht van alle kalenders en blokkades per voertuig.</p>
        </div>
        <div className="flex items-center gap-3 bg-gray-50 px-4 py-2 rounded-2xl border border-gray-200">
          <button type="button" onClick={() => setYear((y) => y - 1)} className="p-1.5 rounded-xl bg-white text-slate-900 hover:bg-[#0B7A7B] hover:text-white transition cursor-pointer shadow-sm">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-black text-slate-900 text-sm w-16 text-center">{year}</span>
          <button type="button" onClick={() => setYear((y) => y + 1)} className="p-1.5 rounded-xl bg-white text-slate-900 hover:bg-[#0B7A7B] hover:text-white transition cursor-pointer shadow-sm">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legenda */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold text-gray-600">
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-md bg-white border border-gray-300" /> Beschikbaar</span>
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-md bg-amber-400" /> Geaccepteerde boeking</span>
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-md bg-rose-500" /> Geblokkeerd</span>
      </div>

      {/* Voertuigkeuze */}
      {voertuigen.length > 0 && (
        <div className="flex items-center gap-2">
          <Car className="w-4 h-4 text-[#0B7A7B]" />
          <select
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-bold text-[#0B2735] outline-none focus:border-[#0B7A7B]"
          >
            {voertuigen.map((v) => (
              <option key={v.id} value={v.id}>{v.title}</option>
            ))}
          </select>
        </div>
      )}

      {!loading && voertuigen.length === 0 && (
        <p className="text-xs text-gray-500">Geen voertuigen aan jouw account gekoppeld.</p>
      )}

      {loading && <p className="text-sm text-gray-500">Laden…</p>}

      <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
        {maanden.map((m) => (
          <div key={m.prefix} className="bg-gray-50/55 p-5 rounded-3xl border border-gray-200/80 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-gray-200/60 pb-2">
              <h5 className="font-black text-slate-900 text-xs uppercase tracking-wider">{m.naam}</h5>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-gray-400 pb-1">
              <span>Ma</span><span>Di</span><span>Wo</span><span>Do</span><span>Vr</span><span>Za</span><span>Zo</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: m.startDag }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}
              {Array.from({ length: m.aantal }, (_, index) => {
                const dagNum = index + 1;
                const dagStr = `${m.prefix}-${dagNum < 10 ? '0' + dagNum : dagNum}`;
                const geblokkeerdDag = geblokkeerd.has(dagStr);
                const geboektDag = !geblokkeerdDag && isGeboekt(dagStr);
                const cls = geblokkeerdDag
                  ? 'bg-rose-500 text-white'
                  : geboektDag
                    ? 'bg-amber-400 text-slate-900'
                    : 'bg-white text-slate-900 border border-gray-200';
                return (
                  <div key={dagStr} className={`h-9 rounded-xl flex items-center justify-center font-bold text-xs ${cls}`} title={dagStr}>
                    {dagNum}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}