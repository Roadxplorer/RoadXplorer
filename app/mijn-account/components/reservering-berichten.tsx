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
import { fallbackImage } from '@/app/reisplanner/components/destination-images';
import { Send, Car, CalendarRange, MapPin, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react';

function statusBadge(status: string): string {
  if (status === 'geboekt') return 'bg-emerald-100 text-emerald-800';
  if (status === 'geaccepteerd') return 'bg-amber-100 text-amber-800';
  if (status === 'afgewezen') return 'bg-rose-100 text-rose-700';
  return 'bg-gray-100 text-gray-700';
}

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
    if (!user) { setLoading(false); return; }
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
  }, [openId, busy]);

  const stuur = async (id: string) => {
    if (!bericht.trim() || busy) return;
    setBusy(true);
    await stuurBericht(id, role, bericht.trim(), userId);
    setBericht('');
    setThread(await haalBerichten(id));
    setBusy(false);
  };

  const periode = (r: Reservering) =>
    `${r.ophaal_datum || '?'} t/m ${r.retour_datum || '?'} · ${r.reis_dagen || '?'} dagen`;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative rounded-3xl overflow-hidden p-6 sm:p-8 text-white shadow-xl bg-gradient-to-br from-[#061923] via-[#0F3A4A] to-[#061923]">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-[#E9C16F]" />
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Berichten</p>
            <h1 className="text-xl sm:text-2xl font-black leading-tight">
              Chat met {role === 'verhuurder' ? 'huurders' : 'verhuurders'}
            </h1>
            <p className="text-[11px] text-white/70">Alle gesprekken over je reserveringen op één plek.</p>
          </div>
        </div>
      </div>

      {loading && <p className="text-sm text-gray-500">Laden…</p>}

      {!loading && reserveringen.length === 0 && (
        <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Nog geen berichten.
        </div>
      )}

      <div className="space-y-3">
        {reserveringen.map((r) => {
          const open = openId === r.id;
          return (
            <div key={r.id} className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : r.id)}
                className="w-full flex items-center gap-3 p-4 text-left hover:bg-gray-50 transition cursor-pointer"
              >
                <img
                  src={fallbackImage(r.voertuig_titel || 'camper', 200, 200)}
                  alt={r.voertuig_titel || 'Voertuig'}
                  className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-gray-100"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-black text-[#0B2735] truncate">{r.voertuig_titel || 'Voertuig'}</p>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${statusBadge(r.status)}`}>{r.status}</span>
                  </div>
                  <p className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#0B7A7B]" /> {r.bestemming || 'Bestemming onbekend'}
                  </p>
                  <p className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                    <CalendarRange className="w-3 h-3 text-[#0B7A7B]" /> {periode(r)}
                  </p>
                </div>
                {open ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
              </button>

              {open && (
                <div className="px-4 pb-4 space-y-2 border-t border-gray-100 pt-3">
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
                      onKeyDown={(e) => { if (e.key === 'Enter') stuur(r.id); }}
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
          );
        })}
      </div>
    </div>
  );
}