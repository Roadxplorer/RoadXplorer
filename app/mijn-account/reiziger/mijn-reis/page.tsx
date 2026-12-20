'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import ReisDashboard from '@/app/reisplanner/components/reisdashboard';
import DagDetailModal from '@/app/reisplanner/components/dagdetailmodal';
import type { Reisvoorziening } from '@/app/reisplanner/reisvoorzieningen';
import { fetchHeroImage } from '@/app/reisplanner/components/destination-images';
import { supabase } from '@/lib/supabase';
import { getUserPlan } from '@/lib/plan';
import { Compass, MapPin, Plus, ArrowRight, Clock, Trash2, Calendar } from 'lucide-react';

// Fallback profiel als er nog geen reis is
const DEFAULT_PROFIEL: any = {
  username: 'Familie',
  bestemming: 'Noorwegen',
  vertrekLocatie: 'Utrecht',
  startDatum: '',
  eindDatum: '',
  totaalNachten: 0,
  dagPlanningsLijst: [],
  interessanteBezienswaardighedenKaart: [],
  notities: '',
  uitrustingPakket: '',
  aantalCampings: 0,
};

export default function MijnReisPage() {
  const [trips, setTrips] = useState<any[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<any>(null);
  const [laden, setLaden] = useState(true);
  const [fout, setFout] = useState<string | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; bestemming: string } | null>(null);
  const [actieveDagDetail, setActieveDagDetail] = useState<any | null>(null);
  // Verhoogt de key van het dashboard zodat het opnieuw mount na generatie.
  const [dashboardKey, setDashboardKey] = useState(0);
  // Achtergrondfoto per reiskaart (bestemming).
  const [tripFotos, setTripFotos] = useState<Record<string, string>>({});

  const handleUpgradePremium = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const accessToken = session?.access_token;
      if (!accessToken) {
        alert('Niet ingelogd. Log eerst in.');
        return;
      }
      const res = await fetch('/api/stripe-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.fout || 'Kon Premium-checkout niet starten.');
      }
    } catch (e: any) {
      alert('Fout bij starten Premium-betaling: ' + e.message);
    }
  };

  useEffect(() => {
    let active = true;

    async function loadTrips() {
      try {
        setLaden(true);
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;
        setIsPremium(getUserPlan(session?.user ?? null) === 'xplorer-pro');

        if (!session?.user?.id) {
          setLaden(false);
          return;
        }

        // Laad ALLE opgeslagen trips voor deze user (niet maar één)
        const { data, error } = await supabase
          .from('reisplannen')
          .select('*')
          .eq('user_id', session.user.id)
          .order('updated_at', { ascending: false });

        if (!active) return;

        const missingTable = !!error && ((error.message || '').includes('Could not find the table') || ((error.message || '').includes('relation') && (error.message || '').includes('does not exist')) || error.code === '42P01');
        if (error && !missingTable) {
          console.warn('Supabase trips ophalen mislukt:', error.message);
          setFout('Kon opgeslagen reizen niet laden.');
        }

        setTrips(Array.isArray(data) ? data : []);
        setLaden(false);
      } catch (err) {
        console.error('Fout bij ophalen trips:', err);
        if (!active) return;
        setFout('Er is een fout opgetreden bij het laden van je reizen.');
        setLaden(false);
      }
    }

    loadTrips();

    // Herlaad zodra de sessie beschikbaar komt (voorkomt 'geen reizen' bij een auth-race).
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') &&
        session?.user?.id
      ) {
        loadTrips();
      }
    });

    return () => {
      active = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  // Haal per reis een bestemmingsfoto op als achtergrond (gecached).
  useEffect(() => {
    if (trips.length === 0) return;
    let active = true;
    const updates: Record<string, string> = {};
    Promise.all(
      trips.map(async (t: any) => {
        const naam = String((t?.plan_data?.bestemming || '')).split(/[(,/·–]|→/)[0].trim();
        if (naam.length < 2) return;
        const src = await fetchHeroImage(naam);
        if (src) updates[t.id] = src;
      })
    ).then(() => {
      if (active && Object.keys(updates).length > 0) {
        setTripFotos((prev) => ({ ...updates, ...prev }));
      }
    });
    return () => {
      active = false;
    };
  }, [trips]);

  // Voertuig dat via de voertuigdetailpagina is toegevoegd automatisch toepassen.
  const toegepastRef = useRef(false);
  useEffect(() => {
    if (trips.length === 0 || toegepastRef.current) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem('roadxplorer_gekozen_voertuig'); } catch { return; }
    if (!raw) return;
    toegepastRef.current = true;
    try {
      const payload = JSON.parse(raw);
      const voertuig = payload?.voertuig;
      const reisId = payload?.reisId;
      try { localStorage.removeItem('roadxplorer_gekozen_voertuig'); } catch {}
      if (!voertuig) return;
      const trip = trips.find((t: any) => String(t?.plan_data?.reisId) === String(reisId)) || trips[0];
      if (!trip) return;
      const plan = { ...(trip.plan_data || {}), gekozenHuurVoertuig: voertuig };
      supabase
        .from('reisplannen')
        .update({ plan_data: plan, updated_at: new Date().toISOString() })
        .eq('id', trip.id)
        .then(() => {}, () => {});
      setTrips((prev) => prev.map((t: any) => (t.id === trip.id ? { ...t, plan_data: plan } : t)));
      setSelectedTrip({ ...trip, plan_data: plan });
    } catch {
      try { localStorage.removeItem('roadxplorer_gekozen_voertuig'); } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips]);

  const selectTrip = (trip: any) => {
    if (!trip) {
      setSelectedTrip(trip);
      return;
    }
    // Oudere reizen hebben nog geen reisId; koppel die aan het rij-id zodat
    // latere saves dezelfde reis bijwerken i.p.v. een duplicaat aanmaken.
    if (trip.plan_data && !trip.plan_data.reisId) {
      const plan_data = { ...trip.plan_data, reisId: trip.id };
      setSelectedTrip({ ...trip, plan_data });
      supabase.from('reisplannen').update({ plan_data }).eq('id', trip.id).then(
        () => {},
        () => {}
      );
    } else {
      setSelectedTrip(trip);
    }
  };

  const handleDeleteTrip = (trip: any) => {
    setDeleteConfirm({ id: trip.id, bestemming: trip.plan_data?.bestemming || 'Onbekend bestemming' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await supabase.from('reisplannen').delete().eq('id', deleteConfirm.id);
      setTrips(trips.filter((t) => t.id !== deleteConfirm.id));
      if (selectedTrip?.id === deleteConfirm.id) {
        setSelectedTrip(null);
      }
    } catch (e: any) {
      alert('Fout bij verwijderen: ' + e.message);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const formatDatum = (d: string | null | undefined) => {
    if (!d) return '';
    return new Date(d).toLocaleDateString('nl-NL', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const startNieuweReis = () => {
    // Leeg profiel → fresh start in chatwizard
    setSelectedTrip(null);
    // Navigeer naar chatwizard met frisse start
    if (typeof window !== 'undefined') {
      window.location.href = '/reisplanner';
    }
  };

  // Het dashboard werkt intern met het "plan_data"-object als profiel.
  // Deze wrapper schrijft wijzigingen terug in selectedTrip.plan_data.
  const updatePlanData = useCallback((updater: any) => {
    setSelectedTrip((prevTrip: any) => {
      if (!prevTrip) return prevTrip;
      const currentPlan = prevTrip.plan_data || {};
      const nextPlan = typeof updater === 'function' ? updater(currentPlan) : { ...currentPlan, ...updater };
      if (nextPlan === currentPlan) return prevTrip;
      return { ...prevTrip, plan_data: nextPlan, updated_at: new Date().toISOString() };
    });
  }, []);

  // Automatisch bewaren: wijzigingen blijven behouden zonder de reis opnieuw
  // te genereren. Wijzigingen gaan (debounced) naar Supabase; een ijkpunt
  // voorkomt onnodige writes bij het enkel openen van een reis.
  const laatsteSaveRef = useRef<string>('');

  useEffect(() => {
    if (!selectedTrip?.id) return;
    laatsteSaveRef.current = JSON.stringify(selectedTrip.plan_data || {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTrip?.id]);

  useEffect(() => {
    if (!selectedTrip?.id) return;
    const plan = selectedTrip.plan_data || {};
    const serialized = JSON.stringify(plan);
    if (serialized === laatsteSaveRef.current) return;
    const timer = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return;
      const { error } = await supabase
        .from('reisplannen')
        .update({
          bestemming: plan.bestemming || 'Mijn reis',
          plan_data: plan,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedTrip.id);
      if (!error) laatsteSaveRef.current = serialized;
    }, 1200);
    return () => clearTimeout(timer);
  }, [selectedTrip?.plan_data, selectedTrip?.id]);

  // Volledige dagplanning (her)genereren via ReX en direct opslaan in Supabase.
  const genereerVolledigeDagPlanning = useCallback(async () => {
    if (!selectedTrip) return;
    const currentPlan = selectedTrip.plan_data || {};
    try {
      const response = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'genereer_plan', profiel: currentPlan }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        alert(`Fout bij genereren: ${data.fout || 'Onbekende fout'}`);
        return;
      }
      if (!data.dagPlanningsLijst || data.dagPlanningsLijst.length === 0) {
        alert('ReX gaf een lege planning terug. Probeer opnieuw.');
        return;
      }
      const nieuwPlan = {
        ...currentPlan,
        rexAdvies: data.persoonlijkeFeedback || currentPlan.rexAdvies || '',
        routeKernzin: data.routeKernzin || currentPlan.routeKernzin || '',
        routeRedenen: Array.isArray(data.routeRedenen) && data.routeRedenen.length > 0 ? data.routeRedenen : currentPlan.routeRedenen || [],
        dagPlanningsLijst: data.dagPlanningsLijst,
        interessanteBezienswaardighedenKaart: data.interessanteBezienswaardighedenKaart || currentPlan.interessanteBezienswaardighedenKaart || [],
        reisvoorzieningen: data.reisvoorzieningen || [],
      };
      const updatedTrip = { ...selectedTrip, plan_data: nieuwPlan, updated_at: new Date().toISOString() };
      setSelectedTrip(updatedTrip);
      setDashboardKey((k) => k + 1);
      // Direct wegschrijven naar Supabase zodat de planning bewaard blijft.
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await supabase
          .from('reisplannen')
          .update({
            bestemming: nieuwPlan.bestemming || 'Mijn reis',
            plan_data: nieuwPlan,
            updated_at: new Date().toISOString(),
          })
          .eq('id', selectedTrip.id);
      }
    } catch (e: any) {
      alert(`Netwerkfout bij genereren: ${e.message}`);
    }
  }, [selectedTrip]);

  const updateReisvoorzieningen = useCallback(async (reisvoorzieningen: Reisvoorziening[]) => {
    if (!selectedTrip) throw new Error('Er is geen reis geselecteerd om op te slaan.');

    const updatedAt = new Date().toISOString();
    const updatedPlan = { ...(selectedTrip.plan_data || {}), reisvoorzieningen };
    const { error } = await supabase
      .from('reisplannen')
      .update({ plan_data: updatedPlan, updated_at: updatedAt })
      .eq('id', selectedTrip.id);

    if (error) {
      throw new Error(`Reisvoorzieningen opslaan mislukt: ${error.message}`);
    }

    setSelectedTrip((prev: any) => (
      prev?.id === selectedTrip.id
        ? { ...prev, plan_data: updatedPlan, updated_at: updatedAt }
        : prev
    ));
    setTrips((prev) => prev.map((trip) => (
      trip.id === selectedTrip.id
        ? { ...trip, plan_data: updatedPlan, updated_at: updatedAt }
        : trip
    )));
  }, [selectedTrip]);

  const planData = selectedTrip?.plan_data || null;

  // Bevestigings-popup voor verwijderen (wordt getoond over beide schermen)
  if (deleteConfirm) {
    return (
      <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center">
        <div className="bg-white rounded-3xl p-8 shadow-2xl border border-[#0B7A7B]/30 max-w-md w-full mx-4">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-[#FDF2E8] text-[#9C4A04] flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-[#0B2735] text-lg">Reis verwijderen?</h3>
          </div>
          <p className="text-gray-600 mb-6">
            Weet je zeker dat je <strong>"{deleteConfirm.bestemming}"</strong> wilt verwijderen?<br />
            Deze actie kan niet ongedaan gemaakt worden.
          </p>
          <div className="flex items-center gap-3 pt-6">
            <button
              onClick={() => setDeleteConfirm(null)}
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-[#0B2735] font-bold py-3 px-6 rounded-2xl transition"
            >
              Annuleren
            </button>
            <button
              onClick={handleConfirmDelete}
              className="flex-1 bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-bold py-3 px-6 rounded-2xl shadow-md transition"
            >
              Ja, verwijder
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (laden) {
    return (
      <div className="w-full h-96 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Jouw reisdossier laden...</p>
        </div>
      </div>
    );
  }

  // Geen trips én geen geselecteerde trip → toon trip-selectie scherm
  if (!planData && trips.length === 0) {
    return (
      <div className="w-full px-6 py-12">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-[#0B7A7B]/10 flex items-center justify-center text-4xl mx-auto mb-6">
            <Compass className="w-8 h-8 text-[#0B7A7B]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B2735] mb-2">Geen opgeslagen reizen</h1>
          <p className="text-gray-600 mb-8">
            Je hebt nog geen reizen opgeslagen. Start een nieuwe reis met ReX.
          </p>
          <Link href="/reisplanner">
            <button className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-4 px-8 rounded-2xl shadow-lg font-extrabold text-sm transition flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" /> Start een nieuwe reis
            </button>
          </Link>
        </div>
      </div>
    );
  }

  // Trip-selectie scherm (wanneer er trips zijn maar nog geen is geselecteerd voor dashboard-weergave)
  if (!planData && trips.length > 0) {
    return (
      <div className="w-full px-6 py-12">
        <div className="flex items-center justify-between mb-10">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D6A23A] to-[#0B7A7B] flex items-center justify-center">
                <Compass className="w-4 h-4 text-[#0B2735]" />
              </div>
              <span className="text-xs font-black text-[#D6A23A] uppercase tracking-wider">Mijn reisdossier</span>
            </div>
            <h1 className="text-3xl font-extrabold text-[#0B2735] mb-2 tracking-tight">Kies een reis</h1>
            <p className="text-[#0B2735]/60 text-lg font-bold">Selecteer een opgeslagen reis om verder te plannen</p>
          </div>
          {trips.length >= 3 ? (
              <div className="bg-gradient-to-br from-[#10B981]/10 to-[#0B7A7B]/10 border border-[#D6A23A]/30 rounded-xl p-3 shadow-sm max-w-sm mx-auto text-center">
              <div className="text-[#D6A23A] font-black text-xs mb-1">⭐ Xplorer pro vereist</div>
              <p className="text-[#0B2735]/80 text-xs mb-2 font-bold leading-tight">
                Maximaal 3 reizen bereikt. Upgrade naar Xplorer pro voor onbeperkt opslaan.
              </p>
              {isPremium ? (
                <p className="text-[#0B2735]/80 text-xs mb-1 font-bold">Je account is Xplorer pro.</p>
              ) : (
                <button
                  onClick={handleUpgradePremium}
                  className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black py-1.5 px-4 rounded-xl shadow-sm shadow-[#0B2735]/30 transition-all hover:shadow-[#D6A23A]/40 inline-block text-xs"
                >
                  ⭐ Upgrade €10
                </button>
              )}
            </div>
          ) : (
            <Link href="/reisplanner">
              <button className="w-full bg-gradient-to-r from-[#D6A23A] to-[#0B7A7B] hover:from-[#c2902e] hover:to-[#054849] text-[#0B2735] font-black py-3 px-8 rounded-2xl shadow-lg shadow-[#D6A23A]/40 transition-all hover:shadow-[#D6A23A]/60 font-bold flex items-center justify-center gap-3">
                <Plus className="w-5 h-5" /> Nieuwe reis starten
              </button>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {trips.map((trip: any) => {
            const pd = trip.plan_data || {};
            const dagen = pd.dagPlanningsLijst || [];
            const bestemming = pd.bestemming || 'Onbekend';
            const vertrekLocatie = pd.vertrekLocatie || '—';
            const startDatum = formatDatum(pd.startDatum);
            const eindDatum = formatDatum(pd.eindDatum);
            const totaalNachten = pd.totaalNachten || 0;
            const updated = trip.updated_at ? new Date(trip.updated_at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
            return (
              <div
                key={trip.id}
                onClick={() => selectTrip(trip)}
                className={`group relative overflow-hidden rounded-2xl border border-white/10 shadow-lg shadow-[#0B2735]/20 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:border-[#D6A23A]/50 flex flex-col justify-end min-h-[240px] cursor-pointer ${selectedTrip?.id === trip.id ? 'ring-2 ring-[#D6A23A] ring-offset-1' : ''}`}
              >
                {/* Achtergrondfoto van de bestemming */}
                <div
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                  style={{ backgroundImage: `url('${tripFotos[trip.id] || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80'}')` }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B2735] via-[#0B2735]/70 to-[#0B2735]/10" />
                <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-[#D6A23A] via-[#0B7A7B] to-[#D6A23A]" />

                <div className="relative z-10 p-5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#D6A23A] truncate">{vertrekLocatie} → {bestemming}</p>
                      <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight tracking-tight truncate">{bestemming}</h2>
                    </div>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeleteTrip(trip); }}
                      aria-label="Reis verwijderen"
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className="inline-flex items-center gap-1 bg-white/10 border border-white/15 rounded-full px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                      <Calendar className="w-3 h-3 text-[#D6A23A]" /> {startDatum || '—'} – {eindDatum || '—'}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-white/10 border border-white/15 rounded-full px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                      <MapPin className="w-3 h-3 text-[#D6A23A]" /> {dagen.length} dagen · {totaalNachten} nachten
                    </span>
                  </div>

                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); selectTrip(trip); }}
                    className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-2.5 px-4 rounded-xl shadow-md shadow-[#D6A23A]/30 transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    Open reis <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <p className="text-[9px] text-white/50 mt-2 flex items-center gap-1"><Clock className="w-3 h-3" /> Bijgewerkt: {updated || '—'}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Dashboard-weergave voor de geselecteerde trip
  return (
    <div className="w-full mt-2 pb-12">
      <ReisDashboard
        key={`${selectedTrip.id}-${dashboardKey}`}
        profiel={planData}
        setProfiel={updatePlanData}
        autoGenereerPlanning={false}
        displayVertrek={planData.vertrekLocatie}
        displayBestemming={planData.bestemming}
        getGekozenVoertuigLabel={() => planData.gekozenHuurVoertuig?.title || planData.autoMerkModel || 'Camper'}
        genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
        onUpdateReisvoorzieningen={updateReisvoorzieningen}
        setActieveDagDetail={setActieveDagDetail}
        onBackToDossier={() => setSelectedTrip(null)}
        onUpgrade={handleUpgradePremium}
        onDeleteTrip={selectedTrip ? () => handleDeleteTrip(selectedTrip) : undefined}
        isPremium={isPremium}
        tripsCount={trips.length}
        heroAchtergrondFoto="/homepage background.webp"
        kaartTegenRanden
        donkereKaarten
      />

      <DagDetailModal
        actieveDagDetail={actieveDagDetail}
        setActieveDagDetail={setActieveDagDetail}
        beschikbareHighlights={planData.interessanteBezienswaardighedenKaart || []}
        onUpdateDag={(updatedDag: any) => {
          const updatedLijst = planData.dagPlanningsLijst.map((d: any, i: number) =>
            i === actieveDagDetail?.dagIndex ? updatedDag : d
          );
          updatePlanData({ ...planData, dagPlanningsLijst: updatedLijst });
        }}
      />
    </div>
  );
}

