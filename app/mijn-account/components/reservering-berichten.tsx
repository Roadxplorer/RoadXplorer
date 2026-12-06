'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  haalReserveringenVoorReiziger,
  haalReserveringenVoorVerhuurder,
  haalBerichten,
  stuurBericht,
  type Reservering,
  type ReserveringBericht,
} from '@/lib/reserveringen';
import { Send, Car } from 'lucide-react';

export default function ReserveringBerichten({ role }: { role: 'reiziger' | 'verhuurder' }) {
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<ReserveringBericht[]>([]);
  const [bericht, setBericht] = useState('');
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const laad = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    setUserId(user?.id ?? null);
    if (!user) {
      setLoading(false);
      return;
    }
    const naam = (user.user_metadata?.naam || user.user_metadata?.full_name || user.email || '') as string;
    const lijst =
      role === 'verhuurder'
        ? await haalReserveringenVoorVerhuurder(user.id, naam)
        : await haalReserveringenVoorReiziger(user.id);
    setReserveringen(lijst);
    setLoading(false);
  };

  useEffect(() => {
    void laad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  useEffect(() => {
    if (openId) haalBerichten(openId).then(setThread);
    else setThread([]);
  }, [openId]);

  const stuur = async (id: string) => {
    if (!bericht.trim() || busy) return;
    setBusy(true);
    await stuurBericht(id, role, bericht.trim(), userId);
    setBericht('');
    setThread(await haalBerichten(id));
    setBusy(false);
  };

  const periode = (r: Reservering) =>
    `Periode: ${r.ophaal_datum || '?'} t/m ${r.retour_datum || '?'} · ${r.reis_dagen || '?'} dagen`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-navy">Berichten</h1>
        <p className="text-xs text-gray-500">
          Chat met {role === 'verhuurder' ? 'huurders' : 'verhuurders'} over je reserveringen.
        </p>
      </div>

      {loading && <p className="text-sm text-gray-500">Laden…</p>}
      {!loading && reserveringen.length === 0 && (
        <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Nog geen berichten.
        </div>
      )}

      <div className="space-y-3">
        {reserveringen.map((r) => (
          <div key={r.id} className="bg-white rounded-3xl border border-gray-200 shadow-sm p-4 space-y-3">
            <button
              type="button"
              onClick={() => setOpenId(openId === r.id ? null : r.id)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#0B2735] text-white flex items-center justify-center shrink-0">
                  <Car className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-[#0B2735] truncate">{r.voertuig_titel || 'Voertuig'}</p>
                  <p className="text-[11px] text-gray-500 truncate">{periode(r)}</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 shrink-0">{r.status}</span>
            </button>

            {openId === r.id && (
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <div className="rounded-2xl border border-gray-200 p-3 space-y-2 max-h-64 overflow-y-auto bg-gray-50">
                  {thread.length === 0 && <p className="text-[11px] text-gray-400">Nog geen berichten.</p>}
                  {thread.map((m) => (
                    <div
                      key={m.id}
                      className={`text-xs rounded-xl px-3 py-2 ${
                        m.afzender === role
                          ? 'bg-[#0B7A7B]/10 text-[#0B2735] ml-6'
                          : m.afzender === 'systeem'
                            ? 'bg-amber-50 text-amber-800 mr-6'
                            : 'bg-white border border-gray-200 mr-6'
                      }`}
                    >
                      <p className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-0.5">{m.afzender}</p>
                      {m.tekst}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={bericht}
                    onChange={(e) => setBericht(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') stuur(r.id);
                    }}
                    placeholder="Typ een bericht…"
                    className="flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs outline-none focus:border-[#0B7A7B]"
                  />
                  <button
                    type="button"
                    onClick={() => stuur(r.id)}
                    disabled={busy || !bericht.trim()}
                    className="p-2.5 rounded-xl bg-[#0B2735] text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}