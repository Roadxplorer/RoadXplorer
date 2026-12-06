'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  DEFAULT_VERHUURDER_INSTELLINGEN,
  haalVerhuurderInstellingen,
  slaVerhuurderInstellingenOp,
  type VerhuurderInstellingen,
} from '@/lib/verhuurder';
import { Dog, Cigarette, Globe, Snowflake, Music, Check, FileText, Gauge, Calendar, Loader2 } from 'lucide-react';

const HUISREGELS = [
  { key: 'huisdieren_toegestaan', label: 'Huisdieren toegestaan', icon: Dog },
  { key: 'roken_toegestaan', label: 'Roken toegestaan', icon: Cigarette },
  { key: 'buitenland_toegestaan', label: 'Buitenland toegestaan', icon: Globe },
  { key: 'wintersport_toegestaan', label: 'Wintersport toegestaan', icon: Snowflake },
  { key: 'festivals_toegestaan', label: 'Festivals toegestaan', icon: Music },
] as const;

const KILO_OPTIES = ['0', '100', '200', '300', '500', '750', '1000', '1500', '2000', '2500', '3000', 'Onbeperkt'];

export default function MijnVerhuurPage() {
  const [data, setData] = useState<VerhuurderInstellingen>(DEFAULT_VERHUURDER_INSTELLINGEN);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) {
        const instellingen = await haalVerhuurderInstellingen(uid);
        if (instellingen) setData(instellingen);
      }
      setLoading(false);
    })();
  }, []);

  const set = <K extends keyof VerhuurderInstellingen>(key: K, value: VerhuurderInstellingen[K]) =>
    setData((prev) => ({ ...prev, [key]: value }));

  const opslaan = async () => {
    if (!userId) return;
    setBusy(true);
    setFout(null);
    const { error } = await slaVerhuurderInstellingenOp(userId, data);
    setBusy(false);
    if (error) setFout(`Opslaan mislukt: ${error}`);
    else setFout(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-navy">Mijn Verhuur Instellingen</h1>
          <p className="text-xs text-gray-500">Huisregels, borg, annuleringsvoorwaarden en ophaaltijden.</p>
        </div>
        <button
          type="button"
          onClick={opslaan}
          disabled={busy || loading}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#0B7A7B] hover:bg-[#0a6b6c] text-white font-black text-xs px-5 py-3 shadow-md transition disabled:opacity-60 cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Opslaan
        </button>
      </div>

      {fout && (
        <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{fout}</p>
      )}

      {loading && <p className="text-sm text-gray-500">Laden…</p>}

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-6">
        <div className="border-b border-gray-100 pb-3">
          <h4 className="font-black text-slate-900 text-sm">Huisregels & Voorwaarden</h4>
          <p className="text-gray-400 text-[11px]">Deze instellingen worden bij het registreren van een nieuw voertuig vooraf ingevuld.</p>
        </div>

        <div className="space-y-2">
          <label className="font-bold text-slate-800 block flex items-center gap-1.5 text-xs">
            <FileText className="w-4 h-4 text-[#0B7A7B]" /> Huurvoorwaarden & Regels (Omschrijving)
          </label>
          <textarea
            value={data.huurvoorwaarden}
            onChange={(e) => set('huurvoorwaarden', e.target.value)}
            rows={4}
            placeholder="Bijv. Borgsom € 500 bij ophalen, schoon achterlaten of extra kilometers in overleg..."
            className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 text-xs font-semibold outline-none resize-none focus:border-[#0B7A7B] focus:bg-white transition"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
            <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
              <Calendar className="w-4 h-4 text-[#0B7A7B]" /> Minimaal aantal huurdagen
            </label>
            <input
              type="number"
              min="1"
              value={data.minimaal_aantal_dagen}
              onChange={(e) => set('minimaal_aantal_dagen', e.target.value)}
              placeholder="Bijv. 3"
              className="w-full p-3 rounded-xl border border-gray-200 bg-white text-xs font-bold text-center outline-none focus:border-[#0B7A7B]"
            />
          </div>
          <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
            <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
              <Gauge className="w-4 h-4 text-[#0B7A7B]" /> Inbegrepen kilometers per week
            </label>
            <select
              value={data.inbegrepen_kilometers}
              onChange={(e) => set('inbegrepen_kilometers', e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-200 bg-white text-xs font-bold outline-none focus:border-[#0B7A7B]"
            >
              {KILO_OPTIES.map((k) => (
                <option key={k} value={k}>{k === 'Onbeperkt' ? 'Onbeperkt' : `${k} km`}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h5 className="font-bold text-slate-800 text-xs">Huisregels & Toegestane Opties</h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {HUISREGELS.map((item) => {
              const IconComp = item.icon;
              const isChecked = Boolean(data[item.key]);
              return (
                <div
                  key={item.key}
                  onClick={() => set(item.key, !isChecked)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition cursor-pointer shadow-sm ${
                    isChecked
                      ? 'border-[#0B7A7B] bg-[#0B7A7B]/5 text-slate-900 ring-1 ring-[#0B7A7B]/30'
                      : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${isChecked ? 'bg-[#0B7A7B] text-white shadow-sm' : 'bg-gray-100 text-gray-500'}`}>
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span className="font-extrabold text-xs">{item.label}</span>
                  </div>
                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition ${isChecked ? 'bg-[#0B7A7B] border-[#0B7A7B] text-white' : 'border-gray-300 bg-white'}`}>
                    {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}