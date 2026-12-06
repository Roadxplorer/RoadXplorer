'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorReiziger, markeerGeboekt, verwijderReservering, type Reservering } from '@/lib/reserveringen';
import { Check, Clock, CalendarRange, Route, Loader2, Wallet, Trash2 } from 'lucide-react';

function euro(n: number | null | undefined): string {
  return `€${Math.round(Number(n) || 0).toLocaleString('nl-NL')}`;
}

function statusBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case 'geboekt': return { label: 'Geboekt', cls: 'bg-emerald-100 text-emerald-800' };
    case 'geaccepteerd': return { label: 'Geaccepteerd', cls: 'bg-amber-100 text-amber-800' };
    case 'afgewezen': return { label: 'Afgewezen', cls: 'bg-rose-100 text-rose-700' };
    default: return { label: 'In afwachting', cls: 'bg-gray-100 text-gray-700' };
  }
}

export default function MijnBoekingenPage() {
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);

  const laad = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) {
      setLoading(false);
      return;
    }
    setReserveringen(await haalReserveringenVoorReiziger(uid));
    setLoading(false);
  };

  useEffect(() => {
    laad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verwijder = async (id: string) => {
    setBusyId(id);
    const { error } = await verwijderReservering(id);
    setBusyId(null);
    if (error) {
      setFout(`Verwijderen mislukt: ${error}`);
      return;
    }
    setFout(null);
    await laad();
  };

  const boek = async (id: string) => {
    setBusyId(id);
    await markeerGeboekt(id);
    await laad();
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Boekingen</h1>
          <p className="text-xs text-gray-200">Overzicht van al je huidige en afgeronde camperboekingen.</p>
        </div>
      </div>

      {fout && (
        <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{fout}</p>
      )}

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Mijn reserveringen</h3>

        {loading && <p className="text-sm text-gray-500">Laden…</p>}
        {!loading && reserveringen.length === 0 && (
          <p className="text-sm text-gray-500">Je hebt nog geen voertuigreserveringen. Reserveer een voertuig vanuit je reisplanning.</p>
        )}

        <div className="space-y-3">
          {reserveringen.map((r) => {
            const badge = statusBadge(r.status);
            const route = Array.isArray((r.samenvatting as any)?.route) ? ((r.samenvatting as any).route as string[]) : [];
            const deadline = r.eerste_betaling_deadline ? new Date(r.eerste_betaling_deadline) : null;
            const urenTot = deadline ? Math.max(0, Math.round((deadline.getTime() - Date.now()) / 3600000)) : null;
            return (
              <div key={r.id} className="p-4 rounded-2xl bg-sand/40 border border-gray-200 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-extrabold text-navy block text-sm truncate">{r.voertuig_titel || 'Voertuig'}</span>
                    <span className="text-gray-500 text-xs">Periode: {r.ophaal_datum || '?'} t/m {r.retour_datum || '?'} · {r.reis_dagen || '?'} dagen</span>
                  </div>
                  <span className={`${badge.cls} font-bold px-3 py-1 rounded-lg text-xs shrink-0`}>{badge.label}</span>
                </div>

                <div className="text-xs space-y-1">
                  <div className="flex items-center gap-2 text-[#0B2735] font-semibold">
                    <Route className="w-3.5 h-3.5 text-[#0B7A7B]" />
                    {route.length > 1 ? (
                      <span className="flex flex-wrap items-center gap-1">
                        {route.map((s, i) => (
                          <React.Fragment key={`${s}-${i}`}>
                            {i > 0 && <span className="text-gray-300">→</span>}
                            <span>{s}</span>
                          </React.Fragment>
                        ))}
                      </span>
                    ) : (
                      <span>{r.vertrek_locatie || '?'} → {r.bestemming || '?'}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <Wallet className="w-3.5 h-3.5 text-[#D6A23A]" />Huursom {euro(r.huursom)}{(r.borg || 0) > 0 ? ` · borg ${euro(r.borg)}` : ''} · kosten {euro(r.boekingskosten)}
                  </div>
                </div>

                {r.status === 'geaccepteerd' && (
                  <div className="flex items-center gap-3 flex-wrap">
                    {urenTot !== null && (
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-1.5">
                        <Clock className="w-3.5 h-3.5" /> Nog {urenTot} uur voor de eerste betaling
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => boek(r.id)}
                      disabled={busyId === r.id}
                      className="flex items-center gap-2 rounded-2xl bg-[#0B7A7B] hover:bg-[#0a6b6c] text-white font-black text-xs px-4 py-2.5 transition disabled:opacity-60 cursor-pointer"
                    >
                      {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Boeken
                    </button>
                  </div>
                )}

                {r.status === 'aanvraag' && (
                  <p className="text-[11px] text-gray-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Wacht op acceptatie van de verhuurder.</p>
                )}
                {r.status === 'geboekt' && (
                  <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Eerste betaling ontvangen — je boeking staat vast. Fijne reis!</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => verwijder(r.id)}
                    disabled={busyId === r.id}
                    title="Boeking verwijderen"
                    aria-label="Boeking verwijderen"
                    className="flex items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 p-2 transition disabled:opacity-60 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-navy text-base">Boekingshistorie</h3>
        <div className="p-4 rounded-2xl bg-sand/50 border border-gray-200 flex justify-between items-center text-xs">
          <div>
            <span className="font-extrabold text-navy block text-sm">Volkswagen Crafter Luxe Camper</span>
            <span className="text-gray-500">12 juni 2026 - 26 juni 2026</span>
          </div>
          <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg">Bevestigd</span>
        </div>
      </div>
    </div>
  );
}
