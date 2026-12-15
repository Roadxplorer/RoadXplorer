'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Car,
  CalendarRange,
  MapPin,
  Search,
  Trash2,
  Send,
  Check,
  Clock,
  Loader2,
  Wallet,
  MessageSquare,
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
  huisdieren = false,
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
  huisdieren?: boolean;
  routeStops?: string[];
  onCreated: () => void;
}) {
  const [bericht, setBericht] = useState('');
  const [busy, setBusy] = useState(false);
  const [actie, setActie] = useState<string | null>(null);
  const [thread, setThread] = useState<ReserveringBericht[]>([]);
  const [nieuwBericht, setNieuwBericht] = useState('');
  const [voornaam, setVoornaam] = useState('');
  const [achternaam, setAchternaam] = useState('');
  const [adres, setAdres] = useState('');
  const [postcode, setPostcode] = useState('');
  const [plaats, setPlaats] = useState('');
  const [land, setLand] = useState('');
  const [leeftijd, setLeeftijd] = useState('');
  const [ervaring, setErvaring] = useState('');
  const [rijbewijs, setRijbewijs] = useState('');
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
      setFout(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bestaande?.id, standaardBericht]);

  if (!open) return null;

  const status = bestaande?.status ?? null;
  const deadline = bestaande?.eerste_betaling_deadline ? new Date(bestaande.eerste_betaling_deadline) : null;
  const urenTotDeadline = deadline ? Math.max(0, Math.round((deadline.getTime() - Date.now()) / 3600000)) : null;

  const vraag = async () => {
    if (busy) return;
    if (!voornaam.trim() || !achternaam.trim() || !adres.trim() || !postcode.trim() || !plaats.trim() || !land.trim()) {
      setFout('Vul alle gegevens in.');
      return;
    }
    if (!leeftijd.trim() || !ervaring.trim() || !rijbewijs.trim()) {
      setFout('Vul je leeftijd, ervaring en rijbewijs in.');
      return;
    }
    setBusy(true);
    setFout(null);
    const extra: string[] = [
      `Leeftijd: ${leeftijd.trim()}`,
      `Ervaring met dit type voertuig: ${ervaring.trim()}`,
      `Rijbewijs: ${rijbewijs.trim()}`,
    ];
    if (huisdieren) extra.push('Huisdieren: ja (reizigers nemen huisdieren mee)');
    const { error } = await maakReservering({
      reizigerId,
      reizigerNaam: `${voornaam.trim()} ${achternaam.trim()}`,
      reizigerAdres: `${adres.trim()}, ${postcode.trim()} ${plaats.trim()}, ${land.trim()}`,
      extraInfo: extra,
      voertuigId,
      reisId,
      voertuigTitel,
      verhuurderNaam,
      bestemming,
      vertrekLocatie,
      reisDagen,
      ophaalDatum,
      retourDatum,
      huursom,
      borg,
      boekingskosten,
      bericht,
      samenvatting: { bestemming, vertrekLocatie, reisDagen, voertuigTitel, route: routeStops },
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
          <div className="rounded-2xl border border-white/10 bg-[#092B38] p-4 text-white space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#E9C16F]">Reisplan</p>
            <div className="flex items-center gap-2 text-white/80 text-xs"><MapPin className="w-3.5 h-3.5 text-[#55D8CE]" />Vertrek: {vertrekLocatie}</div>
            <div className="flex items-center gap-2 text-white/80 text-xs"><MapPin className="w-3.5 h-3.5 text-[#55D8CE]" />Bestemming: {bestemming}</div>
            <div className="flex items-center gap-2 text-white/80 text-xs"><CalendarRange className="w-3.5 h-3.5 text-[#55D8CE]" />Duur: {reisDagen} dagen</div>
            <div className="flex items-center gap-2 text-white/80 text-xs"><CalendarRange className="w-3.5 h-3.5 text-[#55D8CE]" />Datums: {ophaalDatum || '?'} t/m {retourDatum || '?'}</div>
          </div>

          {/* Betalingsschema */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Betaling na acceptatie · 72 uur</p>
            <p className="text-[10px] font-semibold text-amber-700/80">{betalingSchema.momentVanBoeken}</p>
            <div className="flex items-center justify-between border-t border-amber-200/60 pt-2">
              <span className="text-[11px] font-bold text-amber-800">Totaal</span>
              <span className="font-black text-[#0B2735]">{euro(huursom + borg + boekingskosten)}</span>
            </div>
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
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Voornaam</label>
                  <input
                    value={voornaam}
                    onChange={(e) => setVoornaam(e.target.value)}
                    placeholder="Voornaam"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Achternaam</label>
                  <input
                    value={achternaam}
                    onChange={(e) => setAchternaam(e.target.value)}
                    placeholder="Achternaam"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Adres</label>
                  <input
                    value={adres}
                    onChange={(e) => setAdres(e.target.value)}
                    placeholder="Straat en huisnummer"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Postcode</label>
                  <input
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value)}
                    placeholder="Postcode"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Plaats</label>
                  <input
                    value={plaats}
                    onChange={(e) => setPlaats(e.target.value)}
                    placeholder="Plaats"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Land</label>
                  <input
                    value={land}
                    onChange={(e) => setLand(e.target.value)}
                    placeholder="Land"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Leeftijd</label>
                  <input
                    value={leeftijd}
                    onChange={(e) => setLeeftijd(e.target.value)}
                    placeholder="Leeftijd"
                    inputMode="numeric"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Rijbewijs</label>
                  <select
                    value={rijbewijs}
                    onChange={(e) => setRijbewijs(e.target.value)}
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  >
                    <option value="">Kies je rijbewijs…</option>
                    {['B', 'C1', 'C', 'C1E', 'CE'].map((x) => (
                      <option key={x} value={x}>Rijbewijs {x}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Ervaring met dit type voertuig</label>
                  <select
                    value={ervaring}
                    onChange={(e) => setErvaring(e.target.value)}
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:bg-white transition"
                  >
                    <option value="">Kies je ervaring…</option>
                    {['Nog geen ervaring', 'Minder dan 1 jaar', '1–3 jaar', '3–5 jaar', 'Meer dan 5 jaar'].map((x) => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>
                </div>
                {huisdieren && (
                  <div className="sm:col-span-2 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-800">
                    🐾 Huisdieren gaan mee — de verhuurder ziet dit bij de aanvraag.
                  </div>
                )}
              </div>
              <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-[#F7FAFA] to-white p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">
                      <MessageSquare className="w-3.5 h-3.5" />
                    </span>
                    <label className="text-[10px] font-bold text-gray-500 uppercase truncate">Bericht aan de verhuurder</label>
                  </span>
                  <span className="text-[10px] font-semibold text-gray-400 shrink-0">optioneel</span>
                </div>
                <textarea
                  value={bericht}
                  onChange={(e) => setBericht(e.target.value)}
                  rows={4}
                  placeholder="De samenvatting van je reis wordt automatisch meegestuurd — pas gerust aan of voeg iets toe…"
                  className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs text-[#0B2735] outline-none focus:border-[#0B7A7B] focus:ring-2 focus:ring-[#0B7A7B]/20 transition"
                />
                <p className="text-[10px] text-gray-400">Je reisplan (route, datums en duur) wordt automatisch toegevoegd.</p>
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
