'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  MapPin,
  Calendar,
  Car,
  Tent,
  Backpack,
  Compass,
  Check,
  CheckCircle2,
  Clock,
  Download as DownloadIcon,
  Database,
  ExternalLink,
  Footprints,
  Heart,
  Plus,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
  ChevronRight,
  Sun,
  Camera,
  Layers,
  FileText,
  Sliders,
  AlertCircle,
  Info,
  Edit3,
  Bot,
  RefreshCw,
  Search,
  Filter,
  ArrowRight,
  ArrowUpDown,
  Navigation,
  Loader2
} from 'lucide-react';
import InteractieveKaart from './interactievekaart';
import WeatherWidget from './weatherwidget';

interface ReisDashboardProps {
  profiel?: any;
  setProfiel?: React.Dispatch<React.SetStateAction<any>>;
  setStap?: (stap: any) => void;
  displayVertrek?: string;
  displayBestemming?: string;
  getGekozenVoertuigLabel?: () => string;
  voegDagToe?: () => void;
  verwijderDag?: (idx: number) => void;
  setActieveDagDetail?: (dag: any) => void;
  genereerVolledigeDagPlanning?: () => Promise<void>;
  onUpdateDag?: (bijgewerkteDag: any) => void;
  onOpenAuth?: () => void;
}

const DEFAULT_ETAPPES = [
  {
    dagNr: 'Dag 1',
    datum: 'do 14 aug',
    titel: 'Utrecht → Hirtshals',
    startpunt: 'Utrecht',
    eindpunt: 'Hirtshals',
    rijAfstandKm: 780,
    rijUren: 9,
    foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Comfortabele startrit noordwaarts over de Duitse en Deense snelwegen richting de haven.',
    ochtendActiviteit: 'Vroeg vertrek met ontspannen tussenstop.',
    middagActiviteit: 'Aankomst bij Hirtshals en inchecken.',
    acsiCamping: { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 2',
    datum: 'vr 15 aug',
    titel: 'Hirtshals → Kristiansand',
    startpunt: 'Hirtshals',
    eindpunt: 'Kristiansand',
    rijAfstandKm: 200,
    rijUren: 3,
    foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Spectaculaire ferry-overtocht over het Skagerrak naar Noorwegen!',
    ochtendActiviteit: 'Ferrytocht met uitzicht over het water.',
    middagActiviteit: 'Aankomst in Kristiansand en eerste fjordencamping.',
    acsiCamping: { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Aan het water ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 3',
    datum: 'za 16 aug',
    titel: 'Kristiansand → Evje',
    startpunt: 'Kristiansand',
    eindpunt: 'Evje',
    rijAfstandKm: 120,
    rijUren: 2,
    foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Schitterende rit langs de Otra-rivier het Setesdal in vol watervallen en bossen.',
    ochtendActiviteit: 'Rijden langs weg 9 met fotostops bij Kilefjord.',
    middagActiviteit: 'Kanoën op de Otra rivier.',
    acsiCamping: { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓' },
    extraHighlights: [
      { naam: 'Låtefossen Tweelingwaterval', categorie: 'Waterval', beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast weg 13.' }
    ],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 4',
    datum: 'zo 17 aug',
    titel: 'Evje → Lysebotn',
    startpunt: 'Evje',
    eindpunt: 'Lysebotn',
    rijAfstandKm: 210,
    rijUren: 4,
    foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Over de ruige hoogvlaktes naar het adembenemende Lysefjord met 27 haarspeldbochten.',
    ochtendActiviteit: 'Hooggebergterit door toendralandschap.',
    middagActiviteit: 'Afdaling via spectaculaire haarspeldbochten naar Lysebotn.',
    acsiCamping: { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 5',
    datum: 'ma 18 aug',
    titel: 'Lysebotn → Preikestolen',
    startpunt: 'Lysebotn',
    eindpunt: 'Preikestolen',
    rijAfstandKm: 80,
    rijUren: 2,
    foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Hike naar de wereldberoemde klif van Preikestolen, 604 meter loodrecht boven het fjord.',
    ochtendActiviteit: 'Vroege wandeling naar het Preikestolen plateau.',
    middagActiviteit: 'Afdalen en ontspannen bij het basecamp.',
    acsiCamping: { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • Nabij trailhead ✓' },
    extraHighlights: [] as any[],
    wandeling: { naam: 'Preikestolen Trail', duur: '4 uur', afstandKm: 8 },
  },
  {
    dagNr: 'Dag 6',
    datum: 'di 19 aug',
    titel: 'Preikestolen → Stavanger',
    startpunt: 'Preikestolen',
    eindpunt: 'Stavanger',
    rijAfstandKm: 40,
    rijUren: 1,
    foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Onderzeese Ryfylketunnel naar de gezellige havenstad Stavanger met karakteristieke witte vissershuisjes.',
    ochtendActiviteit: 'Wandeling door historisch Gamle Stavanger.',
    middagActiviteit: 'Koffiedrinken in de kleurrijke Fargegaten.',
    acsiCamping: { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij centrum ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
  {
    dagNr: 'Dag 7',
    datum: 'wo 20 aug',
    titel: 'Stavanger → Bergen',
    startpunt: 'Stavanger',
    eindpunt: 'Bergen',
    rijAfstandKm: 160,
    rijUren: 3,
    foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80',
    beschrijving: 'Kustroute langs fjorden en twee veerboten naar de iconische Hanzestad Bergen.',
    ochtendActiviteit: 'Veerboottochten en kustrit over de E39.',
    middagActiviteit: 'Bezoek aan Bryggen en kabelbaan Fløibanen.',
    acsiCamping: { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen ✓' },
    extraHighlights: [] as any[],
    wandeling: null as any,
  },
];

// Complete, geverifieerde catalogus van 25 echte Noorse highlights met GPS-coördinaten
const EXTENSIVE_NORWAY_HIGHLIGHTS = [
  { id: 'hl-1', naam: 'Låtefossen Tweelingwaterval', categorie: 'Natuur & Waterval', lat: 59.9482, lng: 6.5843, beschrijving: 'Spectaculaire dubbele waterval van 165 meter direct naast de beroemde weg 13 in Odda.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80', regio: 'Hardanger', aanbevolenDag: 3 },
  { id: 'hl-2', naam: 'Preikestolen Klif', categorie: 'Panoramas & Uitzicht', lat: 58.9864, lng: 6.1887, beschrijving: 'Iconisch rotsplateau 604 meter loodrecht boven het schitterende Lysefjord.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80', regio: 'Rogaland', aanbevolenDag: 5 },
  { id: 'hl-3', naam: 'Trollstigen Bergpas', categorie: 'Panoramas & Uitzicht', lat: 62.4572, lng: 7.6698, beschrijving: 'Adembenemende bergpas met 11 haarspeldbochten, watervallen en zwevend uitkijkplatform.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80', regio: 'Møre og Romsdal', aanbevolenDag: 6 },
  { id: 'hl-4', naam: 'Geirangerfjord (UNESCO)', categorie: 'Fjord & Kust', lat: 62.1015, lng: 7.0941, beschrijving: 'UNESCO Werelderfgoed fjord met steile rotswanden en de Seven Sisters watervallen.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80', regio: 'Sunnmøre', aanbevolenDag: 7 },
  { id: 'hl-5', naam: 'Bryggen Hanzekade Bergen', categorie: 'Cultuur & Historie', lat: 60.3971, lng: 5.3243, beschrijving: 'Kleurrijke historische houten pakhuizen uit de 14e eeuw aan de haven van Bergen.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80', regio: 'Vestland', aanbevolenDag: 7 },
  { id: 'hl-6', naam: 'Flåmsbana Spoorlijn', categorie: 'Cultuur & Panorama', lat: 60.8608, lng: 7.1132, beschrijving: 'Eén van de steilste en mooiste treinritten ter wereld vanaf Myrdal naar het Aurlandsfjord.', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80', regio: 'Sogn', aanbevolenDag: 4 },
  { id: 'hl-7', naam: 'Kjeragbolten Rots', categorie: 'Wandeling & Uitzicht', lat: 59.0345, lng: 6.5932, beschrijving: 'De beroemde ronde kei die duizelingwekkend klem zit tussen twee rotswanden boven het fjord.', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80', regio: 'Lysefjord', aanbevolenDag: 4 },
  { id: 'hl-8', naam: 'Trolltunga (Trollentong)', categorie: 'Wandeling & Uitzicht', lat: 60.1242, lng: 6.7400, beschrijving: 'Wereldberoemde rotspunt die 700 meter horizontaal uitsteekt boven het Ringedalsvatnet.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80', regio: 'Hardanger', aanbevolenDag: 3 },
  { id: 'hl-9', naam: 'Vøringsfossen Waterval', categorie: 'Natuur & Waterval', lat: 60.4267, lng: 7.2514, beschrijving: 'Vrije val waterval van 182 meter met een spectaculaire trapbrug over de kloof.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80', regio: 'Eidfjord', aanbevolenDag: 4 },
  { id: 'hl-10', naam: 'Stegastein Uitzichtplatform', categorie: 'Panoramas & Uitzicht', lat: 60.9084, lng: 7.2132, beschrijving: 'Zwevend houten uitkijkplatform 650 meter loodrecht boven het Aurlandsfjord.', foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80', regio: 'Aurland', aanbevolenDag: 4 },
  { id: 'hl-11', naam: 'Nærøyfjord (UNESCO)', categorie: 'Fjord & Kust', lat: 60.9038, lng: 6.9458, beschrijving: 'Smalste en meest dramatische fjordarm van Europa, omringd door bergen tot 1700 meter.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80', regio: 'Gudvangen', aanbevolenDag: 4 },
  { id: 'hl-12', naam: 'Briksdalsbreen Gletsjerarm', categorie: 'Natuur & Wandeling', lat: 61.6667, lng: 6.8833, beschrijving: 'Wilde blauwe gletsjertong die uitkomt in een smaragdgroen gletsjermeer.', foto: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80', regio: 'Nordfjord', aanbevolenDag: 5 },
  { id: 'hl-13', naam: 'Atlanterhavsveien (Kustroute)', categorie: 'Panoramas & Uitzicht', lat: 63.0167, lng: 7.3500, beschrijving: 'De beroemde weg die met acht bruggen sierlijk over eilanden en de oceaan slingert.', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80', regio: 'Averøy', aanbevolenDag: 7 },
  { id: 'hl-14', naam: 'Ålesund Aksla Uitzichtpunt', categorie: 'Panoramas & Uitzicht', lat: 62.4744, lng: 6.1628, beschrijving: 'Klim 418 treden voor het beroemde ansichtkaart-panorama over Art Nouveau stad Ålesund.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80', regio: 'Møre og Romsdal', aanbevolenDag: 7 },
  { id: 'hl-15', naam: 'Setesdal Mineral Park Evje', categorie: 'Familie & Natuur', lat: 58.5833, lng: 7.8000, beschrijving: 'Uniek park in grotten vol edelstenen en mineralen, met klimbos en zwemstrand aan de Otra.', foto: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=600&q=80', regio: 'Evje', aanbevolenDag: 3 },
  { id: 'hl-16', naam: 'Gamle Stavanger', categorie: 'Cultuur & Historie', lat: 58.9725, lng: 5.7275, beschrijving: 'Prachtig bewaard gebleven wijkje met 173 witte houten huisjes uit de 18e eeuw met bloementuinen.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80', regio: 'Stavanger', aanbevolenDag: 6 },
  { id: 'hl-17', naam: 'Hardangervidda Hoogvlakte', categorie: 'Natuur & Wandeling', lat: 60.1500, lng: 7.5000, beschrijving: 'Grootste bergplateau van Noord-Europa met wilde rendieren en toendra-vergezichten.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80', regio: 'Telemark', aanbevolenDag: 4 },
  { id: 'hl-18', naam: 'Dalsnibba Geiranger Skywalk', categorie: 'Panoramas & Uitzicht', lat: 62.0489, lng: 7.2708, beschrijving: 'Europa’s hoogste fjordzicht vanaf een verharde weg op 1500m hoogte met glazen hek.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80', regio: 'Geiranger', aanbevolenDag: 6 },
  { id: 'hl-19', naam: 'Heddal Staafkerk', categorie: 'Cultuur & Historie', lat: 59.5794, lng: 9.1764, beschrijving: 'De grootste en meest sprookjesachtige historische staafkerk van Noorwegen (uit 1200).', foto: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=600&q=80', regio: 'Notodden', aanbevolenDag: 2 },
  { id: 'hl-20', naam: 'Månafossen Waterval', categorie: 'Natuur & Waterval', lat: 58.8572, lng: 6.3814, beschrijving: 'Brullende vrije val van 92 meter in een ruige canyon bereikbaar via een korte klauterroute.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80', regio: 'Frafjord', aanbevolenDag: 5 },
  { id: 'hl-21', naam: 'Lindesnes Vuurtoren (Zuidkaap)', categorie: 'Fjord & Kust', lat: 57.9822, lng: 7.0478, beschrijving: 'Het meest zuidelijke puntje van het Noorse vasteland met dramatische golven en vuurtoren.', foto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80', regio: 'Agder', aanbevolenDag: 2 },
  { id: 'hl-22', naam: 'Sognefjorden (Koning der Fjorden)', categorie: 'Fjord & Kust', lat: 61.1000, lng: 6.8000, beschrijving: 'Langste en diepste fjord van Noorwegen die meer dan 200 kilometer landinwaarts reikt.', foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80', regio: 'Sogn', aanbevolenDag: 5 },
  { id: 'hl-23', naam: 'Fløibanen Kabelbaan & Uitzicht', categorie: 'Panoramas & Uitzicht', lat: 60.3948, lng: 5.3347, beschrijving: 'Kabelspoorweg vanuit het centrum van Bergen naar de top van Mount Fløyen met panoramisch uitzicht.', foto: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80', regio: 'Bergen', aanbevolenDag: 7 },
  { id: 'hl-24', naam: 'Kjelfossen Waterval', categorie: 'Natuur & Waterval', lat: 60.8711, lng: 6.9856, beschrijving: 'Enorme drieledige waterval met een totale valhoogte van 755 meter nabij Gudvangen.', foto: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80', regio: 'Nærøydalen', aanbevolenDag: 4 },
  { id: 'hl-25', naam: 'Gaustatoppen Bergtop', categorie: 'Wandeling & Uitzicht', lat: 59.8542, lng: 8.6492, beschrijving: 'Bij helder weer kun je vanaf deze top (1883m) één zesde van heel Noorwegen overzien.', foto: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=600&q=80', regio: 'Rjukan', aanbevolenDag: 3 },
];

const REGIO_ACSI_CAMPINGS = [
  { naam: 'Hirtshals Camping & Hytter', kenmerk: 'ACSI Geverifieerd • Aan zee ✓', plaats: 'Hirtshals' },
  { naam: 'Roligheden Camping Kristiansand', kenmerk: 'ACSI Geverifieerd • Aan het water ✓', plaats: 'Kristiansand' },
  { naam: 'Odden Camping Evje', kenmerk: 'ACSI Geverifieerd • Ruime camperplaatsen ✓', plaats: 'Evje' },
  { naam: 'Lysebotn Camping & Resort', kenmerk: 'ACSI Geverifieerd • Spectaculaire ligging ✓', plaats: 'Lysebotn' },
  { naam: 'Preikestolen Camping AS', kenmerk: 'ACSI Geverifieerd • Nabij trailhead ✓', plaats: 'Jørpeland' },
  { naam: 'Mosvangen Camping Stavanger', kenmerk: 'ACSI Geverifieerd • Aan meer bij centrum ✓', plaats: 'Stavanger' },
  { naam: 'Bratland Camping Bergen', kenmerk: 'ACSI Geverifieerd • Rustig gelegen ✓', plaats: 'Bergen' },
  { naam: 'Camping Fjord Panorama', kenmerk: 'ACSI Geverifieerd • Berg- en waterzicht ✓', plaats: 'Hardanger' }
];

const DEFAULT_CHECKLIST = [
  { id: '1', label: 'Voertuig geregeld', completed: true },
  { id: '2', label: 'Route gepland', completed: true },
  { id: '3', label: 'Campings geselecteerd', completed: true },
  { id: '4', label: 'Uitrusting geregeld', completed: true },
  { id: '5', label: 'Paspoorten & dierenpaspoort', completed: false },
  { id: '6', label: 'Tolbadge Noorwegen (AutoPass)', completed: false },
];

const DEFAULT_NOTITIES = `Niet vergeten:
• Paspoorten
• Deryan tentjes voor Noé & Senn
• Hond Balou - dierenpaspoort
• Campingcard ACSI
• GoPro + opladers`;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export default function ReisDashboard({
  profiel = {},
  setProfiel,
  setStap,
  displayVertrek,
  displayBestemming,
  getGekozenVoertuigLabel,
  voegDagToe,
  verwijderDag,
  setActieveDagDetail,
  genereerVolledigeDagPlanning,
  onUpdateDag,
  onOpenAuth,
}: ReisDashboardProps) {
  const router = useRouter();

  const handleStartChatWizard = () => {
    if (setStap) {
      setStap('gezelschap');
    } else {
      router.push('/reisplanner?chat=true');
    }
  };
  const bestemming = displayBestemming || profiel?.bestemming || 'Nog te kiezen';
  const vertrek = displayVertrek || profiel?.vertrekLocatie || 'Nog te kiezen';

  // Datumformattering (nl) — toont echte chatwizard-datums in "14 aug" / "5 sep 2026" stijl.
  const formatDatum = (iso?: string, metJaar = false): string => {
    if (!iso) return '';
    const maanden = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dag = d.getDate();
    const maand = maanden[d.getMonth()];
    return metJaar ? `${dag} ${maand} ${d.getFullYear()}` : `${dag} ${maand}`;
  };

  const startDatum = formatDatum(profiel?.startDatum) || '—';
  const eindDatum = formatDatum(profiel?.eindDatum, true) || '—';

  const voertuigNaam = profiel?.voertuigLabelOverride
    ? profiel.voertuigLabelOverride
    : getGekozenVoertuigLabel
    ? getGekozenVoertuigLabel()
    : profiel?.gekozenHuurVoertuig?.title || profiel?.autoMerkModel || 'Nog te kiezen';

  const uitrustingNaam = profiel?.uitrustingPakket || 'Nog te bepalen';

  // State — uitsluitend echte AI-data uit de planning. Geen vaste voorbeelddata:
  // ontbreekt de planning (nog), dan tonen we een laadscherm en blijft ReX
  // genereren tot er echte output is (zie het laad-/retry-effect hieronder).
  const [dagLijst, setDagLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
    return clone(src);
  });

  // Dagen: echte planning telt zoveel etappes als er zijn; anders totaalNachten uit de wizard.
  const totaalDagen = dagLijst.length > 0
    ? dagLijst.length
    : (profiel?.totaalNachten || null);

  // Alle bezienswaardigheden op de bestemming — uitsluitend echte AI-data uit de
  // chatwizard/generatie. Geen hardcoded aannames (zoals Noorwegen): ontbreekt de
  // AI-lijst, dan starten we leeg en laat ReX hieronder live echte highlights ophalen.
  const [highlightsLijst, setHighlightsLijst] = useState<any[]>(() => {
    const src = Array.isArray(profiel?.interessanteBezienswaardighedenKaart)
      ? profiel.interessanteBezienswaardighedenKaart
      : [];
    return clone(src);
  });

  const [checklist, setChecklist] = useState<any[]>(() => {
    return Array.isArray(profiel?.checklist) ? profiel.checklist : [];
  });

  const [notitiesTekst, setNotitiesTekst] = useState<string>(() => {
    return profiel?.notities || '';
  });

  const [activeDayIdx, setActiveDayIdx] = useState<number>(2); // Standaard Dag 3 geselecteerd zoals in design

  // AI & Route Optimalisatie states
  const [aiLoadingHighlights, setAiLoadingHighlights] = useState(false);
  const [aiRecalculatingRoute, setAiRecalculatingRoute] = useState(false);
  const [recenteToegevoegdeHighlights, setRecenteToegevoegdeHighlights] = useState<any[]>([]);
  const [routeToelichting, setRouteToelichting] = useState<string | null>(null);

  // Planning-generatie: zolang er geen echte AI-planning is, blijven we genereren.
  const [planPoging, setPlanPoging] = useState(0);

  // Modals
  const [showFullPlanning, setShowFullPlanning] = useState(false);
  const [showDayEditModal, setShowDayEditModal] = useState<number | null>(null);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showCampingsModal, setShowCampingsModal] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [showRexAanbevelingenModal, setShowRexAanbevelingenModal] = useState(false);
  const [showVoertuigModal, setShowVoertuigModal] = useState(false);
  const [showUitrustingModal, setShowUitrustingModal] = useState(false);
  const [showBoekingenModal, setShowBoekingenModal] = useState(false);
  const [showVerhaalModal, setShowVerhaalModal] = useState(false);
  const [showTripEditModal, setShowTripEditModal] = useState(false);
  const [tripEditForm, setTripEditForm] = useState({ bestemming: '', vertrekLocatie: '', startDatum: '', eindDatum: '', voertuigLabel: '' });
  const [showHighlightEditModal, setShowHighlightEditModal] = useState(false);
  const [highlightEditIndex, setHighlightEditIndex] = useState<number | null>(null);
  const [highlightEditForm, setHighlightEditForm] = useState({ naam: '', categorie: '', beschrijving: '', regio: '' });

  // Filter & custom highlight
  const [highlightFilter, setHighlightFilter] = useState('Alle');
  const [highlightStatusFilter, setHighlightStatusFilter] = useState<'alle' | 'beschikbaar' | 'in_route'>('alle');
  const [highlightSearchQuery, setHighlightSearchQuery] = useState('');
  const [customHighlight, setCustomHighlight] = useState({ naam: '', categorie: 'Highlight', beschrijving: '' });
  const [customHighlightDag, setCustomHighlightDag] = useState(0);

  // Feedback states
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeSaved, setRouteSaved] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync met parent profiel
  useEffect(() => {
    if (!setProfiel) return;
    setProfiel((prev: any) => ({
      ...prev,
      dagPlanningsLijst: dagLijst,
      interessanteBezienswaardighedenKaart: highlightsLijst,
      checklist,
      notities: notitiesTekst,
    }));
  }, [dagLijst, highlightsLijst, checklist, notitiesTekst, setProfiel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Geen echte AI-planning? Blijf plannen genereren tot er output is. We vallen
  // nooit terug op vaste voorbeelddata: er is een laadscherm zolang dagLijst leeg
  // is en ReX probeert opnieuw (met korte backoff) zodra de AI even niet werkt.
  const planPogingRef = React.useRef(0);
  useEffect(() => {
    if (dagLijst.length > 0) return; // echte planning aanwezig → niets doen
    let geannuleerd = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const genereer = async () => {
      if (geannuleerd) return;
      try {
        const res = await fetch('/api/rex', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actie: 'genereer_plan', profiel }),
        });
        const data = await res.json();
        if (
          !geannuleerd &&
          data?.success &&
          Array.isArray(data.dagPlanningsLijst) &&
          data.dagPlanningsLijst.length > 0
        ) {
          setDagLijst(data.dagPlanningsLijst);
          setHighlightsLijst(
            Array.isArray(data.interessanteBezienswaardighedenKaart)
              ? data.interessanteBezienswaardighedenKaart
              : []
          );
          return;
        }
      } catch {
        // AI (nog) niet bereikbaar → hieronder opnieuw proberen
      }
      if (!geannuleerd) {
        planPogingRef.current += 1;
        setPlanPoging(planPogingRef.current);
        const wachttijd = Math.min(3000 + planPogingRef.current * 1000, 12000);
        timer = setTimeout(genereer, wachttijd);
      }
    };

    genereer();

    return () => {
      geannuleerd = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dagLijst.length]);

  // Berekening welke highlights al in welke dag van de planning zitten
  const highlightsPlanningStatus = useMemo(() => {
    const map: Record<string, number> = {};
    dagLijst.forEach((dag, dagIdx) => {
      const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
      extra.forEach((h: any) => {
        const naam = (h.naam || h.titel || '').toLowerCase().trim();
        if (naam) map[naam] = dagIdx;
      });
      // Controleer ook op etappe titel of beschrijving
      highlightsLijst.forEach((hl) => {
        const hlName = (hl.naam || '').toLowerCase().trim();
        if ((dag.titel || '').toLowerCase().includes(hlName) || (dag.beschrijving || '').toLowerCase().includes(hlName)) {
          if (map[hlName] === undefined) map[hlName] = dagIdx;
        }
      });
    });
    return map;
  }, [dagLijst, highlightsLijst]);

  const campingsCount = useMemo(() => {
    return dagLijst.filter((d) => d.acsiCamping || d.camping || d.overnachting).length || 8;
  }, [dagLijst]);

  const checklistCompleted = useMemo(() => checklist.filter((c) => c.completed).length, [checklist]);
  const progressPercent = useMemo(() => {
    if (checklist.length === 0) return 78;
    return Math.round((checklistCompleted / checklist.length) * 100);
  }, [checklist, checklistCompleted]);

  const openActionPoints = useMemo(() => checklist.filter((c) => !c.completed).length, [checklist]);

  // 1. AI: Alle bezienswaardigheden op bestemming ophalen via ReX
  const fetchAIHighlights = async () => {
    setAiLoadingHighlights(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'haal_bezienswaardigheden',
          bestemming,
          profiel,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.highlights) && data.highlights.length > 0) {
        // Voeg unieke highlights samen met bestaande
        setHighlightsLijst((prev) => {
          const bestaandeNamen = new Set(prev.map((h) => (h.naam || '').toLowerCase().trim()));
          const nieuwe = data.highlights.filter((h: any) => !bestaandeNamen.has((h.naam || '').toLowerCase().trim()));
          return [...prev, ...nieuwe];
        });
        setToast(`ReX heeft ${data.highlights.length} bezienswaardigheden in ${bestemming} gevonden!`);
      } else {
        setToast(`Alle bekende bezienswaardigheden voor ${bestemming} zijn reeds geladen.`);
      }
    } catch (e: any) {
      console.warn('Fout bij ophalen bezienswaardigheden:', e);
      setToast('Kon bezienswaardigheden niet vernieuwen via AI.');
    } finally {
      setAiLoadingHighlights(false);
    }
  };

  // Live AI-highlights bij openen: als de generatie (nog) geen echte
  // bezienswaardigheden opleverde, haal ze direct via ReX op — nooit hardcoded.
  // Wacht tot de planning geladen is, zodat we niet dubbel genereren.
  const highlightsAutoFetchRef = React.useRef(false);
  useEffect(() => {
    if (highlightsAutoFetchRef.current) return;
    if (dagLijst.length === 0) return; // planning nog niet geladen
    if (!bestemming || bestemming === 'Nog te kiezen') return;
    if (highlightsLijst.length >= 8) return;
    highlightsAutoFetchRef.current = true;
    fetchAIHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestemming, dagLijst.length]);

  // 2. AI: Route herberekenen en-optimaliseren na toevoegen van bezienswaardigheden
  const handleHerberekenRouteAI = async () => {
    setAiRecalculatingRoute(true);
    try {
      const res = await fetch('/api/rex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'herbereken_route',
          dagPlanningsLijst: dagLijst,
          geselecteerdeHighlights: recenteToegevoegdeHighlights,
          bestemming,
          vertrekLocatie: vertrek,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.dagPlanningsLijst) && data.dagPlanningsLijst.length > 0) {
        setDagLijst(data.dagPlanningsLijst);
        setRouteToelichting(data.routeToelichting || 'Route succesvol geoptimaliseerd met nieuwe bezienswaardigheden.');
        setRecenteToegevoegdeHighlights([]);
        setRouteSaved(false);
        setToast('Route succesvol geoptimaliseerd door ReX!');
      } else {
        setToast('Geen wijzigingen ontvangen van ReX route generator.');
      }
    } catch (e: any) {
      console.error('Fout bij herberekenen route:', e);
      setToast('Route herberekenen mislukt via AI.');
    } finally {
      setAiRecalculatingRoute(false);
    }
  };

  // Highlight toevoegen aan een specifieke dag
  const addHighlightToDag = (dagIndex: number, hl: any) => {
    if (dagIndex < 0 || dagIndex >= dagLijst.length) return;
    let added = false;
    const highlightItem = {
      naam: hl.naam || hl.titel || 'Highlight',
      categorie: hl.categorie || 'Highlight',
      beschrijving: hl.beschrijving || '',
      foto: hl.foto,
      lat: hl.lat,
      lng: hl.lng,
    };

    setDagLijst((prev) => {
      const next = [...prev];
      const dag = { ...next[dagIndex] };
      const list = Array.isArray(dag.extraHighlights) ? [...dag.extraHighlights] : [];
      if (list.some((x: any) => (x.naam || x.titel) === highlightItem.naam)) return prev;
      list.push(highlightItem);
      dag.extraHighlights = list;
      next[dagIndex] = dag;
      added = true;
      return next;
    });

    if (added) {
      setRecenteToegevoegdeHighlights((prev) => [...prev, { ...highlightItem, beoogdeDag: dagIndex + 1 }]);
      setRouteSaved(false);
      setToast(`"${highlightItem.naam}" toegevoegd aan ${dagLijst[dagIndex]?.dagNr || `Dag ${dagIndex + 1}`}!`);
    } else {
      setToast(`"${highlightItem.naam}" staat al in deze etappe.`);
    }
  };

  // Highlight verwijderen uit een dag
  const removeHighlightFromDag = (dagIndex: number, hlIndex: number) => {
    setDagLijst((prev) => {
      const next = [...prev];
      const dag = { ...next[dagIndex] };
      const list = Array.isArray(dag.extraHighlights) ? [...dag.extraHighlights] : [];
      list.splice(hlIndex, 1);
      dag.extraHighlights = list;
      next[dagIndex] = dag;
      return next;
    });
    setToast('Highlight verwijderd uit dagplanning');
    setRouteSaved(false);
  };

  const updateDag = (index: number, patch: any) => {
    setDagLijst((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (onUpdateDag) onUpdateDag(next[index]);
      return next;
    });
    setRouteSaved(false);
  };

  const handleAddDag = () => {
    setDagLijst((prev) => {
      const nr = prev.length + 1;
      const last = prev[prev.length - 1] || {};
      const nieuw = {
        dagNr: `Dag ${nr}`,
        datum: '',
        titel: `Nieuwe etappe ${nr}`,
        startpunt: last.eindpunt || '',
        eindpunt: '',
        rijAfstandKm: 150,
        rijUren: 2.5,
        foto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80',
        beschrijving: 'Nieuwe etappe toegevoegd aan de planning.',
        ochtendActiviteit: '',
        middagActiviteit: '',
        acsiCamping: null,
        extraHighlights: [],
        wandeling: null,
      };
      if (voegDagToe) voegDagToe();
      return [...prev, nieuw];
    });
    setActiveDayIdx(dagLijst.length);
    setToast('Nieuwe dag toegevoegd');
  };

  const handleRemoveDag = (index: number) => {
    if (dagLijst.length <= 1) return;
    setDagLijst((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      next.forEach((d, i) => {
        d.dagNr = `Dag ${i + 1}`;
      });
      if (verwijderDag) verwijderDag(index);
      return next;
    });
    if (activeDayIdx >= dagLijst.length - 1) {
      setActiveDayIdx(Math.max(0, dagLijst.length - 2));
    }
    setShowDayEditModal(null);
    setToast('Dag verwijderd');
  };

  const handleAddCustomHighlight = () => {
    if (!customHighlight.naam.trim()) return;
    const item = { ...customHighlight, id: `custom-${Date.now()}` };
    setHighlightsLijst((prev) => [item, ...prev]);
    addHighlightToDag(customHighlightDag, item);
    setCustomHighlight({ naam: '', categorie: 'Highlight', beschrijving: '' });
    setShowHighlightModal(false);
  };

  // Bestaande bezienswaardigheid bewerken
  const openHighlightEdit = (index: number) => {
    const hl = highlightsLijst[index];
    if (!hl) return;
    setHighlightEditIndex(index);
    setHighlightEditForm({
      naam: hl.naam || hl.titel || '',
      categorie: hl.categorie || '',
      beschrijving: hl.beschrijving || '',
      regio: hl.regio || '',
    });
    setShowHighlightEditModal(true);
  };

  const handleSaveHighlightEdit = () => {
    if (highlightEditIndex === null || !highlightEditForm.naam.trim()) return;
    const oudNaam = (highlightsLijst[highlightEditIndex]?.naam || '').toLowerCase().trim();
    const nieuwNaam = highlightEditForm.naam.trim();

    setHighlightsLijst((prev) => {
      const next = [...prev];
      next[highlightEditIndex] = {
        ...next[highlightEditIndex],
        naam: nieuwNaam,
        categorie: highlightEditForm.categorie.trim() || 'Highlight',
        beschrijving: highlightEditForm.beschrijving.trim(),
        regio: highlightEditForm.regio.trim(),
      };
      return next;
    });

    // Werk ook reeds geplande highlights in de dagplanning bij als de naam veranderde
    if (oudNaam && oudNaam !== nieuwNaam.toLowerCase()) {
      setDagLijst((prev) =>
        prev.map((dag) => {
          if (!Array.isArray(dag.extraHighlights)) return dag;
          return {
            ...dag,
            extraHighlights: dag.extraHighlights.map((h: any) =>
              ((h.naam || h.titel || '').toLowerCase().trim() === oudNaam)
                ? { ...h, naam: nieuwNaam, categorie: highlightEditForm.categorie.trim() || h.categorie, beschrijving: highlightEditForm.beschrijving.trim() || h.beschrijving }
                : h
            ),
          };
        })
      );
    }

    setShowHighlightEditModal(false);
    setHighlightEditIndex(null);
    setRouteSaved(false);
    setToast('Bezienswaardigheid bijgewerkt');
  };

  const handleDeleteHighlight = (index: number) => {
    if (index < 0 || index >= highlightsLijst.length) return;
    const hl = highlightsLijst[index];
    const naam = (hl?.naam || hl?.titel || '').toLowerCase().trim();
    if (!confirm(`Bezienswaardigheid "${hl?.naam || hl?.titel || ''}" verwijderen?`)) return;
    setHighlightsLijst((prev) => prev.filter((_, i) => i !== index));
    // Verwijder ook uit de dagplanning als het daar gepland was
    if (naam) {
      setDagLijst((prev) =>
        prev.map((dag) => {
          if (!Array.isArray(dag.extraHighlights)) return dag;
          return {
            ...dag,
            extraHighlights: dag.extraHighlights.filter((h: any) => (h.naam || h.titel || '').toLowerCase().trim() !== naam),
          };
        })
      );
    }
    setRouteSaved(false);
    setToast('Bezienswaardigheid verwijderd');
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  };

  // Trip-gegevens (bestemming datums voertuig) bewerken
  const openTripEditModal = () => {
    setTripEditForm({
      bestemming: bestemming || '',
      vertrekLocatie: vertrek || '',
      startDatum: profiel?.startDatum || '',
      eindDatum: profiel?.eindDatum || '',
      voertuigLabel: voertuigNaam || '',
    });
    setShowTripEditModal(true);
  };

  const handleSaveTripDetails = () => {
    if (setProfiel) {
      setProfiel((prev: any) => {
        const next: any = { ...prev };
        if (tripEditForm.bestemming.trim()) next.bestemming = tripEditForm.bestemming.trim();
        if (tripEditForm.vertrekLocatie.trim()) next.vertrekLocatie = tripEditForm.vertrekLocatie.trim();
        if (tripEditForm.startDatum) next.startDatum = tripEditForm.startDatum;
        if (tripEditForm.eindDatum) next.eindDatum = tripEditForm.eindDatum;
        if (tripEditForm.voertuigLabel.trim()) next.voertuigLabelOverride = tripEditForm.voertuigLabel.trim();
        else delete next.voertuigLabelOverride;
        // Numerieke totaalDagen opnieuw berekenen als beide datums bekend zijn
        if (next.startDatum && next.eindDatum) {
          const s = new Date(next.startDatum).getTime();
          const e = new Date(next.eindDatum).getTime();
          if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
            next.totaalNachten = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
          }
        }
        return next;
      });
    }
    setShowTripEditModal(false);
    setRouteSaved(false);
    setToast(' Reisgegevens bijgewerkt');
  };

  // Opslaan in Supabase & LocalStorage
  const handleSaveRoute = async () => {
    setSavingRoute(true);
    setRouteSaved(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const planData = {
        ...profiel,
        bestemming,
        vertrekLocatie: vertrek,
        dagPlanningsLijst: dagLijst,
        interessanteBezienswaardighedenKaart: highlightsLijst,
        checklist,
        notities: notitiesTekst,
        updated_at: new Date().toISOString(),
      };

      if (!user) {
        if (onOpenAuth) onOpenAuth();
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setToast('Route lokaal bewaard. Log in voor cloud-opslag.');
        return;
      }

      const { error } = await supabase.from('reisplannen').upsert(
        {
          user_id: user.id,
          bestemming: bestemming || 'Mijn reis',
          plan_data: planData,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setToast('Route lokaal opgeslagen (Supabase melding)');
      } else {
        try { localStorage.setItem('roadxplorer_rex_reisplan', JSON.stringify(planData)); } catch {}
        setRouteSaved(true);
        setToast('Route opgeslagen in Supabase ✓');
      }
    } catch (e: any) {
      setToast('Route lokaal bewaard');
    } finally {
      setSavingRoute(false);
    }
  };

  // PDF Exporteren
  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const el = document.getElementById('pdf-export-area');
      if (!el) return;
      await html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: `Reisplan-${bestemming.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reis'}.pdf`,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, scrollY: 0, backgroundColor: '#F4F6F7' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(el)
        .save();
      setToast('PDF succesvol gedownload');
    } catch (e: any) {
      setToast(`PDF export mislukt: ${e?.message || 'fout'}`);
    } finally {
      setExportingPdf(false);
    }
  };

  // Delen
  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: `Mijn reis naar ${bestemming}`, text: 'Bekijk mijn camperreisplanning', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setToast('Link gekopieerd naar klembord!');
      } else {
        window.print();
      }
    } catch {}
  };

  // Gefilterde highlights voor de explorer
  const gefilterdeHighlights = useMemo(() => {
    return highlightsLijst.filter((hl) => {
      const naamLower = (hl.naam || '').toLowerCase();
      const catLower = (hl.categorie || '').toLowerCase();
      const regioLower = (hl.regio || '').toLowerCase();
      const matchesSearch =
        !highlightSearchQuery ||
        naamLower.includes(highlightSearchQuery.toLowerCase()) ||
        catLower.includes(highlightSearchQuery.toLowerCase()) ||
        regioLower.includes(highlightSearchQuery.toLowerCase());

      const matchesCat =
        highlightFilter === 'Alle' ||
        catLower.includes(highlightFilter.toLowerCase()) ||
        (highlightFilter === 'Waterval' && catLower.includes('waterval')) ||
        (highlightFilter === 'Uitzicht' && (catLower.includes('uitzicht') || catLower.includes('panorama'))) ||
        (highlightFilter === 'Wandeling' && catLower.includes('wandel')) ||
        (highlightFilter === 'Cultuur' && (catLower.includes('cultuur') || catLower.includes('historie')));

      const isPlanned = highlightsPlanningStatus[naamLower.trim()] !== undefined;
      const matchesStatus =
        highlightStatusFilter === 'alle' ||
        (highlightStatusFilter === 'beschikbaar' && !isPlanned) ||
        (highlightStatusFilter === 'in_route' && isPlanned);

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [highlightsLijst, highlightFilter, highlightStatusFilter, highlightSearchQuery, highlightsPlanningStatus]);

  const activeDay = dagLijst[activeDayIdx] || dagLijst[0];

  // Geen echte AI-planning (nog) beschikbaar → laadscherm. We tonen nooit vaste
  // voorbeelddata; ReX blijft op de achtergrond genereren tot er echte output is.
  if (dagLijst.length === 0) {
    return (
      <div className="w-full max-w-2xl mx-auto mt-10 px-4" id="pdf-export-area">
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm p-8 sm:p-10 flex flex-col items-center text-center space-y-5">
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-[#E6F3F5] border border-teal-200/80 flex items-center justify-center overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=160&q=80"
                alt="ReX"
                className="w-full h-full object-cover mix-blend-multiply opacity-80"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center shadow-md">
              <Loader2 className="w-4 h-4 animate-spin" />
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#0B2735]">
              ReX is je reis{bestemming && bestemming !== 'Nog te kiezen' ? ` naar ${bestemming}` : ''} aan het plannen
            </h2>
            <p className="text-sm text-gray-500 font-medium max-w-md mx-auto">
              De AI stelt je dag-tot-dag route, campings en bezienswaardigheden samen.
              Soms duurt dit even — we blijven het automatisch opnieuw proberen tot je planning klaar is.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold text-[#0B7A7B] bg-[#EBF5F6] border border-teal-200 px-4 py-2 rounded-full">
            <span className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A7B] animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A7B] animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A7B] animate-bounce" style={{ animationDelay: '300ms' }} />
            </span>
            <span>{planPoging > 0 ? `Opnieuw proberen… (poging ${planPoging})` : 'Verbinden met ReX…'}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4" id="pdf-export-area">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap');
        .font-script { font-family: 'Caveat', cursive; }
      `}</style>

      {/* TOAST MELDING */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0E2931] text-white font-bold px-4 py-2.5 rounded-2xl shadow-2xl text-xs flex items-center gap-2 border border-teal-500/30 animate-bounce">
          <Check className="w-4 h-4 text-teal-400" /> {toast}
        </div>
      )}

      {/* NOTIFICATIEBALK WANNEER ER RECENT BEZIENSWAARDIGHEDEN ZIJN TOEGEVOEGD */}
      {recenteToegevoegdeHighlights.length > 0 && (
        <div className="bg-gradient-to-r from-teal-900 via-[#0B7A7B] to-emerald-800 text-white p-3.5 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-3 border border-teal-400/30 animate-fadeIn">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </span>
            <div>
              <p className="font-extrabold text-sm leading-tight">
                {recenteToegevoegdeHighlights.length === 1
                  ? `Nieuwe bezienswaardigheid "${recenteToegevoegdeHighlights[0].naam}" toegevoegd!`
                  : `${recenteToegevoegdeHighlights.length} nieuwe bezienswaardigheden toegevoegd!`}
              </p>
              <p className="text-[11px] text-teal-100">
                Wil je dat ReX de camperroute, reistijden en etappes direct logisch herstructureert?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleHerberekenRouteAI}
              disabled={aiRecalculatingRoute}
              className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {aiRecalculatingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>{aiRecalculatingRoute ? 'ReX optimaliseert...' : '⚡ Herbereken route'}</span>
            </button>
            <button
              type="button"
              onClick={genereerVolledigeDagPlanning}
              disabled={aiLoadingHighlights || aiRecalculatingRoute}
              className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Volledige planning herberekenen</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRouteModal(true)}
              className="bg-white/15 hover:bg-white/25 text-white font-bold text-xs px-3 py-2 rounded-xl border border-white/20 transition cursor-pointer"
            >
              Handmatig bewerken
            </button>
            <button
              type="button"
              onClick={() => setRecenteToegevoegdeHighlights([])}
              className="text-white/60 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. HERO HEADER BANNER CONFORM DESIGN */}
      <div className="relative rounded-3xl overflow-hidden shadow-sm min-h-[220px] sm:min-h-[250px] flex flex-col justify-between p-6 sm:p-8 text-white select-none border border-black/10">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: `url('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80')`,
            backgroundPosition: 'center 42%'
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/35 to-black/30" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-script text-2xl text-teal-200 block drop-shadow-sm leading-none">Mijn.</span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight drop-shadow-md">Mijn Reis</h1>
            <p className="text-sm sm:text-base font-bold text-white/95 drop-shadow-sm pt-0.5">
              Alles op één plek. Van droom tot avontuur.
            </p>
            <p className="text-xs text-white/80 max-w-xl drop-shadow-sm">
              Hier vind je al je plannen, boekingen en inspiratie voor een onvergetelijke reis.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5">
            <div className="text-right hidden sm:block">
              <p className="font-script text-xl text-white/95 leading-tight drop-shadow-md">
                Nieuwe wegen<br />Grotere verhalen ♡
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={openTripEditModal}
                className="bg-white/20 hover:bg-white/35 text-white font-black text-xs px-3.5 py-2 rounded-xl backdrop-blur-md border border-white/30 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                title="Reis aanpassen (bestemming, datums, voertuig)"
              >
                <Edit3 className="w-3.5 h-3.5 text-teal-200" />
                <span>Reis bewerken</span>
              </button>
              <button
                type="button"
                onClick={handleStartChatWizard}
                className="bg-white/20 hover:bg-white/35 text-white font-black text-xs px-3.5 py-2 rounded-xl backdrop-blur-md border border-white/30 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                title="Open ReX AI ChatWizard"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
                <span>ReX ChatWizard</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="bg-black/40 hover:bg-black/60 text-white font-bold text-xs px-3.5 py-2 rounded-xl backdrop-blur-md border border-white/20 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Reis delen &rarr;</span>
              </button>
              <button
                type="button"
                onClick={handleSaveRoute}
                disabled={savingRoute}
                className={`text-xs font-bold px-3 py-2 rounded-xl backdrop-blur-md border border-white/20 transition flex items-center gap-1.5 shadow-sm cursor-pointer ${
                  routeSaved ? 'bg-emerald-600/80 text-white' : 'bg-black/40 hover:bg-black/60 text-white'
                }`}
                title="Opslaan in Supabase"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{savingRoute ? 'Opslaan...' : routeSaved ? 'Opgeslagen' : 'Opslaan'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3 py-2 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                title="Exporteer als PDF"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{exportingPdf ? '...' : 'PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* WEERWIDGET - LIVE WEER + 15-DAAGSE VOORSPELLING */}
      <div className="w-full">
        <WeatherWidget
          landen={profiel?.multiCountryLijst?.length ? profiel.multiCountryLijst : [bestemming]}
          useGpsFallback={!profiel?.multiCountryLijst?.length}
        />
      </div>

      {/* 2. SUMMARY STRIP (5 CARDS CONFORM HET DESIGN) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Card 1: Reis naar */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=240&q=80"
            alt={bestemming}
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Reis naar</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{bestemming}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">{startDatum} - {eindDatum}</p>
            <p className="text-[11px] text-gray-400 font-medium">{totaalDagen ? `${totaalDagen} dagen` : 'Duur nog te bepalen'}</p>
          </div>
        </div>

        {/* Card 2: Voertuig */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=240&q=80"
            alt={voertuigNaam}
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Voertuig</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{voertuigNaam}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Van {startDatum} - {eindDatum.split(' ')[0]}</p>
            <button
              type="button"
              onClick={() => setShowVoertuigModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk voertuig &rarr;
            </button>
          </div>
        </div>

        {/* Card 3: Campings */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=240&q=80"
            alt="Campings"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Campings</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{campingsCount} campings</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Geselecteerd</p>
            <button
              type="button"
              onClick={() => setShowCampingsModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk campings &rarr;
            </button>
          </div>
        </div>

        {/* Card 4: Uitrusting */}
        <div className="bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <img
            src="https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=240&q=80"
            alt="Uitrusting"
            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Uitrusting</p>
            <h3 className="font-extrabold text-sm text-[#0B2735] truncate">{uitrustingNaam}</h3>
            <p className="text-[11px] text-gray-500 font-medium leading-tight">Gereserveerd</p>
            <button
              type="button"
              onClick={() => setShowUitrustingModal(true)}
              className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
            >
              Bekijk uitrusting &rarr;
            </button>
          </div>
        </div>

        {/* Card 5: Reis gereed */}
        <div className="bg-white p-3 rounded-2xl border border-gray-200/90 shadow-xs flex items-center gap-3">
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-gray-150"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-teal-600 transition-all duration-700 ease-out"
                strokeDasharray={`${progressPercent}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute text-xs font-black text-[#0B2735]">{progressPercent}%</span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#0B2735] leading-tight">Reis gereed</p>
            <div className="space-y-0.5 text-[10px] text-gray-600 mt-1">
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Voertuig geregeld
              </p>
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Route gepland
              </p>
              <p className="flex items-center gap-1 text-emerald-700 font-semibold truncate">
                <Check className="w-3 h-3 shrink-0" /> Campings geselecteerd
              </p>
              {openActionPoints > 0 ? (
                <p className="flex items-center gap-1 text-gray-400 font-medium truncate">
                  <span className="w-2.5 h-2.5 rounded-full border border-gray-400 shrink-0 inline-block" />
                  Nog {openActionPoints} actiepunten
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setShowChecklistModal(true)}
              className="text-[10px] font-bold text-gray-700 hover:text-[#0B7A7B] border border-gray-200 rounded-lg px-2 py-0.5 mt-1 transition cursor-pointer flex items-center gap-0.5"
            >
              Bekijk checklist &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* 3. MAIN MIDDLE CONTENT: 3 COLUMNS CONFORM DESIGN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        
        {/* LINKER KOLOM: DAGPLANNING TIMELINE */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-sm text-[#0B2735]">Dagplanning</h3>
                <p className="text-[10px] text-gray-400">{dagLijst.length} etappes</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRouteModal(true)}
                  className="text-[11px] font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition"
                  title="Route bewerken of optimaliseren"
                >
                  <ArrowUpDown className="w-3 h-3" /> Bewerk route
                </button>
                <button
                  type="button"
                  onClick={handleAddDag}
                  className="text-xs font-bold text-[#0B7A7B] hover:text-teal-800 flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Dag
                </button>
              </div>
            </div>

            {/* Timeline lijst */}
            <div className="relative pl-6 space-y-3 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-[2px] before:bg-gray-200 max-h-[580px] overflow-y-auto pr-1">
              {dagLijst.map((dag, idx) => {
                const isSelected = activeDayIdx === idx;
                const extraCount = Array.isArray(dag.extraHighlights) ? dag.extraHighlights.length : 0;
                return (
                  <div key={idx} className="relative group">
                    <div 
                      className={`absolute -left-6 top-3.5 w-3.5 h-3.5 rounded-full border-2 transition-all ${
                        isSelected 
                          ? 'bg-[#0B7A7B] border-white ring-2 ring-[#0B7A7B]' 
                          : 'bg-white border-gray-300 group-hover:border-gray-500'
                      }`}
                    />

                    <div
                      onClick={() => setActiveDayIdx(idx)}
                      className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-[#EBF5F6] border-[#A2D0D8] shadow-xs'
                          : 'bg-white hover:bg-gray-50/80 border-gray-150'
                      }`}
                    >
                      <img
                        src={dag.foto || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80'}
                        alt={dag.titel}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-black/5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[11px] font-extrabold text-[#0B2735]">
                            {dag.dagNr || `Dag ${idx + 1}`}
                          </p>
                          <span className="text-[10px] text-gray-400 font-medium">{dag.datum}</span>
                        </div>
                        <p className="font-extrabold text-xs text-[#0B2735] truncate leading-snug">
                          {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-gray-500 font-medium truncate mt-0.5">
                          <span>{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0}u</span>
                          {extraCount > 0 && (
                            <span className="bg-amber-100 text-amber-900 font-bold px-1.5 py-0.2 rounded-full text-[9px]">
                              ★ {extraCount}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDayEditModal(idx);
                        }}
                        className="p-1 text-gray-400 hover:text-[#0B7A7B] transition cursor-pointer print:hidden"
                        title="Bewerk dag"
                        data-html2canvas-ignore="true"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-gray-150 mt-4 space-y-2 print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowRouteModal(true)}
                className="w-full bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs py-2 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Route bewerken na toevoegen</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(true)}
                className="w-full bg-[#0E2931] hover:bg-[#0B7A7B] text-white font-extrabold text-xs py-2 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Volledige dagplanning</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* MIDDELSTE KOLOM: INTERACTIEVE KAART */}
        <div className="lg:col-span-6 space-y-3">
          <InteractieveKaart
            vertrek={vertrek}
            bestemming={bestemming}
            dagLijst={dagLijst}
            bezienswaardigheden={highlightsLijst}
            onAddHighlight={addHighlightToDag}
            variant="dashboard"
            landen={profiel?.multiCountryLijst || []}
          />

          {/* ONDER DE KAART: SNELLE BALK VOOR BEZIENSWAARDIGHEDEN OP BESTEMMING */}
          <div className="bg-white rounded-2xl border border-gray-200/90 shadow-xs p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 font-bold">
                ★
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#0B2735]">
                  {highlightsLijst.length} bezienswaardigheden
                  {profiel?.multiCountryLijst?.length ? ` in ${profiel.multiCountryLijst.join(', ')}` : ` in ${bestemming}`}
                </p>
                <p className="text-[11px] text-gray-500">
                  Bekijk ook niet-geplande highlights en voeg ze toe met één klik.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={fetchAIHighlights}
                disabled={aiLoadingHighlights}
                className="bg-[#EBF5F6] hover:bg-teal-100 text-[#0B7A7B] font-extrabold text-xs px-3 py-1.5 rounded-xl border border-teal-200 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag AI meer'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(true)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              >
                <span>Bekijk alle ({highlightsLijst.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RECHTER KOLOM: REX + WEER + NOTITIES */}
        <div className="lg:col-span-3 space-y-3">
          
          {/* Card 1: ReX (AI Travel Assistant) */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E6F3F5] border border-teal-200/80 flex items-center justify-center shrink-0 shadow-xs overflow-hidden relative">
                <img
                  src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80"
                  alt="ReX"
                  className="w-full h-full object-cover mix-blend-multiply opacity-80"
                  onError={(e) => { (e.target as any).style.display = 'none'; }}
                />
                <Bot className="w-6 h-6 text-[#0B7A7B] absolute" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-[#0B2735]">ReX</h4>
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 font-medium">Jouw AI Reisassistent</p>
              </div>
            </div>

            <div className="bg-[#F8FAFB] border border-gray-200/80 rounded-2xl p-3 text-xs text-[#0B2735] leading-relaxed relative">
              <p className="font-bold text-[#0B2735]">Hoi {profiel.username || 'Familie'}! ✌️</p>
              <p className="mt-0.5 text-gray-700">Jullie reis ziet er geweldig uit!</p>
              <p className="mt-1 text-gray-500 text-[11px]">
                {recenteToegevoegdeHighlights.length > 0
                  ? `Je hebt ${recenteToegevoegdeHighlights.length} bezienswaardigheden toegevoegd. Klik op 'Pas route aan' om ze optimaal in te passen!`
                  : 'Wil je nog iets aanpassen of heb je tips nodig voor leuke stops met de kinderen?'}
              </p>
            </div>

            {/* Directe knop naar ReX ChatWizard */}
            <button
              type="button"
              onClick={handleStartChatWizard}
              className="w-full bg-gradient-to-r from-[#0B7A7B] to-[#0B2735] hover:opacity-95 text-white font-extrabold text-xs py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer print:hidden"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D6A23A]" />
              <span>💬 Open / Start ReX ChatWizard</span>
            </button>

            {/* 4 Actieknoppen in 2x2 grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-extrabold print:hidden" data-html2canvas-ignore="true">
              <button
                type="button"
                onClick={() => setShowRouteModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>🔀 Pas route aan</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHighlightModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>💡 Alle highlights ({highlightsLijst.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCampingsModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>⛺ Zoek campings</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(true)}
                className="bg-white hover:bg-[#F0F7F8] text-[#0B2735] border border-gray-200 hover:border-[#0B7A7B] p-2 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs text-center cursor-pointer"
              >
                <span>✨ Aanbevelingen</span>
              </button>
            </div>
          </div>

          {/* Card 2: Weer op je bestemming */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Weer op je bestemming</p>
                <h4 className="font-extrabold text-xs text-[#0B2735] truncate mt-0.5">
                  {activeDay.eindpunt || bestemming}
                </h4>
                
                <div className="flex items-center gap-3 mt-2">
                  <Sun className="w-8 h-8 text-amber-500 shrink-0" />
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-[#0B2735]">22°C</span>
                      <span className="text-[11px] font-bold text-gray-500">Zonnig</span>
                    </div>
                    <p className="text-[10px] font-semibold text-gray-400">↑ 24°  ↓ 14°</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWeatherModal(true)}
                  className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-0.5 mt-2 cursor-pointer print:hidden"
                  data-html2canvas-ignore="true"
                >
                  Bekijk weersverwachting &rarr;
                </button>
              </div>

              <img
                src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80"
                alt="Weer omgeving"
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-150"
              />
            </div>
          </div>

          {/* Card 3: Notities */}
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-sm text-[#0B2735]">Notities</h4>
                <p className="text-[10px] text-gray-400 font-medium">Persoonlijke notities voor je reis.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className="text-[10px] font-bold text-gray-700 hover:text-[#0B7A7B] border border-gray-200 hover:border-gray-300 rounded-lg px-2 py-1 transition cursor-pointer print:hidden"
                data-html2canvas-ignore="true"
              >
                Notitie bewerken +
              </button>
            </div>

            <div 
              onClick={() => setShowNotesModal(true)}
              className="bg-[#F8FAFB] border border-gray-150 rounded-2xl p-3 text-[11px] text-gray-700 whitespace-pre-line leading-relaxed font-medium cursor-pointer hover:bg-gray-50 transition"
              title="Klik om notities te bewerken"
            >
              {notitiesTekst}
            </div>
          </div>

        </div>
      </div>

      {/* 4. ONDERSTE SECTIE: SNELLE STATUS + CARDS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
        <div className="md:col-span-2 bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-xs space-y-2 text-[11px]">
          <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">Reis checklist</p>
          <div className="space-y-1.5 font-semibold text-gray-700">
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Paspoorten
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Route geüpload
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Campings
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Uitrusting
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Samen reizen
            </p>
            <p className="flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Camping info
            </p>
          </div>
        </div>

        <div className="md:col-span-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div 
            onClick={() => setShowVoertuigModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=400&q=80"
              alt="Mijn voertuig"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn voertuig</p>
              <p className="text-[10px] text-gray-500 truncate">{voertuigNaam}</p>
              <p className="text-[9px] text-gray-400">{startDatum} - {eindDatum.split(' ')[0]}</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          <div 
            onClick={() => setShowCampingsModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=400&q=80"
              alt="Mijn campings"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn campings ({campingsCount})</p>
              <p className="text-[10px] text-gray-500 truncate">Bekijk en beheer</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          <div 
            onClick={() => setShowUitrustingModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=400&q=80"
              alt="Mijn uitrusting"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn uitrusting</p>
              <p className="text-[10px] text-gray-500 truncate">{uitrustingNaam}</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          <div 
            onClick={() => setShowBoekingenModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?auto=format&fit=crop&w=400&q=80"
              alt="Mijn boekingen"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn boekingen</p>
              <p className="text-[10px] text-gray-500 truncate">Alles op een rij</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          <div 
            onClick={() => setShowVerhaalModal(true)}
            className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden flex flex-col justify-between p-2.5 hover:shadow-md transition cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80"
              alt="Mijn reisverhaal"
              className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-[1.02] transition"
            />
            <div>
              <p className="font-extrabold text-xs text-[#0B2735] truncate">Mijn reisverhaal</p>
              <p className="text-[10px] text-gray-500 truncate">Documenteer je reis</p>
            </div>
            <div className="flex justify-end pt-1">
              <span className="text-[#0B7A7B] text-xs font-bold">&rarr;</span>
            </div>
          </div>

          <div 
            className="relative rounded-2xl overflow-hidden shadow-xs border border-black/10 flex flex-col justify-between p-3 text-white select-none group"
            style={{ 
              backgroundImage: `url('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
            <div className="relative z-10 space-y-0.5">
              <p className="font-script text-base text-white/95 leading-tight drop-shadow-sm">
                Elke kilometer<br />een herinnering ♡
              </p>
            </div>
            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={() => setShowVerhaalModal(true)}
                className="w-full bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-extrabold text-[10px] py-1.5 px-2 rounded-lg shadow-sm transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Start reisverhaal</span>
                <span>&rarr;</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* ============================================================== */}
      {/* MODAL: ALLE BEZIENSWAARDIGHEDEN OP BESTEMMING (EXPLORER)       */}
      {/* ============================================================== */}
      {showHighlightModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-4xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">
                  Bestemmingsgids • {bestemming}
                </p>
                <h3 className="text-xl font-black">
                  Alle bezienswaardigheden ({highlightsLijst.length})
                </h3>
                <p className="text-xs text-gray-300">
                  Selecteer highlights om direct toe te voegen aan je etappes, ook als ze nog niet in de dagplanning zitten.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchAIHighlights}
                  disabled={aiLoadingHighlights}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  title="Laat AI nog meer bezienswaardigheden zoeken"
                >
                  {aiLoadingHighlights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                  <span>{aiLoadingHighlights ? 'ReX zoekt...' : 'Vraag AI meer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHighlightModal(false)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Filter- en zoekbalk */}
            <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    value={highlightSearchQuery}
                    onChange={(e) => setHighlightSearchQuery(e.target.value)}
                    placeholder={`Zoek in alle ${highlightsLijst.length} bezienswaardigheden of regio's...`}
                    className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
                  />
                  {highlightSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setHighlightSearchQuery('')}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-black"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status selector (Alles, Beschikbaar, Al in route) */}
                <div className="flex items-center bg-white border border-gray-200 p-1 rounded-xl text-xs font-bold text-gray-700">
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('alle')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'alle' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    Alle ({highlightsLijst.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('beschikbaar')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'beschikbaar' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ★ Nog niet in route
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighlightStatusFilter('in_route')}
                    className={`px-3 py-1 rounded-lg transition ${
                      highlightStatusFilter === 'in_route' ? 'bg-[#0B7A7B] text-white' : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    ✓ Al in route
                  </button>
                </div>
              </div>

              {/* Categorie chips */}
              <div className="flex flex-wrap gap-1.5">
                {['Alle', 'Natuur', 'Waterval', 'Uitzicht', 'Wandeling', 'Cultuur', 'Fjord'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHighlightFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      highlightFilter === cat
                        ? 'bg-[#0E2931] text-white border-[#0E2931]'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Lijst met bezienswaardigheden */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {gefilterdeHighlights.length === 0 ? (
                <div className="text-center py-12 text-gray-500 space-y-2">
                  <p className="font-bold text-sm">Geen bezienswaardigheden gevonden voor deze filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setHighlightFilter('Alle');
                      setHighlightStatusFilter('alle');
                      setHighlightSearchQuery('');
                    }}
                    className="text-xs font-bold text-[#0B7A7B] underline cursor-pointer"
                  >
                    Wis filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {gefilterdeHighlights.map((hl, idx) => {
                    const naamKey = (hl.naam || '').toLowerCase().trim();
                    const plannedDayIdx = highlightsPlanningStatus[naamKey];
                    const isPlanned = plannedDayIdx !== undefined;
                    const realIndex = highlightsLijst.indexOf(hl);

                    return (
                      <div
                        key={hl.id || idx}
                        className={`border rounded-2xl p-3.5 flex gap-3.5 bg-white shadow-2xs transition-all ${
                          isPlanned ? 'border-emerald-300 bg-emerald-50/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <img
                          src={hl.foto || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80'}
                          alt={hl.naam}
                          className="w-24 h-24 rounded-xl object-cover shrink-0 border border-black/5"
                        />
                        <div className="min-w-0 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider">
                                {hl.categorie}
                              </span>
                              {isPlanned ? (
                                <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                  <Check className="w-3 h-3" /> In {dagLijst[plannedDayIdx]?.dagNr || `Dag ${plannedDayIdx + 1}`}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                                  ★ Beschikbaar
                                </span>
                              )}
                            </div>
                            <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{hl.naam}</h4>
                            <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5 leading-snug">
                              {hl.beschrijving}
                            </p>
                            {hl.regio && (
                              <p className="text-[10px] text-gray-400 font-semibold mt-0.5 flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" /> {hl.regio}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 pt-2 border-t border-gray-100 mt-2">
                            <select
                              id={`sel-hl-modal-${idx}`}
                              defaultValue={plannedDayIdx ?? activeDayIdx}
                              className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-[#0B2735] flex-1 outline-none"
                            >
                              {dagLijst.map((d, i) => (
                                <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}: {d.titel}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const sel = document.getElementById(`sel-hl-modal-${idx}`) as HTMLSelectElement;
                                const targetDay = sel ? Number(sel.value) : activeDayIdx;
                                addHighlightToDag(targetDay, hl);
                              }}
                              className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shadow-xs"
                            >
                              {isPlanned ? 'Verplaats' : '+ Voeg toe'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openHighlightEdit(realIndex)}
                              className="p-1.5 text-gray-400 hover:text-[#0B7A7B] border border-gray-200 rounded-lg"
                              title="Bewerk bezienswaardigheid"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHighlight(realIndex)}
                              className="p-1.5 text-gray-400 hover:text-rose-600 border border-gray-200 rounded-lg"
                              title="Verwijder bezienswaardigheid"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hl.naam + ' ' + bestemming)}`, '_blank')}
                              className="p-1.5 text-gray-400 hover:text-black border border-gray-200 rounded-lg"
                              title="Bekijk in Google Maps"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Formulier om een eigen bezienswaardigheid aan te maken */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 space-y-2 mt-4">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een eigen stop of bezienswaardigheid toevoegen</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={customHighlight.naam}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, naam: e.target.value }))}
                    placeholder="Naam (bijv. Camping Fjordzicht / Waterval)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={customHighlight.categorie}
                    onChange={(e) => setCustomHighlight((p) => ({ ...p, categorie: e.target.value }))}
                    placeholder="Categorie (bijv. Uitzichtpunt / Wandeling)"
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  value={customHighlight.beschrijving}
                  onChange={(e) => setCustomHighlight((p) => ({ ...p, beschrijving: e.target.value }))}
                  placeholder="Korte omschrijving of tips voor onderweg"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={customHighlightDag}
                    onChange={(e) => setCustomHighlightDag(Number(e.target.value))}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    {dagLijst.map((d, i) => (
                      <option key={i} value={i}>{d.dagNr || `Dag ${i + 1}`}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomHighlight}
                    disabled={!customHighlight.naam.trim()}
                    className="bg-[#0B7A7B] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Toevoegen aan planning
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowHighlightModal(false);
                  setShowRouteModal(true);
                }}
                className="bg-[#0E2931] hover:bg-[#0B7A7B] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ga naar Route Bewerken & Optimaliseren &rarr;</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHighlightModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BEZIENSWAARDIGHEID BEWERKEN                            */}
      {/* ============================================================== */}
      {showHighlightEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Bezienswaardigheid</p>
                <h3 className="text-lg font-black">Bezienswaardigheid bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Naam</label>
                <input
                  value={highlightEditForm.naam}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, naam: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Categorie</label>
                <input
                  value={highlightEditForm.categorie}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, categorie: e.target.value }))}
                  placeholder="bijv. Natuur, Uitzichtpunt, Waterval"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Regio</label>
                <input
                  value={highlightEditForm.regio}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, regio: e.target.value }))}
                  placeholder="bijv. Vestland"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={3}
                  value={highlightEditForm.beschrijving}
                  onChange={(e) => setHighlightEditForm((p) => ({ ...p, beschrijving: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHighlightEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveHighlightEdit}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ROUTE BEWERKEN & HERBEREKENEN NA TOEVOEGEN VAN STOPS   */}
      {/* ============================================================== */}
      {showRouteModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-3xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" /> Route-Architect
                </p>
                <h3 className="text-xl font-black">Route bewerken & herindelen</h3>
                <p className="text-xs text-gray-300">
                  Herbereken de camperroute na het toevoegen van nieuwe bezienswaardigheden.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRouteModal(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* ReX AI Optimalisatiekaart */}
              <div className="bg-gradient-to-r from-[#0E2931] to-[#0B7A7B] text-white rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center font-bold">
                        <Bot className="w-4 h-4 text-amber-300" />
                      </span>
                      <h4 className="font-extrabold text-sm">Automatische route-optimalisatie door ReX AI</h4>
                    </div>
                    <p className="text-xs text-teal-100 max-w-xl">
                      ReX analyseert de geografische ligging van alle gekozen bezienswaardigheden, deelt ze in op de meest logische dagen in en herberekent reële afstanden en rijtijden.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleHerberekenRouteAI}
                    disabled={aiRecalculatingRoute}
                    className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {aiRecalculatingRoute ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{aiRecalculatingRoute ? 'Bezig met herberekenen...' : '⚡ Laat ReX herberekenen'}</span>
                  </button>
                </div>

                {routeToelichting && (
                  <div className="bg-white/15 backdrop-blur-md rounded-xl p-3 text-xs text-white border border-white/20">
                    <p className="font-bold text-amber-300 mb-0.5">Laatste advies van ReX:</p>
                    <p className="leading-relaxed">{routeToelichting}</p>
                  </div>
                )}
              </div>

              {/* Handmatig etappes beheren */}
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="font-extrabold text-xs text-[#0B2735] uppercase tracking-wider">
                    Huidige etappes ({dagLijst.length} dagen)
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddDag}
                    className="text-xs font-bold text-[#0B7A7B] hover:text-teal-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Extra dag toevoegen
                  </button>
                </div>

                <div className="space-y-2.5">
                  {dagLijst.map((dag, i) => {
                    const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                    return (
                      <div key={i} className="border border-gray-200 rounded-2xl p-3.5 bg-white shadow-2xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-[#0B7A7B] bg-teal-50 px-2 py-0.5 rounded-md">
                              {dag.dagNr || `Dag ${i + 1}`}
                            </span>
                            <h5 className="font-extrabold text-xs text-[#0B2735]">
                              {dag.titel || `${dag.startpunt} → ${dag.eindpunt}`}
                            </h5>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span className="text-gray-400">{dag.rijAfstandKm || 0} km • ± {dag.rijUren || 0} uur</span>
                            <button
                              type="button"
                              onClick={() => setShowDayEditModal(i)}
                              className="text-[#0B7A7B] hover:underline"
                            >
                              Bewerk
                            </button>
                          </div>
                        </div>

                        {/* Bezienswaardigheden op deze dag */}
                        <div className="bg-gray-50 rounded-xl p-2.5 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold text-gray-500 uppercase">
                              Bezienswaardigheden op deze dag ({extra.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setShowRouteModal(false);
                                setShowHighlightModal(true);
                              }}
                              className="text-[10px] font-bold text-[#0B7A7B] hover:underline"
                            >
                              + Highlight toevoegen
                            </button>
                          </div>

                          {extra.length === 0 ? (
                            <p className="text-[11px] text-gray-400 italic">Geen extra highlights op deze dag.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {extra.map((h: any, hi: number) => (
                                <span
                                  key={hi}
                                  className="inline-flex items-center gap-1.5 bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-lg text-[11px] font-bold"
                                >
                                  <span>★ {h.naam || h.titel}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeHighlightFromDag(i, hi)}
                                    className="text-gray-400 hover:text-rose-600"
                                    title="Verwijder van deze dag"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row gap-3 justify-between items-center shrink-0">
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:auto">
                <button
                  type="button"
                  onClick={handleHerberekenRouteAI}
                  disabled={aiRecalculatingRoute}
                  className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Route herberekenen met ReX</span>
                </button>
                <button
                  type="button"
                  onClick={genereerVolledigeDagPlanning}
                  disabled={aiLoadingHighlights || aiRecalculatingRoute}
                  className="bg-[#0B2735] hover:bg-[#0B4455] text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <Loader2 className="w-3.5 h-3.5" />
                  <span>Volledige planning herberekenen</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRouteModal(false);
                  setToast('Route-aanpassingen opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VOLLEDIGE DAGPLANNING OVERZICHT (MET PDF & PRINT)       */}
      {/* ============================================================== */}
      {showFullPlanning && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-5xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A] flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" /> Volledige reisplanning
                </p>
                <h3 className="text-xl font-black">{bestemming}</h3>
                <p className="text-xs text-gray-300">{dagLijst.length} dagen • {startDatum} - {eindDatum}</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowFullPlanning(false)} 
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {dagLijst.map((dag, i) => {
                const camping = dag.acsiCamping || dag.camping;
                const extra = Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [];
                return (
                  <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="bg-[#0F2A33] text-white p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-sm">{dag.dagNr || `Dag ${i + 1}`} - {dag.titel || 'Etappe'}</h4>
                        <p className="text-xs text-teal-200">{dag.startpunt || '-'} &rarr; {dag.eindpunt || '-'} {dag.datum ? `• ${dag.datum}` : ''}</p>
                      </div>
                      <span className="text-xs font-bold bg-white/10 px-2.5 py-1 rounded-full whitespace-nowrap">
                        {dag.rijAfstandKm || 0} km • {dag.rijUren || 0} uur
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5 text-xs text-[#0B2735]">
                      {dag.beschrijving ? <p className="bg-gray-50 border border-gray-150 rounded-xl p-3 leading-relaxed">{dag.beschrijving}</p> : null}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-[#F0F7F7] border border-[#0B7A7B]/20 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-[#0B7A7B] mb-1">Ochtend</p>
                          <p>{dag.ochtendActiviteit || '-'}</p>
                        </div>
                        <div className="bg-[#FFF8E8] border border-amber-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-1">Middag / Avond</p>
                          <p>{dag.middagActiviteit || '-'}</p>
                        </div>
                      </div>
                      {camping?.naam ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          <p className="text-[10px] font-extrabold uppercase text-emerald-900 mb-0.5 flex items-center gap-1">
                            <Tent className="w-3.5 h-3.5 text-emerald-700" /> Overnachting & Camping
                          </p>
                          <p className="font-bold text-emerald-950">{camping.naam}</p>
                          {camping.kenmerk && <p className="text-emerald-700 text-[11px]">{camping.kenmerk}</p>}
                        </div>
                      ) : null}
                      {extra.length > 0 && (
                        <div className="bg-white border border-amber-200/50 rounded-xl p-3 shadow-sm">
                          <p className="text-[10px] font-extrabold uppercase text-amber-800 mb-2 flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 text-amber-500" /> Bezienswaardigheden op deze dag ({extra.length})
                          </p>
                          <ul className="space-y-2">
                            {extra.map((h: any, hi: number) => {
                              const wandelDuur = dag.wandeling?.duur;
                              const highlightTijd = h.tijdsduur || (wandelDuur ? `± ${wandelDuur}` : '± 1-2 uur');
                              return (
                                <li key={hi} className="flex items-start gap-1.5 bg-gray-50 border border-gray-150 rounded-lg p-2">
                                  {h.foto && (
                                    <img
                                      src={h.foto}
                                      alt={h.naam || h.titel}
                                      className="w-7 h-7 rounded-lg object-cover shrink-0 border border-gray-200"
                                      onError={(e) => { (e.target as any).src = '/homepage background.webp'; }}
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 mb-0.5">
                                      <span className="font-bold text-xs text-[#0B2735]">{h.naam || h.titel}</span>
                                      <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-full">⏱️ {highlightTijd}</span>
                                    </div>
                                    {h.beschrijving && <span className="text-[9px] text-gray-600 leading-relaxed block mb-1">• {h.beschrijving}</span>}
                                    <span className="text-[8px] text-gray-400 italic block">{h.categorie || 'Bezienswaardigheid'}</span>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="bg-[#D6A23A] hover:bg-[#c2902e] text-[#0B2735] text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <DownloadIcon className="w-4 h-4" /> {exportingPdf ? 'PDF Genereren...' : 'Exporteer als PDF'}
              </button>
              <button
                type="button"
                onClick={() => setShowFullPlanning(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-300 cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BEWERK SPECIFIEKE DAG                                   */}
      {/* ============================================================== */}
      {showDayEditModal !== null && dagLijst[showDayEditModal] && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Etappe bewerken</p>
                <h3 className="text-lg font-black">{dagLijst[showDayEditModal]?.dagNr} - {dagLijst[showDayEditModal]?.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDayEditModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Label</label>
                  <input
                    value={dagLijst[showDayEditModal]?.dagNr || ''}
                    onChange={(e) => updateDag(showDayEditModal, { dagNr: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Datum</label>
                  <input
                    value={dagLijst[showDayEditModal]?.datum || ''}
                    onChange={(e) => updateDag(showDayEditModal, { datum: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                    placeholder="bijv. za 16 aug"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Titel van de etappe</label>
                <input
                  value={dagLijst[showDayEditModal]?.titel || ''}
                  onChange={(e) => updateDag(showDayEditModal, { titel: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Startpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.startpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { startpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Eindpunt</label>
                  <input
                    value={dagLijst[showDayEditModal]?.eindpunt || ''}
                    onChange={(e) => updateDag(showDayEditModal, { eindpunt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Afstand (km)</label>
                  <input
                    type="number"
                    value={dagLijst[showDayEditModal]?.rijAfstandKm || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijAfstandKm: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Rijtijd (uur)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={dagLijst[showDayEditModal]?.rijUren || 0}
                    onChange={(e) => updateDag(showDayEditModal, { rijUren: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Beschrijving</label>
                <textarea
                  rows={2}
                  value={dagLijst[showDayEditModal]?.beschrijving || ''}
                  onChange={(e) => updateDag(showDayEditModal, { beschrijving: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Ochtendactiviteit</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.ochtendActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { ochtendActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Middag / avond</label>
                  <textarea
                    rows={2}
                    value={dagLijst[showDayEditModal]?.middagActiviteit || ''}
                    onChange={(e) => updateDag(showDayEditModal, { middagActiviteit: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>

              <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-extrabold uppercase text-emerald-900 flex items-center gap-1">
                  <Tent className="w-3.5 h-3.5" /> Camping voor deze dag
                </p>
                <input
                  placeholder="Naam camping"
                  value={dagLijst[showDayEditModal]?.acsiCamping?.naam || ''}
                  onChange={(e) =>
                    updateDag(showDayEditModal, {
                      acsiCamping: {
                        ...(dagLijst[showDayEditModal]?.acsiCamping || {}),
                        naam: e.target.value,
                      },
                    })
                  }
                  className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <button
                type="button"
                onClick={() => handleRemoveDag(showDayEditModal)}
                disabled={dagLijst.length <= 1}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Verwijder dag
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDayEditModal(null);
                  setToast('Dagplanning bijgewerkt');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Klaar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REIS BEWERKEN (BESTEMMING, DATUMS, VOERTUIG)           */}
      {/* ============================================================== */}
      {showTripEditModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reis aanpassen</p>
                <h3 className="text-lg font-black">Reisgegevens bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Bestemming</label>
                <input
                  value={tripEditForm.bestemming}
                  onChange={(e) => setTripEditForm((p) => ({ ...p, bestemming: e.target.value }))}
                  placeholder="bijv. Noorwegen"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Vertrekpunt</label>
                <input
                  value={tripEditForm.vertrekLocatie}
                  onChange={(e) => setTripEditForm((p) => ({ ...p, vertrekLocatie: e.target.value }))}
                  placeholder="bijv. Utrecht"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Startdatum</label>
                  <input
                    type="date"
                    value={tripEditForm.startDatum}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, startDatum: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase">Einddatum</label>
                  <input
                    type="date"
                    value={tripEditForm.eindDatum}
                    onChange={(e) => setTripEditForm((p) => ({ ...p, eindDatum: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase">Voertuig (label)</label>
                <input
                  value={tripEditForm.voertuigLabel}
                  onChange={(e) => setTripEditForm((p) => ({ ...p, voertuigLabel: e.target.value }))}
                  placeholder="bijv. Volkswagen Crafter"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <p className="text-[10px] text-gray-400 mt-1">Dit is een vrije tekstweergave van je voertuig.</p>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTripEditModal(false)}
                className="bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold px-4 py-2 rounded-xl border border-gray-300 cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleSaveTripDetails}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CAMPINGS OVERZICHT & SELECTIE                          */}
      {/* ============================================================== */}
      {showCampingsModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-2xl w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ACSI & Partner campings</p>
                <h3 className="text-lg font-black">Campings op je route ({campingsCount})</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCampingsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <p className="text-xs text-gray-500">
                Kies een dag en wijs daar een camping aan toe, of voeg je eigen camping toe.
              </p>

              {/* Dag-selector */}
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Koppel camping aan dag</label>
                <select
                  value={activeDayIdx}
                  onChange={(e) => setActiveDayIdx(Number(e.target.value))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#0B2735] outline-none"
                >
                  {dagLijst.map((d, i) => (
                    <option key={i} value={i}>
                      {d.dagNr || `Dag ${i + 1}`}: {d.titel || `${d.startpunt || ''} → ${d.eindpunt || ''}`} {d.acsiCamping?.naam ? `• ${d.acsiCamping.naam}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Huidig gekozen camping voor de geselecteerde dag */}
              {dagLijst[activeDayIdx]?.acsiCamping?.naam && (
                <div className="border border-emerald-300 bg-emerald-50 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-800">Gekozen voor {dagLijst[activeDayIdx]?.dagNr}</p>
                    <p className="text-xs font-bold text-emerald-950 truncate">{dagLijst[activeDayIdx]?.acsiCamping?.naam}</p>
                    {dagLijst[activeDayIdx]?.acsiCamping?.kenmerk && (
                      <p className="text-[10px] text-emerald-700">{dagLijst[activeDayIdx]?.acsiCamping?.kenmerk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateDag(activeDayIdx, { acsiCamping: null });
                      setToast('Camping losgekoppeld van deze dag');
                    }}
                    className="text-rose-600 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Verwijder
                  </button>
                </div>
              )}

              {/* Eigen camping toevoegen */}
              <div className="bg-[#F8FAFB] border border-gray-200 rounded-2xl p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-[#0B2735]">Zelf een camping toevoegen aan {dagLijst[activeDayIdx]?.dagNr}</p>
                <input
                  id="custom-camping-naam"
                  placeholder="Naam van de camping"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <input
                  id="custom-camping-kenmerk"
                  placeholder="Kenmerk / voorzieningen (optioneel)"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-[#0B2735] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const naam = (document.getElementById('custom-camping-naam') as HTMLInputElement)?.value?.trim();
                    const kenmerk = (document.getElementById('custom-camping-kenmerk') as HTMLInputElement)?.value?.trim();
                    if (!naam) {
                      setToast('Vul een campignaam in');
                      return;
                    }
                    updateDag(activeDayIdx, { acsiCamping: { naam, kenmerk: kenmerk || 'Eigen camping', plaats: '' } });
                    (document.getElementById('custom-camping-naam') as HTMLInputElement).value = '';
                    (document.getElementById('custom-camping-kenmerk') as HTMLInputElement).value = '';
                    setToast(`"${naam}" toegevoegd aan ${dagLijst[activeDayIdx]?.dagNr}`);
                  }}
                  className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Camping toevoegen
                </button>
              </div>

              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider pt-1">Standaard ACSI-campings</p>

              <div className="space-y-2">
                {REGIO_ACSI_CAMPINGS.map((c, i) => (
                  <div key={i} className="border border-gray-200 rounded-2xl p-3 flex items-center justify-between gap-3 bg-white hover:border-[#0B7A7B] transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                        <Tent className="w-5 h-5 text-emerald-800" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-extrabold text-xs text-[#0B2735] truncate">{c.naam}</h4>
                        <p className="text-[11px] text-gray-500">{c.kenmerk}</p>
                        <p className="text-[10px] text-emerald-700 font-bold">{c.plaats}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateDag(activeDayIdx, { acsiCamping: { naam: c.naam, kenmerk: c.kenmerk, plaats: c.plaats, affiliateUrl: 'https://www.acsi.eu' } });
                        setToast(`Camping gekoppeld aan ${dagLijst[activeDayIdx]?.dagNr}`);
                      }}
                      className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer shrink-0"
                    >
                      Kies voor {dagLijst[activeDayIdx]?.dagNr || 'dag'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CHECKLIST & ACTIEPUNTEN                                 */}
      {/* ============================================================== */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisvoorbereiding</p>
                <h3 className="text-lg font-black">Checklist ({progressPercent}% gereed)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={`p-3 rounded-2xl border flex items-center gap-3 cursor-pointer transition ${
                    item.completed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    item.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-400 bg-white'
                  }`}>
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <span className={`text-xs font-bold ${item.completed ? 'text-emerald-950 line-through opacity-80' : 'text-[#0B2735]'}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowChecklistModal(false)}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: WEERSVERWACHTING                                        */}
      {/* ============================================================== */}
      {showWeatherModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Weersvoorspelling</p>
                <h3 className="text-lg font-black">{activeDay.eindpunt || bestemming}{profiel?.multiCountryLijst?.length === 1 ? ` (${profiel.multiCountryLijst[0]})` : ''}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWeatherModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="bg-[#EBF5F6] border border-teal-200 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-teal-900">Vandaag</p>
                  <p className="text-3xl font-black text-[#0B2735]">22°C</p>
                  <p className="text-xs text-teal-800 font-semibold">Zonnig met lichte bries</p>
                </div>
                <Sun className="w-12 h-12 text-amber-500 animate-spin-slow" />
              </div>

              <div className="space-y-1.5 pt-2">
                {[
                  { dag: 'Morgen', status: 'Half bewolkt', temp: '20°C', icoon: '⛅' },
                  { dag: 'Overmorgen', status: 'Zonnig', temp: '23°C', icoon: '☀️' },
                  { dag: 'Maandag', status: 'Lichte bui', temp: '18°C', icoon: '🌦️' },
                  { dag: 'Dinsdag', status: 'Helder', temp: '21°C', icoon: '☀️' },
                ].map((w, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl border border-gray-150 text-xs font-bold">
                    <span>{w.dag}</span>
                    <span className="text-gray-500 font-medium">{w.icoon} {w.status}</span>
                    <span className="text-[#0B2735]">{w.temp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: NOTITIES BEWERKEN                                       */}
      {/* ============================================================== */}
      {showNotesModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Persoonlijke notities</p>
                <h3 className="text-lg font-black">Reisnotities bewerken</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                rows={8}
                value={notitiesTekst}
                onChange={(e) => setNotitiesTekst(e.target.value)}
                placeholder="Typ hier je reisnotities..."
                className="w-full bg-[#F8FAFB] border border-gray-200 rounded-2xl p-4 text-xs font-medium text-[#0B2735] outline-none leading-relaxed resize-y focus:border-[#0B7A7B]"
              />
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowNotesModal(false);
                  setToast('Notities opgeslagen');
                }}
                className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Opslaan & Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REX AANBEVELINGEN VOOR VANDAAG                          */}
      {/* ============================================================== */}
      {showRexAanbevelingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">ReX Aanbevelingen</p>
                <h3 className="text-lg font-black">Tips voor {activeDay.dagNr}: {activeDay.titel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-gray-700">
              <div className="bg-[#E6F3F5] border border-teal-200 p-3.5 rounded-2xl space-y-1">
                <p className="font-extrabold text-[#0B7A7B] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> ReX Familie Tip
                </p>
                <p>
                  Maak onderweg een tussenstop bij het Setesdal Mineral Park! Ideaal voor kinderen om mineralen te zoeken en lekker te spelen aan het water.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735]">🧺 Lunchplek langs het water</p>
                <p className="text-gray-500">
                  Bij kilometer 65 vind je een rustige picknickplaats direct aan het Kilefjord met houten bankjes en uitzicht op de beboste heuvels.
                </p>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-[#0B2735]">⛽ Goedkoop tanken voor vertrek</p>
                <p className="text-gray-500">
                  Trek in Evje je dieseltank vol bij de Uno-X pomp, langs de bergpassen liggen de brandstofprijzen vaak aanzienlijk hoger.
                </p>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRexAanbevelingenModal(false)}
                className="bg-[#0B7A7B] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Begrepen!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VOERTUIG DETAILS                                        */}
      {/* ============================================================== */}
      {showVoertuigModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Voertuig details</p>
                <h3 className="text-lg font-black">{voertuigNaam}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoertuigModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <img
                src="https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=600&q=80"
                alt={voertuigNaam}
                className="w-full h-44 rounded-2xl object-cover"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Periode</p>
                  <p className="font-black text-[#0B2735]">{startDatum} - {eindDatum}</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Slaapplaatsen</p>
                  <p className="font-black text-[#0B2735]">4 personen (2 volw + 2 kids)</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Brandstof</p>
                  <p className="font-black text-[#0B2735]">Diesel (Euro 6)</p>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-150">
                  <p className="text-[10px] text-gray-400 font-bold uppercase">Verzekering</p>
                  <p className="font-black text-emerald-800">All-risk + Pechhulp ✓</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: UITRUSTING DETAILS                                      */}
      {/* ============================================================== */}
      {showUitrustingModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Uitrusting</p>
                <h3 className="text-lg font-black">{uitrustingNaam}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUitrustingModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <img
                src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=600&q=80"
                alt={uitrustingNaam}
                className="w-full h-40 rounded-2xl object-cover"
              />
              <p className="font-bold text-[#0B2735]">Inbegrepen in dit pakket:</p>
              <ul className="space-y-1.5 text-gray-600">
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> 4x Luxe kampeerstoelen + verstelbare tafel</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Complete kookset & servies voor 4 personen</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> CEE walstroomkabel 25m + verloopstekker</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Oprijblokken voor waterpas parkeren</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-teal-600" /> Buitenmat & sfeervolle LED-stormlamp</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: BOEKINGEN OVERZICHT                                     */}
      {/* ============================================================== */}
      {showBoekingenModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Boekingen</p>
                <h3 className="text-lg font-black">Mijn Boekingen</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBoekingenModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-2.5 text-xs">
              <div className="border border-gray-200 rounded-2xl p-3 flex justify-between items-center">
                <div>
                  <p className="font-extrabold text-[#0B2735]">Camperverhuur {voertuigNaam}</p>
                  <p className="text-gray-400 text-[10px]">Bevestigd • Ref: RX-2026-8812</p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Actief</span>
              </div>

              <div className="border border-gray-200 rounded-2xl p-3 flex justify-between items-center">
                <div>
                  <p className="font-extrabold text-[#0B2735]">Fjord Line Ferry Hirtshals &rarr; Kristiansand</p>
                  <p className="text-gray-400 text-[10px]">vr 15 aug • Overtocht 13:30</p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Gereserveerd</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REISVERHAAL & FOTO'S                                    */}
      {/* ============================================================== */}
      {showVerhaalModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-3xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-[#0E2931] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-[#D6A23A]">Reisdagboek</p>
                <h3 className="text-lg font-black">Mijn Reisverhaal</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVerhaalModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-gray-600">
                Hier kun je straks tijdens en na de reis foto’s, dagverslagen en herinneringen uploaden.
              </p>
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-6 text-center space-y-2">
                <Camera className="w-8 h-8 text-gray-400 mx-auto" />
                <p className="font-bold text-[#0B2735]">Sleep je eerste vakantiefoto&apos;s hierheen</p>
                <p className="text-[11px] text-gray-400">of klik om bestanden te selecteren</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
