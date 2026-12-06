'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorReiziger, markeerGeboekt, verwijderReservering, type Reservering } from '@/lib/reserveringen';
import { Check, Clock, CalendarRange, Car, Loader2, Trash2 } from 'lucide-react';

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
            const deadline = r.eerste_betaling_deadline ? new Date(r.eerste_betaling_deadline) : null;
            const urenTot = deadline ? Math.max(0, Math.round((deadline.getTime() - Date.now()) / 3600000)) : null;
            const totaal = (r.huursom || 0) + (r.boekingskosten || 0);
            const betaald = r.status === 'geboekt' ? Number((r.betaling_schema as any)?.eersteBetaling ?? 0) : 0;
            const openstaand = Math.max(0, totaal - betaald);
            return (
              <div key={r.id} className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#0B2735] to-[#0F3A4A] p-4 text-white space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                      <Car className="w-5 h-5 text-[#E9C16F]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#E9C16F]">Boeking</p>
                      <p className="text-sm font-black leading-tight truncate">{r.voertuig_titel || 'Voertuig'}</p>
                      <p className="text-[11px] text-white/70 truncate">{r.bestemming || 'Bestemming onbekend'}</p>
                    </div>
                  </div>
                  <span className={`${badge.cls} font-bold px-3 py-1 rounded-full text-[10px] shrink-0`}>{badge.label}</span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/80">
                  <span className="flex items-center gap-1.5"><CalendarRange className="w-3.5 h-3.5 text-[#55D8CE]" />{r.ophaal_datum || '?'} t/m {r.retour_datum || '?'} · {r.reis_dagen || '?'} dagen</span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">Totaal</span>
                    <span className="font-black text-white">{euro(totaal)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-300">Betaald</span>
                    <span className="font-black text-emerald-300">{euro(betaald)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
                    <span className="text-amber-200">Nog te betalen</span>
                    <span className="font-black text-amber-200">{euro(openstaand)}</span>
                  </div>
                </div>

                {r.status === 'geaccepteerd' && (
                  <div className="rounded-2xl border border-amber-300/40 bg-amber-400/10 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-black text-amber-200">
                        <Clock className="w-3.5 h-3.5" />{urenTot !== null ? `Betaal binnen ${urenTot} uur` : 'Betaal de eerste betaling'}
                      </span>
                      <span className="text-sm font-black text-white">{euro((r.betaling_schema as any)?.eersteBetaling ?? 0)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => boek(r.id)}
                      disabled={busyId === r.id}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E9C16F] to-[#D6A637] hover:from-[#f0cd86] hover:to-[#c99a2b] text-[#0B2735] font-black text-xs py-2.5 shadow-md transition disabled:opacity-60 cursor-pointer"
                    >
                      {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Boeken · eerste betaling
                    </button>
                  </div>
                )}

                {r.status === 'aanvraag' && (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70"><Clock className="w-3.5 h-3.5" /> In afwachting van acceptatie door de verhuurder.</p>
                )}
                {r.status === 'geboekt' && (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300"><Check className="w-3.5 h-3.5" /> Eerste betaling ontvangen — je boeking staat vast. Fijne reis!</p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => verwijder(r.id)}
                    disabled={busyId === r.id}
                    title="Boeking verwijderen"
                    aria-label="Boeking verwijderen"
                    className="flex items-center justify-center rounded-xl border border-rose-300/40 text-rose-200 hover:bg-rose-500/20 p-2 transition disabled:opacity-60 cursor-pointer"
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
