'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { haalReserveringenVoorReiziger, type Reservering } from '@/lib/reserveringen';
import { fallbackImage } from '@/app/reisplanner/components/destination-images';
import { Car, Users, Cog, Fuel, MapPin, ArrowRight, Clock, Check } from 'lucide-react';

type Voertuig = {
  id: number;
  title: string;
  foto_urls?: string[] | null;
  prijs?: string | number | null;
  personen?: number | null;
  transmissie?: string | null;
  brandstof?: string | null;
  ophaal_locatie?: string | null;
};

export default function MijnVoertuigPage() {
  const [reservering, setReservering] = useState<Reservering | null>(null);
  const [voertuig, setVoertuig] = useState<Voertuig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id;
      if (!uid) { setLoading(false); return; }
      const res = await haalReserveringenVoorReiziger(uid);
      const actief = res.find((r) => r.status === 'geaccepteerd' || r.status === 'geboekt' || r.status === 'aanvraag') || null;
      setReservering(actief);
      if (actief?.voertuig_id) {
        const { data: v } = await supabase.from('voertuigen').select('*').eq('id', actief.voertuig_id).maybeSingle();
        setVoertuig((v as Voertuig) || null);
      } else {
        // Fallback: gekozen voertuig uit de laatst opgeslagen reis
        try {
          const raw = localStorage.getItem('roadxplorer_rex_reisplan');
          const gekozen = raw ? JSON.parse(raw)?.gekozenHuurVoertuig : null;
          if (gekozen?.id) {
            const { data: v } = await supabase.from('voertuigen').select('*').eq('id', gekozen.id).maybeSingle();
            setVoertuig((v as Voertuig) || null);
          }
        } catch {}
      }
      setLoading(false);
    })();
  }, []);

  const foto = voertuig?.foto_urls?.[0] || fallbackImage(voertuig?.title || 'camper', 800, 500);
  const status = reservering?.status ?? null;
  const statusLabel = status === 'geboekt' ? 'Geboekt' : status === 'geaccepteerd' ? 'Geaccepteerd' : status === 'aanvraag' ? 'In afwachting' : null;
  const statusCls =
    status === 'geboekt' ? 'bg-emerald-100 text-emerald-800'
    : status === 'geaccepteerd' ? 'bg-amber-100 text-amber-800'
    : 'bg-gray-100 text-gray-700';

  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 text-white shadow-xl flex flex-col justify-center min-h-[160px]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('/homepage background.webp')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-transparent" />
        <div className="relative z-10 space-y-1">
          <h1 className="text-3xl font-black">Mijn Gehuurde Voertuig</h1>
          <p className="text-xs text-gray-200">Alle specificaties, handleidingen en details van je camper voor je aankomende reis.</p>
        </div>
      </div>

      {loading && <p className="text-sm text-gray-500">Laden…</p>}

      {!loading && !voertuig && (
        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm text-center space-y-3">
          <p className="text-sm text-gray-500">Je hebt nog geen voertuig gereserveerd.</p>
          <Link href="/voertuigen" className="inline-flex items-center gap-2 rounded-2xl bg-[#0B7A7B] text-white font-black text-xs px-4 py-2.5 cursor-pointer">
            <Car className="w-4 h-4" /> Bekijk voertuigen
          </Link>
        </div>
      )}

      {!loading && voertuig && (
        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row gap-6 items-center">
            <div className="w-full md:w-1/3 h-48 rounded-2xl overflow-hidden bg-gray-100 shrink-0">
              <img src={foto} alt={voertuig.title} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 space-y-3 min-w-0">
              <span className={`font-bold text-[10px] px-2.5 py-1 rounded-lg ${statusCls}`}>
                {statusLabel || 'Geen actieve boeking'}
              </span>
              <h3 className="text-xl font-black text-navy truncate">{voertuig.title}</h3>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
                {voertuig.personen ? <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-teal" /> {voertuig.personen} personen</span> : null}
                {voertuig.transmissie ? <span className="flex items-center gap-1.5"><Cog className="w-4 h-4 text-teal" /> {voertuig.transmissie}</span> : null}
                {voertuig.brandstof ? <span className="flex items-center gap-1.5"><Fuel className="w-4 h-4 text-teal" /> {voertuig.brandstof}</span> : null}
              </div>
              {voertuig.ophaal_locatie ? <p className="text-xs text-gray-500 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#0B7A7B]" /> Ophaallocatie: {voertuig.ophaal_locatie}</p> : null}
              {status === 'geaccepteerd' && reservering?.eerste_betaling_deadline ? (
                <p className="text-[11px] font-bold text-amber-700 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Reservering geaccepteerd — wacht op je eerste betaling.</p>
              ) : null}
              {status === 'geboekt' ? (
                <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Je boeking staat vast.</p>
              ) : null}
              <Link
                href={`/voertuigen/${voertuig.id}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0B2735] text-white font-black text-xs px-4 py-2.5 cursor-pointer"
              >
                Bekijk voertuigdetails <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}