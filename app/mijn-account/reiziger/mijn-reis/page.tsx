'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import ReisDashboard from '@/app/reisplanner/components/reisdashboard';
import DagDetailModal from '@/app/reisplanner/components/dagdetailmodal';
import type { Reisvoorziening } from '@/app/reisplanner/reisvoorzieningen';
import { supabase } from '@/lib/supabase';
import { Compass, MapPin, Plus, ArrowRight, Clock, Trash2 } from 'lucide-react';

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
    async function loadTrips() {
      try {
        setLaden(true);
        const { data: { session } } = await supabase.auth.getSession();
        setIsPremium(Boolean(session?.user?.user_metadata?.is_premium === true));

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

        const missingTable = !!error && ((error.message || '').includes('Could not find the table') || ((error.message || '').includes('relation') && (error.message || '').includes('does not exist')) || error.code === '42P01');
        if (error && !missingTable) {
          console.warn('Supabase trips ophalen mislukt:', error.message);
          setFout('Kon opgeslagen reizen niet laden.');
        }

        if (data && data.length > 0) {
          setTrips(data);
        }
        setLaden(false);
      } catch (err) {
        console.error('Fout bij ophalen trips:', err);
        setFout('Er is een fout opgetreden bij het laden van je reizen.');
        setLaden(false);
      }
    }

    loadTrips();
  }, []);

  const selectTrip = (trip: any) => {
    setSelectedTrip(trip);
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
      <div className="max-w-2xl mx-auto px-6 py-12">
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
      <div className="max-w-4xl mx-auto px-6 py-12">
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
              <div className="text-[#D6A23A] font-black text-xs mb-1">⭐ Premium-account vereist</div>
              <p className="text-[#0B2735]/80 text-xs mb-2 font-bold leading-tight">
                Maximaal 3 reizen bereikt. Upgrade naar Premium voor onbeperkt opslaan.
              </p>
              {isPremium ? (
                <p className="text-[#0B2735]/80 text-xs mb-1 font-bold">Je account is Premium.</p>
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

        <div className="space-y-6">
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
                className={`cursor-pointer relative overflow-hidden bg-gradient-to-br from-[#0B2735] to-[#054849] rounded-2xl p-5 border border-[#0B7A7B]/30 shadow-lg shadow-[#0B2735]/30 transition-all duration-300 hover:shadow-xl hover:shadow-[#D6A23A]/20 hover:border-[#D6A23A]/50 hover:-translate-y-1 ${selectedTrip?.id === trip.id ? 'ring-2 ring-[#D6A23A] ring-offset-1' : ''}`}
              >
                <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-[#D6A23A] via-[#0B7A7B] to-[#D6A23A]" />
                
                <div className="relative z-10 flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#D6A23A] to-[#0B7A7B] flex items-center justify-center shadow-md shadow-[#D6A23A]/30">
                      <MapPin className="w-5 h-5 text-[#0B2735]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold text-white leading-tight tracking-tight">Mijn reis naar {bestemming}</h2>
                      <p className="text-[#D6A23A] font-bold text-xs uppercase tracking-wider">{vertrekLocatie} → {bestemming}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <div className="flex flex-col items-end">
                      <div className="text-[9px] font-bold text-[#0B7A7B]/40 uppercase">Bijgewerkt</div>
                      <div className="text-base font-black text-white">{updated}</div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                      <Clock className="w-4 h-4 text-white" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                  <div className="bg-white/5 rounded-xl p-3 backdrop-blur-md border border-white/10 hover:border-[#D6A23A]/30 transition-all">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-4 h-4 rounded-full bg-[#D6A23A]/20 flex items-center justify-center">
                        <span className="text-[9px] text-[#D6A23A] font-bold">📅</span>
                      </div>
                      <div className="text-[9px] font-bold text-[#D6A23A]/60 uppercase">Dagen</div>
                    </div>
                    <div className="text-2xl font-black text-white">{dagen.length}</div>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 backdrop-blur-md border border-white/10 hover:border-[#D6A23A]/30 transition-all">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-4 h-4 rounded-full bg-[#D6A23A]/20 flex items-center justify-center">
                        <span className="text-[9px] text-[#D6A23A] font-bold">🌙</span>
                      </div>
                      <div className="text-[9px] font-bold text-[#D6A23A]/60 uppercase">Nachten</div>
                    </div>
                    <div className="text-2xl font-black text-white">{totaalNachten}</div>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 backdrop-blur-md border border-white/10 hover:border-[#D6A23A]/30 transition-all">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-4 h-4 rounded-full bg-[#D6A23A]/20 flex items-center justify-center">
                        <span className="text-[9px] text-[#D6A23A] font-bold">🛫</span>
                      </div>
                      <div className="text-[9px] font-bold text-[#D6A23A]/60 uppercase">Vertrek</div>
                    </div>
                    <div className="text-base font-bold text-white">{startDatum || '—'}</div>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 backdrop-blur-md border border-white/10 hover:border-[#D6A23A]/30 transition-all">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-4 h-4 rounded-full bg-[#D6A23A]/20 flex items-center justify-center">
                        <span className="text-[9px] text-[#D6A23A] font-bold">🏁</span>
                      </div>
                      <div className="text-[9px] font-bold text-[#D6A23A]/60 uppercase">Terug</div>
                    </div>
                    <div className="text-base font-bold text-white">{eindDatum || '—'}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-5 border-t border-white/10">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      selectTrip(trip);
                    }}
                    className="flex-1 bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-2.5 px-6 rounded-xl shadow-md shadow-[#D6A23A]/30 transition-all hover:shadow-[#D6A23A]/50 font-black text-xs flex items-center justify-center gap-1.5"
                  >
                    Open reis <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleDeleteTrip(trip);
                    }}
                    className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center hover:bg-white/10 hover:text-[#D6A23A] transition-all backdrop-blur-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-16 text-center">
          <div className="w-16 h-16 rounded-full bg-[#0B7A7B]/10 flex items-center justify-center text-5xl mx-auto mb-8 border-4 border-[#0B7A7B]/20">
            <Compass className="w-8 h-8 text-[#0B7A7B]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B2735] mb-4">Geen opgeslagen reizen</h1>
          <p className="text-[#0B2735]/60 text-lg font-bold mb-8">
            Je hebt nog geen reizen opgeslagen. Start een nieuwe reis met ReX.
          </p>
          <Link href="/reisplanner">
            <button className="w-full max-w-md bg-gradient-to-r from-[#D6A23A] to-[#0B7A7B] hover:from-[#c2902e] hover:to-[#054849] text-[#0B2735] font-black py-4 px-8 rounded-2xl shadow-lg shadow-[#D6A23A]/40 transition-all hover:shadow-[#D6A23A]/60 font-black flex items-center justify-center gap-3">
              <Plus className="w-5 h-5" /> Start een nieuwe reis
            </button>
          </Link>
        </div>
      </div>
    );
  }

  // Dashboard-weergave voor de geselecteerde trip
  return (
    <div className="w-full mt-2 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            onClick={() => setSelectedTrip(null)}
            className="flex items-center gap-2 text-[11px] font-bold text-[#0B7A7B] hover:underline mb-2"
          >
            <span className="w-3 h-3">←</span> Terug naar reisdossier
          </button>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0B2735] mb-1">{planData.bestemming || 'Mijn Reis'}</h1>
          <p className="text-[11px] text-gray-500">{planData.vertrekLocatie} → {planData.bestemming}</p>
        </div>
        <div className="flex items-center gap-3">
          {selectedTrip && (
            <button
              onClick={() => handleDeleteTrip(selectedTrip)}
              className="bg-[#FDF2E8] border border-[#D6A23A] text-[#9C4A04] font-black py-2.5 px-5 rounded-2xl shadow-md flex items-center gap-2 hover:bg-[#FDEFD5] transition"
            >
              <Trash2 className="w-4 h-4" /> Verwijder reis
            </button>
          )}
          {trips.length >= 3 ? (
            isPremium ? (
              <button
                className="bg-[#10B981] hover:bg-[#059669] text-white font-black py-3 px-6 rounded-2xl shadow-md font-bold flex items-center gap-2 transition"
              >
                <Plus className="w-4 h-4" /> Nieuwe reis (Premium actief)
              </button>
            ) : (
              <button
                onClick={handleUpgradePremium}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-3 px-6 rounded-2xl shadow-md font-bold flex items-center gap-2 transition"
              >
                <Plus className="w-4 h-4" /> Upgrade Premium €10
              </button>
            )
          ) : (
            <Link href="/reisplanner">
              <button className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-3 px-6 rounded-2xl shadow-md font-bold flex items-center gap-2 transition">
                <Plus className="w-4 h-4" /> Nieuwe reis
              </button>
            </Link>
          )}
        </div>
      </div>

      <ReisDashboard
        key={`${selectedTrip.id}-${dashboardKey}`}
        profiel={planData}
        setProfiel={updatePlanData}
        displayVertrek={planData.vertrekLocatie}
        displayBestemming={planData.bestemming}
        getGekozenVoertuigLabel={() => planData.gekozenHuurVoertuig?.title || planData.autoMerkModel || 'Camper'}
        genereerVolledigeDagPlanning={genereerVolledigeDagPlanning}
        onUpdateReisvoorzieningen={updateReisvoorzieningen}
        setActieveDagDetail={setActieveDagDetail}
      />

      <DagDetailModal
        actieveDagDetail={actieveDagDetail}
        setActieveDagDetail={setActieveDagDetail}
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

