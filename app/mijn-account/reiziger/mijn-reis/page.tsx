'use client';

import React, { useState, useEffect } from 'react';
import ReisDashboard from '@/app/reisplanner/components/reisdashboard';
import { supabase } from '@/lib/supabase';

export default function MijnReisPage() {
  const [profiel, setProfiel] = useState<any>({
    username: 'Familie',
    bestemming: 'Noorwegen',
    vertrekLocatie: 'Utrecht',
    startDatum: '14 aug',
    eindDatum: '5 sep 2026',
    totaalNachten: 22,
    autoMerkModel: 'Volkswagen Crafter',
    dagPlanningsLijst: [
      { dagNr: 'Dag 1', datum: 'do 14 aug', titel: 'Utrecht → Hirtshals', rijAfstandKm: 780, rijUren: 9, startpunt: 'Utrecht', eindpunt: 'Hirtshals', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 2', datum: 'vr 15 aug', titel: 'Hirtshals → Kristiansand', rijAfstandKm: 200, rijUren: 3, startpunt: 'Hirtshals', eindpunt: 'Kristiansand', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 3', datum: 'za 16 aug', titel: 'Kristiansand → Evje', rijAfstandKm: 120, rijUren: 2, startpunt: 'Kristiansand', eindpunt: 'Evje', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 4', datum: 'zo 17 aug', titel: 'Evje → Lysebotn', rijAfstandKm: 210, rijUren: 4, startpunt: 'Evje', eindpunt: 'Lysebotn', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 5', datum: 'ma 18 aug', titel: 'Lysebotn → Preikestolen', rijAfstandKm: 80, rijUren: 2, startpunt: 'Lysebotn', eindpunt: 'Preikestolen', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 6', datum: 'di 19 aug', titel: 'Preikestolen → Stavanger', rijAfstandKm: 40, rijUren: 1, startpunt: 'Preikestolen', eindpunt: 'Stavanger', foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=200&q=80' },
      { dagNr: 'Dag 7', datum: 'wo 20 aug', titel: 'Stavanger → Bergen', rijAfstandKm: 160, rijUren: 3, startpunt: 'Stavanger', eindpunt: 'Bergen', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=200&q=80' },
    ],
    interessanteBezienswaardighedenKaart: [
      { naam: 'Låtefossen', beschrijving: 'Spectaculaire dubbele waterval langs rijksweg 13.', lat: 59.9482, lng: 6.5843, foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=300&q=80' },
      { naam: 'Preikestolen', beschrijving: 'Beroemd klifplateau met uitzicht over het Lysefjord.', lat: 58.9864, lng: 6.1887, foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=300&q=80' },
      { naam: 'Trollstigen', beschrijving: 'Adembenemende bergpas met 11 haarspeldbochten.', lat: 62.4572, lng: 7.6698, foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=300&q=80' },
      { naam: 'Geirangerfjord', beschrijving: 'UNESCO Werelderfgoed fjord met steile rotswanden.', lat: 62.1015, lng: 7.0941, foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=300&q=80' }
    ],
    notities: '• Paspoorten\n• Deryan tentjes voor Noé & Senn\n• Hond Balou - dierenpaspoort\n• Campingcard ACSI\n• GoPro + opladers',
  });

  useEffect(() => {
    // Probeer opgeslagen data uit de sessie of Supabase op te halen
    async function loadData() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const userName = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Familie';
          setProfiel((p: any) => ({ ...p, username: userName }));
        }
      } catch (err) {
        console.error('Fout bij ophalen gebruikerssessie:', err);
      }
    }
    loadData();
  }, []);

  return (
    <ReisDashboard 
      profiel={profiel}
      setProfiel={setProfiel}
      displayVertrek={profiel.vertrekLocatie}
      displayBestemming={profiel.bestemming}
      getGekozenVoertuigLabel={() => profiel.autoMerkModel}
    />
  );
}
