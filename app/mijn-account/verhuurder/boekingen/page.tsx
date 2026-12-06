'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  accepteerReservering,
  wijsReserveringAf,
  haalReserveringenVoorVerhuurder,
  haalBerichten,
  stuurBericht,
  verwijderReservering,
  type Reservering,
  type ReserveringBericht,
} from '@/lib/reserveringen';
import { Check, X, Clock, CalendarRange, Route, Send, Loader2, User, Wallet, Trash2 } from 'lucide-react';

function euro(n: number | null | undefined): string {
  return `€${Math.round(Number(n) || 0).toLocaleString('nl-NL')}`;
}

// Haal de door de reiziger ingevulde gegevens uit het systeembericht.
function parseReizigerInfo(berichten: ReserveringBericht[]): Record<string, string> {
  const info: Record<string, string> = {};
  const sys = berichten.find((m) => m.afzender === 'systeem' && m.tekst.includes('reserveringsaanvraag'));
  if (!sys) return info;
  sys.tekst.split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key && val && key !== 'Nieuwe reserveringsaanvraag ontvangen') info[key] = val;
  });
  return info;
}

function statusBadge(status: string) {
  if (status === 'geboekt') return 'bg-emerald-100 text-emerald-800';
  if (status === 'geaccepteerd') return 'bg-amber-100 text-amber-800';
  if (status === 'afgewezen') return 'bg-rose-100 text-rose-700';
  return 'bg-gray-100 text-gray-700';
}

export default function BoekingenPage() {
  const [reserveringen, setReserveringen] = useState<Reservering[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<ReserveringBericht[]>([]);
  const [bericht, setBericht] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [afwijsId, setAfwijsId] = useState<string | null>(null);
  const [afwijsReden, setAfwijsReden] = useState('');
  const [afwijsFout, setAfwijsFout] = useState<string | null>(null);
  const [infoMap, setInfoMap] = useState<Record<string, Record<string, string>>>({});
  const [fout, setFout] = useState<string | null>(null);

  const laad = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    setUserId(user?.id ?? null);
    const naam = (user?.user_metadata?.naam || user?.user_metadata?.full_name || user?.email || '') as string;
    const lijst = await haalReserveringenVoorVerhuurder(user?.id ?? '', naam);
    setReserveringen(lijst);
    const infos: Record<string, Record<string, string>> = {};
    await Promise.all(
      lijst.map(async (r) => {
        const berichten = await haalBerichten(r.id);
        infos[r.id] = parseReizigerInfo(berichten);
      })
    );
    setInfoMap(infos);
    setLoading(false);
  };

  useEffect(() => {
    laad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!openId) return;
    haalBerichten(openId).then(setThread);
  }, [openId]);

  const accepteer = async (id: string) => {
    setBusyId(id);
    await accepteerReservering(id);
    await laad();
    setBusyId(null);
  };

  const wijsAf = (id: string) => {
    setAfwijsId(id);
    setAfwijsReden('');
    setAfwijsFout(null);
  };

  const bevestigAfwijzing = async () => {
    if (!afwijsId) return;
    if (!afwijsReden.trim()) {
      setAfwijsFout('Geef een reden op voor de afwijzing.');
      return;
    }
    setBusyId(afwijsId);
    await wijsReserveringAf(afwijsId, afwijsReden.trim());
    setAfwijsId(null);
    await laad();
    setBusyId(null);
  };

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

  const stuur = async (id: string) => {
    if (!bericht.trim()) return;
    setBusyId(id);
    await stuurBericht(id, 'verhuurder', bericht.trim(), userId);
    setBericht('');
    setThread(await haalBerichten(id));
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <div className="pl-10">
        <h1 className="text-3xl font-black text-navy">Inkomende Boekingen</h1>
        <p className="text-xs text-gray-500">Beheer reserveringsaanvragen, accepteer of wijs af en chat met de reiziger.</p>
      </div>

      {fout && (
        <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{fout}</p>
      )}

      {loading && <p className="text-sm text-gray-500">Laden…</p>}
      {!loading && reserveringen.length === 0 && (
        <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Nog geen reserveringsaanvragen.
        </div>
      )}

      <div className="space-y-4">
        {reserveringen.map((r) => (
          <div key={r.id} className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-[#0B2735] text-white flex items-center justify-center"><User className="w-4 h-4" /></span>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#0B2735] truncate">Aanvraag · {r.voertuig_titel || 'Voertuig'}</p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {infoMap[r.id]?.['Naam'] ? `Reiziger: ${infoMap[r.id]['Naam']}` : `Reiziger ${r.reiziger_id.slice(0, 8)}…`}
                      </p>
                    </div>
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${statusBadge(r.status)}`}>{r.status}</span>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-[#F7FAFA] p-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-[#0B2735] font-semibold"><Route className="w-3.5 h-3.5 text-[#0B7A7B]" />Bestemming: {r.bestemming || '?'}</div>
                <div className="flex items-center gap-2 text-gray-600"><CalendarRange className="w-3.5 h-3.5 text-[#0B7A7B]" />Periode: {r.ophaal_datum || '?'} t/m {r.retour_datum || '?'} · {r.reis_dagen || '?'} dagen</div>
                <div className="flex items-center gap-2 text-gray-600"><Wallet className="w-3.5 h-3.5 text-[#D6A23A]" />Huursom {euro(r.huursom)}{(r.borg || 0) > 0 ? ` · borg ${euro(r.borg)}` : ''} · kosten {euro(r.boekingskosten)}</div>
                {(() => {
                  const info = infoMap[r.id] || {};
                  const rijen: [string, string][] = [
                    ['Naam', info['Naam']],
                    ['Adres', info['Adres']],
                    ['Leeftijd', info['Leeftijd']],
                    ['Rijbewijs', info['Rijbewijs']],
                    ['Ervaring met dit type voertuig', info['Ervaring met dit type voertuig']],
                  ];
                  const zichtbaar = rijen.filter(([, v]) => Boolean(v));
                  if (zichtbaar.length === 0) return null;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-gray-200 pt-2">
                      {zichtbaar.map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <p className="text-[9px] font-black uppercase tracking-wider text-gray-400">{k}</p>
                          <p className="text-[11px] font-semibold text-[#0B2735] break-words">{v}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
                {r.bericht && <p className="text-gray-600 italic pt-1 border-t border-gray-200">“{r.bericht}”</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                {r.status === 'aanvraag' && (
                  <>
                    <button
                      type="button"
                      onClick={() => accepteer(r.id)}
                      disabled={busyId === r.id}
                      className="flex items-center gap-2 rounded-2xl bg-[#0B7A7B] hover:bg-[#0a6b6c] text-white font-black text-xs px-4 py-2.5 transition disabled:opacity-60 cursor-pointer"
                    >
                      {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Accepteren
                    </button>
                    <button
                      type="button"
                      onClick={() => wijsAf(r.id)}
                      disabled={busyId === r.id}
                      className="flex items-center gap-2 rounded-2xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs px-4 py-2.5 transition disabled:opacity-60 cursor-pointer"
                    >
                      <X className="w-4 h-4" /> Afwijzen
                    </button>
                  </>
                )}
                {r.status === 'geaccepteerd' && r.eerste_betaling_deadline && (
                  <span className="flex items-center gap-2 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2">
                    <Clock className="w-3.5 h-3.5" /> Reiziger heeft 72 uur voor de 1e betaling
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setOpenId(openId === r.id ? null : r.id)}
                  className="flex items-center gap-2 rounded-2xl border border-gray-200 text-[#0B2735] hover:bg-gray-50 font-bold text-xs px-4 py-2.5 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Berichten
                </button>
                <button
                  type="button"
                  onClick={() => verwijder(r.id)}
                  disabled={busyId === r.id}
                  title="Reservering verwijderen"
                  aria-label="Reservering verwijderen"
                  className="ml-auto flex items-center justify-center rounded-2xl border border-rose-200 text-rose-600 hover:bg-rose-50 p-2.5 transition disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {openId === r.id && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="rounded-2xl border border-gray-200 p-3 space-y-2 max-h-56 overflow-y-auto bg-gray-50">
                    {thread.length === 0 && <p className="text-[11px] text-gray-400">Nog geen berichten.</p>}
                    {thread.map((m) => (
                      <div key={m.id} className={`text-xs rounded-xl px-3 py-2 ${m.afzender === 'verhuurder' ? 'bg-[#0B7A7B]/10 text-[#0B2735] ml-6' : m.afzender === 'reiziger' ? 'bg-white border border-gray-200 mr-6' : 'bg-amber-50 text-amber-800 mr-6'}`}>
                        <p className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-0.5">{m.afzender}</p>
                        {m.tekst}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={bericht}
                      onChange={(e) => setBericht(e.target.value)}
                      placeholder="Antwoord de reiziger…"
                      className="flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs outline-none focus:border-[#0B7A7B]"
                      onKeyDown={(e) => { if (e.key === 'Enter') stuur(r.id); }}
                    />
                    <button type="button" onClick={() => stuur(r.id)} disabled={busyId === r.id || !bericht.trim()} className="p-2.5 rounded-xl bg-[#0B2735] text-white disabled:opacity-50 cursor-pointer"><Send className="w-4 h-4" /></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {afwijsId && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6">
          <div className="absolute inset-0 bg-[#061923]/70 backdrop-blur-sm" onClick={() => setAfwijsId(null)} />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white shadow-2xl border border-gray-200 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center"><X className="w-4 h-4" /></span>
              <div>
                <p className="text-sm font-black text-[#0B2735] leading-tight">Reservering afwijzen</p>
                <p className="text-[11px] text-gray-500">Geef een reden op (verplicht).</p>
              </div>
            </div>
            <textarea
              value={afwijsReden}
              onChange={(e) => setAfwijsReden(e.target.value)}
              rows={4}
              placeholder="Bijv. niet beschikbaar in deze periode…"
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B]"
            />
            {afwijsFout && <p className="text-[11px] font-semibold text-rose-600">{afwijsFout}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAfwijsId(null)} className="rounded-2xl border border-gray-200 px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer">Annuleren</button>
              <button type="button" onClick={bevestigAfwijzing} disabled={busyId === afwijsId} className="rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-4 py-2.5 transition disabled:opacity-60 cursor-pointer">Afwijzen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
