'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import ReisDashboard from '@/app/reisplanner/components/reisdashboard';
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
  // Verhoogt de key van het dashboard zodat het opnieuw mount na generatie.
  const [dashboardKey, setDashboardKey] = useState(0);

  const handleUpgradePremium = async () => {
    try {
      const res = await fetch('/api/stripe-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
          <h1 className="text-3xl font-extrabold text-[#0B2735] mb-2">Geen opgeslagen reizen</h1>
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
            <h1 className="text-4xl font-extrabold text-[#0B2735] mb-2">Mijn reisdossier</h1>
            <p className="text-gray-600 text-lg">Kies een reis om verder te plannen</p>
          </div>
          {trips.length >= 3 ? (
              <div className="bg-gradient-to-br from-[#10B981]/10 to-[#0B7A7B]/10 border-2 border-[#10B981]/20 rounded-3xl p-5 shadow-md transition-all duration-300 hover:border-[#10B981]/40 hover:shadow-lg max-w-xs mx-auto">
              <div className="text-[#9C4A04] font-black text-lg mb-2">⭐ Premium-account vereist</div>
              <p className="text-[#0B2735] text-sm mb-4">
                Je hebt het maximum van 3 opgeslagen reizen bereikt. Upgrade naar Premium om onbeperkt reizen te bewaren.
              </p>
              {isPremium ? (
                <p className="text-[#0B2735] text-sm mb-2">Je account is Premium. Je kunt weer nieuwe reizen opslaan.</p>
              ) : (
                <button
                  onClick={handleUpgradePremium}
                  className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold py-3 px-8 rounded-2xl shadow-md transition inline-block"
                >
                  ⭐ Upgrade naar Premium – eenmalig €10,00
                </button>
              )}
            </div>
          ) : (
            <Link href="/reisplanner">
              <button className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-3 px-8 rounded-2xl shadow-md font-bold flex items-center gap-3 transition">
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
                className={`cursor-pointer bg-gradient-to-br from-[#0B2735] to-[#0B7A7B] rounded-3xl p-7 shadow-sm border transition-all duration-300 hover:shadow-2xl hover:border-[#D6A23A]/50 hover:-translate-y-1 ${selectedTrip?.id === trip.id ? 'border-[#D6A23A] ring-2 ring-[#D6A23A]/30' : 'border-transparent hover:border-[#D6A23A]/30'}`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#D6A23A]/20 flex items-center justify-center">
                      <MapPin className="w-6 h-6 text-[#D6A23A]" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-extrabold text-white leading-tight">Mijn reis naar {bestemming}</h2>
                      <p className="text-sm text-[#D6A23A] font-bold">{vertrekLocatie} → {bestemming}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0B7A7B]/50 uppercase">Bijgewerkt</div>
                      <div className="text-sm font-bold text-white">{updated}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-[10px] font-bold text-[#D6A23A] uppercase mb-1">Dagen</div>
                    <div className="text-2xl font-extrabold text-white">{dagen.length}</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-[10px] font-bold text-[#D6A23A] uppercase mb-1">Nachten</div>
                    <div className="text-2xl font-extrabold text-white">{totaalNachten}</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-[10px] font-bold text-[#D6A23A] uppercase mb-1">Vertrek</div>
                    <div className="text-sm font-bold text-white">{startDatum || '—'}</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-[10px] font-bold text-[#D6A23A] uppercase mb-1">Terug</div>
                    <div className="text-sm font-bold text-white">{eindDatum || '—'}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-white/10">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      selectTrip(trip);
                    }}
                    className="flex-1 bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black py-3 px-6 rounded-2xl shadow-md flex items-center justify-center gap-2 transition font-bold text-sm"
                  >
                    Open reis <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleDeleteTrip(trip);
                    }}
                    className="w-12 h-12 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <hr className="border-gray-100 mb-8" />
          <p className="text-[11px] text-gray-500 mb-6">Of start helemaal opnieuw:</p>
          {trips.length >= 3 ? (
            <div className="bg-[#FDF2E8] border border-[#D6A23A] rounded-3xl p-4 text-center">
              <p className="text-[#9C4A04] font-bold text-sm mb-2">Upgrade naar Premium voor meer dan 3 opgeslagen reizen.</p>
              {isPremium ? (
                <p className="text-[#0B2735] text-sm">Je account is Premium.</p>
              ) : (
                <button
                  onClick={handleUpgradePremium}
                  className="mt-2 bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold py-2 px-6 rounded-xl text-sm transition inline-block"
                >
                  ⭐ Upgrade naar Premium – eenmalig €10,00
                </button>
              )}
            </div>
          ) : (
            <Link href="/reisplanner">
              <button className="w-full bg-[#0B2735] hover:bg-[#0B4455] text-white font-bold py-3 px-6 rounded-2xl shadow-sm font-bold flex items-center justify-center gap-2 transition">
                <Compass className="w-4 h-4" /> Start een nieuwe reis
              </button>
            </Link>
          )}
        </div>
      </div>
    );
  }

  // Dashboard-weergave voor de geselecteerde trip
  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-6 mt-4 pb-12">
        <div className="flex items-center justify-between mb-8">
        <div>
          <button
            onClick={() => setSelectedTrip(null)}
            className="flex items-center gap-2 text-[11px] font-bold text-[#0B7A7B] hover:underline mb-2"
          >
            <span className="w-3 h-3">←</span> Terug naar reisdossier
          </button>
          <h1 className="text-3xl font-extrabold text-[#0B2735] mb-1">{planData.bestemming || 'Mijn Reis'}</h1>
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
      />
    </div>
  );
}

