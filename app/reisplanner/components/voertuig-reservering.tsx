'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Car,
  CalendarRange,
  Search,
  Trash2,
  Send,
  Check,
  Clock,
  Loader2,
  Wallet,
} from 'lucide-react';
import {
  type Reservering,
  type ReserveringBericht,
  maakReservering,
  haalBerichten,
  stuurBericht,
  markeerGeboekt,
} from '@/lib/reserveringen';
import type { BetalingSchema } from '@/lib/betalingen';

function euro(n: number | null | undefined): string {
  return `€${Math.round(Number(n) || 0).toLocaleString('nl-NL')}`;
}

export function VoertuigActies({
  voertuigTitel,
  onAnderVoertuig,
  onVerwijderen,
  onReserveren,
  reserveringStatus,
}: {
  voertuigTitel: string;
  onAnderVoertuig: () => void;
  onVerwijderen: () => void;
  onReserveren: () => void;
  reserveringStatus?: string | null;
}) {
  const gereserveerd = reserveringStatus === 'aanvraag' || reserveringStatus === 'geaccepteerd' || reserveringStatus === 'geboekt';
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Gekozen voertuig: <span className="font-bold text-[#0B2735]">{voertuigTitel}</span>
      </p>
      <button
        type="button"
        onClick={onAnderVoertuig}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-gray-200 hover:border-[#0B7A7B] hover:bg-[#F2F8F8] transition text-left cursor-pointer"
      >
        <span className="w-9 h-9 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0"><Search className="w-4 h-4" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-bold text-[#0B2735]">Ander voertuig kiezen</span>
          <span className="block text-[11px] text-gray-500">Bekijk de voertuigen-listing</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onReserveren}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 transition text-left cursor-pointer"
      >
        <span className="w-9 h-9 rounded-xl bg-[#D6A23A]/20 text-[#a97a1e] flex items-center justify-center shrink-0"><CalendarRange className="w-4 h-4" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-bold text-[#0B2735]">{gereserveerd ? 'Reservering bekijken' : 'Voertuig reserveren'}</span>
          <span className="block text-[11px] text-gray-500">{gereserveerd ? 'Bekijk de status en berichten' : 'Verstuur een reserveringsaanvraag'}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onVerwijderen}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-gray-200 hover:border-rose-200 hover:bg-rose-50 transition text-left cursor-pointer"
      >
        <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0"><Trash2 className="w-4 h-4" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-bold text-[#0B2735]">Uit de reis halen</span>
          <span className="block text-[11px] text-gray-500">Verwijder het voertuig uit deze reis</span>
        </span>
      </button>
    </div>
  );
}

export function ReserveringModal({
  open,
  onClose,
  reizigerId,
  voertuigTitel,
  voertuigId,
  reisId,
  verhuurderNaam,
  bestemming,
  vertrekLocatie,
  ophaalDatum,
  retourDatum,
  reisDagen,
  huursom,
  borg,
  boekingskosten,
  betalingSchema,
  bestaande,
  standaardBericht,
  standaardNaam,
  standaardAdres,
  routeStops = [],
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  reizigerId: string;
  voertuigTitel: string;
  voertuigId: number | null;
  reisId?: string | null;
  verhuurderNaam: string | null;
  bestemming: string;
  vertrekLocatie: string;
  ophaalDatum: string;
  retourDatum: string;
  reisDagen: number;
  huursom: number;
  borg: number;
  boekingskosten: number;
  betalingSchema: BetalingSchema;
  bestaande: Reservering | null;
  standaardBericht?: string;
  standaardNaam?: string;
  standaardAdres?: string;
  routeStops?: string[];
  onCreated: () => void;
}) {
  const [bericht, setBericht] = useState('');
  const [busy, setBusy] = useState(false);
  const [actie, setActie] = useState<string | null>(null);
  const [thread, setThread] = useState<ReserveringBericht[]>([]);
  const [nieuwBericht, setNieuwBericht] = useState('');
  const [reizigerNaam, setReizigerNaam] = useState('');
  const [reizigerAdres, setReizigerAdres] = useState('');
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !bestaande?.id) {
      setThread([]);
      return;
    }
    haalBerichten(bestaande.id).then(setThread);
  }, [open, bestaande?.id, actie]);

  useEffect(() => {
    if (open && !bestaande) {
      setBericht(standaardBericht || '');
      setReizigerNaam(standaardNaam || '');
      setReizigerAdres(standaardAdres || '');
      setFout(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bestaande?.id, standaardBericht, standaardNaam, standaardAdres]);

  if (!open) return null;

  const status = bestaande?.status ?? null;
  const deadline = bestaande?.eerste_betaling_deadline ? new Date(bestaande.eerste_betaling_deadline) : null;
  const urenTotDeadline = deadline ? Math.max(0, Math.round((deadline.getTime() - Date.now()) / 3600000)) : null;

  const vraag = async () => {
    if (busy) return;
    if (!reizigerNaam.trim() || !reizigerAdres.trim()) {
      setFout('Vul je naam en adres in.');
      return;
    }
    setBusy(true);
    setFout(null);
    const { error } = await maakReservering({
      reizigerId,
      reizigerNaam: reizigerNaam.trim(),
      reizigerAdres: reizigerAdres.trim(),
      voertuigId,
      reisId,
      voertuigTitel,
      verhuurderNaam,
      bestemming,
      vertrekLocatie,
      ophaalDatum,
      retourDatum,
      reisDagen,
      huursom,
      borg,
      boekingskosten,
      bericht,
      samenvatting: { bestemming, vertrekLocatie, ophaalDatum, retourDatum, reisDagen, voertuigTitel, route: routeStops },
      betalingSchema,
    });
    setBusy(false);
    if (!error) {
      setBericht('');
      onCreated();
    } else {
      setFout(`Opslaan mislukt: ${error}`);
    }
  };

  const boek = async () => {
    if (!bestaande || busy) return;
    setBusy(true);
    await markeerGeboekt(bestaande.id);
    setBusy(false);
    onCreated();
  };

  const verstuur = async () => {
    if (!bestaande || !nieuwBericht.trim()) return;
    setBusy(true);
    await stuurBericht(bestaande.id, 'reiziger', nieuwBericht.trim(), reizigerId);
    setNieuwBericht('');
    setActie(`m-${Date.now()}`);
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6">
      <div className="absolute inset-0 bg-[#061923]/75 backdrop-blur-md" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-white/10">
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#061923] via-[#0F3A4A] to-[#061923] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <Car className="w-5 h-5 text-[#E9C16F]" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#E9C16F]">Reservering</p>
                <p className="text-sm font-black leading-tight truncate">{voertuigTitel}</p>
                {verhuurderNaam && <p className="text-[11px] text-white/60 truncate">Verhuurder: {verhuurderNaam}</p>}
              </div>
            </div>
            <button type="button" onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Reisplan dat naar de verhuurder gaat */}
          <div className="rounded-2xl border border-white/10 bg-[#092B38] p-4 text-white space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#E9C16F]">Reisplan</p>
            {routeStops.length > 1 ? (
              <div className="flex flex-wrap items-center gap-1">
                {routeStops.map((stop, i) => (
                  <React.Fragment key={`${stop}-${i}`}>
                    {i > 0 && <span className="text-white/30">→</span>}
                    <span className="rounded-full bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">{stop}</span>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <div className="text-white/80 text-xs">{vertrekLocatie} → {bestemming}</div>
            )}
            <div className="flex items-center gap-2 text-white/70 text-xs pt-1">
              <CalendarRange className="w-3.5 h-3.5 text-[#55D8CE]" />{ophaalDatum} t/m {retourDatum} · {reisDagen} dagen verhuur
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-2">
              <span className="flex items-center gap-1.5 text-white/60 text-xs"><Wallet className="w-3.5 h-3.5 text-[#E9C16F]" />Huursom {euro(huursom)}{borg > 0 ? ` · borg ${euro(borg)}` : ''} · kosten {euro(boekingskosten)}</span>
              <span className="font-black text-white">{euro(huursom + borg + boekingskosten)}</span>
            </div>
          </div>

          {/* Betalingsschema */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Betaling na acceptatie · 72 uur</p>
            <p className="text-[10px] font-semibold text-amber-700/80">{betalingSchema.momentVanBoeken}</p>
            {betalingSchema.regels.map((r, i) => (
              <div key={i} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-gray-600">{r.moment}<span className="block text-[10px] text-gray-400">{r.detail}</span></span>
                <span className="font-black text-[#0B2735] shrink-0">{euro(r.bedrag)}</span>
              </div>
            ))}
          </div>

          {!bestaande && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Naam</label>
                  <input
                    value={reizigerNaam}
                    onChange={(e) => setReizigerNaam(e.target.value)}
                    placeholder="Voor- en achternaam"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Adres</label>
                  <input
                    value={reizigerAdres}
                    onChange={(e) => setReizigerAdres(e.target.value)}
                    placeholder="Straat, huisnummer, postcode, plaats"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Bericht aan de verhuurder</label>
                <textarea
                  value={bericht}
                  onChange={(e) => setBericht(e.target.value)}
                  rows={4}
                  placeholder="De samenvatting van je reis wordt automatisch meegestuurd — pas gerust aan of voeg iets toe…"
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                />
              </div>
              {fout && (
                <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{fout}</p>
              )}
              <button
                type="button"
                onClick={vraag}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E9C16F] to-[#D6A637] hover:from-[#f0cd86] hover:to-[#c99a2b] text-[#0B2735] font-black text-sm py-3.5 shadow-lg shadow-[#D6A637]/25 transition disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Reservering aanvragen
              </button>
            </>
          )}

          {bestaande && (
            <div className="space-y-3">
              <div className={`rounded-2xl border p-3 text-xs font-bold flex items-center gap-2 ${
                status === 'geboekt' ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : status === 'geaccepteerd' ? 'border-amber-200 bg-amber-50 text-amber-800'
                : status === 'afgewezen' ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-gray-200 bg-gray-50 text-gray-700'
              }`}>
                {status === 'geboekt' ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                {status === 'aanvraag' && 'In afwachting van de verhuurder…'}
                {status === 'geaccepteerd' && (urenTotDeadline !== null ? `Geaccepteerd — betaal binnen ${urenTotDeadline} uur de eerste betaling` : 'Geaccepteerd — betaal de eerste betaling')}
                {status === 'afgewezen' && 'Afgewezen door de verhuurder'}
                {status === 'geboekt' && 'Geboekt — eerste betaling ontvangen. Fijne reis!'}
              </div>

              {status === 'geaccepteerd' && (
                <button
                  type="button"
                  onClick={boek}
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#0B7A7B] hover:bg-[#0a6b6c] text-white font-black text-sm py-3 shadow-md transition disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Boeken · eerste betaling {euro(betalingSchema.eersteBetaling)}
                </button>
              )}

              {/* Berichten-thread */}
              <div className="rounded-2xl border border-gray-200 p-3 space-y-2 max-h-56 overflow-y-auto bg-gray-50">
                {thread.length === 0 && <p className="text-[11px] text-gray-400">Nog geen berichten.</p>}
                {thread.map((m) => (
                  <div key={m.id} className={`text-xs rounded-xl px-3 py-2 ${m.afzender === 'reiziger' ? 'bg-[#0B7A7B]/10 text-[#0B2735] ml-6' : m.afzender === 'verhuurder' ? 'bg-white border border-gray-200 mr-6' : 'bg-amber-50 text-amber-800 mr-6'}`}>
                    <p className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-0.5">{m.afzender}</p>
                    {m.tekst}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={nieuwBericht}
                  onChange={(e) => setNieuwBericht(e.target.value)}
                  placeholder="Typ een bericht…"
                  className="flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs outline-none focus:border-[#0B7A7B]"
                  onKeyDown={(e) => { if (e.key === 'Enter') verstuur(); }}
                />
                <button type="button" onClick={verstuur} disabled={busy || !nieuwBericht.trim()} className="p-2.5 rounded-xl bg-[#0B2735] text-white disabled:opacity-50 cursor-pointer"><Send className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
