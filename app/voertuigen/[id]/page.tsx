'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  Star,
  MapPin,
  Users,
  ChevronRight,
  ChevronLeft,
  Play,
  Check,
} from 'lucide-react';

// Geïmporteerde componenten (Navbar verwijderd om dubbele header te voorkomen)
import BookingWidget from './components/bookingwidget';
import VehicleSpecs from './components/vehiclespecs';
import PopularRoutes from './components/popularroutes';
import SimilarVehicles from './components/similarvehicles';

// Dynamisch importeren van de kaart om "window is not defined" tijdens SSR/prerender te voorkomen
const KaartVeilig = dynamic(() => import('./components/kaartveilig'), {
  ssr: false,
  loading: () => (
    <div className="h-full min-h-[220px] bg-[#F4F6F7] flex items-center justify-center text-xs font-semibold text-gray-400">
      Kaart laden...
    </div>
  ),
});

function VoertuigDetailContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const vehicleId = Number(params?.id) || 1;
  const terugNaarChatwizard = searchParams.get('terug') === 'chatwizard';
  const vanuitReis = searchParams.get('vanuit') === 'reis';
  const reisIdParam = searchParams.get('reis');
  const terugPad = searchParams.get('terug') || '/mijn-account/reiziger/mijn-reis';

  const [vehicle, setVehicle] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actieveFotoIndex, setActieveFotoIndex] = useState(0);

  const [ophaalDatum, setOphaalDatum] = useState('2026-11-14');
  const [retourDatum, setRetourDatum] = useState('2026-11-22');
  const [geblokkeerdeDatums, setGeblokkeerdeDatums] = useState<string[]>([]);

  useEffect(() => {
    async function fetchVehicleDetail() {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('voertuigen')
          .select('*')
          .eq('id', vehicleId)
          .single();

        if (error) {
          console.error('Fout bij ophalen voertuigdetails:', error.message);
          setErrorMsg(error.message);
        } else if (data) {
          let parsedPrijs = 120;
          if (data.prijs) {
            const matches = String(data.prijs).match(/\d+/);
            if (matches) parsedPrijs = Number(matches[0]);
          }

          const fotoUrls =
            data.foto_urls && data.foto_urls.length > 0
              ? data.foto_urls
              : ['/homepage background.webp'];

          let lat = 51.3705;
          let lng = 6.1724;
          if (data.lat && data.lng) {
            lat = Number(data.lat);
            lng = Number(data.lng);
          }

          const rawOwnerName = data.verhuurder_naam || data.verhuurder || 'Willem';
          const voornaam = rawOwnerName.trim().split(' ')[0];
          const ophaalLocatieTekst = data.ophaal_locatie || data.locatie || 'Venlo';

          let rawGeblokkeerd = data.geblokkeerde_datums;
          if (typeof rawGeblokkeerd === 'string') {
            try {
              rawGeblokkeerd = JSON.parse(rawGeblokkeerd);
            } catch {
              rawGeblokkeerd = [];
            }
          }
          setGeblokkeerdeDatums(Array.isArray(rawGeblokkeerd) ? rawGeblokkeerd : []);

          setVehicle({
            id: data.id,
            title: data.title || data.model || 'Volkswagen Crafter 2.0',
            badge: data.status || 'Bestseller',
            location: ophaalLocatieTekst,
            lat: lat,
            lng: lng,
            rating: data.rating || '4.9',
            reviewsCount: '127 reviews',
            pricePerDay: parsedPrijs,
            serviceCost: 45,
            owner: {
              name: voornaam,
              type: 'Particuliere verhuurder',
              since: 'Lid sinds 2021',
              response: 'Reageert meestal binnen 1 uur',
              quote: `Hallo! Ik ben ${voornaam} en ik verhuur dit voertuig met veel plezier. Ik hoop dat jullie er net zo van genieten als wij!`,
            },
            description:
              data.omschrijving ||
              'Deze Volkswagen Crafter is de perfecte reisgenoot voor avontuurlijke stellen, gezinnen of vrienden die Europa willen ontdekken. Betrouwbaar, ruim, compleet uitgerust en klaar voor de mooiste bestemmingen – van de Noorse fjorden tot de zonnige kust van Kroatië.',
            personen: data.personen || 4,
            slaapplaatsen: data.slaapplaatsen || 4,
            transmissie: data.transmissie || 'Automaat',
            brandstof: data.brandstof || 'Benzine',
            huisdieren: data.huisdieren_toegestaan ? 'Huisdieren toegestaan' : 'Geen huisdieren',
            fotos: fotoUrls,
          });
        }
      } catch (err: any) {
        console.error('Onverwachte fout:', err);
        setErrorMsg(err.message || 'Onbekende fout');
      } finally {
        setLoading(false);
      }
    }

    if (vehicleId) {
      fetchVehicleDetail();
    }
  }, [vehicleId]);

  const voegToeAanReis = async () => {
    if (!vehicle) return;
    const payload = {
      id: vehicle.id,
      title: vehicle.title,
      pricePerDay: vehicle.pricePerDay,
      lat: vehicle.lat,
      lng: vehicle.lng,
      verhuurder_naam: vehicle.owner?.name || null,
      foto: vehicle.fotos?.[0] || null,
    };

    // 1) Probeer de reis direct in Supabase bij te werken.
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id;
      if (uid) {
        let rij: any = null;
        if (reisIdParam) {
          const { data } = await supabase.from('reisplannen').select('id, plan_data').eq('user_id', uid);
          rij = (data || []).find((r: any) => String(r.plan_data?.reisId) === String(reisIdParam)) || null;
        }
        if (!rij) {
          // Fallback: de meest recente reis van deze gebruiker.
          const { data } = await supabase
            .from('reisplannen')
            .select('id, plan_data')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
            .limit(1);
          rij = (data || [])[0] || null;
        }
        if (rij) {
          const plan = { ...(rij.plan_data || {}), gekozenHuurVoertuig: payload };
          await supabase
            .from('reisplannen')
            .update({ plan_data: plan, updated_at: new Date().toISOString() })
            .eq('id', rij.id);
        }
      }
    } catch {
      // stil laten falen; de localStorage-fallback hieronder vangt het op.
    }

    // 2) Altijd als fallback bewaren zodat Mijn Reis het kan toepassen.
    try {
      localStorage.setItem(
        'roadxplorer_gekozen_voertuig',
        JSON.stringify({ reisId: reisIdParam, voertuig: payload })
      );
    } catch {
      // ignore
    }

    router.push(terugPad || '/mijn-account/reiziger/mijn-reis');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F7] flex items-center justify-center text-[#0B2735] font-sans">
        <div className="text-center space-y-3">
          <div className="animate-spin w-10 h-10 border-4 border-[#0B7A7B] border-t-transparent rounded-full mx-auto"></div>
          <p className="text-sm font-semibold">Voertuigdetails laden uit database...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !vehicle) {
    return (
      <div className="min-h-screen bg-[#F4F6F7] flex items-center justify-center text-[#0B2735] font-sans p-6">
        <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-md text-center max-w-md space-y-4">
          <h2 className="text-xl font-bold text-red-600">Voertuig niet gevonden</h2>
          <p className="text-xs text-gray-500">
            {errorMsg || 'Het opgevraagde voertuig bestaat niet.'}
          </p>
          <Link
            href="/voertuigen"
            className="inline-block bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-sm"
          >
            &larr; Terug naar overzicht
          </Link>
        </div>
      </div>
    );
  }

  const volgendeFoto = () => {
    setActieveFotoIndex((prev) => (prev + 1) % vehicle.fotos.length);
  };

  const vorigeFoto = () => {
    setActieveFotoIndex((prev) => (prev - 1 + vehicle.fotos.length) % vehicle.fotos.length);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F7] text-[#0B2735] font-sans overflow-x-hidden">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Montserrat:wght@500;600;700;800;900&family=Caveat:wght@600;700&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Inter', 'Montserrat', sans-serif; background-color: #F4F6F7; color: #0B2735; }
        .leaflet-container { z-index: 1 !important; }
      `}</style>

      {/* BREADCRUMBS */}
      <div className="w-full px-4 sm:px-6 lg:px-10 py-3 text-xs text-gray-500 flex items-center space-x-2">
        {terugNaarChatwizard && (
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-[#0B7A7B] font-bold hover:underline cursor-pointer"
          >
            <ChevronLeft className="w-3 h-3" /> Terug naar ReX ChatWizard
          </button>
        )}
        <Link href="/" className="hover:underline">Home</Link>
        <span>&gt;</span>
        <Link href="/voertuigen" className="hover:underline">Voertuigen</Link>
        <span>&gt;</span>
        <span className="text-[#0B2735] font-semibold">{vehicle.title}</span>
      </div>

      {vanuitReis && (
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs font-semibold text-[#0B2735]">
              Je bekijkt dit voertuig vanuit je reis. Voeg het toe aan je reisplanning.
            </p>
            <button
              type="button"
              onClick={voegToeAanReis}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-br from-[#E9C16F] to-[#D6A637] hover:from-[#f0cd86] hover:to-[#c99a2b] text-[#0B2735] font-extrabold text-xs px-4 py-2.5 shadow-md transition cursor-pointer"
            >
              <Check className="w-4 h-4" /> Toevoegen aan mijn reis
            </button>
          </div>
        </div>
      )}

      {/* HOOFDCONTENT GRID */}
      <main className="w-full px-4 sm:px-6 lg:px-10 pb-16 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LINKERKANT (8 kolommen) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-[#0B2735] rounded-3xl overflow-hidden relative shadow-lg h-[400px] flex items-center justify-center">
              <div
                className="absolute inset-0 bg-cover bg-center transition-all duration-300"
                style={{ backgroundImage: `url('${vehicle.fotos[actieveFotoIndex]}')` }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

              <span className="absolute top-4 left-4 bg-[#0B7A7B] text-white text-xs font-bold px-3 py-1.5 rounded-full shadow flex items-center space-x-1 z-10">
                <span>⭐</span>
                <span>{vehicle.badge}</span>
              </span>

              <div className="absolute top-4 right-6 text-right hidden sm:block z-10">
                <span className="font-handwriting text-white text-2xl drop-shadow-md leading-tight block">
                  "Meer dan een camper <br />Het is vrijheid <br />op vier wielen ♡"
                </span>
              </div>

              {vehicle.fotos.length > 1 && (
                <>
                  <button
                    onClick={vorigeFoto}
                    className="absolute left-4 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#0B2735] flex items-center justify-center shadow transition z-10"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={volgendeFoto}
                    className="absolute right-4 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#0B2735] flex items-center justify-center shadow transition z-10"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <button
                onClick={() => alert('Video wordt afgespeeld')}
                className="absolute bottom-4 left-4 bg-black/65 backdrop-blur-md border border-white/20 text-white text-xs font-semibold px-4 py-2 rounded-full flex items-center space-x-2 shadow hover:bg-black/80 transition z-10"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Bekijk video</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-3">
              {vehicle.fotos.slice(0, 5).map((foto: string, idx: number) => (
                <div
                  key={idx}
                  onClick={() => setActieveFotoIndex(idx)}
                  className={`h-20 bg-slate-200 rounded-2xl overflow-hidden border-2 shadow-sm cursor-pointer relative transition ${
                    actieveFotoIndex === idx
                      ? 'border-[#0B7A7B] ring-2 ring-[#0B7A7B]/30'
                      : 'border-white'
                  }`}
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url('${foto}')` }}
                  />
                </div>
              ))}
              <div className="h-20 bg-[#0B2735] text-white rounded-2xl flex flex-col items-center justify-center cursor-pointer shadow-sm">
                <span className="text-xs font-bold">+{vehicle.fotos.length}</span>
                <span className="text-[10px] text-gray-300">Foto's</span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-[#0B2735]">
                    {vehicle.title}
                  </h1>
                  <div className="flex items-center space-x-4 text-xs text-gray-500 mt-1">
                    <span className="flex items-center space-x-1 text-[#0B2735] font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#0B7A7B]" />
                      <span>{vehicle.location}</span>
                    </span>
                    <span className="flex items-center space-x-1 font-bold text-[#0B2735]">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{vehicle.rating}</span>
                      <span className="text-gray-400 font-normal">({vehicle.reviewsCount})</span>
                    </span>
                    <span className="flex items-center space-x-1 text-[#0B7A7B] font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      <span>Geverifieerde verhuurder</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3 bg-[#F4F6F7] border border-gray-200 p-3 rounded-2xl">
                  <div className="w-12 h-12 rounded-full bg-[#0B2735] text-white font-bold flex items-center justify-center text-lg">
                    👨‍💼
                  </div>
                  <div>
                    <div className="flex items-center space-x-1">
                      <span className="font-bold text-xs text-[#0B2735]">
                        Eigenaar: {vehicle.owner.name}
                      </span>
                      <span className="text-[#D6A23A] text-xs">★ 4.9</span>
                    </div>
                    <span className="text-[10px] text-gray-500 block">{vehicle.owner.type}</span>
                    <span className="text-[9px] text-[#0B7A7B] font-medium block">
                      ✓ {vehicle.owner.response}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 text-xs font-semibold text-[#0B2735]">
                <span className="bg-[#F4F6F7] px-3.5 py-2 rounded-xl border border-gray-200 flex items-center space-x-2">
                  <Users className="w-4 h-4 text-[#0B7A7B]" />
                  <span>{vehicle.personen} personen</span>
                </span>
                <span className="bg-[#F4F6F7] px-3.5 py-2 rounded-xl border border-gray-200 flex items-center space-x-2">
                  <span className="text-[#0B7A7B]">🛏️</span>
                  <span>{vehicle.slaapplaatsen} slaapplaatsen</span>
                </span>
                <span className="bg-[#F4F6F7] px-3.5 py-2 rounded-xl border border-gray-200 flex items-center space-x-2">
                  <span className="text-[#0B7A7B]">⚙️</span>
                  <span>{vehicle.transmissie}</span>
                </span>
                <span className="bg-[#F4F6F7] px-3.5 py-2 rounded-xl border border-gray-200 flex items-center space-x-2">
                  <span className="text-[#0B7A7B]">⛽</span>
                  <span>{vehicle.brandstof}</span>
                </span>
                <span className="bg-[#F4F6F7] px-3.5 py-2 rounded-xl border border-gray-200 flex items-center space-x-2">
                  <span className="text-[#0B7A7B]">🐾</span>
                  <span>{vehicle.huisdieren}</span>
                </span>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed pt-2">{vehicle.description}</p>

              <blockquote className="bg-amber-50/60 border-l-4 border-[#D6A23A] p-3 rounded-r-xl text-xs italic text-[#0B2735]">
                "{vehicle.owner.quote}"
              </blockquote>
            </div>

            <div className="bg-gradient-to-r from-[#0B2735] to-[#0B7A7B] text-white p-6 rounded-3xl shadow-lg relative overflow-hidden space-y-4">
              <div className="absolute -right-6 -bottom-6 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-full bg-[#D6A23A] text-[#0B2735] flex items-center justify-center text-2xl shadow">
                    🤖
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base">ReX beveelt deze camper aan!</h3>
                    <p className="text-[11px] text-teal-100">
                      Deze camper is uitermate geschikt voor jouw reiswensen:
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center bg-white text-[#0B2735] rounded-2xl px-3.5 py-1.5 shadow-md">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                    Score
                  </span>
                  <span className="text-base font-black text-[#0B7A7B]">94%</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold relative z-10">
                <div className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-sm p-2 rounded-xl border border-white/15">
                  <span>✓</span>
                  <span>Noorwegen</span>
                </div>
                <div className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-sm p-2 rounded-xl border border-white/15">
                  <span>✓</span>
                  <span>Bergwegen</span>
                </div>
                <div className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-sm p-2 rounded-xl border border-white/15">
                  <span>✓</span>
                  <span>Gezinnen</span>
                </div>
                <div className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-sm p-2 rounded-xl border border-white/15">
                  <span>✓</span>
                  <span>Wildkamperen</span>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row justify-between items-center gap-3 border-t border-white/15 relative z-10">
                <p className="text-[11px] text-teal-100 italic">
                  "Een betrouwbare en comfortabele camper waarmee je zorgeloos de mooiste routes kunt rijden."
                </p>
                <button
                  onClick={() => alert('ReX routegenerator geopend')}
                  className="bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow whitespace-nowrap"
                >
                  Laat ReX een route voor je maken &rarr;
                </button>
              </div>
            </div>

            {/* VEHICLE SPECS */}
            <VehicleSpecs />

            {/* POPULAR ROUTES */}
            <PopularRoutes />

            {/* SIMILAR VEHICLES */}
            <SimilarVehicles />
          </div>

          {/* RECHTERKANT: Boekingswidget & Kaart & Extra's */}
          <div className="lg:col-span-4 space-y-6 sticky top-24">
            {/* BOOKING WIDGET */}
            <BookingWidget
              vehicle={vehicle}
              ophaalDatum={ophaalDatum}
              setOphaalDatum={setOphaalDatum}
              retourDatum={retourDatum}
              setRetourDatum={setRetourDatum}
              geblokkeerdeDatums={geblokkeerdeDatums}
            />

            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden space-y-3 pb-4">
              <div className="h-36 bg-cover bg-center relative" style={{ backgroundImage: "url('/homepage background.webp')" }}>
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                  <span className="text-white font-bold text-xs">Comfortabel slapen, waar je ook bent</span>
                </div>
              </div>
              <div className="px-5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold text-xs text-[#0B2735]">★ 4.9 uit 127 reviews</span>
                  <span className="text-xs font-bold text-[#0B7A7B] hover:underline cursor-pointer">Alle reviews</span>
                </div>
                <div className="flex text-amber-400 text-xs">★★★★★</div>
                <p className="text-[11px] text-gray-600 italic">
                  "Fantastische camper en top eigenaar! We hebben een geweldige reis gehad door Noorwegen. De camper is van alle gemakken voorzien en rijdt heerlijk."
                </p>
                <span className="text-[10px] text-gray-400 block pt-1">Sanne & Mark • september 2025</span>
              </div>
            </div>

            {/* KAART VEILIG */}
            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden relative">
              <div className="p-4 border-b border-gray-100 flex justify-between items-center text-xs">
                <span className="font-bold text-[#0B2735] flex items-center space-x-1">
                  <MapPin className="w-4 h-4 text-[#0B7A7B]" />
                  <span>Ophaallocatie: {vehicle.location} (8 km)</span>
                </span>
                <span className="text-[#0B7A7B] font-bold hover:underline cursor-pointer">
                  Route plannen
                </span>
              </div>

              <div className="h-56 relative">
                <KaartVeilig
                  lat={vehicle.lat}
                  lng={vehicle.lng}
                  locationName={vehicle.location}
                />
              </div>

              <div className="p-3 text-center border-t border-gray-100">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    vehicle.location
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-[#0B2735] hover:text-[#0B7A7B] flex items-center justify-center space-x-1.5 w-full"
                >
                  <span>🗺️</span>
                  <span>Open in Google Maps</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-gray-200 py-10 mt-12">
        <div className="w-full px-4 sm:px-6 lg:px-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-center sm:text-left">
          <div className="flex items-center space-x-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">
              🤖
            </div>
            <div>
              <h5 className="font-bold text-xs text-[#0B2735]">Persoonlijk advies</h5>
              <p className="text-[11px] text-gray-500">Van ons én van ReX</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">
              ⛺
            </div>
            <div>
              <h5 className="font-bold text-xs text-[#0B2735]">De mooiste campings</h5>
              <p className="text-[11px] text-gray-500">Zorgvuldig geselecteerd</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">
              🛡️
            </div>
            <div>
              <h5 className="font-bold text-xs text-[#0B2735]">Veilig en vertrouwd</h5>
              <p className="text-[11px] text-gray-500">Geverifieerde verhuurders</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-[#F4F6F7] p-4 rounded-2xl border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-[#0B7A7B]/10 text-[#0B7A7B] flex items-center justify-center shrink-0">
              🧭
            </div>
            <div>
              <h5 className="font-bold text-xs text-[#0B2735]">Unieke reisroutes</h5>
              <p className="text-[11px] text-gray-500">Speciaal voor jouw voertuig</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function VoertuigDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F6F7] flex items-center justify-center text-[#0B2735] font-sans">
          <div className="text-center space-y-3">
            <div className="animate-spin w-10 h-10 border-4 border-[#0B7A7B] border-t-transparent rounded-full mx-auto"></div>
            <p className="text-sm font-semibold">Laden...</p>
          </div>
        </div>
      }
    >
      <VoertuigDetailContent />
    </Suspense>
  );
}