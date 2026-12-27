import { Tent, Sparkles, Repeat2, Home, Building2, BedDouble, TreePine, Waves, Zap, User, Users, Gift, Ban, Gauge, Route, Compass } from 'lucide-react';
import type { AndereAccommodatieType, CampingStrategie, ReisTempo, ReisTempoToepassing } from './types';

const REISTEMPO_OPTIES: { id: ReisTempo; titel: string; beschrijving: string; Icon: typeof Gauge }[] = [
  {
    id: 'snel_op_bestemming',
    titel: 'Snel op bestemming',
    beschrijving: 'Direct naar de eerste camping/hotel/B&B binnen de max. doorreistijd; highlights alleen op de bestemming.',
    Icon: Gauge,
  },
  {
    id: 'leuke_tussenstops',
    titel: 'Leuke tussenstops',
    beschrijving: 'Max. 1 absolute highlight op de route; bezoektijd gaat af van de max. doorreistijd, daarna door naar de eerste overnachting.',
    Icon: Route,
  },
  {
    id: 'reis_is_de_vakantie',
    titel: 'De reis is de vakantie',
    beschrijving: 'Absolute highlights op de route; max. doorreistijd minus bezoektijd naar de eerste overnachting.',
    Icon: Compass,
  },
];

const REISTEMPO_TOEPASSING_OPTIES: { id: ReisTempoToepassing; label: string }[] = [
  { id: 'beide', label: 'Heen- en terugreis' },
  { id: 'heen', label: 'Alleen heenreis' },
  { id: 'terug', label: 'Alleen terugreis' },
];

const CAMPING_STRATEGIE_OPTIES: { id: CampingStrategie; titel: string; beschrijving: string; Icon: typeof Tent }[] = [
  { id: 'alles', titel: 'Alle nachten op een camping', beschrijving: 'Elke overnachtingsdag (behalve de terugreis) een camping.', Icon: Tent },
  { id: 'mix', titel: 'Evenwichtige mix van campings en andere accommodaties', beschrijving: 'ReX bepaalt de verdeling op basis van jullie route en sfeer.', Icon: Sparkles },
  { id: 'afwisselend', titel: 'Afwisselen tussen camping en andere accommodaties', beschrijving: 'Kies zelf op welke dagen jullie op een camping willen.', Icon: Repeat2 },
  { id: 'geen', titel: 'Geen campings', beschrijving: 'Geen campingovernachtingen; kies eventueel andere accommodaties.', Icon: Ban },
];

const ANDERE_ACCOMMODATIE_OPTIES: { id: AndereAccommodatieType; label: string; Icon: typeof Home }[] = [
  { id: 'hotel', label: 'Hotels', Icon: Building2 },
  { id: 'bnb', label: 'B&B', Icon: BedDouble },
  { id: 'vakantiehuis', label: 'Vakantiehuizen', Icon: Home },
];

const ANDERE_ACCOMMODATIE_LABELS: Record<AndereAccommodatieType, string> = {
  hotel: 'hotels',
  bnb: 'B&B',
  vakantiehuis: 'vakantiehuizen',
};

export const WORLD_DESTINATIONS = [
  // Europa — rijvakantie met eigen of gehuurde voertuig
  { code: 'NO', naam: 'Noorwegen', regio: 'Europa', flyDrive: false },
  { code: 'FR', naam: 'Frankrijk', regio: 'Europa', flyDrive: false },
  { code: 'IT', naam: 'Italië', regio: 'Europa', flyDrive: false },
  { code: 'ES', naam: 'Spanje', regio: 'Europa', flyDrive: false },
  { code: 'AT', naam: 'Oostenrijk', regio: 'Europa', flyDrive: false },
  { code: 'DE', naam: 'Duitsland', regio: 'Europa', flyDrive: false },
  { code: 'CH', naam: 'Zwitserland', regio: 'Europa', flyDrive: false },
  { code: 'HR', naam: 'Kroatië', regio: 'Europa', flyDrive: false },
  { code: 'SE', naam: 'Zweden', regio: 'Europa', flyDrive: false },
  { code: 'DK', naam: 'Denemarken', regio: 'Europa', flyDrive: false },
  { code: 'PT', naam: 'Portugal', regio: 'Europa', flyDrive: false },
  { code: 'BE', naam: 'België', regio: 'Europa', flyDrive: false },
  { code: 'FI', naam: 'Finland', regio: 'Europa', flyDrive: false },
  { code: 'IS', naam: 'IJsland', regio: 'Europa', flyDrive: true },
  { code: 'IE', naam: 'Ierland', regio: 'Europa', flyDrive: true },
  { code: 'PL', naam: 'Polen', regio: 'Europa', flyDrive: false },
  { code: 'CZ', naam: 'Tsjechië', regio: 'Europa', flyDrive: false },
  { code: 'HU', naam: 'Hongarije', regio: 'Europa', flyDrive: false },
  { code: 'GR', naam: 'Griekenland', regio: 'Europa', flyDrive: false },
  { code: 'TR', naam: 'Turkije', regio: 'Europa', flyDrive: false },

  // Noord-Amerika — Fly & Drive: vlieg, huur voertuig ter plekke
  { code: 'CA', naam: 'Canada', regio: 'Noord-Amerika', flyDrive: true },
  { code: 'US', naam: 'Verenigde Staten', regio: 'Noord-Amerika', flyDrive: true },

  // Zuid-Amerika — Fly & Drive
  { code: 'BR', naam: 'Brazilië', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'AR', naam: 'Argentinië', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CL', naam: 'Chili', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'PE', naam: 'Peru', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'CO', naam: 'Colombia', regio: 'Zuid-Amerika', flyDrive: true },
  { code: 'EC', naam: 'Ecuador', regio: 'Zuid-Amerika', flyDrive: true },

  // Oceanië — Fly & Drive
  { code: 'AU', naam: 'Australië', regio: 'Oceanië', flyDrive: true },
  { code: 'NZ', naam: 'Nieuw-Zeeland', regio: 'Oceanië', flyDrive: true },

  // Afrika — Fly & Drive
  { code: 'ZA', naam: 'Zuid-Afrika', regio: 'Afrika', flyDrive: true },
  { code: 'NA', naam: 'Namibië', regio: 'Afrika', flyDrive: true },
  { code: 'MA', naam: 'Marokko', regio: 'Afrika', flyDrive: true },
  { code: 'EG', naam: 'Egypte', regio: 'Afrika', flyDrive: true },
  { code: 'KE', naam: 'Kenia', regio: 'Afrika', flyDrive: true },
  { code: 'TZ', naam: 'Tanzania', regio: 'Afrika', flyDrive: true },
  { code: 'BW', naam: 'Botswana', regio: 'Afrika', flyDrive: true },
  { code: 'MW', naam: 'Malawi', regio: 'Afrika', flyDrive: true },

  // Azië — Fly & Drive
  { code: 'TH', naam: 'Thailand', regio: 'Azië', flyDrive: true },
  { code: 'JP', naam: 'Japan', regio: 'Azië', flyDrive: true },
  { code: 'IN', naam: 'India', regio: 'Azië', flyDrive: true },
  { code: 'VN', naam: 'Vietnam', regio: 'Azië', flyDrive: true },
  { code: 'ID', naam: 'Indonesië', regio: 'Azië', flyDrive: true },
  { code: 'MY', naam: 'Maleisië', regio: 'Azië', flyDrive: true },
  { code: 'LK', naam: 'Sri Lanka', regio: 'Azië', flyDrive: true },
  { code: 'NP', naam: 'Nepal', regio: 'Azië', flyDrive: true },
];

const REGIO_LABELS: Record<string, string> = {
  Europa: 'Europa',
  'Noord-Amerika': 'Noord-Amerika',
  'Zuid-Amerika': 'Zuid-Amerika',
  Oceanië: 'Oceanië',
  Afrika: 'Afrika',
  Azië: 'Azië',
};

const POPULAIRE_LANDEN = ['Noorwegen', 'Frankrijk', 'Italië', 'Spanje', 'Oostenrijk', 'Duitsland', 'Zwitserland', 'Kroatië', 'Zweden', 'Denemarken', 'Portugal', 'Canada', 'Verenigde Staten', 'Australië', 'Nieuw-Zeeland', 'Zuid-Afrika', 'Thailand', 'Japan', 'IJsland', 'Ierland'];


const SFEER_OPTIES = [
  { id: 'Natuur & rust', label: 'Natuur & rust', icoon: TreePine, desc: 'Bergen, bossen, meren en vrije natuur' },
  { id: 'Steden & cultuur', label: 'Steden & cultuur', icoon: Building2, desc: 'Historische stadjes, pleinen en musea' },
  { id: 'Kust & stranden', label: 'Kust & stranden', icoon: Waves, desc: 'Kustwegen, strandcampings en zonsondergangen' },
  { id: 'Avontuur & hikes', label: 'Avontuur & hikes', icoon: Zap, desc: 'Bergpassen, uitdagende wandelingen en outdoor' },
];

const SFEER_INTERESSE_MAP: Record<string, string[]> = {
  'Natuur & rust': ['Watervallen', 'Meren & fjorden', 'Wildlife & natuur', 'Uitzichtpunten', 'Wandelen & trails', 'Fotogenieke plekken', 'Rustdagen op camping'],
  'Steden & cultuur': ['Historische steden', 'Musea & cultuur', 'Lokaal eten & drinken', 'Fotogenieke plekken', 'Kindvriendelijke stops', 'Rustdagen op camping'],
  'Kust & stranden': ['Stranden', 'Kustdorpen & havenstadjes', 'Uitzichtpunten', 'Zonsondergangen aan zee', 'Lokaal eten & drinken', 'Fotogenieke plekken', 'Rustdagen op camping'],
  'Avontuur & hikes': ['Wandelen & trails', 'Watervallen', 'Uitzichtpunten', 'Meren & fjorden', 'Wildlife & natuur', 'Fotogenieke plekken'],
};

const SFEER_ALIASEN: Record<string, string> = {
  'natuur & rust': 'Natuur & rust',
  'steden & cultuur': 'Steden & cultuur',
  'kust & stranden': 'Kust & stranden',
  'avontuur & hikes': 'Avontuur & hikes',
};

const INTERESSE_OPTIES = [
  'Watervallen', 'Uitzichtpunten', 'Meren & fjorden', 'Wandelen & trails',
  'Historische steden', 'Musea & cultuur', 'Lokaal eten & drinken', 'Kindvriendelijke stops',
  'Wildlife & natuur', 'Stranden', 'Kustdorpen & havenstadjes', 'Zonsondergangen aan zee',
  'Rustdagen op camping', 'Fotogenieke plekken',
];

function normaliseerSfeerNaam(sfeer: string): string | null {
  const key = String(sfeer || '').trim().toLowerCase();
  return SFEER_ALIASEN[key] || null;
}

function interessesVoorSfeer(sfeer: unknown): string[] {
  const gekozen = (Array.isArray(sfeer) ? sfeer : [])
    .map((s) => normaliseerSfeerNaam(String(s)))
    .filter((s): s is string => Boolean(s));
  if (gekozen.length === 0) return INTERESSE_OPTIES;
  return [...new Set(gekozen.flatMap((s) => SFEER_INTERESSE_MAP[s] || []))];
}

const GEZELSCHAP_OPTIES = [
  { id: 'Solo', label: 'Solo', desc: 'Alleen op reis', icoon: User },
  { id: 'Stel', label: 'Stel', desc: 'Twee samen', icoon: Users },
  { id: 'Gezin', label: 'Gezin', desc: 'Met kinderen', icoon: Users },
  { id: 'Persoonlijk', label: 'Cadeau-reis', desc: 'Voor iemand anders', icoon: Gift },
];

export {
  CAMPING_STRATEGIE_OPTIES,
  ANDERE_ACCOMMODATIE_OPTIES,
  ANDERE_ACCOMMODATIE_LABELS,
  REGIO_LABELS,
  POPULAIRE_LANDEN,
  SFEER_OPTIES,
  INTERESSE_OPTIES,
  SFEER_INTERESSE_MAP,
  interessesVoorSfeer,
  GEZELSCHAP_OPTIES,
  REISTEMPO_OPTIES,
  REISTEMPO_TOEPASSING_OPTIES,
};

export const STAPPEN_LIJST = [
  { id: 'gezelschap', nr: 1, label: 'Gezelschap' },
  { id: 'reisstijl', nr: 2, label: 'Reisstijl & bestemming' },
  { id: 'datums', nr: 3, label: 'Datums' },
  { id: 'voertuig_keuze', nr: 4, label: 'Voertuigkeuze' },
  { id: 'voertuig_details', nr: 5, label: 'Voertuigdetails' },
  { id: 'reistempo', nr: 6, label: 'Reistempo' },
  { id: 'tempo_budget', nr: 7, label: 'Sfeer & overnachtingen' },
  { id: 'genereren_klaar', nr: 8, label: 'Klaar om te starten' },
];

export const STAP_CONTEXT: Record<string, { vraag: string }> = {
  gezelschap: { vraag: 'Met wie ga je op avontuur?' },
  datums: { vraag: 'Wanneer wil je vertrekken?' },
  reisstijl: { vraag: 'Kies je reisstijl en bestemming' },
  reistempo: { vraag: 'Hoe willen jullie de reis maken?' },
  tempo_budget: { vraag: 'Kies jullie sfeer, interesses en overnachtingen' },
  voertuig_keuze: { vraag: 'Met welk voertuig gaan jullie?' },
  voertuig_details: { vraag: 'Kies het meest passende voertuig' },
  genereren_klaar: { vraag: 'Jullie wensen zijn compleet' },
};
