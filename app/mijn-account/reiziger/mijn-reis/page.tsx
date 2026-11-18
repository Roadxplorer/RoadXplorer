'use client';

import React, { useState, useEffect } from 'react';
import ReisDashboard from '@/app/reisplanner/components/reisdashboard';
import { supabase } from '@/lib/supabase';

// Fallback profiel als er nog geen reis in Supabase of LocalStorage staat
const DEFAULT_PROFIEL = {
  username: 'Familie',
  bestemming: 'Noorwegen',
  vertrekLocatie: 'Utrecht',
  startDatum: '14 aug',
  eindDatum: '5 sep 2026',
  totaalNachten: 22,
  autoMerkModel: 'Volkswagen Crafter',
  dagPlanningsLijst: [
    { dagNr: 'Dag 1', datum: 'do 14 aug', titel: 'Utrecht → Hirtshals', rijAfstandKm: 780, rijUren: 9, startpunt: 'Utrecht', eindpunt: 'Hirtshals', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80', beschrijving: 'Comfortabele startrit noordwaarts over de Duitse en Deense snelwegen richting de haven.', ochtendActiviteit: 'Vroeg vertrek met ontspannen stop.', middagActiviteit: 'Aankomst bij Hirtshals en inchecken.', acsiCamping: { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee ✓' } },
    { dagNr: 'Dag 2', datum: 'vr 15 aug', titel: 'Hirtshals → Kristiansand', rijAfstandKm: 200, rijUren: 3, startpunt: 'Hirtshals', eindpunt: 'Kristiansand', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80', beschrijving: 'Spectaculaire ferry-overtocht over het Skagerrak naar Noorwegen!', ochtendActiviteit: 'Ferrytocht met uitzicht over het water.', middagActiviteit: 'Aankomst in Kristiansand en eerste fjordencamping.', acsiCamping: { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Aan het water ✓' } },
    { dagNr: 'Dag 3', datum: 'za 16 aug', titel: 'Kristiansand → Evje', rijAfstandKm: 120, rijUren: 2, startpunt: 'Kristiansand', eindpunt: 'Evje', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80', beschrijving: 'Schitterende rit langs de Otra-rivier het Setesdal in vol watervallen en bossen.', ochtendActiviteit: 'Rijden langs weg 9 met fotostops bij Kilefjord.', middagActiviteit: 'Kanoën op de Otra rivier.', acsiCamping: { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓' } },
    { dagNr: 'Dag 4', datum: 'zo 17 aug', titel: 'Evje → Lysebotn', rijAfstandKm: 210, rijUren: 4, startpunt: 'Evje', eindpunt: 'Lysebotn', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80', beschrijving: 'Over de ruige hoogvlaktes naar het adembenemende Lysefjord met 27 haarspeldbochten.', ochtendActiviteit: 'Hooggebergterit door toendralandschap.', middagActiviteit: 'Afdaling via haarspeldbochten naar Lysebotn.', acsiCamping: { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓' } },
    { dagNr: 'Dag 5', datum: 'ma 18 aug', titel: 'Lysebotn → Preikestolen', rijAfstandKm: 80, rijUren: 2, startpunt: 'Lysebotn', eindpunt: 'Preikestolen', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80', beschrijving: 'Hike naar de wereldberoemde klif van Preikestolen, 604 meter boven het fjord.', ochtendActiviteit: 'Vroege wandeling naar Preikestolen plateau.', middagActiviteit: 'Afdalen en uitrusten bij basecamp.', acsiCamping: { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • Nabij trailhead ✓' } },
    { dagNr: 'Dag 6', datum: 'di 19 aug', titel: 'Preikestolen → Stavanger', rijAfstandKm: 40, rijUren: 1, startpunt: 'Preikestolen', eindpunt: 'Stavanger', foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80', beschrijving: 'Onderzeese tunnel naar de gezellige havenstad Stavanger met witte vissershuisjes.', ochtendActiviteit: 'Wandeling door Gamle Stavanger.', middagActiviteit: 'Koffiedrinken in de kleurrijke winkelstraat.', acsiCamping: { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij centrum ✓' } },
    { dagNr: 'Dag 7', datum: 'wo 20 aug', titel: 'Stavanger → Bergen', rijAfstandKm: 160, rijUren: 3, startpunt: 'Stavanger', eindpunt: 'Bergen', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80', beschrijving: 'Kustroute langs fjorden en twee veerboten naar Hanzestad Bergen.', ochtendActiviteit: 'Veerboottochten en kustrit over E39.', middagActiviteit: 'Bezoek aan Bryggen en kabelbaan Fløibanen.', acsiCamping: { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen ✓' } },
  ],
  interessanteBezienswaardighedenKaart: [
    { id: 'spot-1', naam: 'Låtefossen Tweelingwaterval', categorie: 'Natuur & Waterval', lat: 59.9482, lng: 6.5843, beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast weg 13.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 3 },
    { id: 'spot-2', naam: 'Preikestolen Klif', categorie: 'Panoramas & Uitzicht', lat: 58.9864, lng: 6.1887, beschrijving: 'Beroemd klifplateau met uitzicht over het Lysefjord.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 5 },
    { id: 'spot-3', naam: 'Trollstigen Bergpas', categorie: 'Panoramas & Uitzicht', lat: 62.4572, lng: 7.6698, beschrijving: 'Adembenemende bergpas met 11 haarspeldbochten.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 6 },
    { id: 'spot-4', naam: 'Geirangerfjord', categorie: 'Natuur & Waterval', lat: 62.1015, lng: 7.0941, beschrijving: 'UNESCO Werelderfgoed fjord met steile rotswanden.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80', aanbevolenDag: 7 }
  ],
  uitrustingPakket: 'Pakket B - Gezin',
  aantalCampings: 8,
  weer: { stad: 'Kristiansand', status: 'Zonnig', temp: 22, minTemp: 14, maxTemp: 24 },
  checklist: [
    { id: '1', label: 'Voertuig geregeld', completed: true },
    { id: '2', label: 'Route gepland', completed: true },
    { id: '3', label: 'Campings geselecteerd', completed: true },
    { id: '4', label: 'Uitrusting geregeld', completed: true },
    { id: '5', label: 'Nog 2 open actiepunten', completed: false },
  ],
  notities: '• Paspoorten\n• Deryan tentjes voor Noé & Senn\n• Hond Balou - dierenpaspoort\n• Campingcard ACSI\n• GoPro + opladers',
};

export default function MijnReisPage() {
  const [profiel, setProfiel] = useState<any>(DEFAULT_PROFIEL);
  const [laden, setLaden] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        // 1. Probeer eerst opgeslagen reisplan uit Supabase op te halen
        if (session?.user?.id) {
          const { data: supabasePlan, error } = await supabase
            .from('reisplannen')
            .select('*')
            .eq('user_id', session.user.id)
            .maybeSingle();

          const missingTable = !!error && ((error.message || '').includes('Could not find the table') || ((error.message || '').includes('relation') && (error.message || '').includes('does not exist')) || error.code === '42P01');
          if (error && !missingTable) {
            console.warn('Supabase reisplan ophalen mislukt:', error.message);
          }
          if (!missingTable && supabasePlan?.plan_data) {
            setProfiel(supabasePlan.plan_data);
            setLaden(false);
            return;
          }
        }

        // 2. Probeer opgeslagen reisplan uit LocalStorage op te halen
        if (typeof window !== 'undefined') {
          const localStr = localStorage.getItem('roadxplorer_rex_reisplan');
          if (localStr) {
            try {
              const parsed = JSON.parse(localStr);
              if (parsed?.dagPlanningsLijst?.length > 0) {
                setProfiel(parsed);
                setLaden(false);
                return;
              }
            } catch (e) {
              console.warn('Kon lokaal reisplan niet parsen:', e);
            }
          }
        }

        // 3. Fallback naar default demo profiel
        if (session?.user) {
          const userName = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Familie';
          setProfiel((p: any) => ({ ...p, username: userName }));
        }
      } catch (err) {
        console.error('Fout bij ophalen reisplan:', err);
      } finally {
        setLaden(false);
      }
    }

    loadData();
  }, []);

  if (laden) {
    return (
      <div className="w-full h-96 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#0B7A7B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-500">Jouw reisdossier laden vanuit Supabase...</p>
        </div>
      </div>
    );
  }

  return (
    <ReisDashboard 
      profiel={profiel}
      setProfiel={setProfiel}
      displayVertrek={profiel.vertrekLocatie}
      displayBestemming={profiel.bestemming}
      getGekozenVoertuigLabel={() => profiel.gekozenHuurVoertuig?.title || profiel.autoMerkModel || 'Camper'}
    />
  );
}
